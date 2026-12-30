const TG = "https://api.telegram.org";
const tok = () => process.env.BOT_TOKEN || process.env.TOKEN || "";

const seen = new Set();
function isDup(id) {
  if (seen.has(id)) return true;
  seen.add(id);
  if (seen.size > 500) for (const v of [...seen].slice(0, 250)) seen.delete(v);
  return false;
}

const fmt = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sgn = (n) => (n >= 0 ? "+" : "-") + "$" + fmt(Math.abs(n));

async function tg(name, body) {
  const r = await fetch(`${TG}/bot${tok()}/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.ok;
}
async function send(chatId, text) {
  return tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
}
async function jget(url, ms = 8000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { "user-agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function yahoo(interval, range) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=${interval}&range=${range}`;
  const d = await jget(url);
  const r = d.chart.result[0];
  const q = r.indicators.quote[0];
  const out = [];
  for (let i = 0; i < r.timestamp.length; i++) {
    if (q.open[i] == null || q.close[i] == null) continue;
    out.push({ t: r.timestamp[i] * 1000, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i] });
  }
  return { candles: out, price: r.meta.regularMarketPrice };
}

async function getGoldPrice() {
  const { price, candles } = await yahoo("1m", "1d");
  return price || candles[candles.length - 1].c;
}

async function getCandles(interval) {
  if (interval === "15m") return (await yahoo("15m", "5d")).candles.slice(-120);
  if (interval === "1h") return (await yahoo("60m", "1mo")).candles.slice(-120);
  const h1 = (await yahoo("60m", "3mo")).candles;
  const buckets = new Map();
  for (const x of h1) {
    const k = Math.floor(x.t / (4 * 3600 * 1000));
    if (!buckets.has(k)) buckets.set(k, { t: k * 4 * 3600 * 1000, o: x.o, h: x.h, l: x.l, c: x.c });
    else { const b = buckets.get(k); b.h = Math.max(b.h, x.h); b.l = Math.min(b.l, x.l); b.c = x.c; }
  }
  return [...buckets.values()].slice(-120);
}

function atr(c, n = 14) {
  let s = 0, k = 0;
  for (let i = Math.max(1, c.length - n); i < c.length; i++) {
    s += Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c));
    k++;
  }
  return k ? s / k : 0;
}

function swings(c) {
  const hi = [], lo = [];
  for (let i = 2; i < c.length - 2; i++) {
    if (c[i].h > c[i - 1].h && c[i].h > c[i - 2].h && c[i].h >= c[i + 1].h && c[i].h >= c[i + 2].h) hi.push({ i, p: c[i].h });
    if (c[i].l < c[i - 1].l && c[i].l < c[i - 2].l && c[i].l <= c[i + 1].l && c[i].l <= c[i + 2].l) lo.push({ i, p: c[i].l });
  }
  return { hi, lo };
}

function analyze(c) {
  const price = c[c.length - 1].c;
  const win = c.slice(-60);
  const rangeHigh = Math.max(...win.map((x) => x.h));
  const rangeLow = Math.min(...win.map((x) => x.l));
  const eq = (rangeHigh + rangeLow) / 2;
  const { hi, lo } = swings(c);
  let score = 0;
  if (hi.length >= 2) score += hi[hi.length - 1].p > hi[hi.length - 2].p ? 1 : -1;
  if (lo.length >= 2) score += lo[lo.length - 1].p > lo[lo.length - 2].p ? 1 : -1;
  score += price > eq ? 0.5 : -0.5;
  const bias = score > 0 ? "BULLISH" : "BEARISH";
  const fvgs = [];
  for (let i = 2; i < c.length; i++) {
    if (c[i].l > c[i - 2].h) fvgs.push({ type: "bull", lo: c[i - 2].h, hi: c[i].l, i });
    if (c[i].h < c[i - 2].l) fvgs.push({ type: "bear", lo: c[i].h, hi: c[i - 2].l, i });
  }
  return { price, rangeHigh, rangeLow, eq, bias, atr: atr(c), hi, lo, fvgs,
    zone: price >= eq ? "PREMIUM ⬆️" : "DISCOUNT ⬇️" };
}

function confirm15(c, dir) {
  const a = analyze(c);
  const last = c[c.length - 1];
  const body = Math.abs(last.c - last.o);
  if (dir === "short") {
    const sw = a.lo[a.lo.length - 1];
    if (sw && last.c < sw.p) return "✅ 15m dah pecah bawah swing low, confirmation short ada.";
    if (last.c < last.o && body > a.atr * 0.7) return "✅ 15m ada candle bearish besar (displacement).";
    return "⏳ 15m belum ada confirmation short, tunggu pecah bawah swing low 15m.";
  }
  const sw = a.hi[a.hi.length - 1];
  if (sw && last.c > sw.p) return "✅ 15m dah pecah atas swing high, confirmation long ada.";
  if (last.c > last.o && body > a.atr * 0.7) return "✅ 15m ada candle bullish besar (displacement).";
  return "⏳ 15m belum ada confirmation long, tunggu pecah atas swing high 15m.";
}

function pickTps(cands, entry, risk, dir) {
  const eps = Math.max(3, risk * 0.5);
  const ok = cands
    .filter((x) => (dir === "long" ? x.p > entry + eps : x.p < entry - eps))
    .sort((a, b) => Math.abs(a.p - entry) - Math.abs(b.p - entry));
  const out = [];
  for (const x of ok) {
    if (out.length >= 3) break;
    if (out.some((y) => Math.abs(y.p - x.p) < eps)) continue;
    out.push(x);
  }
  let mult = 1;
  while (out.length < 3) {
    const p = dir === "long" ? entry + risk * mult : entry - risk * mult;
    const last = out[out.length - 1];
    if (!last || (dir === "long" ? p > last.p + eps : p < last.p - eps)) out.push({ p, label: "unjuran RR" });
    mult++;
    if (mult > 20) break;
  }
  return out;
}

async function getAll() {
  const [live, c4, c1, c15] = await Promise.all([
    getGoldPrice(), getCandles("4h"), getCandles("1h"), getCandles("15m"),
  ]);
  return { live, a4: analyze(c4), a1: analyze(c1), c15 };
}

// Logic masa: killzone + cycle 90m (Accumulation / Manipulation / Distribution)
function timeInfo() {
  const now = new Date();
  const ny = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const my = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", minute: "2-digit" });
  const mins = ny.getHours() * 60 + ny.getMinutes();
  const hh = String(ny.getHours()).padStart(2, "0");
  const mm = String(ny.getMinutes()).padStart(2, "0");
  let kz = "Luar killzone, plan kurang berkualiti ⚠️";
  if (mins >= 120 && mins < 300) kz = "London Open";
  else if (mins >= 420 && mins < 600) kz = "New York Open";
  else if (mins >= 600 && mins < 720) kz = "London Close";
  else if (mins >= 780 && mins < 960) kz = "PM Session";
  else if (mins >= 1200) kz = "Asia";
  const into90 = mins % 90;
  const into60 = mins % 60;
  const fasa = into90 < 30
    ? "Accumulation, tunggu manipulation dulu, jangan entry awal"
    : into90 < 60
    ? "Manipulation, jangan kejar harga, tunggu reversal"
    : "Distribution, masa ikut arah sebenar";
  return `⏰ NY ${hh}:${mm} | MY ${my} | ${kz}\n` +
    `🔄 Cycle 90m minit ke-${into90}: ${fasa}\n` +
    `🔄 Cycle 60m minit ke-${into60}\n`;
}

function header(live, a4, a1) {
  const sama = a4.bias === a1.bias;
  return `🗺️ <b>PLAN EMAS (XAU)</b> - Harga live: $${fmt(live)}\n\n` +
    `🧭 Bias 1H: <b>${a1.bias}</b> ${a1.bias === "BULLISH" ? "📈" : "📉"} • Zon: ${a1.zone} • ATR14: $${fmt(a1.atr)}\n` +
    `🕓 Bias 4H: <b>${a4.bias}</b> ${sama ? "✅ sehaluan dengan 1H" : "⚠️ lawan 1H, hati-hati"}\n` +
    timeInfo();
}

function planText(dir, live, a4, a1, c15) {
  const long = dir === "long";
  let zlo, zhi, zlabel;
  if (long) {
    const f = a1.fvgs.filter((x) => x.type === "bull" && x.hi < a1.eq + a1.atr)
      .sort((a, b) => Math.abs((a.lo + a.hi) / 2 - live) - Math.abs((b.lo + b.hi) / 2 - live))[0];
    if (f && live > f.lo - a1.atr) { zlo = f.lo; zhi = f.hi; zlabel = "Bull FVG 1H"; }
    else { zlo = a1.rangeLow; zhi = a1.rangeLow + (a1.rangeHigh - a1.rangeLow) * 0.382; zlabel = "Deep discount (dekat swing low)"; }
  } else {
    const f = a1.fvgs.filter((x) => x.type === "bear" && x.lo > a1.eq - a1.atr)
      .sort((a, b) => Math.abs((a.lo + a.hi) / 2 - live) - Math.abs((b.lo + b.hi) / 2 - live))[0];
    if (f && live < f.hi + a1.atr) { zlo = f.lo; zhi = f.hi; zlabel = "Bear FVG 1H"; }
    else { zlo = a1.eq; zhi = a1.rangeHigh; zlabel = "Premium (dekat swing high)"; }
  }
  const inZone = live >= zlo && live <= zhi;
  const ref = inZone ? live : (long ? zhi : zlo);
  let sl = long ? zlo - a1.atr * 0.25 : zhi + a1.atr * 0.25;
  if (Math.abs(ref - sl) < a1.atr * 0.75) sl = long ? ref - a1.atr * 0.75 : ref + a1.atr * 0.75;
  const risk = Math.abs(ref - sl);
  const cands = long
    ? [...a1.hi.map((x) => ({ p: x.p, label: "BSL" })), { p: a1.eq, label: "equilibrium" }, { p: a1.rangeHigh, label: "range high" }]
    : [...a1.lo.map((x) => ({ p: x.p, label: "SSL" })), { p: a1.eq, label: "equilibrium" }, { p: a1.rangeLow, label: "range low" }];
  const tps = pickTps(cands, ref, risk, dir);
  const rr2 = Math.abs(tps[1].p - ref) / risk;
  const lawan = (long && a1.bias === "BEARISH") || (!long && a1.bias === "BULLISH");
  const lawan4 = (long && a4.bias === "BEARISH") || (!long && a4.bias === "BULLISH");

  let t = header(live, a4, a1) + "\n";
  t += inZone
    ? `✅ Harga dah dalam zon entry. RR dikira dari harga live $${fmt(live)}.\n`
    : `⏳ Harga belum sampai zon. RR dikira dari tepi zon $${fmt(ref)}, tunggu harga ${long ? "turun" : "naik"} ke zon dulu.\n`;
  if (lawan) t += `⚠️ Plan ni lawan bias 1H semasa, risiko tinggi. Kecilkan lot atau tunggu confirmation.\n`;
  if (lawan4) t += `⚠️ Plan ni lawan bias besar 4H jugak.\n`;
  t += rr2 >= 1.5
    ? `🟢 RR cantik (TP2 1:${rr2.toFixed(1)}). Plan ni berbaloi dari segi risiko, tetap tunggu confirmation.\n`
    : rr2 >= 1
    ? `🟡 RR sederhana (TP2 1:${rr2.toFixed(1)}). Boleh pertimbang, jangan kejar harga.\n`
    : `🚫 RR lemah (TP2 1:${rr2.toFixed(1)}). Tak berbaloi entry kat harga ni, tunggu harga masuk lebih dalam ke zon atau skip plan ni.\n`;
  t += confirm15(c15, dir) + "\n\n";
  t += `📝 <b>Pelan ${long ? "LONG 🟢" : "SHORT 🔴"}:</b>\n`;
  t += `1️⃣ Entry zon (${zlabel}): $${fmt(zlo)} - $${fmt(zhi)} (rujukan $${fmt(ref)})\n`;
  t += `2️⃣ Stop loss: $${fmt(sl)} (jarak ${sgn(sl - ref)})\n`;
  tps.forEach((x, i) => {
    t += `${i + 3}️⃣ TP${i + 1}: $${fmt(x.p)} (${x.label} • ${sgn(x.p - ref)} • RR 1:${(Math.abs(x.p - ref) / risk).toFixed(1)})\n`;
  });
  t += `\n⚖️ Jarak dalam USD/oz. SL minimum 0.75x ATR supaya RR tak menipu.\n\n⚠️ Bukan nasihat kewangan. Guna risiko sendiri.`;
  return t;
}

async function handle(text, chatId) {
  const cmd = text.trim().toLowerCase().split("@")[0].split(" ")[0];
  if (cmd === "/id") {
    return "🆔 Chat ID kau: <b>" + chatId + "</b>";
  }
  if (cmd === "/start" || cmd === "/menu") {
    return `🤖 <b>ICTtraderX_bot</b>\n\n/harga - Harga emas semasa\n/ict - Scan ICT (4H + 1H + 15m)\n/plan - Pelan auto ikut bias 1H\n/long - Pelan LONG saja\n/short - Pelan SHORT saja\n/id - Tengok chat ID kau`;
  }
  if (cmd === "/harga") {
    const p = await getGoldPrice();
    return `💰 Harga emas semasa: <b>$${fmt(p)}</b>\n` + timeInfo();
  }
  if (["/ict", "/plan", "/long", "/short"].includes(cmd)) {
    const { live, a4, a1, c15 } = await getAll();
    if (cmd === "/ict") {
      return header(live, a4, a1) +
        `\n📐 Range 1H: $${fmt(a1.rangeLow)} - $${fmt(a1.rangeHigh)}\n⚖️ Equilibrium: $${fmt(a1.eq)}\n` +
        `📐 Range 4H: $${fmt(a4.rangeLow)} - $${fmt(a4.rangeHigh)}\n\n` +
        confirm15(c15, a1.bias === "BULLISH" ? "long" : "short") +
        `\n\nTaip /plan untuk pelan ikut bias, atau /long /short asing-asing.`;
    }
    const dir = cmd === "/long" ? "long" : cmd === "/short" ? "short" : (a1.bias === "BULLISH" ? "long" : "short");
    return planText(dir, live, a4, a1, c15);
  }
  return `Tak faham bro. Taip /start tengok menu.`;
}

export const handler = async (event) => {
  try {
    if (event.httpMethod === "GET") return { statusCode: 200, body: "ok" };
    const update = JSON.parse(event.body || "{}");
    if (update.update_id && isDup(update.update_id)) return { statusCode: 200, body: "dup" };
    const msg = update.message || update.edited_message;
    if (!msg || !msg.text) return { statusCode: 200, body: "no msg" };
    const reply = await handle(msg.text, msg.chat.id);
    await send(msg.chat.id, reply);
    return { statusCode: 200, body: "ok" };
  } catch (e) {
    try {
      const u = JSON.parse(event.body || "{}");
      const id = u.message?.chat?.id;
      if (id) await send(id, "⚠️ Error: " + e.message);
    } catch {}
    return { statusCode: 200, body: "err " + e.message };
  }
};
