export default async function handler(req, res) {
  const cb = req.body?.callback_query;
  const msg = cb?.message || req.body?.message;
  const t = cb?.data || msg?.text || "";
  const gen = (n = 4) => String(Math.floor(Math.random() * 10 ** n)).padStart(n, "0");
  const hash = (s) => { let h = 7; for (const c of s) h = (h * 37 + c.charCodeAt(0) * 13) % 10000; return String(h).padStart(4, "0"); };
  let text = "";
  let markup = { inline_keyboard: [[{ text: "🏠 Menu", callback_data: "/start" }]] };
  if (t.startsWith("/start")) {
    text = "🍀 TukangKira\nTekan butang bawah, atau taip command.";
    markup = { inline_keyboard: [[{ text: "🎲 4D", callback_data: "/4d" }, { text: "🎲 6D", callback_data: "/6d" }, { text: "🔥 Ong", callback_data: "/ong" }], [{ text: "🎰 Jackpot", callback_data: "/jackpot" }, { text: "🔍 Semak", callback_data: "/semak" }], [{ text: "🌙 Mimpi", callback_data: "/mimpi" }, { text: "✨ Nama", callback_data: "/nama" }, { text: "🎂 Lahir", callback_data: "/lahir" }], [{ text: "🪙 Coin", callback_data: "/coin" }, { text: "🤔 Pilih", callback_data: "/pilih" }, { text: "♌ Zodiak", callback_data: "/zodiak" }]] };
  } else if (t.startsWith("/coin")) {
    text = Math.random() < 0.5 ? "🪙 KEPALA" : "🪙 EKOR";
  } else if (t.startsWith("/pilih")) {
    const opt = t.replace("/pilih", "").trim().split(/\s+/).filter(Boolean);
    text = opt.length < 2 ? "Taip contoh: /pilih makan tidur kerja" : "🤔 Aku pilih: " + opt[Math.floor(Math.random() * opt.length)];
  } else if (t.startsWith("/zodiak")) {
    const z = t.replace("/zodiak", "").trim().toLowerCase();
    if (!z) text = "Taip contoh: /zodiak leo\n\naries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces";
    else {
      const hari = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });
      const ramal = ["Rezeki masuk dari arah tak sangka hari ni.", "Jangan buat keputusan besar pagi ni, petang baru clear.", "Orang lama akan muncul balik bawa peluang.", "Hari ni ong kat nombor, tapi jangan tamak.", "Kerja penat tapi hasil dia berbaloi.", "Ada berita baik pasal duit.", "Elak gaduh, diam tu menang hari ni.", "Peluang datang sekali je, sambar terus."];
      const idx = Number(hash(z + hari)) % ramal.length;
      text = "♌ " + z.toUpperCase() + " hari ni\n" + ramal[idx] + "\n🎲 Nombor ong: " + hash("z" + z + hari);
    }
  } else if (t.startsWith("/jackpot")) {
    const s = new Set(); while (s.size < 6) s.add(Math.floor(Math.random() * 58) + 1);
    text = "🎰 Toto Jackpot\n🎲 " + [...s].sort((a, b) => a - b).join(" - ");
  } else if (t.startsWith("/semak")) {
    const n = t.replace("/semak", "").replace(/\D/g, "");
    if (n.length !== 4) text = "Taip contoh: /semak 4827";
    else {
      const out = new Set();
      const perm = (a, l = "") => { if (!a.length) return out.add(l); for (let i = 0; i < a.length; i++) perm(a.slice(0, i) + a.slice(i + 1), l + a[i]); };
      perm(n);
      text = "🔍 Semak " + n + "\n" + [...out].join("  ") + "\n\nTotal " + out.size + " susunan";
    }
  } else if (t.startsWith("/6d")) {
    text = "🍀 6D\n🎲 " + gen(6) + "\n🎲 " + gen(6) + "\n🎲 " + gen(6);
  } else if (t.startsWith("/4d")) {
    text = "🍀 TOTO\n🎲 " + gen() + "\n🎲 " + gen() + "\n\n🍀 MAGNUM\n🎲 " + gen() + "\n🎲 " + gen() + "\n\n🍀 KUDA\n🎲 " + gen() + "\n🎲 " + gen();
  } else if (t.startsWith("/ong")) {
    const hari = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });
    const n = hash("ong" + hari);
    text = "🔥 Nombor ong hari ni\n📅 " + hari + "\n🎲 " + n + "\n🎲 " + n.split("").reverse().join("");
  } else if (t.startsWith("/nama")) {
    const nama = t.replace("/nama", "").trim().toLowerCase();
    if (!nama) text = "Taip contoh: /nama suffah";
    else { const n = hash(nama); text = "✨ Nama " + nama + "\n🎲 " + n + "\n🎲 " + n.split("").reverse().join(""); }
  } else if (t.startsWith("/lahir")) {
    const tarikh = t.replace("/lahir", "").replace(/\D/g, "");
    if (tarikh.length < 8) text = "Taip contoh: /lahir 01012000";
    else { const n = hash(tarikh); text = "🎂 Tarikh lahir " + tarikh + "\n🎲 " + n + "\n🎲 " + n.split("").reverse().join(""); }
  } else if (t.startsWith("/mimpi")) {
    const kata = t.replace("/mimpi", "").trim().toLowerCase();
    if (!kata) text = "Taip contoh: /mimpi ular";
    else {
      const buku = {ular:"4827",ularbesar:"6193",kucing:"2741",anjing:"8305",air:"1946",banjir:"5028",api:"7319",kebakaran:"2864",duit:"9173",emas:"6402",mati:"3581",mayat:"8047",gigi:"1269",gigipatah:"4730",terbang:"8592",jatuh:"3017",hujan:"6485",ikan:"9274",burung:"1836",kereta:"5609",motor:"7142",rumah:"2958",bayi:"8371",mengandung:"4620",hantu:"1094",darah:"5738",menangis:"2461",ketawa:"6903",kahwin:"3147",berak:"7826",kencing:"0594",makan:"4218",minum:"9650",gunung:"2375",laut:"6081",sungai:"3492",pokok:"8716",bunga:"5024",buah:"1368",nasi:"7940",ayam:"2583",lembu:"6317",kambing:"4809",kuda:"9256",gajah:"1743",harimau:"8062",singa:"3597",monyet:"6128",tikus:"0475",labah:"2839",kupu:"7194",bulan:"3650",matahari:"9281",bintang:"1547",awan:"6039",petir:"4712",angin:"8365",tanah:"2904",kubur:"5178",masjid:"0643",sekolah:"7429",kerja:"3816",bos:"9052",kawan:"2674",mak:"4180",ayah:"9531",anak:"6207",isteri:"1849",suami:"7362",ex:"4095"};
      let n = buku[kata.replace(/\s/g, "")] || hash(kata);
      text = "🌙 Mimpi " + kata + "\n🎲 " + n + "\n🎲 " + n.split("").reverse().join("") + "\n\nSemoga ong bro 🍀";
    }
  }
  if (cb) await fetch(`https://api.telegram.org/bot${process.env.TOKEN}/answerCallbackQuery`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ callback_query_id: cb.id }) });
  if (text) await fetch(`https://api.telegram.org/bot${process.env.TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: msg.chat.id, text, reply_markup: markup }) });
  res.status(200).json({ ok: true });
}
