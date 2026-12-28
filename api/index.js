export default async function handler(req, res) {
  const msg = req.body?.message;
  const t = msg?.text || "";
  const gen = () => String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  let text = "";
  if (t.startsWith("/4d")) {
    text = "🍀 TOTO\n🎲 " + gen() + "\n🎲 " + gen() + "\n\n🍀 MAGNUM\n🎲 " + gen() + "\n🎲 " + gen() + "\n\n🍀 KUDA\n🎲 " + gen() + "\n🎲 " + gen();
  } else if (t.startsWith("/mimpi")) {
    const kata = t.replace("/mimpi", "").trim().toLowerCase();
    if (!kata) text = "Taip contoh: /mimpi ular";
    else {
      const buku = {ular:"1234",kucing:"5678",anjing:"9012",air:"3456",api:"7890",duit:"2468",mati:"1357",gigi:"8642",terbang:"9753",hujan:"1122",ikan:"3344",burung:"5566",kereta:"7788",rumah:"9900",bayi:"1212",hantu:"1313",darah:"1414",emas:"1515"};
      let n = buku[kata];
      if (!n) { let h = 0; for (const c of kata) h = (h * 31 + c.charCodeAt(0)) % 10000; n = String(h).padStart(4, "0"); }
      text = "🌙 Mimpi " + kata + "\n🎲 " + n + "\n🎲 " + n.split("").reverse().join("");
    }
  }
  if (text) await fetch(`https://api.telegram.org/bot${process.env.TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: msg.chat.id, text }) });
  res.status(200).json({ ok: true });
}
