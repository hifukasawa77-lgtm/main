/* 戦国風雲記の「町」と「関所」。
   町   … 城下町・寺内町・門前町・港町（TOWNS。1行1町）。町を治める城 pid の主に、三か月ごとに実入りが入る（他家も同じ）。
   関所 … 城ごとに一つ。史実の関所（SITES）は初めからあり、ほかの自家の城には築ける。
          忍びや間者を取り押さえるが、人の往来が減り、町の実入り・城の収入・民忠が下がる。
   間者 … 敵対する他家が忍びを放ってくる。関所があれば捕らえやすい。
   x,y は元の地図絵（1672×941）の画素（城下町は城の足もとに自動で付くので、x,y は控え）。関所の状態は province.gate（1=開設中 0=閉鎖中 無し=史実の関所だけ開設中）と gateUntil。
   どちらも無くても動く＝古い記録もそのまま読める。絵は scripts/bake-sengoku-towns.py で焼く。 */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), S='siro_ichi_';
// id, 種類, 名, 英名, 格(1〜3), x, y, 治める城, 由来, 置き換える既存の拠点（同じ町を二重に描かない）
const TOWNS=[
  ['odawara','castle','小田原','Odawara',3,1232.5,611,'sagami','北条氏の城下。東西から職人と商人が集まり、町ごと囲む大きな備えで知られた'],
  ['sunpu','castle','駿府','Sunpu',2,1125,617.5,'suruga','今川氏の館の町。都から公家が下り、連歌や蹴鞠が盛んだった'],
  ['kofu','castle','甲府','Kofu',2,1170.3,546.3,'kai','躑躅ヶ崎館の前に、武田氏が家臣の屋敷と市を集めて開いた町'],
  ['kiyosu','castle','清洲','Kiyosu',2,928.2,557.9,'owari','尾張のまん中にあり、街道と川の便に恵まれた町'],
  ['inokuchi','castle','井ノ口','Inokuchi',2,930.8,533.3,'mino','稲葉山のふもとの町。のちに岐阜と呼ばれ、楽市でにぎわった'],
  ['ichijodani','castle','一乗谷','Ichijodani',3,904.9,459.5,'echizen','朝倉氏が谷あいに築いた町。都の文化が花ひらき、北の京とたたえられた'],
  ['kasugayama','castle','春日山','Kasugayama',2,1125,389.6,'echigo','長尾・上杉氏の山城のふもと。湊も近く、青苧の商いで栄えた'],
  ['yamaguchi','castle','山口','Yamaguchi',3,317.2,569.6,'suo','大内氏が都にならって造った町。大陸との交易で富み、西の京と呼ばれた'],
  ['funai','castle','府内','Funai',2,293.9,679.6,'bungo','大友氏の町。南蛮船が訪れ、病院や教会も建った'],
  ['kagoshima','castle','鹿児島','Kagoshima',2,116.5,837.6,'satsuma','島津氏の内城の町。ザビエルが初めて上陸した地'],
  ['kyo','castle','京','Kyoto',3,806.2,563.9,'yamashiro','碁盤の目に通りが走る千年の都。町衆が家並みを守り、祇園の祭と西陣の織物でにぎわう'],
  ['ishiyama','jinai','石山本願寺','Ishiyama Hongan-ji',3,748.8,603.2,'custom_castle_ishiyama_gobo','本願寺を囲んで栄えた寺内町。堀と土居をめぐらせ、守りも固い'],
  ['imai','jinai','今井','Imai',2,783.8,627.8,'custom_castle_tsutsui','称念寺を中心にした町。環濠をめぐらせ、大和の金は今井に七分と言われた'],
  ['tondabayashi','jinai','富田林','Tondabayashi',1,756.4,629,'takaya_kawachi','興正寺別院の寺内町。年寄衆が町を治め、酒と木綿の商いで伸びた'],
  ['yamada','monzen','宇治・山田','Uji-Yamada',3,906.2,646.4,'ise','伊勢神宮の門前。御師が宿を営み、諸国から参宮の人が絶えない'],
  ['sakamoto','monzen','坂本','Sakamoto',2,830.3,553.9,'omi','比叡山のふもと、琵琶湖の湊をかねた門前町。馬借が米を都へ運ぶ'],
  ['nagano','monzen','長野','Nagano',2,1131.3,429.9,'shinano','善光寺の門前。宗派を問わず、信濃の山道を越えて人が集まる'],
  ['nara','monzen','奈良','Nara',2,800.6,615.6,'yamato','興福寺と東大寺、春日の社の門前。墨・酒・甲冑の職人が多い'],
  ['sakai','port','堺','Sakai',3,735.9,614.9,'izumi','会合衆が治める自由の町。南蛮貿易と鉄砲、茶の湯の中心','sakai_port_town'],
  ['hakata','port','博多','Hakata',3,163.9,614.4,'chikuzen','大陸へ開いた古い湊。年行司と呼ばれる豪商が町を動かす','hakata_port'],
  ['kuwana','port','桑名','Kuwana',2,905,590,'siro_ichi_9577_5cf6_57ce','木曽三川の河口の湊。材木と米が集まり、十楽の津と呼ばれた'],
  ['ominato','port','大湊','Ominato',2,901.4,638.5,'shima','伊勢神宮の外港。東国へ向かう船が、ここで風を待つ'],
  ['obama','port','小浜','Obama',2,835.4,502,'nochiseyama_wakasa','若狭の海の幸と、日本海の荷を都へ送る湊'],
  ['tsuruga','port','敦賀','Tsuruga',2,856.5,487,'siro_ichi_91d1_30b1_5d0e_57ce','北国の米と昆布が着き、山を越えて琵琶湖へ渡る','tsuruga_port'],
  ['hyogo','port','兵庫','Hyogo',2,704.5,593.3,'siro_ichi_6709_5ca1_57ce','古くは大輪田泊。瀬戸内を上る船が、都の手前で荷を下ろす','hyogo_tsu'],
  ['onomichi','port','尾道','Onomichi',1,486.4,577.2,'custom_castle_takayama_aki','山と海にはさまれた湊。備後の年貢米と塩の積み出しで栄えた'],
  ['tomo','port','鞆の浦','Tomonoura',2,502.9,585.7,'bingo','瀬戸内の潮が出会う所。船はここで潮の変わりを待つ','tomo_no_tsu'],
  ['hirado','port','平戸','Hirado',2,78.7,621.8,'hirado_hizen','松浦氏の湊。唐船と南蛮船が入り、珍しい品が並ぶ'],
  ['niigata','port','新潟湊','Niigata',2,1237.5,334.4,'kita_echigo','信濃川と阿賀野川の河口の湊。越後の米と青苧が、ここから海へ出る'],
  ['naoetsu','port','直江津湊','Naoetsu',3,1134.2,379.6,'echigo','関川の河口、越後府中の湊。三津七湊のひとつで、青苧と米を積む船が上方へ上り、上杉氏の台所を支えた'],
  ['tosa','port','十三湊','Tosaminato',2,1410.2,42.7,'tsugaru','津軽の十三湖に開いた湊。安東氏が蝦夷地や大陸との交易で栄えさせた'],
  ['mikuni','port','三国湊','Mikuni',2,886.5,440.5,'echizen','九頭竜川の河口の湊。越前の紙や絹を積み、日本海の船が寄る'],
  ['mihonoseki','port','美保関湊','Mihonoseki',2,511.4,454.9,'izumo','島根半島の東の端の湊。鉄を積む船が集まり、尼子氏が関銭を取り立てた'],
  ['nakaminato','port','那珂湊','Nakaminato',2,1428.2,507.4,'hitachi','那珂川の河口の湊。奥州の荷がここで川船に積み替えられ、関東の内へ運ばれた'],
  ['choshi','port','銚子湊','Choshi',1,1458.1,584,'sakura_shimousa','利根の流れが海へ出る東の端の湊。荒い海を越えてきた船が、ここで息をつく'],
  ['tateyama','port','館山湊','Tateyama',1,1317.6,650.9,'awa_kanto','波の静かな鏡ヶ浦の湊。里見氏の水軍と漁の船が、江戸の内海の入口をにらむ'],
  ['shinagawa','port','品川湊','Shinagawa',2,1317.7,587.7,'musashi','江戸の内海の湊。伊勢や紀伊から来た船が着き、有徳人と呼ばれた商人が寺を建てた'],
  ['shimoda','port','下田湊','Shimoda',1,1197.1,672.6,'izu','伊豆の南の端の湊。東国と上方を行き来する船が、ここで風を待つ'],
  ['tsushima','port','津島湊','Tsushima',3,916.1,579.8,'owari','津島神社の門前で栄えた湊。伊勢の海と尾張を結ぶ商いが、織田氏の台所を支えた'],
  ['shingu','port','新宮湊','Shingu',1,787.2,734.3,'shingu_kii','熊野川の河口の湊。筏で下ってきた熊野の材木を、船に積んで諸国へ送る'],
  ['osaka','port','大坂湊','Osaka',2,737.8,600.8,'custom_castle_ishiyama_gobo','淀川の河口の湊。古くは渡辺津と呼ばれ、都へ上る川船と瀬戸内の船が出会う'],
  ['shimonoseki','port','下関湊','Shimonoseki',2,254.7,585.1,'nagato','古くは赤間関。潮の速い海峡の湊で、日本海と瀬戸内を行き来する船がみな通る'],
  ['nagasaki','port','長崎湊','Nagasaki',2,85.7,707.7,'omura_hizen','深い入り江の湊。元亀の頃に大村純忠が開き、南蛮船の来る町として栄えていく'],
  ['aburatsu','port','油津湊','Aburatsu',1,208,870.6,'hyuga','日向の南の湊。飫肥の杉を積み出し、琉球や明へ向かう船も寄る']
].map(a=>({id:a[0],kind:a[1],jp:a[2],en:a[3],rank:a[4],x:a[5],y:a[6],pid:a[7],tip:a[8],covers:a[9]||null}));
// 史実の関所: 城, 名, 英名, x, y
const SITES={}; [
  ['sagami','箱根関','Hakone',1211.8,621],['custom_castle_shirakawa','白河関','Shirakawa',1365,435.4],['iinodaira_mutsu','勿来関','Nakoso',1447.6,456.5],['kozuke','碓氷関','Usui',1182.2,480.7],
  ['siro_ichi_6728_66fd_798f_5cf6_57ce','木曽福島関','Kiso-Fukushima',1055,515.5],['siro_ichi_5927_57a3_57ce','不破関','Fuwa',894.1,541],['siro_ichi_6c34_53e3_57ce','鈴鹿関','Suzuka',872.2,593.1],
  ['yamashiro','逢坂関','Osaka Barrier',823.3,569.3],['siro_ichi_5927_8056_5bfa_57ce','安宅関','Ataka',931.3,421.1],['totomi','今切関','Imagire',1006.4,635.7]
].forEach(a=>{ SITES[a[0]]={jp:a[1],en:a[2],x:a[3],y:a[4]}; });
const KIND={
  castle:{jp:'城下町',en:'Castle town',col:'#ffd99a',good:'金と、城下開発'}, jinai:{jp:'寺内町',en:'Temple-enclosed town',col:'#d9c2f2',good:'金と、加勢の兵'},
  monzen:{jp:'門前町',en:'Pilgrimage town',col:'#f5b7a8',good:'金と、民忠'}, port:{jp:'港町',en:'Port town',col:'#a9dcf0',good:'金と、兵糧'},
  market:{jp:'市町',en:'Market town',col:'#ffe08a',good:'多くの金'} /* 街づくり（SengokuBuild）だけでできる町 */
};
const EVERY=3, GATE_COST=150, TOLL=12, LOCK=3, FLOW_CASTLE=.92, FLOW_TOWN=.6, FLOW_NEAR=.9;
const byId=Object.fromEntries(TOWNS.map(t=>[t.id,t])), covered=new Set(TOWNS.map(t=>t.covers).filter(Boolean)), covers=id=>covered.has(id);
const castle=pid=>castleNameForProvince(DATA.provById[pid]), ok=(st,pid)=>!!(DATA.provById[pid]&&st.provinces[pid]);
const pay=st=>(st.month||1)%EVERY===0, nextPay=st=>{ let m=st.month||1; do m=m%12+1; while (m%EVERY); return m; };

/* ---- 関所 ---- */
const built=(st,pid)=>{ const p=st.provinces[pid]; return !!p&&(p.gate===0||p.gate===1||!!SITES[pid]); };
function ownGate(st,pid){ const p=st.provinces[pid]; if (!p) return false; return p.gate===1||(p.gate!==0&&!!SITES[pid]); }
// 自分で引いた街道に置いた関所（関所配置）も、道の端の城を守る
function roadGate(st,pid){ return CUSTOM_CHECKPOINTS.some(c=>{ if (c.ownerId!==st.provinces[pid].owner) return false; const r=CUSTOM_ROADS.find(v=>v.id===c.roadId); return !!r&&[r.a,r.b].some(e=>e&&e.type==='castle'&&e.id===pid); }); }
const gateAt=(st,pid)=>ok(st,pid)&&(ownGate(st,pid)||roadGate(st,pid));
const besideGate=(st,pid)=>neighborsOf(pid).some(n=>ok(st,n)&&st.provinces[n].owner===st.provinces[pid].owner&&gateAt(st,n));
const locked=(st,pid)=>Math.max(0,(+st.provinces[pid].gateUntil||0)-st.turn);
const gateName=pid=>SITES[pid]?SITES[pid].jp:castle(pid)+'の関所';
function setGate(st,pid){ // 築く／閉じる／開く。戻り値: 'built'|'closed'|'opened'|null
  const p=st.provinces[pid], d=st.daimyo[st.playerDaimyo]; if (!ok(st,pid)||p.owner!==st.playerDaimyo||locked(st,pid)>0) return null;
  let r; if (!built(st,pid)){ if (d.gold<GATE_COST) return null; d.gold-=GATE_COST; p.gate=1; r='built'; } else if (ownGate(st,pid)){ p.gate=0; r='closed'; } else { p.gate=1; r='opened'; }
  p.gateUntil=st.turn+LOCK; return r;
}
/* 往来の量（1＝妨げなし）。城の収入に掛ける */
const flow=(st,pid)=>gateAt(st,pid)?FLOW_CASTLE:1;
const toll=(st,pid)=>ownGate(st,pid)?TOLL:0;
/* 忍び・調略の成功率に掛ける。関所のある城はもちろん、隣の関所も通り道をふさぐ */
const sneak=(st,pid)=>gateAt(st,pid)?.55:besideGate(st,pid)?.8:1;

/* ---- 町の実入り ---- */
const townFlow=(st,t)=>Math.max(.4,(gateAt(st,t.pid)?FLOW_TOWN:1)*(besideGate(st,t.pid)?FLOW_NEAR:1));
function yieldOf(st,t){
  const f=townFlow(st,t), g=[0,90,140,200][t.rank];
  return t.kind==='market'?{gold:Math.round(g*1.4*f)}:t.kind==='castle'?{gold:Math.round(g*f),dev:1}:t.kind==='jinai'?{gold:Math.round(g*.8*f),men:Math.round(60*t.rank*f)}:t.kind==='monzen'?{gold:Math.round(g*.7*f),minchu:2+t.rank}:{gold:Math.round(g*1.2*f),rice:Math.round(t.rank*f*10)/10};
}
const yieldText=y=>[y.gold&&'金+'+y.gold+'貫',y.dev&&'開発+'+y.dev,y.men&&'兵+'+y.men,y.minchu&&'民忠+'+y.minchu,y.rice&&'兵糧+'+y.rice+'千石'].filter(Boolean).join('・');
function monthly(st,isFoe){
  const log=[], me=st.playerDaimyo, got=[];
  if (pay(st)) for (const t of TOWNS){
    if (!ok(st,t.pid)) continue; const p=st.provinces[t.pid], d=p.owner&&st.daimyo[p.owner]; if (!d||!d.alive) continue; const y=yieldOf(st,t);
    d.gold+=y.gold; if (y.rice) d.rice=Math.round(((d.rice||0)+y.rice)*10)/10; if (y.men) p.soldiers+=y.men; if (y.minchu) p.minchu=clamp((p.minchu??60)+y.minchu,0,100); if (y.dev) p.development=Math.max(p.development||0,Math.min(95,(p.development||0)+y.dev));
    if (p.owner===me) got.push([t,y]);
  }
  if (got.length>3){ const s=(k)=>got.reduce((a,g)=>a+(g[1][k]||0),0); log.push('【町】'+got.slice(0,2).map(g=>g[0].jp).join('・')+'など'+got.length+'の町から実入り（'+yieldText({gold:s('gold'),rice:Math.round(s('rice')*10)/10,men:s('men')})+'）'); }
  else got.forEach(([t,y])=>log.push('【町】'+kindOf(t).jp+'・'+t.jp+'から実入り（'+yieldText(y)+'）'));
  Object.keys(st.provinces).forEach(pid=>{ const p=st.provinces[pid]; if (p.owner&&ownGate(st,pid)) p.minchu=clamp((p.minchu??60)-1,0,100); });
  return log.concat(spies(st,isFoe));
}
/* ---- 他家の間者 ---- 開いて半年は来ない。月に最大ひと組 */
const SPY_RATE=.16, SPY_FROM=6, catchRate=(st,pid)=>Math.min(.9,(gateAt(st,pid)?.75:besideGate(st,pid)?.4:.15)+((+st.provinces[pid].watchUntil||0)>st.turn?.35:0)); // watchUntil=鷹狩りで置いた見張り
function spies(st,isFoe){
  const me=st.playerDaimyo, D=st.daimyo[me]; if (st.turn<SPY_FROM||!isFoe||srand(st)>=SPY_RATE) return [];
  const aims=[]; ownedProvinces(st,me).forEach(pid=>{ const foes=[...new Set(neighborsOf(pid).map(n=>st.provinces[n]&&st.provinces[n].owner))].filter(o=>o&&o!==me&&st.daimyo[o]&&st.daimyo[o].alive&&isFoe(o)); foes.forEach(o=>aims.push([pid,o])); });
  if (!aims.length) return []; const [pid,foe]=aims[Math.floor(srand(st)*aims.length)], p=st.provinces[pid], who=(daimyoDef(st,foe)||{}).nameJP||foe, F=st.daimyo[foe];
  if (srand(st)<catchRate(st,pid)){
    D.prestige=Math.min(300,(D.prestige??5)+1);
    return ['【関所】'+(gateAt(st,pid)?(ownGate(st,pid)?gateName(pid):castle(pid)+'の関所'):castle(pid))+'で'+who+'家の間者を取り押さえた（威信+1）。懐の密書によれば、'+who+'家の金は'+Math.round(F.gold||0)+'貫、兵糧は'+Math.round(F.rice||0)+'千石'];
  }
  const gens=(p.generals||[]).filter(g=>{ const v=st.generals[g], d=daimyoDef(st,me); return v&&v.alive&&!(d&&d.lord===g); }), kinds=['rumor']; if ((D.rice||0)>=10) kinds.push('arson'); if (D.gold>=100) kinds.push('theft'); if (gens.length) kinds.push('lure');
  const k=kinds[Math.floor(srand(st)*kinds.length)], head='【間者】'+who+'家の忍びが'+castle(pid)+'に入り込み、';
  if (k==='arson'){ const n=Math.round(Math.min(30,D.rice*.06)*10)/10; D.rice=Math.round((D.rice-n)*10)/10; return [head+'兵糧蔵に火を放った（兵糧-'+n+'千石）']; }
  if (k==='theft'){ const n=Math.round(Math.min(150,D.gold*.05)); D.gold-=n; return [head+'金蔵から盗み出した（金-'+n+'貫）']; }
  if (k==='lure'){ const g=gens[Math.floor(srand(st)*gens.length)], v=st.generals[g]; v.loyalty=clamp((v.loyalty??60)-7,0,100); return [head+DATA.genById[g].nameJP+'に甘い言葉をささやいた（忠誠-7）']; }
  p.minchu=clamp((p.minchu??60)-5,0,100); return [head+'悪い噂を流した（民忠-5）'];
}

/* ---- 絵 ---- */
const made=t=>t.kind==='port'&&/^made_/.test(t.id) /* 普請でつくった湊（向きが選べる絵） */, artOf=t=>t.kind==='castle'?'castle:'+t.id:t.kind==='monzen'&&!/^made_/.test(t.id)?'monzen:machi' /* 寺社は地図の印が別に立つので、町の絵には描かない */:t.id==='ishiyama'?'jinai:machi':t.kind==='port'?SengokuBuild.townKey('port',facing(t)):t.kind, turnedTo={};
/* 湊の海の向き。つくった湊は選んだ向き、はじめからある湊は、岸へ寄せた所から見て海の広い側 */
function facing(t){ if (made(t)) return SengokuBuild.portDir(t); const k=t.id+','+t.x+','+t.y; if (k in turnedTo) return turnedTo[k]; if (!ASSETS.img.mapLayerField) return 0; const p=quayOf(t), base=SengokuBuild.seaDir(p.x,p.y); let best=base, top=-1;
  for (let d=0;d<8;d++){ const a=d*Math.PI/4; let v=.35*Math.cos(a-base*Math.PI/4); for (let r=2;r<=7;r++) if (SengokuBuild.coast(p.x+Math.sin(a)*r,p.y+Math.cos(a)*r/MAP_VERTICAL_STRETCH)<0) v+=1/r; if (v>top){ top=v; best=d; } } return turnedTo[k]=best; }
/* 町と関所の絵。写実的な建物を切り抜いて組んだ一枚絵（assets/sengoku/gpt/towns/）。届くまでは名札だけを出す。
   地図では小さく見せるので、半分ずつ縮めた控えから近い大きさを選ぶ（いきなり縮めると瓦がざらつく） */
const ART_DIR='assets/sengoku/gpt/towns/', FILE={jinai:'jinai',monzen:'monzen','monzen:machi':'monzen-machi','jinai:machi':'jinai-machi',market:'market',smith:'smith',gate:'gate','gate:shut':'gate-shut'}, photos={}; for (let d=0;d<8;d++) FILE['port-'+d]='port-'+d; TOWNS.forEach(t=>{ if (t.kind==='castle') FILE['castle:'+t.id]='castle-'+t.id; });
function photo(key,w){
  let p=photos[key]; if (!p){ const im=new Image(); p=photos[key]={im,mip:null}; im.src=ART_DIR+FILE[key]+'.webp'+(key==='castle:kyo'?'?v=2':''); } if (!p.im.complete||!p.im.naturalWidth) return null;
  if (!p.mip){ p.mip=[p.im]; let a=p.im, n=p.im.naturalWidth, h=p.im.naturalHeight; while (n>120){ n=Math.round(n/2); h=Math.round(h/2); const c=document.createElement('canvas'); c.width=n; c.height=h; const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(a,0,0,n,h); p.mip.push(a=c); } }
  let i=0; while (i+1<p.mip.length&&p.mip[i+1].width>=w) i++; return p.mip[i];
}
function drawArt(ctx,key,x,y,w){ const m=ctx.getTransform(), c=SengokuSnow.img(photo(key,w*Math.hypot(m.a,m.b))); if (!c) return; const h=w*(c.naturalHeight||c.height)/(c.naturalWidth||c.width); ctx.drawImage(c,x-w/2,y-h/2,w,h); }

/* ---- 地図 ---- 城下町と湊は270%から、寺内町・門前町・関所は、ほかの拠点と同じ150%から見せる。名は200%から */
const TOWN_PCT=270, near=z=>z>=zoomFromPct(TOWN_PCT)-1e-6, late=t=>t.kind==='castle'||t.kind==='port';
/* 施設の印の湊（気仙沼湊・柏崎湊など）も、町と同じ絵を海へ向けて描く。位置の編集中は隠さない */
const harbor=m=>m.kind==='port'||m.kind==='tsu', hides=(scene,m)=>harbor(m)&&!near(scene.cam.zoom)&&!scene.religiousEdit;
function harborTown(scene,m){ const q=scene._mapPx(), p=resourceMarkerPoint(m); return {id:m.id,kind:'port',x:(p[0]-q.x)/q.k,y:(p[1]-q.y)/q.k}; }
/* 施設の印を描く・押す・名札を添える所（日本地図の座標）。湊は岸へ寄せた絵の所、ほかと位置の編集中は記録のまま */
function markerAt(scene,m){ if (!harbor(m)||scene.religiousEdit) return resourceMarkerPoint(m); const q=scene._mapPx(), p=quayOf(harborTown(scene,m)); return [q.x+p.x*q.k,q.y+p.y*q.k]; }
const SIZE=15, GSIZE=9.5, NAME_PCT=200, shown=z=>z>=MAP_FORCE_FACILITY_ZOOM_THRESHOLD-1e-6;
const spots={};
/* 関所の置き場所。史実の関所は表のとおり。ほかは城の近くの街道の上（無ければ城の脇） */
function gateSpot(scene,pid){
  if (SITES[pid]) return SITES[pid]; if (spots[pid]) return spots[pid]; const c=scene._castlePx(pid); let best=null;
  for (const r of ((window.SENGOKU_NETWORK||{}).roads||[])) if (r.k!==9) for (const q of r.p){ const d=Math.hypot(q[0]-c[0],q[1]-c[1]); if (d<12||d>24) continue; const v=Math.abs(d-15)+(q[1]>c[1]&&Math.abs(q[0]-c[0])<9?8:0); if (!best||v<best.v) best={v,x:q[0],y:q[1]}; }
  return spots[pid]=best||{x:c[0]+11,y:c[1]-7};
}
/* 城下町は、街道の左右に並ぶ町家のまん中（sengoku-hamlets.js の townOf。城の位置を変えると町もついてくる）。京と、街道から外れた城下は一枚絵 */
const rows=(scene,t)=>t.kind==='castle'&&t.id!=='kyo'&&SengokuHamlets.townOf(scene,t.pid).mode!=='big', CSIZE=26, KYO=22, KYO_FOOT=[-.05,-.46] /* 町のまん中の空き地が、御所の絵の所へ来るように */, sizeOf=t=>t.id==='kyo'?KYO:t.kind==='port'?SengokuBuild.PORT_W /* 湊・水軍の印や、つくった湊と同じ大きさ */:SIZE, kindOf=t=>t.id==='kyo'?{...KIND.castle,jp:'都の町',en:'The capital'}:KIND[t.kind];
/* 湊は波打ち際へ寄せて描く（置き場所の記録は変えない）。海陸の地図が届くまでは元の所 */
const quay={}; function quayOf(t){ const k=t.id+','+t.x+','+t.y; if (quay[k]) return quay[k]; if (!ASSETS.img.mapLayerField) return t; let ship=null,m=16; for (const l of (window.SENGOKU_NETWORK||{}).sea||[]) for (const q of l.ports||[]){ const c=l.p[q[1]], d=c?Math.hypot(c[0]-t.x,c[1]-t.y):99; if (d<m){ m=d; ship=c; } } const p=SengokuBuild.shore({town:'port'},t.x,t.y,ship); return quay[k]={x:p[0],y:p[1]}; }
function spotOf(scene,t){ if (t.kind==='port') return made(t)?t:quayOf(t); if (t.kind!=='castle'&&t.id!=='ishiyama') return t; const c=scene._castlePx(t.pid); if (t.id==='ishiyama') return {x:c[0],y:c[1]+.77}; /* 御坊を囲む寺内町。まん中の空き地へ、城の印（寺）が立つ */ if (t.id==='kyo') return {x:c[0]+KYO_FOOT[0],y:c[1]+KYO_FOOT[1]}; const h=SengokuHamlets.townOf(scene,t.pid); return {x:h.x,y:h.y,ry:h.ry}; }
const whereTown=(scene,t)=>where(scene,spotOf(scene,t),t.kind==='castle'&&t.id!=='kyo'&&!rows(scene,t)?CSIZE:sizeOf(t));
function where(scene,o,size){ const q=scene._mapPx(), s=scene._worldToScreen(q.x+o.x*q.k,q.y+o.y*q.k); s.w=size*q.k*scene.cam.zoom; return s; }
const snowAt=(scene,s)=>{ const p=scene._screenToWorld(s.x,s.y); SengokuSnow.atWorld(scene,p.x,p.y); };
const seen=s=>{ const C=MAP.clip; return s.x>C.x-s.w&&s.x<C.x+C.w+s.w&&s.y>C.y-s.w&&s.y<C.y+C.h+s.w; };
function label(ctx,z,txt,x,y,col){ const f=clamp(10+z*.75,16,24); ctx.font='700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineWidth=f*.24; ctx.lineJoin='round'; ctx.strokeStyle='rgba(16,14,8,.85)'; ctx.strokeText(txt,x,y); ctx.fillStyle=col; ctx.fillText(txt,x,y); }
function gatesOn(st){ return Object.keys(st.provinces).filter(pid=>DATA.provById[pid]&&built(st,pid)); }
function drawMap(ctx,scene){
  const z=scene.cam.zoom; if (!shown(z)) return 0; const st=scene.state, me=st.playerDaimyo, named=z>=zoomFromPct(NAME_PCT)-1e-6; let n=0; ctx.save();
  for (const t of TOWNS){ if (!ok(st,t.pid)||(late(t)&&!near(z))) continue; const s=whereTown(scene,t); if (!seen(s)) continue; n++; if (!rows(scene,t)){ snowAt(scene,s); drawArt(ctx,artOf(t),s.x,s.y,s.w); SengokuSnow.off(); } if (named) label(ctx,z,t.jp,s.x,rows(scene,t)?s.y+s.w/SIZE*(SengokuHamlets.townOf(scene,t.pid).mode==='cross'?-spotOf(scene,t).ry*MAP_VERTICAL_STRETCH-2.2 /* 城が左下にある春日山は、名を町の上へ */:spotOf(scene,t).ry*MAP_VERTICAL_STRETCH+1.1):s.y+s.w*(t.kind==='castle'?.36:.37),st.provinces[t.pid].owner===me?KIND[t.kind].col:'#e9e4d4'); }
  for (const m of RESOURCE_MARKERS){ if (!harbor(m)||isMarkerDeleted(m.id)||covers(m.id)||hides(scene,m)) continue; const t=harborTown(scene,m), s=whereTown(scene,t); if (!seen(s)) continue; n++; snowAt(scene,s); drawArt(ctx,artOf(t),s.x,s.y,s.w); SengokuSnow.off(); }
  for (const m of smiths()){ const s=where(scene,smithSpot(scene,m),SMSIZE); if (!seen(s)) continue; n++; snowAt(scene,s); drawArt(ctx,'smith',s.x,s.y,s.w); SengokuSnow.off(); }
  for (const pid of gatesOn(st)){ const s=where(scene,gateSpot(scene,pid),GSIZE); if (!seen(s)) continue; n++; const on=ownGate(st,pid); snowAt(scene,s); drawArt(ctx,on?'gate':'gate:shut',s.x,s.y,s.w); SengokuSnow.off(); if (named) label(ctx,z*.8,SITES[pid]?SITES[pid].jp:'関所',s.x,s.y+s.w*.4,st.provinces[pid].owner===me?(on?'#ffe9b4':'#b9b3a0'):'#e9e4d4'); }
  ctx.restore(); return n;
}
/* 鉄砲鍛冶（国友・雑賀）は鍛冶町として描く。名札と押したときの窓は、これまでの拠点のまま */
const SMSIZE=15, smiths=()=>RESOURCE_MARKERS.filter(m=>m.kind==='gunsmith'&&!isMarkerDeleted(m.id)), artReady=k=>!!photo(k,100);
function smithSpot(scene,m){ const q=scene._mapPx(), p=resourceMarkerPoint(m); return {x:(p[0]-q.x)/q.k,y:(p[1]-q.y)/q.k+1.6}; }
function pick(scene,x,y){
  if (!shown(scene.cam.zoom)||!pointInRect({x,y},MAP.clip)) return null; const st=scene.state, hit=(s)=>Math.abs(x-s.x)<Math.max(20,s.w*.42)&&Math.abs(y-s.y)<Math.max(16,s.w*.32), far=s=>Math.hypot(x-s.x,y-s.y); let best=null;
  const see=(s,o)=>{ if (hit(s)&&(!best||far(s)<best.d)) best={d:far(s),o}; }, q=scene._mapPx(), k=q.k*scene.cam.zoom, w=scene._screenToWorld(x,y), mx=(w.x-q.x)/q.k, my=(w.y-q.y)/q.k;
  /* 街道に沿った城下町は、並んだ町家のどれを押しても開く */
  const row=t=>{ let m=99; for (const h of SengokuHamlets.townOf(scene,t.pid).h) m=Math.min(m,Math.hypot(h[0]-mx,(h[1]-my)*MAP_VERTICAL_STRETCH)); if (m*k<Math.max(14,k*1.1)&&(!best||m*k<best.d)) best={d:m*k,o:{town:t,pid:t.pid}}; }; TOWNS.forEach(t=>{ if (late(t)&&!near(scene.cam.zoom)) return; if (ok(st,t.pid)&&rows(scene,t)) row(t); else if (ok(st,t.pid)) see(whereTown(scene,t),{town:t,pid:t.pid}); }); gatesOn(st).forEach(pid=>see(where(scene,gateSpot(scene,pid),GSIZE),{gate:true,pid})); if (best&&best.o.town&&best.o.town.kind==='castle'&&(scene._pickResourceMarker(x,y)||scene._pickReligiousForce(x,y))) return null; /* 広い城下町の中にある寺社や施設は、そちらを開く */ return best&&best.o;
}

/* ---- 窓 ---- */
const box=()=>({x:W/2-640,y:H/2-440,w:1280,h:880});
function gateLabel(st,pid){ const l=locked(st,pid); return l?['関所はあと'+l+'か月このまま','Settled for now']:!built(st,pid)?['関所を築く（'+GATE_COST+'貫）','Build a barrier']:ownGate(st,pid)?['関所を閉じる','Close the barrier']:['関所を開く','Open the barrier']; }
function useGate(scene,pid){ const r=setGate(scene.state,pid); if (!r) return; SFX.play('advice'); const m={built:['関所を築いた。間者は捕らえやすくなるが、人の往来は減る','Barrier built'],closed:['関所を閉じた。人の往来が戻る','Barrier closed'],opened:['関所を開いた。怪しい者を改める','Barrier opened']}[r]; scene._flash(m[0],m[1]); scene._save(); }
function buttons(scene,o,close){
  const st=scene.state, B=box(), bs=[], p=st.provinces[o.pid], mine=p.owner===st.playerDaimyo, x=B.x+640, y=B.y+B.h, grey='rgba(148,163,184,0.55)';
  if (mine){ const [jp,en]=gateLabel(st,o.pid); bs.push({x,y:y-250,w:570,h:104,sz:32,ensz:18,jp:o.town?(built(st,o.pid)?'関所を見る':'関所を設けるか考える'):jp,en:o.town?'The barrier here':en,accent:'rgba(232,192,122,0.65)',on:!!o.town||(!locked(st,o.pid)&&(built(st,o.pid)||st.daimyo[st.playerDaimyo].gold>=GATE_COST)),action:()=>{ if (o.town) scene.overlay={type:'town',o:{gate:true,pid:o.pid}}; else useGate(scene,o.pid); }}); }
  bs.push({x,y:y-126,w:275,h:84,sz:28,ensz:16,jp:'城へ',en:'Go to castle',accent:grey,action:()=>{ close(); scene._focusCastle(o.pid); }},{x:x+295,y:y-126,w:275,h:84,sz:28,ensz:16,jp:'閉じる',en:'Close',accent:grey,action:close}); return bs;
}
function wrap(ctx,txt,x,y,w,size,col){ ctx.save(); ctx.font=size+'px "Hiragino Sans","Yu Gothic","Segoe UI",sans-serif'; let s='', out=[]; for (const ch of txt){ if (ctx.measureText(s+ch).width>w&&!'、。）'.includes(ch)){ out.push(s); s=ch; } else s+=ch; } out.push(s); ctx.restore(); out.forEach((l,i)=>T(ctx,l,x,y+i*size*1.5,{size,color:col})); return y+out.length*size*1.5; }
function draw(ctx,scene,o){
  const st=scene.state, B=box(), t=o.town, pid=o.pid, p=st.provinces[pid], d=p.owner&&daimyoDef(st,p.owner), mine=p.owner===st.playerDaimyo, x=B.x+640, on=ownGate(st,pid), any=gateAt(st,pid);
  ctx.save(); ctx.fillStyle='rgba(0,0,0,.4)'; ctx.fillRect(0,0,W,H); ctx.restore(); GameKit.UI.glassPanel(ctx,B.x,B.y,B.w,B.h,{radius:20,fill:'rgba(20,18,14,0.97)',stroke:'rgba(232,192,122,0.5)'});
  T(ctx,t?t.jp+' / '+t.en:gateName(pid)+' / '+(SITES[pid]?SITES[pid].en:'Barrier'),W/2,B.y+34,{size:46,weight:'bold',color:'#f3e6b0',align:'center'});
  ctx.save(); ctx.beginPath(); ctx.roundRect(B.x+60,B.y+130,540,400,14); ctx.clip(); const v=ctx.createLinearGradient(0,B.y+130,0,B.y+530); v.addColorStop(0,'#7f8c52'); v.addColorStop(1,'#66743f'); ctx.fillStyle=v; ctx.fillRect(B.x+60,B.y+130,540,400); drawArt(ctx,t?(t.id==='ishiyama'?'jinai' /* 窓には城の印が立たないので、御坊も描いた絵 */:artOf(t)):built(st,pid)&&!on?'gate:shut':'gate',B.x+330,B.y+(t&&t.kind==='castle'?350:336),590); if (t&&t.kind==='castle'){ const n=castle(pid), k=mapCastleAssetKey(castleTypeForProvince(pid,p),n); drawMapCastleImage(ctx,k,B.x+330,B.y+290,112*(CASTLE_ASSET_SIZE_MULT[k]||1),true); } ctx.restore();
  const own=d?d.nameJP+'家の領':'主のいない地';
  if (t){
    const y=yieldOf(st,t), f=townFlow(st,t); T(ctx,kindOf(t).jp+' / '+kindOf(t).en,x,B.y+136,{size:32,weight:'bold',color:KIND[t.kind].col}); T(ctx,castle(pid)+'が治める・'+own,x,B.y+190,{size:27,color:'#c9c4a8'});
    T(ctx,'三か月ごとの実入り',x,B.y+250,{size:28,weight:'bold',color:'#ffcf8a'}); T(ctx,yieldText(y),x,B.y+294,{size:32,weight:'bold',color:'#f5f0dd'}); T(ctx,mine?'次は'+nextPay(st)+'月 / Next: month '+nextPay(st):KIND[t.kind].good+'が入る',x,B.y+346,{size:26,color:'#ddd7bf'});
    T(ctx,'人の往来 '+Math.round(f*100)+'%',x,B.y+400,{size:28,weight:'bold',color:f<1?'#f0a08a':'#cfe39a'}); wrap(ctx,f<1?'関所が人と荷を止め、町の実入りが減っている':'道は開け、人と荷が行き交っている',x,B.y+444,570,25,'#ddd7bf');
    wrap(ctx,t.tip,B.x+64,B.y+566,530,27,'#ddd7bf'); if (!mine) T(ctx,'城を手に入れれば、町の実入りも手に入る',x,B.y+B.h-220,{size:26,color:'#c9c4a8'});
  } else {
    T(ctx,castle(pid)+'・'+own,x,B.y+136,{size:30,weight:'bold',color:'#f5f0dd'}); T(ctx,built(st,pid)?(on?'いま: 開いて人を改めている':'いま: 閉じている（素通り）'):'いま: 関所は無い',x,B.y+186,{size:28,color:on?'#ffcf8a':'#c9c4a8'});
    T(ctx,'関所を開くと',x,B.y+250,{size:28,weight:'bold',color:'#cfe39a'}); ['＋ 間者を取り押さえる（'+Math.round(.15*100)+'% → 75%）','＋ 攻め込む敵の勢いをそぐ・通行料 月'+TOLL+'貫'].forEach((l,i)=>T(ctx,l,x,B.y+294+i*40,{size:25,color:'#e6efcf'}));
    ['− 町の実入りが四割減る（隣の町も一割減）','− 城の収入が8%減り、民忠が毎月1下がる'].forEach((l,i)=>T(ctx,l,x,B.y+388+i*40,{size:25,color:'#f3c3b2'})); T(ctx,'一度変えると、三か月は変えられない',x,B.y+482,{size:24,color:'#c9c4a8'});
    const ts=TOWNS.filter(v=>v.pid===pid); wrap(ctx,ts.length?'この城が治める町: '+ts.map(v=>v.jp).join('・')+'。関所を開いているあいだは、町へ来る人が減る。':'敵と境を接する城に置くと、忍びへの備えになる。隣の自家の城も、いくらか守られる。',B.x+64,B.y+566,530,27,'#ddd7bf');
    if (!mine) T(ctx,any?'関所が開いている城には、忍びも入りにくい':'関所は閉じている',x,B.y+B.h-220,{size:26,color:'#c9c4a8'});
  }
}
window.SengokuTowns={artOf,TOWN_PCT,near,harbor,hides,harborTown,markerAt,facing,TOWNS,SITES,KIND,EVERY,GATE_COST,TOLL,byId,covers,built,ownGate,gateAt,besideGate,setGate,locked,flow,toll,sneak,catchRate,townFlow,yieldOf,yieldText,monthly,spies,nextPay,gateSpot,gateLabel,photo,drawArt,FILE,where,whereTown,rows,spotOf,artOf,artReady,smiths,smithSpot,drawMap,pick,buttons,draw,SIZE,GSIZE};
})();
