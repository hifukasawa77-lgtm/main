/* 戦国風雲記の合戦の絵と演出。
   - 部隊の駒: 兵の絵（assets/sengoku/gpt/units）を縮小済みの控えにして、家紋の幟・名札と一緒に描く
   - 攻撃の演出: 矢・火矢・鉄砲の閃光と硝煙・大筒・突撃の砂塵・斬撃・投石・水しぶき・崩れる門
   座標はすべて戦場のワールド座標。hs は1マスの大きさ。効果音は SengokuSFX を同じ時刻に鳴らす。 */
(function(){
'use strict';
const TAU=Math.PI*2, R=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>v<a?a:v>b?b:v;
const calm=()=>{ try{ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){ return false; } };
/* ---- 駒の絵の控え ----
   原画は1254px。毎フレーム50〜100pxへ縮めると細部がちらつくので、段階的に縮めた320pxを1度だけ作る */
const cache=new Map();
function shrink(img,to){
  let w=img.naturalWidth||img.width, h=img.naturalHeight||img.height, src=img;
  const m=Math.max(w,h); let k=1; while (m*k/2>to) k/=2; const steps=[]; for (let q=.5;q>=k;q/=2) steps.push(q); steps.push(to/m);
  let c=null; for (const q of steps){ c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w*q)); c.height=Math.max(1,Math.round(h*q)); const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(src,0,0,c.width,c.height); src=c; }
  // 切り抜きのときに残った紫の縁を消す（弓・鉄砲の原画。煙や地面の影が紫のまま残っている）
  try{ const x=c.getContext('2d'), im=x.getImageData(0,0,c.width,c.height), d=im.data; for (let i=0;i<d.length;i+=4){ const m=Math.min(d[i],d[i+2])-d[i+1]; if (m>18){ const k=Math.min(1,(m-18)/50), g=d[i+1]; d[i]+=(g-d[i])*k; d[i+2]+=(g-d[i+2])*k; d[i+3]*=1-k*.92; } } x.putImageData(im,0,0); }catch(_){}
  return c;
}
function cannonArt(){ // 大筒（原画が無い兵種は描き起こす）
  const c=document.createElement('canvas'); c.width=320; c.height=320; const x=c.getContext('2d');
  const wheel=(cx,cy,r)=>{ x.save(); x.translate(cx,cy); x.lineWidth=11; x.strokeStyle='#4a2f1b'; x.beginPath(); x.arc(0,0,r,0,TAU); x.stroke(); x.lineWidth=4; x.strokeStyle='#8b6338'; x.beginPath(); x.arc(0,0,r-1,0,TAU); x.stroke(); x.lineWidth=7; x.strokeStyle='#5d3d22'; for (let i=0;i<8;i++){ x.beginPath(); x.moveTo(0,0); x.lineTo(Math.cos(i*TAU/8)*r,Math.sin(i*TAU/8)*r); x.stroke(); } x.fillStyle='#2c2a2a'; x.beginPath(); x.arc(0,0,11,0,TAU); x.fill(); x.restore(); };
  wheel(196,206,50);
  x.save(); x.translate(160,170); x.rotate(-.30); const g=x.createLinearGradient(0,-34,0,34); g.addColorStop(0,'#6d6a66'); g.addColorStop(.3,'#b9b2a6'); g.addColorStop(.55,'#4f4b48'); g.addColorStop(1,'#1c1a1a'); x.fillStyle=g;
  x.beginPath(); x.moveTo(-104,-27); x.quadraticCurveTo(-122,0,-104,27); x.lineTo(118,20); x.lineTo(118,-20); x.closePath(); x.fill(); for (const q of [-92,-40,24,86]){ x.fillStyle='#8f6a35'; x.fillRect(q,-29+(q+92)*.035,10,58-(q+92)*.07); } x.fillStyle=g; x.fillRect(110,-25,15,50); x.fillStyle='#0b0a0a'; x.beginPath(); x.ellipse(125,0,5,15,0,0,TAU); x.fill(); x.restore();
  x.fillStyle='#5a3b21'; x.beginPath(); x.moveTo(60,232); x.lineTo(196,196); x.lineTo(206,216); x.lineTo(70,258); x.closePath(); x.fill(); wheel(136,222,56); return c;
}
function unitSprite(type,img){
  const ok=img&&(img.naturalWidth||img.width); if (type!=='cannon' && !ok) return null;
  if (cache.has(type)) return cache.get(type);
  const s=type==='cannon'?cannonArt():shrink(img,320); cache.set(type,s); return s;
}
/* 旗印。風にたなびく幟に家紋を染め抜く */
function banner(ctx,x,y,h,side,drawMon,t){
  const w=h*.40; ctx.save(); ctx.lineCap='round';
  ctx.strokeStyle='#241a10'; ctx.lineWidth=Math.max(1.6,h*.045); ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y-h); ctx.lineTo(x+w,y-h); ctx.stroke();
  const sway=k=>Math.sin(t*2.6+x*.05+k*2.4)*w*.10*k, top=y-h*.98, bot=y-h*.24;
  ctx.beginPath(); ctx.moveTo(x+1,top); ctx.lineTo(x+w,top); for (let i=1;i<=5;i++) ctx.lineTo(x+w+sway(i/5),top+(bot-top)*i/5); for (let i=5;i>=1;i--) ctx.lineTo(x+1+sway(i/5)*.35,top+(bot-top)*i/5); ctx.closePath();
  const g=ctx.createLinearGradient(x,0,x+w,0), c=side==='atk'?['#dfe8f3','#f7fafd','#b7c6da']:['#f0dcd2','#fdf5ee','#d5b3a6']; g.addColorStop(0,c[0]); g.addColorStop(.45,c[1]); g.addColorStop(1,c[2]); ctx.fillStyle=g; ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle=side==='atk'?'#23538f':'#9c2f2b'; ctx.fillRect(x-2,top,w*1.4,h*.10); ctx.fillRect(x-2,bot-h*.10,w*1.4,h*.12); ctx.restore();
  ctx.strokeStyle='rgba(20,14,8,.55)'; ctx.lineWidth=1; ctx.stroke();
  if (drawMon) drawMon(x+w*.5+sway(.4),y-h*.64,w*.72); ctx.restore();
}
class BattleFx{
  constructor(){ this.list=[]; this.parts=[]; this.t=0; this.clock=0; this.shake=0; this.calm=calm(); this.count=0; }
  /* 続けざまの攻撃は少しずつずらして見せる。戻り値=何秒後に始まるか */
  slot(step){ const at=Math.max(this.t,this.clock); if (at-this.t>1.7) return at-this.t; this.clock=at+(step||.16); return at-this.t; }
  add(e){ if (this.list.length<70) this.list.push(Object.assign({age:-(e.delay||0)},e)); }
  sfx(n,delay,vol,x){ if (window.SengokuSFX) window.SengokuSFX.play(n,{delay:delay||0,vol:vol||1,pan:x===undefined?0:clamp((x-1280)/1600,-.7,.7)}); }
  p(o){ if (this.parts.length<900) this.parts.push(Object.assign({vx:0,vy:0,g:0,drag:1,age:-(o.delay||0),life:1,r:3,r1:o.r||3,a:1},o)); }
  smoke(x,y,n,col,hs,delay,spread){ if (this.calm) n=Math.ceil(n/3); for (let i=0;i<n;i++) this.p({k:'s',x:x+R(-.2,.2)*hs*(spread||1),y:y+R(-.12,.12)*hs,vx:R(-22,22),vy:R(-34,-8),drag:.97,life:R(.9,1.9),r:hs*R(.10,.2),r1:hs*R(.4,.75),a:R(.25,.5),col,delay:(delay||0)+R(0,.12)}); }
  spark(x,y,n,cols,hs,delay,sp){ for (let i=0;i<n;i++){ const a=R(0,TAU), v=R(60,240)*(sp||1); this.p({k:'d',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-50,g:430,life:R(.25,.6),r:R(1.2,3.2),r1:.5,col:cols[i%cols.length],delay}); } }
  dust(x,y,n,hs,delay){ this.smoke(x,y+hs*.25,n,'176,148,108',hs,delay,1.6); }
  /* 攻撃1回ぶん。kind は兵種と号令で決まる */
  attack(kind,a,b,hs){
    const d=this.slot(kind==='volley3'?.5:kind==='charge'?.4:.2), dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L; this.count++;
    let hit=.18;
    if (kind==='bow'||kind==='fireArrow'){ hit=.42; this.add({k:'arrow',a,b,delay:d,life:.55,n:kind==='bow'?9:8,hs,fire:kind==='fireArrow',seed:Math.random()*99}); if (kind==='fireArrow'){ this.burn(b[0],b[1],hs,d+.4); } else this.dust(b[0],b[1],3,hs,d+.42); this.sfx(kind,d,1,a[0]); }
    else if (kind==='gun'||kind==='volley3'){ hit=.14; const w=kind==='gun'?1:3; for (let q=0;q<w;q++){ const e=d+q*.34; this.add({k:'muzzle',a,ux,uy,delay:e,life:.16,hs}); this.add({k:'ball',a,b,delay:e,life:.16,hs}); this.smoke(a[0]+ux*hs*.7,a[1]+uy*hs*.5-hs*.1,8,'226,224,216',hs,e+.02,1.3); this.spark(b[0],b[1],6,['#ffe9a8','#caa56a'],hs,e+.14); } this.sfx(kind,d,1,a[0]); }
    else if (kind==='cannon'){ hit=.34; this.add({k:'muzzle',a,ux,uy,delay:d,life:.24,hs:hs*1.9}); this.add({k:'shell',a,b,delay:d+.04,life:.32,hs}); this.smoke(a[0]+ux*hs*.8,a[1]+uy*hs*.6,14,'214,210,200',hs*1.35,d,1.4); this.blast(b[0],b[1],hs,d+.34); this.sfx('cannon',d,1,a[0]); }
    else if (kind==='horoku'){ hit=.45; this.add({k:'shell',a,b,delay:d,life:.45,hs,arc:1,fire:1}); this.blast(b[0],b[1],hs,d+.45); this.burn(b[0],b[1],hs,d+.45); this.sfx('fireArrow',d,.8,a[0]); this.sfx('breach',d+.45,.5,b[0]); }
    else if (kind==='charge'){ hit=.42; for (let i=0;i<9;i++) this.dust(a[0]+dx*i/9,a[1]+dy*i/9,2,hs,d+i*.045); this.slashes(b,hs,d+.4,7); this.add({k:'ring',b,delay:d+.4,life:.4,hs:hs*1.5,col:'255,228,170'}); if (!this.calm) this.shake=Math.max(this.shake,.35); this.dust(b[0],b[1],8,hs,d+.42); this.sfx('charge',d,1,a[0]); }
    else { this.slashes([(a[0]+b[0]*1.6)/2.6,(a[1]+b[1]*1.6)/2.6],hs,d+.12,kind==='cavalry'?5:4,kind==='spear'?[ux,uy]:null); this.dust(b[0],b[1],kind==='cavalry'?6:3,hs,d+.14); this.sfx(kind==='cavalry'?'cavalry':kind==='spear'?'spear':'melee',d,1,a[0]); }
    return {delay:d,hit:d+hit};
  }
  slashes(b,hs,d,n,dir){ for (let i=0;i<n;i++){ const an=dir?Math.atan2(dir[1],dir[0])+R(-.35,.35):R(-2.6,-.5); this.add({k:dir?'thrust':'slash',b:[b[0]+R(-.35,.35)*hs,b[1]+R(-.35,.2)*hs],an,delay:d+i*.06,life:.2,hs:hs*R(.7,1.1)}); } this.spark(b[0],b[1],10,['#fff3c4','#ffc861','#ffffff'],hs,d+.08); }
  burn(x,y,hs,d){ const n=this.calm?6:20; for (let i=0;i<n;i++) this.p({k:'f',x:x+R(-.5,.5)*hs,y:y+R(-.1,.35)*hs,vx:R(-10,10),vy:R(-80,-30),life:R(.4,.9),r:hs*R(.12,.24),r1:hs*.03,a:.85,delay:d+R(0,.7)}); this.smoke(x,y-hs*.3,5,'60,54,50',hs,d+.35,1.2); }
  blast(x,y,hs,d){ this.add({k:'ring',b:[x,y],delay:d,life:.35,hs:hs*1.6,col:'255,210,140'}); this.add({k:'flash',b:[x,y],delay:d,life:.18,hs:hs*1.5}); this.spark(x,y,18,['#ffd27a','#8a6a44','#5b4a38'],hs,d,1.4); this.smoke(x,y,9,'128,112,94',hs*1.2,d,1.4); if (!this.calm) this.add({k:'shake',delay:d,life:.05}); }
  stones(a,b,hs){ const d=this.slot(.14); for (let i=0;i<7;i++) this.add({k:'stone',a:[a[0]+R(-.4,.4)*hs,a[1]],b:[b[0]+R(-.35,.35)*hs,b[1]+R(-.2,.25)*hs],delay:d+i*.04,life:.4,hs,r:hs*R(.05,.11)}); this.dust(b[0],b[1],5,hs,d+.38); this.sfx('stones',d,1,b[0]); return d; }
  gate(a,b,hs,broken){ const d=this.slot(.2); this.spark(b[0],b[1],14,['#a8752e','#6d4a24','#d9b27a'],hs,d+.1); this.dust(b[0],b[1],5,hs,d+.1); this.sfx(broken?'breach':'gate',d,1,b[0]); if (broken){ this.blast(b[0],b[1],hs,d+.1); for (let i=0;i<14;i++) this.p({k:'w',x:b[0],y:b[1],vx:R(-190,190),vy:R(-260,-60),g:620,life:R(.6,1),r:hs*R(.08,.2),r1:hs*.08,rot:R(0,6),vr:R(-9,9),delay:d+.1}); } return d; }
  water(x,y,hs){ for (let i=0;i<9;i++) this.p({k:'d',x:x+R(-.5,.5)*hs,y:y+hs*.2,vx:R(-60,60),vy:R(-190,-70),g:520,life:R(.4,.8),r:R(1.5,4),r1:1,col:i%2?'#d9eef2':'#8fbcc4',delay:R(0,.35)}); this.add({k:'ring',b:[x,y+hs*.2],delay:0,life:.8,hs:hs*1.3,col:'190,224,232'}); }
  rout(x,y,hs){ this.dust(x,y,8,hs,.35); }
  update(dt){
    this.t+=dt; this.shake=Math.max(0,this.shake-dt*1.4);
    for (const e of this.list){ e.age+=dt; if (e.k==='shake'&&e.age>=0) this.shake=Math.max(this.shake,.45); }
    this.list=this.list.filter(e=>e.age<e.life);
    for (const p of this.parts){ p.age+=dt; if (p.age<0) continue; p.vy+=p.g*dt; p.vx*=p.drag; p.vy*=p.drag; p.x+=p.vx*dt; p.y+=p.vy*dt; if (p.vr) p.rot+=p.vr*dt; }
    this.parts=this.parts.filter(p=>p.age<p.life);
  }
  offset(){ if (this.shake<=0||this.calm) return [0,0]; const k=this.shake*this.shake*26; return [Math.sin(this.t*71)*k,Math.cos(this.t*59)*k]; }
  draw(ctx){
    ctx.save(); ctx.lineCap='round';
    for (const p of this.parts){ if (p.age<0) continue; const q=p.age/p.life, r=p.r+(p.r1-p.r)*q;
      if (p.k==='s'){ ctx.globalAlpha=p.a*Math.min(1,q*8)*(1-q); const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r); g.addColorStop(0,'rgba('+p.col+',.9)'); g.addColorStop(.55,'rgba('+p.col+',.45)'); g.addColorStop(1,'rgba('+p.col+',0)'); ctx.fillStyle=g; ctx.fillRect(p.x-r,p.y-r,r*2,r*2); }
      else if (p.k==='f'){ ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=p.a*(1-q); const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,Math.max(1,r)); g.addColorStop(0,'rgba(255,226,140,1)'); g.addColorStop(.45,'rgba(240,120,30,.7)'); g.addColorStop(1,'rgba(150,30,5,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(p.x,p.y,Math.max(1,r),0,TAU); ctx.fill(); ctx.globalCompositeOperation='source-over'; }
      else if (p.k==='w'){ ctx.globalAlpha=1-q*q; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.fillStyle='#7a5429'; ctx.fillRect(-r,-r*.25,r*2,r*.5); ctx.fillStyle='#a77c45'; ctx.fillRect(-r,-r*.25,r*2,r*.16); ctx.restore(); }
      else { ctx.globalAlpha=1-q; ctx.fillStyle=p.col; ctx.beginPath(); ctx.arc(p.x,p.y,Math.max(.4,r),0,TAU); ctx.fill(); }
    }
    for (const e of this.list){ if (e.age<0) continue; const q=e.age/e.life, hs=e.hs; ctx.globalAlpha=1;
      if (e.k==='arrow'){ const dx=e.b[0]-e.a[0], dy=e.b[1]-e.a[1], L=Math.hypot(dx,dy)||1, H=L*.32+hs*.3;
        for (let i=0;i<e.n;i++){ const h=n=>{ const s=Math.sin((i+1)*n+e.seed)*43758.5; return s-Math.floor(s)-.5; }, t=clamp((q-i*.028)/.74,0,1); if (t<=0) continue; const ox=h(12.9)*hs*.9, oy=h(78.2)*hs*.6, at=u=>[e.a[0]+dx*u+ox*(.4+.6*u),e.a[1]+dy*u+oy-Math.sin(u*Math.PI)*H-hs*.2], P=at(t), Q=at(Math.max(0,t-.05)), an=Math.atan2(P[1]-Q[1],P[0]-Q[0])||0, l=hs*.42;
          ctx.globalAlpha=t>=1?clamp(1-(q-.8)*5,0,1):1; const tx=P[0]-Math.cos(an)*l, ty=P[1]-Math.sin(an)*l; ctx.strokeStyle='rgba(20,12,6,.75)'; ctx.lineWidth=3.2; ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(P[0],P[1]); ctx.stroke(); ctx.strokeStyle='#e7d3a4'; ctx.lineWidth=1.5; ctx.stroke();
          ctx.strokeStyle='#fbfaf5'; ctx.lineWidth=2.6; ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(tx+Math.cos(an)*l*.22,ty+Math.sin(an)*l*.22); ctx.stroke();
          if (e.fire){ ctx.globalCompositeOperation='lighter'; const g=ctx.createRadialGradient(P[0],P[1],0,P[0],P[1],hs*.26); g.addColorStop(0,'rgba(255,220,130,1)'); g.addColorStop(.4,'rgba(255,120,30,.7)'); g.addColorStop(1,'rgba(160,30,0,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(P[0],P[1],hs*.26,0,TAU); ctx.fill(); ctx.globalCompositeOperation='source-over'; } } }
      else if (e.k==='muzzle'){ ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=1-q; for (let i=-2;i<=2;i++){ const x=e.a[0]+e.ux*hs*.62-e.uy*i*hs*.17, y=e.a[1]+e.uy*hs*.5+e.ux*i*hs*.17-hs*.12, r=hs*(.34-.04*Math.abs(i)), g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,'rgba(255,250,220,1)'); g.addColorStop(.3,'rgba(255,190,80,.9)'); g.addColorStop(1,'rgba(255,90,10,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); } ctx.globalCompositeOperation='source-over'; }
      else if (e.k==='ball'){ ctx.globalAlpha=.8*(1-q); ctx.strokeStyle='#ffe9b0'; ctx.lineWidth=1.6; for (let i=-2;i<=2;i++){ const u=clamp(q*1.4,0,1), v=Math.max(0,u-.35), o=i*hs*.14; ctx.beginPath(); ctx.moveTo(e.a[0]+(e.b[0]-e.a[0])*v+o,e.a[1]+(e.b[1]-e.a[1])*v-hs*.12+o*.4); ctx.lineTo(e.a[0]+(e.b[0]-e.a[0])*u+o,e.a[1]+(e.b[1]-e.a[1])*u-hs*.12+o*.4); ctx.stroke(); } }
      else if (e.k==='shell'||e.k==='stone'){ const H=(e.arc||e.k==='stone')?hs*1.3:hs*.35, x=e.a[0]+(e.b[0]-e.a[0])*q, y=e.a[1]+(e.b[1]-e.a[1])*q-Math.sin(q*Math.PI)*H, r=e.r||hs*.13; ctx.fillStyle=e.k==='stone'?'#8f887d':'#1b1918'; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); ctx.fillStyle='rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x-r*.3,y-r*.3,r*.35,0,TAU); ctx.fill(); if (e.fire){ ctx.fillStyle='rgba(255,170,60,.9)'; ctx.beginPath(); ctx.arc(x+r*.8,y-r*.8,r*.6,0,TAU); ctx.fill(); } }
      else if (e.k==='slash'){ ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=1-q; ctx.save(); ctx.translate(e.b[0],e.b[1]); ctx.rotate(e.an); const r=hs*.7, s=-.9+1.4*q; ctx.fillStyle='rgba(255,250,232,.95)'; ctx.beginPath(); ctx.arc(0,0,r,s-.75,s+.55); ctx.arc(-r*.13,0,r*.9,s+.5,s-.7,true); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.globalCompositeOperation='source-over'; }
      else if (e.k==='thrust'){ ctx.globalAlpha=1-q; ctx.strokeStyle='#fffaf0'; const l=hs*.9, u=Math.sin(q*Math.PI*.5), c=Math.cos(e.an), s=Math.sin(e.an); ctx.lineWidth=3.4*(1-q)+.6; ctx.beginPath(); ctx.moveTo(e.b[0]+c*l*(u-1),e.b[1]+s*l*(u-1)); ctx.lineTo(e.b[0]+c*l*(u-.2),e.b[1]+s*l*(u-.2)); ctx.stroke(); }
      else if (e.k==='ring'){ ctx.globalAlpha=.7*(1-q); ctx.strokeStyle='rgba('+e.col+',1)'; ctx.lineWidth=hs*.10*(1-q)+1; ctx.beginPath(); ctx.ellipse(e.b[0],e.b[1],hs*(.2+.8*q),hs*(.12+.5*q),0,0,TAU); ctx.stroke(); }
      else if (e.k==='flash'){ ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=1-q; const g=ctx.createRadialGradient(e.b[0],e.b[1],0,e.b[0],e.b[1],hs); g.addColorStop(0,'rgba(255,244,205,1)'); g.addColorStop(1,'rgba(255,120,20,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(e.b[0],e.b[1],hs,0,TAU); ctx.fill(); ctx.globalCompositeOperation='source-over'; }
    }
    ctx.restore();
  }
}
window.SengokuBattleFx=BattleFx; /* 戦場の背景を、兵とマスが見分けられる明るさに整えた控え（毎フレームの加工を避ける） */
const lit=new Map();
function daylight(img){
  if (!img||!(img.naturalWidth||img.width)) return img; if (lit.has(img)) return lit.get(img);
  const c=document.createElement('canvas'); c.width=img.naturalWidth||img.width; c.height=img.naturalHeight||img.height; const x=c.getContext('2d'); if (!('filter' in x)) return img;
  // 暗い絵ほど強く持ち上げる
  const s=document.createElement('canvas'); s.width=s.height=16; const q=s.getContext('2d'); q.drawImage(img,0,0,16,16); let m=0; try{ const d=q.getImageData(0,0,16,16).data; for (let i=0;i<d.length;i+=4) m+=(d[i]+d[i+1]+d[i+2])/3; m/=256; }catch(_){ m=70; }
  const b=clamp(98/Math.max(30,m),1,1.75); x.filter='brightness('+b.toFixed(2)+') saturate(1.08)'; x.drawImage(img,0,0); lit.clear(); lit.set(img,c); return c;
}
window.SengokuUnitArt={sprite:unitSprite,banner,daylight};
})();
