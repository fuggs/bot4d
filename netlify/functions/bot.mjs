export default async (req) => {
  if (req.method !== "POST") return new Response("bot hidup");
  const update = await req.json().catch(() => ({}));
  const msg = update.message;
  if (msg?.chat?.id) {
    await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: msg.chat.id,
        text: "🍀 Bot ICT baru hidup bro. /start diterima."
      })
    });
  }
  return new Response("ok");
};
