/* 戦国風雲記の「天の巡り」。豊作・豊漁・凶作・飢饉と、天災（地震・噴火・洪水・台風・大雪・干ばつ）。
   ・季節と土地で起きる（洪水は川沿い、豊漁は海辺、噴火は実在の火の山、台風は南の海に面した国から北東へ抜け、大雪は冬の雪国、干ばつは夏の川から遠い土地）。一つの城でなく地域ごとに、敵味方の区別なく降りかかる。
   ・凶作のあと蔵が細いと飢饉になる。堤・義倉・石垣の根固めがあると被害が減る。備えは家臣が囲炉裏ばなしで言い出す。
   状態は state.omens（続いている出来事）/ omenAsk（まだ聞いていない裁き）、城ごとに p.dike 0-3 / granary 0-2 / brace 0-1 / lean（不作の残り月）。
   どれも無ければ 0 と見なすので、古い記録も読める。 */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), TAU=Math.PI*2, num=(p,k,m)=>clamp(Math.round(+(p&&p[k]))||0,0,m), rnd=n=>{ const s=Math.sin(n*127.1+311.7)*43758.5453; return s-Math.floor(s); };
const dikeOf=p=>num(p,'dike',3), granaryOf=p=>num(p,'granary',2), braceOf=p=>num(p,'brace',1);
const castle=pid=>castleNameForProvince(DATA.provById[pid]), mapPx=()=>MapScene.prototype._mapPx.call(null);
const at=pid=>{ const m=mapPx(), p=castleCrestPoint(DATA.provById[pid]); return [(p[0]-m.x)/m.k,(p[1]-m.y)/m.k]; };
const add=(p,k,n,lo,hi,def)=>{ p[k]=clamp((p[k]??def)+n,lo,hi); };
const KINDS={
  harvest:{jp:'豊作',en:'Bumper Harvest',good:1,left:2,r:120,fx:{fx:['gold'],tint:'255,206,110',sfx:[[.1,'festival'],[3.1,'advice']]}},
  catch:{jp:'豊漁',en:'Great Catch',good:1,left:2,r:130,fx:{fx:['spray','gold'],tint:'150,210,220',sfx:[[.1,'water'],[1.4,'festival']]}},
  poor:{jp:'凶作',en:'Failed Harvest',left:2,r:120,fx:{fx:['mist'],tint:'170,160,120',sfx:[[.1,'wind'],[2.8,'bell']]}},
  famine:{jp:'飢饉',en:'Famine',left:3,r:0,fx:{fx:['mist','smoke'],tint:'120,116,110',sfx:[[.1,'bell'],[1.8,'wind'],[4,'bell']]}},
  quake:{jp:'地震',en:'Earthquake',left:1,r:95,fx:{fx:['smoke'],tint:'190,160,120',sfx:[[.05,'quake'],[2.6,'quake']],shake:2.2}},
  erupt:{jp:'噴火',en:'Eruption',left:3,r:90,fx:{fx:['ember','smoke'],tint:'255,110,50',sfx:[[.05,'erupt'],[2.9,'erupt']],shake:1.4}},
  flood:{jp:'洪水',en:'Flood',left:2,r:0,fx:{fx:['rain','spray'],tint:'110,140,170',sfx:[[.05,'thunder'],[.7,'flood'],[3.4,'flood']],flash:1,shake:.5}},
  typhoon:{jp:'台風',en:'Typhoon',left:1,r:62,fx:{fx:['rain','spray','mist'],tint:'120,145,160',sfx:[[.05,'wind'],[.9,'thunder'],[2.2,'flood'],[3.8,'wind']],flash:1,shake:.9}},
  blizzard:{jp:'大雪',en:'Great Snow',left:2,r:105,fx:{fx:['snow','mist'],tint:'200,216,236',sfx:[[.05,'wind'],[2.6,'wind']]}},
  drought:{jp:'干ばつ',en:'Drought',left:3,r:100,fx:{fx:['mist'],tint:'236,196,120',sfx:[[.1,'wind'],[3,'bell']]}}
};
/* 城にいちばん近い川（元の地図の画素で NEAR 以内）。{i:川の番号, k:川の点, d:距離} */
const NEAR=17, seen={};
function river(pid){ const N=window.SENGOKU_NETWORK, a=at(pid), key=pid+a.map(v=>v.toFixed(1)); if (key in seen) return seen[key]; let b=null; if (N) N.rivers.forEach((r,i)=>r.p.forEach((q,k)=>{ const d=Math.hypot(q[0]-a[0],q[1]-a[1]); if (d<=NEAR&&(!b||d<b.d)) b={i,k,d}; })); return seen[key]=b; }
/* 海辺の城か（海岸までの距離の地図が届いていなければ、まだ判らない＝いいえ） */
let shoreMap=null;
function shore(pid){ if (!shoreMap){ const f=ASSETS.img.mapLayerField; if (!f||!(f.naturalWidth||f.width)) return false; const c=document.createElement('canvas'); c.width=836; c.height=471; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(f,0,0,836,471); shoreMap=x.getImageData(0,0,836,471).data; }
  const [a,b]=at(pid); for (let i=0;i<24;i++){ const r=i<8?6:i<16?11:16, X=Math.round((a+Math.cos(i*.785)*r)/2), Y=Math.round((b+Math.sin(i*.785)*r)/2); if (X>=0&&Y>=0&&X<836&&Y<471&&shoreMap[(Y*836+X)*4]<120) return true; } return false; }
const land=(a,b)=>{ if (!shoreMap) return 1; const X=clamp(a/2,0,834.9), Y=clamp(b/2,0,469.9), i=X|0, j=Y|0, u=X-i, v=Y-j, q=(x,y)=>shoreMap[(y*836+x)*4]; return clamp(((q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v-118)/18,0,1); };
/* 南に外海が開けた海辺（台風が上がる国） */
const south=pid=>{ if (!shore(pid)) return false; const [a,b]=at(pid); let n=0; for (const [x,y] of [[0,34],[14,40],[26,34],[-14,40],[8,58],[24,56]]) if (!land(a+x,b+y)) n++; return n>=5&&!land(a+6,b+92)&&!land(a+22,b+118); /* 瀬戸内は除く */ };
/* 雪国（奥羽と、若狭から越後までの日本海側、信濃・飛騨の山国。太平洋側の磐城は入れない） */
const YUKI=/^(蝦夷|陸奥|陸中|陸前|岩代|.?羽[前後]|.?越[前中後]|佐渡|能登|加賀|若狭|飛騨|.?信濃|北近江|丹後|但馬|因幡|伯耆)$/, snowy=pid=>{ const v=DATA.provById[pid]; return !!v&&YUKI.test(v.kuni||v.country||v.nameJP); };
const seg=(p,a,b)=>{ const x=b[0]-a[0], y=b[1]-a[1], t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1); return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t); };
const all=st=>Object.keys(st.provinces).filter(p=>DATA.provById[p]&&st.provinces[p].owner);
const round=v=>Math.round(v*10)/10;

/* 起こす。戻り値は出来事（だれにも及ばなければ null） */
function strike(st,kind,seed){
  const K=KINDS[kind], P=all(st), me=st.playerDaimyo, e={kind,left:K.left,turn:st.turn,pids:[]};
  if (kind==='flood'){ const r=river(seed); if (!r) return null; e.river=r.i; e.at=at(seed); e.pids=P.filter(p=>{ const q=river(p); return q&&q.i===r.i&&Math.hypot(at(p)[0]-e.at[0],at(p)[1]-e.at[1])<150; }); }
  else if (kind==='erupt'){ const V=(window.SENGOKU_NETWORK&&SENGOKU_NETWORK.peaks)||[], v=V.find(x=>x.ja===seed); if (!v) return null; e.peak=v.ja; e.at=v.p.slice(); const w=[v.p[0]+34,v.p[1]-8]; /* 灰は西風で東へ流れる */ e.pids=P.filter(p=>Math.hypot(at(p)[0]-w[0],(at(p)[1]-w[1])*1.4)<K.r); }
  else if (kind==='famine'){ e.pids=seed.slice(); e.at=at(seed[0]); }
  else if (kind==='typhoon'){ e.at=at(seed); const h=-.62+(srand(st)-.5)*.5, c=Math.cos(h), n=Math.sin(h); /* 南西の海から上がり、北東へ抜ける */ e.track=[[e.at[0]-c*70,e.at[1]-n*70+26],e.at.slice(),[e.at[0]+c*150,e.at[1]+n*150],[e.at[0]+c*290,e.at[1]+n*290-24]].map(p=>p.map(v=>Math.round(v))); e.pids=P.filter(p=>Math.min(...[0,1,2].map(i=>seg(at(p),e.track[i],e.track[i+1])))<K.r); for (const o of (Array.isArray(st.omens)?st.omens:[])) if (o&&o.kind==='drought'&&Array.isArray(o.pids)) o.pids=o.pids.filter(p=>!e.pids.includes(p)); /* 雨が日照りを終わらせる */ }
  else { e.at=at(seed); e.pids=P.filter(p=>Math.hypot(at(p)[0]-e.at[0],at(p)[1]-e.at[1])<K.r&&(kind!=='catch'||shore(p))&&(kind!=='blizzard'||snowy(p))); }
  if (!e.pids.length) return null;
  const sum={}, L=(pid,k,n)=>{ if (st.provinces[pid].owner===me) sum[k]=(sum[k]||0)+n; }, treas=pid=>st.daimyo[st.provinces[pid].owner];
  const take=(pid,n)=>{ const d=treas(pid); if (!d) return; const v=round(Math.min(n,(d.rice||0)*.12)); d.rice=round((d.rice||0)-v); L(pid,'rice',-v); };
  const men=(pid,f)=>{ const p=st.provinces[pid], v=Math.round(p.soldiers*f); p.soldiers-=v; L(pid,'men',-v); }, dev=(pid,n)=>{ const p=st.provinces[pid], b=p.development||0; add(p,'development',-Math.round(n),0,100,0); L(pid,'dev',p.development-b); }, mind=(pid,n)=>{ add(st.provinces[pid],'minchu',Math.round(n),0,100,60); if (st.provinces[pid].owner===me) sum.mind=Math.round(n); };
  for (const pid of e.pids){
    const p=st.provinces[pid], d=treas(pid); if (!d) continue; const s=(.75+srand(st)*.45)*(p.owner===me?1:.8);
    if (kind==='harvest'){ const g=round((4+(p.development||0)/22)*s); d.rice=round((d.rice||0)+g); L(pid,'rice',g); mind(pid,5); delete p.lean; }
    else if (kind==='catch'){ const g=Math.round(55*s), r=round(2.5*s); d.gold+=g; d.rice=round((d.rice||0)+r); L(pid,'gold',g); L(pid,'rice',r); mind(pid,4); }
    else if (kind==='poor'){ const k=[1,.6,.3][granaryOf(p)]; take(pid,5*s*k); mind(pid,-6*k); p.lean=4; }
    else if (kind==='quake'){ const k=braceOf(p)?.4:1; dev(pid,9*s*k); men(pid,.05*s*k); mind(pid,-5*k); if (!braceOf(p)&&(p.castleLevel||1)>2&&srand(st)<.25){ p.castleLevel--; L(pid,'wall',-1); } p.shook=st.turn; }
    else if (kind==='erupt'){ dev(pid,8*s); take(pid,4*s); mind(pid,-6); }
    else if (kind==='flood'){ const k=[1,.6,.3,.06][dikeOf(p)]; dev(pid,11*s*k); men(pid,.05*s*k); take(pid,4*s*k); mind(pid,-8*k); p.flooded=st.turn; if (p.owner===me&&dikeOf(p)) (e.held=e.held||[]).push(pid); if (p.owner!==me&&dikeOf(p)<3&&srand(st)<.4) p.dike=dikeOf(p)+1; }
    else if (kind==='typhoon'){ const k=river(pid)?[1,.8,.6,.45][dikeOf(p)]:.8; dev(pid,8*s*k); men(pid,.04*s*k); take(pid,4*s*k); mind(pid,-6*k); if (river(pid)&&dikeOf(p)&&p.owner===me) (e.held=e.held||[]).push(pid); }
    else if (kind==='blizzard'){ const k=[1,.7,.4][granaryOf(p)]; dev(pid,3*s); men(pid,.06*s*k); take(pid,5*s*k); mind(pid,-6*k); }
    else if (kind==='drought'){ const k=[1,.65,.35][granaryOf(p)]*(river(pid)?.5:1); dev(pid,6*s*k); take(pid,6*s*k); mind(pid,-7*k); if (!river(pid)) p.lean=4; }
    else if (kind==='famine'){ const b=[p.soldiers,p.development||0,p.minchu??60]; hunger(st,p); L(pid,'men',p.soldiers-b[0]); L(pid,'dev',p.development-b[1]); if (p.owner===me) sum.mind=Math.min(sum.mind||0,p.minchu-b[2]); }
  }
  e.sum=sum; (Array.isArray(st.omens)?st.omens:(st.omens=[])).push(e); if (e.pids.some(p=>st.provinces[p].owner===me)&&(!st.omenAsk||KINDS[st.omenAsk.kind].good)){ st.omenAsk=e; art(kind); } return e;
}
const hunger=(st,p)=>{ const k=[1,.6,.3][granaryOf(p)]; add(p,'minchu',-Math.round(5*k),0,100,60); p.soldiers=Math.round(p.soldiers*(1-.04*k)); add(p,'development',-1,0,100,0); };
const mineOf=(st,e)=>e.pids.filter(p=>st.provinces[p]&&st.provinces[p].owner===st.playerDaimyo);
const names=(L)=>L.slice(0,3).map(castle).join('・')+(L.length>3?'ほか'+(L.length-3)+'城':'');
const SUM=[['rice','兵糧'],['gold','金'],['dev','開発'],['men','兵'],['mind','民忠'],['wall','城の格']];
const sumText=s=>SUM.filter(k=>s&&s[k[0]]).map(k=>k[1]+(s[k[0]]>0?'+':'')+(k[0]==='rice'?round(s[k[0]]):s[k[0]])).join('・')||'被害なし';
const title=e=>e.kind==='erupt'?e.peak+'の噴火':e.kind==='flood'&&window.SENGOKU_NETWORK&&SENGOKU_NETWORK.rivers[e.river]?SENGOKU_NETWORK.rivers[e.river].ja+'の洪水':KINDS[e.kind].jp;
const line=(st,e)=>{ const m=mineOf(st,e); return m.length?'【'+KINDS[e.kind].jp+'】'+(e.kind==='erupt'||e.kind==='flood'?title(e)+'。':'')+names(m)+'（'+sumText(e.sum)+'）'+(e.held?'。堤が水を抑えた':''):(e.kind==='erupt'||e.kind==='quake'||e.kind==='typhoon'?'【天変】'+(e.kind==='erupt'?e.peak+'が火を噴いた':e.kind==='typhoon'?castle(e.pids[0])+'のあたりを大きな台風が抜けた':castle(e.pids[0])+'のあたりで大きな地震があった'):''); };

/* 月ごと。まず続いている出来事を進め、そのあと季節に合ったものを起こす */
function monthly(st){
  const log=[], me=st.playerDaimyo, M=st.month, P=all(st), put=(k,s)=>{ const e=s&&strike(st,k,s); if (e){ const t=line(st,e); if (t) log.push(t); } };
  st.omens=(Array.isArray(st.omens)?st.omens:[]).filter(e=>{ if (!e||!KINDS[e.kind]||!Array.isArray(e.pids)||!Array.isArray(e.at)) return false; e.pids=e.pids.filter(p=>st.provinces[p]&&DATA.provById[p]); e.left--; if (e.left<=0||!e.pids.length) return false;
    if (e.kind==='famine'){ e.pids.forEach(p=>hunger(st,st.provinces[p])); const m=mineOf(st,e); if (m.length) log.push('【飢饉】'+names(m)+'で飢えが続いている（あと'+e.left+'月）'); } if (e.kind==='erupt'||e.kind==='drought') e.pids.forEach(p=>{ add(st.provinces[p],'development',-1,0,100,0); add(st.provinces[p],'minchu',-1,0,100,60); }); return true; });
  // 半分近くは自家の近くで起きる（遠い国の出来事ばかりでは手応えがない）
  const own=ownedProvinces(st,me).filter(p=>DATA.provById[p]), pick=f=>{ const A=(srand(st)<.42?own:P).filter(f||(()=>true)); return A.length?A[Math.floor(srand(st)*A.length)]:null; }, on=q=>srand(st)<q;
  if (M===9){ for (let i=0;i<2;i++) if (on(.6)) put('harvest',pick()); if (on(.5)) put('poor',pick(p=>!st.omens.some(e=>e.kind==='harvest'&&e.pids.includes(p)))); }
  const under=(k,p)=>st.omens.some(e=>e.kind===k&&e.pids.includes(p));
  if ([6,7,8].includes(M)&&on(.34)) put('drought',pick(p=>!river(p)&&!under('flood',p)));
  if ([6,7,8,9].includes(M)&&on(.42)) put('flood',pick(p=>river(p)&&!under('drought',p)));
  if ([8,9,10].includes(M)&&on(.36)) put('typhoon',pick(south));
  if ([12,1,2].includes(M)&&on(.32)) put('blizzard',pick(snowy));
  if ([2,3,11,12].includes(M)&&on(.34)) put('catch',pick(shore));
  if (on(.06)) put('quake',pick());
  if (on(.022)){ const V=(window.SENGOKU_NETWORK&&SENGOKU_NETWORK.peaks)||[]; if (V.length) put('erupt',V[Math.floor(srand(st)*V.length)].ja); }
  // 不作の土地は、蔵が細いと飢える
  const lean=[]; P.forEach(pid=>{ const p=st.provinces[pid], d=st.daimyo[p.owner]; if (!(p.lean>0)) return; const fresh=p.lean>=4; p.lean--; if (fresh) return; /* 凶作の月は飢えない。裁きで防ぐ間を置く */ if (p.lean<=0) delete p.lean; if (!d||st.omens.some(e=>e.kind==='famine'&&e.pids.includes(pid))) return; const eat=riceConsumptionOf(st,p.owner), thin=(d.rice||0)<eat*3; if (srand(st)<(thin?.4:.012)*[1,.5,.2][granaryOf(p)]) lean.push(pid); });
  if (lean.length){ lean.forEach(p=>delete st.provinces[p].lean); put('famine',lean); }
  return log;
}

/* 自家に及んだ出来事は、裁きを仰ぐ。ひと月遅れまでは聞く（歴史の出来事と重なった月のため） */
function ask(st){
  const e=st.omenAsk; st.omenAsk=null; if (!e||!KINDS[e.kind]||st.turn-e.turn>1) return null; const m=mineOf(st,e), K=KINDS[e.kind], me=st.playerDaimyo, d=st.daimyo[me]; if (!m.length) return null; const n=Math.min(m.length,6);
  const each=(s,f)=>m.forEach(p=>{ const q=s.provinces[p]; if (q&&q.owner===me) f(q,p); }), mind=(s,v)=>each(s,p=>add(p,'minchu',v,0,100,60)), R=round, T='【裁き】';
  const TELL={harvest:['稲穂が重く垂れ、村々から笑い声が聞こえる。','Heavy ears bow in every field.'],catch:['浜に銀の山ができた。網が破れるほどの大漁だという。','Nets come up silver and tearing.'],poor:['夏の寒さで穂が実らず、田は青いまま枯れた。備えが無ければ飢えにつながる。','A cold summer left the rice empty.'],famine:['食い扶持が尽き、村を捨てる者が出始めた。手を打つまで民も兵も減っていく。','Villages are emptying. It will worsen until you act.'],
    quake:['夜明け前、大地が突き上げた。塀が崩れ、町から土煙が上がっている。','The earth heaved before dawn.'],erupt:[(e.peak||'')+'が火を噴いた。灰が空を覆い、昼でも暗い。','Ash has turned noon to dusk.'],flood:['長雨で川があふれ、田も家も水につかった。'+(e.held?'ただ、堤のある所は水が弱まった。':'堤があれば、これほどにはならなかった。'),'The river has burst its banks.'],
    typhoon:['夜どおし風が唸り、屋根が飛び、高波が浜の小屋をさらった。'+(e.held?'堤のある川は、あふれずに持ちこたえた。':''),'The wind howled all night and the sea took the shore.'],blizzard:['三日三晩降りやまず、軒まで雪に埋もれた。道は絶え、薪も食い物も尽きかけている。','Snow to the eaves; every road is gone.'],drought:['ひと月雨が無く、田の底がひび割れた。井戸の水も細い。義倉が無ければ飢えにつながる。','No rain for a month; the paddies have cracked.']}[e.kind], WORK={typhoon:['屋根を葺き直し、道をあける','Reroof and clear the roads','飛んだ屋根を葺き直し、倒れた木をどけた'],blizzard:['雪をかき、薪と炭を配る','Dig out and hand round fuel','雪をかき分け、薪と炭を配った'],drought:['井戸を掘り、用水を引く','Dig wells and channels','井戸を掘り、遠くの川から水を引いた']}[e.kind]||['金と人手を出して立て直す','Pay for rebuilding','普請の者を送り、暮らしを立て直した'];
  let C; const gift=R(n*3), fix=60+40*n;
  if (K.good) C=[
    {jp:'祭りを開いて皆で祝う（'+fix+'貫）',en:'Hold a festival',sub:'民忠+9 / 忠誠+3',on:d.gold>=fix,effect:s=>{ s.daimyo[me].gold-=fix; mind(s,9); each(s,p=>(p.generals||[]).forEach(g=>{ const x=s.generals[g]; if (x&&x.daimyo===me) add(x,'loyalty',3,0,100,60); })); return T+'祭り囃子が夜更けまで続いた（民忠+9・忠誠+3）'; }},
    {jp:'残らず蔵へ納める',en:'Fill the storehouses',sub:'兵糧+'+R(n*2.5)+' / 民忠-3',effect:s=>{ s.daimyo[me].rice=R((s.daimyo[me].rice||0)+n*2.5); mind(s,-3); return T+'俵が天井まで積まれた（兵糧+'+R(n*2.5)+'・民忠-3）'; }},
    {jp:'余りを凶年に取り置く',en:'Lay it by for lean years',sub:'義倉+1段',on:granaryOf(st.provinces[m[0]])<2,effect:s=>{ const p=s.provinces[m[0]]; p.granary=clamp(granaryOf(p)+1,0,2); return T+castle(m[0])+'の義倉に取り置いた（義倉+1段）'; }}];
  else {
    C=[{jp:'蔵を開いて民を救う（兵糧'+gift+'）',en:'Open the granaries',sub:'民忠+12'+(e.kind==='famine'?' / 飢饉が収まる':e.kind==='poor'||e.kind==='drought'?' / 飢饉を防ぐ':''),on:(d.rice||0)>=gift,effect:s=>{ s.daimyo[me].rice=R((s.daimyo[me].rice||0)-gift); mind(s,12); each(s,p=>{ delete p.lean; }); if (e.kind==='famine'||e.kind==='poor') (s.omens||[]).forEach(o=>{ if (o.kind==='famine') o.pids=o.pids.filter(p=>!m.includes(p)); }); return T+'蔵を開き、粥を配った（民忠+12'+(e.kind==='famine'?'・飢饉が収まった':'')+'）'; }}];
    if (e.kind==='flood'){ const low=m.slice().sort((a,b)=>dikeOf(st.provinces[a])-dikeOf(st.provinces[b]))[0]; C.push({jp:'堤を築き直す（'+(fix+40)+'貫）',en:'Rebuild the levee',sub:'堤+1段 / 開発+3',on:d.gold>=fix+40&&dikeOf(st.provinces[low])<3,effect:s=>{ s.daimyo[me].gold-=fix+40; const p=s.provinces[low]; p.dike=clamp(dikeOf(p)+1,0,3); each(s,q=>add(q,'development',3,0,100,0)); return T+castle(low)+'の堤を築き直した（堤+1段・開発+3）'; }}); }
    else C.push({jp:WORK[0]+'（'+fix+'貫）',en:WORK[1],sub:'開発+7 / 民忠+4',on:d.gold>=fix,effect:s=>{ s.daimyo[me].gold-=fix; each(s,p=>{ add(p,'development',7,0,100,0); add(p,'minchu',4,0,100,60); }); return T+WORK[2]+'（開発+7・民忠+4）'; }});
    C.push({jp:'耐えてもらう',en:'Ask them to endure',sub:'費えなし / 民忠-5',effect:s=>{ mind(s,-5); return T+'手を打たなかった。民の目が冷たい（民忠-5）'; }});
  }
  return {omen:e.kind,icon:K.good?'🌾':'⚠',color:K.good?'rgba(232,192,122,0.65)':'rgba(230,130,96,0.65)',titleJP:title(e),titleEN:K.en,descJP:TELL[0]+'及んだ城: '+names(m)+'（'+sumText(e.sum)+'）',descEN:TELL[1],choices:C};
}

/* ---- 囲炉裏ばなしに加わる、備えの札 ---- */
if (window.SengokuHearth) Object.assign(SengokuHearth.KIND,{
  dike:{key:'sei',cost:120,mo:2,jp:'霞の堤',en:'The Open Levee',gain:'堤が一段高くなる（洪水と台風の被害が減る）',
    name:(st,pid)=>pid==='kai'&&st.provinces[pid]&&st.provinces[pid].owner==='takeda'?{jp:'信玄堤',en:'The Shingen Levee'}:null,
    say:c=>c+'の川は、力で押さえれば必ず破れます。わざと切れ目を入れた堤で、勢いを逃がすのです。',
    at:(st,p,pid)=>river(pid)&&dikeOf(p)<3?.8+([3,4,5,6].includes(st.month)?1.1:0)+(st.turn-(p.flooded??-99)<5?2.2:0):0,
    hit:(st,p,j)=>{ p.dike=clamp(dikeOf(p)+1,0,3); return castle(j.pid)+'の川に堤が延びた（堤+1段）'; }, miss:(st,p)=>{ add(p,'development',2,0,100,0); return '積んだ土が雨で流れ、道ならしだけが残った（開発+2）'; }},
  granary:{key:'sei',cost:90,mo:1,jp:'凶年の蔵',en:'The Lean-Year Store',gain:'義倉が一段増える（凶作・飢饉・大雪・干ばつに強くなる）',
    say:c=>'実った年にこそ、'+c+'の村ごとに籾を埋めておきましょう。飢えてから集めては遅い。',
    at:(st,p)=>granaryOf(p)<2?.5+(p.lean>0?1.6:0)+(st.month>=9&&st.month<=11?.5:0):0, hit:(st,p)=>{ p.granary=clamp(granaryOf(p)+1,0,2); return '村々に籾の蔵が建った（義倉+1段）'; }, miss:(st,p)=>{ add(p,'minchu',-2,0,100,60); return '籾の出し惜しみで揉めた（民忠-2）'; }},
  brace:{key:'tou',cost:100,mo:2,jp:'石垣の根固め',en:'Footing the Walls',gain:'地震の被害が半分以下になる',
    say:c=>c+'の石垣は裾が甘い。地が揺れてからでは間に合わぬ。栗石を詰め直したい。',
    at:(st,p)=>braceOf(p)?0:.35+(st.turn-(p.shook??-99)<8?1.8:0), hit:(st,p)=>{ p.brace=1; return '石垣の根が締まった（地震に強くなった）'; }, miss:()=>'石が足りず、裾の半分で止まった'}
});

/* ---- 地図 ---- */
const text=(ctx,s,x,y,f,c)=>{ ctx.font='700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round'; ctx.lineWidth=f*.26; ctx.strokeStyle='rgba(16,12,8,.86)'; ctx.strokeText(s,x,y); ctx.fillStyle=c; ctx.fillText(s,x,y); };
const puff=(ctx,x,y,r,c,a)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,'rgba('+c+','+a+')'); g.addColorStop(1,'rgba('+c+',0)'); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
function drawMap(ctx,scene){
  const N=window.SENGOKU_NETWORK, st=scene.state; if (!N) return 0; const m=scene._mapPx(), z=scene.cam.zoom, C=MAP.clip, still=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches), t=still?0:scene.t, S=p=>scene._worldToScreen(m.x+p[0]*m.k,m.y+p[1]*m.k), u=(()=>{ const a=S([0,0]), b=S([1,0]); return b.x-a.x; })(); let n=0;
  const inside=(s,r)=>s.x>C.x-r&&s.x<C.x+C.w+r&&s.y>C.y-r&&s.y<C.y+C.h+r; ctx.save();
  if (z>=2.6) for (const pid of all(st)){ const lv=dikeOf(st.provinces[pid]); if (!lv) continue; const r=river(pid); if (!r) continue; const P=N.rivers[r.i].p, w=clamp(u*.42,3,9), off=u*1.15+w; // 堤: 川の両岸に、切れ目を入れた土手を並べる
    for (const side of [-1,1]) for (let k=Math.max(1,r.k-lv*3);k<Math.min(P.length-1,r.k+lv*3);k+=2){ const a=S(P[k]), b=S(P[Math.min(P.length-1,k+2)]); if (!inside(a,60)) continue; const l=Math.hypot(b.x-a.x,b.y-a.y)||1, nx=-(b.y-a.y)/l*side, ny=(b.x-a.x)/l*side, q=(e,o)=>[a.x+(b.x-a.x)*e+nx*o,a.y+(b.y-a.y)*e+ny*o]; ctx.lineCap='round';
      for (const [c,g] of [['rgba(40,28,14,.8)',w+4],['#8f7446',w],['#8da553',w*.45]]){ ctx.strokeStyle=c; ctx.lineWidth=g; ctx.beginPath(); ctx.moveTo(...q(.02,off)); ctx.lineTo(...q(.80,off*1.25)); ctx.stroke(); } n++; } }
  for (const e of (Array.isArray(st.omens)?st.omens:[])){ if (!e||!KINDS[e.kind]||!e.at||!e.pids||!e.pids.length) continue; const s=S(e.at), k=e.kind;
    if (k==='flood'&&N.rivers[e.river]){ const P=N.rivers[e.river].p; ctx.lineCap='round'; ctx.lineJoin='round'; for (const [w,c] of [[5.4,'rgba(84,78,54,.30)'],[3.6,'rgba(112,102,70,.60)'],[1.5,'rgba(158,148,110,.55)']]){ ctx.strokeStyle=c; ctx.lineWidth=u*w*(1+.06*Math.sin(t*2)); ctx.beginPath(); let up=1; P.forEach(p=>{ if (Math.hypot(p[0]-e.at[0],p[1]-e.at[1])>60){ up=1; return; } const q=S(p); ctx[up?'moveTo':'lineTo'](q.x,q.y); up=0; }); ctx.stroke(); } }
    if (k==='erupt'){ if (inside(s,900)){ const g=clamp(u,2,16); for (let i=0;i<26;i++){ const v=(t*.07+i/26)%1; puff(ctx,s.x+v*v*g*46+Math.sin(i*5+t*.4)*g*2*v,s.y-g*2-Math.sqrt(v)*g*15,g*(2.6+v*9),i%3?'44,38,38':'92,82,78',(.85*(1-v)).toFixed(3)); } puff(ctx,s.x,s.y-g*1.4,g*4.2,'255,120,40',(.62+.22*Math.sin(t*5)).toFixed(3)); for (let i=0;i<9;i++){ const v=(t*.5+i/9)%1, a=(rnd(i)-.5)*2; ctx.fillStyle='rgba(255,'+(190-v*110|0)+',70,'+(1-v).toFixed(2)+')'; ctx.beginPath(); ctx.arc(s.x+a*v*g*7,s.y-g*2-(v*1.6-v*v*1.7)*g*10,g*.26+1,0,TAU); ctx.fill(); } } }
    if (k==='quake'&&inside(s,600)) for (let i=0;i<4;i++){ const v=(t*.22+i/4)%1, R=u*58*v; ctx.strokeStyle='rgba(226,204,172,'+(.34*(1-v)).toFixed(3)+')'; ctx.lineWidth=clamp(u*1.6,4,20); ctx.beginPath(); for (let a=0;a<=64;a++){ const j=a/64*TAU, w=R*(1+.05*Math.sin(j*17+i)); ctx[a?'lineTo':'moveTo'](s.x+Math.cos(j)*w,s.y+Math.sin(j)*w*.8); } ctx.stroke(); }
    if (SKIN[k]) for (const pid of (k==='quake'?[e.pids[0]]:e.pids)){ const q=k==='quake'?e.at:at(pid), c=S(q), w=u*SKIN[k]; if (!inside(c,w)) continue; const im=skin(k,q,SKIN[k]); if (!im) continue; ctx.globalAlpha=k==='catch'?.75+.25*Math.sin(t*1.7+q[0]):1; ctx.drawImage(im,c.x-w,c.y-w*MAP_VERTICAL_STRETCH,w*2,w*2*MAP_VERTICAL_STRETCH); ctx.globalAlpha=1; }
    if (k==='typhoon'&&Array.isArray(e.track)) storm(ctx,e,S,u,t,still,C);
    if (k==='blizzard') snowfall(ctx,s,u*KINDS.blizzard.r*.92,t,C);
    n++; }
  ctx.restore(); return n;
}
/* 出来事の名。城の名札より後に、城の印の下へ置く（名札に隠れない） */
function drawTitles(ctx,scene){
  const st=scene.state, m=scene._mapPx(), z=scene.cam.zoom, C=MAP.clip, used=[]; ctx.save();
  for (const e of (Array.isArray(st.omens)?st.omens:[])){ if (!e||!KINDS[e.kind]||!e.at||!e.pids||!e.pids.length) continue; const s=scene._worldToScreen(m.x+e.at[0]*m.k,m.y+e.at[1]*m.k); if (s.x<C.x-60||s.x>C.x+C.w+60||s.y<C.y-60||s.y>C.y+C.h+60) continue;
    const f=clamp(17+z*1.5,20,34), x=clamp(s.x,C.x+300,C.x+C.w-200); let y=clamp(s.y+clamp(30+z*17,52,150),C.y+40,C.y+C.h-30); while (used.some(q=>Math.abs(q[0]-x)<f*11&&Math.abs(q[1]-y)<f*1.3)) y+=f*1.4; used.push([x,y]); text(ctx,title(e)+' / '+KINDS[e.kind].en,x,y,f,KINDS[e.kind].good?'#ffe6a0':'#ffc3a6'); }
  ctx.restore(); return used;
}
/* 土地の肌: 実りの金・立ち枯れ・ひび割れた田・跳ねる魚の光。元の地図の上に、海と陸を分けて溶け込ませる（一度作って控える。1コマに一枚まで） */
const SKIN={harvest:15,poor:15,famine:15,drought:19,quake:24,catch:19}, skins=new Map(); let made=-1;
const h2=(x,y)=>{ const v=Math.sin(x*127.1+y*311.7)*43758.5453; return v-Math.floor(v); }, vn=(x,y)=>{ const i=Math.floor(x), j=Math.floor(y); let u=x-i, v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); return (h2(i,j)*(1-u)+h2(i+1,j)*u)*(1-v)+(h2(i,j+1)*(1-u)+h2(i+1,j+1)*u)*v; };
const fbm=(x,y,o)=>{ let t=0, a=.5, n=0; for (let i=0;i<o;i++){ t+=a*vn(x,y); n+=a; x=x*2.03+7.3; y=y*2.03+3.1; a*=.5; } return t/n; }, ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const crack=(x,y)=>{ const i=Math.floor(x), j=Math.floor(y); let a=9, b=9; for (let p=-1;p<2;p++) for (let q=-1;q<2;q++){ const d=Math.hypot(i+p+.12+h2(i+p,j+q)*.76-x,j+q+.12+h2(i+p+31,j+q+17)*.76-y); if (d<a){ b=a; a=d; } else if (d<b) b=d; } return b-a; };
function skin(k,q,r){
  const key=k+q.map(v=>v.toFixed(1)); if (skins.has(key)) return skins.get(key); const now=performance.now(); if (now-made<12) return null; if (skins.size>90) skins.clear();
  const n=k==='drought'||k==='quake'?224:150, c=document.createElement('canvas'); c.width=c.height=n; const x=c.getContext('2d'), I=x.createImageData(n,n), d=I.data;
  for (let j=0;j<n;j++) for (let i=0;i<n;i++){ const a=(i/n*2-1), b=(j/n*2-1), X=q[0]+a*r, Y=q[1]+b*r, R=Math.hypot(a,b)+(fbm(X*.33,Y*.33,4)-.5)*.75; let A=1-ss(.45,.95,R); if (A<=0) continue; const L=land(X,Y); A*=k==='catch'?1-L:L; if (A<=.01) continue; const f=fbm(X*1.7,Y*1.7,4), g=fbm(X*7,Y*4,3); let C, o=(j*n+i)*4;
    if (k==='harvest'){ const v=.62+.62*g; C=[214*v,170*v,74*v]; A*=.30+.55*ss(.35,.62,f); }
    else if (k==='catch'){ const v=ss(.50,.70,vn(X*4.2,Y*6.2))*ss(.34,.56,f); C=[170+84*v,214+38*v,226+20*v]; A=Math.min(1,A*1.5)*(.20+.80*v); }
    else if (k==='quake'){ const e=crack(X*.16+fbm(X*.5,Y*.5,3)*.7,Y*.16+fbm(X*.5+9,Y*.5,3)*.7), w=1-ss(.02,.05,e); C=[48,36,26]; A*=Math.max(w*.92,.42*ss(.35,.65,f)); }
    else { const dry=k==='drought', e=crack(X*(dry?.55:.75)+f*.8,Y*(dry?.62:.85)+g*.35), w=1-ss(.03,.10,e), v=.70+.5*g; C=dry?[186*v,156*v,112*v]:k==='poor'?[158*v,142*v,98*v]:[122*v,112*v,98*v]; const m=w*(dry?.95:k==='famine'?.55:.18); C=C.map((z,t)=>z*(1-m)+[44,32,22][t]*m); A*=dry?.88:.42+.42*ss(.3,.62,f); }
    d[o]=C[0]; d[o+1]=C[1]; d[o+2]=C[2]; d[o+3]=A*255; }
  x.putImageData(I,0,0); made=performance.now(); if (k!=='catch'&&!shoreMap) return c; skins.set(key,c); return c;
}
/* 台風: 空から見た渦の雲。目のまわりの壁雲と、巻きこむ腕を雲の濃淡で作り、ゆっくり左へ回しながら道筋を進める */
let eye=null;
function cloud(){
  if (eye) return eye; const n=420, c=document.createElement('canvas'); c.width=c.height=n; const x=c.getContext('2d'), I=x.createImageData(n,n), d=I.data, D=new Float32Array(n*n);
  for (let j=0;j<n;j++) for (let i=0;i<n;i++){ const a=i/n*2-1, b=j/n*2-1, R=Math.hypot(a,b); if (R>=1) continue; const w=Math.atan2(b,a)+2.7*Math.log(R+.05), X=Math.cos(w)*R, Y=Math.sin(w)*R, arm=.5+.5*Math.cos(2*w+fbm(X*3+5,Y*3,3)*2.4), f=fbm(X*7+3,Y*7+8,6), core=1-ss(.16,.46,R); D[j*n+i]=clamp((core*.85+arm*(1-ss(.35,1,R))*.95+(f-.5)*1.25-ss(.45,1,R)*.35)*ss(.035,.075,R+(f-.5)*.02),0,1.1)*(1-ss(.72,.99,R)); }
  for (let j=1;j<n-1;j++) for (let i=1;i<n-1;i++){ const o=j*n+i, v=D[o]; if (v<=.01) continue; const l=clamp((D[o]-D[o-n-1])*7+(D[o+1]-D[o-1])*-2,-1,1), g=clamp(150+82*Math.min(1,v)+58*l,70,250), k=o*4; d[k]=g*.97; d[k+1]=g*.99; d[k+2]=g*1.02; d[k+3]=ss(.04,.62,v)*242; }
  x.putImageData(I,0,0); return eye=c;
}
function storm(ctx,e,S,u,t,still,C){
  const T=e.track, v=still?.42:(t*.022+.30)%1, q=Math.min(2.999,v*3), i=q|0, f=q-i, p=S([T[i][0]+(T[i+1][0]-T[i][0])*f,T[i][1]+(T[i+1][1]-T[i][1])*f]), R=u*104, a=Math.min(1,v*7,(1-v)*7), im=cloud();
  puff(ctx,p.x+R*.12,p.y+R*.20,R*1.05,'14,22,32',(.46*a).toFixed(3)); /* 雲の落とす影 */
  ctx.save(); ctx.globalAlpha=a*.90; ctx.translate(p.x,p.y); ctx.scale(1,1.12); ctx.rotate(-t*.10); ctx.drawImage(im,-R,-R,R*2,R*2); ctx.restore();
  ctx.save(); ctx.strokeStyle='rgba(206,220,232,.30)'; ctx.lineWidth=1.4; ctx.beginPath(); for (let i=0;i<260;i++){ const w=rnd(i)*TAU, r=Math.sqrt(rnd(i+9))*R*.95, z=(rnd(i+31)+t*1.7)%1, X=p.x+Math.cos(w)*r-z*26, Y=p.y+Math.sin(w)*r*1.1+z*60; if (X<C.x||X>C.x+C.w||Y<C.y||Y>C.y+C.h) continue; ctx.moveTo(X,Y); ctx.lineTo(X-9,Y+22); } ctx.globalAlpha=a; ctx.stroke(); ctx.restore();
}
/* 大雪: 地吹雪の幕と、風に流れる雪 */
function snowfall(ctx,s,R,t,C){
  for (let i=0;i<16;i++){ const w=rnd(i+3)*TAU, r=Math.sqrt(rnd(i+7))*R*.72; puff(ctx,s.x+Math.cos(w)*r+Math.sin(t*.25+i)*R*.05,s.y+Math.sin(w)*r*1.25,R*(.30+.22*rnd(i+1)),'226,233,243',.36); }
  ctx.fillStyle='rgba(250,252,255,.9)'; ctx.beginPath(); for (let i=0;i<620;i++){ const w=rnd(i)*TAU, r=Math.sqrt(rnd(i+5))*R, z=(rnd(i+11)+t*(.16+.12*rnd(i+2)))%1, X=s.x+Math.cos(w)*r+(z-.5)*120, Y=s.y+Math.sin(w)*r*1.25+(z-.5)*170, q=1+rnd(i+4)*1.9; if (X<C.x||X>C.x+C.w||Y<C.y||Y>C.y+C.h) continue; ctx.moveTo(X+q,Y); ctx.arc(X,Y,q,0,TAU); } ctx.fill();
}

/* ---- 絵巻の絵 ---- 写実の風景画に天災を重ねて焼いた絵（scripts/bake-sengoku-omen.py）。出来事が自家に及んだ時点で読み始める */
const art=kind=>window.SengokuBounty?SengokuBounty.scene('omen-'+kind):null;
function drawArt(kind,ctx,x,y,w,h){ const i=art(kind); if (i){ const k=Math.max(w/i.naturalWidth,h/i.naturalHeight), a=w/k, b=h/k; ctx.drawImage(i,(i.naturalWidth-a)/2,(i.naturalHeight-b)/2,a,b,x,y,w,h); } else { const g=ctx.createLinearGradient(0,y,0,y+h); g.addColorStop(0,'#262a30'); g.addColorStop(1,'#5a5148'); ctx.fillStyle=g; ctx.fillRect(x,y,w,h); } }
window.SengokuOmen={KINDS,strike,monthly,ask,river,shore,south,snowy,cloud,skins,dikeOf,granaryOf,braceOf,title,line,mineOf,drawMap,drawTitles,drawArt,at};
})();
