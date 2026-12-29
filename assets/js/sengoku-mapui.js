/* 戦国風雲記: 地図の見やすさ。名札の重なりよけ、全国の小地図、次の城へ移るボタン。
   検査は scripts/verify-sengoku-mapui.mjs（--inject で故障注入） */
(()=>{
'use strict';
const still=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches, now=()=>performance.now();
/* ---- 名札 ---- 印から離れすぎない範囲で、いちばん重ならない所を探す。座標は地図の世界座標 */
const DX=[0,-7,7,-14,14,-21,21,-28,28], DY=[0,-9,9,-18,18,-28,30,42], CELL=60, key2=(x,y)=>x*4096+y;
const over=(ax,ay,aw,ah,b)=>{ const w=Math.min(ax+aw,b.x+b.w)-Math.max(ax,b.x), h=Math.min(ay+ah,b.y+b.h)-Math.max(ay,b.y); return w>0&&h>0?w*h:0; };
/* labs: {id,kind,x,y,w,h,s,pri}（名札の既定の箱）, icons: {id,x,y,w,h,k}（よけたい絵。k=重さ） → 各 lab に dx,dy を付ける */
function place(labs,icons){
  const G=new Map(), put=(m,b,v)=>{ for (let i=Math.floor(b.x/CELL);i<=Math.floor((b.x+b.w)/CELL);i++) for (let j=Math.floor(b.y/CELL);j<=Math.floor((b.y+b.h)/CELL);j++){ const k=key2(i+8,j+8), a=m.get(k); if (a) a.push(v); else m.set(k,[v]); } };
  icons.forEach(b=>put(G,b,b)); const L=new Map(); labs.forEach(l=>{ l.dx=l.dy=0; put(L,{x:l.x-30*l.s,y:l.y-30*l.s,w:l.w+60*l.s,h:l.h+74*l.s},l); }); // 動きうる範囲で引けるように登録
  const order=labs.slice().sort((a,b)=>b.pri-a.pri), done=new Set();
  for (let pass=0;pass<4;pass++){ let moved=0; for (const l of order){
    const X0=l.x-30*l.s, Y0=l.y-30*l.s, X1=l.x+l.w+30*l.s, Y1=l.y+l.h+44*l.s, near=new Set(), ic=new Set(); for (let i=Math.floor(X0/CELL);i<=Math.floor(X1/CELL);i++) for (let j=Math.floor(Y0/CELL);j<=Math.floor(Y1/CELL);j++){ const k=key2(i+8,j+8); (L.get(k)||[]).forEach(o=>{ if (o!==l&&(pass||done.has(o))) near.add(o); }); (G.get(k)||[]).forEach(o=>ic.add(o)); }
    const N=[...near].map(o=>({x:o.x+o.dx,y:o.y+o.dy,w:o.w,h:o.h})), area=l.w*l.h; let b=null; for (const dy of DY) for (const dx of DX){ let c=Math.hypot(dx,dy)*.35+(dy>0?3:0); if (b&&c>=b[0]) continue; const x=l.x+dx*l.s, y=l.y+dy*l.s; for (const o of N) c+=over(x-1,y-1,l.w+2,l.h+2,o)/area*220; for (const o of ic) c+=over(x,y,l.w,l.h,o)/area*(o.k||30)*(o.id===l.id?1.6:1); if (!b||c<b[0]-1e-6) b=[c,dx*l.s,dy*l.s]; }
    done.add(l); if (l.dx!==b[1]||l.dy!==b[2]){ l.dx=b[1]; l.dy=b[2]; moved++; } } if (pass&&!moved) break; }
  return labs;
}
const boxH=(n,gap)=>Math.max(18,n*gap+6), len=t=>Array.from(t||'').length;
/* いまの拡大率で出ている名札と絵の一覧を作り、置き場所を決めて覚える。地図を動かしても変わらない */
function layout(scene,items){
  const z=scene.cam.zoom, MK=IS_TOUCH?1.3:1, s=+(Math.min(1,4/z)*MK).toFixed(3), sub=z>=MAP_SUBCASTLE_ZOOM_THRESHOLD, fac=z>=MAP_FORCE_FACILITY_ZOOM_THRESHOLD, pic=z>=MAP_CASTLE_GRAPHIC_ZOOM_THRESHOLD, lift=+Math.max(0,z/zoomFromPct(325)-1).toFixed(2), gm=mapGraphicSizeMultForZoom(z), edit=scene.castleEdit||scene.religiousEdit||scene.castleMetaEdit, key=[s,sub,fac,pic,SengokuTowns.near(z),!!ASSETS.img.mapLayerField /* 届くと湊が岸へ寄る */,lift,gm.toFixed(2),!!edit].join();
  const M=scene._labels; if (M&&M.key===key&&M.items===items) return M; const labs=[], icons=[];
  for (const it of items){ if (!sub&&getCastleClass(it.id)==='shijo') continue; const ax=it.cx-5, ay=it.cy+9, h=boxH(len(it.name),7), peak=pic?SengokuHamlets.crest(it.castleType,it.name,gm):0, top=Math.min(it.crestY-2-(h-1)+3-lift*17,peak?ay-peak-h+3:Infinity); it.lx=ax; it.ly=top;
    labs.push({id:it.id,kind:'castle',ax,ay,s,x:ax-6.5*s,y:ay+(top-3-ay)*s,w:13*s,h:h*s,pri:(getCastleClass(it.id)==='shijo'?100:300)+(it.force?0:0)});
    const r=pic?CASTLE_GRAPHIC_WORLD*gm*(/^春日山城/.test(it.name)?1.5:.8):8.5; /* 春日山城は絵が大きい */ icons.push(pic?{id:it.id,x:ax-r*.8*s,y:ay-r*.5*s,w:r*1.6*s,h:r*1.1*s,k:26}:{id:it.id,x:ax-r*s,y:ay-r*s,w:r*2*s,h:r*2*s,k:90}); }
  if (fac){ const add=(id,name,ax,ay,size,top,kind)=>{ const h=boxH(len(name),size); labs.push({id,kind,ax,ay,s,x:ax-(size/2+3)*s,y:ay+(top-3-ay)*s,w:(size+6)*s,h:h*s,pri:0}); if (pic) icons.push({id,x:ax-9*s,y:ay-7*s,w:18*s,h:15*s,k:26}); };
    RESOURCE_MARKERS.forEach(m=>{ if (isMarkerDeleted(m.id)||SengokuTowns.covers(m.id)||SengokuTowns.hides(scene,m)) return; const [x,y]=SengokuTowns.markerAt(scene,m), q=m.nameJP.length>=6?6:7; add(m.id,m.nameJP,x,y,q,y-boxH(len(m.nameJP),q)-7-lift*13,'resource'); });
    RELIGIOUS_FORCES.forEach(m=>{ if (isMarkerDeleted(m.id)) return; const [x,y]=religiousForcePoint(m); add(m.id,m.nameJP,x,y,7,y-14-boxH(len(m.nameJP),7)-3-lift*13,'religious'); });
    if (pic){ const q=scene._mapPx(); SengokuBounty.GOODS.forEach(g=>icons.push({x:q.x+(g.x-6.5)*q.k,y:q.y+(g.y-3)*q.k,w:13*q.k,h:6*q.k,k:90})); }
  if (SengokuTowns.near(z)){ const q=scene._mapPx(); for (const it of items){ const t=SengokuHamlets.townOf(scene,it.id); if (t&&t.mode!=='big') icons.push({x:q.x+(t.x-t.rx)*q.k,y:q.y+(t.y-t.ry)*q.k,w:t.rx*2*q.k,h:t.ry*2*q.k,k:8}); } } }
  if (!edit) place(labs,icons); else labs.forEach(l=>{ l.dx=l.dy=0; }); // 位置の編集中は動かさない
  const by=new Map(labs.map(l=>[l.kind+':'+l.id,l])); return scene._labels={key,items,labs,by};
}
/* 名札の置き場所が変わったら、すっと動かす。返すのは縮尺をかける前のずれ */
function shift(scene,M,kind,id){
  const l=M.by.get(kind+':'+id); if (!l) return [0,0]; const e=scene._labEase||(scene._labEase=new Map()), k=kind+id, tx=l.dx/l.s, ty=l.dy/l.s; let c=e.get(k); if (!c||still()){ e.set(k,c=[tx,ty]); return c; }
  const f=scene._labStep||0; c[0]+=(tx-c[0])*f; c[1]+=(ty-c[1])*f; if (Math.abs(tx-c[0])+Math.abs(ty-c[1])<.05){ c[0]=tx; c[1]=ty; } return c;
}
function begin(scene,items){ const t=now(); scene._labStep=1-Math.exp(-Math.min(200,t-(scene._labAt||0))/90); scene._labAt=t; return layout(scene,items); }
/* 印から離れた名札には、どの印のものか分かる細い線を引く */
function leader(ctx,ax,ay,x,top,h,dx,dy,color){ if (Math.hypot(dx,dy)<13) return; const y=dy>0&&top>ay?top-3:top+h-3; ctx.save(); ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(ax,ay); ctx.lineWidth=1.9; ctx.strokeStyle='rgba(6,10,16,.7)'; ctx.stroke(); ctx.lineWidth=.8; ctx.strokeStyle=color||'rgba(240,226,190,.9)'; ctx.stroke(); ctx.restore(); }
function pickLabel(scene,x,y){ const M=scene._labels; if (!M) return null; let b=null; for (const l of M.labs){ const p=scene._worldToScreen(l.x+l.dx,l.y+l.dy), q=scene._worldToScreen(l.x+l.dx+l.w,l.y+l.dy+l.h); if (x>=p.x&&x<=q.x&&y>=p.y&&y<=q.y&&(!b||l.pri>=b.pri)) b=l; } return b; }

/* ---- 小地図 ---- */
const STORE='sengokuMiniMap'; let open=null;
const isOpen=()=>{ if (open===null){ let v=null; try{ v=localStorage.getItem(STORE); }catch(_){ } open=v===null?!IS_TOUCH:v==='1'; } return open; };
function setOpen(v){ open=!!v; try{ localStorage.setItem(STORE,open?'1':'0'); }catch(_){ } }
const usable=s=>!s.overlay&&!s.showClans&&!s.showTools&&!s.castleEdit&&!s.castleMetaEdit&&!s.religiousEdit&&!s.roadEdit&&!s.roadErase&&!s.checkpointEdit&&!s.state.marching&&!s._place&&!(IS_TOUCH&&s.menuOpen);
function world(){ const w=MAP.world, im=ASSETS.img.map, ih=im&&(im.naturalWidth||im.width)?w.w*(im.naturalHeight||im.height)/(im.naturalWidth||im.width):w.h; return {x:w.x,y:w.y+(w.h-ih)/2,w:w.w,h:ih}; }
function geom(){ const w=world(), W1=IS_TOUCH?620:420, H1=Math.round(W1*w.h*MAP_VERTICAL_STRETCH/w.w); return {x:W-28-W1,y:IS_TOUCH?330:176,w:W1,h:H1}; }
let pic=null, picKey='', picAt=0;
function picture(scene){
  const g=geom(), st=scene.state, key=[st.turn,g.w,!!ASSETS.img.map,!!(ASSETS.img.mapLayerField&&ASSETS.img.mapLayerField.naturalWidth),DATA.provinces.map(p=>(st.provinces[p.id]||{}).owner||'').join()].join('|'); if (pic&&(key===picKey||now()-picAt<400)&&pic.st===st) return pic;
  const w=world(), k=g.w/w.w, c=document.createElement('canvas'); c.width=g.w; c.height=g.h; const x=c.getContext('2d'); x.save(); x.scale(k,k*MAP_VERTICAL_STRETCH); x.translate(-w.x,-w.y); drawTerrainBackdrop(x,ASSETS.img.map,{sharpen:false}); SengokuTerritory.drawWorld(x,scene,k); x.restore();
  for (const p of DATA.provinces){ const v=st.provinces[p.id]; if (!v||v.owner!==st.playerDaimyo) continue; const a=castleCrestPoint(p), X=(a[0]-w.x)*k, Y=(a[1]-w.y)*k*MAP_VERTICAL_STRETCH; x.beginPath(); x.arc(X,Y,5,0,7); x.fillStyle='#fff'; x.fill(); x.lineWidth=2.5; x.strokeStyle='#b3261e'; x.stroke(); }
  c.st=st; picKey=key; picAt=now(); return pic=c;
}
function draw(ctx,scene){
  const g=geom(), w=world(), k=g.w/w.w, S=MAP_VERTICAL_STRETCH, a=scene._screenToWorld(MAP.clip.x,MAP.clip.y), b=scene._screenToWorld(MAP.clip.x+MAP.clip.w,MAP.clip.y+MAP.clip.h);
  ctx.save(); ctx.beginPath(); ctx.roundRect(g.x-6,g.y-6,g.w+12,g.h+12,10); ctx.fillStyle='rgba(8,11,17,.95)'; ctx.fill(); ctx.lineWidth=1.6; ctx.strokeStyle='rgba(199,151,66,.6)'; ctx.stroke(); ctx.beginPath(); ctx.rect(g.x,g.y,g.w,g.h); ctx.clip(); ctx.drawImage(picture(scene),g.x,g.y,g.w,g.h);
  const x0=g.x+Math.max(0,(a.x-w.x)*k), y0=g.y+Math.max(0,(a.y-w.y)*k*S), x1=g.x+Math.min(g.w,(b.x-w.x)*k), y1=g.y+Math.min(g.h,(b.y-w.y)*k*S); ctx.fillStyle='rgba(4,8,14,.34)'; ctx.beginPath(); ctx.rect(g.x,g.y,g.w,g.h); ctx.rect(x0,y0,x1-x0,y1-y0); ctx.fill('evenodd'); ctx.lineWidth=3; ctx.strokeStyle='#ffe08a'; ctx.strokeRect(x0+1.5,y0+1.5,Math.max(6,x1-x0-3),Math.max(6,y1-y0-3)); ctx.restore();
}
function jump(scene,p){ const g=geom(), w=world(), k=g.w/w.w; scene._camTo=null; scene.cam.cx=w.x+(p.x-g.x)/k; scene.cam.cy=w.y+(p.y-g.y)/(k*MAP_VERTICAL_STRETCH); scene._clampCam(); }
/* 小地図を押したまま動かすと、続けて移る。true のあいだは地図のほうを動かさない */
function drag(scene,p){ if (!scene._miniDrag) return false; if (!p.isDown||!usable(scene)||!isOpen()){ scene._miniDrag=false; return false; } jump(scene,p); return true; }
const onMap=(scene,p)=>{ const g=geom(); return usable(scene)&&isOpen()&&p.x>=g.x-6&&p.x<=g.x+g.w+6&&p.y>=g.y-6&&p.y<=g.y+g.h+6; };

/* ---- 次の城 ---- まだ出陣できる城を先に、石高の順で回る */
const ready=(st,pid)=>{ const v=st.provinces[pid]; return !v.hasActed&&v.soldiers>100&&(v.generals||[]).some(g=>st.generals[g]&&st.generals[g].alive); };
function castles(st){ return ownedProvinces(st,st.playerDaimyo).slice().sort((a,b)=>(ready(st,b)-ready(st,a))||DATA.provById[b].kokudaka-DATA.provById[a].kokudaka||(a<b?-1:1)); }
function next(scene){ const st=scene.state, L=castles(st); if (!L.length) return; const i=(L.indexOf(scene.selected)+1)%L.length, pid=L[i], p=DATA.provById[pid], v=st.provinces[pid], a=castleCrestPoint(p), ok=ready(st,pid);
  scene._camTo=null; scene.cam.cx=a[0]; scene.cam.cy=a[1]; scene._clampCam(); scene.selected=pid; scene.mode='province'; scene._flash(castleNameForProvince(p)+'（'+(i+1)+'/'+L.length+'）'+(ok?'出陣できる':v.hasActed?'出陣済み':'兵か武将が足りない'),(p.nameEN||'')+' — '+(ok?'ready to march':v.hasActed?'already marched':'cannot march')); return pid; }
function buttons(scene,Z){
  if (!usable(scene)) return []; const g=geom(), o=[], big=IS_TOUCH;
  if (Z.visible) o.push({x:Z.x1,y:Z.y+Z.h+(big?18:14),w:Z.x2+Z.w-Z.x1,h:big?116:58,skin:'topBar',label:'次の城 ▸',sz:big?38:24,mapui:'next',action:()=>next(scene),noScale:true});
  if (isOpen()){ const c=big?92:44; o.push({x:g.x-c-14,y:g.y-6,w:c,h:big?84:40,skin:'topBar',label:'✕',sz:big?38:22,mapui:'fold',action:()=>setOpen(false),noScale:true}); o.push({x:g.x,y:g.y,w:g.w,h:g.h,mapui:'mini',draw:ctx=>draw(ctx,scene),action:q=>{ scene._miniDrag=true; jump(scene,q.input.pointer); },noScale:true}); }
  else o.push({x:W-28-(big?250:140),y:g.y,w:big?250:140,h:big?100:52,skin:'topBar',label:'小地図',sz:big?36:22,mapui:'unfold',action:()=>setOpen(true),noScale:true});
  return o;
}
window.SengokuMapUi={place,layout,begin,shift,leader,pickLabel,buttons,geom,jump,drag,onMap,next,castles,ready,isOpen,setOpen,usable};
})();
