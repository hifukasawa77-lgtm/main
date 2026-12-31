/* 戦国風雲記の普請。築城（武将を好きな場所へ遣わして城を建てる）・支城の破棄・街づくり。
   記録は state.build だけに持つ: {n, works:[進行中], castles:[建てた城], razed:[壊した城], towns:[つくった町]}。
   城の一覧 DATA はどの記録でも共通なので、記録を開くたびに sync() で「元へ戻す → この記録のぶんを当てる」。題の画面では clear() で元へ戻す。
   城の絵は建てた場所の地形で替わる（平地=平城、丘=平山城、山=山城、海辺=海城）。工事中の絵は scripts/bake-sengoku-build.py が焼く。 */
(function(){
'use strict';
const TAU=Math.PI*2, clamp=(v,a,b)=>v<a?a:v>b?b:v, ease=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); }, rnd=n=>{ const s=Math.sin(n*127.1+311.7)*43758.5453; return s-Math.floor(s); };
const calm=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
/* 規模。gold=費用（貫） m=工期（月） lv=城の等級 men=入る兵 kok=石高 */
const SCALE=[
  {id:'toride',jp:'砦',en:'Fort',suf:'砦',gold:500,m:4,lv:1,men:300,kok:60,tip:'小さく早い。陸ならどこにでも'},
  {id:'shiro',jp:'城',en:'Castle',suf:'城',gold:1300,m:8,lv:2,men:600,kok:100,tip:'領地を治める要の支城'},
  {id:'ojiro',jp:'大城',en:'Great Castle',suf:'城',gold:2800,m:14,lv:3,men:1000,kok:150,tip:'石垣高く、大軍を養える'}
];
const TOWN={
  market:{jp:'市町',en:'Market town',suf:'新町',tip:'楽市を開き、店を集める',gain:'金が多く入る'},
  monzen:{jp:'門前町',en:'Temple town',suf:'門前',tip:'寺を招き、参る人をもてなす',gain:'金と民忠'},
  port:{jp:'湊町',en:'Port town',suf:'湊',tip:'船着きを開き、荷を集める',gain:'金と兵糧（海沿いだけ）'}
};
const groundJp=(o,t)=>isFort(o)?GROUND[t].split(' →')[0]+' → 砦':GROUND[t]; // 選んだ土地と、そこに建つ城の姿
const TOWN_COST=[0,400,600,900], TOWN_M=[0,5,4,6], RAZE_M=[0,2,3,4,5,6], MAX_WORKS=3, MAX_CASTLES=10, MAX_FORTS=12, REACH=60, FAR=70;
const GROUND={hirajiro:'平地 → 平城',hirayamajiro:'丘 → 平山城',yamajiro:'山 → 山城',umajiro:'海辺 → 海城',toride:'野 → 砦'}, STAGE=[[.12,'縄張り'],[.42,'石垣積み'],[.74,'櫓と塀'],[1.01,'天守']], FSTAGE=[[.12,'縄張り'],[.42,'堀と土盛り'],[.74,'木の柵'],[1.01,'櫓と小屋']], FRSTAGE=[[.34,'櫓と小屋の取り壊し'],[.7,'柵の抜き取り'],[1.01,'堀の埋め戻し']], RSTAGE=[[.34,'天守の取り壊し'],[.7,'櫓と塀の取り壊し'],[1.01,'石垣崩し']], TSTAGE=[[.15,'地ならし'],[.5,'棟上げ'],[1.01,'店開き']];
const me=st=>st.playerDaimyo, D=st=>st.daimyo[me(st)], nm=pid=>DATA.provById[pid]?castleNameForProvince(DATA.provById[pid]):'城', gname=g=>DATA.genById[g]?DATA.genById[g].nameJP:'', rec=st=>{ const b=st.build&&typeof st.build==='object'&&!Array.isArray(st.build)?st.build:(st.build={}); if (!Number.isFinite(b.n)) b.n=0; for (const k of ['works','castles','razed','towns']) if (!Array.isArray(b[k])) b[k]=[]; return b; };

/* ================= 記録と城の一覧をつなぐ ================= */
let undo=[], current=null;
function clear(){ while (undo.length) undo.pop()(); current=null; if (window.SengokuTerritory) SengokuTerritory.reset(); }
const px=pid=>{ const w=MAP.world, im=ASSETS.img.map, k=w.w/1672, ih=im?(im.naturalHeight||im.height)*w.w/(im.naturalWidth||im.width):w.h, y0=w.y+(w.h-ih)/2, p=provinceScreenPoint(DATA.provById[pid]); return [(p[0]-5-w.x)/k,(p[1]+9-y0)/k]; };
/* 地図絵の画素 → 城の置き場所の記録（mx,my）。記録と画面の対応は本体の mapImagePointToWorld に合わせて逆算する */
function record(x,y){ const w=MAP.world, im=ASSETS.img.map, k=w.w/1672, ih=im?(im.naturalHeight||im.height)*w.w/(im.naturalWidth||im.width):w.h, X=w.x+x*k+5, Y=w.y+(w.h-ih)/2+y*k-9, a=mapImagePointToWorld(.3,.3), b=mapImagePointToWorld(.7,.7); return {mx:.3+(X-a.x)*.4/(b.x-a.x),my:.3+(Y-a.y)*.4/(b.y-a.y)}; }
const link=(a,b)=>{ const p=DATA.provById[a]; if (p&&a!==b&&!(p.neighbors=p.neighbors||[]).includes(b)){ p.neighbors.push(b); undo.push(()=>{ p.neighbors=p.neighbors.filter(v=>v!==b); }); } }, join=(a,b)=>{ link(a,b); link(b,a); };
function addCastle(c){
  if (DATA.provById[c.id]) return; const p={id:c.id,nameJP:c.land,nameEN:'New Castle',region:'追加',x:500,y:325,terrain:c.type==='hirajiro'||c.type==='umajiro'?'plain':'mountain',kokudaka:c.kok,neighbors:[]};
  DATA.provinces.push(p); DATA.provById[c.id]=p; CASTLE_NAMES[c.id]=c.name; CASTLE_CLASS_MAP[c.id]='shijo'; CASTLE_MAP_POINTS[c.id]=record(c.x,c.y);
  undo.push(()=>{ DATA.provinces=DATA.provinces.filter(q=>q.id!==c.id); delete DATA.provById[c.id]; delete CASTLE_NAMES[c.id]; delete CASTLE_CLASS_MAP[c.id]; delete CASTLE_MAP_POINTS[c.id]; }); c.nb.filter(n=>DATA.provById[n]).forEach(n=>join(c.id,n));
}
function dropCastle(id){
  const p=DATA.provById[id]; if (!p) return; const at=DATA.provinces.indexOf(p), nb=(p.neighbors||[]).filter(n=>DATA.provById[n]), pos=new Map(nb.concat(id).map(n=>[n,px(n)])), dist=(a,b)=>{ const u=pos.get(a), v=pos.get(b); return Math.hypot(u[0]-v[0],u[1]-v[1]); };
  // 抜けた城の隣どうしを、近い順に一本の木でつなぐ（行軍の道が切れない）
  const tree=nb.slice(0,1), rest=nb.slice(1), add=[]; while (rest.length){ let b=[1e9]; for (const a of tree) for (const q of rest){ const d=dist(a,q); if (d<b[0]) b=[d,a,q]; } add.push(b); tree.push(b[2]); rest.splice(rest.indexOf(b[2]),1); }
  DATA.provinces=DATA.provinces.filter(q=>q!==p); delete DATA.provById[id]; undo.push(()=>{ DATA.provById[id]=p; DATA.provinces=DATA.provinces.slice(); DATA.provinces.splice(Math.min(at,DATA.provinces.length),0,p); });
  DATA.provinces.forEach(q=>{ const i=(q.neighbors||[]).indexOf(id); if (i>=0){ q.neighbors=q.neighbors.filter(v=>v!==id); undo.push(()=>{ if (!q.neighbors.includes(id)) q.neighbors.splice(Math.min(i,q.neighbors.length),0,id); }); } }); add.forEach(b=>join(b[1],b[2]));
  // 壊した城が治めていた町は、いちばん近い城へ預ける
  SengokuTowns.TOWNS.forEach(t=>{ if (t.pid!==id) return; let b=null,m=1e9; DATA.provinces.forEach(q=>{ const c=px(q.id), d=Math.hypot(c[0]-t.x,c[1]-t.y); if (d<m){ m=d; b=q.id; } }); t.pid=b; undo.push(()=>{ t.pid=id; }); });
}
function sync(st){
  clear(); if (!st||!st.provinces) return; const b=rec(st); current=st; const good=v=>v&&typeof v==='object'&&typeof v.id==='string';
  b.castles=b.castles.filter(c=>good(c)&&/^built_\d+$/.test(c.id)&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&Array.isArray(c.nb)&&st.provinces[c.id]); b.castles.forEach(c=>{ if (c.kok===SCALE[0].kok) c.fort=1; if (c.fort) st.provinces[c.id].castleType='toride'; /* 前に平城などの姿で記録した砦も、柵の砦にする */ c.name=clean(c.name)||'新城'; c.land=clean(c.land); addCastle(c); });
  b.towns=b.towns.filter(t=>good(t)&&TOWN[t.kind]&&Number.isFinite(t.x)&&Number.isFinite(t.y)); b.towns.forEach(t=>{ t.jp=clean(t.jp)||'新町'; if ('dir' in t&&!okDir(t.dir)) delete t.dir; SengokuTowns.TOWNS.push(t); SengokuTowns.byId[t.id]=t; undo.push(()=>{ const i=SengokuTowns.TOWNS.indexOf(t); if (i>=0) SengokuTowns.TOWNS.splice(i,1); delete SengokuTowns.byId[t.id]; }); });
  b.razed.forEach(id=>{ dropCastle(id); delete st.provinces[id]; }); b.towns.forEach(t=>{ if (!DATA.provById[t.pid]) t.pid=nearest(st,t.x,t.y)[0]; }); b.works=b.works.filter(w=>good(w)&&Number.isFinite(w.total)&&w.total>0&&Number.isFinite(w.done));
}
function refresh(scene){ if (!scene) return; scene.cells=computeProvinceCells(); scene._castleLayout=null; scene._provGroupCache=null; if (scene.selected&&!scene.state.provinces[scene.selected]){ scene.selected=null; scene.mode='select'; } }

/* ================= 場所しらべ ================= */
let field=null;
function ground(){ if (field) return field; const f=ASSETS.img.mapLayerField; if (!f||!(f.naturalWidth||f.width)) return null; const c=document.createElement('canvas'); c.width=1672; c.height=941; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(f,0,0,1672,941); try{ return field=x.getImageData(0,0,1672,941).data; }catch(_){ return null; } }
const at=(x,y,ch)=>{ const g=ground(); if (!g) return ch?0:200; return g[(clamp(Math.round(y),0,940)*1672+clamp(Math.round(x),0,1671))*4+ch]; }, land=(x,y)=>at(x,y,0)>=129, coast=(x,y)=>(at(x,y,0)-129)/8;
function steep(x,y,r=5){ let s=0,n=0; for (let a=-r;a<=r;a+=2) for (let b=-r;b<=r;b+=2) if (land(x+a,y+b)){ s+=at(x+a,y+b,1); n++; } return n?s/n:0; }
function groundType(x,y){ const s=steep(x,y); return s>135?'yamajiro':s>45?'hirayamajiro':coast(x,y)<6?'umajiro':'hirajiro'; }
/* つくる湊の向き。海のある側を 0=南 から反時計回りに45度ずつ数える。絵は towns/port-<0〜7>.webp（bake-sengoku-scenes.mjs port-0…） */
const DIRS=[['南','south'],['南東','southeast'],['東','east'],['北東','northeast'],['北','north'],['北西','northwest'],['西','west'],['南西','southwest']], PORT_W=7 /* 地図での幅。もとからある湊の印に合わせる */, okDir=d=>Number.isInteger(d)&&d>=0&&d<8, turned=(d,k)=>(d+k+8)%8;
function seaDir(x,y){ if (!ground()) return 0; let a=0,b=0; for (let v=-8;v<=8;v++) for (let u=-8;u<=8;u++){ const r=Math.hypot(u,v); if (r>8||!r||land(x+u,y+v)) continue; a+=u/r; b+=v/r; } return a||b?(Math.round(Math.atan2(a,b/MAP_VERTICAL_STRETCH)/(Math.PI/4))+8)%8:0; }
/* 湊は波打ち際へ寄せる。指した所から8画素のうちで、いちばん近い岸。ship（船の着く所）があれば、そちら側の岸を選ぶ（隣の湖へ寄らないように） */
function shore(o,x,y,ship){ if (o.town!=='port'||!ground()) return [x,y]; let b=null,m=1e9; for (let v=-8;v<=8;v++) for (let u=-8;u<=8;u++){ const d=Math.hypot(u,v), X=x+u, Y=y+v; const e=d+(ship?.6*Math.hypot(X-ship[0],Y-ship[1]):0); if (d>8||e>=m||!land(X,Y)) continue; const c=coast(X,Y); if (c>=0&&c<=.9){ m=e; b=[X,Y]; } } return b||[x,y]; }
const portDir=t=>okDir(t.dir)?t.dir:seaDir(t.x,t.y) /* 向きの無い古い記録は、海のある側へ向ける */, townKey=(kind,d)=>kind==='port'?'port-'+(okDir(d)?d:7):kind, townW=kind=>kind==='port'?PORT_W:15;
/* つくった湊町へも船が寄るよう、いちばん近い船路から町の前の海まで枝の船路を引く（海の上だけを通る） */
const lanesOf={};
function lane(t){
  const key=[t.id,t.x,t.y].join(); if (key in lanesOf) return lanesOf[key]; const N=window.SENGOKU_NETWORK; if (!ground()||!N||!N.sea) return null;
  const GW=1672, GH=941, sea=i=>field[i*4]<126, goal=new Uint8Array(GW*GH); for (const l of N.sea) l.p.forEach((p,i)=>{ const q=l.p[i+1]||p; for (let k=0;k<=8;k++) goal[Math.round(p[1]+(q[1]-p[1])*k/8)*GW+Math.round(p[0]+(q[0]-p[0])*k/8)]=1; });
  let s=-1, bd=1e9; for (let y=-9;y<=9;y++) for (let x=-9;x<=9;x++){ const X=Math.round(t.x)+x, Y=Math.round(t.y)+y, d=Math.hypot(x,y); if (X<1||Y<1||X>=GW-1||Y>=GH-1||d>=bd) continue; const i=Y*GW+X; if (field[i*4]<118){ bd=d; s=i; } } if (s<0) return lanesOf[key]=null;
  const D=new Float32Array(GW*GH).fill(1e9), P=new Int32Array(GW*GH).fill(-1), B=[[s]]; D[s]=0; let end=-1;
  for (let q=0;q<B.length&&end<0;q++) for (const i of B[q]||[]){ if (Math.floor(D[i])!==q) continue; if (goal[i]){ end=i; break; } const x=i%GW, y=i/GW|0; for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++){ const X=x+dx, Y=y+dy; if ((!dx&&!dy)||X<1||Y<1||X>=GW-1||Y>=GH-1) continue; const j=Y*GW+X; if (!sea(j)||(dx&&dy&&(!sea(y*GW+X)||!sea(Y*GW+x)))) continue; const c=D[i]+Math.hypot(dx,dy)*(field[j*4]>104?3:1.2); if (c<D[j]){ D[j]=c; P[j]=i; const k=Math.floor(c); (B[k]=B[k]||[]).push(j); } } }
  if (end<0) return lanesOf[key]=null; const all=[]; for (let j=end;j>=0;j=P[j]) all.push([j%GW,j/GW|0]); let p=all.filter((_,i)=>i%2===0||i===all.length-1); if (p.length<2) p=[p[0],[p[0][0]+.5,p[0][1]]];
  for (let k=0;k<6;k++) p=p.map((a,i)=>{ if (!i||i===p.length-1) return a; const m=[(p[i-1][0]+a[0]*2+p[i+1][0])/4,(p[i-1][1]+a[1]*2+p[i+1][1])/4]; return at(m[0],m[1],0)<120?m:a; });
  return lanesOf[key]={ja:'',en:'',town:t.id,p,ports:[[t.jp,p.length-1,1]]};
}
const portTowns=st=>st&&st.build&&Array.isArray(st.build.towns)?st.build.towns.filter(t=>t.kind==='port'):[], lanes=st=>portTowns(st).map(lane).filter(Boolean), lanesKey=st=>portTowns(st).map(t=>t.id+','+t.x+','+t.y).join(';')+(field?1:0);
function nearest(st,x,y,own){ let b=[null,1e9]; DATA.provinces.forEach(p=>{ if (!st.provinces[p.id]||(own&&st.provinces[p.id].owner!==me(st))) return; const c=px(p.id), d=Math.hypot(c[0]-x,c[1]-y); if (d<b[1]) b=[p.id,d]; }); return b; }
/* 手を結んでいない家か（MapScene._isFoe と同じ見方） */
const foe=(st,o)=>{ const m=me(st); if (!o||o===m) return false; const d=getDip(st,m,o); return !(d.ally||d.married||(d.vassalUntil||0)>st.turn||d.truceUntil>=st.turn||(st.daimyo[o]&&st.daimyo[o].vassalOf===m)||(st.daimyo[m]&&st.daimyo[m].vassalOf===o)); };
/* 砦は好きな位置に築ける。止めるのは、海の上と、絵が重なるほど城・町・普請場に近い所だけ（遠さや、どの家の領内かは問わない） */
const isFort=o=>o.kind==='castle'&&o.scale===0;
/* 置けない訳（置けるなら null）。o: {kind:'castle'|'town', town, from, scale} */
function why(st,o,x,y){
  if (!(x>8&&x<1664&&y>8&&y<933)||!land(x,y)||coast(x,y)<(o.town==='port'?0:1.2)) return '海の上には築けない'; const b=rec(st), near=nearest(st,x,y), own=st.provinces[near[0]].owner, fort=isFort(o);
  if (near[1]<(fort?7:13)) return nm(near[0])+'に近すぎる'; if (SengokuTowns.TOWNS.some(t=>t.kind!=='castle'&&Math.hypot(t.x-x,t.y-y)<(fort?7:11))) return '町に近すぎる'; if (b.works.some(w=>w.kind!=='raze'&&Math.hypot(w.x-x,w.y-y)<(fort?8:14))) return '普請場に近すぎる'; if (fort) return null;
  if (o.kind==='town'){ if (own!==me(st)) return '自領の中だけにつくれる'; const c=px(o.from); if (Math.hypot(c[0]-x,c[1]-y)>REACH) return nm(o.from)+'から遠すぎる'; if (steep(x,y)>60) return '平地にしかつくれない'; if (o.town==='port'&&coast(x,y)>5) return '湊町は海沿いにつくる'; return null; }
  if (own&&own!==me(st)&&!foe(st,own)) return '手を結ぶ家の領内には築けない'; if (own!==me(st)&&nearest(st,x,y,true)[1]>FAR) return '自領から遠すぎる'; return null;
}
const lead=(st,pid)=>(st.provinces[pid]&&st.provinces[pid].generals||[]).filter(g=>st.generals[g]&&st.generals[g].alive&&DATA.genById[g]&&!isPlayerLord(st,g));
const builders=st=>ownedProvinces(st,me(st)).flatMap(p=>lead(st,p)).sort((a,b)=>DATA.genById[b].stats.sei-DATA.genById[a].stats.sei);
/* 見積もり。政治の高い武将ほど早い。山は石を上げるぶん高く、敵地は妨げが入る */
function plan(st,o,x,y){
  const type=groundType(x,y), near=nearest(st,x,y), own=st.provinces[near[0]].owner; if (o.kind==='town') return {type,gold:TOWN_COST[1],months:TOWN_M[1],travel:0,near:near[0]};
  const S=SCALE[o.scale], hill=type==='yamajiro'?1.2:type==='hirayamajiro'?1.1:1, sei=DATA.genById[o.gid].stats.sei, c=px(st.generals[o.gid].location), d=Math.hypot(c[0]-x,c[1]-y); return {type,gold:Math.round(S.gold*hill/10)*10,months:Math.max(3,Math.round(S.m*(1.25-sei/200))),travel:Math.min(3,Math.floor(d/90)),near:near[0],risk:own!==me(st)};
}
const clean=s=>String(s||'').replace(/[<>&"'`\\\u0000-\u001f]/g,'').trim().slice(0,8);
function suggest(st,o,x,y){ const near=DATA.provinces.filter(p=>!/^built_/.test(p.id)).map(p=>[p.id,px(p.id)]).sort((a,b)=>Math.hypot(a[1][0]-x,a[1][1]-y)-Math.hypot(b[1][0]-x,b[1][1]-y))[0], n=near[0], c=near[1], dx=x-c[0], dy=y-c[1], dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'東':'西'):(dy>0?'南':'北'), b=nm(n).replace(/(城|館|御所|御坊|砦)$/,'').slice(0,4), used=s=>DATA.provinces.some(p=>nm(p.id)===s)||SengokuTowns.TOWNS.some(t=>t.jp===s)||rec(st).works.some(w=>w.name===s), suf=o.kind==='town'?TOWN[o.town].suf:SCALE[o.scale].suf; let s=o.kind==='town'?b+suf:b+dir+suf; for (let i=2;used(s)&&i<30;i++) s=b+dir+'二三四五六七八九'[Math.min(7,i-2)]+suf; return s; }
function mayStart(st,o){ const b=rec(st); if (st.awaitingFinalize) return '月の締めのあいだは始められない'; if (b.works.length>=MAX_WORKS) return '普請は一度に'+MAX_WORKS+'か所まで'; if (o.kind==='castle'){ const f=isFort(o), n=b.castles.filter(c=>!!c.fort===f).length+b.works.filter(w=>w.kind==='castle'&&isFort(w)===f).length, m=f?MAX_FORTS:MAX_CASTLES; if (n>=m) return (f?'新しい砦は':'新しい城は')+m+'まで'; } return null; }

/* ================= 着工・取りやめ ================= */
function start(st,o,x,y,name){
  let bad=mayStart(st,o)||why(st,o,x,y); if (bad) return {bad}; if (o.kind==='castle'&&!builders(st).includes(o.gid)) return {bad:'その武将は遣わせない'}; const P=plan(st,o,x,y), d=D(st), b=rec(st); if (d.gold<P.gold) return {bad:'金が足りない（'+P.gold+'貫）'};
  d.gold-=P.gold; const w={id:'w'+(++b.n),kind:o.kind,x:+x.toFixed(1),y:+y.toFixed(1),name:clean(name)||suggest(st,o,x,y),total:P.months,done:0,travel:P.travel,way:P.travel,gold:P.gold,type:P.type};
  if (o.kind==='castle'){ w.gid=o.gid; w.scale=o.scale; w.from=st.generals[o.gid].location; takeGeneralOffCastle(st,o.gid); } else { w.town=o.town; w.from=o.from; if (o.town==='port') w.dir=okDir(o.dir)?o.dir:seaDir(x,y); } b.works.push(w); return {w};
}
function razeWhy(st,pid){
  const p=st.provinces[pid]; if (!p||p.owner!==me(st)) return '自家の城ではない'; if (getCastleClass(pid)!=='shijo') return '本城は壊せない'; if (daimyoOf(st).some(d=>d.capital===pid)) return '居城は壊せない'; if ((p.generals||[]).some(g=>isPlayerLord(st,g))) return '当主がいる'; if (ownedProvinces(st,me(st)).length<2) return '最後の城は壊せない';
  if (SengokuTowns.TOWNS.some(t=>t.kind==='castle'&&t.pid===pid)) return '城下町がある'; if (rec(st).works.some(w=>w.kind==='raze'&&w.pid===pid)) return '取り壊しの最中'; return null;
}
const razeCost=(st,pid)=>{ const l=clamp(st.provinces[pid].castleLevel||1,1,5); return {gold:l*100,months:RAZE_M[l],back:l*200}; };
function raze(st,pid){ const bad=mayStart(st,{})||razeWhy(st,pid); if (bad) return {bad}; const c=razeCost(st,pid); if (D(st).gold<c.gold) return {bad:'金が足りない（'+c.gold+'貫）'}; D(st).gold-=c.gold; const q=px(pid), w={id:'w'+(++rec(st).n),kind:'raze',pid,x:q[0],y:q[1],name:nm(pid),total:c.months,done:0,travel:0,way:0,gold:c.gold,back:c.back,type:st.provinces[pid].castleType||'special'}; rec(st).works.push(w); return {w}; }
const growing=(st,t)=>rec(st).works.some(w=>w.kind==='grow'&&w.tid===t.id);
function grow(st,t){ const r=t.rank+1, bad=mayStart(st,{})||(r>3?'これ以上は広げられない':growing(st,t)?'広げている最中':!st.provinces[t.pid]||st.provinces[t.pid].owner!==me(st)?'自領の町ではない':D(st).gold<TOWN_COST[r]?'金が足りない（'+TOWN_COST[r]+'貫）':null); if (bad) return {bad}; D(st).gold-=TOWN_COST[r]; const w={id:'w'+(++rec(st).n),kind:'grow',tid:t.id,town:t.kind,x:t.x,y:t.y,name:t.jp,from:t.pid,total:TOWN_M[r],done:0,travel:0,way:0,gold:TOWN_COST[r],type:'hirajiro'}; if (t.kind==='port') w.dir=portDir(t); rec(st).works.push(w); return {w}; }
const serves=(st,g)=>!!st.generals[g]&&st.generals[g].alive&&st.generals[g].daimyo===me(st);
function home(st,w){ if (!w.gid) return; const g=st.generals[w.gid]; if (!g||!g.alive||g.daimyo!==me(st)) return; const to=nearest(st,w.x,w.y,true)[0]; if (to){ g.location=null; seatGeneral(st,w.gid,to,me(st)); } }
function stop(st,id){ const b=rec(st), w=b.works.find(v=>v.id===id); if (!w) return 0; b.works=b.works.filter(v=>v!==w); const back=w.kind==='raze'?0:Math.round(w.gold*.4*(1-w.done/w.total)/10)*10; D(st).gold+=back; home(st,w); return back; }

/* 壊した城を指している覚え（天災・噂・囲炉裏の札・一揆・褒美・軍団など）を片づける。残すと、無い城を描こうとして止まる */
function forget(st,id){
  const hit=v=>v===id||(v&&typeof v==='object'&&!Array.isArray(v)&&(Object.values(v).includes(id)||(Array.isArray(v.pids)&&(v.pids=v.pids.filter(p=>p!==id)).length===0)));
  const tidy=(o,n)=>{ if (!o||typeof o!=='object'||n>4) return; if (Array.isArray(o)){ for (let i=o.length-1;i>=0;i--) hit(o[i])?o.splice(i,1):tidy(o[i],n+1); } else for (const k in o) hit(o[k])?o[k]=null:tidy(o[k],n+1); };
  Object.values(st.legions||{}).forEach(L=>L.forEach(l=>{ if (l.home===id) l.home=null; if (l.targetId===id) delete l.targetId; for (const k of ['territories','manualTerritories']) if (Array.isArray(l[k])) l[k]=l[k].filter(p=>p!==id); }));
  for (const k in st) if (!['provinces','generals','daimyo','build','legions','armedForces','lordHeirs','playerDaimyo'].includes(k)) hit(st[k])?st[k]=null:tidy(st[k],0);
}
/* ================= 月の進み ================= */
function finish(st,w){
  const b=rec(st); b.works=b.works.filter(v=>v!==w);
  if (w.kind==='grow'){ const t=b.towns.find(v=>v.id===w.tid); if (!t) return null; t.rank=Math.min(3,t.rank+1); return '【街づくり】'+t.jp+'が大きくなった（格'+t.rank+'）'; }
  if (w.kind==='town'){ const pid=nearest(st,w.x,w.y,true)[0]||w.from; b.towns.push({id:'made_'+w.id,kind:w.town,jp:w.name,en:TOWN[w.town].en,rank:1,x:w.x,y:w.y,...(w.town==='port'?{dir:portDir(w)}:{}),pid,tip:st.year+'年に、'+nm(pid)+'のもとで開かれた新しい'+TOWN[w.town].jp,covers:null}); return '【街づくり】'+TOWN[w.town].jp+'・'+w.name+'が開いた'; }
  if (w.kind==='raze'){
    if (razeWhy(st,w.pid)) return '【普請】'+w.name+'の取り壊しは沙汰やみになった'; const p=st.provinces[w.pid], c=px(w.pid); const gens=(p.generals||[]).slice(), men=p.soldiers||0; p.owner=null; const to=nearest(st,c[0],c[1],true)[0]; gens.forEach(g=>seatGeneral(st,g,to,me(st))); st.provinces[to].soldiers+=men; D(st).gold+=w.back;
    const mine=b.castles.find(v=>v.id===w.pid); if (mine) b.castles=b.castles.filter(v=>v!==mine); else b.razed.push(w.pid); delete st.provinces[w.pid]; forget(st,w.pid); return '【普請】'+w.name+'を取り壊した。兵'+men+'は'+nm(to)+'へ移り、'+(w.type==='toride'?'材木':'材木と石')+'が戻った（金+'+w.back+'貫）';
  }
  const S=SCALE[w.scale], id='built_'+(++b.n), alive=serves(st,w.gid), near=DATA.provinces.filter(p=>st.provinces[p.id]).map(p=>{ const c=px(p.id); return {id:p.id,c,d:Math.hypot(c[0]-w.x,c[1]-w.y)}; }).sort((a,q)=>a.d-q.d), dry=c=>{ let n=0; for (let i=0;i<=20;i++) if (land(w.x+(c[0]-w.x)*i/20,w.y+(c[1]-w.y)*i/20)) n++; return n>=15; };
  const nb=near.filter(v=>v.d<110&&dry(v.c)).slice(0,4).map(v=>v.id), base=near.find(v=>st.provinces[v.id].owner===me(st)); if (base&&!nb.includes(base.id)) nb.push(base.id); if (!nb.length) nb.push(near[0].id);
  b.castles.push({id,name:w.name,land:DATA.provById[near[0].id].nameJP,x:w.x,y:w.y,type:w.type,kok:S.kok,nb,...(isFort(w)?{fort:1}:{})}); st.provinces[id]={owner:me(st),soldiers:S.men,development:30,castleLevel:S.lv,castleType:keyOf(w),castleLayout:[],generals:[],hasActed:false,minchu:60};
  if (alive){ const g=st.generals[w.gid]; g.location=null; seatGeneral(st,w.gid,id,me(st)); g.loyalty=clamp((g.loyalty??60)+6,0,100); } w.pid=id; return '【普請】'+w.name+'が落成した（'+GROUND[keyOf(w)].split('→ ')[1]+'・兵'+S.men+(alive?'・守将 '+gname(w.gid):'')+'）';
}
function monthly(st,scene){
  const b=rec(st), log=[], ready=[]; if (!b.works.length) return log;
  for (const w of b.works.slice()){
    if (w.kind==='raze'){ if (!st.provinces[w.pid]||st.provinces[w.pid].owner!==me(st)){ b.works=b.works.filter(v=>v!==w); log.push('【普請】'+w.name+'を失い、取り壊しは沙汰やみになった'); continue; } }
    else { const own=nearest(st,w.x,w.y,true); if (!own[0]||(own[1]>FAR+30&&!isFort(w))||(w.kind!=='castle'&&(!st.provinces[w.from]||st.provinces[w.from].owner!==me(st)))){ b.works=b.works.filter(v=>v!==w); home(st,w); log.push('【普請】うしろ盾の城を失い、'+w.name+'の普請は打ち捨てられた'); continue; } }
    if (w.travel>0){ w.travel--; if (!w.travel) log.push('【普請】'+gname(w.gid)+'が'+w.name+'の普請場に着いた'); continue; }
    if (w.gid&&!serves(st,w.gid)&&!w.lost){ w.lost=true; log.push('【普請】奉行を亡くし、'+w.name+'の普請がはかどらない'); }
    if (w.kind==='castle'){ const o=st.provinces[nearest(st,w.x,w.y)[0]].owner; if (foe(st,o)&&srand(st)<.22){ log.push('【普請】'+((daimyoDef(st,o)||{}).nameJP||'敵')+'家の兵が'+w.name+'の普請場を荒らし、工事が進まなかった'); continue; } }
    w.done=Math.min(w.total,w.done+(w.lost?.6:1)); if (w.done>=w.total-1e-6){ const line=finish(st,w); if (line){ log.push(line); ready.push(w); } }
  }
  if (ready.length){ sync(st); refresh(scene); if (scene) scene._buildDone=(scene._buildDone||[]).concat(ready.filter(w=>w.kind!=='grow')); } return log;
}
const away=st=>st&&st.build&&Array.isArray(st.build.works)?st.build.works.map(w=>w&&w.gid).filter(Boolean):[];
const razing=(st,pid)=>!!(st.build&&st.build.works&&st.build.works.some(w=>w.kind==='raze'&&w.pid===pid));

/* ================= 工事中の絵 ================= */
const DIR='assets/sengoku/gpt/castles/build-', SOFT={hirayamajiro:'hirayamajiro-soft'}, artOf=key=>key==='toride'?'assets/sengoku/scenes/site-toride':DIR+(SOFT[key]||key), ims={}, arts={};
function pic(src){ let i=ims[src]; if (!i){ i=ims[src]=new Image(); i.src=src; } return i.complete&&i.naturalWidth?i:null; }
/* 完成の絵・建つ前の地面・木組み（完成の絵と地面の違うところだけに材木の格子を張る）をそろえる */
function art(key,town){
  if (arts[key]) return arts[key]; const full=pic(town?'assets/sengoku/gpt/towns/'+key+'.webp':artOf(key)+'.webp'), bare=town?null:pic(artOf(key)+'-bare.webp'); if (!full||(!town&&!bare)) return null; const w=full.naturalWidth, h=full.naturalHeight, c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true});
  try{ x.drawImage(full,0,0); const F=x.getImageData(0,0,w,h); let B=null; if (bare){ x.clearRect(0,0,w,h); x.drawImage(bare,0,0); B=x.getImageData(0,0,w,h).data; } const d=F.data, g=Math.max(7,Math.round(w/64)); for (let y=0;y<h;y++) for (let X=0;X<w;X++){ const i=(y*w+X)*4, dif=!B?(d[i+3]>150?99:0):d[i+3]<60?0:Math.abs(d[i]-B[i])+Math.abs(d[i+1]-B[i+1])+Math.abs(d[i+2]-B[i+2])+Math.abs(d[i+3]-B[i+3]); const post=X%g<2, beam=y%g<1.5, brace=(X+y)%(g*3)<1.2, on=dif>46&&(post||beam||brace), s=post?1.12:beam?.95:.78; d[i]=172*s; d[i+1]=126*s; d[i+2]=74*s; d[i+3]=on?235:dif>46?26:0; } x.putImageData(F,0,0); }catch(_){ x.clearRect(0,0,w,h); }
  return arts[key]={full,bare,frame:c,w,h,town:!!town};
}
let tmp=null;
function cutTo(img,A,p,band){ // 下から p まで（band があれば p から p+band まで）を、でこぼこの縁で切り抜く
  tmp=tmp||document.createElement('canvas'); tmp.width=A.w; tmp.height=A.h; const x=tmp.getContext('2d'), n=A.town?0:26; x.save(); x.beginPath();
  if (A.town){ for (let i=0;i<60;i++){ const u=(i%10+.5)/10, v=(Math.floor(i/10)+.5)/6, r=Math.hypot(u-.5,(v-.5))*1.05+rnd(i)*.32, on=band?r>=p&&r<p+band:r<p; if (on) x.rect((u-.05)*A.w-1,(v-.0834)*A.h-1,A.w/10+2,A.h/6+2); } }
  else for (let i=0;i<n;i++){ const q=p>=1?1.2:p+(rnd(i+7)-.5)*.09*Math.min(1,p*6), top=A.h*(1-q), bot=band?A.h*(1-q)+1:A.h, y=band?A.h*(1-q-band):top; x.rect(i*A.w/n-.5,y,A.w/n+1,bot-y); }
  x.clip(); x.drawImage(img,0,0,A.w,A.h); x.restore(); return tmp;
}
function man(x,X,Y,s,dir,t,load,hue){ // 人足。菅笠に短い着物、丸太か土の籠をかつぐ
  const st=Math.sin(t*7), leg=s*.2; x.save(); x.translate(X,Y); x.scale(dir,1); x.lineCap='round'; x.fillStyle='rgba(20,14,8,.32)'; x.beginPath(); x.ellipse(0,0,s*.3,s*.08,0,0,TAU); x.fill();
  x.strokeStyle='#6b4a34'; x.lineWidth=s*.1; x.beginPath(); x.moveTo(0,-s*.4); x.lineTo(st*leg,0); x.moveTo(0,-s*.4); x.lineTo(-st*leg,0); x.stroke(); x.fillStyle=['#5f6f82','#8a6a48','#6e7a58','#7c5148'][hue%4]; x.beginPath(); x.moveTo(-s*.15,-s*.78); x.lineTo(s*.15,-s*.78); x.lineTo(s*.19,-s*.32); x.lineTo(-s*.19,-s*.32); x.fill();
  x.strokeStyle='#b98d68'; x.lineWidth=s*.075; x.beginPath(); x.moveTo(s*.1,-s*.7); if (load===2){ const a=-.4-Math.abs(Math.sin(t*4))*1.4; x.lineTo(s*.1+Math.cos(a)*s*.32,-s*.7+Math.sin(a)*s*.32); x.stroke(); x.strokeStyle='#4a3a2c'; x.lineWidth=s*.06; x.beginPath(); const hx=s*.1+Math.cos(a)*s*.32, hy=-s*.7+Math.sin(a)*s*.32; x.moveTo(hx,hy); x.lineTo(hx+Math.cos(a-.5)*s*.34,hy+Math.sin(a-.5)*s*.34); x.stroke(); } else { x.lineTo(s*.2,-s*.92); x.stroke(); }
  x.fillStyle='#c49a74'; x.beginPath(); x.arc(s*.02,-s*.88,s*.1,0,TAU); x.fill(); x.fillStyle='#d8bd84'; x.beginPath(); x.moveTo(-s*.2,-s*.9); x.lineTo(s*.02,-s*1.08); x.lineTo(s*.24,-s*.9); x.closePath(); x.fill();
  if (load===1){ x.strokeStyle='#8e6236'; x.lineWidth=s*.13; x.beginPath(); x.moveTo(-s*.62,-s*.88); x.lineTo(s*.72,-s*.96); x.stroke(); x.fillStyle='#d9b27a'; x.beginPath(); x.arc(s*.73,-s*.96,s*.065,0,TAU); x.fill(); } else if (load===0){ x.fillStyle='#7d5f3c'; x.beginPath(); x.ellipse(-s*.24,-s*.66,s*.16,s*.2,0,0,TAU); x.fill(); } x.restore();
}
const puff=(x,X,Y,r,a,c='196,176,140')=>{ const g=x.createRadialGradient(X,Y,0,X,Y,r); g.addColorStop(0,'rgba('+c+','+a+')'); g.addColorStop(1,'rgba('+c+',0)'); x.fillStyle=g; x.fillRect(X-r,Y-r,r*2,r*2); };
/* p=出来ばえ 0〜1（取り壊しは 1→0）。X,Y は絵の中心、w は幅。work=工事の音と人の動き、sq=縦の伸び（地図の上では人が細長くならないよう戻す） */
function site(x,key,town,X,Y,w,p,t,o={}){
  const A=art(key,town), h=A?w*A.h/A.w:w*.6, L=X-w/2, T0=Y-h/2, sq=o.sq||1, now=calm()?1.3:t; if (!A) return false; x.save(); x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high';
  const g0=ease(p/.1), q=town?clamp((p-.12)/.88,0,1):clamp((p-.1)/.9,0,1); if (p<1&&!town&&key!=='umajiro') puff(x,X,Y+h*.18,w*.5,.35*g0,'140,118,80');
  if (A.bare&&p<1){ x.globalAlpha=o.raze?1:g0; x.drawImage(SengokuSnow.img(A.bare),L,T0,w,h); x.globalAlpha=1; } else if (town&&p<1){ x.save(); x.translate(X,Y); x.scale(1,h/w); puff(x,0,0,w*.52,.6*g0,'150,128,88'); x.restore(); }
  const R=town?q*1.1:q*1.02; if (q>0) x.drawImage(cutTo(SengokuSnow.img(A.full),A,p>=1?2:R,0),L,T0,w,h); if (p<1&&q>0||p>.06&&p<.12) x.drawImage(cutTo(A.frame,A,R,town?.16:.17),L,T0,w,h);
  if (p<1){
    if (p<.16&&!o.raze){ const a=ease(p/.02+.35)*(1-ease((p-.12)/.04)); x.globalAlpha=a; const P=[[.12,.62],[.5,.42],[.88,.62],[.5,.9]].map(v=>[L+w*v[0],T0+h*v[1]]); x.strokeStyle='#efe2bf'; x.lineWidth=Math.max(.3,w*.004); x.beginPath(); P.forEach((v,i)=>x[i?'lineTo':'moveTo'](v[0],v[1]-w*.03/sq)); x.closePath(); x.stroke(); P.forEach(v=>{ x.strokeStyle='#8b6238'; x.lineWidth=w*.009; x.beginPath(); x.moveTo(v[0],v[1]); x.lineTo(v[0],v[1]-w*.05/sq); x.stroke(); }); x.globalAlpha=1; }
    if (o.work!==false){ const s=w*(o.big?.058:.075), n=o.big?14:5; for (let i=0;i<n;i++){ const sp=.055+.03*rnd(i), l=(rnd(i+20)+now*sp)%2, back=l>1, u=back?2-l:l, ham=i%3===2, hx=ham?L+w*(.2+.6*rnd(i+4)):L+w*(.04+.92*u), hy=T0+h*(ham?clamp(1-R*.8,.45,.94):.86+.14*rnd(i+11)); x.save(); x.translate(hx,hy); x.scale(1,1/sq); man(x,0,0,s,back?-1:1,now+i*1.7,ham?2:i%2,i); x.restore(); }
      for (let i=0;i<4;i++){ const l=(now*.5+rnd(i+30))%1, fy=town?T0+h*(.3+.5*rnd(i+3)):T0+h*(1-R); puff(x,L+w*(.25+.5*rnd(i+40)),Math.min(fy,T0+h*.95)-l*h*.08,w*(.04+.07*l),(o.raze?.5:.3)*(1-l)); } }
  }
  x.restore(); return true;
}
const flat=(key,town)=>town||key==='toride'; /* 地図の縦の伸びを打ち消して描く絵 */
const onMap=(ctx,key,town,X,Y,w,p,t,o)=>{ if (!flat(key,town)) return site(ctx,key,town,X,Y,w,p,t,{...o,sq:MAP_VERTICAL_STRETCH}); ctx.save(); ctx.translate(X,Y); ctx.scale(1,1/MAP_VERTICAL_STRETCH); const r=site(ctx,key,town,0,0,w,p,t,o); ctx.restore(); return r; };
const target=w=>{ const v=clamp(w.done/w.total,0,1); return w.kind==='raze'?1-v:w.kind==='grow'?.55+.45*v:v; };
function shownP(scene,w){ const S=scene._buildP=scene._buildP||{}, to=target(w), v=S[w.id]===undefined?(S[w.id]={p:w.done>0?target({...w,done:Math.max(0,w.done-1)}):to,t:scene.t}):S[w.id]; const dt=clamp(scene.t-v.t,0,.1); v.t=scene.t; const lim=dt/Math.max(1,w.total)/3.2*(w.kind==='grow'?.45:1); v.p=calm()?to:v.p<to?Math.min(to,v.p+lim):Math.max(to,v.p-lim); return v.p; }
const stage=w=>{ const v=w.done/w.total; return w.travel>0?'普請場へ向かう途中':(w.kind==='raze'?(w.type==='toride'?FRSTAGE:RSTAGE):w.kind==='castle'?(isFort(w)?FSTAGE:STAGE):TSTAGE).find(s=>v<s[0])[1]; }, left=w=>w.travel+Math.ceil((w.total-w.done)/(w.lost?.6:1)-1e-6), keyOf=w=>isFort(w)?'toride':w.kind==='castle'||w.kind==='raze'?(GROUND[w.type]?w.type:'umajiro'):w.town==='port'?townKey('port',portDir(w)):w.town;

/* ================= 地図 ================= */
const MULT={hirajiro:.8,hirayamajiro:.8,yamajiro:1,umajiro:.8,toride:.875};
function mapSize(scene,type){ const z=scene.cam.zoom; return CASTLE_GRAPHIC_WORLD*mapGraphicSizeMultForZoom(z)*(MULT[type]||.8)*2.05*Math.min(1,4/z)*(type==='umajiro'?.86:.96); }
const scr=(scene,x,y)=>{ const q=scene._mapPx(); return scene._worldToScreen(q.x+x*q.k,q.y+y*q.k); };
function badge(ctx,X,Y,w,p,col){ const r=IS_TOUCH?30:22; ctx.beginPath(); ctx.arc(X,Y,r,0,TAU); ctx.fillStyle='rgba(10,12,18,.86)'; ctx.fill(); ctx.lineWidth=5; ctx.strokeStyle='rgba(255,255,255,.16)'; ctx.stroke(); ctx.beginPath(); ctx.arc(X,Y,r,-TAU/4,-TAU/4+TAU*clamp(p,0,1)); ctx.strokeStyle=col; ctx.stroke(); T(ctx,'普',X,Y+1,{size:r*.95,weight:'bold',serif:true,color:'#f8e8c4',align:'center',baseline:'middle'}); }
function drawMap(ctx,scene){
  const st=scene.state, b=st.build, z=scene.cam.zoom; let n=0; if (b&&b.works) for (const w of b.works){
    const s=scr(scene,w.x,w.y), C=MAP.clip; if (s.x<C.x-160||s.x>C.x+C.w+160||s.y<C.y-160||s.y>C.y+C.h+160) continue; n++; const p=shownP(scene,w), key=keyOf(w), town=w.kind==='town'||w.kind==='grow'; let up=34;
    if (z>=MAP_FORCE_FACILITY_ZOOM_THRESHOLD-1e-6&&!(w.kind==='raze'&&z<MAP_CASTLE_GRAPHIC_ZOOM_THRESHOLD)&&!(w.travel>0)){ const q=scene._mapPx(), W0=town?townW(w.town)*q.k:mapSize(scene,key); ctx.save(); scene._camApply(ctx); SengokuSnow.at(scene,w.x,w.y); const ok=onMap(ctx,key,town,q.x+w.x*q.k,q.y+w.y*q.k,W0,p,scene.t,{raze:w.kind==='raze'}); SengokuSnow.off(); ctx.restore(); if (ok){ const A=art(key,town); up=W0*A.h/A.w/2*z*(flat(key,town)?1:MAP_VERTICAL_STRETCH)+34; } }
    else if (w.travel>0&&z>=1){ const c=DATA.provById[w.from]&&px(w.from); if (c){ const u=clamp((w.way-w.travel+.35)/(w.way+.35),0,1), a=scr(scene,c[0],c[1]), P=[a.x+(s.x-a.x)*u,a.y+(s.y-a.y)*u]; ctx.save(); ctx.setLineDash([8,8]); ctx.strokeStyle='rgba(248,226,170,.75)'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(s.x,s.y); ctx.stroke(); ctx.restore(); for (let i=0;i<4;i++) man(ctx,P[0]-i*17*Math.sign(s.x-a.x||1),P[1]+(i%2)*6,32,s.x>=a.x?1:-1,(calm()?1:scene.t)+i,i%2,i); } }
    if (w.kind==='raze') up=Math.max(up,30); badge(ctx,s.x,s.y-up,w,w.done/w.total,w.kind==='raze'?'#f0a08a':town?'#a9dcf0':'#e8c07a'); T(ctx,w.name+'　あと'+left(w)+'か月',s.x,s.y-up-46,{size:IS_TOUCH?28:24,weight:'bold',color:'#f8efd8',align:'center',shadow:true}); (scene._buildHit=scene._buildHit||{})[w.id]=[s.x,s.y-up];
  }
  const o=scene._place; if (o){ const p=game.input.pointer, C=MAP.clip; if (!IS_TOUCH&&pointInRect(p,C)){ const m=shore(o,...toMap(scene,p.x,p.y)), bad=why(st,o,m[0],m[1]), type=groundType(m[0],m[1]), q=scene._mapPx(), town=o.kind==='town', port=town&&o.town==='port', d=port?(okDir(o.dir)?o.dir:seaDir(m[0],m[1])):0, key=town?townKey(o.town,d):isFort(o)?'toride':type, W0=town?townW(o.town)*q.k:mapSize(scene,key)*Math.max(1,2/z); if (port&&!bad) scene._placeDir=d; ctx.save(); ctx.globalAlpha=bad?.35:.82; ctx.save(); scene._camApply(ctx); onMap(ctx,key,town,q.x+m[0]*q.k,q.y+m[1]*q.k,W0,1,0,{work:false}); ctx.restore(); ctx.globalAlpha=1; ctx.beginPath(); ctx.ellipse(p.x,p.y+8,54,26,0,0,TAU); ctx.lineWidth=4; ctx.strokeStyle=bad?'#f87171':'#86efac'; ctx.stroke(); T(ctx,bad||(port?'ここにつくれる・海は'+DIRS[d][0]:town?'ここにつくれる':groundJp(o,type)+(st.provinces[nearest(st,m[0],m[1])[0]].owner!==me(st)?'（敵地）':'')),p.x,p.y+44,{size:26,weight:'bold',color:bad?'#fca5a5':'#bbf7d0',align:'center',shadow:true}); ctx.restore(); } 
    const by=C.y+18; ctx.save(); ctx.fillStyle='rgba(8,12,20,.88)'; ctx.beginPath(); ctx.roundRect(W/2-520,by,1040,76,14); ctx.fill(); ctx.strokeStyle='rgba(232,192,122,.6)'; ctx.lineWidth=2; ctx.stroke(); ctx.restore(); T(ctx,o.kind==='town'?TOWN[o.town].jp+'をつくる平地を選ぶ（'+nm(o.from)+'の近く）':isFort(o)?gname(o.gid)+'を遣わす。砦を築く所を選ぶ（陸ならどこでも）':gname(o.gid)+'を遣わす場所を選ぶ（'+SCALE[o.scale].jp+'）',W/2,by+20,{size:30,weight:'bold',color:'#f8e8c4',align:'center'}); }
  return n;
}
const toMap=(scene,X,Y)=>{ const w=scene._screenToWorld(X,Y), q=scene._mapPx(); return [(w.x-q.x)/q.k,(w.y-q.y)/q.k]; };
function pick(scene,X,Y){ const b=scene.state.build; if (!b||!b.works) return null; for (const w of b.works){ const s=scr(scene,w.x,w.y), h=scene._buildHit&&scene._buildHit[w.id]; if ((h&&Math.hypot(X-h[0],Y-h[1])<34)||(w.kind!=='raze'&&scene.cam.zoom>=MAP_FORCE_FACILITY_ZOOM_THRESHOLD&&Math.hypot(X-s.x,Y-s.y)<44)) return w; } return null; }
/* 地図を押したとき。場所えらびの最中なら受け取る */
function tap(scene,X,Y){ if (!pointInRect({x:X,y:Y},MAP.clip)) return false; const o=scene._place; if (!o){ const w=pick(scene,X,Y); if (!w) return false; open(scene,{v:'view',id:w.id}); return true; } const st=scene.state, m=shore(o,...toMap(scene,X,Y)), bad=why(st,o,m[0],m[1]); if (bad){ scene._flash(bad,'Cannot build here'); return true; } open(scene,{v:'ok',o,x:m[0],y:m[1],name:suggest(st,o,m[0],m[1]),...(o.town==='port'?{dir:okDir(o.dir)?o.dir:seaDir(m[0],m[1])}:{})}); return true; }
function placeButtons(scene){ return [{x:W/2-150,y:MAP.clip.y+MAP.clip.h-110,w:300,h:84,jp:'場所えらびをやめる',en:'Cancel',sz:26,ensz:15,noScale:true,accent:'rgba(248,113,113,.6)',action:()=>{ scene._place=null; }},...(scene._place&&scene._place.town==='port'?[[-1,'⟲ 左へ回す','Turn left'],[1,'右へ回す ⟳','Turn right']].map(([s,jp,en])=>({x:W/2-125+s*290,y:MAP.clip.y+MAP.clip.h-110,w:250,h:84,jp,en,sz:26,ensz:15,noScale:true,accent:'rgba(232,192,122,.65)',action:()=>{ const o=scene._place; if (o) o.dir=turned(okDir(o.dir)?o.dir:okDir(scene._placeDir)?scene._placeDir:0,-s); }})):[])]; }

/* ================= 窓 ================= */
/* W・H は本体の読み込み後に決まるので、使うときに読む */
const B={get x(){ return W/2-740; },get y(){ return H/2-520; },w:1480,h:1040}, GREY='rgba(148,163,184,.55)', GOLD='rgba(232,192,122,.65)';
function open(scene,o){ scene.showClans=false; scene.overlay={type:'build',b:o||{v:'top'}}; }
function place(scene,o){ const bad=mayStart(scene.state,o); if (bad) return scene._flash(bad,'Cannot start'); scene.overlay=null; scene.selected=null; scene.mode='select'; scene._place=o; if (scene.cam.zoom<2){ const c=px(o.from||scene.state.generals[o.gid].location), q=scene._mapPx(); scene.cam.zoom=2.5; scene.cam.cx=q.x+c[0]*q.k; scene.cam.cy=q.y+c[1]*q.k; scene._clampCam(); } }
/* コマンドの「砦を築く」。奉行を選ぶ窓をじかに開く */
function openFort(scene){ const st=scene.state, bad=mayStart(st,{kind:'castle',scale:0}), g=builders(st); if (bad||!g.length) return scene._flash(bad||'遣わせる武将がいない（当主のほかに一人）','Cannot build a fort'); open(scene,{v:'plan',fort:1,scale:0,gid:g[0],page:0}); }
const razable=st=>ownedProvinces(st,me(st)).filter(p=>getCastleClass(p)==='shijo');
function buttons(scene){
  const st=scene.state, o=scene.overlay.b, gold=D(st).gold, bs=[], go=v=>()=>{ scene.overlay.b=v; }, close=()=>{ scene.overlay=null; scene._place=null; }, foot=(jp,en,fn,i=0)=>bs.push({x:B.x+B.w-300-i*300,y:B.y+B.h-104,w:260,h:76,jp,en,sz:28,ensz:15,accent:GREY,action:fn}), done=r=>{ if (r.bad) return scene._flash(r.bad,'Cannot start'); SFX.play('drums'); scene._save(); scene._buildHit={}; return r.w; };
  if (o.v==='top'){
    [['城を築く','Build a castle',()=>{ const g=builders(st); if (!g.length) return scene._flash('遣わせる武将がいない（当主のほかに一人）','No general to send'); scene.overlay.b={v:'plan',scale:0,gid:g[0],page:0}; }],['街をつくる','Found a town',()=>{ scene.overlay.b={v:'town',from:scene.selected&&st.provinces[scene.selected]&&st.provinces[scene.selected].owner===me(st)?scene.selected:ownedProvinces(st,me(st))[0]}; }],['支城を壊す','Raze a branch castle',go({v:'raze',page:0})]].forEach((v,i)=>bs.push({x:B.x+60+i*460,y:B.y+140,w:440,h:120,jp:v[0],en:v[1],sz:38,ensz:20,accent:GOLD,action:v[2]}));
    rec(st).works.forEach((w,i)=>bs.push({x:B.x+B.w-326,y:B.y+383+i*170,w:240,h:84,jp:'様子を見る',en:'Watch',sz:27,ensz:15,accent:GOLD,action:go({v:'view',id:w.id})})); foot('閉じる','Close',close);
  } else if (o.v==='plan'){
    if (!o.fort) SCALE.forEach((s,i)=>bs.push({x:B.x+60+i*460,y:B.y+120,w:440,h:210,_card:1,_noRender:true,_hitFirst:true,action:()=>{ o.scale=i; }})); const G=builders(st), N=8; G.slice(o.page*N,o.page*N+N).forEach((g,i)=>bs.push({x:B.x+60+(i%4)*342,y:B.y+410+Math.floor(i/4)*236,w:332,h:222,_card:1,_noRender:true,_hitFirst:true,action:()=>{ o.gid=g; }})); if (o.page>0) bs.push({x:B.x+60,y:B.y+B.h-104,w:150,h:76,jp:'前',en:'Prev',sz:26,ensz:14,action:()=>{ o.page--; }}); if ((o.page+1)*N<G.length) bs.push({x:B.x+220,y:B.y+B.h-104,w:150,h:76,jp:'次',en:'Next',sz:26,ensz:14,action:()=>{ o.page++; }});
    o.fort?foot('閉じる','Close',close):foot('戻る','Back',go({v:'top'})); bs.push({x:B.x+B.w-800,y:B.y+B.h-104,w:480,h:76,jp:'地図で場所を選ぶ',en:'Choose the site',sz:30,ensz:16,accent:GOLD,on:G.includes(o.gid),action:()=>place(scene,{kind:'castle',scale:o.scale,gid:o.gid})});
  } else if (o.v==='town'){
    Object.keys(TOWN).forEach((k,i)=>bs.push({x:B.x+80+i*460,y:B.y+410,w:400,h:84,jp:'場所を選ぶ（'+TOWN_COST[1]+'貫）',en:'Choose the site',sz:27,ensz:15,accent:GOLD,on:gold>=TOWN_COST[1],action:()=>place(scene,{kind:'town',town:k,from:o.from})}));
    const own=ownedProvinces(st,me(st)), i=own.indexOf(o.from); if (own.length>1) bs.push({x:B.x+B.w-560,y:B.y+34,w:240,h:64,jp:'前の城',en:'Prev castle',sz:23,ensz:13,accent:GREY,action:()=>{ o.from=own[(i-1+own.length)%own.length]; }},{x:B.x+B.w-300,y:B.y+34,w:240,h:64,jp:'次の城',en:'Next castle',sz:23,ensz:13,accent:GREY,action:()=>{ o.from=own[(i+1)%own.length]; }});
    mineTowns(st).slice(0,4).forEach((t,n)=>bs.push({x:B.x+B.w-440,y:B.y+584+n*84,w:380,h:70,jp:t.rank>=3?'これ以上は広がらない':growing(st,t)?'広げている最中':'広げる（'+TOWN_COST[t.rank+1]+'貫・'+TOWN_M[t.rank+1]+'か月）',en:'Expand',sz:22,ensz:13,on:t.rank<3&&!growing(st,t)&&gold>=TOWN_COST[t.rank+1],accent:GOLD,action:()=>{ if (done(grow(st,t))) scene.overlay.b={v:'top'}; }})); foot('戻る','Back',go({v:'top'}));
  } else if (o.v==='raze'){
    const L=razable(st), N=6; L.slice(o.page*N,o.page*N+N).forEach((p,i)=>{ const bad=razeWhy(st,p), c=razeCost(st,p); bs.push({x:B.x+B.w-440,y:B.y+160+i*122,w:380,h:88,jp:bad||('壊す（'+c.gold+'貫・'+c.months+'か月）'),en:'Raze',sz:26,ensz:14,on:!bad&&gold>=c.gold,accent:'rgba(248,113,113,.6)',action:go({v:'razeok',pid:p})}); }); if (o.page>0) bs.push({x:B.x+60,y:B.y+B.h-104,w:150,h:76,jp:'前',en:'Prev',sz:26,ensz:14,action:()=>{ o.page--; }}); if ((o.page+1)*N<L.length) bs.push({x:B.x+220,y:B.y+B.h-104,w:150,h:76,jp:'次',en:'Next',sz:26,ensz:14,action:()=>{ o.page++; }}); foot('戻る','Back',go({v:'top'}));
  } else if (o.v==='razeok'){ foot('やめる','Cancel',go({v:'raze',page:0})); bs.push({x:B.x+B.w-800,y:B.y+B.h-104,w:480,h:76,jp:'取り壊しを始める',en:'Start razing',sz:30,ensz:16,accent:'rgba(248,113,113,.7)',action:()=>{ const w=done(raze(st,o.pid)); if (w) scene.overlay.b={v:'view',id:w.id}; }});
  } else if (o.v==='ok'){ const P=plan(st,o.o,o.x,o.y); bs.push({x:B.x+60,y:B.y+B.h-104,w:260,h:76,jp:'名を変える',en:'Rename',sz:27,ensz:15,accent:GREY,action:()=>{ window.SengokuAsk.input('名前（8文字まで）','Name',o.name,s=>{ if (clean(s)) o.name=clean(s); },{max:8}); }}); if (okDir(o.dir)) [[-1,'⟲ 左へ回す','Turn left'],[1,'右へ回す ⟳','Turn right']].forEach(([s,jp,en])=>bs.push({x:s<0?B.x+60:B.x+B.w-320,y:B.y+712,w:260,h:84,jp,en,sz:28,ensz:16,accent:GOLD,action:()=>{ o.dir=turned(o.dir,-s); o.t0=scene.t-6; }})); foot('選び直す','Choose again',()=>{ scene.overlay=null; scene._place=o.o; }); bs.push({x:B.x+B.w-800,y:B.y+B.h-104,w:480,h:76,jp:'着工する（'+P.gold+'貫）',en:'Start building',sz:30,ensz:16,accent:GOLD,on:gold>=P.gold,action:()=>{ const w=done(start(st,okDir(o.dir)?{...o.o,dir:o.dir}:o.o,o.x,o.y,o.name)); if (w){ scene._place=null; scene.overlay.b={v:'view',id:w.id}; } }});
  } else { const w=o.w||rec(st).works.find(v=>v.id===o.id); if (w&&!o.w) bs.push({x:B.x+60,y:B.y+B.h-104,w:330,h:76,jp:o.sure?'本当に取りやめる':'普請を取りやめる',en:'Call off',sz:25,ensz:14,accent:'rgba(248,113,113,.55)',action:()=>{ if (!o.sure){ o.sure=true; return; } const g=stop(st,w.id); scene._save(); scene.overlay.b={v:'top'}; scene._flash('普請を取りやめた'+(g?'（金+'+g+'貫）':''),'Called off'); }}); if (!o.w) foot('普請の一覧','All works',go({v:'top'}),1); foot(o.w?'次へ':'閉じる',o.w?'Continue':'Close',close); }
  return bs;
}
const mineTowns=st=>rec(st).towns.filter(t=>st.provinces[t.pid]&&st.provinces[t.pid].owner===me(st));
const card=(ctx,x,y,w,h,on)=>{ ctx.save(); ctx.beginPath(); ctx.roundRect(x,y,w,h,14); ctx.fillStyle=on?'rgba(74,54,24,.92)':'rgba(22,28,42,.86)'; ctx.fill(); ctx.lineWidth=on?4:2; ctx.strokeStyle=on?'#f3cf7a':'rgba(232,192,122,.28)'; ctx.stroke(); ctx.restore(); };
/* 大きく見せる場面。遠くの山と野を描き、まん中に普請場を置く */
const BACK={hirajiro:['plain-road',.30],hirayamajiro:['nagashino',.55],yamajiro:['mimase-pass',.45],umajiro:['kawagoe',.5],toride:['nagashino',.55],market:['plain-road',.30],monzen:['nagashino',.55],port:['kawagoe',.5]};
function scenery(ctx,x,y,w,h,key,town,p,t,st,o={}){
  ctx.save(); ctx.beginPath(); ctx.roundRect(x,y,w,h,16); ctx.clip(); const win=[12,1,2].includes(st.month), bk=BACK[key.replace(/-\d$/,'')]||BACK.hirajiro, im=pic('assets/sengoku/gpt/battles/sengoku-battlefield-'+bk[0]+'-gpt-image-2.webp'); ctx.fillStyle='#6d7448'; ctx.fillRect(x,y,w,h);
  if (im){ const sh=im.naturalWidth*h/w; ctx.imageSmoothingQuality='high'; ctx.drawImage(im,0,(im.naturalHeight-sh)*bk[1],im.naturalWidth,sh,x,y,w,h); } if (win){ ctx.fillStyle='rgba(214,226,238,.16)'; ctx.fillRect(x,y,w,h); }
  ctx.save(); ctx.translate(x+w/2,y+h*.83); ctx.scale(1,.24); puff(ctx,0,0,w*.40,.55,'24,20,10'); ctx.restore();
  const A=art(key,town), ar=A?A.h/A.w:.6, mw=Math.min(w*.60,h*.78/ar); const ok=site(ctx,key,town,x+w/2,y+h*.93-mw*ar/2,mw,p,t,{big:true,raze:o.raze,work:o.work});
  if (o.done&&p>=1&&!calm()){ for (let i=0;i<40;i++){ const l=(t*.12+rnd(i))%1; ctx.fillStyle=i%3?'rgba(250,206,214,.9)':'rgba(255,232,170,.9)'; ctx.save(); ctx.translate(x+((rnd(i+50)+l*.2)%1)*w,y+l*h); ctx.rotate(t+i); ctx.fillRect(-6,-3,12,6); ctx.restore(); } }
  const v=ctx.createRadialGradient(x+w/2,y+h/2,h*.45,x+w/2,y+h/2,w*.62); v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(10,8,4,.5)'); ctx.fillStyle=v; ctx.fillRect(x,y,w,h); ctx.restore(); ctx.save(); ctx.beginPath(); ctx.roundRect(x,y,w,h,16); ctx.lineWidth=3; ctx.strokeStyle='rgba(232,192,122,.6)'; ctx.stroke(); ctx.restore(); return ok;
}
function draw(ctx,scene){
  const st=scene.state, o=scene.overlay.b, S=(s,x,y,z,c,e={})=>T(ctx,s,x,y,Object.assign({size:z,color:c},e)); ctx.save(); ctx.fillStyle='rgba(0,0,0,.42)'; ctx.fillRect(0,0,W,H); ctx.restore(); GameKit.UI.glassPanel(ctx,B.x,B.y,B.w,B.h,{radius:22,fill:'rgba(12,16,26,.975)',stroke:'rgba(232,192,122,.6)'}); const head=(a,e)=>S(a+' / '+e,B.x+60,B.y+40,44,'#f3cf7a',{weight:'bold'}), purse=()=>S('所持金 '+D(st).gold+'貫',B.x+60,B.y+B.h-84,28,'#fbbf24',{weight:'bold'});
  const bar=(x,y,w,p,c)=>{ ctx.save(); ctx.fillStyle='rgba(255,255,255,.12)'; ctx.beginPath(); ctx.roundRect(x,y,w,16,8); ctx.fill(); ctx.fillStyle=c; ctx.beginPath(); ctx.roundRect(x,y,Math.max(16,w*clamp(p,0,1)),16,8); ctx.fill(); ctx.restore(); };
  if (o.v==='top'){
    head('普請','Construction'); S('進んでいる普請（'+rec(st).works.length+' / '+MAX_WORKS+'）',B.x+60,B.y+302,30,'#e2e8f0',{weight:'bold'}); if (!rec(st).works.length) S('いま進めている普請はない',B.x+B.w/2,B.y+520,32,'#94a3b8',{align:'center'});
    rec(st).works.forEach((w,i)=>{ const y=B.y+350+i*170; card(ctx,B.x+60,y,B.w-120,150); ctx.save(); ctx.beginPath(); ctx.roundRect(B.x+74,y+12,210,126,10); ctx.clip(); ctx.fillStyle='#6f8450'; ctx.fillRect(B.x+74,y+12,210,126); const town=w.kind==='town'||w.kind==='grow', A=art(keyOf(w),town); site(ctx,keyOf(w),town,B.x+179,y+76,A?Math.min(196,112*A.w/A.h):190,shownP(scene,w),scene.t,{raze:w.kind==='raze'}); ctx.restore(); S(w.name+'　'+({castle:'築城・'+(SCALE[w.scale]||{}).jp,raze:'取り壊し',town:(TOWN[w.town]||{}).jp,grow:'町を広げる'}[w.kind]),B.x+310,y+18,34,'#f8efd8',{weight:'bold'}); S(stage(w)+'　あと'+left(w)+'か月'+(w.gid?'　奉行 '+gname(w.gid)+(w.lost?'（没）':''):''),B.x+310,y+66,26,'#cbd5e1'); bar(B.x+310,y+112,760,w.done/w.total,w.kind==='raze'?'#f0a08a':'#e8c07a'); }); purse();
  } else if (o.v==='plan'){
    if (o.fort) head('砦を築く','Build a Fort'); else head('城を築く','Build a Castle'); if (o.fort){ const s=SCALE[0], x=B.x+60, y=B.y+120; card(ctx,x,y,B.w-120,210,true); S('海の上でなければ、敵地でも遠国でも、地図の好きな所に築ける',x+30,y+24,32,'#f8e8c4',{weight:'bold'}); S('費用 '+s.gold+'貫〜　工期 約'+s.m+'か月（遠いほど着くまでに日がかかる）',x+30,y+84,27,'#fbbf24'); S('兵'+s.men+'　石高'+s.kok+'　城Lv'+s.lv+'　砦は'+MAX_FORTS+'まで。奉行がそのまま守将になる',x+30,y+134,27,'#a7f3d0'); }
    else SCALE.forEach((s,i)=>{ const x=B.x+60+i*460, y=B.y+120; card(ctx,x,y,440,210,o.scale===i); S(s.jp+' / '+s.en,x+24,y+20,36,'#f8e8c4',{weight:'bold'}); S(s.tip,x+24,y+72,24,'#cbd5e1'); S('費用 '+s.gold+'貫〜　工期 約'+s.m+'か月',x+24,y+112,26,'#fbbf24'); S('城Lv'+s.lv+'　兵'+s.men+'　石高'+s.kok,x+24,y+154,26,'#a7f3d0'); }); S('普請奉行を選ぶ（政治が高いほど早く仕上がる）',B.x+60,B.y+356,30,'#e2e8f0',{weight:'bold'});
    builders(st).slice(o.page*8,o.page*8+8).forEach((g,i)=>{ const x=B.x+60+(i%4)*342, y=B.y+410+Math.floor(i/4)*236; card(ctx,x,y,332,222,o.gid===g); drawGeneralPortrait(ctx,g,x+14,y+14,132,{stroke:'rgba(243,207,154,.7)',lineWidth:2}); const n=gname(g); S(n,x+158,y+22,Math.min(30,164/n.length),'#f8efd8',{weight:'bold'}); S('政治 '+DATA.genById[g].stats.sei,x+158,y+66,27,'#a7f3d0'); S(Math.max(3,Math.round(SCALE[o.scale].m*(1.25-DATA.genById[g].stats.sei/200)))+'か月',x+158,y+104,27,'#fbbf24'); S('在城 '+nm(st.generals[g].location),x+16,y+168,24,'#94a3b8'); });
  } else if (o.v==='town'){
    head('街づくり','Found a Town'); S(nm(o.from)+'のもとに町をつくる',B.x+60,B.y+108,28,'#cbd5e1'); Object.entries(TOWN).forEach(([k,v],i)=>{ const x=B.x+60+i*460, y=B.y+154; card(ctx,x,y,440,360); ctx.save(); ctx.beginPath(); ctx.roundRect(x+16,y+14,408,120,10); ctx.clip(); ctx.fillStyle='#6f8450'; ctx.fillRect(x+16,y+14,408,120); site(ctx,townKey(k),true,x+220,y+76,k==='port'?166:230,1,0,{work:false}); ctx.restore(); S(v.jp+' / '+v.en,x+24,y+146,31,'#f8e8c4',{weight:'bold'}); S(v.tip,x+24,y+188,23,'#cbd5e1'); S(v.gain+'・'+TOWN_M[1]+'か月',x+24,y+219,23,'#a7f3d0'); });
    S('つくった町',B.x+60,B.y+540,30,'#e2e8f0',{weight:'bold'}); const L=mineTowns(st); if (!L.length) S('まだない。平地に町を開くと、三か月ごとに実入りがある',B.x+60,B.y+600,27,'#94a3b8'); L.slice(0,4).forEach((t,i)=>{ const y=B.y+584+i*84; card(ctx,B.x+60,y,900,70); S(t.jp+'（'+TOWN[t.kind].jp+'・格'+t.rank+'）',B.x+84,y+18,28,'#f8efd8',{weight:'bold'}); S(nm(t.pid)+'　'+SengokuTowns.yieldText(SengokuTowns.yieldOf(st,t)),B.x+500,y+21,24,'#cbd5e1'); }); purse();
  } else if (o.v==='raze'){
    head('支城を壊す','Raze a Branch Castle'); S('壊せるのは支城だけ。兵と武将は近くの城へ移り、町は隣の城が預かる',B.x+60,B.y+104,27,'#cbd5e1'); const L=razable(st); if (!L.length) S('自家に支城はない',B.x+B.w/2,B.y+480,32,'#94a3b8',{align:'center'}); L.slice(o.page*6,o.page*6+6).forEach((p,i)=>{ const y=B.y+150+i*122, v=st.provinces[p]; card(ctx,B.x+60,y,B.w-120,108); S(nm(p),B.x+90,y+18,34,'#f8efd8',{weight:'bold'}); S('城Lv'+v.castleLevel+'　兵'+v.soldiers+'　武将'+(v.generals||[]).length+'人　戻る金 '+razeCost(st,p).back+'貫',B.x+90,y+64,25,'#cbd5e1'); });
  } else if (o.v==='razeok'){ const v=st.provinces[o.pid], c=razeCost(st,o.pid); head(nm(o.pid)+'を取り壊す','Raze'); scenery(ctx,B.x+60,B.y+110,B.w-120,560,GROUND[v.castleType]?v.castleType:'umajiro',false,1,scene.t,st,{work:false}); [['取り壊すと元には戻せない。工事のあいだも城は使える','#fca5a5'],['費用 '+c.gold+'貫　工期 '+c.months+'か月　終わると金'+c.back+'貫ぶんの'+(v.castleType==='toride'?'材木':'材木と石')+'が戻る','#fbbf24'],['兵'+v.soldiers+'と武将'+(v.generals||[]).length+'人は、近くの自家の城へ移る','#cbd5e1']].forEach((l,i)=>S(l[0],B.x+B.w/2,B.y+706+i*50,30,l[1],{align:'center',weight:i?'normal':'bold'}));
  } else if (o.v==='ok'){ const P=plan(st,o.o,o.x,o.y), town=o.o.kind==='town'; head(o.name,town?TOWN[o.o.town].en:SCALE[o.o.scale].en); o.t0=o.t0??scene.t; const cyc=(scene.t-o.t0)%9; scenery(ctx,B.x+60,B.y+110,B.w-120,560,town?townKey(o.o.town,o.dir):isFort(o.o)?'toride':P.type,town,calm()?1:clamp(cyc/6,0,1),scene.t,st);
    const L=town?[[TOWN[o.o.town].jp+'　'+TOWN[o.o.town].gain,'#f8e8c4'],['工期 '+P.months+'か月　費用 '+P.gold+'貫（所持金 '+D(st).gold+'貫）','#fbbf24'],['治める城 '+nm(P.near),'#cbd5e1'],...(okDir(o.dir)?[['海の向き '+DIRS[o.dir][0]+' / Sea to the '+DIRS[o.dir][1],'#a9dcf0']]:[])]:[['地形: '+groundJp(o.o,P.type)+'　規模: '+SCALE[o.o.scale].jp,'#f8e8c4'],['工期 '+P.months+'か月'+(P.travel?'＋道のり'+P.travel+'か月':'')+'　費用 '+P.gold+'貫（所持金 '+D(st).gold+'貫）','#fbbf24'],[P.risk?'敵地での普請。荒らされて遅れることがある':'普請奉行 '+gname(o.o.gid)+'。落成するとそのまま守将になる',P.risk?'#fca5a5':'#cbd5e1']]; L.forEach((l,i)=>S(l[0],B.x+B.w/2,B.y+706+i*50,30,l[1],{align:'center',weight:i?'normal':'bold'}));
  } else {
    const w=o.w||rec(st).works.find(v=>v.id===o.id); if (!w){ head('普請','Construction'); S('この普請は終わった',B.x+B.w/2,B.y+500,34,'#94a3b8',{align:'center'}); return; } const town=w.kind==='town'||w.kind==='grow'; o.t0=o.t0??scene.t; const u=calm()?1:ease((scene.t-o.t0)/(o.w?6:3.4)), end=o.w?(w.kind==='raze'?0:1):target(w), from=w.kind==='raze'?1:w.kind==='grow'?.55:0, p=from+(end-from)*u;
    head(w.name,o.w?(w.kind==='raze'?'Razed':'Completed'):(w.kind==='raze'?'Being razed':'Under construction')); scenery(ctx,B.x+60,B.y+110,B.w-120,620,keyOf(w),town,w.travel>0?0:p,scene.t,st,{raze:w.kind==='raze',done:o.w&&w.kind!=='raze',work:!(w.travel>0)&&!(o.w&&u>=1)});
    if (o.w){ S(u<.97?(w.kind==='raze'?(w.type==='toride'?'最後の丸太を運び出している':'最後の石を運び出している'):'仕上げにかかっている'):w.kind==='raze'?'取り壊しが終わった':town?TOWN[w.town].jp+'が開いた':'落成。'+GROUND[keyOf(w)].split('→ ')[1]+'が姿を現した',B.x+B.w/2,B.y+768,42,'#f8e8c4',{align:'center',weight:'bold',serif:true}); } else { S(stage(w)+'　あと'+left(w)+'か月',B.x+B.w/2,B.y+756,36,'#f8e8c4',{align:'center',weight:'bold'}); bar(B.x+240,B.y+816,B.w-480,w.done/w.total,w.kind==='raze'?'#f0a08a':'#e8c07a'); S(w.gid?'普請奉行 '+gname(w.gid)+(w.lost?'（没。はかどらない）':''):w.kind==='raze'?'工事のあいだも城は使える':'職人と商人が集まっている',B.x+B.w/2,B.y+850,27,'#cbd5e1',{align:'center'}); }
  }
}
/* 出来上がった城や町を、ほかの窓が閉じてから一つずつ見せる */
function ask(scene){ const q=scene._buildDone; if (!q||!q.length||scene.overlay||scene.state.awaitingFinalize) return false; open(scene,{v:'view',w:q.shift()}); SFX.play('advice'); return true; }
window.SengokuBuild={DIRS,PORT_W,seaDir,shore,portDir,townKey,SCALE,TOWN,TOWN_COST,GROUND,MAX_WORKS,MAX_CASTLES,sync,clear,refresh,rec,why,plan,start,stop,raze,razeWhy,razeCost,razable,grow,monthly,away,razing,builders,groundType,steep,coast,lanes,lanesKey,nearest,px,suggest,clean,site,art,shownP,target,drawMap,tap,toMap,placeButtons,open,openFort,buttons,draw,ask,get current(){ return current; }};
})();
