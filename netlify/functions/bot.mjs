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
const KL = (tz) => new Date().toLocaleString("ms-MY", { timeZone: tz, hour12: false });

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

async function getKlines(interval = "1h", limit = 200) {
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

function swings(ks) {
  const hi = [], lo = [];
  for (let i = 2; i < ks.length - 2; i++) {
    if (ks[i].h > ks[i - 1].h && ks[i].h > ks[i - 2].h && ks[i].h > ks[i + 1].h && ks[i].h > ks[i + 2].h) hi.push(ks[i].h);
    if (ks[i].l < ks[i - 1].l && ks[i].l < ks[i - 2].l && ks[i].l < ks[i + 1].l && ks[i].l < ks[i + 2].l) lo.push(ks[i].l);
  }
  return { hi: hi.slice(-3), lo: lo.slice(-3) };
}

function fvgs(ks) {
  const c = ks[ks.length - 1].c;
  const out = [];
  for (let i = 2; i < ks.length; i++) {
    if (ks[i].l > ks[i - 2].h && c > ks[i - 2].h) out.push({ dir: "Bull", top: ks[i].l, bot: ks[i - 2].h });
    else if (ks[i].h < ks[i - 2].l && c < ks[i - 2].l) out.push({ dir: "Bear", top: ks[i - 2].l, bot: ks[i].h });
  }
  return out.slice(-4);
}

function analyze(ks) {
  const c = ks[ks.length - 1].c;
  const closes = ks.map((k) => k.c);
  const e20 = ema(closes.slice(-40), 20);
  const e50 = ema(closes.slice(-100), 50);
  const bias = e20 > e50 * 1.001 ? "BULLISH 📈" : e20 < e50 * 0.999 ? "BEARISH 📉" : "SIDEWAYS ↔️";
  const win = ks.slice(-50);
  const rHi = Math.max(...win.map((k) => k.h));
  const rLo = Math.min(...win.map((k) => k.l));
  const eq = (rHi + rLo) / 2;
  const pos = (c - rLo) / (rHi - rLo);
  const zone = pos > 0.7 ? "PREMIUM ⬆️" : pos < 0.3 ? "DISCOUNT ⬇️" : "EQUILIBRIUM ➖";
  return { c, bias, fvg: fvgs(ks), sw: swings(ks), rHi, rLo, eq, zone, pos };
}

function fvgLines(fvg) {
  if (!fvg.length) return "Tiada FVG belum mitigated.";
  return fvg.map((g) => `${g.dir === "Bull" ? "🟢" : "🔴"} ${g.dir} FVG: ${fmt(g.bot)} – ${fmt(g.top)}`).join("\n");
}

function cmdStart() {
  return [
    "🍀 <b>BOT ICT EMAS</b>",
    "",
    "Senarai command:",
    "💰 /harga — Harga emas semasa",
    "📊 /ict — Scan ICT (bias, FVG, liquidity)",
    "🗺️ /plan — Pelan dagangan emas",
    "",
    "Contoh: taip <code>/ict</code> atau <code>/plan</code>",
  ].join("\n");
}

async function cmdHarga() {
  const [g, myr] = await Promise.all([getGoldPrice(), getMyr()]);
  const lines = [
    "🥇 <b>HARGA EMAS</b>",
    "",
    `💰 $${fmt(g.price)} / oz troy`,
  ];
  if (myr) lines.push(`🇲🇾 ~RM ${fmt(g.price * myr)} / oz (kad $1 = RM ${fmt(myr)})`);
  lines.push("", `📡 Sumber: ${g.src}`);
  if (g.at) lines.push(`🕒 Kemaskini: ${g.at}`);
  return lines.join("\n");
}

async function cmdIct() {
  const ks = await getKlines("1h", 200);
  const a = analyze(ks);
  return [
    "📊 <b>SCAN ICT — EMAS (XAU)</b>",
    `Kerangka: 1H • Harga: $${fmt(a.c)}`,
    "",
    `🧭 Bias struktur: <b>${a.bias}</b>`,
    `📍 Zon harga: <b>${a.zone}</b> (posisi ${Math.round(a.pos * 100)}% dari julat 50 candle)`,
    `⚖️ Equilibrium 50%: $${fmt(a.eq)}`,
    "",
    "🎯 <b>Order Block / FVG belum mitigated:</b>",
    fvgLines(a.fvg),
    "",
    "💧 <b>Liquidity:</b>",
    `🔺 BSL (swing high): ${a.sw.hi.map(fmt).join(" | ") || "-"}`,
    `🔻 SSL (swing low): ${a.sw.lo.map(fmt).join(" | ") || "-"}`,
    "",
    "ℹ️ Bukan nasihat kewangan. Guna risiko sendiri.",
  ].join("\n");
}

async function cmdPlan() {
  const ks = await getKlines("1h", 200);
  const a = analyze(ks);
  const bull = a.bias.includes("BULLISH") || (a.zone === "DISCOUNT" && !a.bias.includes("BEARISH"));
  const long = bull;
  const fvg = long ? a.fvg.filter((g) => g.dir === "Bull").at(-1) : a.fvg.filter((g) => g.dir === "Bear").at(-1);
  const entry = fvg ? `${fmt(fvg.bot)} – ${fmt(fvg.top)}` : long ? `Buy di DISCOUNT (bawah $${fmt(a.eq)})` : `Sell di PREMIUM (atas $${fmt(a.eq)})`;
  const sl = long ? fmt(Math.min(a.sw.lo.at(-1) ?? a.rLo, a.rLo) - 2) : fmt(Math.max(a.sw.hi.at(-1) ?? a.rHi, a.rHi) + 2);
  const tp1 = fmt(long ? a.eq : a.eq);
  const tp2 = fmt(long ? a.rHi : a.rLo);
  return [
    `🗺️ <b>PLAN EMAS (XAU)</b> — Harga: $${fmt(a.c)}`,
    "",
    `🧭 Bias: <b>${a.bias}</b> • Zon: <b>${a.zone}</b>`,
    "",
    `📝 <b>Pelan ${long ? "LONG 🟢" : "SHORT 🔴"}:</b>`,
    `1️⃣ Entry: ${entry}`,
    `2️⃣ Stop loss: $${sl}`,
    `3️⃣ TP1: $${tp1} (equilibrium 50%)`,
    `4️⃣ TP2: $${tp2} (liquidity ${long ? "BSL high" : "SSL low"})`,
    "",
    `⚖️ Nisbah risk:reward ~1:2. Jangan masuk kalau harga dah lari dari zon entry.`,
    "",
    "⚠️ Bukan nasihat kewangan. Guna risiko sendiri.",
  ].join("\n");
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
