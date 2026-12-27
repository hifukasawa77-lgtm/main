/* 戦国風雲記の勢力図の色分け。
   1) 城ごとの領域: 各城から陸づたいに広げる。山と川は越えにくいので、境は尾根や川に沿って自然に曲がる（城の位置が変わるまで使い回す）。
   2) 家ごとの輪郭: 隣り合う家が同じ境の線を分け合う（すき間も重なりも出ない）。階段状の輪郭をならし、曲線で描く。
   画像ではなく線で持つので、拡大しても境はぼけず、角ばらない。座標は地図の絵の画素（GW×GH）。 */
(function(){
'use strict';
const SEA=0, NONE=1, GW=1672; // 0=海 1=主のいない陸 2〜=家
let zones=null, shapes=null, still=null;
function pixels(im,w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high'; x.drawImage(im,0,0,w,h); return x; }
const frame=()=>{ const im=ASSETS.img.map; if (!im||!mapImageReady()) return null; const iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height, w=MAP.world, k=w.w/GW, GH=Math.round(GW*ih/iw); return {k,GH,x:w.x,y:w.y+(w.h-w.w*ih/iw)/2}; };

/* 城ごとの領域。zones.id[画素] = 城の番号+1（海は0） */
function buildZones(F,seats,key){
  const W0=GW, H0=F.GH, N=W0*H0, f=ASSETS.img.mapLayerField, land=new Uint8Array(N), cost=new Uint8Array(N);
  const D=f&&f.naturalWidth?pixels(f,W0,H0).getImageData(0,0,W0,H0).data:null;
  for (let i=0;i<N;i++){ land[i]=!D||D[i*4]>=129?1:0; cost[i]=land[i]?4+(D?Math.round(D[i*4+1]*.07+Math.min(40,Math.abs(D[i*4+2]-128))*.1):0):40; }
  // 川は境になりやすい
  const NET=window.SENGOKU_NETWORK; if (NET&&NET.rivers){ const c=document.createElement('canvas'); c.width=W0; c.height=H0; const x=c.getContext('2d',{willReadFrequently:true}), q=W0/NET.w; x.lineWidth=2; for (const r of NET.rivers){ x.beginPath(); r.p.forEach((p,i)=>x[i?'lineTo':'moveTo'](p[0]*q,p[1]*q)); x.stroke(); } const R=x.getImageData(0,0,W0,H0).data; for (let i=0;i<N;i++) if (land[i]&&R[i*4+3]>90) cost[i]+=14; }
  const dist=new Int32Array(N).fill(0x7fffffff), id=new Uint16Array(N), B=[]; const push=(i,d)=>{ (B[d]||(B[d]=[])).push(i); };
  seats.forEach((s,n)=>{ const X=clamp(Math.round(s[0]),1,W0-2), Y=clamp(Math.round(s[1]),1,H0-2), i=Y*W0+X; if (dist[i]===0) return; dist[i]=0; id[i]=n+1; push(i,0); });
  const near=[[1,5],[-1,5],[W0,5],[-W0,5],[W0+1,7],[W0-1,7],[-W0+1,7],[-W0-1,7]];
  for (let d=0;d<B.length;d++){ const L=B[d]; if (!L) continue; for (let a=0;a<L.length;a++){ const i=L[a]; if (dist[i]!==d) continue; const X=i%W0; if (X<1||X>W0-2||i<W0||i>=N-W0) continue; for (const [o,w] of near){ const j=i+o, v=d+((cost[i]+cost[j])*w>>2); if (v<dist[j]){ dist[j]=v; id[j]=id[i]; push(j,v); } } } B[d]=null; }
  // 境を入り組んだ形に: 読み取る場所を、なめらかな揺らぎのぶんだけずらす。城の近くではずらさない（城が隣の色に入らない）
  const src=id.slice(), n1=noise(W0,H0,26,7), n2=noise(W0,H0,26,19), n3=noise(W0,H0,10,31), n4=noise(W0,H0,10,43);
  for (let y=1;y<H0-1;y++) for (let x=1;x<W0-1;x++){ const i=y*W0+x; if (!land[i]) continue; const k=clamp((dist[i]-60)/260,0,1); if (!k) continue; const X=clamp(Math.round(x+k*(n1[i]*8+n3[i]*3)),1,W0-2), Y=clamp(Math.round(y+k*(n2[i]*8+n4[i]*3)),1,H0-2), v=src[Y*W0+X]; if (v) id[i]=v; }
  for (let i=0;i<N;i++) if (!land[i]) id[i]=0;
  for (let i=0;i<W0;i++) id[i]=id[N-1-i]=0; for (let y=0;y<H0;y++) id[y*W0]=id[y*W0+W0-1]=0; // 絵のふちは塗らない＝輪郭が必ず閉じる
  return {key,id,W0,H0};
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* 決まった種から作る、なめらかな揺らぎ（-1〜1）。cell は波の細かさ */
function noise(w,h,cell,seed){ const gw=Math.ceil(w/cell)+2, gh=Math.ceil(h/cell)+2, g=new Float32Array(gw*gh), o=new Float32Array(w*h); let s=seed*7919+1; for (let i=0;i<g.length;i++){ s=s*16807%2147483647; g[i]=s/2147483647*2-1; }
  const e=t=>t*t*(3-2*t); for (let y=0;y<h;y++){ const v=y/cell, j=v|0, b=e(v-j); for (let x=0;x<w;x++){ const u=x/cell, i=u|0, a=e(u-i), q=j*gw+i; o[y*w+x]=(g[q]*(1-a)+g[q+1]*a)*(1-b)+(g[q+gw]*(1-a)+g[q+gw+1]*a)*b; } } return o; }

/* 輪郭を「三つ以上の色が集まる角」で切り分けて線にし、ならす */
function smooth(p,closed,n){ let a=p; const m=p.length/2; for (let t=0;t<n;t++){ const b=new Float32Array(a.length); for (let i=0;i<m;i++){ if (!closed&&(i===0||i===m-1)){ b[i*2]=a[i*2]; b[i*2+1]=a[i*2+1]; continue; } const u=(i+m-1)%m, v=(i+1)%m; b[i*2]=a[u*2]*.25+a[i*2]*.5+a[v*2]*.25; b[i*2+1]=a[u*2+1]*.25+a[i*2+1]*.5+a[v*2+1]*.25; } a=b; } return a; }
function thin(p,closed,step){ const m=p.length/2; if (m<step*3) return p; const o=[]; for (let i=0;i<m;i+=step) o.push(p[i*2],p[i*2+1]); if (!closed&&(m-1)%step) o.push(p[m*2-2],p[m*2-1]); return Float32Array.from(o); }
function trace(lab,W0,H0){
  // 画素の角を点、色の変わり目を辺とみなす。辺は 0:右 1:下 2:左 3:上
  const V=W0+1, step=[1,V,-1,-V], at=(x,y)=>x<0||y<0||x>=W0||y>=H0?0:lab[y*W0+x], edge=(n,d)=>{ const x=n%V, y=(n-x)/V; let l,r; if (d===0){ l=at(x,y-1); r=at(x,y); } else if (d===1){ l=at(x,y); r=at(x-1,y); } else if (d===2){ l=at(x-1,y); r=at(x-1,y-1); } else { l=at(x-1,y-1); r=at(x,y-1); } return l===r?null:[l,r]; };
  const deg=n=>{ let c=0; for (let d=0;d<4;d++) if (edge(n,d)) c++; return c; }, used=new Uint8Array(V*(H0+1)), arcs=[];
  const mark=(n,d)=>{ used[n]|=1<<d; used[n+step[d]]|=1<<((d+2)&3); };
  const walk=(n0,d0,loop)=>{ const [l,r]=edge(n0,d0), p=[n0%V,Math.floor(n0/V)]; let n=n0, d=d0; for (;;){ mark(n,d); n+=step[d]; if (loop&&n===n0) break; p.push(n%V,Math.floor(n/V)); if (!loop&&deg(n)!==2) break; let e=-1; for (let q=0;q<4;q++) if (q!==((d+2)&3)&&edge(n,q)) e=q; if (e<0) break; d=e; } arcs.push({l,r,a:n0,b:n,loop,p}); };
  const starts=[]; for (let y=0;y<=H0;y++) for (let x=0;x<=W0;x++){ const a=at(x-1,y-1), b=at(x,y-1), c=at(x-1,y), d=at(x,y); if (a===b&&b===c&&c===d) continue; const n=y*V+x; starts.push(n); if (deg(n)!==2) for (let q=0;q<4;q++) if (edge(n,q)&&!(used[n]>>q&1)) walk(n,q,false); }
  for (const n of starts) for (let q=0;q<4;q++) if (edge(n,q)&&!(used[n]>>q&1)) walk(n,q,true);
  for (const A of arcs){ const coast=A.l===SEA||A.r===SEA; A.coast=coast; A.p=thin(smooth(Float32Array.from(A.p),A.loop,coast?4:11),A.loop,coast?2:3); }
  return arcs;
}
/* 点の並びを、中点をつなぐ二次曲線で描く */
function curve(P,p,rev,first,loop){
  const m=p.length/2, X=i=>p[(rev?m-1-i:i)*2], Y=i=>p[(rev?m-1-i:i)*2+1];
  if (loop){ P.moveTo((X(m-1)+X(0))/2,(Y(m-1)+Y(0))/2); for (let i=0;i<m;i++){ const j=(i+1)%m; P.quadraticCurveTo(X(i),Y(i),(X(i)+X(j))/2,(Y(i)+Y(j))/2); } P.closePath(); return; }
  if (first) P.moveTo(X(0),Y(0)); for (let i=1;i<m-1;i++){ const e=i===m-2; P.quadraticCurveTo(X(i),Y(i),e?X(m-1):(X(i)+X(i+1))/2,e?Y(m-1):(Y(i)+Y(i+1))/2); } if (m<3) P.lineTo(X(m-1),Y(m-1));
}
/* 家の色。もとの色のままだと隣どうしが同じ色になる家があるので、近くの家と見分けられる色へずらす。
   城の多い家ほどもとの色を保つ。一度決めた色は st.houseCol に覚え、見分けにくい家と新しく接したときだけ、小さい家が変わる */
const NEAR=12, APART=.17, HEX=/^#[0-9a-f]{6}$/i, labs=new Map(); let hue=null;
const TONES='#d62828 #f4511e #ff9f1c #ffd60a #b5c800 #4caf2a #0b6e36 #17c3a2 #00c2e8 #1e78e6 #1b2f9e #7b3ff2 #c77dff #d1149b #ff7ab8 #8c1c3f #8a5a2b #4a2c17 #e9d8a6 #f5f5f5 #8d99ae #2b2d3a #5c6b1e #ff6f61'.split(' ');
function lab(h){ let v=labs.get(h); if (v) return v; const [R,G,B]=[1,3,5].map(i=>{ const c=parseInt(h.slice(i,i+2),16)/255; return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4); }), l=Math.cbrt(.4122*R+.5363*G+.0515*B), m=Math.cbrt(.2119*R+.6807*G+.1074*B), q=Math.cbrt(.0883*R+.2817*G+.63*B); labs.set(h,v=[.2105*l+.7936*m-.0041*q,1.978*l-2.4286*m+.4506*q,.0259*l+.7828*m-.8087*q]); return v; }
const apart=(a,b)=>{ const p=lab(a), q=lab(b); return Math.hypot((p[0]-q[0])*.75,p[1]-q[1],p[2]-q[2]); }; // 明るさの差より色みの差を重く見る（地形の明暗にまぎれるため）
let near=null;
function nearCastles(st){ const L=DATA.provinces.filter(p=>st.provinces[p.id]), at=L.map(p=>provinceScreenPoint(p)), key=at.map(a=>Math.round(a[0])+','+Math.round(a[1])).join(';'); if (near&&near.key===key) return touch(near,st); const to={}; L.forEach((p,i)=>{ to[p.id]=new Set(L.map((q,j)=>[Math.hypot(at[i][0]-at[j][0],at[i][1]-at[j][1]),q.id]).sort((a,b)=>a[0]-b[0]).slice(1,NEAR+1).map(v=>v[1]).concat(neighborsOf(p.id).filter(q=>st.provinces[q]))); }); return touch(near={key,to},st); }
/* 領域を塗り分けたあとは、実際に境を接した城どうしも隣とみなす（海ぞいに細長く届く領域など） */
function touch(n,st){ if (!zones||n.z===zones) return n; n.z=zones; hue=null; const L=DATA.provinces.filter(p=>st.provinces[p.id]).map(p=>p.id), a=zones.id, W0=zones.W0; for (let i=0;i<a.length-W0-1;i++){ const u=a[i]; if (!u) continue; for (const j of [i+1,i+W0]){ const v=a[j]; if (v&&v!==u&&n.to[L[u-1]]&&n.to[L[v-1]]) n.to[L[u-1]].add(L[v-1]); } } return n; }
function palette(st){
  const own=DATA.provinces.map(p=>(st.provinces[p.id]||{}).owner||'-').join(); if (hue&&hue.st===st&&hue.own===own&&hue.z===zones) return hue.col;
  const N=nearCastles(st), size={}, adj={}; for (const id in N.to){ const a=st.provinces[id].owner; if (!a) continue; size[a]=(size[a]||0)+1; adj[a]=adj[a]||new Set(); for (const q of N.to[id]){ const b=st.provinces[q].owner; if (b&&b!==a){ adj[a].add(b); (adj[b]=adj[b]||new Set()).add(a); } } }
  const old=st.houseCol&&typeof st.houseCol==='object'?st.houseCol:{}, col={}, me=st.playerDaimyo, rank=o=>o===me?1e6:size[o];
  for (const o of Object.keys(size).sort((a,b)=>rank(b)-rank(a)||(a<b?-1:1))){
    const c=((daimyoDef(st,o)||{}).color||'').slice(0,7), base=HEX.test(c)?c:'#889099', by=[...adj[o]].map(q=>col[q]).filter(Boolean), gap=h=>by.reduce((m,q)=>Math.min(m,apart(h,q)),9);
    const keep=[Object.hasOwn(old,o)&&HEX.test(old[o])?old[o]:null,base].find(h=>h&&gap(h)>=APART); if (keep){ col[o]=keep; continue; }
    const ok=TONES.filter(h=>gap(h)>=APART); col[o]=ok.length?ok.sort((a,b)=>apart(a,base)-apart(b,base))[0]:TONES.slice().sort((a,b)=>gap(b)-gap(a))[0];
  }
  // まだ見分けにくい家が残ったら、じゃまになっている隣の家をひとつだけ塗り替えて空きを作る
  const gapOf=(o,h,skip)=>[...adj[o]].reduce((m,q)=>q===skip?m:Math.min(m,apart(h,col[q])),9);
  for (const o of Object.keys(col)) if (gapOf(o,col[o])<APART) find: for (const h of TONES) for (const q of [...adj[o],null]) if (q!==me&&o!==me&&gapOf(o,h,q)>=APART){ if (!q){ col[o]=h; break find; } const g=TONES.find(v=>apart(v,h)>=APART&&gapOf(q,v,o)>=APART); if (g){ col[o]=h; col[q]=g; break find; } }
  st.houseCol=Object.assign({},old,col); hue={st,own,col,z:zones}; return col;
}
const colorOf=(st,o,def)=>palette(st)[o]||def;
function buildShapes(st,Z,list,key){
  const owners=[], cols=[], of=[SEA]; list.forEach((p,n)=>{ const o=(st.provinces[p.id]||{}).owner, d=o&&daimyoDef(st,o); if (!d){ of[n+1]=NONE; return; } let i=owners.indexOf(o); if (i<0){ i=owners.length; owners.push(o); cols.push(colorOf(st,o,'#889099')); } of[n+1]=i+2; });
  const lab=new Uint16Array(Z.id.length); for (let i=0;i<lab.length;i++) lab[i]=of[Z.id[i]]; const arcs=trace(lab,Z.W0,Z.H0), border=new Path2D(), regions=[]; let pts=0;
  for (const A of arcs){ pts+=A.p.length/2; if (!A.coast) curve(border,A.p,false,true,A.loop); }
  owners.forEach((o,i)=>{
    const L=i+2, P=new Path2D(), out=new Map(); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for (const A of arcs){ if (A.l!==L&&A.r!==L) continue; for (let q=0;q<A.p.length;q+=2){ x0=Math.min(x0,A.p[q]); x1=Math.max(x1,A.p[q]); y0=Math.min(y0,A.p[q+1]); y1=Math.max(y1,A.p[q+1]); } if (A.loop){ curve(P,A.p,false,true,true); continue; } const rev=A.r===L, s=rev?A.b:A.a; if (!out.has(s)) out.set(s,[]); out.get(s).push({A,rev,e:rev?A.a:A.b}); }
    for (const [s,v] of out) while (v.length){ let n=s, first=true; for (;;){ const w=out.get(n), g=w&&w.pop(); if (!g) break; curve(P,g.A.p,g.rev,first,false); first=false; n=g.e; if (n===s) break; } P.closePath(); }
    regions.push({owner:o,color:cols[i],path:P,box:[x0,y0,x1,y1]});
  });
  return {key,regions,border,arcs,lab,pts};
}
function shapesFor(scene){
  const F=frame(), st=scene.state; if (!F) return null; const list=DATA.provinces.filter(p=>st.provinces[p.id]), f=ASSETS.img.mapLayerField, seats=list.map(p=>{ const q=provinceScreenPoint(p); return [(q[0]-F.x)/F.k,(q[1]-F.y)/F.k]; });
  const zk=(f&&f.naturalWidth?'F':'')+seats.map(s=>Math.round(s[0])+','+Math.round(s[1])).join(';'); if (!zones||zones.key!==zk){ zones=buildZones(F,seats,zk); shapes=null; }
  const sk=list.map(p=>st.provinces[p.id].owner||'-').join()+'|'+Object.keys(st.daimyo).length; if (!shapes||shapes.key!==sk) shapes=buildShapes(st,zones,list,sk); shapes.F=F; return shapes;
}
/* 原点(ox,oy)・倍率(sx,sy)で描く。clip は見えている範囲（描く先の座標） */
function paint(ctx,S,ox,oy,sx,sy,clip,line){
  ctx.save(); ctx.translate(ox,oy); ctx.scale(sx,sy); let n=0; const see=b=>!clip||!(ox+b[2]*sx<clip.x||ox+b[0]*sx>clip.x+clip.w||oy+b[3]*sy<clip.y||oy+b[1]*sy>clip.y+clip.h);
  for (const r of S.regions){ if (!see(r.box)) continue; n++; ctx.globalAlpha=.46; ctx.fillStyle=r.color; ctx.fill(r.path,'evenodd'); }
  ctx.globalAlpha=1; ctx.lineJoin='round'; ctx.lineCap='round'; ctx.strokeStyle='rgba(255,250,232,.42)'; ctx.lineWidth=line*3.4/sx; ctx.stroke(S.border); ctx.strokeStyle='rgba(28,20,16,.88)'; ctx.lineWidth=line*1.35/sx; ctx.stroke(S.border); ctx.restore(); return n;
}
/* 大きな地図。眺めが止まっているあいだは一度描いた絵を使い回す */
function draw(ctx,scene){
  const S=shapesFor(scene); if (!S) return 0; const F=S.F, C=MAP.clip, a=scene._worldToScreen(F.x,F.y), b=scene._worldToScreen(F.x+F.k*GW,F.y+F.k*F.GH), sx=(b.x-a.x)/GW, sy=(b.y-a.y)/F.GH, line=clamp(1+scene.cam.zoom*.13,1.2,2.8), m=ctx.getTransform(), q=Math.max(.5,Math.hypot(m.a,m.b)||1), key=[a.x,a.y,sx,sy,q].map(v=>v.toFixed(3)).join();
  if (still&&still.S===S&&still.key===key){ if (!still.cv){ const c=document.createElement('canvas'); c.width=Math.ceil(C.w*q); c.height=Math.ceil(C.h*q); const x=c.getContext('2d'); x.scale(q,q); x.translate(-C.x,-C.y); paint(x,S,a.x,a.y,sx,sy,C,line); still.cv=c; } ctx.drawImage(still.cv,C.x,C.y,still.cv.width/q,still.cv.height/q); return S.regions.length; }
  still={S,key,cv:null}; ctx.save(); ctx.beginPath(); ctx.rect(C.x,C.y,C.w,C.h); ctx.clip(); const n=paint(ctx,S,a.x,a.y,sx,sy,C,line); ctx.restore(); return n;
}
/* 中地図。ctx は地図の世界座標になっている */
function drawWorld(ctx,scene,scale){ const S=shapesFor(scene); return S?paint(ctx,S,S.F.x,S.F.y,S.F.k,S.F.k,null,1.1/scale):0; }
window.SengokuTerritory={colorOf,palette,apart,APART,draw,drawWorld,shapesFor,reset:()=>{ zones=shapes=still=hue=near=null; }};
})();
