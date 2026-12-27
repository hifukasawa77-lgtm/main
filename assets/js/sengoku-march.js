/* 戦国風雲記の行軍。出陣した軍勢の駒が街道を進み、道中の敵城から迎撃の軍勢が打って出る。
   ここにあるのは道筋さがし・迎撃の判断・駒の動き・駒の絵。合戦の結果の反映は sengoku.html 側。
   座標はすべて元の地図絵（1672×941）の画素。状態は state.marching に入れて保存する（途中で閉じても続きから進む）。 */
(function(){
'use strict';
const CELL=2, GW=836, GH=471, CONTACT=6.5; // 1マス=地図の2画素 / 駒どうしが触れたとみなす距離
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
let grid=null;
/* 通りやすさの表。街道1・平地2.4・山は険しいほど大きい・海は舟で渡る（なるべく避ける） */
function terrain(field){
  if (grid) return grid;
  const N=window.SENGOKU_NETWORK; if (!field || !(field.naturalWidth||field.width) || !N) return null;
  let D; try{ const c=document.createElement('canvas'); c.width=GW; c.height=GH; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(field,0,0,GW,GH); D=x.getImageData(0,0,GW,GH).data; }catch(_){ return null; }
  const cost=new Float32Array(GW*GH), sea=new Uint8Array(GW*GH);
  for (let i=0;i<cost.length;i++){ const wet=D[i*4]<126; sea[i]=wet?1:0; cost[i]=wet?6:2.4+D[i*4+1]/255*4; }
  for (const r of N.roads){ if (r.k===9) continue; for (let i=1;i<r.p.length;i++){ const a=r.p[i-1], b=r.p[i], n=Math.max(1,Math.ceil(dist(a,b)/1.2)); for (let k=0;k<=n;k++){ const j=Math.round((a[1]+(b[1]-a[1])*k/n)/CELL)*GW+Math.round((a[0]+(b[0]-a[0])*k/n)/CELL); if (!sea[j]) cost[j]=r.k===1?.9:1.05; } } }
  return grid={cost,sea};
}
function isSea(p){ if (!grid) return false; const x=clamp(Math.round(p[0]/CELL),0,GW-1), y=clamp(Math.round(p[1]/CELL),0,GH-1); return grid.sea[y*GW+x]===1; }
/* 最も通りやすい道筋（2点のまわりだけを調べる） */
function path(a,b,field){
  const G=terrain(field), straight=()=>{ const n=Math.max(2,Math.ceil(dist(a,b)/3)), o=[]; for (let i=0;i<=n;i++) o.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]); return o; };
  if (!G) return straight();
  const m=70, x0=clamp(Math.floor(Math.min(a[0],b[0])/CELL)-m,0,GW-1), x1=clamp(Math.ceil(Math.max(a[0],b[0])/CELL)+m,0,GW-1), y0=clamp(Math.floor(Math.min(a[1],b[1])/CELL)-m,0,GH-1), y1=clamp(Math.ceil(Math.max(a[1],b[1])/CELL)+m,0,GH-1), w=x1-x0+1, h=y1-y0+1;
  const at=p=>clamp(Math.round(p[1]/CELL)-y0,0,h-1)*w+clamp(Math.round(p[0]/CELL)-x0,0,w-1), s=at(a), t=at(b), D=new Float32Array(w*h).fill(1e9), F=new Int32Array(w*h).fill(-1), B=[[s]]; D[s]=0; let found=false;
  for (let q=0;q<B.length&&!found;q++){ const L=B[q]; if (!L) continue; for (const i of L){
    if (Math.floor(D[i]*2)!==q) continue; if (i===t){ found=true; break; }
    const x=i%w, y=(i/w)|0; for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++){ if (!dx&&!dy) continue; const nx=x+dx, ny=y+dy; if (nx<0||ny<0||nx>=w||ny>=h) continue; const j=ny*w+nx, g=(ny+y0)*GW+nx+x0, c=D[i]+G.cost[g]*(dx&&dy?1.414:1)+(G.sea[g]!==G.sea[(y+y0)*GW+x+x0]?5:0); if (c<D[j]-1e-4){ D[j]=c; F[j]=i; const k=Math.floor(c*2); (B[k]||(B[k]=[])).push(j); } } } }
  if (!found) return straight();
  let P=[]; for (let j=t;j>=0;j=F[j]) P.push([(j%w+x0)*CELL,((j/w|0)+y0)*CELL]); P.reverse(); P[0]=a.slice(); P[P.length-1]=b.slice(); if (P.length<2) return straight();
  // 階段状の角をならす（海へはみ出さない範囲で）
  for (let k=0;k<6;k++) P=P.map((p,i)=>{ if (!i||i===P.length-1) return p; const n=[(P[i-1][0]+p[0]*2+P[i+1][0])/4,(P[i-1][1]+p[1]*2+P[i+1][1])/4]; return isSea(n)&&!isSea(p)?p:n; });
  return P.map(p=>[+p[0].toFixed(1),+p[1].toFixed(1)]);
}
function lengths(P){ const L=[0]; for (let i=1;i<P.length;i++) L.push(L[i-1]+dist(P[i-1],P[i])); return L; }
const memo=new WeakMap(), lens=P=>{ let L=memo.get(P); if (!L) memo.set(P,L=lengths(P)); return L; };
function total(P){ const L=lens(P); return L[L.length-1]; }
function pointAt(P,d){ const L=lens(P); d=clamp(d,0,L[L.length-1]); let a=0,b=L.length-1; while (b-a>1){ const m=(a+b)>>1; if (L[m]<=d) a=m; else b=m; } const k=(d-L[a])/((L[b]-L[a])||1); return [P[a][0]+(P[b][0]-P[a][0])*k,P[a][1]+(P[b][1]-P[a][1])*k]; }
/* 道のり上で、点 c に最も近い所 */
function nearest(P,c){ const L=lens(P); let best=[1e9,0]; P.forEach((p,i)=>{ const d=dist(p,c); if (d<best[0]) best=[d,L[i]]; }); return {gap:best[0],d:best[1]}; }

/* 迎撃に出るかの見込み。守将の武勇と、こちらに対する兵力で決まる */
function sallyChance(bu,ratio){ if (ratio<.35) return 0; return clamp(.20+(bu-60)/170+(ratio-.6)*.28,.06,.68); }
/* 出陣時に、どの城がどこで打って出るかを決める。castles: [{pid,at,soldiers,bu,gens,dest}] */
function planSallies(P,troops,castles,rnd,mul){
  const T=total(P), out=[];
  for (const c of castles){
    if (c.soldiers<600 || !c.gens.length || T<14) continue;
    const near=c.dest?{gap:0,d:T*(.52+rnd()*.24)}:nearest(P,c.at); if (near.gap>46) continue;
    const send=Math.round(Math.min(c.soldiers*.55,troops*1.15)/10)*10, ratio=send/Math.max(1,troops);
    if (send<300 || rnd()>=sallyChance(c.bu,ratio)*(mul===undefined?1:mul)) continue;
    out.push({pid:c.pid,dest:!!c.dest,at:c.at,soldiers:send,gens:c.gens.slice(0,2),meet:clamp(near.d,Math.min(T*.18,24),T*.90),state:'wait',d:0});
  }
  out.sort((a,b)=>a.meet-b.meet); const pick=[]; for (const s of out) if (pick.length<2 && !(pick[0]&&Math.abs(pick[0].meet-s.meet)<T*.12)) pick.push(s);
  return pick;
}
function speedFor(P){ const T=total(P); return T/(6.5+T*.045); }
/* 1コマ進める。戻り値: null / {type:'sally',s} / {type:'clash',s} / {type:'arrive'} */
function step(m,dt){
  const T=total(m.path), v=m.v; let ev=null;
  for (const s of m.sallies){
    if (s.state==='wait' && s.meet-m.d<=Math.max(total(s.path),8)+2){ s.state='out'; s.d=0; ev=ev||{type:'sally',s}; if (ev.s!==s){ s.state='wait'; } }
  }
  if (ev) return ev;
  const blocked=m.sallies.find(s=>s.state==='out');
  m.d=Math.min(T,m.d+v*dt);
  for (const s of m.sallies) if (s.state==='out') s.d=Math.min(total(s.path),s.d+v*1.05*dt);
  if (blocked){
    const me=pointAt(m.path,m.d), foe=pointAt(blocked.path,blocked.d);
    if (dist(me,foe)<=CONTACT || m.d>=blocked.meet){ if (dist(me,foe)>CONTACT) { m.d=Math.min(m.d,blocked.meet); if (blocked.d<total(blocked.path)) return null; } blocked.state='clash'; return {type:'clash',s:blocked}; }
  }
  return m.d>=T-1e-6?{type:'arrive'}:null;
}

/* ---- 駒の絵 ----
   o: {x,y,size,face,t,moving,side,sea,drawMon,sprites:{lead,foot},portrait(ctx,x,y,s),name,count,T} */
function drawArmy(ctx,o){
  const {x,y,size:s,face,t,side}=o, A=window.SengokuUnitArt, mine=side==='atk'; ctx.save();
  ctx.fillStyle='rgba(4,8,6,.38)'; ctx.beginPath(); ctx.ellipse(x-face*s*.22,y+s*.05,s*.78,s*.17,0,0,Math.PI*2); ctx.fill();
  ctx.lineWidth=Math.max(2,s*.028); ctx.strokeStyle=mine?'rgba(140,196,255,.92)':'rgba(255,150,132,.95)'; ctx.stroke();
  if (o.sea){ drawSeaShip(ctx,x,y,s*1.35,face,t,!o.moving); if (A) A.banner(ctx,x-face*s*.40,y-s*.05,s*.80,side,o.drawMon,t); }
  else {
    if (o.moving) for (let i=0;i<7;i++){ const k=(t*.9+i/7)%1; ctx.fillStyle='rgba(206,186,146,'+((1-k)*.34).toFixed(3)+')'; ctx.beginPath(); ctx.arc(x-face*(s*.35+k*s*.75+(i%3)*s*.08),y+s*.03-k*s*.13,s*(.05+k*.10),0,Math.PI*2); ctx.fill(); }
    const put=(img,dx,dy,h,ph)=>{ if (!img) return; const iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height, w=h*iw/ih, hop=o.moving?Math.abs(Math.sin(t*7.5+ph))*s*.065:Math.sin(t*1.8+ph)*s*.008; ctx.save(); ctx.translate(x+face*dx*s,y+dy*s-hop); if (o.moving) ctx.rotate(Math.sin(t*7.5+ph)*.035); if (face<0) ctx.scale(-1,1); ctx.drawImage(img,-w/2,-h,w,h); ctx.restore(); };
    if (A) A.banner(ctx,x-face*s*.30,y+s*.02,s*1.30,side,o.drawMon,t);
    put(o.sprites.foot,-.62,.02,s*.62,1.7); put(o.sprites.foot,-.30,.10,s*.66,.4); put(o.sprites.lead,.18,.10,s*1.0,2.6);
    if (!o.sprites.lead){ ctx.fillStyle=mine?'#2e70c4':'#bc362e'; ctx.beginPath(); ctx.arc(x,y-s*.3,s*.3,0,Math.PI*2); ctx.fill(); }
  }
  // 大将の顔と、名・兵数の札
  const ps=s*.56, px=x-ps/2-s*.62, py=o.below?y+s*.22:y-s*1.98; o.portrait(ctx,px,py,ps);
  const name=o.name||'', cnt='兵 '+Number(o.count).toLocaleString('ja-JP'), fs=s*.215; ctx.font='700 '+fs+'px "Hiragino Mincho ProN","Yu Mincho",serif'; const w=Math.max(ctx.measureText(name).width,ctx.measureText(cnt).width)+s*.24;
  ctx.fillStyle='rgba(12,16,22,.86)'; ctx.strokeStyle=mine?'rgba(140,196,255,.8)':'rgba(255,150,132,.85)'; ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect(px+ps+s*.05,py,w,ps,s*.07); ctx.fill(); ctx.stroke();
  ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.fillStyle='#f3ead2'; ctx.fillText(name,px+ps+s*.17,py+ps*.30); ctx.fillStyle=mine?'#a9d2ff':'#ffb9ab'; ctx.fillText(cnt,px+ps+s*.17,py+ps*.73);
  ctx.restore();
}
/* ---- 一揆勢の絵（百姓たち。竹槍・鎌・鍬・松明と、「一揆」と書いた蓆の旗） ---- */
function peasant(x,cx,cy,k,o){
  x.save(); x.translate(cx,cy); x.scale(k,k); x.lineCap='round'; x.lineJoin='round';
  const ink='#2a1d12', skin='#c98f63'; x.lineWidth=2.4; x.strokeStyle=ink;
  // 得物（体の後ろ）
  if (o.tool==='yari'){ x.strokeStyle='#4d6b2c'; x.lineWidth=5; x.beginPath(); x.moveTo(20,-6); x.lineTo(46,-150); x.stroke(); x.strokeStyle='#8fae58'; x.lineWidth=2; x.stroke(); x.fillStyle='#e4e8c0'; x.beginPath(); x.moveTo(43,-146); x.lineTo(50,-170); x.lineTo(50,-146); x.fill(); }
  if (o.tool==='kuwa'){ x.strokeStyle='#6d4a26'; x.lineWidth=5; x.beginPath(); x.moveTo(16,-20); x.lineTo(42,-124); x.stroke(); x.fillStyle='#4a4d52'; x.strokeStyle=ink; x.lineWidth=2; x.beginPath(); x.moveTo(36,-128); x.lineTo(72,-112); x.lineTo(68,-101); x.lineTo(38,-116); x.closePath(); x.fill(); x.stroke(); }
  if (o.tool==='kama'){ x.strokeStyle='#6d4a26'; x.lineWidth=5; x.beginPath(); x.moveTo(24,-52); x.lineTo(40,-98); x.stroke(); x.strokeStyle='#c9d0d6'; x.lineWidth=5; x.beginPath(); x.arc(52,-94,17,Math.PI*1.05,Math.PI*1.85); x.stroke(); }
  if (o.tool==='taimatsu'){ x.strokeStyle='#5b3d20'; x.lineWidth=6; x.beginPath(); x.moveTo(22,-48); x.lineTo(38,-106); x.stroke(); const g=x.createRadialGradient(41,-120,1,41,-120,26); g.addColorStop(0,'#fff3b0'); g.addColorStop(.35,'#ffae3c'); g.addColorStop(1,'rgba(230,80,20,0)'); x.fillStyle=g; x.beginPath(); x.ellipse(41,-122,17,27,.1,0,Math.PI*2); x.fill(); }
  if (o.tool==='yumi'){ x.strokeStyle='#3b2613'; x.lineWidth=4; x.beginPath(); x.arc(16,-66,46,-1.2,1.2); x.stroke(); x.strokeStyle='#e8dcc0'; x.lineWidth=1.3; x.beginPath(); x.moveTo(16+46*Math.cos(1.2),-66-46*Math.sin(1.2)); x.lineTo(16+46*Math.cos(1.2),-66+46*Math.sin(1.2)); x.stroke(); }
  if (o.tool==='teppo'){ x.strokeStyle='#4c3018'; x.lineWidth=7; x.beginPath(); x.moveTo(0,-46); x.lineTo(30,-62); x.stroke(); x.strokeStyle='#30343a'; x.lineWidth=4.5; x.beginPath(); x.moveTo(20,-58); x.lineTo(76,-84); x.stroke(); }
  // 足
  x.strokeStyle=skin; x.lineWidth=8; x.beginPath(); x.moveTo(-6,-30); x.lineTo(-15,-3); x.moveTo(7,-30); x.lineTo(15,-3); x.stroke(); x.strokeStyle='#b89a5e'; x.lineWidth=6; x.beginPath(); x.moveTo(-18,-1); x.lineTo(-8,-1); x.moveTo(12,-1); x.lineTo(23,-1); x.stroke();
  // 着物
  x.fillStyle=o.cloth; x.strokeStyle=ink; x.lineWidth=2.4; x.beginPath(); x.moveTo(-15,-82); x.quadraticCurveTo(0,-90,16,-82); x.lineTo(19,-30); x.quadraticCurveTo(0,-22,-19,-30); x.closePath(); x.fill(); x.stroke();
  x.strokeStyle='rgba(255,240,210,.35)'; x.lineWidth=1.6; x.beginPath(); x.moveTo(-8,-85); x.lineTo(5,-60); x.lineTo(12,-85); x.stroke(); x.strokeStyle='#cbb27a'; x.lineWidth=6; x.beginPath(); x.moveTo(-17,-52); x.lineTo(17,-52); x.stroke();
  // 腕
  x.strokeStyle=o.cloth; x.lineWidth=11; x.beginPath(); x.moveTo(12,-76); x.lineTo(24,-62); x.moveTo(-13,-76); x.lineTo(-24,o.up?-98:-58); x.stroke(); x.fillStyle=skin; x.beginPath(); x.arc(26,-57,6,0,Math.PI*2); x.arc(-26,o.up?-105:-52,6,0,Math.PI*2); x.fill();
  // 頭
  x.fillStyle=skin; x.strokeStyle=ink; x.lineWidth=2; x.beginPath(); x.ellipse(3,-101,13,15,0,0,Math.PI*2); x.fill(); x.stroke(); x.fillStyle=ink; x.beginPath(); x.arc(9,-102,1.8,0,7); x.arc(1,-102,1.8,0,7); x.fill(); x.beginPath(); x.ellipse(7,-92,4,o.up?3.6:1.6,0,0,Math.PI*2); x.fill();
  if (o.hat){ x.fillStyle='#d3b673'; x.strokeStyle='#6b5227'; x.lineWidth=2; x.beginPath(); x.moveTo(-24,-105); x.quadraticCurveTo(2,-138,29,-105); x.quadraticCurveTo(2,-98,-24,-105); x.fill(); x.stroke(); x.lineWidth=1; for (let i=-2;i<=2;i++){ x.beginPath(); x.moveTo(2,-122); x.lineTo(2+i*10,-104); x.stroke(); } }
  else { x.fillStyle='#22170f'; x.beginPath(); x.arc(2,-107,13.5,Math.PI,0); x.fill(); x.beginPath(); x.arc(-4,-121,4.5,0,7); x.fill(); x.strokeStyle='#efe7d4'; x.lineWidth=5; x.beginPath(); x.moveTo(-10,-107); x.lineTo(16,-107); x.stroke(); }
  x.restore();
}
const mobs=new Map(), CLOTH=['#5d6b76','#7a5a3a','#4e5f45','#8a7350','#5b4a52','#6d6a5a'];
function mobSprite(kind){
  if (mobs.has(kind)) return mobs.get(kind); const c=document.createElement('canvas'); c.width=400; c.height=330; const x=c.getContext('2d'), T={spear:['yari','kama','yari','kuwa','yari','taimatsu','yari'],bow:['yumi','yumi','kama','yumi','yumi','yari','yumi'],gun:['teppo','teppo','yari','teppo','teppo','kama','teppo']}[kind]||['yari','kuwa','taimatsu','yari','kama','yari','kuwa'];
  [[70,238],[150,228],[232,232],[312,240],[104,312],[196,318],[288,312]].forEach(([a,b],i)=>peasant(x,a,b,i<4?1.12:1.28,{tool:T[i],cloth:CLOTH[(i*5+kind.length)%6],hat:i%3===1,up:i%2===0})); mobs.set(kind,c); return c;
}
function ikkiMark(ctx,x,y,s){ ctx.save(); ctx.fillStyle='#2b1a10'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='900 '+(s*.92)+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.fillText('一',x,y-s*.5); ctx.fillText('揆',x,y+s*.42); ctx.restore(); }
function matFlag(ctx,x,y,h,t){ // 蓆旗
  const w=h*.44, sw=k=>Math.sin(t*2.4+k*2.2)*w*.09*k; ctx.save(); ctx.lineCap='round'; ctx.strokeStyle='#5c7a35'; ctx.lineWidth=Math.max(2.5,h*.04); ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y-h); ctx.lineTo(x+w,y-h); ctx.stroke();
  const top=y-h*.97, bot=y-h*.30; ctx.beginPath(); ctx.moveTo(x+1,top); ctx.lineTo(x+w,top); for (let i=1;i<=5;i++) ctx.lineTo(x+w+sw(i/5),top+(bot-top)*i/5); for (let i=5;i>=0;i--) ctx.lineTo(x+1+sw(i/5)*.4,top+(bot-top)*i/5); ctx.closePath(); ctx.fillStyle='#c9ab66'; ctx.fill(); ctx.strokeStyle='#6b5227'; ctx.lineWidth=1.4; ctx.stroke(); ctx.clip();
  ctx.strokeStyle='rgba(110,84,40,.45)'; ctx.lineWidth=1.2; for (let i=1;i<14;i++){ const yy=top+(bot-top)*i/14; ctx.beginPath(); ctx.moveTo(x-4,yy); ctx.lineTo(x+w*1.3,yy); ctx.stroke(); } ikkiMark(ctx,x+w*.5+sw(.4),(top+bot)/2,w*.74); ctx.restore();
}
function drawMob(ctx,o){
  const {x,y,size:s,t}=o; ctx.save(); const g=ctx.createRadialGradient(x,y,s*.1,x,y,s*1.05); g.addColorStop(0,'rgba(236,120,40,'+(.42+.08*Math.sin(t*5)).toFixed(3)+')'); g.addColorStop(1,'rgba(236,120,40,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(x,y,s*1.05,s*.42,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='rgba(4,8,6,.38)'; ctx.beginPath(); ctx.ellipse(x,y+s*.03,s*.72,s*.16,0,0,Math.PI*2); ctx.fill(); matFlag(ctx,x-s*.36,y-s*.05,s*1.45,t); matFlag(ctx,x+s*.22,y-s*.08,s*1.25,t+1.3);
  const m=mobSprite('mob'), h=s*1.05, w=h*m.width/m.height; ctx.save(); ctx.translate(x,y+s*.10-Math.abs(Math.sin(t*4.2))*s*.045); ctx.drawImage(m,-w/2,-h,w,h); ctx.restore();
  const a='一揆勢', b='およそ '+Number(o.count).toLocaleString('ja-JP')+'人', fs=s*.19; ctx.font='700 '+fs+'px "Hiragino Mincho ProN","Yu Mincho",serif'; const bw=Math.max(ctx.measureText(a).width,ctx.measureText(b).width)+s*.22; ctx.fillStyle='rgba(28,18,10,.9)'; ctx.strokeStyle='rgba(240,168,92,.9)'; ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect(x-bw/2,y+s*.17,bw,s*.50,s*.06); ctx.fill(); ctx.stroke(); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#ffd9a4'; ctx.fillText(a,x,y+s*.30); ctx.fillStyle='#f3ead2'; ctx.fillText(b,x,y+s*.54); ctx.restore();
}
window.SengokuMarch={prepare:terrain,mobSprite,drawMob,ikkiMark,path,total,pointAt,nearest,planSallies,sallyChance,speedFor,step,drawArmy,isSea,CONTACT,get ready(){ return !!grid; }};
})();
