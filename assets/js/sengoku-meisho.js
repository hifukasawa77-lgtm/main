/* 戦国風雲記: 京の名所。京の碁盤の目の町の外に、実際の方角どおりに置く（金閣は北西、大の字の山と清水寺は東山、伏見稲荷は南東）。町の中には描かない（2026-12-31 深澤指示）。
   絵は scripts/sengoku-landmarks.mjs の lm-kinkaku・lm-kiyomizu・lm-inari・lm-daimonji。町の一枚絵と同じ拡大率から出し、名はもう少し寄ってから。
   旧暦七月十六日の送り火にちなみ、八月（新暦）のあいだだけ大の字に火がともる。検査は verify-sengoku-towns.mjs */
(()=>{
'use strict';
const DIR='assets/sengoku/scenes/site-lm-', NAME=330, cl=(v,a,b)=>v<a?a:v>b?b:v;
/* [id, 名, 英名, 京の町の中心からの横, 縦（絵地図 1672×941 の画素）, 幅] 二条御所を動かすと、いっしょについてくる */
const LIST=[
  ['kinkaku','金閣寺','Kinkaku-ji',-9.4,-7.4,8.4],
  ['daimonji','大文字','Daimonji',13.8,-4.6,7.6],
  ['kiyomizu','清水寺','Kiyomizu-dera',13.4,1.3,8.2],
  ['inari','伏見稲荷大社','Fushimi Inari',7.6,8.4,8.4]
].map(([id,ja,en,dx,dy,w])=>({id,ja,en,dx,dy,w}));
/* 大の字の筆の道（絵の中の割合）。lm-daimonji の DAI と同じ */
const DAI=[[[.33,.40],[.67,.36]],[[.5,.235],[.495,.40],[.43,.55],[.33,.67]],[[.5,.40],[.57,.54],[.68,.65]]];
const FIRE=DAI.flatMap(P=>{ const o=[]; for (let i=1;i<P.length;i++){ const [a,b]=[P[i-1],P[i]], n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.035)); for (let j=i>1?1:0;j<=n;j++) o.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]); } return o; });
const pics={}, pic=id=>{ const p=pics[id]||(pics[id]=new Image()); if (!p.src) p.src=DIR+id+'.webp'; return p.complete&&p.naturalWidth?p:null; };
const kyo=scene=>SengokuTowns.spotOf(scene,SengokuTowns.byId.kyo), at=(scene,m)=>{ const k=kyo(scene); return {x:k.x+m.dx,y:k.y+m.dy}; };
function spot(scene,m){ const q=scene._mapPx(), p=at(scene,m), s=scene._worldToScreen(q.x+p.x*q.k,q.y+p.y*q.k); s.w=m.w*q.k*scene.cam.zoom; s.px=p; return s; }
const seen=s=>{ const C=MAP.clip; return s.x>C.x-s.w&&s.x<C.x+C.w+s.w&&s.y>C.y-s.w&&s.y<C.y+C.h+s.w; }, shown=z=>z>=MAP_FORCE_FACILITY_ZOOM_THRESHOLD-1e-6, lit=st=>st.month===8, calm=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function fire(ctx,X,Y,w,h,t){ ctx.save(); FIRE.forEach(([a,b],i)=>{ const x=X+a*w, y=Y+b*h, f=calm()?.85:.8+.2*Math.sin(t*7+i*2.1)*Math.sin(t*4.3+i), r=Math.max(2,w*.036)*f, g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,'rgba(255,214,96,1)'); g.addColorStop(.42,'rgba(250,104,16,.92)'); g.addColorStop(1,'rgba(190,24,0,0)'); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }); ctx.restore(); }
function draw(ctx,scene){
  if (!shown(scene.cam.zoom)) return 0; const C=MAP.clip, L=LIST.map(m=>[m,spot(scene,m)]).filter(v=>seen(v[1])); let n=0; if (!L.length) return 0;
  ctx.save(); ctx.beginPath(); ctx.rect(C.x,C.y,C.w,C.h); ctx.clip(); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  for (const [m,s] of L){ const im=pic(m.id); if (!im) continue; const h=s.w*im.naturalHeight/im.naturalWidth, X=s.x-s.w/2, Y=s.y-h*.5; SengokuSnow.at(scene,s.px.x,s.px.y); ctx.drawImage(SengokuSnow.img(SengokuShrines.img(im)),X,Y,s.w,h); SengokuSnow.off(); if (m.id==='daimonji'&&lit(scene.state)) fire(ctx,X,Y,s.w,h,scene.t||0); n++; }
  const z=scene.cam.zoom; if (z>=zoomFromPct(NAME)-1e-6){ const f=cl(8+z*.7,13,21); ctx.font='700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round'; ctx.lineWidth=f*.24; for (const [m,s] of L){ const y=s.y+s.w*.36+f*.35; ctx.strokeStyle='rgba(16,14,8,.85)'; ctx.strokeText(m.ja,s.x,y); ctx.fillStyle='#ffe3bd'; ctx.fillText(m.ja,s.x,y); } }
  ctx.restore(); return n;
}
window.SengokuMeisho={LIST,NAME,FIRE,draw,at,spot,pic,lit};
})();
