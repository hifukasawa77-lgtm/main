/* 戦国風雲記: 山城・江戸城の地図の絵の選び方と、城の足もとの町、田畑の村、国人衆の砦と、街道から離れた城・館から街道へ出る脇道。
   町・村・脇道は見た目だけ（実入りは sengoku-towns.js の町だけが持つ）。
   置き場所は scripts/bake-sengoku-hamlets.mjs が plan() で決めて sengoku-hamlets-data.js へ書く。x,y は元の地図絵（1672×941）の画素。
   築いた城・動かした城は表に無いので、その場で chooser が決める。絵は scripts/bake-sengoku-scenes.mjs（SITES） */
(()=>{
'use strict';
const D=window.SENGOKU_HAMLETS||{joka:{},mura:[],paths:{},spurs:{}}, DIR='assets/sengoku/scenes/site-', V='?v=2', pics={}, live={};
const FROM=150, JOKA=13.5, CELL=2.35 /* 町家一枠の幅（画素） */, MURA=9.5, KEEP=.7 /* 村の数 */, hash=s=>{ let h=7; for (const c of String(s)) h=(h*31+c.charCodeAt(0))>>>0; return h; }, hyp=Math.hypot;

/* ---- 城の絵 ---- 石垣と天守の城は安土のころから。山の上の城は、峰を削った土の城の絵にする */
const PEAK=/^(七尾|岩殿|観音寺|月山富田|吉田郡山|小谷|岩村|稲葉山|岐阜)城$/, YAMA=['mapCastleYama1','mapCastleYama2','mapCastleYama3'];
function castleKey(type,name){
  if (type==='toride') return 'mapCastleToride'; // 普請でつくった砦
  const n=String(name||''); if (/^江戸城/.test(n)) return 'mapCastleEdo'; if (/^春日山城/.test(n)) return 'mapCastleKasugayama';
  return type==='yamajiro'||PEAK.test(n)?YAMA[hash(n)%3]:null;
}

/* 絵の頂が中心からどれだけ上か（絵の半分の高さに対する割合）。名札は頂より上に置く */
const CREST={mapCastleKasugayama:.94,mapCastleYama1:.76,mapCastleYama2:.74,mapCastleYama3:.76,mapCastleEdo:.5,mapCastleToride:.93};
/* 絵の縦の縮め（sy）と、下へのずらし（down。絵の幅に対する割合）。山頂が海へ出ないように */
const FLAT={sy:1/1.5,down:0}, LAY={mapCastleKasugayama:{sy:1/1.5,down:.045},mapCastleYama1:FLAT,mapCastleYama2:FLAT,mapCastleYama3:FLAT,mapCastleToride:FLAT};
const crest=(type,name,gm)=>{ const k=castleKey(type,name); return k?CASTLE_GRAPHIC_WORLD*gm*CASTLE_ASSET_SIZE_MULT[k]*2.05*(.34375*CREST[k]*(LAY[k]?LAY[k].sy:1)-(LAY[k]?LAY[k].down:0)):0; };

/* ---- 絵 ---- 半分ずつ縮めた控えから近い大きさを選ぶ（いきなり縮めると屋根がざらつく） */
function photo(id,w){
  let p=pics[id]; if (!p){ const im=new Image(); p=pics[id]={im,mip:null}; im.src=DIR+id+'.webp'+V; } if (!p.im.complete||!p.im.naturalWidth) return null;
  if (!p.mip){ p.mip=[p.im]; let a=p.im,n=a.naturalWidth,h=a.naturalHeight; while (n>90){ n=Math.round(n/2); h=Math.round(h/2); const c=document.createElement('canvas'); c.width=n; c.height=h; const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(a,0,0,n,h); p.mip.push(a=c); } }
  let i=0; while (i+1<p.mip.length&&p.mip[i+1].width>=w) i++; return p.mip[i];
}

/* ---- 置き場所 ---- */
let F=null; const FW=836, FH=470;
function field(){ if (F) return F; const im=ASSETS.img.mapLayerField; if (!im||!(im.naturalWidth||im.width)) return null; try{ const c=document.createElement('canvas'); c.width=FW; c.height=FH; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0,FW,FH); F=x.getImageData(0,0,FW,FH).data; }catch(_){ F=null; } return F; }
/* 地図に描いてある山ひだの高さ（0〜1）。道が谷筋を通り、尾根をよけるのに使う */
let RL=null; function relief(){ if (RL) return RL; const im=ASSETS.img.mapLayerRelief; if (!im||!(im.naturalWidth||im.width)) return null; try{ const c=document.createElement('canvas'); c.width=1672; c.height=941; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0,1672,941); const d=x.getImageData(0,0,1672,941).data; RL=new Uint8Array(1672*941); for (let i=0;i<RL.length;i++) RL[i]=d[i*4+2]; }catch(_){ RL=null; } return RL; }
const high=(x,y)=>{ const h=relief(); return h?h[Math.max(0,Math.min(940,Math.round(y)))*1672+Math.max(0,Math.min(1671,Math.round(x)))]/255:0; };
/* なめらかなむら（0〜1、およそ g 画素の波）。平らな土地の道も、田や木立をよけてゆるく曲がる */
const sway=(x,y,g)=>{ const X=Math.floor(x/g), Y=Math.floor(y/g), u=x/g-X, v=y/g-Y, a=u*u*(3-2*u), b=v*v*(3-2*v), q=(i,j)=>hash((X+i)+'_'+(Y+j)+'~')%997/996; return (q(0,0)*(1-a)+q(1,0)*a)*(1-b)+(q(0,1)*(1-a)+q(1,1)*a)*b; };
/* 岸からの距離（海は負）と、山らしさ（0〜1） */
function land(x,y){ const f=field(), i=(Math.max(0,Math.min(FH-1,y/2|0))*FW+Math.max(0,Math.min(FW-1,x/2|0)))*4; return f?[(f[i]-128)/8,f[i+1]/255]:[9,0]; }
const px=(scene,p)=>{ const q=scene._mapPx(); return [(p[0]-q.x)/q.k,(p[1]-q.y)/q.k]; };
function lineGap(L,x,y,stop){ let m=99; for (const o of L){ const p=o.p; for (let i=0;i<p.length;i++){ const d=hyp(p[i][0]-x,p[i][1]-y); if (d<m){ m=d; if (m<stop) return m; } } } return m; }
/* よける相手: [x, y, 半径x, 半径y]。城の名札は上へ立つので、上側は広めに取る */
function blockers(scene,st){
  const B=[], T=window.SengokuTowns, G=window.SengokuBounty;
  DATA.provinces.forEach(p=>{ const c=scene._castlePx(p.id), big=castleKey(castleTypeForProvince(p.id,st.provinces[p.id]),castleNameForProvince(p)); B.push([c[0],c[1],big&&big!=='mapCastleToride'?10.5:7,big&&big!=='mapCastleToride'?7:6,p.id]); });
  RESOURCE_MARKERS.forEach(m=>{ if (!isMarkerDeleted(m.id)&&!T.covers(m.id)){ const c=px(scene,resourceMarkerPoint(m)); B.push(LANDMARK_ART[m.id]?[c[0],c[1]+1,8,5]:[c[0],c[1],5,5]); } });
  RELIGIOUS_FORCES.forEach(m=>{ if (!isMarkerDeleted(m.id)){ const c=px(scene,religiousForcePoint(m)); B.push(LANDMARK_ART[m.id]?[c[0],c[1]+2,8,5]:[c[0],c[1]+2,5,5]); } });
  T.TOWNS.forEach(t=>{ if (t.kind==='castle'&&t.id!=='kyo') return; const s=T.spotOf(scene,t); B.push(t.id==='kyo'?[s.x,s.y,9,7]:[s.x,s.y,7.5,5.5]); }); Object.values(T.SITES).forEach(g=>B.push([g.x,g.y,4.5,3.5])); if (G) G.GOODS.forEach(g=>B.push([g.x,g.y,7,5]));
  (window.SENGOKU_NETWORK.mounts||[]).forEach(m=>{ const p=m.p||[m.x,m.y]; if (p[0]!==undefined) B.push([p[0],p[1],6,5]); });
  return B;
}
/* 楕円どうしの重なり。1未満なら重なる */
const gap=(x,y,rx,ry,b)=>hyp((x-b[0])/(rx+b[2]),(y-b[1])/(ry+b[3]));
/* 城の絵の、目に見える半径（画素）。町家はこの楕円のすぐ外から並ぶ */
const REACH=k=>k==='mapCastleToride'?[4.3,3.2]:k==='mapCastleEdo'?[5.7,4.2]:k==='mapCastleKasugayama'?[6.7,3.95]:k?[8.4,3.7]:[4.3,3.9];
const keyOf=(scene,pid)=>castleKey(castleTypeForProvince(pid,scene.state.provinces[pid]),castleNameForProvince(DATA.provById[pid])), reach=(scene,pid)=>REACH(keyOf(scene,pid));
/* 川の線までの近さ。1より小さいと家に掛かる */
const near=(L,x,y,stop=0)=>{ let m=99; for (const o of L){ if (o.k===9) continue; const p=o.p; for (let i=1;i<p.length;i++){ const ax=p[i-1][0]-x, ay=p[i-1][1]-y; if (Math.abs(ax)>9||Math.abs(ay)>9) continue; const dx=p[i][0]-p[i-1][0], dy=p[i][1]-p[i-1][1], u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1))), d=hyp(ax+dx*u,ay+dy*u); if (d<m){ m=d; if (m<stop) return m; } } } return m; };
/* 一枚絵の町の、目に見える半径 */
const TR=[5.7,2.7];
/* 川が町の絵のどこまで入りこむか。1より小さいと家並みに掛かる */
const river=(x,y,k=1)=>{ const A=6.2*k, C=3.3*k; let m=9; for (const o of window.SENGOKU_NETWORK.rivers){ const p=o.p; for (let i=1;i<p.length;i++){ const ax=(p[i-1][0]-x)/A, ay=(p[i-1][1]-y)/C, dx=(p[i][0]-p[i-1][0])/A, dy=(p[i][1]-p[i-1][1])/C; if (Math.abs(ax)>4||Math.abs(ay)>6) continue; const u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1))), d=hyp(ax+dx*u,ay+dy*u); if (d<m) m=d; } } return m; };
/* 城と町のすき間。1なら接し、1未満なら少し重なる */
const touch=(scene,pid,t)=>{ const c=scene._castlePx(pid), R=reach(scene,pid); return hyp((t.x-c[0])/(R[0]+TR[0]*(t.k||1)),(t.y-c[1])/(R[1]+TR[1]*(t.k||1))); };
/* 街道から外れた城の城下町は一枚絵: 城のすぐ隣に接して置く。まわりを一周見て、海・川・ほかの絵に掛からない側を選ぶ */
function besideTown(scene,pid,B,k=1,small=0){
  const c=scene._castlePx(pid), me=B.find(b=>b[4]===pid), R=reach(scene,pid), N=window.SENGOKU_NETWORK; let best=null;
  for (let r=.86;r<=1.1;r+=.06) for (let i=0;i<48;i++){
    const a=i/48*Math.PI*2, x=c[0]+Math.cos(a)*(R[0]+TR[0]*k)*r, y=c[1]+Math.sin(a)*(R[1]+TR[1]*k)*r; let v=Math.abs(r-.96)*12+Math.max(0,-Math.sin(a))*3.2+(1-Math.sin(a))*.5;
    let wet=0, mt=0; for (const [u,w] of [[0,0],[-5.2,0],[5.2,0],[0,-3.4],[0,3.4],[-3.8,-2.6],[3.8,-2.6],[-3.8,2.6],[3.8,2.6]]){ const l=land(x+u,y+w); if (l[0]<.7) wet++; mt+=l[1]/9; } v+=wet*14+mt*6;
    for (const b of B){ if (b===me) continue; const g=gap(x,y,5.4,3.6,b); if (g<1) v+=(1-g)*34+3; }
    const rv=river(x,y,k); if (rv<1) v+=6+(1-rv)*26; const rd=lineGap(N.roads,x,y,1); v+=rd>9?1.5:0;
    if (!best||v<best.v) best={v,k,rv,x:Math.round(x*10)/10,y:Math.round(y*10)/10};
  }
  if (best.rv<.8&&!small) return besideTown(scene,pid,B,k*.68,.68); best.k=small||1; return best; // 川にはさまれた狭い土地では、町を小さくする
}
/* ---- 城下町 ---- 町家を一軒ずつ、街道の左右に並べる。
   城の正面（絵の手前＝下）から出る街道を第一に、下に余地が無ければ城の上の街道沿いに、街道から外れた城は、これまでどおり城の隣に町の一枚絵を置く。
   絵は斜め上から見たものなので、縦は詰まって見える（SQ）。家どうしの間はこの見た目で測る */
const VS=1.5 /* 本体の MAP_VERTICAL_STRETCH と同じ値（検査が照合する）。地図は縦を伸ばして見せる。道との向き・間は、伸ばしたあとの見た目で決める */, SQ=.72/VS, FRONT=1.42, ROAD=.3, NEAR=3.2, RING=2.3 /* 取り囲む町で、家の途切れてよい角度（ラジアン） */, far2=(a,b)=>hyp(a[0]-b[0],(a[1]-b[1])/SQ);
/* 道の端から家のまん中まで。道の手前の家は、屋根が道に掛からないよう深めに下げる */
const setback=(nx,ny)=>ROAD+Math.abs(nx)*.78+(ny>0?ny*1.42:-ny*.62);
/* 家は正面か真横だけを向ける。斜め向きの絵は、平行四辺形に歪んで見える */
const face=(fx,fy)=>((Math.round(Math.atan2(fx,fy/.6805)/(Math.PI/2))%4)+4)%4*4;
/* 城下町の大きさは、城の規模（城レベル1〜10）で決まる（2027-01-01 深澤指示）。表には、あとで城を強くしたときに建つ家まで、建つ順に入れておく（ROOM 段先まで） */
const SIZE=[0,8,10,14,18,22,27,32,38,45,54], ROOM=4, lv=(st,pid)=>{ const p=st.provinces[pid]; return Math.max(1,Math.min(10,Math.round((p&&p.castleLevel)||1))); }, sheetK=l=>.62+.038*l;
const isBig=pid=>window.SengokuTowns.TOWNS.some(t=>t.pid===pid&&t.kind==='castle'&&t.id!=='kyo');
function chooseTown(scene,pid,B,others=[]){
  const N=window.SENGOKU_NETWORK, c=scene._castlePx(pid), me=B.find(b=>b[4]===pid), R=reach(scene,pid), big=isBig(pid), rank=lv(scene.state,pid), want=SIZE[rank], cap=SIZE[Math.min(10,rank+ROOM)], reachOut=big||rank>7?17:11; let pool=null;
  const lines=N.roads.filter(r=>r.k!==9&&r.p.some(p=>hyp(p[0]-c[0],p[1]-c[1])<reachOut+14)), rivers=N.rivers.filter(r=>r.p.some(p=>hyp(p[0]-c[0],p[1]-c[1])<reachOut+14)), blocks=B.filter(b=>b!==me&&hyp(b[0]-c[0],b[1]-c[1])<reachOut+16), homes=others.filter(h=>hyp(h[0]-c[0],h[1]-c[1])<reachOut+16);
  const out=(x,y)=>hyp((x-c[0])/R[0],(y-c[1])/R[1]);
  const free=(x,y,mt)=>{ if (out(x,y)<1.06) return false; for (const [u,w] of [[0,0],[-1.1,0],[1.1,0],[0,-.8],[0,.9]]){ const l=land(x+u,y+w); if (l[0]<.55||l[1]>mt) return false; } if (near(rivers,x,y-.25,1.15)<1.15||near(rivers,x,y,1)<1) return false; for (const b of blocks) if (gap(x,y,.6,.5,b)<.92) return false; return homes.every(h=>far2(h,[x,y])>1.5); };
  const clear=(x,y)=>{ for (const l of lines) for (let i=1;i<l.p.length;i++){ const a=l.p[i-1], b=l.p[i]; if (Math.abs(a[0]-x)>4||Math.abs(a[1]-y)>4) continue; const dx=b[0]-a[0], dy=(b[1]-a[1])*VS, Y=(y-a[1])*VS, u=Math.max(0,Math.min(1,((x-a[0])*dx+Y*dy)/(dx*dx+dy*dy||1))), nx=x-a[0]-dx*u, ny=Y-dy*u, d=hyp(nx,ny)||1; if (d<setback(nx/d,ny/d)-.12) return false; } return true; };
  const mk=(x,y,fx,fy,u,s,row)=>({x,y,f:face(fx,fy),u,s,row});
  /* 街道沿いの候補: 城の出口から外へたどり、左右・表と裏の二列。川に当たったら、そこで町は終わる。way は街道が城のどちらへ出るか（1＝下、-1＝上、0＝横） */
  const along=mt=>{ const C=[]; for (const l of lines){ const P=[]; for (let i=1;i<l.p.length;i++){ const a=l.p[i-1], b=l.p[i], n=Math.max(1,Math.ceil(hyp(b[0]-a[0],b[1]-a[1])/.2)); for (let k=0;k<n;k++) P.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]); }
      let q=-1, m=1e9; P.forEach((p,i)=>{ const d=out(p[0],p[1]); if (d<m){ m=d; q=i; } }); if (q<0||(m-1)*Math.min(...R)>(pid==='echigo'?7:NEAR)) continue; // 遠くを通る街道は、この城の町にしない
      for (const e of [-1,1]){ let run=0, way=null; for (let i=q;i>=0&&i<P.length;i+=e){ const p=P[i], o1=out(p[0],p[1]); if (o1>1) run+=.2; if (run>reachOut) break; if (o1>1.1&&near(rivers,p[0],p[1],.35)<.35) break; if (way===null&&(o1>1.35||run>2.4)){ const v=(p[1]-c[1])/R[1]; way=v>.55?1:v<-.55?-1:0; }
        const a=P[Math.max(0,i-5)], b=P[Math.min(P.length-1,i+5)], L=hyp(b[0]-a[0],(b[1]-a[1])*VS)||1, tx=(b[0]-a[0])/L, ty=(b[1]-a[1])*VS/L;
        for (const s of [-1,1]) for (const row of [0,1]){ const nx=-ty*s, ny=tx*s, o=setback(nx,ny)+row*(Math.abs(nx)*1.62+Math.abs(ny)*1.3), x=p[0]+nx*o, y=p[1]+ny*o/VS; if (out(x,y)>1.05&&clear(x,y)&&free(x,y,mt)){ const h=mk(x,y,-nx,-ny,run+row*3.2,s*e,row); h.b=l; h.e=e; C.push(h); } } } C.forEach(h=>{ if (h.b===l&&h.e===e) h.way=way||0; }); } } return C; };
  const apart=(G,h)=>G.every(g=>far2([g.x,g.y],[h.x,h.y])>=FRONT), fill=(C,n,G=[])=>{ C.sort((a,b)=>a.u-b.u); for (const h of C){ if (G.length>=n) break; if (apart(G,h)) G.push(h); } return G; };
  let best=null, mode=''; const enough=Math.min(want,10), two=G=>G.some(g=>{ const E=G.filter(h=>h.b===g.b&&h.e===g.e); return E.filter(h=>h.s>0).length>=3&&E.filter(h=>h.s<0).length>=3; }), row2=(f,need=enough)=>{ let P=null; for (const mt of [.8,1.1]){ const G=fill(along(mt).filter(f),want); if (G.length>=need&&(need<enough||two(G))&&(!P||G.length>P.length*1.2)) P=G; if (P&&P.length>=want*.85) break; } return P; }, take=(G,name)=>{ if (G){ best=G; mode=name; } return !!G; };
  /* 春日山城: 城の右上で北陸道と北国街道が交わる。町は交わる所から、両方の街道の左右へ延びる */
  if (keyOf(scene,pid)==='mapCastleKasugayama'){ let hub=null; for (const l of lines) for (const e of [l.p[0],l.p[l.p.length-1]]) if (hyp(e[0]-c[0],e[1]-c[1])<18&&lines.some(o=>o!==l&&near([o],e[0],e[1],1)<.6)) hub=e;
    if (hub){ const C=along(1.1); C.forEach(h=>h.u=far2(hub,[h.x,h.y])*SQ+h.row*1.5); const G=[]; for (const l of new Set(C.map(h=>h.b))) fill(C.filter(h=>h.b===l),G.length+Math.round(want/2),G); if (G.length>=enough) take(G,'cross'); } }
  /* まわりが平らに空いている城は（一方が海や山でも）、町が城を取り囲む（2026-12-29 深澤指示。館山城の町が上へ縦一列だった）。縦横まっすぐな通りの町割りで、城に近い所から埋める。円く並べると不自然で、家も歪んで見える（2026-12-29 深澤指摘） */
  const grid=[]; { const n=want, C=grid, over=(x,y)=>rivers.some(r=>r.p.some((b,k)=>{ if (!k) return false; const a=r.p[k-1], z=(p,q,w)=>(q[0]-p[0])*(w[1]-p[1])-(q[1]-p[1])*(w[0]-p[0]), h=[x,y]; return z(a,b,c)*z(a,b,h)<0&&z(c,h,a)*z(c,h,b)<0; }));
    for (let j=-9;j<=9;j++) for (let b=-5;b<=5;b++){ const v=hash(pid+j+'_'+b), m=(v%5-2)*.11; for (const s of [0,1]) for (let i=0;i<4;i++){ const w=hash(pid+j+'_'+b+s+i), x=c[0]+b*7.3+.95+i*1.62+(w%7-3)*.035+(j%2?.5:-.3), y=c[1]+j*2.8+s*1.72+m, o=out(x,y); if (w%11===0||o<1.1||o>3.2||!clear(x,y)||!free(x,y,.5)||over(x,y)) continue; const h=mk(x,y,0,s?-1:1,o+w%100*.0015,1,0); if (w%10<3) h.f=w%2?4:12; C.push(h); } }
    { const S={}; for (const h of C){ const k=Math.floor((Math.atan2((h.y-c[1])/R[1],(h.x-c[0])/R[0])/Math.PI+1)*(n<14?4.999:7.999)); if (!S[k]||h.u<S[k].u) S[k]=h; } for (const k in S) S[k].u-=9; } // 小さな町でも、まず四方へ一軒ずつ
    const G=best?[]:fill(C,n), at=G.map(h=>Math.atan2((h.y-c[1])/R[1],(h.x-c[0])/R[0])).sort((a,b)=>a-b), hole=Math.max(0,...at.map((a,i)=>(i?a-at[i-1]:a-at[at.length-1]+Math.PI*2))); if (G.length>=n*.7&&hole<=RING&&take(G,'ring')) pool=C; }
  /* 正面（下）の街道が先。下に余裕が無く、上のほうが広く取れる城（古河御所など）は上の街道へ */
  const lo=row2(h=>h.way>0), roomy=lo&&lo.length>=want*.8, up=roomy?null:row2(h=>h.way<0), useUp=up&&(!lo||up.length>lo.length*1.15);
  if (!(best||take(useUp?up:lo,useUp?'back':'front')||take(row2(()=>true),'both')||(big&&take(row2(()=>true,6),'both')))) /* 大きな町は、軒数が少し足りなくても街道沿いに並べる（一枚絵にしない） */ return big?bigTown(c):sheet(besideTown(scene,pid,B.concat(others.map(h=>[h[0],h[1],1.2,.9])),sheetK(rank)),1+hash(pid)%2,rank);
  /* 街道が短くて家が足りない城は、ほかの出口にも足す */
  if (best.length<want*.6) fill(along(1.1),Math.round(want*.6),best);
  /* 道沿いだけでは足りない大きな城は、城のまわりの平らな土地にも町割りを広げる */
  if (best.length<want&&mode!=='ring') fill(grid.filter(h=>h.u+(h.u<0?9:0)<2.6),want,best);
  /* 城が強くなったときに建つ家。いまの家並みの続きへ足す */
  if (best.length>=want*.6) fill(pool||along(1.1),cap,best);
  return pack(best.map((h,i)=>{ const r=hash(pid+':'+i)%100; return [h.x,h.y,h.f+16*(h.row?(r<34?0:r<58?1:r<88?2:3):(r<42?0:r<78?1:r<90?2:3))]; }),mode);
}
/* 一枚絵の町。joka1・joka2 と、名のある大きな城下（sengoku-towns.js が描く） */
const sheet=(t,n,l=10)=>{ const f=t.k||1, k=f*sheetK(l); return {x:t.x,y:t.y,f,k,n,rx:TR[0]*k,ry:TR[1]*k,mode:'near',h:[]}; }, bigTown=c=>({x:c[0]+2.85,y:c[1]-2.56,rx:12,ry:9,mode:'big',h:[]});
/* 家の並び [x, y, 向き+16×種類] と、町ぜんたいの広がり */
function pack(all,mode,n=999){ all=all.map(h=>[Math.round(h[0]*20)/20,Math.round(h[1]*20)/20,h[2]]); const H=all.slice(0,n).sort((a,b)=>a[1]-b[1]); const X=H.map(h=>h[0]), Y=H.map(h=>h[1]), x0=Math.min(...X), x1=Math.max(...X), y0=Math.min(...Y), y1=Math.max(...Y); return {x:(x0+x1)/2,y:(y0+y1)/2,rx:(x1-x0)/2+.8,ry:(y1-y0)/2+.8,mode,h:H,all}; }
/* 村: 平らな田畑に、たがいに間をあけて。道に近い所を好む */
const sparse=p=>p[0]>1455&&p[1]<72; // 下北半島は人の少ない土地。村はまばらに
function chooseVillages(scene,B){
  const N=window.SENGOKU_NETWORK, C=[], out=[];
  for (let y=20;y<930;y+=3) for (let x=30;x<1650;x+=3){ const l=land(x,y); if (l[0]<3.4||l[1]>.21) continue; let ok=true; for (const [u,w] of [[-5,0],[5,0],[0,-3.6],[0,3.6]]){ const q=land(x+u,y+w); if (q[0]<2||q[1]>.27){ ok=false; break; } } if (!ok||B.some(b=>gap(x,y,4.4,3.2,b)<1.06)) continue;
    const rv=lineGap(N.rivers,x,y,5.4); if (rv<5.4) continue; const rd=lineGap(N.roads,x,y,3.4); if (rd<3.4) continue; C.push([x,y,Math.abs(rd-5.5)*.28+(hash(x+':'+y)%100)/22]); }
  C.sort((a,b)=>a[2]-b[2]); for (const c of C) if (out.every(o=>hyp(o[0]-c[0],(o[1]-c[1])*1.2)>(sparse(c)&&sparse(o)?40:13))) out.push([c[0],c[1],1+hash(c[0]*7+c[1])%3]);
  // 混んでいる所から順に外して、置ける数の7割にする（2026-12-29 深澤指示「村が多いので3割減らして」）
  const n=Math.round(out.length*KEEP), D=(a,b)=>hyp(a[0]-b[0],(a[1]-b[1])*1.2); while (out.length>n){ let w=0, m=1e9; out.forEach((a,i)=>{ const d=out.filter(b=>b!==a).map(b=>D(a,b)).sort((p,q)=>p-q), v=d[0]+d[1]*.5+d[2]*.25; if (v<m){ m=v; w=i; } }); out.splice(w,1); }
  return out.sort((a,b)=>a[0]-b[0]);
}
/* 道の曲がり具合: [10画素あたりの向きの変化（度）, 端と端を結ぶ線からのふくらみの割合, 道のり] */
function bends(p){ const q=[p[0]]; let L=0, t=0, m=0; for (let i=1;i<p.length;i++) L+=hyp(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]); p.forEach(v=>{ const e=q[q.length-1]; if (hyp(v[0]-e[0],v[1]-e[1])>2) q.push(v); }); for (let i=2;i<q.length;i++){ const d=Math.atan2(q[i][1]-q[i-1][1],q[i][0]-q[i-1][0])-Math.atan2(q[i-1][1]-q[i-2][1],q[i-1][0]-q[i-2][0]); t+=Math.abs(Math.atan2(Math.sin(d),Math.cos(d))); }
  const a=p[0], b=p[p.length-1], D=hyp(b[0]-a[0],b[1]-a[1])||1; p.forEach(v=>{ m=Math.max(m,Math.abs((v[0]-a[0])*(b[1]-a[1])-(v[1]-a[1])*(b[0]-a[0]))/D); }); return [t*57.3/(L||1)*10,m/D,L]; }
/* 方眼の上で探した道は、縦横と斜め45度の直線になりやすい。曲がりの足りない道へ、両端を動かさずに横へのうねりを足す（2026-12-31 深澤指摘「一直線の道ではない」）。海と川へは寄せない */
function winding(K){
  const L=bends(K)[2]; if (L<5) return K; const P=[], n=Math.max(4,Math.round(L/1.5)), at=[0]; for (let i=1;i<K.length;i++) at.push(at[i-1]+hyp(K[i][0]-K[i-1][0],K[i][1]-K[i-1][1]));
  for (let j=0,i=1;j<=n;j++){ const d=L*j/n; while (i<K.length-1&&at[i]<d) i++; const u=(d-at[i-1])/((at[i]-at[i-1])||1); P.push([K[i-1][0]+(K[i][0]-K[i-1][0])*u,K[i-1][1]+(K[i][1]-K[i-1][1])*u,d]); }
  const h=hash(K[0].map(v=>v.toFixed(0))+'~'), g=Math.min(11,Math.max(6,L*.6)), rv=window.SENGOKU_NETWORK.rivers, ok=(q,o)=>{ const l=land(q[0],q[1])[0]; return l>=Math.min(1.2,land(o[0],o[1])[0])&&near(rv,q[0],q[1],0)>=Math.min(1.1,near(rv,o[0],o[1],0)); };
  let best=K; for (let A=0;A<=3.2;A+=.4){ const side=h%2?1:-1, Q=P.map((p,i)=>{ if (!i||i===n) return [p[0],p[1]]; const a=P[Math.max(0,i-2)], b=P[Math.min(n,i+2)], D=hyp(b[0]-a[0],b[1]-a[1])||1, env=Math.min(1,p[2]/(L*.22),(L-p[2])/(L*.22)), w=(Math.sin(p[2]/g*Math.PI)*side*.75+(sway(p[2]+h%500,h%97,g*.55)-.5)*1.3)*A*env; for (const k of [1,.5,0]){ const q=[p[0]-(b[1]-a[1])/D*w*k,p[1]+(b[0]-a[0])/D*w*k]; if (!k||ok(q,p)) return q; } }); best=Q; const v=bends(Q); if (v[0]>=24&&v[1]>=.06) break; }
  return best;
}
/* 砦から、いちばん楽に街道へ出られる道をたどる（海は通れず、山と川はきらう） */
function choosePath(s,sail){
  const N=window.SENGOKU_NETWORK, R=sail?130:70 /* 対馬から九州まで */, w=R*2+1, x0=Math.round(s[0])-R, y0=Math.round(s[1])-R, cost=new Float64Array(w*w).fill(1e9), from=new Int32Array(w*w).fill(-1), goal=new Uint8Array(w*w), wet=new Uint8Array(w*w), bend=new Float32Array(w*w).fill(-1), H=new Float32Array(w*w);
  const ease=(j,x,y)=>{ if (bend[j]<0){ H[j]=high(x,y); const n=sway(x,y,7)*.65+sway(x+50,y+90,15)*.35; bend[j]=.55+Math.max(0,Math.min(1,(n-.28)*2.3))*2.6; } return bend[j]; }; ease(R*w+R,Math.round(s[0]),Math.round(s[1]));
  const mark=(L,A)=>L.forEach(o=>{ if (o.k===9) return; for (let i=1;i<o.p.length;i++){ const a=o.p[i-1],b=o.p[i],n=Math.ceil(hyp(b[0]-a[0],b[1]-a[1])*2)||1; for (let j=0;j<=n;j++){ const x=Math.round(a[0]+(b[0]-a[0])*j/n)-x0,y=Math.round(a[1]+(b[1]-a[1])*j/n)-y0; if (x>=0&&y>=0&&x<w&&y<w) A[y*w+x]=1; } } }); mark(N.roads,goal); mark(N.rivers,wet);
  const Q=[[0,R*w+R]]; cost[R*w+R]=0; let end=-1;
  while (Q.length){ let m=0; for (let i=1;i<Q.length;i++) if (Q[i][0]<Q[m][0]) m=i; const [c,i]=Q[m]; Q[m]=Q[Q.length-1]; Q.pop(); if (c>cost[i]) continue; if (goal[i]){ end=i; break; } const x=i%w,y=i/w|0;
    for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) if (dx||dy){ const X=x+dx,Y=y+dy; if (X<0||Y<0||X>=w||Y>=w) continue; const l=land(X+x0,Y+y0), sea=l[0]<1.2; if (sea&&!sail) continue; const j=Y*w+X, k=ease(j,X+x0,Y+y0), e=c+hyp(dx,dy)*(sea?4:k+l[1]*.7+H[j]*3+(wet[j]?6:0))+(sea?0:Math.abs(H[j]-H[i])*22); if (e<cost[j]){ cost[j]=e; from[j]=i; Q.push([e,j]); } } }
  if (end<0) return null; let P=[]; for (let i=end;i>=0;i=from[i]) P.push([i%w+x0,(i/w|0)+y0]); P.reverse(); P[0]=[s[0],s[1]];
  // 街道の線の上の、いちばん近い点へぴたりと着ける
  const e=P[P.length-1]; let t=null; N.roads.forEach(o=>{ if (o.k!==9) for (let i=1;i<o.p.length;i++){ const a=o.p[i-1],b=o.p[i],dx=b[0]-a[0],dy=b[1]-a[1],u=Math.max(0,Math.min(1,((e[0]-a[0])*dx+(e[1]-a[1])*dy)/(dx*dx+dy*dy||1))),q=[a[0]+dx*u,a[1]+dy*u],d=hyp(q[0]-e[0],q[1]-e[1]); if (!t||d<t.d) t={d,q}; } }); P[P.length-1]=t.q;
  const K=[P[0]]; for (let i=4;i<P.length-2;i+=4) K.push(P[i]); K.push(P[P.length-1]); let O=winding(K); for (let n=0;n<2;n++){ const Z=[O[0]]; for (let i=0;i<O.length-1;i++){ const a=O[i],b=O[i+1]; Z.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]); } Z.push(O[O.length-1]); O=Z; } return O.map(p=>p.map(v=>Math.round(v*10)/10));
}
/* 城・館から街道への道。街道が絵の中を通っていれば要らない。島の城は、渡し（k:9）で海を越える。先に決めた道にも合流できる */
function meets(c,R){ return window.SENGOKU_NETWORK.roads.some(o=>o.k!==9&&o.p.some((b,i)=>{ if (!i) return false; const a=o.p[i-1], ax=(a[0]-c[0])/R[0], ay=(a[1]-c[1])/R[1], dx=(b[0]-a[0])/R[0], dy=(b[1]-a[1])/R[1], u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1))); return hyp(ax+dx*u,ay+dy*u)<.7; })); }
function chooseSpur(scene,pid){
  const c=scene._castlePx(pid); if (meets(c,reach(scene,pid))) return []; let p=choosePath(c); if (p) return [{k:2,p}]; p=choosePath(c,1); if (!p) return [];
  // 陸と海の境で線を分ける。境の点は、陸の側の点を両方が持つ
  const sea=(q,i)=>i>0&&i<p.length-1&&land(q[0],q[1])[0]<.9, o=[{k:2,p:[p[0]]}]; for (let i=1;i<p.length;i++){ const L=o[o.length-1], k=sea(p[i],i)?9:2; if (k===L.k) L.p.push(p[i]); else if (k===9) o.push({k,p:[L.p[L.p.length-1],p[i]]}); else { L.p.push(p[i]); o.push({k,p:[p[i]]}); } }
  o.forEach(v=>{ const b=bends(v.p); if (v.k===2&&b[2]>8&&(b[0]<16||b[1]<.05)) v.p=winding(v.p).map(q=>q.map(u=>Math.round(u*10)/10)); }); // 渡しで切り分けた陸の道だけを見ると、まっすぐなことがある
  return o.filter(v=>v.p.length>1);
}
/* 表の道は、起動時に街道の仲間に入れる（描く・町が並ぶ・軍勢が通る）。築いた城や動かした城の道は、その場で決めて描く */
const near2=(t,c)=>t&&hyp(t.at[0]-c[0],t.at[1]-c[1])<1.5, join=()=>{ const N=window.SENGOKU_NETWORK; if (!N) return; N.roads=N.roads.filter(r=>!r.spur); for (const id in D.spurs) D.spurs[id].w.forEach(v=>N.roads.push({ja:'',en:'',k:v.k,p:v.p,spur:id})); }; D.spurs=D.spurs||{}; join();
function spurs(scene){
  const off=new Set(), more=[], key=[]; if (!field()||!window.SENGOKU_NETWORK) return {off,more,key:''};
  for (const pid in D.spurs) if (!scene.state.provinces[pid]||!DATA.provById[pid]) { off.add(pid); key.push('-'+pid); }
  for (const pid in scene.state.provinces){ if (!DATA.provById[pid]) continue; const c=scene._castlePx(pid); if (near2(D.spurs[pid],c)) continue; off.add(pid); const k='spur:'+pid+':'+c.map(v=>v.toFixed(1)); if (!(k in live)) live[k]=chooseSpur(scene,pid); key.push(k); live[k].forEach(v=>more.push({ja:'',en:'',k:v.k,p:v.p,spur:pid})); }
  return {off,more,key:key.join()};
}
const forts=()=>RESOURCE_MARKERS.filter(m=>m.kind==='kunijin'&&!isMarkerDeleted(m.id));
/* 碁盤の目の京と、寺内町の石山には一枚絵がある */
const hasTown=pid=>window.SengokuTowns.TOWNS.some(t=>t.pid===pid&&/^(kyo|ishiyama)$/.test(t.id));
function plan(scene){
  const B=blockers(scene,scene.state), joka={}, paths={}; if (!field()) return null;
  { const N=window.SENGOKU_NETWORK, gapOf=c=>lineGap(N.roads.filter(r=>r.k!==9),c[0],c[1],0); D.spurs={}; join(); // 街道に近い城から決め、遠い城は先にできた道へ合流する
    DATA.provinces.map(p=>{ const c=scene._castlePx(p.id); return [p.id,c,gapOf(c)]; }).sort((a,b)=>a[2]-b[2]).forEach(([id,c])=>{ D.spurs[id]={at:c.map(v=>Math.round(v*10)/10),w:chooseSpur(scene,id)}; join(); }); }
  forts().forEach(m=>{ const s=px(scene,resourceMarkerPoint(m)); paths[m.id]={at:s.map(v=>Math.round(v*10)/10),p:choosePath(s)}; });
  const homes=[]; DATA.provinces.slice().sort((a,b)=>isBig(b.id)-isBig(a.id)).forEach(p=>{ if (hasTown(p.id)) return; const t=chooseTown(scene,p.id,B,homes); joka[p.id]=flat(t,scene._castlePx(p.id)); homes.push(...(t.all||t.h)); if (!t.h.length) B.push([t.x,t.y,t.mode==='big'?12:5.8,t.mode==='big'?9:4]); }); homes.forEach(h=>B.push([h[0],h[1],1.2,.9]));
  const N=window.SENGOKU_NETWORK, roads=N.roads; N.roads=roads.concat(Object.values(paths).filter(v=>v.p).map(v=>({k:2,p:v.p}))); let mura; try{ mura=chooseVillages(scene,B); }finally{ N.roads=roads; } return {joka,mura,paths,spurs:D.spurs};
}
/* 表の書き方: [城の x, y, 並べ方, 家ごとに 城からの dx×20, dy×20, 向き+16×種類 …] */
const flat=(t,c)=>[Math.round(c[0]*10)/10,Math.round(c[1]*10)/10,t.mode,...t.mode==='near'?[t.x,t.y,t.n,t.f]:(t.all||t.h).flatMap(h=>[Math.round((h[0]-c[0])*20),Math.round((h[1]-c[1])*20),h[2]])];
const open=(v,c,l=10)=>{ if (v[2]==='near') return sheet({x:v[3],y:v[4],k:v[6]},v[5],l); if (v[2]==='big') return bigTown(c); const H=[]; for (let i=3;i+2<v.length;i+=3) H.push([c[0]+v[i]/20,c[1]+v[i+1]/20,v[i+2]]); return pack(H,v[2],SIZE[l]); };
/* 城下町。城が表のときと違う所にあれば（築いた城など）、その場で選び直す */
function townOf(scene,pid){
  if (hasTown(pid)||castleTypeForProvince(pid,scene.state.provinces[pid])==='toride') return null; /* 砦に城下町は無い */ const c=scene._castlePx(pid), t=D.joka[pid], l=lv(scene.state,pid), k=pid+':'+l+':'+c.map(v=>v.toFixed(1)); if (live[k]) return live[k]; if (t&&hyp(t[0]-c[0],t[1]-c[1])<1.5) return live[k]=open(t,c,l);
  if (!field()||!window.SENGOKU_NETWORK) return {x:c[0],y:c[1]+7,rx:3,ry:2,mode:'none',h:[]}; const homes=[], B=blockers(scene,scene.state); for (const q in D.joka) if (q!==pid&&scene.state.provinces[q]&&hyp(D.joka[q][0]-c[0],D.joka[q][1]-c[1])<60) { const t=open(D.joka[q],D.joka[q]); homes.push(...t.h); if (!t.h.length) B.push([t.x,t.y,t.mode==='big'?12:5.8,t.mode==='big'?9:4]); } const o=chooseTown(scene,pid,B,homes); return live[k]=o.all?pack(o.all,o.mode,SIZE[l]):o;
}
function pathOf(scene,m){
  const s=px(scene,resourceMarkerPoint(m)), t=D.paths[m.id]; if (t&&t.p&&hyp(t.at[0]-s[0],t.at[1]-s[1])<1.5) return t.p; const k=m.id+':'+s.map(v=>v.toFixed(1)); if (k in live) return live[k]; return live[k]=field()&&window.SENGOKU_NETWORK?choosePath(s):null;
}

/* ---- 地図 ---- */
const shown=z=>z>=zoomFromPct(FROM)-1e-6, seen=(s,w)=>{ const C=MAP.clip; return s.x>C.x-w&&s.x<C.x+C.w+w&&s.y>C.y-w&&s.y<C.y+C.h+w; };
function drawPaths(ctx,scene){
  const z=scene.cam.zoom; if (!shown(z)||!window.SENGOKU_NETWORK) return 0; const q=scene._mapPx(), path=new Path2D(); let n=0;
  for (const m of forts()){ const P=pathOf(scene,m); if (!P||P.length<2) continue; const S=P.map(p=>{ const s=scene._worldToScreen(q.x+p[0]*q.k,q.y+p[1]*q.k); return [s.x,s.y]; }); if (!S.some(s=>seen({x:s[0],y:s[1]},200))) continue; n++; path.moveTo(S[0][0],S[0][1]); for (let i=1;i<S.length;i++) path.lineTo(S[i][0],S[i][1]); }
  if (!n) return 0; const w=Math.max(1,Math.min(5.5,z*.33)); ctx.save(); ctx.beginPath(); ctx.rect(MAP.clip.x,MAP.clip.y,MAP.clip.w,MAP.clip.h); ctx.clip(); ctx.lineCap='round'; ctx.lineJoin='round'; ctx.strokeStyle='rgba(44,30,16,0.55)'; ctx.lineWidth=w+Math.max(1.2,w*.4); ctx.stroke(path); ctx.strokeStyle='rgba(202,174,124,0.86)'; ctx.lineWidth=w; ctx.stroke(path); ctx.restore(); return n;
}
function put(ctx,scene,id,x,y,size){ const q=scene._mapPx(), s=scene._worldToScreen(q.x+x*q.k,q.y+y*q.k), w=size*q.k*scene.cam.zoom; if (!seen(s,w)) return 0; const m=ctx.getTransform(); SengokuSnow.at(scene,x,y); const c=SengokuSnow.img(photo(id,w*hyp(m.a,m.b))); if (c) ctx.drawImage(c,s.x-w/2,s.y-w*.34375,w,w*.6875); SengokuSnow.off(); return 1; }
/* 町家を並べる。先に庭先の土と影、あとから家（隣の土が家の壁に掛からないように） */
function drawTown(ctx,scene,t,made){
  if (t.mode==='near') return made.some(b=>gap(t.x,t.y,5,3.4,b)<.8)?0:put(ctx,scene,'joka'+t.n,t.x,t.y,JOKA*t.k);
  const q=scene._mapPx(), k=q.k*scene.cam.zoom, s=scene._worldToScreen(q.x+t.x*q.k,q.y+t.y*q.k); if (!t.h.length||!seen(s,(Math.max(t.rx,t.ry*VS)+2)*k)) return 0; const w=CELL*k, m=ctx.getTransform(); SengokuSnow.at(scene,t.x,t.y); const c=SengokuSnow.img(photo('machi',w*16*hyp(m.a,m.b))); SengokuSnow.off(); if (!c) return 0;
  const g=c.width/16; let n=0; for (const row of [0,4]){ if (row&&w<13) break; for (const h of t.h){ if (made.length&&made.some(b=>gap(h[0],h[1],.6,.5,b)<1)) continue; n++; ctx.drawImage(c,(h[2]&15)*g,((h[2]>>4)+row)*g,g,g,s.x+(h[0]-t.x)*k-w/2,s.y+(h[1]-t.y)*k*VS-w*.625,w,w); } } return n?1:0;
}
function drawMap(ctx,scene){
  if (!shown(scene.cam.zoom)) return 0; let n=0; ctx.save(); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high'; const st=scene.state, sub=scene.cam.zoom>=MAP_SUBCASTLE_ZOOM_THRESHOLD;
  // 遊んでいるうちに建った城や町に掛かる村・城下は引っこめる
  const made=window.SengokuTowns.TOWNS.filter(t=>/^made_/.test(t.id)).map(t=>[t.x,t.y,7,5]); for (const pid in st.provinces) if (DATA.provById[pid]&&castleTypeForProvince(pid,st.provinces[pid])==='toride') made.push([...scene._castlePx(pid),5.2,3.6]); const M=made.slice(); for (const pid in st.provinces) if (DATA.provById[pid]&&!D.joka[pid]&&!hasTown(pid)){ const c=scene._castlePx(pid), t=townOf(scene,pid); M.push([c[0],c[1],8,6]); if (t){ t.h.forEach(h=>M.push([h[0],h[1],1.2,.9])); if (t.mode==='near') M.push([t.x,t.y,5.8,4]); } }
  for (const v of D.mura) if (!M.some(b=>gap(v[0],v[1],4,2.8,b)<1)) n+=put(ctx,scene,'mura'+v[2],v[0],v[1],MURA);
  if (window.SengokuTowns.near(scene.cam.zoom)) for (const pid in st.provinces){ if (!DATA.provById[pid]||(!sub&&getCastleClass(pid)==='shijo')||SengokuBuild.razing(st,pid)) continue; const t=townOf(scene,pid); if (t) n+=drawTown(ctx,scene,t,made); }
  ctx.restore(); return n;
}
window.SengokuHamlets={LAY,castleKey,near,reach,setback,isBig,touch,river,crest,photo,plan,townOf,pathOf,spurs,meets,relief,bends,forts,hasTown,SIZE,land,field,blockers,gap,drawPaths,drawMap,drawTown,CELL,MURA,FROM,VS,data:D};
})();
