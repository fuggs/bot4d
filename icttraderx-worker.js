let ENV = {};
const TG = "https://api.telegram.org";
const tok = () => ENV.BOT_TOKEN || ENV.TOKEN || "";
const seen = new Set();
let lastAlertKey = "", lastSbKey = "";
function isDup(id){ if(seen.has(id)) return true; seen.add(id); if(seen.size>500) for(const v of [...seen].slice(0,250)) seen.delete(v); return false; }
const fmt=n=>n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const sgn=n=>(n>=0?"+":"-")+"$"+fmt(Math.abs(n));
async function tg(name,body){ const r=await fetch(`${TG}/bot${tok()}/${name}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}); return r.ok; }
async function send(chatId,text){ return tg("sendMessage",{chat_id:chatId,text,parse_mode:"HTML",disable_web_page_preview:true}); }
async function jget(url,ms=10000){ const r=await fetch(url,{signal:AbortSignal.timeout(ms)}); if(!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }
function mytNow(){ return new Date(Date.now() + 8*3600*1000); }
function killzone(){
  const myt = mytNow(), h = myt.getUTCHours(), day = myt.getUTCDay();
  if(day===0 || day===6) return {name:"Weekend, market tutup", aktif:false};
  if(h>=15 && h<18) return {name:"London Killzone 🇬🇧", aktif:true};
  if(h>=20 && h<23) return {name:"New York Killzone 🇺🇸", aktif:true};
  if(h>=8 && h<15) return {name:"Asia Session", aktif:false};
  return {name:"Luar Killzone", aktif:false};
}
function silverBullet(){
  const myt = mytNow(), h = myt.getUTCHours(), day = myt.getUTCDay();
  if(day===0 || day===6) return {name:"Weekend", aktif:false};
  if(h===15) return {name:"London Silver Bullet 🇬🇧 3-4 petang", aktif:true};
  if(h===22) return {name:"New York Silver Bullet 🇺🇸 10-11 malam", aktif:true};
  return {name:"Luar window Silver Bullet (3-4ptg / 10-11mlm)", aktif:false};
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
async function getSpread(){
  try{
    const d = await td("quote?symbol=XAU/USD");
    const bid=parseFloat(d.bid), ask=parseFloat(d.ask);
    if(bid&&ask&&ask>bid) return ask-bid;
  }catch(e){}
  return null;
}
let newsCache={t:0,list:null};
function normNews(arr){
  return arr.map(x=>{
    const cur=(x.country||x.currency||"").toUpperCase();
    const imp=String(x.impact||"").toLowerCase();
    let time=0;
    if(x.timestamp) time=+x.timestamp>1e12?+x.timestamp:+x.timestamp*1000;
    else if(x.date) time=Date.parse(x.date);
    else if(x.time) time=Date.parse(x.time);
    else if(x.datetime) time=Date.parse(x.datetime);
    return {title:x.title||x.event||x.name||"News",cur,imp,time,forecast:x.forecast||"",previous:x.previous||""};
  }).filter(x=>x.cur==="USD"&&(x.imp==="high"||x.imp==="3")&&x.time).sort((a,b)=>a.time-b.time);
}
async function getNews(){
  if(Date.now()-newsCache.t<30*60000&&newsCache.list) return newsCache.list;
  const urls=["https://pipatlas.com/api/calendar","https://nfs.faireconomy.media/ff_calendar_thisweek.json","https://nfs.faireconomy.media/ff_calendar_nextweek.json"];
  for(const u of urls){
    try{
      const d=await jget(u,8000);
      const arr=Array.isArray(d)?d:(d.events||d.data||d.calendar||[]);
      if(Array.isArray(arr)&&arr.length){
        const list=normNews(arr);
        newsCache={t:Date.now(),list};
        return list;
      }
    }catch(e){}
  }
  return null;
}
function newsStatus(list){
  if(!list) return {unknown:true,block:false,dekat:null,next:null};
  const now=Date.now();
  const dekat=list.find(x=>Math.abs(x.time-now)<=30*60000);
  const next=list.find(x=>x.time>now);
  return {unknown:false,block:!!dekat,dekat:dekat||null,next:next||null};
}
function jamMYT(t){ const d=new Date(t+8*3600*1000); return d.toISOString().slice(5,10)+" "+d.toISOString().slice(11,16); }
function newsText(list){
  if(!list) return `📰 <b>NEWS USD IMPACT TINGGI</b>\n⚠️ Bot tak dapat tarik kalendar sekarang. Dia tak tahu ada news ke tak, jadi jangan anggap selamat. Semak forexfactory.com manual sebelum entry, terutama 8.30 malam.`;
  const st=newsStatus(list), now=Date.now();
  let t=`📰 <b>NEWS USD IMPACT TINGGI</b>\n`;
  if(st.block) t+=`🚫 <b>SEKARANG ZON NEWS</b>: ${st.dekat.title} (${jamMYT(st.dekat.time)} MYT). Jangan entry, tunggu 30 minit lepas news.\n\n`;
  else t+=`✅ Sekarang bukan zon news, selamat dari segi news.\n\n`;
  const akan=list.filter(x=>x.time>now-3600000).slice(0,6);
  if(!akan.length) return t+`Kalendar dapat ditarik, memang tak ada news High USD akan datang dalam jadual.`;
  akan.forEach(x=>{ const min=Math.round((x.time-now)/60000); t+=`• ${jamMYT(x.time)} MYT - ${x.title}${x.forecast?" (forecast "+x.forecast+", previous "+x.previous+")":""} ${min>0?"(lagi "+(min>=60?Math.floor(min/60)+"j "+(min%60)+"m":min+"m")+")":"(dah lepas)"}\n`; });
  t+=`\nBot block entry 30 minit sebelum dan selepas news ni.`;
  return t;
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
function sweep15(c){
  const a=analyze(c), recent=c.slice(-8);
  const swHi=a.hi.filter(x=>x.i<c.length-8).pop(), swLo=a.lo.filter(x=>x.i<c.length-8).pop();
  let out=[];
  if(swHi&&recent.some(x=>x.h>swHi.p&&x.c<swHi.p)) out.push(`🧹 Sweep BSL: 15m cucuk atas $${fmt(swHi.p)} lepas tu tutup balik bawah, liquidity atas dah kena sapu.`);
  if(swLo&&recent.some(x=>x.l<swLo.p&&x.c>swLo.p)) out.push(`🧹 Sweep SSL: 15m cucuk bawah $${fmt(swLo.p)} lepas tu tutup balik atas, liquidity bawah dah kena sapu.`);
  return out.length?out.join("\n"):"🧹 Belum ada liquidity sweep 15m terbaru.";
}
function orderBlock(c1,dir){
  const a=analyze(c1);
  for(let i=c1.length-2;i>Math.max(0,c1.length-40);i--){
    const x=c1[i], next=c1[i+1], body=Math.abs(next.c-next.o);
    if(body<a.atr*0.7) continue;
    if(dir==="long"&&x.c<x.o&&next.c>next.o) return {lo:x.l,hi:x.h};
    if(dir==="short"&&x.c>x.o&&next.c<next.o) return {lo:x.l,hi:x.h};
  }
  return null;
}
function oteZone(dir,a1){
  const r=a1.rangeHigh-a1.rangeLow;
  return dir==="long"?{lo:a1.rangeHigh-0.79*r,hi:a1.rangeHigh-0.62*r}:{lo:a1.rangeLow+0.62*r,hi:a1.rangeLow+0.79*r};
}
function extrasText(dir,live,cD,c1,c15,a1){
  const pd=cD[cD.length-2];
  const ote=oteZone(dir,a1), ob=orderBlock(c1,dir);
  const inOte=live>=ote.lo&&live<=ote.hi;
  let t=`\n🔎 <b>Level ICT:</b>\n`;
  if(pd) t+=`• PDH $${fmt(pd.h)} ${live>pd.h?"(harga dah atas, BSL semalam pecah)":""} • PDL $${fmt(pd.l)} ${live<pd.l?"(harga dah bawah, SSL semalam pecah)":""}\n`;
  t+=`• OTE ${dir.toUpperCase()} (fib 62-79%): $${fmt(ote.lo)} - $${fmt(ote.hi)} ${inOte?"✅ harga dalam OTE":""}\n`;
  t+=ob?`• Order Block 1H ${dir==="long"?"bullish":"bearish"}: $${fmt(ob.lo)} - $${fmt(ob.hi)} ${live>=ob.lo&&live<=ob.hi?"✅ harga dalam OB":""}\n`:`• Order Block 1H: tak jumpa yang jelas\n`;
  t+=sweep15(c15)+"\n";
  return t;
}
function sbScan(c15,dir,live){
  const a=analyze(c15), type=dir==="long"?"bull":"bear";
  const minW=Math.max(1,a.atr*0.15);
  const recent=a.fvgs.filter(f=>f.type===type&&f.i>=c15.length-10&&(f.hi-f.lo)>=minW);
  if(!recent.length) return null;
  const f=recent.sort((x,y)=>Math.abs((x.lo+x.hi)/2-live)-Math.abs((y.lo+y.hi)/2-live))[0];
  const disp=c15[f.i-1], body=Math.abs(disp.c-disp.o);
  return {f,displacement:body>a.atr*0.7,inZone:live>=f.lo&&live<=f.hi,jarak:live<f.lo?f.lo-live:live>f.hi?live-f.hi:0,atr15:a.atr};
}
function sbText(dir,live,aD,c15,news){
  const sb=silverBullet(), scan=sbScan(c15,dir,live), st=newsStatus(news);
  let t=`🥈 <b>SILVER BULLET ${dir.toUpperCase()}</b>\n🕐 ${sb.name} ${sb.aktif?"✅ window tengah buka":"⏳ window belum buka"}\nHarga: $${fmt(live)} • Bias Daily: ${aD.bias}\n`;
  if(st.block) t+=`🚫 ZON NEWS: ${st.dekat.title}, jangan entry walaupun setup cantik.\n`;
  if(st.unknown) t+=`⚠️ News tak dapat semak, tengok ForexFactory manual.\n`;
  t+="\n";
  if(!scan) return t+`❌ Tak ada FVG 15m ${dir==="long"?"bullish":"bearish"} yang cukup saiz dalam 10 candle terakhir. FVG kecil bawah $1 diabaikan. Belum ada setup, tunggu sweep + displacement dulu.`;
  const {f}=scan;
  t+=`${scan.displacement?"✅":"❌"} Displacement lahirkan FVG\n✅ FVG 15m: $${fmt(f.lo)} - $${fmt(f.hi)} (lebar $${fmt(f.hi-f.lo)}, CE $${fmt((f.lo+f.hi)/2)})\n${scan.inZone?"✅ Harga dah dalam FVG, ni zon entry Silver Bullet.":"⏳ Harga jauh $"+fmt(scan.jarak)+" dari FVG, tunggu harga retrace masuk FVG."}\n`;
  t+=sb.aktif&&scan.displacement&&!st.block?"\n🟢 Setup Silver Bullet hidup dalam window dia. Entry kat FVG/CE, SL belakang swing sweep, target liquidity sebelah sana, BE bila 1:1.":"\n🔴 Setup belum lengkap, jangan paksa entry luar window.";
  return t;
}
function pickTps(cands,entry,risk,dir){
  const eps=Math.max(3,risk*0.5), ok=cands.filter(x=>dir==="long"?x.p>entry+eps:x.p<entry-eps).sort((a,b)=>Math.abs(a.p-entry)-Math.abs(b.p-entry)), out=[];
  for(const x of ok){ if(out.length>=3) break; if(out.some(y=>Math.abs(y.p-x.p)<eps)) continue; out.push(x); }
  let mult=1; while(out.length<3){ const p=dir==="long"?entry+risk*mult:entry-risk*mult, last=out[out.length-1]; if(!last||(dir==="long"?p>last.p+eps:p<last.p-eps)) out.push({p,label:"unjuran RR"}); mult++; if(mult>20) break; }
  return out;
}
async function getAll(){ const [live,cD,c4,c1,c15,spread,news]=await Promise.all([getGoldPrice(),getCandles("1d"),getCandles("4h"),getCandles("1h"),getCandles("15m"),getSpread(),getNews()]); return {live,cD,c4,c1,c15,spread,news,aD:analyze(cD),a4:analyze(c4),a1:analyze(c1)}; }
function header(live,aD,a4,a1,spread,news){
  const kz=killzone(), sb=silverBullet(), st=newsStatus(news);
  let t=`🗺️ <b>PLAN EMAS (XAU/USD)</b> - Harga live: $${fmt(live)}\n🕐 Session: ${kz.name} ${kz.aktif?"✅ masa entry ICT":"⏳ bukan masa entry, tunggu Killzone"}\n🥈 Silver Bullet: ${sb.aktif?"✅ "+sb.name:"⏳ "+sb.name}\n`;
  t+=st.unknown?`📰 News: ⚠️ tak dapat semak kalendar, tengok ForexFactory manual\n`:st.block?`📰 News: 🚫 ZON NEWS ${st.dekat.title} (${jamMYT(st.dekat.time)} MYT), jangan entry\n`:st.next?`📰 News High seterusnya: ${st.next.title} ${jamMYT(st.next.time)} MYT\n`:`📰 News: kalendar ok, tak ada High USD akan datang\n`;
  t+=spread!==null&&spread!==undefined?`💱 Spread: $${fmt(spread)} ${spread>0.8?"🚫 mengarut, jangan entry":"✅ normal"}\n`:`💱 Spread: tak dapat baca, semak kat MT5 sebelum entry\n`;
  t+=`\n📅 Bias Daily: <b>${aD.bias}</b> ${aD.bias==="BULLISH"?"📈":"📉"}\n🕓 Bias 4H: <b>${a4.bias}</b> ${a4.bias===aD.bias?"✅ sehaluan Daily":"⚠️ lawan Daily"}\n🧭 Bias 1H: <b>${a1.bias}</b> ${a1.bias==="BULLISH"?"📈":"📉"} • Zon: ${a1.zone} • ATR14: $${fmt(a1.atr)}\n`;
  return t;
}
function getZone(dir,live,a1){
  const long=dir==="long"; let zlo,zhi,zlabel;
  if(long){ const f=a1.fvgs.filter(x=>x.type==="bull"&&x.hi<=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live>f.lo-a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bull FVG 1H (discount)";} else{zlo=a1.rangeLow;zhi=a1.rangeLow+(a1.rangeHigh-a1.rangeLow)*0.382;zlabel="Deep discount (dekat swing low)";} }
  else{ const f=a1.fvgs.filter(x=>x.type==="bear"&&x.lo>=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live<f.hi+a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bear FVG 1H (premium)";} else{zlo=a1.eq;zhi=a1.rangeHigh;zlabel="Premium (dekat swing high)";} }
  const minW=a1.atr*0.5;
  if(zhi-zlo<minW){ const mid=(zlo+zhi)/2; zlo=mid-minW/2; zhi=mid+minW/2; zlabel+=" (dilebarkan)"; }
  return {zlo,zhi,zlabel};
}
function planCalc(dir,live,a1){
  const long=dir==="long", {zlo,zhi,zlabel}=getZone(dir,live,a1);
  const inZone=live>=zlo&&live<=zhi, ref=inZone?live:(long?zhi:zlo);
  let sl=long?zlo-a1.atr*0.25:zhi+a1.atr*0.25; if(Math.abs(ref-sl)<a1.atr*0.75) sl=long?ref-a1.atr*0.75:ref+a1.atr*0.75;
  return {zlo,zhi,zlabel,inZone,ref,sl,risk:Math.abs(ref-sl)};
}
function lotText(modal,risikoPersen,live,a1){
  const dir=a1.bias==="BULLISH"?"long":"short";
  const {ref,sl,risk}=planCalc(dir,live,a1);
  const riskUsd=modal*risikoPersen/100;
  const lot=riskUsd/(risk*100);
  let lotR=Math.floor(lot*100)/100, nota="";
  if(lotR<0.01&&lot>=0.009){ lotR=0.01; nota=`\nℹ️ Lot tepat ${lot.toFixed(4)}, dibundarkan ke minimum 0.01. Risiko sebenar $${fmt(0.01*risk*100)} (${(0.01*risk*100/modal*100).toFixed(2)}% modal), lebih sikit je dari target.`; }
  let t=`🧮 <b>KIRAAN LOT ${dir.toUpperCase()}</b>\nModal: $${fmt(modal)} • Risiko: ${risikoPersen}% = $${fmt(riskUsd)}\nEntry rujukan: $${fmt(ref)} • SL: $${fmt(sl)} • Jarak SL: $${fmt(risk)}\n\n`;
  if(lotR<0.01) return t+`🚫 Lot kiraan ${lot.toFixed(4)}, bawah minimum 0.01. Modal tak cukup untuk risiko ${risikoPersen}% dengan SL sejauh ni. Naikkan modal, naikkan risiko, atau skip trade ni. Jangan paksa 0.01, risiko sebenar jadi $${fmt(0.01*risk*100)} (${(0.01*risk*100/modal*100).toFixed(1)}% modal).`;
  t+=`✅ <b>Lot total: ${lotR.toFixed(2)}</b>${nota}\nKalau kena SL, rugi lebih kurang $${fmt(lotR*risk*100)}.\n\n`;
  if(lotR<0.03) t+=`🔫 Shotgun tak boleh pecah, lot bawah 0.03. Masuk sekali gus ${lotR.toFixed(2)} lot kat tepi zon $${fmt(ref)}. Shotgun 3 lapis baru jalan bila lot total 0.03 ke atas.\n`;
  else{ const l40=Math.max(0.01,Math.floor(lotR*0.4*100)/100), l30=Math.max(0.01,Math.floor(lotR*0.3*100)/100); t+=`🔫 Pecahan Shotgun:\n• Lapis 1 (40%): ${l40.toFixed(2)} lot\n• Lapis 2 (30%): ${l30.toFixed(2)} lot\n• Lapis 3 (30%): ${(lotR-l40-l30).toFixed(2)} lot\n`; }
  t+=`\n⚠️ Kiraan ikut entry rujukan plan semasa. Kalau entry sebenar lain, jarak SL berubah, kira semula.`;
  return t;
}
function planText(dir,live,aD,a4,a1,c15,cD,c1,spread,news){
  const long=dir==="long";
  const {zlo,zhi,zlabel,inZone,ref,sl,risk}=planCalc(dir,live,a1);
  const pd=cD?cD[cD.length-2]:null;
  const cands=long?[...a1.hi.map(x=>({p:x.p,label:"BSL"})),{p:a1.eq,label:"equilibrium"},{p:a1.rangeHigh,label:"range high"},...(pd?[{p:pd.h,label:"PDH"}]:[])]:[...a1.lo.map(x=>({p:x.p,label:"SSL"})),{p:a1.eq,label:"equilibrium"},{p:a1.rangeLow,label:"range low"},...(pd?[{p:pd.l,label:"PDL"}]:[])];
  const tps=pickTps(cands,ref,risk,dir), rr2=Math.abs(tps[1].p-ref)/risk;
  const lawan=(long&&a1.bias==="BEARISH")||(!long&&a1.bias==="BULLISH");
  const lawanD=(long&&aD.bias==="BEARISH")||(!long&&aD.bias==="BULLISH");
  const lokasiSalah=(!long&&live<a1.eq)||(long&&live>a1.eq);
  const jarakZon=live<zlo?zlo-live:live>zhi?live-zhi:0;
  const conf=confirm15(c15,dir), kz=killzone(), st=newsStatus(news);
  const spreadBad=spread!==null&&spread!==undefined&&spread>0.8;
  const biasOk=!lawanD&&!lawan&&a4.bias===aD.bias;
  const newsLabel=st.unknown?"News tak dapat semak, tengok ForexFactory manual":st.block?"Zon news "+st.dekat.title+", jangan entry":spreadBad?"Spread mengarut $"+fmt(spread)+", jangan entry":(spread===null||spread===undefined)?"Bebas news High, spread semak kat MT5":"Bebas news High dan spread normal";
  const checks=[
    ["Bias Daily/4H/1H sehaluan"+(lawanD?" (lawan Daily, counter-trend)":""),biasOk],
    ["Dalam Killzone",kz.aktif],
    ["Lokasi "+(long?"discount":"premium")+" betul (eq $"+fmt(a1.eq)+")",!lokasiSalah],
    ["Harga dalam/dekat zon"+(jarakZon>0?" (jauh $"+fmt(jarakZon)+")":""),jarakZon<=a1.atr],
    ["Confirmation 15m",conf.startsWith("✅")],
    ["RR berbaloi (TP2 1:"+rr2.toFixed(1)+")",rr2>=1.5&&jarakZon<=a1.atr*2],
    [newsLabel,!st.unknown&&!st.block&&!spreadBad]
  ];
  const skor=checks.filter(x=>x[1]).length;
  const verdict=(st.block||spreadBad)?"🚫 BLOCK, news/spread tengah mengarut, jangan entry":skor>=6?"🟢 SEDIA, setup layak dipertimbang":skor===5?"🟡 HAMPIR, tunggu satu dua syarat lagi":"🔴 TUNGGU, jangan entry lagi";
  let t=header(live,aD,a4,a1,spread,news)+"\n";
  t+=`🏆 <b>Skor setup ${dir.toUpperCase()}: ${skor}/7</b>\n`;
  checks.forEach(x=>{ t+=`${x[1]?"✅":"❌"} ${x[0]}\n`; });
  t+=`<b>Verdict: ${verdict}</b>\n`;
  t+=conf+"\n";
  if(cD&&c1) t+=extrasText(dir,live,cD,c1,c15,a1);
  t+=`\n📝 <b>Pelan ${long?"LONG 🟢":"SHORT 🔴"}:</b>\n1️⃣ Entry zon (${zlabel}): $${fmt(zlo)} - $${fmt(zhi)} (rujukan $${fmt(ref)}${inZone?", harga dah dalam zon":", harga belum sampai zon"})\n2️⃣ Stop loss: $${fmt(sl)} (jarak ${sgn(sl-ref)})\n`;
  tps.forEach((x,i)=>{ t+=`${i+3}️⃣ TP${i+1}: $${fmt(x.p)} (${x.label} • ${sgn(x.p-ref)} • RR 1:${(Math.abs(x.p-ref)/risk).toFixed(1)})\n`; });
  const mid=(zlo+zhi)/2;
  const layers=long?[[zhi,"40% tepi zon"],[mid,"30% tengah zon (CE)"],[zlo,"30% hujung zon"]]:[[zlo,"40% tepi zon"],[mid,"30% tengah zon (CE)"],[zhi,"30% hujung zon"]];
  t+=`\n🔫 <b>Entry Shotgun (tabur 3 lapis, SL sama):</b>\n`;
  layers.forEach(x=>{ t+=`• $${fmt(x[0])} - ${x[1]}\n`; });
  t+=`Risiko total tetap sama, bahagi lot ikut peratus tu. Kira lot: /lot modal risiko, contoh /lot 1000 1\n`;
  const s=long?1:-1, p1=ref+s*risk, p2=ref+s*risk*2;
  t+=`\n🛡️ <b>Pengurusan trade (BE):</b>\n• Harga sampai $${fmt(p1)} (profit 1:1), alih SL ke entry $${fmt(ref)}, jadi BE\n• Harga sampai $${fmt(p2)} (profit 1:2), alih SL ke $${fmt(p1)}, lock profit 1:1\n• TP biar jalan, jangan tutup awal sebab takut\n`;
  t+=`\n⚠️ Bukan nasihat kewangan. Guna risiko sendiri.`;
  return t;
}
async function checkAlert(forceChatId){
  const kz=killzone();
  if(!forceChatId && !kz.aktif) return;
  const {live,aD,a4,a1,c15,cD,c1,spread,news}=await getAll();
  const dir=a1.bias==="BULLISH"?"long":"short";
  const {zlo,zhi,zlabel}=getZone(dir,live,a1);
  const inZone=live>=zlo&&live<=zhi;
  const jarak=live<zlo?zlo-live:live>zhi?live-zhi:0;
  const st=newsStatus(news);
  if(forceChatId){
    return `🔔 <b>Alert ${ENV.CHAT_ID?"hidup":"belum hidup, CHAT_ID belum masuk"}</b>, check tiap 15 minit masa Killzone saja.\n🕐 Session sekarang: ${kz.name} ${kz.aktif?"✅":"⏳ alert senyap masa ni"}\n🥈 Silver Bullet: ${silverBullet().name}\n📰 News: ${st.unknown?"⚠️ tak dapat semak":st.block?"🚫 zon news "+st.dekat.title:"✅ bebas news"}\n💱 Spread: ${spread!==null&&spread!==undefined?"$"+fmt(spread):"tak dapat baca"}\n\nHarga: $${fmt(live)}\nBias Daily: ${aD.bias}\nPlan semasa: ${dir.toUpperCase()} (${zlabel})\nZon: $${fmt(zlo)} - $${fmt(zhi)}\n${inZone?"✅ Harga dah dalam zon sekarang.":"⏳ Jauh lagi $"+fmt(jarak)+" dari zon."}`;
  }
  if(!ENV.CHAT_ID) return;
  if(st.block||(spread!==null&&spread!==undefined&&spread>0.8)){
    const key="block-"+new Date().toISOString().slice(0,13);
    if(key!==lastSbKey){ lastSbKey=key; await send(ENV.CHAT_ID,`🚨 <b>${st.block?"ZON NEWS":"SPREAD MENGARUT"}</b>\n${st.block?st.dekat.title+" ("+jamMYT(st.dekat.time)+" MYT)":"Spread $"+fmt(spread)}\nJangan entry baru. Kalau tengah ada posisi dan belum BE, pertimbang tutup manual, bot tak boleh cutloss untuk kau.`); }
    return;
  }
  const sb=silverBullet(), scan=sbScan(c15,dir,live);
  if(sb.aktif&&scan&&scan.displacement&&scan.inZone){
    const key="sb-"+dir+"-"+Math.round(scan.f.lo)+"-"+new Date().toISOString().slice(0,13);
    if(key!==lastSbKey){ lastSbKey=key; await send(ENV.CHAT_ID,`🚨 <b>SILVER BULLET ${dir.toUpperCase()}</b>\n\n`+sbText(dir,live,aD,c15,news)); }
  }
  if(!inZone) return;
  const key=dir+"-"+Math.round(zlo)+"-"+Math.round(zhi)+"-"+new Date().toISOString().slice(0,13);
  if(key===lastAlertKey) return;
  lastAlertKey=key;
  await send(ENV.CHAT_ID, `🚨 <b>HARGA MASUK ZON ${dir.toUpperCase()}</b> (${kz.name})\n\n`+planText(dir,live,aD,a4,a1,c15,cD,c1,spread,news));
}
async function handle(text,chatId){
  const parts=text.trim().toLowerCase().split(/\s+/);
  const cmd=parts[0].split("@")[0];
  if(cmd==="/id") return "🆔 Chat ID kau: <b>"+chatId+"</b>";
  if(cmd==="/alert") return checkAlert(chatId);
  if(cmd==="/news") return newsText(await getNews());
  if(cmd==="/start"||cmd==="/menu") return `🤖 <b>ICTtraderX_bot</b>\n\n/harga - Harga XAU/USD semasa\n/ict - Scan ICT (Daily + 4H + 1H + 15m)\n/plan - Pelan auto ikut bias 1H\n/long - Pelan LONG saja\n/short - Pelan SHORT saja\n/sb - Scan Silver Bullet\n/news - News USD impact tinggi\n/lot 1000 1 - Kira lot, modal $1000 risiko 1%\n/alert - Status alert automatik\n/id - Tengok chat ID kau`;
  if(cmd==="/harga"){ const [p,spread]=await Promise.all([getGoldPrice(),getSpread()]); return `💰 Harga XAU/USD semasa: <b>$${fmt(p)}</b>${spread!==null?"\n💱 Spread: $"+fmt(spread)+(spread>0.8?" 🚫 mengarut":" ✅ normal"):"\n💱 Spread tak dapat baca, semak kat MT5"}`; }
  if(cmd==="/lot"){
    const modal=parseFloat(parts[1]), risiko=parseFloat(parts[2]);
    if(!modal||!risiko) return `🧮 Cara guna: /lot modal risiko\nContoh: /lot 1000 1\nMaksudnya modal $1000, risiko 1% = $10.`;
    const {live,a1}=await getAll();
    return lotText(modal,risiko,live,a1);
  }
  if(["/ict","/plan","/long","/short","/sb"].includes(cmd)){
    const {live,aD,a4,a1,c15,cD,c1,spread,news}=await getAll();
    const dirBias=a1.bias==="BULLISH"?"long":"short";
    if(cmd==="/sb") return sbText(dirBias,live,aD,c15,news);
    if(cmd==="/ict") return header(live,aD,a4,a1,spread,news)+`\n📐 Range 1H: $${fmt(a1.rangeLow)} - $${fmt(a1.rangeHigh)}\n⚖️ Equilibrium: $${fmt(a1.eq)}\n📐 Range 4H: $${fmt(a4.rangeLow)} - $${fmt(a4.rangeHigh)}\n📐 Range Daily: $${fmt(aD.rangeLow)} - $${fmt(aD.rangeHigh)}\n`+extrasText(dirBias,live,cD,c1,c15,a1)+`\n`+confirm15(c15,dirBias)+`\n\nTaip /plan untuk pelan ikut bias, atau /long /short asing-asing.`;
    const dir=cmd==="/long"?"long":cmd==="/short"?"short":dirBias;
    return planText(dir,live,aD,a4,a1,c15,cD,c1,spread,news);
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
