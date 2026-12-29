const TG = "https://api.telegram.org";
const tok = () => process.env.BOT_TOKEN || process.env.TOKEN || "";

const seen = new Set();
function isDup(id) {
  if (seen.has(id)) return true;
  seen.add(id);
  if (seen.size > 500) {
    for (const v of [...seen].slice(0, 250)) seen.delete(v);
  }
  return false;
}

const fmt = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function getGoldPrice() {
  try {
    const j = await jget("https://api.gold-api.com/price/XAU");
    if (j?.price) return { price: j.price, src: "gold-api.com", at: j.updatedAt };
  } catch {}
  const j = await jget("https://api.kraken.com/0/public/Ticker?pair=PAXGUSD");
  const row = Object.values(j.result)[0];
  return { price: parseFloat(row.c[0]), src: "Kraken PAXG (1 PAXG = 1 oz)", at: null };
}

async function getMyr() {
  try {
    const j = await jget("https://open.er-api.com/v6/latest/USD");
    return j?.rates?.MYR || null;
  } catch {
    return null;
  }
}

async function getKlines(limit = 200) {
  const j = await jget("https://api.kraken.com/0/public/OHLC?pair=PAXGUSD&interval=60", 10000);
  if (j.error?.length) throw new Error(j.error.join(", "));
  const rows = Object.values(j.result).find(Array.isArray);
  if (!rows?.length) throw new Error("no klines");
  return rows.slice(0, -1).slice(-limit).map((k) => ({ t: k[0] * 1000, o: +k[1], h: +k[2], l: +k[3], c: +k[4] }));
}

function ema(vals, p) {
  const k = 2 / (p + 1);
  let e = vals[0];
  for (let i = 1; i < vals.length; i++) e = vals[i] * k + e * (1 - k);
  return e;
}

function atr(ks, p = 14) {
  const trs = [];
  for (let i = 1; i < ks.length; i++) {
    trs.push(Math.max(ks[i].h - ks[i].l, Math.abs(ks[i].h - ks[i - 1].c), Math.abs(ks[i].l - ks[i - 1].c)));
  }
  const last = trs.slice(-p);
  return last.reduce((s, v) => s + v, 0) / last.length;
}

function swings(ks) {
  const hi = [], lo = [];
  for (let i = 2; i < ks.length - 2; i++) {
    if (ks[i].h > ks[i - 1].h && ks[i].h > ks[i - 2].h && ks[i].h > ks[i + 1].h && ks[i].h > ks[i + 2].h) hi.push(ks[i].h);
    if (ks[i].l < ks[i - 1].l && ks[i].l < ks[i - 2].l && ks[i].l < ks[i + 1].l && ks[i].l < ks[i + 2].l) lo.push(ks[i].l);
  }
  return { hi: hi.slice(-6), lo: lo.slice(-6) };
}

function fvgs(ks) {
  const out = [];
  for (let i = 2; i < ks.length; i++) {
    if (ks[i].l > ks[i - 2].h) {
      const bot = ks[i - 2].h, top = ks[i].l;
      const mitigated = ks.slice(i + 1).some((k) => k.l <= bot);
      if (!mitigated) out.push({ dir: "Bull", top, bot });
    } else if (ks[i].h < ks[i - 2].l) {
      const bot = ks[i].h, top = ks[i - 2].l;
      const mitigated = ks.slice(i + 1).some((k) => k.h >= top);
      if (!mitigated) out.push({ dir: "Bear", top, bot });
    }
  }
  return out.slice(-6);
}

function dedupeNear(vals) {
  const out = [];
  for (const v of vals) {
    if (!out.some((x) => Math.abs(x - v) < 2)) out.push(v);
    if (out.length === 3) break;
  }
  return out;
}

function analyze(ks, live = null) {
  const c = live || ks[ks.length - 1].c;
  const closes = ks.map((k) => k.c);
  const e20 = ema(closes.slice(-40), 20);
  const e50 = ema(closes.slice(-100), 50);
  const bias = e20 > e50 * 1.001 ? "BULLISH 📈" : e20 < e50 * 0.999 ? "BEARISH 📉" : "SIDEWAYS ↔️";
  const win = ks.slice(-50);
  const rHi = Math.max(...win.map((k) => k.h), c);
  const rLo = Math.min(...win.map((k) => k.l), c);
  const eq = (rHi + rLo) / 2;
  const pos = (c - rLo) / (rHi - rLo);
  const zone = pos > 0.7 ? "PREMIUM ⬆️" : pos < 0.3 ? "DISCOUNT ⬇️" : "EQUILIBRIUM ➖";
  const sw = swings(ks);
  const bsl = dedupeNear(sw.hi.filter((v) => v > c).sort((x, y) => x - y));
  const ssl = dedupeNear(sw.lo.filter((v) => v < c).sort((x, y) => y - x));
  return { c, bias, fvg: fvgs(ks), sw, bsl, ssl, rHi, rLo, eq, zone, pos, atr: atr(ks) };
}

async function getAnalysis() {
  const [ks, g] = await Promise.all([
    getKlines(200),
    getGoldPrice().catch(() => null),
  ]);
  return analyze(ks, g?.price || null);
}

function fvgLines(fvg) {
  if (!fvg.length) return "Tiada FVG belum mitigated.";
  return fvg.map((g) => `${g.dir === "Bull" ? "🟢" : "🔴"} ${g.dir} FVG: ${fmt(g.bot)} - ${fmt(g.top)}`).join("\n");
}

function cmdStart() {
  return [
    "🍀 <b>BOT ICT EMAS</b>",
    "",
    "Senarai command:",
    "💰 /harga - Harga emas semasa",
    "📊 /ict - Scan ICT (bias, FVG, liquidity)",
    "🗺️ /plan - Pelan auto ikut bias",
    "🟢 /long - Pelan LONG saja",
    "🔴 /short - Pelan SHORT saja",
    "",
    "Contoh: taip <code>/long</code> atau <code>/short</code>",
  ].join("\n");
}

async function cmdHarga() {
  const [g, myr] = await Promise.all([getGoldPrice(), getMyr()]);
  const lines = [
    "🥇 <b>HARGA EMAS</b>",
    "",
    `💰 $${fmt(g.price)} / oz troy`,
  ];
  if (myr) lines.push(`🇲🇾 ~RM ${fmt(g.price * myr)} / oz (kadar $1 = RM ${fmt(myr)})`);
  lines.push("", `📡 Sumber: ${g.src}`);
  if (g.at) lines.push(`🕒 Kemaskini: ${g.at}`);
  return lines.join("\n");
}

async function cmdIct() {
  const a = await getAnalysis();
  return [
    "📊 <b>SCAN ICT - EMAS (XAU)</b>",
    `Kerangka: 1H • Harga live: $${fmt(a.c)} • ATR14: $${fmt(a.atr)}`,
    "",
    `🧭 Bias struktur: <b>${a.bias}</b>`,
    `📍 Zon harga: <b>${a.zone}</b> (posisi ${Math.round(a.pos * 100)}% dari julat 50 candle)`,
    `⚖️ Equilibrium 50%: $${fmt(a.eq)}`,
    "",
    "🎯 <b>FVG belum mitigated:</b>",
    fvgLines(a.fvg),
    "",
    "💧 <b>Liquidity:</b>",
    `🔺 BSL atas harga: ${a.bsl.map(fmt).join(" | ") || "tiada, harga dekat high"}`,
    `🔻 SSL bawah harga: ${a.ssl.map(fmt).join(" | ") || "tiada, harga tengah buat low baru"}`,
    "",
    "ℹ️ Bukan nasihat kewangan. Guna risiko sendiri.",
  ].join("\n");
}

function pickTps(cands, entry, long, risk) {
  const eps = Math.max(3, risk * 0.5);
  const ok = cands
    .filter((x) => (long ? x.v > entry + eps : x.v < entry - eps))
    .sort((a, b) => (long ? a.v - b.v : b.v - a.v));
  const out = [];
  for (const x of ok) {
    if (!out.length || (long ? x.v > out[out.length - 1].v + eps : x.v < out[out.length - 1].v - eps)) out.push(x);
    if (out.length === 3) break;
  }
  let mult = 1;
  while (out.length < 3 && mult <= 20) {
    const v = long ? entry + risk * mult : entry - risk * mult;
    const last = out[out.length - 1];
    if (!out.length || (long ? v > last.v + eps : v < last.v - eps)) out.push({ v, src: "unjuran RR" });
    mult++;
  }
  return out.slice(0, 3);
}

async function cmdPlan(force = null) {
  const a = await getAnalysis();
  const bull = a.bias.includes("BULLISH") || (a.zone.includes("DISCOUNT") && !a.bias.includes("BEARISH"));
  const long = force ? force === "long" : bull;
  const c = a.c;
  const range = a.rHi - a.rLo;

  const fvgCands = a.fvg
    .filter((g) => (long ? g.dir === "Bull" && c >= g.bot : g.dir === "Bear" && c <= g.top))
    .sort((x, y) => Math.abs((x.bot + x.top) / 2 - c) - Math.abs((y.bot + y.top) / 2 - c));
  const fvg = fvgCands[0];

  let zBot, zTop, src;
  if (fvg) {
    zBot = fvg.bot;
    zTop = fvg.top;
    src = `${long ? "Bull" : "Bear"} FVG 1H`;
  } else if (long) {
    zBot = a.rLo + range * 0.25;
    zTop = a.eq;
    src = "Zon discount";
    if (c <= zBot) {
      zTop = zBot;
      zBot = a.rLo;
      src = "Deep discount (dekat swing low)";
    }
  } else {
    zBot = a.eq;
    zTop = a.rLo + range * 0.75;
    src = "Zon premium";
    if (c >= zTop) {
      zBot = zTop;
      zTop = a.rHi;
      src = "Deep premium (dekat swing high)";
    }
  }

  const waiting = long ? c > zTop : c < zBot;
  const inZone = c >= zBot && c <= zTop;
  const mid = (zBot + zTop) / 2;
  const entry = waiting ? mid : c;

  let status;
  if (waiting && long) status = `⏳ <b>Belum sampai zon.</b> Tunggu harga turun ke $${fmt(zTop)} (jarak $${fmt(c - zTop)} lagi). Jangan kejar harga.`;
  else if (waiting && !long) status = `⏳ <b>Belum sampai zon.</b> Tunggu harga naik ke $${fmt(zBot)} (jarak $${fmt(zBot - c)} lagi). Jangan kejar harga.`;
  else if (inZone) status = `✅ <b>Harga dah dalam zon entry.</b> RR dikira dari harga live $${fmt(c)}.`;
  else status = `✅ <b>Harga dah lepas masuk zon dalam.</b> RR dikira dari harga live $${fmt(c)}.`;

  const lawanBias = (long && a.bias.includes("BEARISH")) || (!long && a.bias.includes("BULLISH"));
  const buffer = Math.max(2, a.atr * 0.3);
  let sl = long ? Math.min(zBot, entry) - buffer : Math.max(zTop, entry) + buffer;
  const minRisk = a.atr * 0.75;
  if (Math.abs(entry - sl) < minRisk) sl = long ? entry - minRisk : entry + minRisk;
  const risk = Math.abs(entry - sl);

  const cands = long
    ? [{ v: a.eq, src: "equilibrium" }, { v: a.rHi, src: "range high" }, ...a.bsl.map((v) => ({ v, src: "BSL" }))]
    : [{ v: a.eq, src: "equilibrium" }, { v: a.rLo, src: "range low" }, ...a.ssl.map((v) => ({ v, src: "SSL" }))];
  const tps = pickTps(cands, entry, long, risk);
  const rr = (tp) => Math.abs(tp - entry) / risk;
  const d = (v) => `${v >= 0 ? "+" : "-"}$${fmt(Math.abs(v))}`;

  const lines = [
    `🗺️ <b>PLAN EMAS (XAU)</b> - Harga live: $${fmt(c)}`,
    "",
    `🧭 Bias: <b>${a.bias}</b> • Zon: <b>${a.zone}</b> • ATR14: $${fmt(a.atr)}`,
    "",
    status,
  ];
  if (lawanBias) lines.push(`⚠️ Plan ni <b>lawan bias</b> semasa, risiko tinggi. Kecilkan lot atau tunggu confirmation.`);
  if (long && a.pos < 0.05) lines.push(`⚠️ Harga tengah buat low baru, jangan tangkap pisau jatuh. Tunggu rejection atau MSS dulu.`);
  if (!long && a.pos > 0.95) lines.push(`⚠️ Harga tengah buat high baru, jangan lawan momentum. Tunggu rejection atau MSS dulu.`);
  const rr2 = rr(tps[1].v);
  if (rr2 < 1.5) lines.push(`🚫 <b>RR lemah (TP2 1:${rr2.toFixed(1)}).</b> Tak berbaloi entry kat harga ni, tunggu harga masuk lebih dalam ke zon atau skip plan ni.`);
  else if (rr2 < 2) lines.push(`🟡 <b>RR sederhana (TP2 1:${rr2.toFixed(1)}).</b> Boleh pertimbang dengan confirmation, lot kecil.`);
  else lines.push(`🟢 <b>RR cantik (TP2 1:${rr2.toFixed(1)}).</b> Plan ni berbaloi dari segi risiko, tetap tunggu confirmation.`);
  lines.push(
    "",
    `📝 <b>Pelan ${long ? "LONG 🟢" : "SHORT 🔴"}:</b>`,
    `1️⃣ Entry zon (${src}): $${fmt(zBot)} - $${fmt(zTop)} (rujukan $${fmt(entry)})`,
    `2️⃣ Stop loss: $${fmt(sl)} (jarak ${d(sl - entry)})`,
    `3️⃣ TP1: $${fmt(tps[0].v)} (${tps[0].src} • ${d(tps[0].v - entry)} • RR 1:${rr(tps[0].v).toFixed(1)})`,
    `4️⃣ TP2: $${fmt(tps[1].v)} (${tps[1].src} • ${d(tps[1].v - entry)} • RR 1:${rr(tps[1].v).toFixed(1)})`,
    `5️⃣ TP3: $${fmt(tps[2].v)} (${tps[2].src} • ${d(tps[2].v - entry)} • RR 1:${rr(tps[2].v).toFixed(1)})`,
    "",
    "⚖️ Jarak dalam USD/oz. SL minimum 0.75x ATR supaya RR tak menipu.",
    "",
    "⚠️ Bukan nasihat kewangan. Guna risiko sendiri."
  );
  return lines.join("\n");
}

export default async (req) => {
  if (req.method !== "POST") return new Response("bot hidup");

  let update;
  try {
    update = await req.json();
  } catch {
    return new Response("ok");
  }

  const msg = update.message;
  if (!msg?.chat?.id) return new Response("ok");
  if (isDup(update.update_id)) return new Response("ok");

  const t = (msg.text || "").trim().toLowerCase();

  try {
    if (t.startsWith("/start")) {
      await send(msg.chat.id, cmdStart());
    } else if (t.startsWith("/harga")) {
      await send(msg.chat.id, await cmdHarga());
    } else if (t.startsWith("/ict")) {
      await send(msg.chat.id, await cmdIct());
    } else if (t.startsWith("/long")) {
      await send(msg.chat.id, await cmdPlan("long"));
    } else if (t.startsWith("/short")) {
      await send(msg.chat.id, await cmdPlan("short"));
    } else if (t.startsWith("/plan")) {
      await send(msg.chat.id, await cmdPlan());
    } else if (t.startsWith("/")) {
      await send(msg.chat.id, "Command tak wujud bro 🤔\n\nTaip /start untuk senarai command.");
    }
  } catch (e) {
    await send(msg.chat.id, "❌ Gagal dapatkan data, cuba lagi sebentar.").catch(() => {});
  }

  return new Response("ok");
};
