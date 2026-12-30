async function yahoo(interval, range) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=${interval}&range=${range}`;
  const d = await jget(url);
  const r = d?.chart?.result?.[0];
  if (!r || !r.timestamp) throw new Error("Yahoo tak bagi data, cuba lagi seminit");
  const q = r.indicators.quote[0];
  const out = [];
  for (let i = 0; i < r.timestamp.length; i++) {
    if (q.open[i] == null || q.close[i] == null) continue;
    out.push({ t: r.timestamp[i] * 1000, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i] });
  }
  if (!out.length) throw new Error("Candle kosong, market tutup kot");
  return { candles: out, price: r.meta.regularMarketPrice };
}
