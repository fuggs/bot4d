export default async function handler(req, res) {
  const msg = req.body?.message;
  if (msg?.text?.startsWith("/4d")) {
    const gen = () => String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    const text =
      "🍀 TOTO\n🎲 " + gen() + "\n🎲 " + gen() + "\n\n" +
      "🍀 MAGNUM\n🎲 " + gen() + "\n🎲 " + gen() + "\n\n" +
      "🍀 KUDA\n🎲 " + gen() + "\n🎲 " + gen();
    await fetch(`https://api.telegram.org/bot${process.env.TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: msg.chat.id, text })
    });
  }
  res.status(200).json({ ok: true });
}
