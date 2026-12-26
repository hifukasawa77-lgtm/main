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
  ["murakami","村上城","三面川の鮭","Miomote Salmon","fish",10,1316.6,315.9,"siro_ichi_6751_4e0a_57ce"],
  ["hakko","魚津城","越中の八講布","Etchu Hemp Cloth","ramie",7,1034.4,407.5,"uozu_etchu"],
  ["noto","七尾城","能登の揚浜塩","Noto Salt","salt",8,978.8,350.8,"noto"],
  ["kaga","大聖寺城","加賀絹","Kaga Silk","silk",6,918.6,437,"siro_ichi_5927_8056_5bfa_57ce"],
  ["washi","一乗谷城","越前和紙","Echizen Paper","paper",12,875.2,467.2,"echizen"],
  ["saba","後瀬山城","若狭の鯖","Wakasa Mackerel","fish",10,806.5,509.3,"nochiseyama_wakasa"],
  ["kiso","木曽福島城","木曽馬","Kiso Horses","horse",5,1070.6,510.8,"siro_ichi_6728_66fd_798f_5cf6_57ce"],
  ["budo","岩殿城","甲州葡萄","Koshu Grapes","grape",9,1234.6,556.2,"siro_ichi_5ca9_6bbf_57ce"],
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
function drawArt(ctx,art,x,y,w,t,still){ const c=sprite(art), k=w/SW; if (!c) return; ctx.drawImage(c,x-w/2,y-SH*k/2,w,SH*k); const s=SMOKE[art]; if (s&&!still) for (let i=0;i<6;i++){ const u=(t*.13+i/6)%1; ctx.fillStyle='rgba(214,210,204,'+(.30*Math.sin(u*Math.PI)).toFixed(3)+')'; ctx.beginPath(); ctx.arc(x-w/2+(s[0]+u*58+Math.sin(t+i)*5)*k,y-SH*k/2+(s[1]-u*110)*k,(9+u*26)*k,0,Math.PI*2); ctx.fill(); } }
/* 地図の上へ。引いた眺めでは城の名と混み合うので、寄ったときだけ見せる */
const FROM=2.6, FULL=4, SIZE=24;
function where(scene,g){ const q=scene._mapPx(), s=scene._worldToScreen(q.x+g.x*q.k,q.y+g.y*q.k); s.w=SIZE*q.k*scene.cam.zoom; return s; }
function drawMap(ctx,scene){
  const z=scene.cam.zoom, a=clamp((z-FROM)/(FULL-FROM),0,1); if (!a) return 0; const st=scene.state, C=MAP.clip, still=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches); let n=0; ctx.save(); ctx.globalAlpha=a;
  for (const g of GOODS){ const s=where(scene,g); if (s.x<C.x-s.w||s.x>C.x+C.w+s.w||s.y<C.y-s.w||s.y>C.y+C.h+s.w) continue; n++; drawArt(ctx,g.art,s.x,s.y,s.w*(1+levelOf(st.provinces[g.pid])*.07),scene.t,still);
    if (z>=3.4){ const f=clamp(12+z*1.5,17,30), y=s.y+s.w*.36, mine=owner(st,g)===st.playerDaimyo, lv=mine?levelOf(st.provinces[g.pid]):0, txt=g.jp+(lv?' '+'●'.repeat(lv):''); ctx.font='700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineWidth=f*.24; ctx.lineJoin='round'; ctx.strokeStyle='rgba(16,14,8,.82)'; ctx.strokeText(txt,s.x,y); ctx.fillStyle=mine?'#ffe9b4':'#e9e4d4'; ctx.fillText(txt,s.x,y); } }
  ctx.restore(); return n;
}
function pick(scene,x,y){ if (scene.cam.zoom<3.2) return null; return GOODS.find(g=>{ if (!scene.state.provinces[g.pid]||!DATA.provById[g.pid]) return false; const s=where(scene,g); return Math.abs(x-s.x)<s.w*.42&&Math.abs(y-s.y)<s.w*.3; })||null; }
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
window.SengokuBounty={GOODS,ART,LEVEL,init,byPid,levelOf,cost,grow,monthly,yieldOf,yieldText,drawMap,drawArt,sprite,scene,beast,pick,where,buttons,draw,owner};
})();
