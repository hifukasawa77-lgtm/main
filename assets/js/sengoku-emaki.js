/* 戦国風雲記: 歴史絵巻の語りと、オープニングから開く「歴史絵巻」。
   語りは assets/sengoku/narration/<出来事id>.mp3（作り方は scripts/sengoku-narration/）。文と秒の一覧は sengoku-narration.js が持つ。
   声の表記「VOICEVOX:青山龍星」は利用条件なので消さない。 */
(function(){
'use strict';
const D=window.SengokuNarrationData||{v:0,text:{},times:{}}, CREDIT='語り VOICEVOX:青山龍星';
const A=()=>window.SengokuBGM, bufs=new Map(); let id=null, voice=null, alive=0, timer=0, syncAt=0;
function load(k){ let b=bufs.get(k); if (!b){ if (bufs.size>5) bufs.delete(bufs.keys().next().value); b={buf:null,bad:0}; bufs.set(k,b); fetch('assets/sengoku/narration/'+k+'.mp3?v='+D.v).then(r=>{ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a=>A().decode(a)).then(v=>{ b.buf=v; }).catch(()=>{ b.bad=performance.now(); }); } else if (b.bad&&performance.now()-b.bad>4000) bufs.delete(k); return b.buf; }
/* 一話を30秒にそろえる。声の速さは変えず、語り始めと文のあいだに間を取り、残りは締めの題字に回す */
const LEN=30, told=new Map();
function get(k){
  if (!Object.hasOwn(D.times,k)) return null; let n=told.get(k); if (n) return n; const raw=D.times[k], g=Math.min(1.7,Math.max(0,(LEN-5.2-raw[raw.length-1][1])/(raw.length-.5))), shift=raw.map((_,i)=>g*(i+.5));
  n={text:D.text[k],raw,shift,times:raw.map((t,i)=>[t[0]+shift[i],t[1]+shift[i]])}; n.length=Math.max(LEN,n.times[raw.length-1][1]+4.2); told.set(k,n); return n;
}
let said=-1;
function stop(){ if (timer){ clearInterval(timer); timer=0; } if (voice){ voice.stop(); voice=null; } if (id&&A()&&A().duck) A().duck(1,1.4); id=null; said=-1; }
/* 絵巻が動いているあいだ毎コマ呼ばれる。音が遅れて届いても、コマ落ちしても、絵の時刻に合わせて一文ずつ鳴らし直す */
function keep(k,t){
  const n=get(k); if (!n||!A()||!A().speak) return; const now=performance.now(); alive=now;
  if (id!==k){ stop(); id=k; syncAt=0; A().duck(.34,.8); timer=setInterval(()=>{ if (performance.now()-alive>700) stop(); },250); } // 画面が替わった・タブを隠したときは黙る
  const b=load(k), i=n.times.findIndex(q=>t>=q[0]-.1&&t<q[1]+.25); if (!b) return;
  if (voice){ voice.mute(A().mode==='off'); if (i!==said||(Math.abs(voice.at+n.shift[i]-t)>.3&&now-syncAt>800)){ voice.stop(); voice=null; } }
  if (i<0){ said=-1; return; }
  if (!voice&&(voice=A().speak(b,t-n.shift[i],n.times[i][1]+.25-t))){ said=i; syncAt=now; }
}
window.SengokuNarration={ CREDIT, LEN, get, load, keep, stop, get now(){ return id?{id,at:voice?voice.at+get(id).shift[said]:null,peak:voice?voice.peak:0}:null; } };

/* ---- オープニングの「歴史絵巻」: すべての歴史イベントを年代順に並べ、選ぶと語りつきで流れる ---- */
const COL=4, ROW=3, PER=COL*ROW;
class Emaki{
  /* o: { events, art(ctx,id,x,y,w,h), cinema(ev), text, button(ctx,b), W, H, back() } */
  constructor(o){ this.o=o; this.list=o.events.slice().sort((a,b)=>(a.year||0)-(b.year||0)||(a.month||0)-(b.month||0)); this.page=0; this.at=-1; this.cine=null; this.auto=true; }
  get pages(){ return Math.ceil(this.list.length/PER); }
  open(i){ this.close(); const ev=this.list[i]; if (!ev) return; this.at=i; this.page=Math.floor(i/PER); this.cine=this.o.cinema(ev); this.cine.narrate(ev.id); this.cine.noHint=true; this.cine.replay(true); }
  /* 次の話の声を先に取っておき、続けて流すときに頭が欠けないようにする */
  warm(){ const n=this.list[this.at+1]; if (n&&this.auto&&this.warmed!==n.id&&this.cine.t>6){ this.warmed=n.id; window.SengokuNarration.load(n.id); } }
  close(){ if (this.cine) this.cine.skip(); this.cine=null; this.at=-1; }
  leave(){ this.close(); this.o.back(); }
  update(dt){ const c=this.cine; if (!c) return; const was=c.playing; c.update(dt); this.warm(); if (was&&!c.playing&&this.auto&&this.at<this.list.length-1) this.open(this.at+1); }
  /* 年代の見出し。押すとその年代の最初の頁へ */
  eras(){ const y=[1534,1545,1550,1555,1560,1570,1577,1582,1585]; return y.map((a,i)=>({y:a,i:this.list.findIndex(e=>(e.year||0)>=a),to:y[i+1]||9999})).filter(e=>e.i>=0); }
  cell(n){ const {W}=this.o, gap=28, w=(W-160-gap*(COL-1))/COL, h=318; return {x:80+(n%COL)*(w+gap),y:252+Math.floor(n/COL)*(h+22),w,h}; }
  buttons(){
    const {W,H}=this.o, b=[];
    if (this.cine){ const y=22, over=!this.cine.playing;
      b.push({x:W-300,y,w:260,h:72,jp:'一覧へ戻る',en:'Back to List',sz:26,ensz:14,noScale:true,action:()=>this.close()});
      b.push({x:W-560,y,w:240,h:72,jp:'次の絵巻',en:'Next',sz:26,ensz:14,noScale:true,on:this.at<this.list.length-1,action:()=>this.open(this.at+1)});
      b.push({x:W-820,y,w:240,h:72,jp:over?'もう一度':'はじめから',en:'Replay',sz:26,ensz:14,noScale:true,action:()=>this.open(this.at)});
      b.push({x:W-1160,y,w:320,h:72,jp:'続けて流す：'+(this.auto?'入':'切'),en:'Autoplay '+(this.auto?'On':'Off'),sz:24,ensz:14,noScale:true,action:()=>{ this.auto=!this.auto; }}); return b; }
    b.push({x:W-500,y:44,w:260,h:84,jp:'戻る',en:'Back',sz:30,ensz:16,noScale:true,action:()=>this.leave()});
    b.push({x:80,y:44,w:340,h:84,jp:'はじめから通して見る',en:'Play All',sz:26,ensz:15,noScale:true,accent:'rgba(232,192,122,0.7)',action:()=>{ this.auto=true; this.open(0); }});
    const E=this.eras(), ew=(W-320-14*(E.length-1))/E.length; E.forEach((e,i)=>b.push({x:80+i*(ew+14),y:164,w:ew,h:64,label:e.y+'年〜',sz:25,noScale:true,accent:this.list.slice(this.page*PER,this.page*PER+PER).some(v=>v.year>=e.y&&v.year<e.to)?'rgba(232,192,122,0.75)':undefined,action:()=>{ this.page=Math.floor(e.i/PER); }}));
    for (let n=0;n<PER;n++){ const i=this.page*PER+n; if (i>=this.list.length) break; b.push(Object.assign(this.cell(n),{_card:i,action:()=>this.open(i)})); }
    b.push({x:W/2-420,y:H-118,w:260,h:84,jp:'前の頁',en:'Prev',sz:28,ensz:15,noScale:true,on:this.page>0,action:()=>{ this.page--; }});
    b.push({x:W/2+160,y:H-118,w:260,h:84,jp:'次の頁',en:'Next',sz:28,ensz:15,noScale:true,on:this.page<this.pages-1,action:()=>{ this.page++; }});
    return b;
  }
  tap(p){ for (const b of this.buttons()) if (b.on!==false&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h){ b.action(); return true; } return false; }
  draw(ctx){
    const {W,H,text,art,button}=this.o, c=this.cine;
    if (c){ if (c.playing) c.drawMovie(ctx,W,H,text); else { ctx.fillStyle='#050404'; ctx.fillRect(0,0,W,H); c.drawLive(ctx,0,0,W,H); ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillRect(0,H-330,W,330); text(ctx,this.list[this.at].nameJP,W/2,H-300,{size:62,weight:'bold',serif:true,color:'#f8e8c4',align:'center',shadow:true}); const n=window.SengokuNarration.get(this.list[this.at].id); if (n) n.text.forEach((s,i)=>text(ctx,s,W/2,H-214+i*46,{size:29,serif:true,color:'#f3eee3',align:'center'})); }
      for (const b of this.buttons()) button(ctx,b); return; }
    ctx.fillStyle='rgba(6,7,12,.72)'; ctx.fillRect(0,0,W,H);
    text(ctx,'歴史絵巻',W/2,30,{size:72,weight:'bold',serif:true,color:'#e8c07a',align:'center',shadow:true}); text(ctx,'全'+this.list.length+'話・語りつき　/　Illustrated Chronicle, narrated in Japanese',W/2,118,{size:24,color:'#cbd5e1',align:'center'});
    for (const b of this.buttons()){ if (b._card===undefined){ button(ctx,b); continue; }
      const e=this.list[b._card]; ctx.save(); ctx.beginPath(); ctx.roundRect(b.x,b.y,b.w,b.h,14); ctx.clip(); art(ctx,e.id,b.x,b.y,b.w,b.h); const g=ctx.createLinearGradient(0,b.y+b.h-150,0,b.y+b.h); g.addColorStop(0,'rgba(5,6,10,0)'); g.addColorStop(.45,'rgba(5,6,10,.78)'); g.addColorStop(1,'rgba(5,6,10,.95)'); ctx.fillStyle=g; ctx.fillRect(b.x,b.y+b.h-150,b.w,150); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.roundRect(b.x,b.y,b.w,b.h,14); ctx.lineWidth=2; ctx.strokeStyle='rgba(232,192,122,.5)'; ctx.stroke(); ctx.fillStyle='rgba(8,8,12,.62)'; ctx.beginPath(); ctx.arc(b.x+b.w-44,b.y+44,25,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#f6d58a'; ctx.beginPath(); ctx.moveTo(b.x+b.w-51,b.y+31); ctx.lineTo(b.x+b.w-31,b.y+44); ctx.lineTo(b.x+b.w-51,b.y+57); ctx.fill(); ctx.restore();
      text(ctx,(e.year||'')+'年',b.x+22,b.y+b.h-104,{size:23,color:'#e8c07a'}); text(ctx,e.nameJP,b.x+22,b.y+b.h-73,{size:Math.min(34,(b.w-44)/e.nameJP.length),weight:'bold',color:'#f8f0dc'}); text(ctx,e.nameEN||'',b.x+22,b.y+b.h-31,{size:17,color:'#b8c4d2'}); }
    text(ctx,(this.page+1)+' / '+this.pages,W/2,H-92,{size:32,weight:'bold',color:'#e2e8f0',align:'center'});
    text(ctx,CREDIT,W-80,H-60,{size:20,color:'#94a3b8',align:'right'});
  }
}
window.SengokuEmaki=Emaki;
})();
