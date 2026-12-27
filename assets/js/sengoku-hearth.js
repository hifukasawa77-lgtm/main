/* 戦国風雲記の「囲炉裏ばなし」。家臣が自分から考えを持ち寄る。
   ・月の変わり目に、囲炉裏を囲んだ家臣が木札に考えを書いて出す。札を取ると、言い出した本人が仕事に当たる。
   ・見立て（うまくいく見込み）は人柄で偏る。豪胆な者は大きく、慎重な者は控えめに言う。
     当たり外れが人ごとに残るので、誰の言葉を信じるかは遊ぶ人が見極める。
   ・当たれば忠誠と戦功が上がり、外れれば本人が面目を失う。同時に任せられるのは2件まで。
   状態は state.hearth（今月の札）/ hearthJobs（進行中）/ hearthRec（当たり外れ）。無くても動く＝古い記録も読める。 */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), MAX_JOBS=2;
const nameOf=g=>DATA.genById[g]?DATA.genById[g].nameJP:'家臣', castle=pid=>castleNameForProvince(DATA.provById[pid]);
const jobs=st=>Array.isArray(st.hearthJobs)?st.hearthJobs:(st.hearthJobs=[]), rec=(st,g)=>(st.hearthRec=st.hearthRec||{})[g]||(st.hearthRec[g]={hit:0,miss:0});
const cap=(st,pid)=>DATA.provById[pid].kokudaka*4+(st.provinces[pid].castleLevel||1)*600;
const live=(st,pid)=>(st.provinces[pid].generals||[]).filter(g=>st.generals[g]&&st.generals[g].alive&&DATA.genById[g]);

/* 人柄: 世の武将の並みと比べて、いちばん抜けている力で決まる。off は見立ての偏り */
const TEMPER={
  bu:{jp:'豪胆',en:'Bold',off:.20,open:['殿、まどろっこしいことは抜きだ。','よし、わしに言わせてくれ。','腕が鳴って眠れぬ。']},
  chi:{jp:'策士',en:'Schemer',off:.10,open:['ひとつ、面白い手がある。','お耳を拝借。','表から行くばかりが道ではない。']},
  sei:{jp:'算用',en:'Reckoner',off:0,open:['帳面を何度も見直した。','数は嘘をつかぬ。','そろばんを弾いてみた。']},
  tou:{jp:'慎重',en:'Cautious',off:-.16,open:['差し出がましいとは思うが。','急がば回れと申す。','念のため、申しておきたい。']}
};
let mean=null;
const temper=g=>{ const K=['bu','chi','sei','tou'], s=DATA.genById[g].stats; if (!mean){ mean={}; K.forEach(k=>{ mean[k]=DATA.generals.reduce((a,x)=>a+x.stats[k],0)/DATA.generals.length; }); } return K.reduce((a,k)=>s[k]-mean[k]>s[a]-mean[a]?k:a,'tou'); };
const add=(p,k,n,lo,hi,def)=>{ p[k]=clamp((p[k]??def)+n,lo,hi); };

/* 考えの種類: key=使う力 cost=費用 mo=かかる月 at=言い出す条件（重み。0なら出ない） hit/miss=結果（文を返す） */
const KIND={
  field:{key:'sei',cost:90,mo:2,jp:'隠し田の申し出',en:'Hidden Fields',gain:'開発+7・民忠+3',
    say:c=>c+'には帳面に載らぬ田がある。咎めぬと約束すれば、村の方から名乗り出る。',
    at:(st,p)=>p.development<88?1:0, hit:(st,p)=>{ add(p,'development',7,0,100,0); add(p,'minchu',3,0,100,60); return '隠し田が次々と申し出られた（開発+7・民忠+3）'; }, miss:(st,p)=>{ add(p,'minchu',-4,0,100,60); return '村が身構えてしまった（民忠-4）'; }},
  market:{key:'sei',cost:60,mo:1,jp:'月夜の市',en:'Moonlit Market',gain:'金+190貫',
    say:c=>'満月の晩だけ'+c+'の門前を開け放ち、座の外の者にも商いをさせてみたい。',
    at:(st,p)=>p.development>=35?.8:0, hit:st=>{ st.daimyo[st.playerDaimyo].gold+=190; return '月夜の市は夜更けまで賑わった（金+190貫）'; }, miss:st=>{ st.daimyo[st.playerDaimyo].gold+=25; return '雲が出て客足が伸びなかった（金+25貫）'; }},
  pot:{key:'tou',cost:70,mo:1,jp:'大鍋の炊き出し',en:'The Great Pot',gain:'民忠+15',
    say:c=>c+'の辻に大鍋を据え、兵も百姓も同じ椀で食う。それだけで人の顔は変わる。',
    at:(st,p)=>(p.minchu??60)<55?1.2+(55-(p.minchu??60))/20:0, hit:(st,p)=>{ add(p,'minchu',15,0,100,60); return '同じ鍋を囲み、民の顔がほころんだ（民忠+15）'; }, miss:(st,p)=>{ add(p,'minchu',4,0,100,60); return '鍋が足りず、行き渡らなかった（民忠+4）'; }},
  youth:{key:'bu',cost:80,mo:1,jp:'力くらべの若衆',en:'Contest of Strength',gain:'兵+450',
    say:c=>c+'で相撲をやらせろ。勝った者も負けた者も、その足で槍を握るわ。',
    at:(st,p,pid,f)=>p.soldiers<cap(st,pid)-450?(f&&f.n>p.soldiers?1.5:.6):0, hit:(st,p)=>{ p.soldiers+=450; return '腕に覚えの若者が城へ集まった（兵+450）'; }, miss:(st,p)=>{ p.soldiers+=90; return '雨で土俵が流れ、わずかしか残らなかった（兵+90）'; }},
  letter:{key:'chi',cost:110,mo:1,far:1,jp:'宛名ちがいの文',en:'The Misdelivered Letter',gain:'敵の兵-15%・敵将の忠誠-6',
    say:(c,t)=>t+'の番兵の手に、わざと宛名を違えた文を落とす。疑いは槍より深く刺さる。',
    at:(st,p,pid,f)=>f&&f.n>800?1.1:0, hit:(st,p,j)=>{ const q=st.provinces[j.to]; q.soldiers=Math.round(q.soldiers*.85); live(st,j.to).forEach(g=>add(st.generals[g],'loyalty',-6,0,100,60)); return castle(j.to)+'で疑いが広がり、兵が逃げ出した（敵兵-15%）'; }, miss:(st,p,j)=>castle(j.to)+'の番兵は字が読めず、文は焚き付けになった'},
  path:{key:'tou',cost:90,mo:2,jp:'猟師の抜け道',en:"The Hunter's Path",gain:'街道が一段よくなる',
    say:c=>c+'の猟師が、荷駄も通れる古い道を知っておる。草を刈ればすぐに使える。',
    at:(st,p)=>window.SengokuTales&&SengokuTales.roadOf(p)<3?.7:0, hit:(st,p)=>{ p.road=clamp(SengokuTales.roadOf(p)+1,0,3); return '忘れられた道がよみがえった（街道+1段）'; }, miss:()=>'道は崖崩れで途切れていた'},
  store:{key:'sei',cost:50,mo:1,jp:'俵の数えなおし',en:'Recounting the Bales',gain:'兵糧がふた月分ふえる',
    say:()=>'蔵の奥の俵は、誰も数えておらぬ。一俵ずつ開けて風を通せば、食える米がまだ出ます。',
    at:(st,p,pid,f,x)=>x.left<5?1.8:0, hit:st=>{ const n=riceGain(st,2); st.daimyo[st.playerDaimyo].rice+=n; return '蔵の奥から食える米が出てきた（兵糧+'+n+'）'; }, miss:st=>{ const n=riceGain(st,.4); st.daimyo[st.playerDaimyo].rice+=n; return '出てきたのは鼠ばかり（兵糧+'+n+'）'; }},
  go:{key:'tou',cost:30,mo:1,jp:'碁盤ひとつ',en:'A Game of Go',gain:'その者の忠誠+13',who:1,
    say:(c,t,w)=>w+'の様子がおかしい。碁盤を抱えて、一晩つき合うてこよう。',
    at:(st,p,pid,f,x)=>x.sad?1.6:0, hit:(st,p,j)=>{ const g=st.generals[j.who]; if (g) add(g,'loyalty',13,0,100,60); return nameOf(j.who)+'は胸のうちを語ってくれた（忠誠+13）'; }, miss:(st,p,j)=>nameOf(j.who)+'は黙って石を置くばかりだった'},
  dare:{key:'bu',cost:0,mo:2,far:1,jp:'門に刻む約束',en:'Oath on the Gate',gain:'ふた月のうちに城を落とせば、言い出した者が大手柄',
    say:(c,t)=>t+'の門に、わしの名を刻んでくる。ふた月で落とせねば、この髷を切ろう。',
    at:(st,p,pid,f)=>f&&p.soldiers>f.n*1.6?1.4:0, won:(st,j)=>st.provinces[j.to]&&st.provinces[j.to].owner===st.playerDaimyo, hit:(st,p,j)=>castle(j.to)+'の門に名が刻まれた', miss:(st,p,j)=>castle(j.to)+'は落ちず、髷を切った'}
};
function riceGain(st,m){ return Math.max(1,Math.round(riceConsumptionOf(st,st.playerDaimyo)*m*10)/10); }

/* 本当の見込み。言葉での見立てはこれに人柄の偏りが乗る */
const chance=(g,k)=>clamp(.12+DATA.genById[g].stats[KIND[k].key]/100*.66,.25,.85);
const CLAIM=[[.86,'十に九つは','Nine in ten'],[.72,'七分どおり','Most likely'],[.56,'五分より上','Fair odds'],[.42,'五分五分','Even odds'],[0,'三分の望み','A slim hope']];
const title=(st,c)=>(KIND[c.kind].name&&KIND[c.kind].name(st,c.pid))||KIND[c.kind]; // 土地によって名の変わる札（甲斐なら信玄堤）
const claim=c=>CLAIM.find(x=>chance(c.gid,c.kind)+TEMPER[temper(c.gid)].off>=x[0])||CLAIM[4];

/* 今月の札を作る */
function gather(st,isFoe){
  const me=st.playerDaimyo, own=ownedProvinces(st,me), eat=riceConsumptionOf(st,me), x={left:eat>0?(st.daimyo[me].rice||0)/eat:99}, busy=new Set(jobs(st).map(j=>j.gid));
  const men=[]; own.forEach(pid=>live(st,pid).forEach(g=>{ if (st.generals[g].daimyo===me&&!isPlayerLord(st,g)&&!busy.has(g)) men.push([g,pid]); }));
  x.sad=men.filter(m=>(st.generals[m[0]].loyalty??60)<55).sort((a,b)=>(st.generals[a[0]].loyalty??60)-(st.generals[b[0]].loyalty??60)).map(m=>m[0])[0];
  const pool=[]; men.forEach(([gid,pid])=>{ const p=st.provinces[pid], s=DATA.genById[gid].stats, f=neighborsOf(pid).filter(n=>st.provinces[n]&&isFoe(st.provinces[n].owner)).map(n=>({pid:n,n:st.provinces[n].soldiers})), hard=f.slice().sort((a,b)=>b.n-a.n)[0], soft=f.slice().sort((a,b)=>a.n-b.n)[0];
    for (const k in KIND){ const K=KIND[k], t=k==='dare'?soft:hard; if (k==='go'&&x.sad===gid) continue; if (jobs(st).some(j=>j.kind===k&&j.pid===pid)) continue;
      const w=K.at(st,p,pid,t,x); if (w>0) pool.push({gid,kind:k,pid,to:K.far?t.pid:null,who:K.who?x.sad:null,w:w*Math.pow(s[K.key]/70,3)*(k===(st.hearthLast||'')?.4:1)}); } });
  const cards=[]; while (cards.length<3&&pool.length){ let r=srand(st)*pool.reduce((a,c)=>a+c.w,0), i=0; while (i<pool.length-1&&(r-=pool[i].w)>0) i++; const c=pool[i]; delete c.w; cards.push(c); for (let j=pool.length;j--;) if (pool[j].gid===c.gid||pool[j].kind===c.kind) pool.splice(j,1); }
  st.hearth=cards.length?{turn:st.turn,cards,seen:false}:null; return cards.length;
}
function why(st,c){ // 札を取れない理由（取れるなら空）
  const K=KIND[c.kind], p=st.provinces[c.pid], g=st.generals[c.gid]; if (c.taken) return '任せた'; if (!g||!g.alive||g.daimyo!==st.playerDaimyo||!p||p.owner!==st.playerDaimyo) return '時を逃した';
  if (jobs(st).length>=MAX_JOBS) return '手いっぱい'; return st.daimyo[st.playerDaimyo].gold<K.cost?'金が足りない':'';
}
function take(st,i){
  const c=st.hearth&&st.hearth.cards[i]; if (!c||why(st,c)) return false; const K=KIND[c.kind]; st.daimyo[st.playerDaimyo].gold-=K.cost; c.taken=true; st.hearthLast=c.kind;
  jobs(st).push({gid:c.gid,kind:c.kind,pid:c.pid,to:c.to,who:c.who,until:st.turn+K.mo}); return true;
}
/* 月ごと: 進行中の仕事に決着をつけ、次の札を用意する */
function monthly(st,isFoe){
  const log=[], me=st.playerDaimyo; st.hearthJobs=jobs(st).filter(j=>{
    const K=KIND[j.kind], g=st.generals[j.gid], p=st.provinces[j.pid]; if (!K||!g||!g.alive||g.daimyo!==me||!p||p.owner!==me||(j.to&&!st.provinces[j.to])) return false; // 城や人を失えば流れる
    const early=K.won&&K.won(st,j); if (!early&&st.turn<j.until) return true; if (K.far&&!K.won&&!isFoe(st.provinces[j.to].owner)) return false;
    const ok=K.won?early:srand(st)<chance(j.gid,j.kind), big=j.kind==='dare', loy=ok?(big?10:4):(big?-6:-2), text=K[ok?'hit':'miss'](st,p,j); rec(st,j.gid)[ok?'hit':'miss']++;
    add(g,'loyalty',loy,0,100,60); if (ok) retHonors(g).merit+=big?18:6; log.push('【囲炉裏】'+nameOf(j.gid)+'の「'+title(st,j).jp+'」'+(ok?'当たり':'外れ')+'。'+text+'（'+nameOf(j.gid)+'の忠誠'+(loy>0?'+':'')+loy+'）'); return false; });
  if (st.hearthNext==null||st.turn>=st.hearthNext){ if (gather(st,isFoe)) st.hearthNext=st.turn+2; } else st.hearth=null;
  return log;
}

/* ---- 画面 ---- */
const box=()=>({x:W/2-1010,y:H/2-640,w:2020,h:1280}), CW=620; // W・H は本体があとで決めるので、使うときに計算する
function buttons(scene,close){
  const B=box(), CY=B.y+130, cx=i=>B.x+50+i*(CW+30), st=scene.state, bs=[], cards=(st.hearth&&st.hearth.cards)||[];
  cards.forEach((c,i)=>{ const no=why(st,c), K=KIND[c.kind]; bs.push({x:cx(i)+60,y:CY+742,w:CW-120,h:92,on:!no,sz:32,ensz:18,jp:no||('この札を取る'+(K.cost?'（'+K.cost+'貫）':'')),en:c.taken?'Entrusted':no?'Not now':'Take this tag',accent:'rgba(232,170,90,0.75)',action:()=>{ if (take(st,i)){ SFX.play('advice'); scene._save(); } }}); });
  bs.push({x:W/2+330,y:B.y+B.h-112,w:300,h:84,sz:30,ensz:16,jp:'火を落とす',en:'Leave',accent:'rgba(148,163,184,0.6)',action:close});
  bs.push({x:W/2+650,y:B.y+B.h-112,w:310,h:84,sz:24,ensz:14,jp:st.hearthQuiet?'声かけ: 待たせる':'声かけ: すぐ聞く',en:st.hearthQuiet?'Open from Counsel':'Opens by itself',accent:'rgba(148,163,184,0.45)',action:()=>{ st.hearthQuiet=!st.hearthQuiet; scene._save(); }});
  return bs;
}
function wrap(ctx,text,x,y,w,lh,o){ // 文字の幅を測って折り返す
  ctx.save(); ctx.font=(o.weight?o.weight+' ':'')+o.size+'px "Hiragino Sans","Yu Gothic","Segoe UI",sans-serif'; let line=''; const out=[];
  for (const ch of text){ if (line && ctx.measureText(line+ch).width>w && !'、。」'.includes(ch)){ out.push(line); line=ch; } else line+=ch; } if (line) out.push(line); ctx.restore(); out.forEach((l,i)=>T(ctx,l,x,y+i*lh,o)); return out.length;
}
const opening=(g,m,i)=>m.open[(g.length+i)%m.open.length]; // 並んだ三人の口上が重ならないように
function fire(ctx,x,y,t,still){ // 上から見た囲炉裏。灰の上で炭が息づき、火の粉が上がる
  ctx.save(); ctx.fillStyle='#2b1a10'; ctx.beginPath(); ctx.roundRect(x-150,y-62,300,124,10); ctx.fill(); ctx.strokeStyle='#6d4425'; ctx.lineWidth=12; ctx.stroke(); ctx.fillStyle='#4a443f'; ctx.fillRect(x-138,y-50,276,100);
  const b=still?.8:.72+.16*Math.sin(t*2.1)+.08*Math.sin(t*5.3), g=ctx.createRadialGradient(x,y,6,x,y,210); g.addColorStop(0,'rgba(255,170,70,'+(.55*b).toFixed(3)+')'); g.addColorStop(1,'rgba(255,120,30,0)'); ctx.fillStyle=g; ctx.fillRect(x-220,y-160,440,300);
  for (let i=0;i<9;i++){ const a=i*2.4, r=10+i*4.2, q=still?.7:.55+.4*Math.sin(t*1.7+i*1.9); ctx.fillStyle='rgb('+Math.round(150+90*q)+','+Math.round(46+70*q)+',24)'; ctx.beginPath(); ctx.ellipse(x+Math.cos(a)*r*1.5,y+Math.sin(a)*r*.62,17,9,a,0,Math.PI*2); ctx.fill(); }
  if (!still) for (let i=0;i<10;i++){ const u=(t*.32+i*.137)%1; ctx.fillStyle='rgba(255,196,110,'+((1-u)*.8).toFixed(3)+')'; ctx.beginPath(); ctx.arc(x+Math.sin(i*7+t*1.3)*46*(0.4+u),y-6-u*130,3.2*(1-u*.5),0,Math.PI*2); ctx.fill(); }
  ctx.restore();
}
function draw(ctx,scene){
  const st=scene.state, B=box(), CY=B.y+130, cx=i=>B.x+50+i*(CW+30), cards=(st.hearth&&st.hearth.cards)||[], still=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  ctx.save(); ctx.fillStyle='rgba(0,0,0,.45)'; ctx.fillRect(0,0,W,H); ctx.beginPath(); ctx.roundRect(B.x,B.y,B.w,B.h,22); ctx.clip(); const g=ctx.createRadialGradient(W/2,B.y+B.h-170,60,W/2,B.y+B.h-170,1300); g.addColorStop(0,'#4a2d18'); g.addColorStop(.45,'#23170f'); g.addColorStop(1,'#0e0b0a'); ctx.fillStyle=g; ctx.fillRect(B.x,B.y,B.w,B.h);
  ctx.strokeStyle='rgba(0,0,0,.35)'; ctx.lineWidth=3; for (let y=B.y+B.h-250;y<B.y+B.h;y+=46){ ctx.beginPath(); ctx.moveTo(B.x,y); ctx.lineTo(B.x+B.w,y); ctx.stroke(); } ctx.restore();
  ctx.save(); ctx.strokeStyle='rgba(214,150,86,.6)'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.roundRect(B.x,B.y,B.w,B.h,22); ctx.stroke(); ctx.restore();
  T(ctx,'囲炉裏ばなし / Hearth Talk',W/2,B.y+26,{size:46,weight:'bold',color:'#f3cf9a',align:'center'}); T(ctx,'見立ては人柄で偏る。これまでの当たり外れも見て、誰の札を取るか決める',W/2,B.y+84,{size:24,color:'#cdb89c',align:'center'});
  cards.forEach((c,i)=>{
    const K=KIND[c.kind], m=TEMPER[temper(c.gid)], r=rec(st,c.gid), x=cx(i), q=claim(c), x0=x+34;
    ctx.save(); ctx.globalAlpha=c.taken?.6:1; ctx.fillStyle='rgba(16,11,9,.72)'; ctx.beginPath(); ctx.roundRect(x,CY+20,CW,840,16); ctx.fill(); ctx.strokeStyle='rgba(214,150,86,.28)'; ctx.lineWidth=2; ctx.stroke(); ctx.restore();
    drawGeneralPortrait(ctx,c.gid,x0,CY+50,168,{stroke:'rgba(243,207,154,.8)',lineWidth:3}); T(ctx,nameOf(c.gid),x0+190,CY+56,{size:38,weight:'bold',color:'#fff3df'}); T(ctx,m.jp+' / '+m.en,x0+190,CY+108,{size:25,color:'#f0b775'}); T(ctx,castle(c.pid),x0+190,CY+144,{size:24,color:'#cdb89c'});
    T(ctx,r.hit+r.miss?'当たり '+r.hit+'・外れ '+r.miss:'まだ札を任せたことがない',x0+190,CY+180,{size:24,color:r.hit>r.miss?'#a7e3a0':r.miss>r.hit?'#f2a69a':'#cdb89c'});
    wrap(ctx,'「'+opening(c.gid,m,i)+K.say(castle(c.pid),c.to?castle(c.to):'',c.who?nameOf(c.who):'')+'」',x0,CY+246,CW-68,39,{size:28,color:'#f5e6cf'});
    // 木札
    const y=CY+452; ctx.save(); const w=ctx.createLinearGradient(x0,y,x0,y+264); w.addColorStop(0,'#d9b27c'); w.addColorStop(1,'#b98a52'); ctx.fillStyle=w; ctx.beginPath(); ctx.moveTo(x0+26,y); ctx.lineTo(x+CW-60,y); ctx.lineTo(x+CW-34,y+26); ctx.lineTo(x+CW-34,y+264); ctx.lineTo(x0,y+264); ctx.lineTo(x0,y+26); ctx.closePath(); ctx.fill(); ctx.strokeStyle='rgba(92,56,24,.13)'; ctx.lineWidth=3; for (let k=0;k<5;k++){ ctx.beginPath(); ctx.moveTo(x0+4,y+48+k*46); ctx.bezierCurveTo(x0+180,y+40+k*46+(k%2)*14,x0+360,y+60+k*46,x+CW-38,y+46+k*46); ctx.stroke(); } ctx.fillStyle='#3a2412'; ctx.beginPath(); ctx.arc(x+CW/2,y+18,8,0,Math.PI*2); ctx.fill(); ctx.restore();
    T(ctx,title(st,c).jp,x+CW/2,y+34,{size:40,weight:'bold',color:'#2c1809',align:'center'}); T(ctx,title(st,c).en,x+CW/2,y+84,{size:22,weight:'bold',color:'#5b3a1c',align:'center'}); wrap(ctx,'当たれば: '+K.gain,x0+24,y+122,CW-116,34,{size:26,weight:'bold',color:'#2c1809'});
    T(ctx,'本人の見立て「'+q[1]+'」 / '+q[2],x0+24,y+194,{size:25,weight:'bold',color:'#6b1f12'}); T(ctx,K.mo+'か月 / '+K.mo+' mo.',x0+24,y+230,{size:22,weight:'bold',color:'#5b3a1c'});
  });
  if (!cards.length) T(ctx,'今夜は誰も札を出していない / No tags tonight',W/2,H/2-120,{size:34,color:'#cdb89c',align:'center'});
  const J=jobs(st), y=B.y+B.h-196; fire(ctx,W/2,B.y+B.h-100,scene.t,still); T(ctx,'任せている仕事 '+J.length+' / '+MAX_JOBS,B.x+60,y+28,{size:27,weight:'bold',color:'#f3cf9a'}); J.forEach((j,i)=>T(ctx,nameOf(j.gid)+'「'+title(st,j).jp+'」あと'+Math.max(0,j.until-st.turn)+'か月',B.x+60,y+70+i*36,{size:25,color:'#e6d3b6'}));
}
window.SengokuHearth={KIND,title,TEMPER,temper,chance,claim,gather,why,take,monthly,buttons,draw,jobs,rec,MAX_JOBS};
})();
