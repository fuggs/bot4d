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
  if(day===0 || day===6) return {name:"Weekend, market tutup", aktif:false};let ENV = {};
const TG = "https://api.telegram.org";
const tok = () => ENV.BOT_TOKEN || ENV.TOKEN || "";
const seen = new Set();
let lastAlertKey = "", lastSbKey = "";
function isDup(id){ if(seen.has(id)) return true; seen.add(id); if(seen.size>500) for(const v of [...seen].slice(0,250)) seen.delete(v); return false; }
const fmt=n=>n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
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
  const myt = mytNow(), h = myt.getUTCHours(), m = myt.getUTCMinutes(), day = myt.getUTCDay();
  if(day===0 || day===6) return {name:"Weekend", aktif:false, macro:false};
  const macro = (m>=20 && m<40) || m>=50;
  if(h===15) return {name:"London Silver Bullet 🇬🇧 3-4 petang", aktif:true, macro};
  if(h===22) return {name:"New York Silver Bullet 🇺🇸 10-11 malam", aktif:true, macro};
  return {name:"Luar window Silver Bullet (3-4ptg / 10-11mlm)", aktif:false, macro:false};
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
async function getGoldPrice(){ const d = await td("price?symbol=XAU/USD"); const p = parseFloat(d.price); if(!p) throw new Error("Harga XAU/USD tak dapat"); return p; }
async function getSpread(){ try{ const d = await td("quote?symbol=XAU/USD"); const bid=parseFloat(d.bid), ask=parseFloat(d.ask); if(bid&&ask&&ask>bid) return ask-bid; }catch(e){} return null; }
let newsCache={t:0,list:null};
function normNews(arr){
  return arr.map(x=>{
    const cur=(x.country||x.currency||"").toUpperCase(), imp=String(x.impact||"").toLowerCase();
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
    try{ const d=await jget(u,8000); const arr=Array.isArray(d)?d:(d.events||d.data||d.calendar||[]);
      if(Array.isArray(arr)&&arr.length){ const list=normNews(arr); newsCache={t:Date.now(),list}; return list; }
    }catch(e){}
  }
  return null;
}
function newsStatus(list){
  if(!list) return {unknown:true,block:false,dekat:null,next:null};
  const now=Date.now(), dekat=list.find(x=>Math.abs(x.time-now)<=30*60000), next=list.find(x=>x.time>now);
  return {unknown:false,block:!!dekat,dekat:dekat||null,next:next||null};
}
function jamMYT(t){ const d=new Date(t+8*3600*1000); return d.toISOString().slice(5,10)+" "+d.toISOString().slice(11,16); }
function newsText(list){
  if(!list) return `📰 <b>NEWS USD IMPACT TINGGI</b>\n⚠️ Bot tak dapat tarik kalendar. Semak forexfactory.com manual.`;
  const st=newsStatus(list), now=Date.now();
  let t=`📰 <b>NEWS USD IMPACT TINGGI</b>\n`+(st.block?`🚫 <b>ZON NEWS</b>: ${st.dekat.title} (${jamMYT(st.dekat.time)} MYT)\n\n`:`✅ Bukan zon news.\n\n`);
  const akan=list.filter(x=>x.time>now-3600000).slice(0,6);
  if(!akan.length) return t+`Tak ada news High USD akan datang.`;
  akan.forEach(x=>{ const min=Math.round((x.time-now)/60000); t+=`• ${jamMYT(x.time)} MYT - ${x.title} ${min>0?"(lagi "+min+"m)":"(dah lepas)"}\n`; });
  return t+`\nBot block 30 minit sebelum/selepas news.`;
}
async function getCandles(interval){
  const map = {"5m":"5min","15m":"15min","1h":"1h","4h":"4h","1d":"1day"};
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
  if(dir==="short"){ const sw=a.lo[a.lo.length-1]; if(sw&&last.c<sw.p) return "✅ 15m pecah bawah swing low."; if(last.c<last.o&&body>a.atr*0.7) return "✅ 15m displacement bearish."; return "⏳ 15m belum confirmation short."; }
  const sw=a.hi[a.hi.length-1]; if(sw&&last.c>sw.p) return "✅ 15m pecah atas swing high."; if(last.c>last.o&&body>a.atr*0.7) return "✅ 15m displacement bullish."; return "⏳ 15m belum confirmation long.";
}
function sweep15(c){
  const a=analyze(c), recent=c.slice(-8);
  const swHi=a.hi.filter(x=>x.i<c.length-8).pop(), swLo=a.lo.filter(x=>x.i<c.length-8).pop();
  let out=[];
  if(swHi&&recent.some(x=>x.h>swHi.p&&x.c<swHi.p)) out.push(`🧹 Sweep BSL atas $${fmt(swHi.p)}.`);
  if(swLo&&recent.some(x=>x.l<swLo.p&&x.c>swLo.p)) out.push(`🧹 Sweep SSL bawah $${fmt(swLo.p)}.`);
  return out.length?out.join("\n"):"🧹 Belum ada sweep 15m terbaru.";
}
function orderBlock(c1,dir){
  const a=analyze(c1);
  for(let i=c1.length-2;i>Math.max(0,c1.length-40);i--){
    const x=c1[i], next=c1[i+1];
    if(Math.abs(next.c-next.o)<a.atr*0.7) continue;
    if(dir==="long"&&x.c<x.o&&next.c>next.o) return {lo:x.l,hi:x.h};
    if(dir==="short"&&x.c>x.o&&next.c<next.o) return {lo:x.l,hi:x.h};
  }
  return null;
}
function oteZone(dir,a1){ const r=a1.rangeHigh-a1.rangeLow; return dir==="long"?{lo:a1.rangeHigh-0.79*r,hi:a1.rangeHigh-0.62*r}:{lo:a1.rangeLow+0.62*r,hi:a1.rangeLow+0.79*r}; }
function extrasText(dir,live,cD,c1,c15,a1){
  const pd=cD[cD.length-2], ote=oteZone(dir,a1), ob=orderBlock(c1,dir);
  let t=`\n🔎 <b>Level ICT:</b>\n`;
  if(pd) t+=`• PDH $${fmt(pd.h)} • PDL $${fmt(pd.l)}\n`;
  t+=`• OTE: $${fmt(ote.lo)} - $${fmt(ote.hi)} ${live>=ote.lo&&live<=ote.hi?"✅":""}\n`;
  t+=ob?`• OB 1H: $${fmt(ob.lo)} - $${fmt(ob.hi)}\n`:`• OB 1H: tak jumpa\n`;
  return t+sweep15(c15)+"\n";
}
function sweepMss(c,dir){
  const a=analyze(c), start=Math.max(0,c.length-24);
  if(dir==="long"){
    const swLo=a.lo.filter(x=>x.i<start+12).pop();
    const sweep=swLo?c.slice(start).find(x=>x.l<swLo.p&&x.c>swLo.p):null;
    const swHi=a.hi.filter(x=>!sweep||x.i<c.indexOf(sweep)).pop();
    return {sweep:!!sweep,sweepP:swLo?swLo.p:null,mss:swHi?c.slice(start).some(x=>x.c>swHi.p):false,mssP:swHi?swHi.p:null,sl:sweep?sweep.l:null};
  }
  const swHi=a.hi.filter(x=>x.i<start+12).pop();
  const sweep=swHi?c.slice(start).find(x=>x.h>swHi.p&&x.c<swHi.p):null;
  const swLo=a.lo.filter(x=>!sweep||x.i<c.indexOf(sweep)).pop();
  return {sweep:!!sweep,sweepP:swHi?swHi.p:null,mss:swLo?c.slice(start).some(x=>x.c<swLo.p):false,mssP:swLo?swLo.p:null,sl:sweep?sweep.h:null};
}
function sbScan(c5,dir,live){
  const a=analyze(c5), type=dir==="long"?"bull":"bear", sm=sweepMss(c5,dir);
  const minW=Math.max(0.5,a.atr*0.15), maxJarak=Math.max(6,a.atr*3);
  const recent=a.fvgs.filter(f=>{
    if(f.type!==type||f.i<c5.length-12||(f.hi-f.lo)<minW) return false;
    const jarak=live<f.lo?f.lo-live:live>f.hi?live-f.hi:0;
    if(jarak>maxJarak) return false;
    const ce=(f.lo+f.hi)/2, sl=sm.sl!==null?sm.sl:(dir==="long"?f.lo-a.atr*0.5:f.hi+a.atr*0.5), risk=Math.abs(ce-sl);
    if(dir==="long"&&live>ce+risk*2) return false;
    if(dir==="short"&&live<ce-risk*2) return false;
    return true;
  });
  if(!recent.length) return {f:null,...sm,displacement:false,inZone:false,atr5:a.atr};
  const f=recent.sort((x,y)=>Math.abs((x.lo+x.hi)/2-live)-Math.abs((y.lo+y.hi)/2-live))[0];
  const disp=c5[f.i-1];
  return {f,...sm,displacement:Math.abs(disp.c-disp.o)>a.atr*0.7,inZone:live>=f.lo&&live<=f.hi,jarak:live<f.lo?f.lo-live:live>f.hi?live-f.hi:0,atr5:a.atr};
}
function sbText(dir,live,aD,c5,news){
  const sb=silverBullet(), scan=sbScan(c5,dir,live), st=newsStatus(news);
  let t=`🥈 <b>SILVER BULLET ${dir.toUpperCase()}</b>\n🕐 ${sb.name} ${sb.aktif?"✅ window buka":"⏳ window belum buka"} ${sb.aktif?(sb.macro?"• ✅ MACRO":"• ⏳ luar macro"):""}\nHarga: $${fmt(live)} • Bias Daily: ${aD.bias}\n`;
  if(st.block) t+=`🚫 ZON NEWS: ${st.dekat.title}, jangan entry.\n`;
  if(st.unknown) t+=`⚠️ News tak dapat semak, tengok ForexFactory manual.\n`;
  t+=`\n${scan.sweep?"✅":"❌"} Liquidity Sweep 5m${scan.sweepP?" ($"+fmt(scan.sweepP)+")":""}\n${scan.mss?"✅":"❌"} MSS 5m${scan.mssP?" (pecah $"+fmt(scan.mssP)+")":""}\n${scan.displacement?"✅":"❌"} Displacement\n`;
  if(!scan.f) return t+`❌ Tak ada FVG 5m segar. FVG lama/jauh/TP dah lepas dibuang. Belum ada setup, tunggu sweep + MSS + displacement baru.`;
  const f=scan.f, entry=(f.lo+f.hi)/2;
  const sl=scan.sl!==null?scan.sl:(dir==="long"?f.lo-scan.atr5*0.5:f.hi+scan.atr5*0.5);
  const risk=Math.abs(entry-sl), tp=dir==="long"?entry+risk*2:entry-risk*2;
  t+=`✅ FVG 5m: $${fmt(f.lo)} - $${fmt(f.hi)} (CE $${fmt(entry)})\n${scan.inZone?"✅ Harga dah dalam FVG.":"⏳ Harga jauh $"+fmt(scan.jarak)+" dari FVG, tunggu retrace."}\n`;
  t+=`\n📝 Entry CE: $${fmt(entry)}\n🛑 SL: $${fmt(sl)} (jarak $${fmt(risk)})\n🎯 TP 1:2: $${fmt(tp)} • BE bila 1:1 ($${fmt(dir==="long"?entry+risk:entry-risk)})\n`;
  const lengkap=sb.aktif&&sb.macro&&scan.sweep&&scan.mss&&scan.displacement&&scan.inZone&&!st.block;
  return t+(lengkap?"\n🟢 SETUP LENGKAP dalam macro.":"\n🔴 Setup belum lengkap, jangan paksa entry.");
}
function pickTps(cands,entry,risk,dir){
  const eps=Math.max(3,risk*0.5), ok=cands.filter(x=>dir==="long"?x.p>entry+eps:x.p<entry-eps).sort((a,b)=>Math.abs(a.p-entry)-Math.abs(b.p-entry)), out=[];
  for(const x of ok){ if(out.length>=3) break; if(out.some(y=>Math.abs(y.p-x.p)<eps)) continue; out.push(x); }
  let mult=1; while(out.length<3){ const p=dir==="long"?entry+risk*mult:entry-risk*mult, last=out[out.length-1]; if(!last||(dir==="long"?p>last.p+eps:p<last.p-eps)) out.push({p,label:"unjuran RR"}); mult++; if(mult>20) break; }
  return out;
}
async function getAll(){ const [live,cD,c4,c1,c15,c5,spread,news]=await Promise.all([getGoldPrice(),getCandles("1d"),getCandles("4h"),getCandles("1h"),getCandles("15m"),getCandles("5m"),getSpread(),getNews()]); return {live,cD,c4,c1,c15,c5,spread,news,aD:analyze(cD),a4:analyze(c4),a1:analyze(c1)}; }
function header(live,aD,a4,a1,spread,news){
  const kz=killzone(), sb=silverBullet(), st=newsStatus(news);
  let t=`🗺️ <b>PLAN EMAS (XAU/USD)</b> - $${fmt(live)}\n🕐 ${kz.name} ${kz.aktif?"✅":"⏳"}\n🥈 ${sb.aktif?"✅ "+sb.name+(sb.macro?" • MACRO":" • luar macro"):"⏳ "+sb.name}\n`;
  t+=st.unknown?`📰 News: ⚠️ tak dapat semak\n`:st.block?`📰 News: 🚫 ${st.dekat.title}\n`:st.next?`📰 News seterusnya: ${st.next.title} ${jamMYT(st.next.time)} MYT\n`:`📰 News: tak ada High USD\n`;
  t+=spread!==null&&spread!==undefined?`💱 Spread: $${fmt(spread)} ${spread>0.8?"🚫":"✅"}\n`:`💱 Spread: semak MT5\n`;
  return t+`\n📅 Daily: <b>${aD.bias}</b> • 🕓 4H: <b>${a4.bias}</b> • 🧭 1H: <b>${a1.bias}</b> • ${a1.zone}\n`;
}
function getZone(dir,live,a1){
  const long=dir==="long"; let zlo,zhi,zlabel;
  if(long){ const f=a1.fvgs.filter(x=>x.type==="bull"&&x.hi<=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live>f.lo-a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bull FVG 1H";} else{zlo=a1.rangeLow;zhi=a1.rangeLow+(a1.rangeHigh-a1.rangeLow)*0.382;zlabel="Deep discount";} }
  else{ const f=a1.fvgs.filter(x=>x.type==="bear"&&x.lo>=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live<f.hi+a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bear FVG 1H";} else{zlo=a1.eq;zhi=a1.rangeHigh;zlabel="Premium";} }
  const minW=a1.atr*0.5;
  if(zhi-zlo<minW){ const mid=(zlo+zhi)/2; zlo=mid-minW/2; zhi=mid+minW/2; }
  return {zlo,zhi,zlabel};
}
function planCalc(dir,live,a1){
  const long=dir==="long", {zlo,zhi,zlabel}=getZone(dir,live,a1);
  const inZone=live>=zlo&&live<=zhi, ref=inZone?live:(long?zhi:zlo);
  let sl=long?zlo-a1.atr*0.25:zhi+a1.atr*0.25; if(Math.abs(ref-sl)<a1.atr*0.75) sl=long?ref-a1.atr*0.75:ref+a1.atr*0.75;
  return {zlo,zhi,zlabel,inZone,ref,sl,risk:Math.abs(ref-sl)};
}
function lotText(modal,risiko,live,a1){
  const dir=a1.bias==="BULLISH"?"long":"short", {ref,sl,risk}=planCalc(dir,live,a1);
  const riskUsd=modal*risiko/100, lot=riskUsd/(risk*100);
  let lotR=Math.floor(lot*100)/100;
  if(lotR<0.01&&lot>=0.009) lotR=0.01;
  let t=`🧮 <b>LOT ${dir.toUpperCase()}</b>\nModal $${fmt(modal)} • Risiko ${risiko}% = $${fmt(riskUsd)}\nEntry $${fmt(ref)} • SL $${fmt(sl)} • Jarak $${fmt(risk)}\n\n`;
  if(lotR<0.01) return t+`🚫 Lot bawah minimum 0.01, jangan paksa.`;
  t+=`✅ <b>Lot: ${lotR.toFixed(2)}</b> • Rugi kalau SL $${fmt(lotR*risk*100)}\n`;
  if(lotR>=0.03){ const l40=Math.max(0.01,Math.floor(lotR*0.4*100)/100), l30=Math.max(0.01,Math.floor(lotR*0.3*100)/100); t+=`🔫 Shotgun: ${l40.toFixed(2)} / ${l30.toFixed(2)} / ${(lotR-l40-l30).toFixed(2)}\n`; }
  return t;
}
function planText(dir,live,aD,a4,a1,c15,cD,c1,spread,news){
  const long=dir==="long", {zlo,zhi,zlabel,ref,sl,risk}=planCalc(dir,live,a1), pd=cD[cD.length-2];
  const cands=long?[...a1.hi.map(x=>({p:x.p,label:"BSL"})),{p:a1.eq,label:"EQ"},{p:a1.rangeHigh,label:"range high"},{p:pd.h,label:"PDH"}]:[...a1.lo.map(x=>({p:x.p,label:"SSL"})),{p:a1.eq,label:"EQ"},{p:a1.rangeLow,label:"range low"},{p:pd.l,label:"PDL"}];
  const tps=pickTps(cands,ref,risk,dir), rr2=Math.abs(tps[1].p-ref)/risk;
  const lawanD=(long&&aD.bias==="BEARISH")||(!long&&aD.bias==="BULLISH"), lawan=(long&&a1.bias==="BEARISH")||(!long&&a1.bias==="BULLISH");
  const lokasiSalah=(!long&&live<a1.eq)||(long&&live>a1.eq), jarakZon=live<zlo?zlo-live:live>zhi?live-zhi:0;
  const conf=confirm15(c15,dir), kz=killzone(), st=newsStatus(news), spreadBad=spread!==null&&spread!==undefined&&spread>0.8;
  const checks=[["Bias sehaluan",!lawanD&&!lawan&&a4.bias===aD.bias],["Killzone",kz.aktif],["Lokasi betul",!lokasiSalah],["Dekat zon",jarakZon<=a1.atr],["Confirmation 15m",conf.startsWith("✅")],["RR TP2 1:"+rr2.toFixed(1),rr2>=1.5],["Bebas news/spread",!st.unknown&&!st.block&&!spreadBad]];
  const skor=checks.filter(x=>x[1]).length;
  let t=header(live,aD,a4,a1,spread,news)+`\n🏆 <b>Skor ${dir.toUpperCase()}: ${skor}/7</b>\n`;
  checks.forEach(x=>t+=`${x[1]?"✅":"❌"} ${x[0]}\n`);
  t+=`<b>${(st.block||spreadBad)?"🚫 BLOCK":skor>=6?"🟢 SEDIA":skor===5?"🟡 HAMPIR":"🔴 TUNGGU"}</b>\n`+conf+"\n"+extrasText(dir,live,cD,c1,c15,a1);
  t+=`\n📝 <b>${long?"LONG 🟢":"SHORT 🔴"}</b> Entry (${zlabel}): $${fmt(zlo)} - $${fmt(zhi)}\n🛑 SL: $${fmt(sl)}\n`;
  tps.forEach((x,i)=>t+=`🎯 TP${i+1}: $${fmt(x.p)} (${x.label} RR 1:${(Math.abs(x.p-ref)/risk).toFixed(1)})\n`);
  const mid=(zlo+zhi)/2;
  t+=`🔫 Shotgun: $${fmt(long?zhi:zlo)} 40% • $${fmt(mid)} 30% • $${fmt(long?zlo:zhi)} 30%\n🛡️ BE 1:1 di $${fmt(ref+(long?risk:-risk))}\n⚠️ Bukan nasihat kewangan.`;
  return t;
}
async function checkAlert(forceChatId){
  const kz=killzone(), sb=silverBullet();
  if(!forceChatId && !kz.aktif) return;
  const {live,aD,a4,a1,c15,c5,cD,c1,spread,news}=await getAll();
  const dir=a1.bias==="BULLISH"?"long":"short", {zlo,zhi,zlabel}=getZone(dir,live,a1);
  const inZone=live>=zlo&&live<=zhi, st=newsStatus(news);
  if(forceChatId) return `🔔 <b>Alert ${ENV.CHAT_ID?"hidup":"CHAT_ID belum masuk"}</b>\n🕐 ${kz.name}\n🥈 ${sb.name}${sb.aktif?(sb.macro?" • MACRO ✅":" • luar macro"):""}\nHarga $${fmt(live)} • ${dir.toUpperCase()} ${zlabel} $${fmt(zlo)} - $${fmt(zhi)} ${inZone?"✅ dalam zon":"⏳ luar zon"}`;
  if(!ENV.CHAT_ID) return;
  if(st.block||(spread!==null&&spread!==undefined&&spread>0.8)){
    const key="block-"+new Date().toISOString().slice(0,13);
    if(key!==lastSbKey){ lastSbKey=key; await send(ENV.CHAT_ID,`🚨 <b>${st.block?"ZON NEWS":"SPREAD MENGARUT"}</b>\nJangan entry baru.`); }
    return;
  }
  const scan=sbScan(c5,dir,live);
  if(sb.aktif&&sb.macro&&scan.f&&scan.sweep&&scan.mss&&scan.displacement&&scan.inZone){
    const key="sb-"+dir+"-"+Math.round(scan.f.lo)+"-"+new Date().toISOString().slice(0,13);
    if(key!==lastSbKey){ lastSbKey=key; await send(ENV.CHAT_ID,`🚨 <b>SILVER BULLET ${dir.toUpperCase()}</b>\n\n`+sbText(dir,live,aD,c5,news)); }
  }
  if(!inZone) return;
  const key=dir+"-"+Math.round(zlo)+"-"+Math.round(zhi)+"-"+new Date().toISOString().slice(0,13);
  if(key===lastAlertKey) return;
  lastAlertKey=key;
  await send(ENV.CHAT_ID,`🚨 <b>HARGA MASUK ZON ${dir.toUpperCase()}</b>\n\n`+planText(dir,live,aD,a4,a1,c15,cD,c1,spread,news));
}
async function handle(text,chatId){
  const parts=text.trim().toLowerCase().split(/\s+/), cmd=parts[0].split("@")[0];
  if(cmd==="/id") return "🆔 Chat ID: <b>"+chatId+"</b>";
  if(cmd==="/alert") return checkAlert(chatId);
  if(cmd==="/news") return newsText(await getNews());
  if(cmd==="/start"||cmd==="/menu") return `🤖 <b>ICTtraderX_bot</b>\n/harga\n/ict\n/plan\n/long\n/short\n/sb\n/sb long\n/sb short\n/news\n/lot 1000 1\n/alert\n/id`;
  if(cmd==="/harga"){ const [p,spread]=await Promise.all([getGoldPrice(),getSpread()]); return `💰 XAU/USD: <b>$${fmt(p)}</b>${spread!==null?"\n💱 Spread: $"+fmt(spread):""}`; }
  if(cmd==="/lot"){ const modal=parseFloat(parts[1]), risiko=parseFloat(parts[2]); if(!modal||!risiko) return `🧮 /lot 1000 1`; const {live,a1}=await getAll(); return lotText(modal,risiko,live,a1); }
  if(["/ict","/plan","/long","/short","/sb"].includes(cmd)){
    const {live,aD,a4,a1,c15,c5,cD,c1,spread,news}=await getAll(), dirBias=a1.bias==="BULLISH"?"long":"short";
    if(cmd==="/sb") return sbText(parts[1]==="long"||parts[1]==="short"?parts[1]:dirBias,live,aD,c5,news);
    if(cmd==="/ict") return header(live,aD,a4,a1,spread,news)+`📐 Range 1H $${fmt(a1.rangeLow)} - $${fmt(a1.rangeHigh)} • EQ $${fmt(a1.eq)}\n`+extrasText(dirBias,live,cD,c1,c15,a1)+confirm15(c15,dirBias);
    return planText(cmd==="/long"?"long":cmd==="/short"?"short":dirBias,live,aD,a4,a1,c15,cD,c1,spread,news);
  }
  return `Tak faham bro. Taip /start.`;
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
    }catch(e){ if(chatId) await send(chatId,"⚠️ Error: "+(e?.message||e)); return new Response("ok"); }
  },
  async scheduled(event, env, ctx){ ENV = env; ctx.waitUntil(checkAlert().catch(()=>{})); }
};
  if(h>=15 && h<18) return {name:"London Killzone 🇬🇧", aktif:true};
  if(h>=20 && h<23) return {name:"New York Killzone 🇺🇸", aktif:true};
  if(h>=8 && h<15) return {name:"Asia Session", aktif:false};
  return {name:"Luar Killzone", aktif:false};
}
function silverBullet(){
  const myt = mytNow(), h = myt.getUTCHours(), m = myt.getUTCMinutes(), day = myt.getUTCDay();
  if(day===0 || day===6) return {name:"Weekend", aktif:false, macro:false};
  const macro = (m>=20 && m<40) || m>=50;
  if(h===15) return {name:"London Silver Bullet 🇬🇧 3-4 petang", aktif:true, macro};
  if(h===22) return {name:"New York Silver Bullet 🇺🇸 10-11 malam", aktif:true, macro};
  return {name:"Luar window Silver Bullet (3-4ptg / 10-11mlm)", aktif:false, macro:false};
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
async function getGoldPrice(){ const d = await td("price?symbol=XAU/USD"); const p = parseFloat(d.price); if(!p) throw new Error("Harga XAU/USD tak dapat"); return p; }
async function getSpread(){ try{ const d = await td("quote?symbol=XAU/USD"); const bid=parseFloat(d.bid), ask=parseFloat(d.ask); if(bid&&ask&&ask>bid) return ask-bid; }catch(e){} return null; }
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
      if(Array.isArray(arr)&&arr.length){ const list=normNews(arr); newsCache={t:Date.now(),list}; return list; }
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
  if(!list) return `📰 <b>NEWS USD IMPACT TINGGI</b>\n⚠️ Bot tak dapat tarik kalendar sekarang. Semak forexfactory.com manual sebelum entry, terutama 8.30 malam.`;
  const st=newsStatus(list), now=Date.now();
  let t=`📰 <b>NEWS USD IMPACT TINGGI</b>\n`;
  if(st.block) t+=`🚫 <b>SEKARANG ZON NEWS</b>: ${st.dekat.title} (${jamMYT(st.dekat.time)} MYT). Jangan entry, tunggu 30 minit lepas news.\n\n`;
  else t+=`✅ Sekarang bukan zon news.\n\n`;
  const akan=list.filter(x=>x.time>now-3600000).slice(0,6);
  if(!akan.length) return t+`Tak ada news High USD akan datang dalam jadual.`;
  akan.forEach(x=>{ const min=Math.round((x.time-now)/60000); t+=`• ${jamMYT(x.time)} MYT - ${x.title}${x.forecast?" (forecast "+x.forecast+", previous "+x.previous+")":""} ${min>0?"(lagi "+(min>=60?Math.floor(min/60)+"j "+(min%60)+"m":min+"m")+")":"(dah lepas)"}\n`; });
  t+=`\nBot block entry 30 minit sebelum dan selepas news ni.`;
  return t;
}
async function getCandles(interval){
  const map = {"5m":"5min","15m":"15min","1h":"1h","4h":"4h","1d":"1day"};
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
  if(dir==="short"){ const sw=a.lo[a.lo.length-1]; if(sw&&last.c<sw.p) return "✅ 15m dah pecah bawah swing low, confirmation short ada."; if(last.c<last.o&&body>a.atr*0.7) return "✅ 15m ada candle bearish besar (displacement)."; return "⏳ 15m belum ada confirmation short."; }
  const sw=a.hi[a.hi.length-1]; if(sw&&last.c>sw.p) return "✅ 15m dah pecah atas swing high, confirmation long ada."; if(last.c>last.o&&body>a.atr*0.7) return "✅ 15m ada candle bullish besar (displacement)."; return "⏳ 15m belum ada confirmation long.";
}
function sweep15(c){
  const a=analyze(c), recent=c.slice(-8);
  const swHi=a.hi.filter(x=>x.i<c.length-8).pop(), swLo=a.lo.filter(x=>x.i<c.length-8).pop();
  let out=[];
  if(swHi&&recent.some(x=>x.h>swHi.p&&x.c<swHi.p)) out.push(`🧹 Sweep BSL: 15m cucuk atas $${fmt(swHi.p)} lepas tu tutup balik bawah.`);
  if(swLo&&recent.some(x=>x.l<swLo.p&&x.c>swLo.p)) out.push(`🧹 Sweep SSL: 15m cucuk bawah $${fmt(swLo.p)} lepas tu tutup balik atas.`);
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
function oteZone(dir,a1){ const r=a1.rangeHigh-a1.rangeLow; return dir==="long"?{lo:a1.rangeHigh-0.79*r,hi:a1.rangeHigh-0.62*r}:{lo:a1.rangeLow+0.62*r,hi:a1.rangeLow+0.79*r}; }
function extrasText(dir,live,cD,c1,c15,a1){
  const pd=cD[cD.length-2], ote=oteZone(dir,a1), ob=orderBlock(c1,dir), inOte=live>=ote.lo&&live<=ote.hi;
  let t=`\n🔎 <b>Level ICT:</b>\n`;
  if(pd) t+=`• PDH $${fmt(pd.h)} • PDL $${fmt(pd.l)}\n`;
  t+=`• OTE ${dir.toUpperCase()}: $${fmt(ote.lo)} - $${fmt(ote.hi)} ${inOte?"✅ harga dalam OTE":""}\n`;
  t+=ob?`• Order Block 1H: $${fmt(ob.lo)} - $${fmt(ob.hi)} ${live>=ob.lo&&live<=ob.hi?"✅ harga dalam OB":""}\n`:`• Order Block 1H: tak jumpa yang jelas\n`;
  t+=sweep15(c15)+"\n";
  return t;
}
function sweepMss(c,dir){
  const a=analyze(c), start=Math.max(0,c.length-24);
  if(dir==="long"){
    const swLo=a.lo.filter(x=>x.i<start+12).pop();
    const sweep=swLo?c.slice(start).find(x=>x.l<swLo.p&&x.c>swLo.p):null;
    const swHi=a.hi.filter(x=>!sweep||x.i<c.indexOf(sweep)).pop();
    const mss=swHi?c.slice(start).some(x=>x.c>swHi.p):false;
    return {sweep:!!sweep,sweepP:swLo?swLo.p:null,mss,mssP:swHi?swHi.p:null,sl:sweep?sweep.l:null};
  }
  const swHi=a.hi.filter(x=>x.i<start+12).pop();
  const sweep=swHi?c.slice(start).find(x=>x.h>swHi.p&&x.c<swHi.p):null;
  const swLo=a.lo.filter(x=>!sweep||x.i<c.indexOf(sweep)).pop();
  const mss=swLo?c.slice(start).some(x=>x.c<swLo.p):false;
  return {sweep:!!sweep,sweepP:swHi?swHi.p:null,mss,mssP:swLo?swLo.p:null,sl:sweep?sweep.h:null};
}
function sbScan(c5,dir,live){
  const a=analyze(c5), type=dir==="long"?"bull":"bear";
  const minW=Math.max(0.5,a.atr*0.15);
  const recent=a.fvgs.filter(f=>f.type===type&&f.i>=c5.length-16&&(f.hi-f.lo)>=minW);
  const sm=sweepMss(c5,dir);
  if(!recent.length) return {f:null,...sm,displacement:false,inZone:false};
  const f=recent.sort((x,y)=>Math.abs((x.lo+x.hi)/2-live)-Math.abs((y.lo+y.hi)/2-live))[0];
  const disp=c5[f.i-1], body=Math.abs(disp.c-disp.o);
  return {f,...sm,displacement:body>a.atr*0.7,inZone:live>=f.lo&&live<=f.hi,jarak:live<f.lo?f.lo-live:live>f.hi?live-f.hi:0,atr5:a.atr,a5:a};
}
function sbText(dir,live,aD,c5,news){
  const sb=silverBullet(), scan=sbScan(c5,dir,live), st=newsStatus(news);
  let t=`🥈 <b>SILVER BULLET ${dir.toUpperCase()}</b>\n🕐 ${sb.name} ${sb.aktif?"✅ window buka":"⏳ window belum buka"} ${sb.aktif?(sb.macro?"• ✅ MACRO":"• ⏳ luar macro"):""}\nHarga: $${fmt(live)} • Bias Daily: ${aD.bias}\n`;
  if(st.block) t+=`🚫 ZON NEWS: ${st.dekat.title}, jangan entry.\n`;
  if(st.unknown) t+=`⚠️ News tak dapat semak, tengok ForexFactory manual.\n`;
  t+=`\n${scan.sweep?"✅":"❌"} Liquidity Sweep 5m${scan.sweepP?" ($"+fmt(scan.sweepP)+")":""}\n${scan.mss?"✅":"❌"} MSS 5m${scan.mssP?" (pecah $"+fmt(scan.mssP)+")":""}\n${scan.displacement?"✅":"❌"} Displacement\n`;
  if(!scan.f) return t+`❌ FVG 5m ${dir==="long"?"bullish":"bearish"} tak ada / terlalu kecil. Belum ada setup.`;
  const f=scan.f, ce=(f.lo+f.hi)/2;
  const entry=ce, sl=scan.sl!==null?scan.sl:(dir==="long"?f.lo-scan.atr5*0.5:f.hi+scan.atr5*0.5);
  const risk=Math.abs(entry-sl), tp=dir==="long"?entry+risk*2:entry-risk*2;
  t+=`✅ FVG 5m: $${fmt(f.lo)} - $${fmt(f.hi)} (CE $${fmt(ce)})\n${scan.inZone?"✅ Harga dah dalam FVG.":"⏳ Harga jauh $"+fmt(scan.jarak)+" dari FVG, tunggu retrace."}\n`;
  t+=`\n📝 Entry CE: $${fmt(entry)}\n🛑 SL: $${fmt(sl)} (jarak $${fmt(risk)})\n🎯 TP 1:2: $${fmt(tp)} • BE bila 1:1 ($${fmt(dir==="long"?entry+risk:entry-risk)})\n`;
  const lengkap=sb.aktif&&sb.macro&&scan.sweep&&scan.mss&&scan.displacement&&scan.inZone&&!st.block;
  t+=lengkap?"\n🟢 SETUP LENGKAP dalam macro. Ni baru Silver Bullet betul.":"\n🔴 Setup belum lengkap, jangan paksa entry.";
  return t;
}
function pickTps(cands,entry,risk,dir){
  const eps=Math.max(3,risk*0.5), ok=cands.filter(x=>dir==="long"?x.p>entry+eps:x.p<entry-eps).sort((a,b)=>Math.abs(a.p-entry)-Math.abs(b.p-entry)), out=[];
  for(const x of ok){ if(out.length>=3) break; if(out.some(y=>Math.abs(y.p-x.p)<eps)) continue; out.push(x); }
  let mult=1; while(out.length<3){ const p=dir==="long"?entry+risk*mult:entry-risk*mult, last=out[out.length-1]; if(!last||(dir==="long"?p>last.p+eps:p<last.p-eps)) out.push({p,label:"unjuran RR"}); mult++; if(mult>20) break; }
  return out;
}
async function getAll(){ const [live,cD,c4,c1,c15,c5,spread,news]=await Promise.all([getGoldPrice(),getCandles("1d"),getCandles("4h"),getCandles("1h"),getCandles("15m"),getCandles("5m"),getSpread(),getNews()]); return {live,cD,c4,c1,c15,c5,spread,news,aD:analyze(cD),a4:analyze(c4),a1:analyze(c1)}; }
function header(live,aD,a4,a1,spread,news){
  const kz=killzone(), sb=silverBullet(), st=newsStatus(news);
  let t=`🗺️ <b>PLAN EMAS (XAU/USD)</b> - Harga live: $${fmt(live)}\n🕐 Session: ${kz.name} ${kz.aktif?"✅":"⏳"}\n🥈 Silver Bullet: ${sb.aktif?"✅ "+sb.name+(sb.macro?" • MACRO":" • luar macro"):"⏳ "+sb.name}\n`;
  t+=st.unknown?`📰 News: ⚠️ tak dapat semak\n`:st.block?`📰 News: 🚫 ZON NEWS ${st.dekat.title}\n`:st.next?`📰 News High seterusnya: ${st.next.title} ${jamMYT(st.next.time)} MYT\n`:`📰 News: tak ada High USD akan datang\n`;
  t+=spread!==null&&spread!==undefined?`💱 Spread: $${fmt(spread)} ${spread>0.8?"🚫":"✅"}\n`:`💱 Spread: semak kat MT5\n`;
  t+=`\n📅 Bias Daily: <b>${aD.bias}</b>\n🕓 Bias 4H: <b>${a4.bias}</b> ${a4.bias===aD.bias?"✅ sehaluan":"⚠️ lawan Daily"}\n🧭 Bias 1H: <b>${a1.bias}</b> • Zon: ${a1.zone} • ATR14: $${fmt(a1.atr)}\n`;
  return t;
}
function getZone(dir,live,a1){
  const long=dir==="long"; let zlo,zhi,zlabel;
  if(long){ const f=a1.fvgs.filter(x=>x.type==="bull"&&x.hi<=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live>f.lo-a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bull FVG 1H (discount)";} else{zlo=a1.rangeLow;zhi=a1.rangeLow+(a1.rangeHigh-a1.rangeLow)*0.382;zlabel="Deep discount";} }
  else{ const f=a1.fvgs.filter(x=>x.type==="bear"&&x.lo>=a1.eq).sort((a,b)=>Math.abs((a.lo+a.hi)/2-live)-Math.abs((b.lo+b.hi)/2-live))[0]; if(f&&live<f.hi+a1.atr){zlo=f.lo;zhi=f.hi;zlabel="Bear FVG 1H (premium)";} else{zlo=a1.eq;zhi=a1.rangeHigh;zlabel="Premium";} }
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
  const dir=a1.bias==="BULLISH"?"long":"short", {ref,sl,risk}=planCalc(dir,live,a1);
  const riskUsd=modal*risikoPersen/100, lot=riskUsd/(risk*100);
  let lotR=Math.floor(lot*100)/100, nota="";
  if(lotR<0.01&&lot>=0.009){ lotR=0.01; nota=`\nℹ️ Dibundarkan ke minimum 0.01, risiko sebenar $${fmt(0.01*risk*100)}.`; }
  let t=`🧮 <b>KIRAAN LOT ${dir.toUpperCase()}</b>\nModal: $${fmt(modal)} • Risiko: ${risikoPersen}% = $${fmt(riskUsd)}\nEntry: $${fmt(ref)} • SL: $${fmt(sl)} • Jarak SL: $${fmt(risk)}\n\n`;
  if(lotR<0.01) return t+`🚫 Lot ${lot.toFixed(4)}, bawah minimum 0.01. Jangan paksa.`;
  t+=`✅ <b>Lot total: ${lotR.toFixed(2)}</b>${nota}\nKalau kena SL rugi lebih kurang $${fmt(lotR*risk*100)}.\n`;
  if(lotR<0.03) t+=`🔫 Shotgun tak boleh pecah, masuk sekali gus.\n`;
  else{ const l40=Math.max(0.01,Math.floor(lotR*0.4*100)/100), l30=Math.max(0.01,Math.floor(lotR*0.3*100)/100); t+=`🔫 Shotgun: ${l40.toFixed(2)} / ${l30.toFixed(2)} / ${(lotR-l40-l30).toFixed(2)}\n`; }
  return t;
}
function planText(dir,live,aD,a4,a1,c15,cD,c1,spread,news){
  const long=dir==="long", {zlo,zhi,zlabel,inZone,ref,sl,risk}=planCalc(dir,live,a1);
  const pd=cD?cD[cD.length-2]:null;
  const cands=long?[...a1.hi.map(x=>({p:x.p,label:"BSL"})),{p:a1.eq,label:"equilibrium"},{p:a1.rangeHigh,label:"range high"},...(pd?[{p:pd.h,label:"PDH"}]:[])]:[...a1.lo.map(x=>({p:x.p,label:"SSL"})),{p:a1.eq,label:"equilibrium"},{p:a1.rangeLow,label:"range low"},...(pd?[{p:pd.l,label:"PDL"}]:[])];
  const tps=pickTps(cands,ref,risk,dir), rr2=Math.abs(tps[1].p-ref)/risk;
  const lawan=(long&&a1.bias==="BEARISH")||(!long&&a1.bias==="BULLISH"), lawanD=(long&&aD.bias==="BEARISH")||(!long&&aD.bias==="BULLISH");
  const lokasiSalah=(!long&&live<a1.eq)||(long&&live>a1.eq), jarakZon=live<zlo?zlo-live:live>zhi?live-zhi:0;
  const conf=confirm15(c15,dir), kz=killzone(), st=newsStatus(news), spreadBad=spread!==null&&spread!==undefined&&spread>0.8;
  const checks=[["Bias Daily/4H/1H sehaluan",!lawanD&&!lawan&&a4.bias===aD.bias],["Dalam Killzone",kz.aktif],["Lokasi "+(long?"discount":"premium"),!lokasiSalah],["Harga dalam/dekat zon",jarakZon<=a1.atr],["Confirmation 15m",conf.startsWith("✅")],["RR TP2 1:"+rr2.toFixed(1),rr2>=1.5&&jarakZon<=a1.atr*2],["Bebas news/spread",!st.unknown&&!st.block&&!spreadBad]];
  const skor=checks.filter(x=>x[1]).length;
  const verdict=(st.block||spreadBad)?"🚫 BLOCK":skor>=6?"🟢 SEDIA":skor===5?"🟡 HAMPIR":"🔴 TUNGGU";
  let t=header(live,aD,a4,a1,spread,news)+`\n🏆 <b>Skor ${dir.toUpperCase()}: ${skor}/7</b>\n`;
  checks.forEach(x=>{ t+=`${x[1]?"✅":"❌"} ${x[0]}\n`; });
  t+=`<b>Verdict: ${verdict}</b>\n`+conf+"\n";
  if(cD&&c1) t+=extrasText(dir,live,cD,c1,c15,a1);
  t+=`\n📝 <b>Pelan ${long?"LONG 🟢":"SHORT 🔴"}:</b>\n1️⃣ Entry (${zlabel}): $${fmt(zlo)} - $${fmt(zhi)}\n2️⃣ SL: $${fmt(sl)}\n`;
  tps.forEach((x,i)=>{ t+=`${i+3}️⃣ TP${i+1}: $${fmt(x.p)} (${x.label} • RR 1:${(Math.abs(x.p-ref)/risk).toFixed(1)})\n`; });
  const mid=(zlo+zhi)/2, layers=long?[[zhi,"40%"],[mid,"30% CE"],[zlo,"30%"]]:[[zlo,"40%"],[mid,"30% CE"],[zhi,"30%"]];
  t+=`\n🔫 Shotgun: `+layers.map(x=>`$${fmt(x[0])} (${x[1]})`).join(" • ")+`\n🛡️ BE bila 1:1 di $${fmt(ref+(long?risk:-risk))}\n⚠️ Bukan nasihat kewangan.`;
  return t;
}
async function checkAlert(forceChatId){
  const kz=killzone(), sb=silverBullet();
  if(!forceChatId && !kz.aktif) return;
  const {live,aD,a4,a1,c15,c5,cD,c1,spread,news}=await getAll();
  const dir=a1.bias==="BULLISH"?"long":"short", {zlo,zhi,zlabel}=getZone(dir,live,a1);
  const inZone=live>=zlo&&live<=zhi, jarak=live<zlo?zlo-live:live>zhi?live-zhi:0, st=newsStatus(news);
  if(forceChatId) return `🔔 <b>Alert ${ENV.CHAT_ID?"hidup":"belum hidup, CHAT_ID belum masuk"}</b>\n🕐 ${kz.name}\n🥈 ${sb.name}${sb.aktif?(sb.macro?" • MACRO ✅":" • luar macro"):""}\n📰 News: ${st.unknown?"⚠️":st.block?"🚫 "+st.dekat.title:"✅ bebas"}\nHarga: $${fmt(live)} • Plan: ${dir.toUpperCase()} ${zlabel}\nZon: $${fmt(zlo)} - $${fmt(zhi)} ${inZone?"✅ dalam zon":"⏳ jauh $"+fmt(jarak)}`;
  if(!ENV.CHAT_ID) return;
  if(st.block||(spread!==null&&spread!==undefined&&spread>0.8)){
    const key="block-"+new Date().toISOString().slice(0,13);
    if(key!==lastSbKey){ lastSbKey=key; await send(ENV.CHAT_ID,`🚨 <b>${st.block?"ZON NEWS":"SPREAD MENGARUT"}</b>\nJangan entry baru.`); }
    return;
  }
  const scan=sbScan(c5,dir,live);
  if(sb.aktif&&sb.macro&&scan.f&&scan.sweep&&scan.mss&&scan.displacement&&scan.inZone){
    const key="sb-"+dir+"-"+Math.round(scan.f.lo)+"-"+new Date().toISOString().slice(0,13);
    if(key!==lastSbKey){ lastSbKey=key; await send(ENV.CHAT_ID,`🚨 <b>SILVER BULLET ${dir.toUpperCase()}</b>\n\n`+sbText(dir,live,aD,c5,news)); }
  }
  if(!inZone) return;
  const key=dir+"-"+Math.round(zlo)+"-"+Math.round(zhi)+"-"+new Date().toISOString().slice(0,13);
  if(key===lastAlertKey) return;
  lastAlertKey=key;
  await send(ENV.CHAT_ID, `🚨 <b>HARGA MASUK ZON ${dir.toUpperCase()}</b>\n\n`+planText(dir,live,aD,a4,a1,c15,cD,c1,spread,news));
}
async function handle(text,chatId){
  const parts=text.trim().toLowerCase().split(/\s+/), cmd=parts[0].split("@")[0];
  if(cmd==="/id") return "🆔 Chat ID kau: <b>"+chatId+"</b>";
  if(cmd==="/alert") return checkAlert(chatId);
  if(cmd==="/news") return newsText(await getNews());
  if(cmd==="/start"||cmd==="/menu") return `🤖 <b>ICTtraderX_bot</b>\n\n/harga\n/ict\n/plan\n/long\n/short\n/sb\n/sb long\n/sb short\n/news\n/lot 1000 1\n/alert\n/id`;
  if(cmd==="/harga"){ const [p,spread]=await Promise.all([getGoldPrice(),getSpread()]); return `💰 XAU/USD: <b>$${fmt(p)}</b>${spread!==null?"\n💱 Spread: $"+fmt(spread):""}`; }
  if(cmd==="/lot"){
    const modal=parseFloat(parts[1]), risiko=parseFloat(parts[2]);
    if(!modal||!risiko) return `🧮 Cara guna: /lot 1000 1`;
    const {live,a1}=await getAll(); return lotText(modal,risiko,live,a1);
  }
  if(["/ict","/plan","/long","/short","/sb"].includes(cmd)){
    const {live,aD,a4,a1,c15,c5,cD,c1,spread,news}=await getAll();
    const dirBias=a1.bias==="BULLISH"?"long":"short";
    if(cmd==="/sb") return sbText(parts[1]==="long"||parts[1]==="short"?parts[1]:dirBias,live,aD,c5,news);
    if(cmd==="/ict") return header(live,aD,a4,a1,spread,news)+`\n📐 Range 1H: $${fmt(a1.rangeLow)} - $${fmt(a1.rangeHigh)}\n⚖️ EQ: $${fmt(a1.eq)}\n`+extrasText(dirBias,live,cD,c1,c15,a1)+`\n`+confirm15(c15,dirBias);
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
  async scheduled(event, env, ctx){ ENV = env; ctx.waitUntil(checkAlert().catch(()=>{})); }
};
