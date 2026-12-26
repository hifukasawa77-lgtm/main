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

/* ---- 絵 ---- 光は左上から。写実の地図になじむよう、色はくすませる */
const SW=480, SH=330; let seed=1; const rnd=(a=1,b)=>{ seed=(seed*16807)%2147483647; const r=seed/2147483647; return b===undefined?r*a:a+r*(b-a); };
const cv=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }, hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
const dot=(x,X,Y,rx,ry,c,rot=0)=>{ x.fillStyle=c; x.beginPath(); x.ellipse(X,Y,rx,ry??rx,rot,0,6.2832); x.fill(); }, line=(x,c,w,...p)=>{ x.strokeStyle=c; x.lineWidth=w; x.beginPath(); p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1])); x.stroke(); }, poly=(x,c,...p)=>{ x.fillStyle=c; x.beginPath(); p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1])); x.closePath(); x.fill(); };
/* 田畑の地面。ふちは不ぞろいに、まわりの野へ溶け込ませる */
function ground(x,H,S,L,body,box=[36,70,408,214]){
  const c=cv(SW,SH), y=c.getContext('2d'), [bx,by,bw,bh]=box; y.fillStyle=hsl(H,S,L); y.fillRect(0,0,SW,SH);
  for (let i=0;i<900;i++) dot(y,rnd(SW),rnd(SH),rnd(1,5),rnd(.8,2.4),hsl(H+rnd(-9,9),S,L+rnd(-7,8),.35)); if (body) body(y);
  const m=cv(SW,SH), z=m.getContext('2d'); z.shadowColor='#000'; z.shadowBlur=20; z.fillStyle='#000'; z.beginPath(); const n=26; for (let i=0;i<=n;i++){ const a=i/n*6.2832, q=(v)=>Math.sign(v)*Math.pow(Math.abs(v),.62), j=i%n===0?1:rnd(.93,1.04); z[i?'lineTo':'moveTo'](bx+bw/2+q(Math.cos(a))*bw/2*j,by+bh/2+q(Math.sin(a))*bh/2*j); } z.fill();
  y.globalCompositeOperation='destination-in'; y.drawImage(m,0,0); x.drawImage(c,0,0);
}
const shade=(x,X,Y,rx,ry)=>{ const g=x.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,'rgba(12,14,6,.5)'); g.addColorStop(.6,'rgba(12,14,6,.28)'); g.addColorStop(1,'rgba(12,14,6,0)'); x.save(); x.translate(X,Y); x.scale(rx,ry); x.fillStyle=g; x.beginPath(); x.arc(0,0,1,0,6.2832); x.fill(); x.restore(); };
/* 畝: 奥から手前へ、少し斜めに。each(X,Y,奥行き0〜1) */
function rows(n,step,each,o={}){ const x0=o.x0??58, x1=o.x1??424, y0=o.y0??92, y1=o.y1??272; for (let r=0;r<n;r++){ const v=n>1?r/(n-1):0, Y=y0+(y1-y0)*v; for (let X=x0+(r%2)*step*.4;X<x1;X+=step*rnd(.86,1.14)) each(X,Y+rnd(-2,2)-(X-240)*.03,v,r); } }
function tree(x,X,Y,r,H,S,L,fruit,n=9){ shade(x,X+r*.5,Y+r*.25,r*1.25,r*.5); line(x,hsl(28,28,22),r*.22,[X,Y],[X,Y-r*.8]); for (let i=0;i<16;i++){ const a=rnd(6.28), q=rnd(.72)*r; dot(x,X+Math.cos(a)*q,Y-r*1.25+Math.sin(a)*q*.82,r*rnd(.3,.46),r*rnd(.26,.4),hsl(H+rnd(-8,8),S,L-9+rnd(-3,3))); } for (let i=0;i<15;i++){ const a=rnd(6.28), q=rnd(.62)*r; dot(x,X-r*.16+Math.cos(a)*q,Y-r*1.42+Math.sin(a)*q*.7,r*rnd(.14,.26),r*rnd(.12,.2),hsl(H+rnd(-6,10),S+4,L+rnd(1,10),.85)); } if (fruit) for (let i=0;i<n;i++){ const a=rnd(6.28), q=rnd(.85)*r, fx=X+Math.cos(a)*q, fy=Y-r*1.25+Math.sin(a)*q*.8; dot(x,fx,fy,r*.115,r*.115,fruit); dot(x,fx-r*.03,fy-r*.04,r*.04,r*.04,'rgba(255,255,255,.4)'); } }
function cedar(x,X,Y,h){ shade(x,X+h*.2,Y+2,h*.36,h*.11); line(x,hsl(22,34,24),h*.06,[X,Y],[X,Y-h*.4]); for (let i=0;i<7;i++){ const v=i/7, w=h*.25*(1-v*.86), yy=Y-h*.14-v*h*.8; poly(x,hsl(112+rnd(-8,8),24,16+v*7),[X-w,yy],[X-w*.4,yy+h*.035],[X+w*.3,yy+h*.03],[X+w,yy-h*.01],[X,yy-h*.24]); poly(x,hsl(96,26,28+v*8,.55),[X-w*.92,yy-1],[X-w*.3,yy],[X-w*.06,yy-h*.21]); } }
function hut(x,X,Y,w,o={}){ const h=w*.34, r=w*.42, t=o.roof||[36,26,40]; shade(x,X+w*.62,Y,w*.72,w*.2); poly(x,hsl(30,20,o.wall||38),[X,Y-h],[X+w,Y-h],[X+w,Y],[X,Y]); poly(x,hsl(28,22,26),[X+w*.56,Y-h],[X+w,Y-h],[X+w,Y],[X+w*.56,Y]); poly(x,o.door||'#1d1510',[X+w*.2,Y-h*.82],[X+w*.42,Y-h*.82],[X+w*.42,Y],[X+w*.2,Y]); for (let i=0;i<5;i++) line(x,'rgba(30,20,12,.45)',1.2,[X+w*i/4,Y-h],[X+w*i/4,Y]);
  poly(x,hsl(t[0],t[1],t[2]),[X-w*.12,Y-h*.92],[X+w*.16,Y-h-r],[X+w*.84,Y-h-r],[X+w*1.12,Y-h*.92]); poly(x,hsl(t[0],t[1],t[2]-14,.75),[X+w*.7,Y-h*.92],[X+w*.7,Y-h-r],[X+w*.84,Y-h-r],[X+w*1.12,Y-h*.92]); for (let i=0;i<22;i++){ const u=rnd(), a=X-w*.1+u*w*1.2, b=X+w*.16+u*w*.68; line(x,hsl(t[0],t[1],t[2]+rnd(-12,10),.5),1.3,[a,Y-h*.94],[b,Y-h-r]); } line(x,hsl(t[0],t[1]-6,t[2]-16),w*.045,[X+w*.13,Y-h-r],[X+w*.87,Y-h-r]); }
let crew=null; // 産地の絵を描くあいだは、働く人を焼き込まずに集めておき、地図の上で動かす
function man(x,X,Y,s,c){ if (crew){ crew.push([X,Y,s,c]); return; } shade(x,X+s*.3,Y,s*.6,s*.2); line(x,'#3a2c20',s*.16,[X-s*.1,Y],[X-s*.08,Y-s*.4]); line(x,'#3a2c20',s*.16,[X+s*.14,Y],[X+s*.08,Y-s*.4]); poly(x,c,[X-s*.2,Y-s*.34],[X+s*.22,Y-s*.34],[X+s*.15,Y-s*.84],[X-s*.13,Y-s*.84]); dot(x,X,Y-s*.95,s*.12,s*.13,'#b98d68'); poly(x,'#c4a76c',[X-s*.3,Y-s*.95],[X+s*.3,Y-s*.95],[X,Y-s*1.2]); }
function bush(x,X,Y,w,h,H,S,L){ shade(x,X+w*.3,Y+h*.2,w*1.1,h*.5); for (let i=0;i<5;i++) dot(x,X+rnd(-w,w)*.6,Y-h*rnd(.2,.65),w*rnd(.42,.62),h*rnd(.3,.45),hsl(H+rnd(-7,7),S,L+rnd(-6,2))); for (let i=0;i<4;i++) dot(x,X-w*.12+rnd(-w,w)*.5,Y-h*rnd(.55,.9),w*rnd(.18,.3),h*rnd(.12,.2),hsl(H,S+4,L+rnd(6,13),.8)); }
function beast(x,X,Y,s,c,m,ox,dir=1){ x.save(); x.translate(X,Y); x.scale(dir,1); shade(x,s*.1,0,s*.8,s*.16); for (const l of [-.38,-.28,.26,.36]) line(x,c,s*.09,[l*s,-s*.42],[l*s+s*.02,0]); dot(x,0,-s*.55,s*.48,s*.22,c); dot(x,-s*.08,-s*.64,s*.36,s*.09,'rgba(255,235,205,.16)'); if (ox){ poly(x,c,[s*.32,-s*.72],[s*.62,-s*.72],[s*.78,-s*.44],[s*.62,-s*.36],[s*.36,-s*.42]); line(x,'#d8cba8',s*.045,[s*.56,-s*.7],[s*.7,-s*.86]); } else { poly(x,c,[s*.24,-s*.6],[s*.54,-s*1.06],[s*.86,-s*.86],[s*.82,-s*.76],[s*.6,-s*.8],[s*.44,-s*.42]); line(x,m,s*.1,[s*.24,-s*.7],[s*.5,-s*1.06]); } line(x,m,s*.07,[-s*.46,-s*.6],[-s*.56,-s*.2]); x.restore(); }
function fence(x,pts){ for (let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i], n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/26); for (const k of [-15,-8]) line(x,'#6f5638',3,[a[0],a[1]+k],[b[0],b[1]+k]); for (let j=0;j<=n;j++){ const X=a[0]+(b[0]-a[0])*j/n, Y=a[1]+(b[1]-a[1])*j/n; line(x,'#4e3b26',4,[X,Y],[X,Y-20]); } } }
function smokeHut(x,X,Y,w){ hut(x,X,Y,w); }
const PAINT={
  ramie(x){ ground(x,58,24,28); hut(x,344,98,64); rows(8,8.5,(X,Y,v)=>{ if (X>300&&Y>196) return; const h=rnd(38,50); line(x,hsl(84,30,rnd(19,25)),2.4,[X,Y],[X+rnd(-2,3),Y-h]); for (let i=0;i<5;i++){ const q=Y-h*(.32+i*.16); dot(x,X+(i%2?5:-5),q,6.2,3.1,hsl(rnd(88,108),30,rnd(25,37)),i%2?.5:-.5); } dot(x,X,Y-h,5,3.4,hsl(80,36,rnd(42,52))); });
    for (const y of [232,272]){ line(x,'#5b4329',4,[312,y],[312,y-44]); line(x,'#5b4329',4,[424,y],[424,y-44]); line(x,'#7b6040',4,[306,y-43],[430,y-43]); for (let X=316;X<422;X+=5) line(x,hsl(48,rnd(30,44),rnd(66,80)),4,[X,y-42],[X+rnd(-2,2),y-rnd(6,14)]); } man(x,296,262,30,'#40566b'); man(x,268,286,30,'#7a4b3a'); },
  cotton(x){ ground(x,32,28,31,y=>rows(7,400,(X,Y)=>line(y,hsl(28,26,22,.6),9,[30,Y+8],[450,Y-4]))); rows(7,25,(X,Y)=>{ bush(x,X,Y,12,20,92,24,29); for (let i=0;i<5;i++) dot(x,X+rnd(-12,12),Y-rnd(4,19),rnd(3,4.6),rnd(2.8,4),hsl(44,24,rnd(86,95))); }); man(x,212,196,30,'#4a5f74'); man(x,350,250,31,'#7d5a3c'); },
  flower(x){ ground(x,46,30,30); rows(9,14,(X,Y)=>{ line(x,hsl(86,30,24),2.4,[X,Y],[X,Y-18]); dot(x,X-4,Y-9,5,2.6,hsl(92,30,30),-.5); dot(x,X+4,Y-7,5,2.6,hsl(92,30,27),.5); const h=rnd(24,42); dot(x,X,Y-19,5.4,4.4,hsl(h,78,48)); dot(x,X-1.4,Y-21,3,2.2,hsl(h+8,84,62)); }); man(x,168,206,31,'#6b4358'); man(x,330,172,30,'#40566b'); },
  indigo(x){ ground(x,40,24,28,y=>rows(8,400,(X,Y)=>line(y,hsl(30,24,20,.6),8,[30,Y+8],[450,Y-4]))); rows(8,15,(X,Y)=>{ if (X>292&&Y>184) return; bush(x,X,Y,9,19,rnd(150,168),26,24); if (rnd()<.3) dot(x,X,Y-18,1.8,4,hsl(340,38,64)); }); hut(x,322,206,92); for (let i=0;i<4;i++){ const X=310+i*30, Y=264; shade(x,X+5,Y+6,18,6); poly(x,'#6a4b2f',[X-12,Y-14],[X+12,Y-14],[X+10,Y+4],[X-10,Y+4]); dot(x,X,Y-14,12,5,'#1d3357'); dot(x,X-3,Y-15,5,1.8,'#3f64a0'); } },
  rush(x){ ground(x,196,22,34,y=>{ for (let i=0;i<60;i++) line(y,'rgba(214,230,232,.16)',2,[rnd(SW),rnd(60,290)],[rnd(SW),rnd(60,290)]); }); for (const [a,b] of [[[30,180],[450,166]],[[236,66],[256,288]]]) line(x,hsl(68,22,32),9,a,b); rows(10,7,(X,Y)=>{ if (Math.abs(Y-176+(X-240)*.03)<9||Math.abs(X-246)<8) return; for (let i=0;i<3;i++) line(x,hsl(rnd(98,122),30,rnd(23,37)),1.7,[X+i*2,Y],[X+i*2+rnd(-3,5),Y-rnd(20,30)]); }); man(x,340,238,31,'#7a4b3a'); },
  tea(x){ ground(x,44,28,30); for (let r=0;r<8;r++){ const Y=92+r*26; shade(x,240,Y+9,196,9); for (let X=58;X<426;X+=8){ const y=Y+Math.sin(X*.013+r*.3)*9; dot(x,X,y-5,9,11,hsl(rnd(96,110),32,rnd(18,23))); } for (let X=56;X<422;X+=6){ const y=Y+Math.sin(X*.013+r*.3)*9; dot(x,X+rnd(-2,2),y-12,rnd(3,5),rnd(2,3.4),hsl(rnd(78,94),40,rnd(33,47))); } } man(x,176,184,30,'#8a3f3a'); man(x,300,236,31,'#40566b'); },
  orchard(x,f){ const G={mikan:[104,34,25,'#e08a26',12],ume:[92,28,31,'#b9c26a',11],kuri:[84,30,27,'#a9b45c',9]}[f]; ground(x,74,26,30); rows(4,72,(X,Y)=>tree(x,X+14,Y+14,25,...G),{y0:104,y1:268,x0:58,x1:404}); if (f==='kuri') for (let i=0;i<26;i++) dot(x,rnd(70,410),rnd(110,280),3,2.4,'#5d3219'); man(x,226,278,31,'#40566b'); for (let i=0;i<3;i++){ const X=264+i*24; dot(x,X,274,11,6,'#8a6a3e'); for (let j=0;j<5;j++) dot(x,X+rnd(-7,7),270+rnd(-3,2),3,3,f==='kuri'?'#6b3a1e':G[3]); } },
  grape(x){ ground(x,52,24,30); for (let r=0;r<4;r++){ const Y=120+r*50; for (let X=66;X<=420;X+=44) line(x,'#5b4329',4,[X,Y],[X,Y-38]); shade(x,244,Y+3,190,9); for (let X=56;X<430;X+=8) dot(x,X,Y-38+rnd(-6,6),rnd(8,12),rnd(6,9),hsl(rnd(88,108),32,rnd(23,35))); for (let X=68;X<424;X+=17){ const h=rnd(286,312); for (let i=0;i<7;i++) dot(x,X+rnd(-4,4),Y-27+i*2.3,2.9,2.9,hsl(h,30,rnd(26,42))); } for (let X=60;X<424;X+=10) dot(x,X,Y-44+rnd(-3,3),4.6,3,hsl(82,40,rnd(40,50),.8)); } man(x,204,284,31,'#7a4b3a'); },
  silk(x){ ground(x,66,24,30); rows(4,42,(X,Y)=>{ if (X>246&&Y>150) return; tree(x,X,Y+8,16,88,34,31); },{y0:104,y1:272,x0:62,x1:414}); hut(x,276,236,124,{roof:[38,28,42]}); for (let i=0;i<4;i++){ const X=272+i*38, Y=272; shade(x,X+4,Y+4,20,7); dot(x,X,Y,17,8,'#8e6d42'); dot(x,X,Y-1,14,6,'#b89a68'); for (let j=0;j<11;j++) dot(x,X+rnd(-11,11),Y-1+rnd(-4,3),2.6,1.8,'#f2ecdc'); } man(x,238,280,31,'#8a3f3a'); },
  paper(x){ ground(x,72,20,31,y=>{ y.strokeStyle=hsl(200,30,44); y.lineWidth=24; y.beginPath(); y.moveTo(20,236); y.bezierCurveTo(140,196,260,300,460,250); y.stroke(); y.strokeStyle='rgba(226,240,244,.4)'; y.lineWidth=5; y.stroke(); }); hut(x,70,186,130); for (let r=0;r<2;r++) for (let i=0;i<5;i++){ const X=236+i*38, Y=138+r*66; shade(x,X+18,Y+2,22,6); poly(x,'#7a5a38',[X,Y],[X+28,Y],[X+34,Y-46],[X+6,Y-46]); poly(x,'#f1ecdd',[X+4,Y-4],[X+14,Y-4],[X+19,Y-42],[X+9,Y-42]); poly(x,'#e3dcc8',[X+17,Y-4],[X+26,Y-4],[X+31,Y-42],[X+22,Y-42]); } man(x,220,222,31,'#40566b'); man(x,176,276,31,'#7a4b3a'); },
  kiln(x){ ground(x,30,24,32); for (let i=0;i<9;i++) tree(x,64+i*44,92+rnd(-8,6),19,96,24,24); for (let i=6;i>=0;i--){ const X=126+i*36, Y=246-i*19, r=33-i*1.2; shade(x,X+12,Y+4,r*1.3,12); x.fillStyle=hsl(20,27,36-i); x.beginPath(); x.ellipse(X,Y,r,r*.92,0,Math.PI,0); x.fill(); x.fillStyle=hsl(26,30,49,.5); x.beginPath(); x.ellipse(X-6,Y-6,r*.7,r*.66,0,Math.PI,5.4); x.fill(); if (i%2===0) dot(x,X+r*.3,Y-7,6,7,'#241008'); } dot(x,108,240,12,15,'#2a0f06'); dot(x,108,244,8,9,'#ff9a3c'); dot(x,108,246,4,5,'#ffe2a0'); for (let i=0;i<9;i++){ const X=252+(i%5)*34+(i>4?16:0), Y=i>4?286:264; shade(x,X+4,Y+2,13,5); dot(x,X,Y-9,9,11,hsl(18+rnd(12),32,rnd(28,42))); dot(x,X-3,Y-12,2.6,4,'rgba(255,230,200,.3)'); dot(x,X,Y-19,5.4,2.4,'#1f130c'); } for (let i=0;i<10;i++) dot(x,48+(i%4)*11+(i>7?6:0),282-Math.floor(i/4)*9,5.4,5,hsl(32,32,44)); man(x,82,268,31,'#5d4a3a'); },
  forge(x){ ground(x,28,14,27); for (let i=0;i<7;i++) tree(x,70+i*56,96+rnd(-8,6),21,100,20,22); hut(x,150,240,172,{roof:[30,20,32],door:'#ff8a2e'}); const g=x.createRadialGradient(204,226,4,204,226,70); g.addColorStop(0,'rgba(255,170,70,.65)'); g.addColorStop(1,'rgba(255,120,30,0)'); x.fillStyle=g; x.fillRect(130,150,150,130); for (let i=0;i<46;i++) dot(x,74+rnd(-30,34),262-rnd(26)*(1-rnd(.5)),rnd(3,6),rnd(3,5),hsl(24,6,rnd(8,20))); for (let i=0;i<7;i++){ const X=342+i%4*22, Y=262+(i>3?16:0); shade(x,X+2,Y+3,13,4); poly(x,hsl(212,9,rnd(36,48)),[X-10,Y],[X+9,Y+1],[X+7,Y-8],[X-7,Y-9]); line(x,'rgba(230,238,246,.5)',1.6,[X-7,Y-9],[X+6,Y-8]); } man(x,300,276,32,'#5d4a3a'); man(x,128,284,32,'#40566b'); },
  wood(x){ ground(x,82,20,25); for (let r=0;r<4;r++) for (let i=0;i<8;i++){ if (r>1&&i>3) continue; cedar(x,64+i*48+(r%2)*22+rnd(-6,6),128+r*42,rnd(84,104)); } for (let r=0;r<3;r++) for (let i=0;i<5-r;i++){ const X=290+i*24+r*12, Y=270-r*20; if (!r&&!i) shade(x,350,276,86,14); poly(x,hsl(24,34,30),[X,Y-11],[X+38,Y-29],[X+38,Y-7],[X,Y+11]); dot(x,X,Y,10.6,11,hsl(33,44,58)); dot(x,X,Y,6,6.4,hsl(30,42,48)); dot(x,X,Y,2.4,2.6,hsl(28,40,36)); } man(x,262,284,32,'#7a4b3a'); },
  pasture(x,ox){ ground(x,82,30,33,y=>{ for (let i=0;i<700;i++){ const X=rnd(SW), Y=rnd(SH); line(y,hsl(rnd(70,96),32,rnd(26,44),.7),1.5,[X,Y],[X+rnd(-2,3),Y-rnd(4,9)]); } }); fence(x,[[58,112],[240,92],[424,108]]); tree(x,96,150,26,94,28,27); const L=ox?[[160,168,1],[272,148,-1],[352,206,1],[226,240,-1]]:[[170,158,1],[258,142,-1],[340,176,1],[214,222,1],[312,246,-1],[130,232,1]]; L.forEach(([X,Y,d],i)=>beast(x,X,Y,ox?58:52,ox?['#241a16','#2f211b'][i%2]:['#5a3520','#3a251a','#7a5130','#8b8178'][i%4],ox?'#17100d':'#1c130f',ox,d)); fence(x,[[58,112],[50,272],[236,292],[430,272],[424,108]]); man(x,388,250,32,'#40566b'); },
  salt(x){ ground(x,40,22,56,y=>{ for (let r=0;r<3;r++) for (let c=0;c<3;c++){ const X=58+c*92, Y=100+r*62; poly(y,hsl(38,20,48),[X,Y],[X+82,Y-5],[X+80,Y+48],[X-4,Y+52]); for (let k=0;k<9;k++) line(y,'rgba(255,248,228,.42)',2,[X+3,Y+4+k*5],[X+78,Y+k*5]); } }); hut(x,342,184,92); for (const [X,Y,s] of [[352,256,22],[394,264,17],[322,272,14]]){ shade(x,X+6,Y,s*1.2,s*.35); poly(x,'#f5f3ec',[X-s,Y],[X+s,Y],[X+s*.2,Y-s],[X-s*.2,Y-s]); poly(x,'rgba(150,164,180,.5)',[X+s*.1,Y],[X+s,Y],[X+s*.2,Y-s]); } man(x,150,180,32,'#40566b'); man(x,258,244,32,'#7a4b3a'); line(x,'#8b6a44',3,[150,164],[182,182]); },
  fish(x){ ground(x,40,24,58); for (let r=0;r<3;r++){ const Y=132+r*46; for (const X of [64,150,236]) line(x,'#5b4329',4,[X,Y],[X,Y-34]); line(x,'#7b6040',3.4,[58,Y-33],[242,Y-33]); shade(x,150,Y+3,96,7); for (let X=68;X<236;X+=11){ poly(x,hsl(206,14,rnd(52,68)),[X-3.4,Y-31],[X+3.4,Y-31],[X+2.2,Y-14],[X,Y-9],[X-2.2,Y-14]); line(x,'rgba(255,255,255,.5)',1.2,[X-1.4,Y-29],[X-1,Y-16]); } } for (const [X,Y,s] of [[284,150,1],[318,206,1.1],[276,264,1]]){ shade(x,X+52*s,Y+6,66*s,11); poly(x,'#5d3f26',[X,Y-14*s],[X+108*s,Y-20*s],[X+92*s,Y+5*s],[X+16*s,Y+7*s]); poly(x,'#2d1d12',[X+9*s,Y-13*s],[X+97*s,Y-17*s],[X+88*s,Y-8*s],[X+17*s,Y-6*s]); line(x,'#9b7a50',3,[X,Y-14*s],[X+108*s,Y-20*s]); } man(x,262,204,32,'#40566b'); man(x,120,282,32,'#7a4b3a'); },
  sake(x){ ground(x,38,20,36); tree(x,76,132,24,96,26,25); hut(x,96,206,232,{roof:[214,8,30],wall:78}); dot(x,192,146,11,11,'#7a5a2c'); dot(x,189,143,5,5,'#a5833f'); for (let i=0;i<8;i++){ const X=316+(i%4)*30-(i>3?16:0), Y=i>3?278:246; shade(x,X+4,Y+3,18,6); poly(x,hsl(34,42,46),[X-13,Y-30],[X+13,Y-30],[X+11,Y],[X-11,Y]); poly(x,'rgba(50,28,12,.3)',[X+3,Y-30],[X+13,Y-30],[X+11,Y],[X+3,Y]); for (const k of [-24,-7]) line(x,'#5e4524',2.4,[X-12.4,Y+k],[X+12.4,Y+k]); dot(x,X,Y-30,13,5,hsl(36,40,60)); } man(x,250,264,33,'#40566b'); man(x,130,268,33,'#7a4b3a'); }
};
const SMOKE={kiln:[338,112],forge:[236,130],salt:[388,136]}, sprites={}, CREW={}, FIELD=/ramie|cotton|flower|indigo|rush|tea|mikan|ume|kuri|grape|silk/;
function sprite(art){
  if (sprites[art]) return sprites[art]; const c=cv(SW,SH), x=c.getContext('2d'); x.lineCap='round'; x.lineJoin='round'; seed=art.split('').reduce((a,q)=>a*31+q.charCodeAt(0)|0,7)&0x7fffffff||1;
  crew=[];
  if (art==='horse'||art==='cattle') PAINT.pasture(x,art==='cattle'); else if (/mikan|ume|kuri/.test(art)) PAINT.orchard(x,art); else PAINT[art](x);
  if (FIELD.test(art)) for (const [X,Y,q] of [[142,190,'#40566b'],[286,206,'#8a3f3a'],[206,268,'#5d6b3a'],[250,150,'#7a4b3a']]) if (crew.length<4&&crew.every(m=>Math.hypot(m[0]-X,m[1]-Y)>40)) crew.push([X,Y,31,q]);
  CREW[art]=crew.sort((a,b)=>a[1]-b[1]); crew=null; return sprites[art]=c;
}
/* 働く人。畑では鍬を振るい、畝をゆっくり進む。ほかの産地では荷を持ち上げる */
function worker(x,X,Y,s,c,t,hoe){
  const w=t*.22+X, dir=Math.cos(w)>=0?1:-1, a=(t*.62+X*.37)%1, lift=a<.55?a/.55:1-(a-.55)/.45, up=lift*lift*(3-2*lift), lean=.55-up*.4;
  x.save(); x.translate(X+Math.sin(w)*s*.55,Y); x.scale(dir,1); x.fillStyle='rgba(12,14,6,.32)'; x.beginPath(); x.ellipse(s*.1,0,s*.5,s*.14,0,0,6.2832); x.fill();
  const hx=Math.sin(lean)*s*.52, hy=-s*.4-Math.cos(lean)*s*.52; x.lineCap='round'; line(x,'#33271c',s*.15,[-s*.16,0],[-s*.02,-s*.42]); line(x,'#33271c',s*.15,[s*.17,0],[s*.02,-s*.42]); line(x,c,s*.34,[0,-s*.44],[hx*.82,hy+s*.12]);
  const an=hoe?1.05-up*2.3:.7-up*1.5, gx=hx*.8+Math.cos(an)*s*.34, gy=hy+s*.2+Math.sin(an)*s*.34; line(x,'#b98d68',s*.1,[hx*.8,hy+s*.18],[gx,gy]);
  if (hoe){ const ex=gx+Math.cos(an)*s*.5, ey=gy+Math.sin(an)*s*.5; line(x,'#8b6a44',s*.075,[gx-Math.cos(an)*s*.2,gy-Math.sin(an)*s*.2],[ex,ey]); line(x,'#c3c7c9',s*.12,[ex,ey],[ex-Math.sin(an)*-s*.02-s*.13,ey+s*.12]); } else { x.fillStyle='#8a6a3e'; x.fillRect(gx-s*.1,gy-s*.16,s*.3,s*.24); }
  dot(x,hx,hy,s*.12,s*.13,'#b98d68'); poly(x,'#d3b87c',[hx-s*.3,hy+s*.01],[hx+s*.3,hy+s*.01],[hx+s*.02,hy-s*.25]); x.restore();
}
function drawArt(ctx,art,x,y,w,t,still){ const c=sprite(art), k=w/SW; ctx.drawImage(c,x-w/2,y-SH*k/2,w,SH*k); ctx.save(); ctx.translate(x-w/2,y-SH*k/2); ctx.scale(k,k); for (const m of CREW[art]) worker(ctx,m[0],m[1],m[2]*1.4,m[3],still?0:t,FIELD.test(art)); ctx.restore(); const s=SMOKE[art]; if (s&&!still) for (let i=0;i<6;i++){ const u=(t*.13+i/6)%1; ctx.fillStyle='rgba(214,210,204,'+(.30*Math.sin(u*Math.PI)).toFixed(3)+')'; ctx.beginPath(); ctx.arc(x-w/2+(s[0]+u*58+Math.sin(t+i)*5)*k,y-SH*k/2+(s[1]-u*110)*k,(9+u*26)*k,0,Math.PI*2); ctx.fill(); } }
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
window.SengokuBounty={FROM_PCT,SIZE,kit:{SW,SH,cv,hsl,rnd,reseed:n=>{ seed=n; },dot,line,poly,ground,shade,tree,cedar,hut,man},GOODS,ART,LEVEL,CREW,steam,gleam,glints,kites,init,byPid,levelOf,cost,grow,monthly,yieldOf,yieldText,drawMap,drawArt,sprite,beast,pick,where,buttons,draw,owner};
})();
