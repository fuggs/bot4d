let ENV = {};
const TG = "https://api.telegram.org";
const tok = () => ENV.BOT_TOKEN || ENV.TOKEN || "";
const seen = new Set();
let lastAlertKey = "";
function isDup(id){ if(seen.has(id)) return true; seen.add(id); if(seen.size>500) for(const v of [...seen].slice(0,250)) seen.delete(v); return false; }
const fmt=n=>n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const sgn=n=>(n>=0?"+":"-")+"$"+fmt(Math.abs(n));
async function tg(name,body){ const r=await fetch(`${TG}/bot${tok()}/${name}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}); return r.ok; }
async function send(chatId,text){ return tg("sendMessage",{chat_id:chatId,text,parse_mode:"HTML",disable_web_page_preview:true}); }
async function jget(url,ms=10000){ const r=await fetch(url,{signal:AbortSignal.timeout(ms)}); if(!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }
function killzone(){
  const myt = new Date(Date.now() + 8*3600*1000);
  const h = myt.getUTCHours(), day = myt.getUTCDay();
  if(day===0 || day===6) return {name:"Weekend, market tutup", aktif:false};
  if(h>=15 && h<18) return {name:"London Killzone 🇬🇧", aktif:true};
  if(h>=20 && h<23) return {name:"New York Killzone 🇺🇸", aktif:true};
  if(h>=8 && h<15) return {name:"Asia Session", aktif:false};
  return {name:"Luar Killzone", aktif:false};
}
const cache = new Map();
async function td(path){
  const hit = cache.get(path);
  if(hit && Date.now()-hit.t < 60000) return hit.d;
  if(!ENV.TWELVE_API_KEY) throw new Error("TWELVE_API_KEY belum masuk dalam Cloudflare");
  const d = await jget(`https://api.twelvedata.com/${path}&apikey=${ENV.TWELVE_API_KEY}`);
  if(d.status === "error" || d.code) throw new Error(d.message || "Twelve Data error");
  cache.set(path,{t:Date.now(),d});
  return d;
}
async function getGoldPrice(){
  const d = await td("price?symbol=XAU/USD");
  const p = parseFloat(d.price); if(!p) throw new Error("Harga XAU/USD tak dapat");
  return p;
}
async function getCandles(interval){
  const map = {"15m":"15min","1h":"1h","4h":"4h","1d":"1day"};
  const d = await td(`time_series?symbol=XAU/USD&interval=${map[interval]}&outputsize=120`);
  if(!Array.isArray(d.values) || !d.values.length) throw new Error("Candle XAU/USD kosong");
  return d.values.slice().reverse().map(v=>({t:Date.parse(v.datetime),o:+v.open,h:+v.high,l:+v.low,c:+v.close}));
}
function atr(c,n=14){ let s=0,k=0; for(let i=Math.max(1,c.length-n);i<c.length;i++){ s+=Math.max(c[i].h-c[i].l,Math.abs(c[i].h-c[i-1].c),Math.abs(c[i].l-c[i-1].c)); k++; } return k?s/k:0; }
function swings(c){ const hi=[],lo=[]; for(let i=2;i<c.length-2;i++){ if(c[i].h>c[i-1].h&&c[i].h>c[i-2].h&&c[i].h>=c[i+1].h&&c[i].h>=c[i+2].h) hi.push({i,p:c[i].h}); if(c[i].l<c[i-1].l&&c[i].l<c[i-2].l&&c[i].l<=c[i+1].l&&c[i].l<=c[i+2].l) lo.push({i,p:c[i].l}); } return {hi,lo}; }
function analyze(c){
  const price=c[c.length-1].c, win=c.slice(-60);
  const rangeHigh=Math.max(...win.map(x=>x.h)), rangeLow=Math.min(...win.map(x=>x.l)), eq=(rangeHigh+rangeLow)/2;
  const {hi,lo}=swings(c); let score=0;
  if(hi.length>=2) score+=hi[hi.length-1].p>hi[hi.length-2].p?1:-1;
  if(lo.length>=2) score+=lo[lo.length-1].p>lo[lo.length-2].p?1:-1;
  score+=price>eq?0.5:-0.5;
  const bias=score>0?"BULLISH":"BEARISH", fvgs=[];
  for(let i=2;i<c.length;i++){ if(c[i].l>c[i-2].h) fvgs.push({type:"bull",lo:c[i-2].h,hi:c[i].l,i}); if(c[i].h<c[i-2].l) fvgs.push({type:"bear",lo:c[i].h,hi:c[i-2].l,i}); }
  return {price,rangeHigh,rangeLow,eq,bias,atr:atr(c),hi,lo,fvgs,zone:price>=eq?"PREMIUM ⬆️":"DISCOUNT ⬇️"};
}
function confirm15(c,dir){
  const a=analyze(c), last=c[c.length-1], body=Math.abs(last.c-last.o);
  if(dir==="short"){ const sw=a.lo[a.lo.length-1]; if(sw&&last.c<sw.p) return "✅ 15m dah pecah bawah swing low, confirmation short ada."; if(last.c<last.o&&body>a.atr*0.7) return "✅ 15m ada candle bearish besar (displacement)."; return "⏳ 15m belum ada confirmation short, tunggu pecah bawah swing low 15m."; }
  const sw=a.hi[a.hi.length-1]; if(sw&&last.c>sw.p) return "✅ 15m dah pecah atas swing high, confirmation long ada."; if(last.c>last.o&&body>a.atr*0.7) return "✅ 15m ada candle bullish besar (displacement)."; return "⏳ 15m belum ada confirmation long, tunggu pecah atas swing high 15m.";
}
function pickTps(cands,entry,risk,dir){
  const eps=Math.max(3,risk*0.5), ok=cands.filter(x=>dir==="long"?x.p>entry+eps:x.p<entry-eps).sort((a,b)=>Math.abs(a.p-entry)-Math.abs(b.p-entry)), out=[];
  for(const x of ok){ if(out.length>=3) break; if(out.some(y=>Math.abs(y.p-x.p)<eps)) continue; out.push(x); }
  let mult=1; while(out.length<3){ const p=dir==="long"?entry+risk*mult:entry-risk*mult, last=out[out.length-1]; if(!last||(dir==="long"?p>last.p+eps:p<last.p-eps)) out.push({p,label:"unjuran RR"}); mult++; if(mult>20) break; }
  return out;
}
async function getAll(){ const [live,cD,c4,c1,c15]=await Promise.all([getGoldPrice(),getCandles("1d"),getCandles("4h"),getCandles("1h"),getCandles("15m")]); return {live,aD:analyze(cD),a4:analyze(c4),a1:analyze(c1),c15}; }
function header(live,aD,a4,a1){
  const kz=killzone();
  return `🗺️ <b>PLAN EMAS (XAU/USD)</b> - Harga live: $${fmt(live)}\n🕐 Session: ${kz.name} ${kz.aktif?"✅ masa entry ICT":"⏳ bukan masa entry, tunggu Killzone"}\n\n📅 Bias Daily: <b>${aD.bias}</b> ${aD.bias==="BULLISH"?"📈":"📉"}\n🕓 Bias 4H: <b>${a4.bias}</b> ${a4.bias===aD.bias?"✅ sehaluan Daily":"⚠️ lawan Daily"}\n🧭 Bias 1H: <b>${a1.bias}</b> ${a1.bias==="BULLISH"?"📈":"📉"} • Zon: ${a1.zone} • ATR14: $${fmt(a1.atr)}\n`;
}
function getZone(dir,live,a1){
  const long=dir==="long"; let zlo,zhi,zlabel;
  if(long){ const f=a1.fvgs.filter(x=>x.type==="bull"&&x.hi<=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live>f.lo-a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bull FVG 1H (discount)";} else{zlo=a1.rangeLow;zhi=a1.rangeLow+(a1.rangeHigh-a1.rangeLow)*0.382;zlabel="Deep discount (dekat swing low)";} }
  else{ const f=a1.fvgs.filter(x=>x.type==="bear"&&x.lo>=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live<f.hi+a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bear FVG 1H (premium)";} else{zlo=a1.eq;zhi=a1.rangeHigh;zlabel="Premium (dekat swing high)";} }
  const minW=a1.atr*0.5;
  if(zhi-zlo<minW){ const mid=(zlo+zhi)/2; zlo=mid-minW/2; zhi=mid+minW/2; zlabel+=" (dilebarkan)"; }
  return {zlo,zhi,zlabel};
}
function planText(dir,live,aD,a4,a1,c15){
  const long=dir==="long";
  const {zlo,zhi,zlabel}=getZone(dir,live,a1);
  const inZone=live>=zlo&&live<=zhi, ref=inZone?live:(long?zhi:zlo);
  let sl=long?zlo-a1.atr*0.25:zhi+a1.atr*0.25; if(Math.abs(ref-sl)<a1.atr*0.75) sl=long?ref-a1.atr*0.75:ref+a1.atr*0.75;
  const risk=Math.abs(ref-sl);
  const cands=long?[...a1.hi.map(x=>({p:x.p,label:"BSL"})),{p:a1.eq,label:"equilibrium"},{p:a1.rangeHigh,label:"range high"}]:[...a1.lo.map(x=>({p:x.p,label:"SSL"})),{p:a1.eq,label:"equilibrium"},{p:a1.rangeLow,label:"range low"}];
  const tps=pickTps(cands,ref,risk,dir), rr2=Math.abs(tps[1].p-ref)/risk;
  const lawan=(long&&a1.bias==="BEARISH")||(!long&&a1.bias==="BULLISH");
  const lawanD=(long&&aD.bias==="BEARISH")||(!long&&aD.bias==="BULLISH");
  const lokasiSalah=(!long&&live<a1.eq)||(long&&live>a1.eq);
  const jarakZon=live<zlo?zlo-live:live>zhi?live-zhi:0;
  const conf=confirm15(c15,dir), kz=killzone();
  const biasOk=!lawanD&&!lawan&&a4.bias===aD.bias;
  const checks=[
    ["Bias Daily/4H/1H sehaluan",biasOk],
    ["Dalam Killzone",kz.aktif],
    ["Lokasi premium/discount betul",!lokasiSalah],
    ["Harga dalam/dekat zon",jarakZon<=a1.atr],
    ["Confirmation 15m",conf.startsWith("✅")],
    ["RR berbaloi",rr2>=1.5&&jarakZon<=a1.atr*2]
  ];
  const skor=checks.filter(x=>x[1]).length;
  const verdict=skor>=5?"🟢 SEDIA, setup layak dipertimbang":skor===4?"🟡 HAMPIR, tunggu satu dua syarat lagi":"🔴 TUNGGU, jangan entry lagi";
  let t=header(live,aD,a4,a1)+"\n";
  t+=`🏆 <b>Skor setup ${dir.toUpperCase()}: ${skor}/6</b>\n`;
  checks.forEach(x=>{ t+=`${x[1]?"✅":"❌"} ${x[0]}\n`; });
  t+=`<b>Verdict: ${verdict}</b>\n\n`;
  t+=inZone?`✅ Harga dah dalam zon entry. RR dikira dari harga live $${fmt(live)}.\n`:`⏳ Harga belum sampai zon. RR dikira dari tepi zon $${fmt(ref)}, tunggu harga ${long?"turun":"naik"} ke zon dulu.\n`;
  if(jarakZon>a1.atr*2) t+=`🚫 Zon jauh sangat, $${fmt(jarakZon)} dari harga (${(jarakZon/a1.atr).toFixed(1)}x ATR). Plan ni tak praktikal buat masa ni, RR nampak cantik sebab entry jauh. Scan semula bila harga dah dekat.\n`;
  if(lawanD) t+=`🚫 Plan ni lawan Bias Daily, ni counter-trend. ICT kata ikut Daily, skip atau kecilkan lot sangat-sangat.\n`;
  else if(lawan) t+=`⚠️ Plan ni lawan bias 1H semasa, tapi sehaluan Daily. Tunggu confirmation 15m.\n`;
  else t+=`✅ Plan sehaluan Daily, 4H, 1H. Ni setup paling bersih.\n`;
  if(lokasiSalah) t+=long?`⚠️ Lokasi salah: harga kat PREMIUM, long kat harga mahal. Tunggu retrace turun ke DISCOUNT (bawah $${fmt(a1.eq)}) dulu.\n`:`⚠️ Lokasi salah: harga kat DISCOUNT, short kat harga murah. Tunggu retrace naik ke PREMIUM (atas $${fmt(a1.eq)}) dulu.\n`;
  else t+=long?`✅ Lokasi betul: long dari DISCOUNT.\n`:`✅ Lokasi betul: short dari PREMIUM.\n`;
  if(jarakZon>a1.atr*2) t+=`⚪ RR 1:${rr2.toFixed(1)} tu tak dikira, zon terlalu jauh.\n`;
  else t+=rr2>=1.5?`🟢 RR cantik (TP2 1:${rr2.toFixed(1)}). Plan ni berbaloi dari segi risiko, tetap tunggu confirmation.\n`:rr2>=1?`🟡 RR sederhana (TP2 1:${rr2.toFixed(1)}). Boleh pertimbang, jangan kejar harga.\n`:`🚫 RR lemah (TP2 1:${rr2.toFixed(1)}). Tak berbaloi entry kat harga ni, tunggu harga masuk lebih dalam ke zon atau skip plan ni.\n`;
  t+=conf+"\n\n";
  t+=`📝 <b>Pelan ${long?"LONG 🟢":"SHORT 🔴"}:</b>\n1️⃣ Entry zon (${zlabel}): $${fmt(zlo)} - $${fmt(zhi)} (rujukan $${fmt(ref)})\n2️⃣ Stop loss: $${fmt(sl)} (jarak ${sgn(sl-ref)})\n`;
  tps.forEach((x,i)=>{ t+=`${i+3}️⃣ TP${i+1}: $${fmt(x.p)} (${x.label} • ${sgn(x.p-ref)} • RR 1:${(Math.abs(x.p-ref)/risk).toFixed(1)})\n`; });
  const s=long?1:-1, p1=ref+s*risk, p2=ref+s*risk*2;
  t+=`\n🛡️ <b>Pengurusan trade (BE):</b>\n• Harga sampai $${fmt(p1)} (profit 1:1), alih SL ke entry $${fmt(ref)}, jadi BE\n• Harga sampai $${fmt(p2)} (profit 1:2), alih SL ke $${fmt(p1)}, lock profit 1:1\n• TP biar jalan, jangan tutup awal sebab takut\n`;
  t+=`\n⚖️ Jarak dalam USD/oz. SL minimum 0.75x ATR supaya RR tak menipu.\n\n⚠️ Bukan nasihat kewangan. Guna risiko sendiri.`;
  return t;
}
async function checkAlert(forceChatId){
  const kz=killzone();
  if(!forceChatId && !kz.aktif) return;
  const {live,aD,a4,a1,c15}=await getAll();
  const dir=a1.bias==="BULLISH"?"long":"short";
  const {zlo,zhi,zlabel}=getZone(dir,live,a1);
  const inZone=live>=zlo&&live<=zhi;
  const jarak=live<zlo?zlo-live:live>zhi?live-zhi:0;
  if(forceChatId){
    return `🔔 <b>Alert ${ENV.CHAT_ID?"hidup":"belum hidup, CHAT_ID belum masuk"}</b>, check tiap 15 minit masa Killzone saja.\n🕐 Session sekarang: ${kz.name} ${kz.aktif?"✅":"⏳ alert senyap masa ni"}\n\nHarga: $${fmt(live)}\nBias Daily: ${aD.bias}\nPlan semasa: ${dir.toUpperCase()} (${zlabel})\nZon: $${fmt(zlo)} - $${fmt(zhi)}\n${inZone?"✅ Harga dah dalam zon sekarang.":"⏳ Jauh lagi $"+fmt(jarak)+" dari zon."}`;
  }
  if(!ENV.CHAT_ID || !inZone) return;
  const key=dir+"-"+Math.round(zlo)+"-"+Math.round(zhi)+"-"+new Date().toISOString().slice(0,13);
  if(key===lastAlertKey) return;
  lastAlertKey=key;
  await send(ENV.CHAT_ID, `🚨 <b>HARGA MASUK ZON ${dir.toUpperCase()}</b> (${kz.name})\n\n`+planText(dir,live,aD,a4,a1,c15));
}
async function handle(text,chatId){
  const cmd=text.trim().toLowerCase().split("@")[0].split(" ")[0];
  if(cmd==="/id") return "🆔 Chat ID kau: <b>"+chatId+"</b>";
  if(cmd==="/alert") return checkAlert(chatId);
  if(cmd==="/start"||cmd==="/menu") return `🤖 <b>ICTtraderX_bot</b>\n\n/harga - Harga XAU/USD semasa\n/ict - Scan ICT (Daily + 4H + 1H + 15m)\n/plan - Pelan auto ikut bias 1H\n/long - Pelan LONG saja\n/short - Pelan SHORT saja\n/alert - Status alert automatik\n/id - Tengok chat ID kau`;
  if(cmd==="/harga"){ const p=await getGoldPrice(); return `💰 Harga XAU/USD semasa: <b>$${fmt(p)}</b>`; }
  if(["/ict","/plan","/long","/short"].includes(cmd)){
    const {live,aD,a4,a1,c15}=await getAll();
    if(cmd==="/ict") return header(live,aD,a4,a1)+`\n📐 Range 1H: $${fmt(a1.rangeLow)} - $${fmt(a1.rangeHigh)}\n⚖️ Equilibrium: $${fmt(a1.eq)}\n📐 Range 4H: $${fmt(a4.rangeLow)} - $${fmt(a4.rangeHigh)}\n📐 Range Daily: $${fmt(aD.rangeLow)} - $${fmt(aD.rangeHigh)}\n\n`+confirm15(c15,a1.bias==="BULLISH"?"long":"short")+`\n\nTaip /plan untuk pelan ikut bias, atau /long /short asing-asing.`;
    const dir=cmd==="/long"?"long":cmd==="/short"?"short":(a1.bias==="BULLISH"?"long":"short");
    return planText(dir,live,aD,a4,a1,c15);
  }
  return `Tak faham bro. Taip /start tengok menu.`;
}
export default {
  async fetch(request, env){
    ENV = env;
    if(request.method === "GET") return new Response("ok");
    let chatId;
    try{
      const update = await request.json();
      if(update.update_id && isDup(update.update_id)) return new Response("dup");
      const msg = update.message || update.edited_message;
      if(!msg || !msg.text) return new Response("no msg");
      chatId = msg.chat.id;
      await send(chatId, await handle(msg.text, chatId));
      return new Response("ok");
    }catch(e){
      if(chatId) await send(chatId, "⚠️ Error: " + (e?.message || e));
      return new Response("ok");
    }
  },
  async scheduled(event, env, ctx){
    ENV = env;
    ctx.waitUntil(checkAlert().catch(()=>{}));
  }
};
