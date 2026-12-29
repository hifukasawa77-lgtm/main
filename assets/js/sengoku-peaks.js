/* 戦国風雲記: 富士山・阿蘇山・蔵王山など、名高い山の絵を地図に置く。
   場所と大きさは assets/js/sengoku-map-network.js の mounts（scripts/bake-sengoku-network.mjs が決める）、絵は scripts/bake-sengoku-peaks.py */
(()=>{
'use strict';
const DIR='assets/sengoku/gpt/peaks/', FROM=40, NAME=100, pics={}, cl=(v,a,b)=>v<a?a:v>b?b:v;
const list=()=>(window.SENGOKU_NETWORK&&SENGOKU_NETWORK.mounts)||[], shown=z=>z>=zoomFromPct(FROM)-1e-6;
function pic(id,w){ // 近い大きさの控えから描く（いきなり縮めるとざらつく）
  let p=pics[id]; if (!p){ const im=new Image(); p=pics[id]={im,mip:null}; im.src=DIR+id+'.webp'; } if (!p.im.complete||!p.im.naturalWidth) return null;
  if (!p.mip){ p.mip=[p.im]; let a=p.im, n=a.naturalWidth, h=a.naturalHeight; while (n>90){ n=Math.round(n/2); h=Math.round(h/2); const c=document.createElement('canvas'); c.width=n; c.height=h; const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(a,0,0,n,h); p.mip.push(a=c); } }
  let i=0; while (i+1<p.mip.length&&p.mip[i+1].width>=w) i++; return p.mip[i];
}
/* 高い山ほど早くから白い。まわりの地図が雪ならそれにも合わせる */
function snowOf(scene,m){ const s=scene._mapSeason()[0]; return s?Math.max(cl((m.h-700)/1100,0,1)*Math.min(1,s*1.15),window.SengokuSnow?SengokuSnow.amount(m.p[0],m.p[1],s):0):0; }
/* 冬の姿。木々の粒をならした明るさを、地図の雪山と同じ「青い陰〜白い日なた」へ写す。頂のほうから先に白くなる */
const froze=new WeakMap(), LV=5;
function frost(im,lv){
  let set=froze.get(im); if (!set) froze.set(im,set=[]); if (set[lv]!==undefined) return set[lv]; const w=im.naturalWidth||im.width, h=im.naturalHeight||im.height, c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0); let I; try{ I=x.getImageData(0,0,w,h); }catch(_){ return set[lv]=null; }
  const s=Math.max(2,Math.round(w/170)), t=document.createElement('canvas'); t.width=Math.max(2,Math.round(w/s)); t.height=Math.max(2,Math.round(h/s)); const y=t.getContext('2d'); y.imageSmoothingQuality='high'; y.drawImage(im,0,0,t.width,t.height); const b=document.createElement('canvas'); b.width=w; b.height=h; const z=b.getContext('2d',{willReadFrequently:true}); z.imageSmoothingQuality='high'; z.drawImage(t,0,0,w,h); const d=I.data, m=z.getImageData(0,0,w,h).data, k=lv/LV;
  for (let j=0;j<h;j++) for (let i=0;i<w;i++){ const p=(j*w+i)*4; if (d[p+3]<3) continue; const l=(d[p]*.3+d[p+1]*.59+d[p+2]*.11)/255, n=(m[p]*.3+m[p+1]*.59+m[p+2]*.11)/255, water=d[p+2]>d[p]+45&&d[p+1]>d[p]+45; if (water) continue;
    const u=cl(((n*.72+l*.28)-.16)/.50,0,1), a=cl(k*1.75-(j/h)*.95+(l-n)*.8,0,1)*.93, o=cl(1.15-(j/h)*1.05,0,1), g=[92+26*o+(96+30*o)*u,104+26*o+(94+24*o)*u,112+34*o+(82+24*o)*u]; for (let q=0;q<3;q++) d[p+q]+=(g[q]-d[p+q])*a; }
  x.putImageData(I,0,0); return set[lv]=c;
}
function spot(scene,m){ const q=scene._mapPx(), s=scene._worldToScreen(q.x+m.p[0]*q.k,q.y+m.p[1]*q.k); s.w=m.w*q.k*scene.cam.zoom; return s; }
const seen=s=>{ const C=MAP.clip; return s.x>C.x-s.w*.5&&s.x<C.x+C.w+s.w*.5&&s.y>C.y-s.w*.4&&s.y<C.y+C.h+s.w*.4; };
function draw(ctx,scene){
  if (!shown(scene.cam.zoom)) return 0; const C=MAP.clip, k=ctx.getTransform().a||1; let n=0; ctx.save(); ctx.beginPath(); ctx.rect(C.x,C.y,C.w,C.h); ctx.clip(); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  for (const m of list().slice().sort((a,b)=>a.p[1]-b.p[1])){ // 奥（北）の山から
    const s=spot(scene,m); if (!seen(s)) continue; let im=pic(m.id,s.w*k); if (!im) continue; const v=Math.round(snowOf(scene,m)*LV); if (v>0) im=frost(im,v)||im;
    const h=s.w*(im.naturalHeight||im.height)/(im.naturalWidth||im.width); ctx.drawImage(im,s.x-s.w/2,s.y-h/2,s.w,h); n++;
  }
  ctx.restore(); return n;
}
/* 噴煙。桜島などの火の山は、いつも煙を上げている。[口の横, 口の縦（絵の中での割合）, 勢い, 灰の濃さ 0=白い湯気〜1=黒い灰] */
const VENT={sakurajima:[0.506,0.287,1.7,.62],aso:[0.465,0.4,1,.30],asama:[.5,.286,.95,.34],kirishima:[0.496,0.14,.62,.12],nasu:[0.463,0.282,.5,.05]};
const blobs=[], rnd=n=>{ const v=Math.sin(n*91.7+13.3)*43758.5453; return v-Math.floor(v); };
function blob(k){ // もくもくした煙のひとかたまり。左上から日が当たり、右下は陰る
  if (blobs[k]) return blobs[k]; const S=128, c=document.createElement('canvas'); c.width=c.height=S; const x=c.getContext('2d'); for (let i=0;i<46;i++){ const a=rnd(k*70+i)*6.283, d=Math.sqrt(rnd(k*70+i+300))*S*.27, X=S/2+Math.cos(a)*d, Y=S/2+Math.sin(a)*d, r=S*(.09+.13*rnd(k*70+i+600)), l=cl(.62-(X+Y-S)/S*.85+(rnd(k*70+i+900)-.5)*.22,0,1), v=Math.round(96+150*l), g=x.createRadialGradient(X-r*.2,Y-r*.2,0,X,Y,r); g.addColorStop(0,`rgba(${v},${v},${v},.42)`); g.addColorStop(.6,`rgba(${v},${v},${v},.20)`); g.addColorStop(1,`rgba(${v},${v},${v},0)`); x.fillStyle=g; x.fillRect(X-r,Y-r,r*2,r*2); } return blobs[k]=c;
}
const tinted={};
function puffOf(k,ash){ const key=k+'|'+ash; if (tinted[key]) return tinted[key]; const b=blob(k), c=document.createElement('canvas'); c.width=c.height=b.width; const x=c.getContext('2d'); x.drawImage(b,0,0); x.globalCompositeOperation='source-atop'; x.fillStyle=`rgba(78,70,66,${(ash*.62).toFixed(2)})`; x.fillRect(0,0,c.width,c.height); return tinted[key]=c; }
function smoke(ctx,m,s,t){
  const V=VENT[m.id], im=pics[m.id]&&pics[m.id].im; if (!im||!im.naturalWidth) return; const h=s.w*im.naturalHeight/im.naturalWidth, X=s.x+(V[0]-.5)*s.w, Y=s.y+(V[1]-.5)*h, U=s.w*.34*V[2], n=22; ctx.save();
  for (let i=0;i<n;i++){ const u=((t*.045+i/n)%1), age=1-u, q=Math.floor(t*.045+i/n), j=i+q*n, rise=Math.pow(u,.72), px=X+U*(1.15*Math.pow(u,1.7)+(rnd(j)-.5)*.22*u+Math.sin(t*.5+i*1.9)*.02), py=Y-U*(1.25*rise-.12*u*u)+U*(rnd(j+50)-.5)*.10*u, r=U*(.09+.46*u); // 真上へ噴き上がり、西風で東へ流れて広がる
    ctx.globalAlpha=Math.min(1,u*14)*Math.pow(age,1.15)*.92; ctx.save(); ctx.translate(px,py); ctx.rotate((rnd(j+9)-.5)*.9+u*.5); ctx.drawImage(puffOf(j%5,V[3]),-r,-r,r*2,r*2); ctx.restore(); }
  ctx.restore();
}
/* 煙と名。城や町の名と同じ層へ、道や川より上に出す */
function names(ctx,scene){
  const z=scene.cam.zoom; if (!shown(z)) return 0; const C=MAP.clip, calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches); let n=0; ctx.save(); ctx.beginPath(); ctx.rect(C.x,C.y,C.w,C.h); ctx.clip();
  for (const m of list()){
    const s=spot(scene,m); if (!seen(s)) continue; if (VENT[m.id]) smoke(ctx,m,s,calm?7:scene.t||0);
    if (z<zoomFromPct(m.w>=36?FROM:NAME)-1e-6) continue; const f=cl(10+z*.8,15,25), X=s.x, Y=s.y+s.w*.20; ctx.font='700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round'; ctx.lineWidth=f*.24; ctx.strokeStyle='rgba(18,20,12,.82)'; ctx.strokeText(m.ja,X,Y); ctx.fillStyle='#f2ecd2'; ctx.fillText(m.ja,X,Y); n++;
  }
  ctx.restore(); return n;
}
window.SengokuPeaks={draw,names,smoke,VENT,frost,LV,pic,spot,snowOf,list,FROM,NAME};
})();
