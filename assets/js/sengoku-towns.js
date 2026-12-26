/* 戦国風雲記の「町」と「関所」。
   町   … 城下町・寺内町・門前町・港町（TOWNS。1行1町）。町を治める城 pid の主に、三か月ごとに実入りが入る（他家も同じ）。
   関所 … 城ごとに一つ。史実の関所（SITES）は初めからあり、ほかの自家の城には築ける。
          忍びや間者を取り押さえるが、人の往来が減り、町の実入り・城の収入・民忠が下がる。
   間者 … 敵対する他家が忍びを放ってくる。関所があれば捕らえやすい。
   x,y は元の地図絵（1672×941）の画素。関所の状態は province.gate（1=開設中 0=閉鎖中 無し=史実の関所だけ開設中）と gateUntil。
   どちらも無くても動く＝古い記録もそのまま読める。絵はここで描く（画像ファイルなし）。 */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), S='siro_ichi_';
// id, 種類, 名, 英名, 格(1〜3), x, y, 治める城, 由来, 置き換える既存の拠点（同じ町を二重に描かない）
const TOWNS=[
  ['odawara','castle','小田原','Odawara',3,1232.7,598.4,'sagami','北条氏の城下。東西から職人と商人が集まり、町ごと囲む大きな備えで知られた'],
  ['sunpu','castle','駿府','Sunpu',2,1124.7,615.7,'suruga','今川氏の館の町。都から公家が下り、連歌や蹴鞠が盛んだった'],
  ['kofu','castle','甲府','Kofu',2,1162.8,547.6,'kai','躑躅ヶ崎館の前に、武田氏が家臣の屋敷と市を集めて開いた町'],
  ['kiyosu','castle','清洲','Kiyosu',2,952.8,570.5,'owari','尾張のまん中にあり、街道と川の便に恵まれた町'],
  ['inokuchi','castle','井ノ口','Inokuchi',2,936.2,539.3,'mino','稲葉山のふもとの町。のちに岐阜と呼ばれ、楽市でにぎわった'],
  ['ichijodani','castle','一乗谷','Ichijodani',3,887.3,457,'echizen','朝倉氏が谷あいに築いた町。都の文化が花ひらき、北の京とたたえられた'],
  ['kasugayama','castle','春日山','Kasugayama',2,1155.1,382.3,'echigo','長尾・上杉氏の山城のふもと。湊も近く、青苧の商いで栄えた'],
  ['yamaguchi','castle','山口','Yamaguchi',3,332.7,551.6,'suo','大内氏が都にならって造った町。大陸との交易で富み、西の京と呼ばれた'],
  ['funai','castle','府内','Funai',2,286.1,685.9,'bungo','大友氏の町。南蛮船が訪れ、病院や教会も建った'],
  ['kagoshima','castle','鹿児島','Kagoshima',2,131,812.3,'satsuma','島津氏の内城の町。ザビエルが初めて上陸した地'],
  ['ishiyama','jinai','石山本願寺','Ishiyama Hongan-ji',3,748.5,607.2,'custom_castle_ishiyama_gobo','本願寺を囲んで栄えた寺内町。堀と土居をめぐらせ、守りも固い'],
  ['imai','jinai','今井','Imai',2,803,641,'custom_castle_tsutsui','称念寺を中心にした町。環濠をめぐらせ、大和の金は今井に七分と言われた'],
  ['tondabayashi','jinai','富田林','Tondabayashi',1,760,634,'takaya_kawachi','興正寺別院の寺内町。年寄衆が町を治め、酒と木綿の商いで伸びた'],
  ['yamada','monzen','宇治・山田','Uji-Yamada',3,902,646.2,'ise','伊勢神宮の門前。御師が宿を営み、諸国から参宮の人が絶えない'],
  ['sakamoto','monzen','坂本','Sakamoto',2,818,573,'omi','比叡山のふもと、琵琶湖の湊をかねた門前町。馬借が米を都へ運ぶ'],
  ['nagano','monzen','長野','Nagano',2,1123,432,'shinano','善光寺の門前。宗派を問わず、信濃の山道を越えて人が集まる'],
  ['nara','monzen','奈良','Nara',2,796,601.2,'yamato','興福寺と東大寺、春日の社の門前。墨・酒・甲冑の職人が多い'],
  ['sakai','port','堺','Sakai',3,729.2,620.6,'izumi','会合衆が治める自由の町。南蛮貿易と鉄砲、茶の湯の中心','sakai_port_town'],
  ['hakata','port','博多','Hakata',3,177.8,611.2,'chikuzen','大陸へ開いた古い湊。年行司と呼ばれる豪商が町を動かす','hakata_port'],
  ['kuwana','port','桑名','Kuwana',2,905,590,'siro_ichi_9577_5cf6_57ce','木曽三川の河口の湊。材木と米が集まり、十楽の津と呼ばれた'],
  ['ominato','port','大湊','Ominato',2,913,647,'shima','伊勢神宮の外港。東国へ向かう船が、ここで風を待つ'],
  ['obama','port','小浜','Obama',2,835.4,502,'nochiseyama_wakasa','若狭の海の幸と、日本海の荷を都へ送る湊'],
  ['tsuruga','port','敦賀','Tsuruga',2,857,495.5,'siro_ichi_91d1_30b1_5d0e_57ce','北国の米と昆布が着き、山を越えて琵琶湖へ渡る','tsuruga_port'],
  ['hyogo','port','兵庫','Hyogo',2,704.5,593.3,'siro_ichi_6709_5ca1_57ce','古くは大輪田泊。瀬戸内を上る船が、都の手前で荷を下ろす','hyogo_tsu'],
  ['onomichi','port','尾道','Onomichi',1,486.4,577.2,'custom_castle_takayama_aki','山と海にはさまれた湊。備後の年貢米と塩の積み出しで栄えた'],
  ['tomo','port','鞆の浦','Tomonoura',2,502.9,585.7,'bingo','瀬戸内の潮が出会う所。船はここで潮の変わりを待つ','tomo_no_tsu'],
  ['hirado','port','平戸','Hirado',2,98.3,623.8,'hirado_hizen','松浦氏の湊。唐船と南蛮船が入り、珍しい品が並ぶ'],
  ['niigata','port','新潟湊','Niigata',2,1237.5,334.4,'kita_echigo','信濃川と阿賀野川の河口の湊。越後の米と青苧が、ここから海へ出る'],
  ['tosa','port','十三湊','Tosaminato',2,1410.2,42.7,'tsugaru','津軽の十三湖に開いた湊。安東氏が蝦夷地や大陸との交易で栄えさせた'],
  ['mikuni','port','三国湊','Mikuni',2,876.7,447.1,'echizen','九頭竜川の河口の湊。越前の紙や絹を積み、日本海の船が寄る'],
  ['mihonoseki','port','美保関湊','Mihonoseki',2,511.4,454.9,'izumo','島根半島の東の端の湊。鉄を積む船が集まり、尼子氏が関銭を取り立てた']
].map(a=>({id:a[0],kind:a[1],jp:a[2],en:a[3],rank:a[4],x:a[5],y:a[6],pid:a[7],tip:a[8],covers:a[9]||null}));
// 史実の関所: 城, 名, 英名, x, y
const SITES={}; [
  ['sagami','箱根関','Hakone',1214.2,609.6],['custom_castle_shirakawa','白河関','Shirakawa',1377.1,430.4],['iinodaira_mutsu','勿来関','Nakoso',1444.2,460.9],['kozuke','碓氷関','Usui',1189.5,471.6],
  ['siro_ichi_6728_66fd_798f_5cf6_57ce','木曽福島関','Kiso-Fukushima',1060.1,509.1],['siro_ichi_5927_57a3_57ce','不破関','Fuwa',897.7,538.5],['siro_ichi_6c34_53e3_57ce','鈴鹿関','Suzuka',870.8,594.2],
  ['yamashiro','逢坂関','Osaka Barrier',806.8,576.5],['siro_ichi_5927_8056_5bfa_57ce','安宅関','Ataka',918.4,426.1],['totomi','今切関','Imagire',1026.4,628.1]
].forEach(a=>{ SITES[a[0]]={jp:a[1],en:a[2],x:a[3],y:a[4]}; });
const KIND={
  castle:{jp:'城下町',en:'Castle town',col:'#ffd99a',good:'金と、城下開発'}, jinai:{jp:'寺内町',en:'Temple-enclosed town',col:'#d9c2f2',good:'金と、加勢の兵'},
  monzen:{jp:'門前町',en:'Pilgrimage town',col:'#f5b7a8',good:'金と、民忠'}, port:{jp:'港町',en:'Port town',col:'#a9dcf0',good:'金と、兵糧'}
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
  return t.kind==='castle'?{gold:Math.round(g*f),dev:1}:t.kind==='jinai'?{gold:Math.round(g*.8*f),men:Math.round(60*t.rank*f)}:t.kind==='monzen'?{gold:Math.round(g*.7*f),minchu:2+t.rank}:{gold:Math.round(g*1.2*f),rice:Math.round(t.rank*f*10)/10};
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
  else got.forEach(([t,y])=>log.push('【町】'+KIND[t.kind].jp+'・'+t.jp+'から実入り（'+yieldText(y)+'）'));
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

/* ---- 絵 ---- 産地の絵と同じ道具で描く（光は左上から） */
const sprites={}, TILE={roof:[214,9,33],wall:70}, THATCH={roof:[36,26,40]};
const PAINT={
  castle(x,K){ K.ground(x,40,20,38,y=>{ K.poly(y,K.hsl(40,24,52),[206,60],[262,60],[300,300],[176,300]); K.poly(y,K.hsl(40,22,50),[30,176],[450,164],[450,190],[30,204]); });
    K.shade(x,250,96,90,20); K.poly(x,K.hsl(36,10,52),[166,100],[306,100],[292,66],[180,66]); for (let i=0;i<3;i++){ const w=92-i*24, Y=68-i*21; K.poly(x,'#e9e4d6',[236-w/2,Y],[236+w/2,Y],[236+w/2,Y-13],[236-w/2,Y-13]); K.poly(x,K.hsl(214,10,28),[224-w/2,Y-11],[248+w/2,Y-11],[238+w/2-10,Y-23],[234-w/2+10,Y-23]); }
    for (const [Y,L] of [[158,[44,108,276,342,398]],[238,[36,100,300,366]],[288,[60,122,316,378]]]) L.forEach((X,i)=>K.hut(x,X,Y,54,i%3===1?THATCH:TILE)); for (let i=0;i<9;i++) K.man(x,206+K.rnd(66),190+i*11,22,['#40566b','#7a4b3a','#8a3f3a','#5d4a3a'][i%4]); },
  jinai(x,K){ K.ground(x,60,20,34,y=>{ y.strokeStyle=K.hsl(204,30,40); y.lineWidth=20; y.strokeRect(62,92,356,178); y.strokeStyle='rgba(220,236,242,.35)'; y.lineWidth=3; y.strokeRect(58,88,364,186); y.fillStyle=K.hsl(42,22,50); y.fillRect(74,104,332,154); y.fillStyle=K.hsl(40,24,56); y.fillRect(226,104,26,190); });
    x.strokeStyle=K.hsl(84,22,28); x.lineWidth=9; x.strokeRect(78,108,324,148); K.hut(x,166,176,146,{roof:[208,10,30],wall:62}); K.line(x,'#c8a456',4,[186,103],[292,103]);
    for (const [Y,L] of [[158,[94,340]],[204,[88,336]],[248,[92,150,268,328]]]) L.forEach(X=>K.hut(x,X,Y,46,TILE)); K.poly(x,'#5b4329',[218,268],[260,268],[260,240],[218,240]); K.poly(x,K.hsl(214,10,28),[210,244],[268,244],[258,226],[220,226]); for (let i=0;i<6;i++) K.man(x,206+K.rnd(70),196+i*8,21,i%2?'#3a3430':'#7a4b3a'); },
  monzen(x,K,torii){ K.ground(x,74,22,31,y=>{ K.poly(y,K.hsl(42,24,58),[222,80],[258,80],[292,300],[188,300]); }); for (let i=0;i<9;i++) K.cedar(x,56+i*46+K.rnd(-6,6),122+K.rnd(-8,8),K.rnd(62,80)); K.hut(x,172,120,136,torii?{roof:[34,30,36],wall:52}:{roof:[208,10,30],wall:46});
    for (const [Y,a] of [[184,58],[232,54],[282,48]]) for (const X of [a,a+66,302,368]) K.hut(x,X,Y,54,X%4?THATCH:TILE); const c=torii?'#9b6a40':'#7a2f22', Y=176; K.line(x,c,8,[206,Y],[212,Y-50]); K.line(x,c,8,[274,Y],[268,Y-50]); if (torii){ K.line(x,c,9,[194,Y-54],[286,Y-54]); K.line(x,c,5,[206,Y-38],[274,Y-38]); } else { K.poly(x,K.hsl(214,10,28),[190,Y-48],[290,Y-48],[274,Y-72],[206,Y-72]); K.poly(x,'#7a2f22',[204,Y-32],[276,Y-32],[276,Y-46],[204,Y-46]); }
    for (let i=0;i<9;i++) K.man(x,206+K.rnd(66),194+i*11,22,['#e4ddcb','#8a3f3a','#40566b'][i%3]); },
  port(x,K){ K.ground(x,40,22,42,y=>{ K.poly(y,K.hsl(204,34,34),[0,190],[200,176],[480,204],[480,330],[0,330]); for (let i=0;i<46;i++) K.line(y,'rgba(214,234,242,.26)',2,[K.rnd(20,440),K.rnd(206,300)],[K.rnd(20,440),0].map((v,j)=>j?K.rnd(206,300):v)); }); K.poly(x,K.hsl(34,14,48),[48,196],[432,196],[432,184],[48,184]);
    for (const X of [54,112,304,362]) K.hut(x,X,130,54,TILE); for (const X of [62,124,186,248,310,372]) K.hut(x,X,180,52,X%4?{roof:[214,9,30],wall:86}:THATCH); K.poly(x,'#7b6040',[226,186],[250,186],[256,262],[230,262]);
    for (const [X,Y,s] of [[92,250,1],[290,262,1.15],[178,288,.8]]){ K.poly(x,'#4d3422',[X,Y-12*s],[X+92*s,Y-18*s],[X+78*s,Y+8*s],[X+14*s,Y+9*s]); K.line(x,'#8f6c44',3,[X,Y-12*s],[X+92*s,Y-18*s]); K.line(x,'#5b4329',4,[X+46*s,Y-10*s],[X+46*s,Y-78*s]); K.poly(x,'#ece4d0',[X+18*s,Y-72*s],[X+74*s,Y-74*s],[X+70*s,Y-26*s],[X+22*s,Y-24*s]); K.line(x,'rgba(120,100,70,.4)',1.5,[X+46*s,Y-72*s],[X+46*s,Y-25*s]); } for (let i=0;i<6;i++) K.man(x,70+i*62,196,20,i%2?'#40566b':'#7a4b3a'); },
  gate(x,K,shut){ K.ground(x,66,22,32,y=>{ K.poly(y,K.hsl(38,26,50),[204,50],[262,50],[312,310],[160,310]); }); for (const X of [70,112,376,420]) K.cedar(x,X,132,82); for (const [a,b] of [[48,184],[290,432]]){ for (let X=a;X<b;X+=11){ K.line(x,'#4e3b26',6,[X,196],[X,148]); K.poly(x,'#6f5638',[X-3,150],[X+3,150],[X,140]); } K.line(x,'#6f5638',5,[a,172],[b,172]); }
    K.shade(x,240,200,80,14); K.line(x,'#3c2a1a',13,[186,204],[186,112]); K.line(x,'#3c2a1a',13,[290,204],[290,112]); K.poly(x,K.hsl(214,10,28),[160,120],[316,120],[294,88],[182,88]); K.line(x,'#c8a456',3,[182,88],[294,88]); if (shut){ K.line(x,'#6f5638',10,[150,214],[330,230]); K.line(x,'#6f5638',10,[150,230],[330,214]); } else for (const X of [193,262]) K.poly(x,'#5b4329',[X,202],[X+21,202],[X+21,128],[X,128]);
    K.hut(x,322,262,84,THATCH); if (!shut) for (const X of [172,306,214]){ K.man(x,X,X===214?262:226,34,'#33404d'); K.line(x,'#8b6a44',3,[X+12,X===214?264:228],[X+14,X===214?206:170]); } K.poly(x,'#8a2f28',[118,206],[142,206],[142,146],[118,146]); K.line(x,'#3c2a1a',4,[117,240],[117,142]); if (!shut){ K.line(x,'#3c2a1a',4,[92,264],[92,238]); K.dot(x,92,232,9,11,'#ff9a3c'); K.dot(x,92,234,4,6,'#ffe2a0'); } }
};
function sprite(key){
  if (sprites[key]) return sprites[key]; const K=SengokuBounty.kit, c=K.cv(K.SW,K.SH), x=c.getContext('2d'); x.lineCap='round'; x.lineJoin='round'; K.reseed([...key].reduce((a,q)=>a*31+q.charCodeAt(0)|0,11)&0x7fffffff||1);
  const [k,o]=key.split(':'); PAINT[k](x,K,!!o); return sprites[key]=c;
}
const artOf=t=>t.kind==='monzen'&&t.id==='yamada'?'monzen:torii':t.kind;
/* 町と関所の絵。写実的な建物を切り抜いて組んだ一枚絵（assets/sengoku/gpt/towns/）。届くまでは上の絵を使う。
   地図では小さく見せるので、半分ずつ縮めた控えから近い大きさを選ぶ（いきなり縮めると瓦がざらつく） */
const ART_DIR='assets/sengoku/gpt/towns/', FILE={castle:'castle',jinai:'jinai',monzen:'monzen','monzen:torii':'monzen-torii',port:'port',gate:'gate','gate:shut':'gate-shut'}, photos={};
function photo(key,w){
  let p=photos[key]; if (!p){ const im=new Image(); p=photos[key]={im,mip:null}; im.src=ART_DIR+FILE[key]+'.webp'; } if (!p.im.complete||!p.im.naturalWidth) return null;
  if (!p.mip){ p.mip=[p.im]; let a=p.im, n=p.im.naturalWidth, h=p.im.naturalHeight; while (n>120){ n=Math.round(n/2); h=Math.round(h/2); const c=document.createElement('canvas'); c.width=n; c.height=h; const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(a,0,0,n,h); p.mip.push(a=c); } }
  let i=0; while (i+1<p.mip.length&&p.mip[i+1].width>=w) i++; return p.mip[i];
}
function drawArt(ctx,key,x,y,w){ const m=ctx.getTransform(), c=photo(key,w*Math.hypot(m.a,m.b))||sprite(key), h=w*(c.naturalHeight||c.height)/(c.naturalWidth||c.width); ctx.drawImage(c,x-w/2,y-h/2,w,h); }

/* ---- 地図 ---- 町と関所は、ほかの拠点と同じ150%から見せる。名は200%から */
const SIZE=15, GSIZE=9.5, NAME_PCT=200, shown=z=>z>=MAP_FORCE_FACILITY_ZOOM_THRESHOLD-1e-6;
const spots={};
/* 関所の置き場所。史実の関所は表のとおり。ほかは城の近くの街道の上（無ければ城の脇） */
function gateSpot(scene,pid){
  if (SITES[pid]) return SITES[pid]; if (spots[pid]) return spots[pid]; const c=scene._castlePx(pid); let best=null;
  for (const r of ((window.SENGOKU_NETWORK||{}).roads||[])) if (r.k!==9) for (const q of r.p){ const d=Math.hypot(q[0]-c[0],q[1]-c[1]); if (d<12||d>24) continue; const v=Math.abs(d-15)+(q[1]>c[1]&&Math.abs(q[0]-c[0])<9?8:0); if (!best||v<best.v) best={v,x:q[0],y:q[1]}; }
  return spots[pid]=best||{x:c[0]+11,y:c[1]-7};
}
function where(scene,o,size){ const q=scene._mapPx(), s=scene._worldToScreen(q.x+o.x*q.k,q.y+o.y*q.k); s.w=size*q.k*scene.cam.zoom; return s; }
const seen=s=>{ const C=MAP.clip; return s.x>C.x-s.w&&s.x<C.x+C.w+s.w&&s.y>C.y-s.w&&s.y<C.y+C.h+s.w; };
function label(ctx,z,txt,x,y,col){ const f=clamp(10+z*.75,16,24); ctx.font='700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineWidth=f*.24; ctx.lineJoin='round'; ctx.strokeStyle='rgba(16,14,8,.85)'; ctx.strokeText(txt,x,y); ctx.fillStyle=col; ctx.fillText(txt,x,y); }
function gatesOn(st){ return Object.keys(st.provinces).filter(pid=>DATA.provById[pid]&&built(st,pid)); }
function drawMap(ctx,scene){
  const z=scene.cam.zoom; if (!shown(z)) return 0; const st=scene.state, me=st.playerDaimyo, named=z>=zoomFromPct(NAME_PCT)-1e-6; let n=0; ctx.save();
  for (const t of TOWNS){ if (!ok(st,t.pid)) continue; const s=where(scene,t,SIZE); if (!seen(s)) continue; n++; drawArt(ctx,artOf(t),s.x,s.y,s.w); if (named) label(ctx,z,t.jp,s.x,s.y+s.w*.37,st.provinces[t.pid].owner===me?KIND[t.kind].col:'#e9e4d4'); }
  for (const pid of gatesOn(st)){ const s=where(scene,gateSpot(scene,pid),GSIZE); if (!seen(s)) continue; n++; const on=ownGate(st,pid); drawArt(ctx,on?'gate':'gate:shut',s.x,s.y,s.w); if (named) label(ctx,z*.8,SITES[pid]?SITES[pid].jp:'関所',s.x,s.y+s.w*.4,st.provinces[pid].owner===me?(on?'#ffe9b4':'#b9b3a0'):'#e9e4d4'); }
  ctx.restore(); return n;
}
function pick(scene,x,y){
  if (!shown(scene.cam.zoom)||!pointInRect({x,y},MAP.clip)) return null; const st=scene.state, hit=(s)=>Math.abs(x-s.x)<Math.max(20,s.w*.42)&&Math.abs(y-s.y)<Math.max(16,s.w*.32), far=s=>Math.hypot(x-s.x,y-s.y); let best=null;
  const see=(s,o)=>{ if (hit(s)&&(!best||far(s)<best.d)) best={d:far(s),o}; }; TOWNS.forEach(t=>{ if (ok(st,t.pid)) see(where(scene,t,SIZE),{town:t,pid:t.pid}); }); gatesOn(st).forEach(pid=>see(where(scene,gateSpot(scene,pid),GSIZE),{gate:true,pid})); return best&&best.o;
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
  ctx.save(); ctx.beginPath(); ctx.roundRect(B.x+60,B.y+130,540,400,14); ctx.clip(); const v=ctx.createLinearGradient(0,B.y+130,0,B.y+530); v.addColorStop(0,'#7f8c52'); v.addColorStop(1,'#66743f'); ctx.fillStyle=v; ctx.fillRect(B.x+60,B.y+130,540,400); drawArt(ctx,t?artOf(t):built(st,pid)&&!on?'gate:shut':'gate',B.x+330,B.y+336,590); ctx.restore();
  const own=d?d.nameJP+'家の領':'主のいない地';
  if (t){
    const y=yieldOf(st,t), f=townFlow(st,t); T(ctx,KIND[t.kind].jp+' / '+KIND[t.kind].en,x,B.y+136,{size:32,weight:'bold',color:KIND[t.kind].col}); T(ctx,castle(pid)+'が治める・'+own,x,B.y+190,{size:27,color:'#c9c4a8'});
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
window.SengokuTowns={TOWNS,SITES,KIND,PAINT,EVERY,GATE_COST,TOLL,byId,covers,built,ownGate,gateAt,besideGate,setGate,locked,flow,toll,sneak,catchRate,townFlow,yieldOf,yieldText,monthly,spies,nextPay,gateSpot,gateLabel,sprite,photo,drawArt,FILE,where,drawMap,pick,buttons,draw,SIZE,GSIZE};
})();
