/* 戦国風雲記の「土地の恵み」。地域ごとの特産品と、地図に見える産地。
   ・産地は GOODS の一覧（1行1品）。x,y は元の地図絵（1672×941）の画素で、城・拠点・川・街道をよけて置いてある。
   ・持ち主は pid の城の主。城を取れば産地も手に入り、毎月の収入になる（SPECIALTY_PRODUCTS へ載せるので交易にも出る）。
   ・自家の産地は三段階まで育てられる（province.craft）。旬の月には、品に応じた恵みがまとめて入る。
   絵はすべてここで描く（画像ファイルなし）。品の種類 art ごとに一度だけ描いて使い回す。 */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// id, 城, 品, 英名, 絵, 旬の月, x, y, 城のID
const GOODS=[
  ["nanbu","三戸城","南部馬","Nanbu Horses","horse",5,1531.5,121.1,"sannohe_mutsu"],
  ["tsugaru","弘前城","津軽のひば","Tsugaru Cypress","wood",11,1394.4,91.6,"tsugaru"],
  ["urushi","高水寺城","浄法寺の漆","Joboji Lacquer","wood",7,1517.8,179.9,"rikuchu"],
  ["sake_fish","寺池城","北上川の鮭","Kitakami Salmon","fish",10,1494.6,286.1,"rikuzen"],
  ["soma","小高城","相馬の塩","Soma Salt","salt",8,1477.8,383.8,"iwaki"],
  ["aizu","黒川城","会津の漆器","Aizu Lacquerware","wood",7,1346.4,376.7,"iwashiro"],
  ["benibana","山形城","最上紅花","Mogami Safflower","flower",7,1385.5,285.5,"dewa"],
  ["akita","檜山城","秋田杉","Akita Cedar","wood",11,1410.6,129.7,"kita_ugo"],
  ["karamushi","坂戸城","越後の青苧","Echigo Ramie","ramie",7,1195.8,416.7,"sakado_echigo"],
  ["karamushi2","栃尾城","栃尾の青苧","Tochio Ramie","ramie",7,1258.5,356.5,"siro_ichi_6803_5c3e_57ce"],
  ["murakami","村上城","三面川の鮭","Miomote Salmon","fish",10,1310.6,318.9,"siro_ichi_6751_4e0a_57ce"],
  ["hakko","魚津城","越中の八講布","Etchu Hemp Cloth","ramie",7,1034.4,407.5,"uozu_etchu"],
  ["noto","七尾城","能登の揚浜塩","Noto Salt","salt",8,978.8,350.8,"noto"],
  ["kaga","大聖寺城","加賀絹","Kaga Silk","silk",6,918.6,437,"siro_ichi_5927_8056_5bfa_57ce"],
  ["washi","一乗谷城","越前和紙","Echizen Paper","paper",12,875.2,467.2,"echizen"],
  ["saba","後瀬山城","若狭の鯖","Wakasa Mackerel","fish",10,806.5,509.3,"nochiseyama_wakasa"],
  ["kiso","木曽福島城","木曽馬","Kiso Horses","horse",5,1070.6,510.8,"siro_ichi_6728_66fd_798f_5cf6_57ce"],
  ["budo","躑躅ヶ崎館","甲州葡萄","Koshu Grapes","grape",9,1171,563,"kai"],
  ["hida","帰雲城","飛騨の木工","Hida Woodcraft","wood",11,975.3,444.1,"kaerikumo_hida"],
  ["mino","郡上八幡城","美濃和紙","Mino Paper","paper",12,958.2,501.7,"siro_ichi_90e1_4e0a_516b_5e61_57ce"],
  ["seki","岩村城","美濃の刃物","Mino Blades","forge",2,1025.5,554,"higashi_mino"],
  ["seto","犬山城","瀬戸焼","Seto Ware","kiln",3,970.5,557.2,"siro_ichi_72ac_5c71_57ce"],
  ["mikawa","岡崎城","三河木綿","Mikawa Cotton","cotton",9,952,600.4,"mikawa"],
  ["abe","駿府館","安倍茶","Abe Tea","tea",5,1099.3,612,"suruga"],
  ["ume","小田原城","小田原の梅","Odawara Plums","ume",6,1240.8,606.5,"sagami"],
  ["chichibu","鉢形城","秩父絹","Chichibu Silk","silk",6,1285,530.6,"siro_ichi_9262_5f62_57ce"],
  ["joshu","箕輪城","上州絹","Joshu Silk","silk",6,1226.2,498,"kozuke"],
  ["tenmyo","唐沢山城","天明の鋳物","Tenmyo Ironware","forge",2,1312.7,494.6,"sano_shimotsuke"],
  ["yuki","結城城","結城紬","Yuki Pongee","silk",11,1322.1,540.1,"yuki_shimousa"],
  ["boshu","館山城","房州の鯛","Boshu Sea Bream","fish",4,1341.4,655.8,"awa_kanto"],
  ["awabi","鳥羽城","志摩の鮑","Shima Abalone","fish",6,919.9,653.6,"shima"],
  ["shigaraki","水口城","信楽焼","Shigaraki Ware","kiln",3,860.8,615.7,"siro_ichi_6c34_53e3_57ce"],
  ["uji","勝龍寺城","山城の茶","Yamashiro Tea","tea",5,765.2,566.4,"siro_ichi_52dd_9f8d_5bfa_57ce"],
  ["nara","多聞山城","奈良酒","Nara Sake","sake",1,812.3,623.1,"yamato"],
  ["kawachi","高屋城","河内木綿","Kawachi Cotton","cotton",9,735.4,634,"takaya_kawachi"],
  ["mikan","雑賀城","紀州みかん","Kishu Mandarins","mikan",11,735.9,688.5,"saika_kii"],
  ["kuri","八上城","丹波栗","Tamba Chestnuts","kuri",9,749.8,526.2,"tanba"],
  ["tango","弓木城","丹後の精好絹","Tango Silk","silk",6,725.3,476.1,"tango"],
  ["tajima","此隅山城","但馬牛","Tajima Cattle","cattle",5,698,478.4,"tajima"],
  ["sugihara","三木城","杉原紙","Sugihara Paper","paper",12,687.8,575.9,"harima_miki"],
  ["bizen","天神山城","備前焼","Bizen Ware","kiln",3,593,564.3,"custom_castle_tenjinyama"],
  ["bitchu","備中松山城","備中の鉄","Bitchu Iron","forge",2,543.9,517.3,"bitchu"],
  ["igusa","神辺城","備後の藺草","Bingo Rush","rush",7,518.8,568.5,"bingo"],
  ["tatara","月山富田城","出雲の玉鋼","Izumo Steel","forge",2,507,482.1,"izumo"],
  ["ouchi","山口館","大内塗","Ouchi Lacquer","wood",7,349,556.2,"suo"],
  ["ai","勝瑞城","阿波藍","Awa Indigo","indigo",8,617.1,662.3,"awa_shikoku"],
  ["sanuki","十河城","讃岐の塩","Sanuki Salt","salt",8,584.6,611.3,"sanuki"],
  ["katsuo","浦戸城","土佐の鰹","Tosa Bonito","fish",5,496.6,690.6,"urado_tosa"],
  ["hakata","立花山城","博多織","Hakata Weave","silk",11,221.5,595.5,"chikuzen"],
  ["karatsu","大村城","肥前の焼物","Hizen Ware","kiln",3,115.1,681.6,"omura_hizen"],
  ["aso","隈府城","阿蘇の馬","Aso Horses","horse",5,225.8,676.5,"custom_castle_kumafu"],
  ["obi","佐土原城","日向の杉","Hyuga Cedar","wood",11,212.4,811.4,"hyuga"],
  ["satsuma","内城","薩摩の馬","Satsuma Horses","horse",5,107.6,812.7,"satsuma"]
].map(a=>({id:a[0],castle:a[1],jp:a[2],en:a[3],art:a[4],m:a[5],x:a[6],y:a[7],pid:a[8]}));
const LEVEL=['細々と','村の稼ぎ','国の自慢','天下に聞こえた品'], LEVEL_EN=['Humble','Village trade','Pride of the land','Famed across the realm'];
/* 品の種類: g=恵みの種類（cloth 金 / food 兵糧 / war 兵 / craft 民忠と金） */
const ART={
  ramie:{g:'cloth',tip:'人の背より高く伸びる草。茎から取った細い糸が、涼しい上布になる'}, cotton:{g:'cloth',tip:'実がはじけると白い綿があふれる。丈夫であたたかく、兵の着物にもなる'}, silk:{g:'cloth',tip:'桑の葉で蚕を育て、繭から糸を引く。村じゅうの手がいる仕事'},
  indigo:{g:'cloth',tip:'葉を寝かせて発酵させ、深い青の染料を作る'}, flower:{g:'cloth',tip:'朝露のあるうちに花を摘む。黄色い花から、わずかな紅が取れる'}, rush:{g:'craft',tip:'水を張った田で育てる草。刈って干し、畳の表に織る'},
  tea:{g:'craft',tip:'新芽を摘んで蒸し、揉んで乾かす。武将の茶の湯に欠かせない'}, paper:{g:'craft',tip:'寒い水で漉いた紙ほど強い。漉いた紙は板に張って干す'}, kiln:{g:'craft',tip:'斜面をのぼる長い窯で、幾日も薪を焚いて焼き上げる'}, wood:{g:'craft',tip:'まっすぐ伸びた木を伐り、川を下して城や船の材にする'}, cattle:{g:'craft',tip:'山の草で育った、力の強い牛。田を起こし、荷を引く'},
  horse:{g:'war',tip:'広い牧に放して育てた馬。山道に強く、戦場でもひるまない'}, forge:{g:'war',tip:'砂鉄と炭を三日三晩焚き、鋼を取り出して鍛える'}, salt:{g:'food',tip:'砂に潮をまいて天日で乾かし、釜で煮詰める。兵糧の味噌も塩がなければ作れない'}, fish:{g:'food',tip:'獲れた魚を開いて干す。遠征の荷に入れても傷みにくい'},
  sake:{g:'food',tip:'米を磨き、寒の水で仕込む。蔵から新しい酒の香りがする'}, mikan:{g:'food',tip:'日当たりのよい斜面で、冬に色づく'}, grape:{g:'food',tip:'棚に蔓をはわせて育てる。山あいの昼夜の寒暖が甘さを生む'}, ume:{g:'food',tip:'干した梅は傷の薬にも、のどの渇きどめにもなる'}, kuri:{g:'food',tip:'干した栗は「勝ち栗」。出陣の膳に欠かせない'}
};
const byPid={}, byId={};
function init(products){ for (const g of GOODS){ byPid[g.pid]=g; byId[g.id]=g; products[g.pid]={nameJP:g.jp,nameEN:g.en,bonus:products[g.pid]?products[g.pid].bonus:40}; } }
const levelOf=p=>clamp(Math.round(+(p&&p.craft))||0,0,3), cost=p=>90+levelOf(p)*90;
function owner(st,g){ const p=st.provinces[g.pid]; return p?p.owner:null; }
const yieldOf=(g,lv)=>{ const k=ART[g.art].g; return k==='cloth'?{gold:110*(1+lv)}:k==='food'?{rice:2*(1+lv)}:k==='war'?{men:90*(1+lv)}:{gold:50*(1+lv),minchu:3+lv*2}; };
const yieldText=(g,lv)=>{ const y=yieldOf(g,lv); return [y.gold&&'金+'+y.gold+'貫',y.rice&&'兵糧+'+y.rice+'千石',y.men&&'兵+'+y.men,y.minchu&&'民忠+'+y.minchu].filter(Boolean).join('・'); };
function grow(st,pid){ const p=st.provinces[pid], d=st.daimyo[st.playerDaimyo]; if (!byPid[pid]||!p||p.owner!==st.playerDaimyo||levelOf(p)>=3||d.gold<cost(p)) return false; d.gold-=cost(p); p.craft=levelOf(p)+1; return true; }
/* 月ごと（自家だけ）: 育てたぶんの稼ぎと、旬の恵み */
function monthly(st){
  const log=[], me=st.playerDaimyo, d=st.daimyo[me]; let extra=0;
  for (const g of GOODS){ const p=st.provinces[g.pid]; if (!p||p.owner!==me) continue; const lv=levelOf(p); extra+=lv*20; if (st.month!==g.m) continue;
    const y=yieldOf(g,lv); if (y.gold) d.gold+=y.gold; if (y.rice) d.rice=Math.round(((d.rice||0)+y.rice)*10)/10; if (y.men) p.soldiers+=y.men; if (y.minchu) p.minchu=clamp((p.minchu??60)+y.minchu,0,100);
    log.push('【恵み】'+g.jp+'が旬を迎えた（'+yieldText(g,lv)+'）'); }
  if (extra){ d.gold+=extra; log.push('【恵み】育てた産地の稼ぎ（金+'+extra+'貫）'); } return log;
}

/* ---- 絵 ---- 立体から焼いた産地の絵（scripts/bake-sengoku-scenes.mjs）。使うときに初めて読み、届くまでは名札だけを出す */
/* 火牛の計（sengoku-keiryaku.js）が使う、横から見た牛 */
const dot=(x,X,Y,rx,ry,c,rot=0)=>{ x.fillStyle=c; x.beginPath(); x.ellipse(X,Y,rx,ry??rx,rot,0,6.2832); x.fill(); }, line=(x,c,w,...p)=>{ x.strokeStyle=c; x.lineWidth=w; x.beginPath(); p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1])); x.stroke(); }, poly=(x,c,...p)=>{ x.fillStyle=c; x.beginPath(); p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1])); x.closePath(); x.fill(); };
const shade=(x,X,Y,rx,ry)=>{ const g=x.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,'rgba(12,14,6,.5)'); g.addColorStop(.6,'rgba(12,14,6,.28)'); g.addColorStop(1,'rgba(12,14,6,0)'); x.save(); x.translate(X,Y); x.scale(rx,ry); x.fillStyle=g; x.beginPath(); x.arc(0,0,1,0,6.2832); x.fill(); x.restore(); };
function beast(x,X,Y,s,c,m,ox,dir=1){ x.save(); x.translate(X,Y); x.scale(dir,1); shade(x,s*.1,0,s*.8,s*.16); for (const l of [-.38,-.28,.26,.36]) line(x,c,s*.09,[l*s,-s*.42],[l*s+s*.02,0]); dot(x,0,-s*.55,s*.48,s*.22,c); dot(x,-s*.08,-s*.64,s*.36,s*.09,'rgba(255,235,205,.16)'); if (ox){ poly(x,c,[s*.32,-s*.72],[s*.62,-s*.72],[s*.78,-s*.44],[s*.62,-s*.36],[s*.36,-s*.42]); line(x,'#d8cba8',s*.045,[s*.56,-s*.7],[s*.7,-s*.86]); } else { poly(x,c,[s*.24,-s*.6],[s*.54,-s*1.06],[s*.86,-s*.86],[s*.82,-s*.76],[s*.6,-s*.8],[s*.44,-s*.42]); line(x,m,s*.1,[s*.24,-s*.7],[s*.5,-s*1.06]); } line(x,m,s*.07,[-s*.46,-s*.6],[-s*.56,-s*.2]); x.restore(); }
const SW=480, SH=330, SMOKE={kiln:[293,72],forge:[230,100],salt:[365,96]}, sprites={};
const scene=name=>{ let i=sprites[name]; if (!i){ i=sprites[name]=new Image(); i.src='assets/sengoku/scenes/'+name+'.webp?v=1'; } return i.complete&&i.naturalWidth?i:null; };
const sprite=art=>scene('goods-'+art);
/* 畑で鍬を振るう人。立つ場所は絵の座標（480×330） */
const FIELD=/ramie|cotton|flower|indigo|rush|tea|mikan|ume|kuri|grape|silk/, CREW=[[142,168,30,'#40566b'],[286,150,28,'#8a3f3a'],[206,228,32,'#5d6b3a'],[262,196,30,'#7a4b3a']];
/* 働く人。畑では鍬を振るい、畝をゆっくり進む。ほかの産地では荷を持ち上げる */
function worker(x,X,Y,s,c,t,hoe){
  const w=t*.22+X, dir=Math.cos(w)>=0?1:-1, a=(t*.62+X*.37)%1, lift=a<.55?a/.55:1-(a-.55)/.45, up=lift*lift*(3-2*lift), lean=.55-up*.4;
  x.save(); x.translate(X+Math.sin(w)*s*.55,Y); x.scale(dir,1); x.fillStyle='rgba(12,14,6,.32)'; x.beginPath(); x.ellipse(s*.1,0,s*.5,s*.14,0,0,6.2832); x.fill();
  const hx=Math.sin(lean)*s*.52, hy=-s*.4-Math.cos(lean)*s*.52; x.lineCap='round'; line(x,'#33271c',s*.15,[-s*.16,0],[-s*.02,-s*.42]); line(x,'#33271c',s*.15,[s*.17,0],[s*.02,-s*.42]); line(x,c,s*.34,[0,-s*.44],[hx*.82,hy+s*.12]);
  const an=hoe?1.05-up*2.3:.7-up*1.5, gx=hx*.8+Math.cos(an)*s*.34, gy=hy+s*.2+Math.sin(an)*s*.34; line(x,'#b98d68',s*.1,[hx*.8,hy+s*.18],[gx,gy]);
  if (hoe){ const ex=gx+Math.cos(an)*s*.5, ey=gy+Math.sin(an)*s*.5; line(x,'#8b6a44',s*.075,[gx-Math.cos(an)*s*.2,gy-Math.sin(an)*s*.2],[ex,ey]); line(x,'#c3c7c9',s*.12,[ex,ey],[ex-Math.sin(an)*-s*.02-s*.13,ey+s*.12]); } else { x.fillStyle='#8a6a3e'; x.fillRect(gx-s*.1,gy-s*.16,s*.3,s*.24); }
  dot(x,hx,hy,s*.12,s*.13,'#b98d68'); poly(x,'#d3b87c',[hx-s*.3,hy+s*.01],[hx+s*.3,hy+s*.01],[hx+s*.02,hy-s*.25]); x.restore();
}
function drawArt(ctx,art,x,y,w,t,still){ const c=sprite(art), k=w/SW; if (!c) return; ctx.drawImage(c,x-w/2,y-SH*k/2,w,SH*k); if (FIELD.test(art)){ ctx.save(); ctx.translate(x-w/2,y-SH*k/2); ctx.scale(k,k); for (const m of CREW) worker(ctx,m[0],m[1],m[2],m[3],still?0:t,true); ctx.restore(); } const s=SMOKE[art]; if (s&&!still) for (let i=0;i<6;i++){ const u=(t*.13+i/6)%1; ctx.fillStyle='rgba(214,210,204,'+(.30*Math.sin(u*Math.PI)).toFixed(3)+')'; ctx.beginPath(); ctx.arc(x-w/2+(s[0]+u*58+Math.sin(t+i)*5)*k,y-SH*k/2+(s[1]-u*110)*k,(9+u*26)*k,0,Math.PI*2); ctx.fill(); } }
const cv=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
/* 地図の上へ。引いた眺めでは城の名と混み合うので、拡大率250%以上のときだけ見せる（深澤要望 2026-12-27。大きさも 24→15 に） */
const FROM_PCT=250, SIZE=15, shown=z=>z>=zoomFromPct(FROM_PCT)-1e-6; // 画面に出る拡大率（%）で決める
/* 温泉の湯気。x,y は湯の場所、w は湯屋の絵の幅。名札の左右から立ちのぼる。動きを減らす設定では止める */
let puff=null;
function steam(ctx,x,y,w,t){
  if (!puff){ puff=cv(64,64); const p=puff.getContext('2d'), v=p.createRadialGradient(32,32,2,32,32,32); v.addColorStop(0,'rgba(250,252,255,.95)'); v.addColorStop(.5,'rgba(244,248,252,.5)'); v.addColorStop(1,'rgba(240,246,252,0)'); p.fillStyle=v; p.fillRect(0,0,64,64); }
  if (window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches) t=0; ctx.save(); const a0=ctx.globalAlpha;
  for (let c=0;c<4;c++) for (let i=0;i<6;i++){ const u=(t*(.08+c*.011)+i/6+c*.29)%1, side=(c-1.5)/1.5, r=w*(.15+u*.4); ctx.globalAlpha=a0*.5*Math.sin(Math.PI*Math.pow(u,.6)); ctx.drawImage(puff,x+side*w*(.36+u*.5)+Math.sin(u*9+t*.6+c*2.1)*w*.2*u-r,y-w*.05-u*w*2-r,r*2,r*2); }
  ctx.restore();
}
const calm=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
/* 金山の輝き。x,y は山の場所、w は絵の幅。金の光がゆっくり息づき、星のようにきらめく */
function gleam(ctx,x,y,w,t){
  if (calm()) t=1.2; const a=.72+.28*Math.sin(t*1.7+x), g=ctx.createRadialGradient(x,y,w*.08,x,y,w*1.15); g.addColorStop(0,`rgba(255,226,120,${.95*a})`); g.addColorStop(.4,`rgba(255,190,50,${.55*a})`); g.addColorStop(1,'rgba(255,170,20,0)');
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=g; ctx.fillRect(x-w*1.2,y-w*1.2,w*2.4,w*2.4); ctx.restore();
}
function glints(ctx,x,y,w,t){
  if (calm()) t=1.2; ctx.save(); ctx.globalCompositeOperation='lighter';
  for (let i=0;i<6;i++){ const u=(t*.42+i*.37)%1, n=Math.floor(t*.42+i*.37), an=i*2.4+n*1.7, d=w*(.22+((i*7+n*3)%5)*.1), X=x+Math.cos(an)*d*1.15, Y=y+Math.sin(an)*d*.85, r=w*.24*Math.sin(u*Math.PI); ctx.fillStyle='rgba(255,240,170,.95)'; ctx.beginPath(); for (let k=0;k<8;k++){ const q=k%2?r*.16:r; ctx[k?'lineTo':'moveTo'](X+Math.cos(k*Math.PI/4)*q,Y+Math.sin(k*Math.PI/4)*q); } ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
/* 空の鳶。地図を升目に分け、升ごとに決まった鳶が輪を描く。寄るほど升が広がるので、そのぶん数を足す */
const KCELL=70, KPCT=60;
function kiteShape(x,s,flap){ const f=1-flap*.35; x.beginPath(); x.moveTo(s*.34,0); x.quadraticCurveTo(s*.2,-s*.07,s*.14,-s*.12*f); x.lineTo(s*.12,-s*.42*f); x.lineTo(s*.0,-s*.78*f); x.lineTo(-s*.1,-s*.74*f); x.lineTo(-s*.1,-s*.4*f); x.lineTo(-s*.12,-s*.08); x.lineTo(-s*.42,-s*.14); x.lineTo(-s*.36,0); x.lineTo(-s*.42,s*.14); x.lineTo(-s*.12,s*.08); x.lineTo(-s*.1,s*.4*f); x.lineTo(-s*.1,s*.74*f); x.lineTo(0,s*.78*f); x.lineTo(s*.12,s*.42*f); x.lineTo(s*.14,s*.12*f); x.quadraticCurveTo(s*.2,s*.07,s*.34,0); x.closePath(); }
function kites(ctx,scene){
  const z=scene.cam.zoom; if (z<zoomFromPct(KPCT)-1e-6) return 0; const q=scene._mapPx(), C=MAP.clip, a=scene._screenToWorld(C.x,C.y), b=scene._screenToWorld(C.x+C.w,C.y+C.h), t=calm()?0:(scene.t||0), keep=Math.min(1,.3*zoomToPct(z)/100), s=clamp(16+z*2.6,24,46); let n=0;
  const i0=Math.floor((a.x-q.x)/q.k/KCELL)-1, i1=Math.floor((b.x-q.x)/q.k/KCELL)+1, j0=Math.floor((a.y-q.y)/q.k/KCELL)-1, j1=Math.floor((b.y-q.y)/q.k/KCELL)+1; ctx.save();
  for (let i=i0;i<=i1;i++) for (let j=j0;j<=j1;j++){ let h=(i*374761393+j*668265263)|0; h=Math.imul(h^h>>>13,1274126177); h=(h^h>>>16)>>>0; if ((h%1000)/1000>=keep) continue; const u=(h>>>10&255)/255, v=(h>>>18&255)/255, dir=h&1?1:-1, R=9+u*9, w=.16+v*.08, an=dir*(t*w)+u*6.28, dx=Math.sin(t*.031+v*6)*9;
    const wx=(i+.3+u*.4)*KCELL+dx+Math.cos(an)*R, wy=(j+.3+v*.4)*KCELL+Math.sin(an)*R*.7, p=scene._worldToScreen(q.x+wx*q.k,q.y+wy*q.k); if (p.x<C.x-60||p.x>C.x+C.w+60||p.y<C.y-60||p.y>C.y+C.h+60) continue; n++;
    const head=Math.atan2(Math.cos(an)*.7*dir,-Math.sin(an)*dir), beat=(t*.21+u)%1, flap=beat<.16?Math.abs(Math.sin(beat/.16*Math.PI*3)):0;
    ctx.save(); ctx.translate(p.x+s*.7,p.y+s*1.1); ctx.rotate(head); ctx.fillStyle='rgba(8,12,6,.26)'; kiteShape(ctx,s*.8,flap); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(head); kiteShape(ctx,s,flap); ctx.fillStyle='#5a3d25'; ctx.fill(); ctx.strokeStyle='rgba(24,14,8,.75)'; ctx.lineWidth=Math.max(1,s*.03); ctx.stroke(); const f=1-flap*.35; for (const d of [-1,1]){ poly(ctx,'#2b1b10',[s*.0,d*s*.77*f],[-s*.1,d*s*.73*f],[-s*.09,d*s*.56*f],[s*.05,d*s*.58*f]); poly(ctx,'#d8c39a',[s*.05,d*s*.56*f],[-s*.05,d*s*.55*f],[-s*.05,d*s*.44*f],[s*.08,d*s*.44*f]); } line(ctx,'#8a6338',s*.09,[-s*.16,0],[s*.2,0]); dot(ctx,s*.25,0,s*.07,s*.06,'#a98456'); ctx.restore(); }
  ctx.restore(); return n;
}
function where(scene,g){ const q=scene._mapPx(), s=scene._worldToScreen(q.x+g.x*q.k,q.y+g.y*q.k); s.w=SIZE*q.k*scene.cam.zoom; return s; }
function drawMap(ctx,scene){
  const z=scene.cam.zoom; if (!shown(z)) return 0; const st=scene.state, C=MAP.clip, still=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches); let n=0; ctx.save();
  for (const g of GOODS){ const s=where(scene,g); if (s.x<C.x-s.w||s.x>C.x+C.w+s.w||s.y<C.y-s.w||s.y>C.y+C.h+s.w) continue; n++; drawArt(ctx,g.art,s.x,s.y,s.w*(1+levelOf(st.provinces[g.pid])*.07),scene.t,still);
    if (z>=3.4){ const f=clamp(12+z*1.5,17,30), y=s.y+s.w*.36, mine=owner(st,g)===st.playerDaimyo, lv=mine?levelOf(st.provinces[g.pid]):0, txt=g.jp+(lv?' '+'●'.repeat(lv):''); ctx.font='700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineWidth=f*.24; ctx.lineJoin='round'; ctx.strokeStyle='rgba(16,14,8,.82)'; ctx.strokeText(txt,s.x,y); ctx.fillStyle=mine?'#ffe9b4':'#e9e4d4'; ctx.fillText(txt,s.x,y); } }
  ctx.restore(); return n;
}
function pick(scene,x,y){ if (!shown(scene.cam.zoom)) return null; return GOODS.find(g=>{ if (!scene.state.provinces[g.pid]||!DATA.provById[g.pid]) return false; const s=where(scene,g); return Math.abs(x-s.x)<Math.max(20,s.w*.45)&&Math.abs(y-s.y)<Math.max(16,s.w*.34); })||null; }
/* 産地の窓 */
const box=()=>({x:W/2-640,y:H/2-440,w:1280,h:880});
function buttons(scene,g,close){
  const st=scene.state, p=st.provinces[g.pid], B=box(), bs=[], mine=owner(st,g)===st.playerDaimyo, lv=levelOf(p);
  if (mine) bs.push({x:B.x+640,y:B.y+B.h-250,w:570,h:104,sz:34,ensz:19,jp:lv>=3?'これ以上は育たない':'産地を育てる（'+cost(p)+'貫）',en:lv>=3?'Fully grown':'Develop the craft',accent:'rgba(150,200,110,0.7)',on:lv<3&&st.daimyo[st.playerDaimyo].gold>=cost(p),action:()=>{ if (grow(st,g.pid)){ SFX.play('advice'); scene._save(); } }});
  bs.push({x:B.x+640,y:B.y+B.h-126,w:275,h:84,sz:28,ensz:16,jp:'城へ',en:'Go to castle',accent:'rgba(148,163,184,0.55)',action:()=>{ close(); scene._focusCastle(g.pid); }}); bs.push({x:B.x+935,y:B.y+B.h-126,w:275,h:84,sz:28,ensz:16,jp:'閉じる',en:'Close',accent:'rgba(148,163,184,0.55)',action:close}); return bs;
}
function draw(ctx,scene,g){
  const st=scene.state, p=st.provinces[g.pid], B=box(), A=ART[g.art], o=owner(st,g), lv=levelOf(p), d=o&&daimyoDef(st,o), still=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  ctx.save(); ctx.fillStyle='rgba(0,0,0,.4)'; ctx.fillRect(0,0,W,H); ctx.restore(); GameKit.UI.glassPanel(ctx,B.x,B.y,B.w,B.h,{radius:20,fill:'rgba(18,20,14,0.97)',stroke:'rgba(190,200,130,0.5)'});
  T(ctx,g.jp+' / '+g.en,W/2,B.y+34,{size:46,weight:'bold',color:'#f3e6b0',align:'center'}); ctx.save(); ctx.beginPath(); ctx.roundRect(B.x+60,B.y+130,540,400,14); ctx.clip(); const v=ctx.createLinearGradient(0,B.y+130,0,B.y+530); v.addColorStop(0,'#54663c'); v.addColorStop(1,'#39482a'); ctx.fillStyle=v; ctx.fillRect(B.x+60,B.y+130,540,400); drawArt(ctx,g.art,B.x+330,B.y+336,590,scene.t,still); ctx.restore();
  const x=B.x+640; T(ctx,castleNameForProvince(DATA.provById[g.pid])+'の産地',x,B.y+136,{size:34,weight:'bold',color:'#f5f0dd'}); T(ctx,(d?d.nameJP+'家の領':'主のいない地'),x,B.y+186,{size:27,color:'#c9c4a8'});
  T(ctx,LEVEL[lv]+' / '+LEVEL_EN[lv],x,B.y+240,{size:30,weight:'bold',color:'#cfe39a'}); for (let i=0;i<3;i++){ ctx.fillStyle=i<lv?'#cfe39a':'rgba(207,227,154,.2)'; ctx.beginPath(); ctx.arc(x+14+i*38,B.y+304,12,0,Math.PI*2); ctx.fill(); }
  const base=SPECIALTY_PRODUCTS[g.pid].bonus; T(ctx,'毎月の収入 金+'+(base+lv*20)+'貫',x,B.y+346,{size:28,color:'#f5f0dd'}); T(ctx,'旬は'+g.m+'月 / Season: '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][g.m-1],x,B.y+398,{size:28,weight:'bold',color:'#ffcf8a'}); T(ctx,'旬の恵み '+yieldText(g,lv),x,B.y+444,{size:27,color:'#f5f0dd'}); if (lv<3) T(ctx,'育てると '+yieldText(g,lv+1),x,B.y+488,{size:24,color:'#cfe39a'});
  let y=B.y+566, s=''; ctx.save(); ctx.font='27px "Hiragino Sans","Yu Gothic","Segoe UI",sans-serif'; const out=[]; for (const ch of A.tip){ if (ctx.measureText(s+ch).width>530&&!'、。'.includes(ch)){ out.push(s); s=ch; } else s+=ch; } out.push(s); ctx.restore(); out.forEach((l,i)=>T(ctx,l,B.x+64,y+i*40,{size:27,color:'#ddd7bf'}));
  if (o!==st.playerDaimyo) T(ctx,'城を手に入れれば、この産地も手に入る',x,B.y+B.h-220,{size:26,color:'#c9c4a8'});
}
window.SengokuBounty={FROM_PCT,SIZE,CREW,steam,gleam,glints,kites,GOODS,ART,LEVEL,init,byPid,levelOf,cost,grow,monthly,yieldOf,yieldText,drawMap,drawArt,sprite,scene,beast,pick,where,buttons,draw,owner};
})();
