/* 戦国風雲記の「催し」。武芸大会・相撲・茶会・鷹狩り。
   月にひとつだけ開け、同じ催しは三か月おき。費用は開くときに払い、結果はその場で家中や領内に効く。
   武芸大会 … 八人の勝ち抜き。贔屓の者をひとり決め、一度だけ声をかけられる。旅の武芸者が勝てば召し抱えられる。
   相撲     … 相手の構えを見て技を選ぶ。「目が泳ぐ」相手は、見せかけの構えから次の構えへ移る。
   茶会     … 客の噂を手がかりに、席・茶碗・花を選ぶ。蔵に茶器があれば飾れる。
   鷹狩り   … 獲物が輪に入るころを見越して鷹を放つ。場所ごとに獲物と、領内の見回りの効き目が違う。
   保存するのは state.fete（最後に開いた月）と province.watchUntil（見張り）だけ。無くても動く＝古い記録も読める。遊びの途中は scene._fete に置く。 */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), EVERY=3, TAU=Math.PI*2;
const KIND={
  bugei:{jp:'武芸大会',en:'Martial Tournament',cost:200,season:[3,4,5],when:'春',tip:'八人が勝ち抜きで腕を競う。家臣の忠誠と戦功が上がり、旅の武芸者を召し抱えられることも。',gain:'忠誠・戦功・兵'},
  sumo:{jp:'相撲',en:'Sumo',cost:80,season:[8,9,10],when:'秋',tip:'城下に土俵を築き、三番を取る。相手の構えを読んで技を選べ。民が沸き、若者が集まる。',gain:'民忠・兵'},
  tea:{jp:'茶会',en:'Tea Gathering',cost:120,season:[11,12,1],when:'冬',tip:'客をひとり招く。噂から好みを推し量り、席と茶碗と花をしつらえよ。家臣にも他家にも商人にも効く。',gain:'忠誠・友好'},
  hawk:{jp:'鷹狩り',en:'Falconry',cost:60,season:[11,12,1,2],when:'冬',tip:'三度、鷹を放つ。獲物の行く先を読め。野山を歩けば、領内のことも見えてくる。',gain:'兵糧・威信・見回り'}
};
const me=st=>st.playerDaimyo, D=st=>st.daimyo[me(st)], nameOf=g=>DATA.genById[g]?DATA.genById[g].nameJP:'武芸者', castle=pid=>castleNameForProvince(DATA.provById[pid]);
const calm=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const rec=st=>{ const f=st.fete&&typeof st.fete==='object'?st.fete:(st.fete={}); if (!f.last||typeof f.last!=='object') f.last={}; return f; };
const mine=st=>ownedProvinces(st,me(st)).flatMap(p=>st.provinces[p].generals||[]).filter((g,i,a)=>a.indexOf(g)===i&&DATA.genById[g]&&st.generals[g]&&st.generals[g].alive&&st.generals[g].daimyo===me(st)&&!isPlayerLord(st,g));
const inSeason=(st,k)=>KIND[k].season.includes(st.month), loyal=(st,g,n)=>{ const v=st.generals[g]; if (v&&!isPlayerLord(st,g)) v.loyalty=clamp((v.loyalty??60)+n,0,100); };
const seat=st=>{ const d=daimyoDef(st,me(st)), own=ownedProvinces(st,me(st)); return d&&own.includes(d.capital)?d.capital:own[0]; };
/* 開けない訳。開けるなら null */
function why(st,k){ const f=rec(st); if (!ownedProvinces(st,me(st)).length) return '開く城がない'; if (f.turn===st.turn) return '今月はもう催しを開いた'; const l=f.last[k]; if (Number.isFinite(l)&&st.turn-l<EVERY&&st.turn>=l) return 'あと'+(EVERY-(st.turn-l))+'か月待つ'; if (D(st).gold<KIND[k].cost) return '金が足りない'; return null; }
function pay(st,k){ if (why(st,k)) return false; const f=rec(st); D(st).gold-=KIND[k].cost; f.turn=st.turn; f.last[k]=st.turn; return true; }

/* ================= 武芸大会 ================= */
const ARTS={ken:{jp:'剣',en:'Sword',f:s=>s.bu*.8+s.tou*.2},yari:{jp:'槍',en:'Spear',f:s=>s.bu},yumi:{jp:'弓',en:'Bow',f:s=>s.bu*.6+s.chi*.4},uma:{jp:'馬',en:'Riding',f:s=>s.bu*.5+s.tou*.5}};
const skill=(e,a)=>e.gid?ARTS[a].f(DATA.genById[e.gid].stats):e.pow;
const ronins=st=>DATA.generals.filter(g=>{ const v=st.generals[g.id]; return v&&v.alive&&!v.daimyo&&g.stats.bu>=60&&!(typeof homeClanId==='function'&&homeClanId(st,g.id)); }).map(g=>g.id);
const YOUTH=['若武者','足軽頭','野武士','村の剣士','寺の僧兵','船大工の倅','馬借の若衆','猟師の三郎'];
function entrants(st,art,fav){
  const own=mine(st).sort((a,b)=>skill({gid:b},art)-skill({gid:a},art)), pick=[fav,...own.filter(g=>g!==fav)].filter(Boolean), pool=ronins(st), guests=[]; while (guests.length<2&&pool.length) guests.push(pool.splice(Math.floor(srand(st)*pool.length),1)[0]);
  const L=pick.slice(0,8-guests.length).map(g=>({gid:g})).concat(guests.map(g=>({gid:g,guest:true}))); let n=0; while (L.length<8) L.push({gid:null,man:n,jp:YOUTH[n++],pow:Math.round(46+srand(st)*22)});
  for (let i=7;i>0;i--){ const j=Math.floor(srand(st)*(i+1)); [L[i],L[j]]=[L[j],L[i]]; } return L;
}
const eName=e=>e.gid?nameOf(e.gid):e.jp, odds=(a,b,art,cheer)=>1/(1+Math.exp(-(skill(a,art)-skill(b,art)+(cheer?16:0))/8));
function fight(st,v,cheer){ // いまの一番を裁く
  const [i,j]=v.pair, a=v.L[i], b=v.L[j], fav=x=>x.gid&&x.gid===v.fav, p=fav(b)&&cheer?1-odds(b,a,v.art,true):odds(a,b,v.art,cheer&&fav(a)), win=srand(st)<p?i:j; v.last={i,j,win,at:v.now}; v.next.push(win); v.log.push([i,j,win]); if (cheer) v.cheered=true;
  if (v.q.length>=2) v.pair=v.q.splice(0,2); else if (v.next.length>1){ v.q=v.next; v.next=[]; v.round++; v.pair=v.q.splice(0,2); } else { v.pair=null; v.champ=v.L[win]; }
  return win;
}
function endBugei(st,v){
  const out=[], c=v.champ, fin=v.log[v.log.length-1], f2=[v.L[fin[0]],v.L[fin[1]]], big=inSeason(st,'bugei'), p=st.provinces[seat(st)]; v.L.forEach(e=>{ if (e.gid&&!e.guest) loyal(st,e.gid,2); }); out.push('出た家臣の忠誠+2');
  if (c.gid&&!c.guest){ loyal(st,c.gid,10); const h=retHonors(st.generals[c.gid]); h.merit+=8; h.pendingMerit+=8; out.push(eName(c)+'が優勝（忠誠+10・戦功+8）'); } else out.push(eName(c)+'が優勝した');
  if (v.fav&&c.gid===v.fav){ D(st).prestige=clamp((D(st).prestige??5)+3,0,300); out.push('贔屓の者が勝ち、殿の目利きが評判に（威信+3）'); } else if (v.fav&&f2.some(e=>e.gid===v.fav)){ loyal(st,v.fav,5); out.push(nameOf(v.fav)+'は決勝まで進んだ（忠誠+5）'); }
  const n=big?300:150; p.soldiers+=n; out.push('腕自慢が'+castle(seat(st))+'に集まった（兵+'+n+'）'); v.out=out; v.step='end'; v.hire=!!(c.guest&&st.generals[c.gid].alive&&!st.generals[c.gid].daimyo);
}
function hire(st,v){ const g=v.champ.gid; if (!v.hire||D(st).gold<100||st.generals[g].daimyo) return false; D(st).gold-=100; seatGeneral(st,g,seat(st),me(st)); st.generals[g].loyalty=70; v.hire=false; v.out.push(nameOf(g)+'を召し抱えた（'+castle(seat(st))+'・忠誠70）'); return true; }

/* ================= 相撲 ================= */
// 構え i には技 i が効く。i+1 は力くらべ、i+2 は裏目
const POSE=[{jp:'前のめりに突っ込んでくる',en:'Lunging forward'},{jp:'腰が高く、上体が浮いている',en:'Standing too tall'},{jp:'腰を落とし、どっしり構えている',en:'Rooted and low'}], TECH=[{jp:'いなす',en:'Sidestep',tip:'勢いをかわす'},{jp:'押す',en:'Push',tip:'浮いた体を運ぶ'},{jp:'投げる',en:'Throw',tip:'重い腰を崩す'}];
const RIVAL=[['大鍋の権太',58],['荒波の海坊主',68],['岩戸の仁王',80]];
function pose(st,v){ v.show=Math.floor(srand(st)*3); v.feint=srand(st)<[.15,.3,.42][v.bout]; v.real=v.feint?(v.show+1)%3:v.show; }
function grapple(st,v,t){
  const d=(t-v.real+3)%3, pow=v.who?DATA.genById[v.who].stats.bu:55; let r; if (d===0) r=1; else if (d===2) r=-1; else r=srand(st)<1/(1+Math.exp(-(pow-RIVAL[v.bout][1])/9))?1:-1;
  v.push+=r; const first=!v.last; v.last={t,d,r,real:v.real,feint:v.feint,at:v.now}; if (first) v.first=v.last; /* 最初の一手だけ、立合いの絵から移す */ if (Math.abs(v.push)>=2){ v.push>0&&v.wins++; v.res.push(v.push>0); v.done=true; } else pose(st,v); return r;
}
function nextBout(st,v){ v.done=false; v.push=0; v.last=null; v.bout++; if (v.bout>=3) endSumo(st,v); else pose(st,v); }
function endSumo(st,v){ const w=v.wins, k=inSeason(st,'sumo')?1.5:1, p=st.provinces[v.pid], m=Math.round([3,6,9,13][w]*k), n=Math.round([0,100,250,450][w]*k); p.minchu=clamp((p.minchu??60)+m,0,100); p.soldiers+=n; const out=['三番のうち'+w+'番に勝った',castle(v.pid)+'の民が沸いた（民忠+'+m+'）']; if (n) out.push('力自慢の若者が集まった（兵+'+n+'）'); if (v.who){ loyal(st,v.who,2+w*2); out.push(nameOf(v.who)+'は面目をほどこした（忠誠+'+(2+w*2)+'）'); } v.out=out; v.step='end'; }

/* ================= 茶会 ================= */
// 好み 0=わび 1=華やか 2=野の趣
const TASTE=['わび','華やか','野の趣'], SET={
  room:{jp:'席',en:'Setting',opt:[['草庵の小間','Thatched hut'],['金の書院','Golden hall'],['野点の緋毛氈','Open-air mat']],say:['山里に庵を結びたいと、しきりにこぼすとか。','広間に屏風を並べ立てて、客を驚かせたそうな。','狭い部屋は息が詰まると言って、すぐ庭へ出てしまうとか。']},
  bowl:{jp:'茶碗',en:'Bowl',opt:[['黒楽の茶碗','Black Raku'],['唐物の天目','Chinese Tenmoku'],['井戸の茶碗','Ido bowl']],say:['手になじむ、飾り気のない黒い器を日ごろ使うという。','舶来の、星のように光る釉に目が無いらしい。','土の色が出た、おおらかな器を「これぞ」と褒めたそうな。']},
  flower:{jp:'花',en:'Flower',opt:[['椿を一輪','A single camellia'],['満開の桜の枝','Cherry in full bloom'],['野の草花','Wild flowers']],say:['花は一輪あれば足りる、というのが口ぐせ。','花見となれば、誰より大きな枝を担いで帰るとか。','道ばたの草を摘んで、懐紙にはさんで歩くそうな。']}
};
const hash=s=>{ let h=2166136261; for (const c of String(s)) h=Math.imul(h^c.charCodeAt(0),16777619); return (h^h>>>15)>>>0; };
const tastes=(st,key)=>['room','bowl','flower'].map(k=>hash(key+k+(st.fete&&st.fete.salt||0)+Math.floor(st.turn/6))%3);
function guests(st){
  const own=mine(st).sort((a,b)=>(st.generals[a].loyalty??60)-(st.generals[b].loyalty??60)).slice(0,3).map(g=>({type:'gen',id:g,jp:nameOf(g),sub:'家臣・忠誠'+(st.generals[g].loyalty??60),face:g}));
  const near=[...new Set(ownedProvinces(st,me(st)).flatMap(p=>neighborsOf(p)).map(p=>st.provinces[p]&&st.provinces[p].owner))].filter(o=>o&&o!==me(st)&&st.daimyo[o]&&st.daimyo[o].alive&&daimyoDef(st,o)).sort((a,b)=>getRel(st,me(st),b)-getRel(st,me(st),a)).slice(0,2).map(o=>{ const d=daimyoDef(st,o); return {type:'dai',id:o,jp:d.nameJP+'家の使者',sub:'他家・友好'+getRel(st,me(st),o),face:d.lord}; });
  const m=MERCHANT_HOUSES[hash('m'+Math.floor(st.turn/3))%MERCHANT_HOUSES.length]; return own.concat(near,{type:'mer',id:m.id,jp:m.jp,sub:m.city+'の豪商・親しさ'+Math.round(merchantContract(st,m.id).relation||0),face:null});
}
const meibutsu=st=>treasureStock(st).map(treasureById).filter(t=>t&&t.category==='tea')[0]||null;
function serve(st,v){
  const want=tastes(st,v.guest.type+v.guest.id), got=['room','bowl','flower'].map((k,i)=>v.sel[k]===want[i]), n=got.filter(Boolean).length+(v.ware?1:0), k=inSeason(st,'tea')?1.25:1, out=[['客は早々に席を立った','ひとつは心に適ったようだ','客は目を細め、二服目を所望した','一座建立。客は言葉もなく、深く頭を下げた','名物に息をのみ、語りぐさになる席となった'][n]], G=v.guest;
  if (G.type==='gen'){ const x=Math.round([2,6,12,18,24][n]*k); loyal(st,G.id,x); out.push(G.jp+'の忠誠+'+x); } else if (G.type==='dai'){ const x=Math.round([2,7,13,20,26][n]*k); adjustDip(st,me(st),G.id,{relation:x,trust:Math.round(x/2),hostility:-Math.round(x/2)}); out.push(G.jp.replace('の使者','')+'との友好+'+x); } else { const x=Math.round([3,8,15,22,28][n]*k); changeMerchantRelation(st,G.id,x); out.push(G.jp+'との親しさ+'+x); const g=[0,20,60,120,160][n]; if (g){ D(st).gold+=g; out.push('手土産に金'+g+'貫が届いた'); } }
  v.got=got; v.want=want; v.score=n; v.out=out; v.step='end'; return n;
}

/* ================= 鷹狩り ================= */
const PREY={ // sp=速さ y=高さ r=絵の大きさ
  crane:{jp:'鶴',en:'Crane',sp:.17,y:.26,get:(st)=>{ D(st).prestige=clamp((D(st).prestige??5)+4,0,300); return '鶴を献上した（威信+4）'; }}, goose:{jp:'雁',en:'Goose',sp:.23,y:.32,rice:8}, duck:{jp:'鴨',en:'Duck',sp:.27,y:.38,rice:5},
  pheasant:{jp:'雉',en:'Pheasant',sp:.30,y:.44,get:st=>{ D(st).gold+=50; return '雉を贈り物にした（金+50貫）'; }}, quail:{jp:'鶉',en:'Quail',sp:.34,y:.46,rice:3}, hare:{jp:'兎',en:'Hare',sp:.29,y:.70,rice:4}
};
const FIELD={
  river:{jp:'川辺',en:'Riverside',prey:['duck','goose','crane','duck','goose'],tip:'鴨・雁・鶴',walk:(st,p)=>{ p.development=Math.max(p.development||0,Math.min(95,(p.development||0)+2)); return '川の流れを見て、堤の直しどころが分かった（開発+2）'; },gain:'開発+2'},
  plain:{jp:'野',en:'Plain',prey:['hare','quail','pheasant','quail','crane'],tip:'兎・鶉・雉・鶴',walk:(st,p)=>{ p.minchu=clamp((p.minchu??60)+4,0,100); return '村々の声をじかに聞いた（民忠+4）'; },gain:'民忠+4'},
  hill:{jp:'山',en:'Hills',prey:['pheasant','hare','pheasant','goose','hare'],tip:'雉・兎・雁',walk:(st,p)=>{ p.watchUntil=st.turn+3; return '忍びの抜け道を見つけ、見張りを置いた（三か月、間者を捕らえやすい）'; },gain:'間者よけ 三か月'}
};
const RING=.52, FLY=.75, TRIES=3; // 輪の横位置、鷹が届くまでの秒
const preyX=(q,t)=>q.dir>0?-.12+(t-q.t0)*q.sp:1.12-(t-q.t0)*q.sp;
function flush(st,v){ const list=FIELD[v.field].prey, k=list[Math.floor(srand(st)*list.length)], sl=inSeason(st,'hawk')?.86:1; v.prey={k,dir:srand(st)<.5?1:-1,sp:PREY[k].sp*sl*(.92+srand(st)*.2),t0:v.now+.5}; v.fly=null; }
function release(v){ if (v.step!=='play'||v.fly||!v.prey||v.now<v.prey.t0) return false; v.fly={at:v.now}; v.tries--; return true; }
function judge(st,v){ const d=Math.abs(preyX(v.prey,v.fly.at+FLY)-RING), hit=d<.05||(d<.095&&srand(st)<.5), P=PREY[v.prey.k]; v.fly.hit=hit; v.fly.d=d; v.fly.done=v.now; if (hit) v.bag.push(v.prey.k); v.note=hit?P.jp+'を捕らえた！':d<.095?'爪がかすめた……':preyX(v.prey,v.fly.at+FLY)*v.prey.dir<RING*v.prey.dir?'早すぎた':'遅すぎた'; return hit; }
function endHawk(st,v){
  const p=st.provinces[v.pid], out=[]; let rice=0; v.bag.forEach(k=>{ if (PREY[k].rice) rice+=PREY[k].rice; else out.push(PREY[k].get(st)); }); if (rice){ D(st).rice=Math.round(((D(st).rice||0)+rice)*10)/10; out.push(v.bag.filter(k=>PREY[k].rice).map(k=>PREY[k].jp).join('・')+'は陣中の食に（兵糧+'+rice+'千石）'); }
  if (!v.bag.length) out.push('獲物は無かったが、よい風に当たった'); out.push(FIELD[v.field].walk(st,p)); if (v.who){ loyal(st,v.who,4+v.bag.length*2); out.push('供をした'+nameOf(v.who)+'と語り合った（忠誠+'+(4+v.bag.length*2)+'）'); } v.out=out; v.step='end';
}
function tick(scene,v){ // 時の進み。描くたびに呼ぶ
  const st=scene.state, dt=v.t===undefined?0:clamp(scene.t-v.t,0,.1); v.t=scene.t; v.now+=dt; if (v.kind!=='hawk'||v.step!=='play') return;
  if (v.fly&&!v.fly.done&&v.now>=v.fly.at+FLY){ SFX.play(judge(st,v)?'advice':'paper'); } if (v.fly&&v.fly.done&&v.now>v.fly.done+1.5){ if (v.tries<=0){ endHawk(st,v); scene._save(); } else flush(st,v); }
  else if (!v.fly&&v.prey){ const x=preyX(v.prey,v.now); if (v.prey.dir>0?x>1.14:x<-.14) flush(st,v); }
}

/* ================= 絵 ================= */
const line=(x,c,w,...p)=>{ x.strokeStyle=c; x.lineWidth=w; x.beginPath(); p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1])); x.stroke(); }, poly=(x,c,...p)=>{ x.fillStyle=c; x.beginPath(); p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1])); x.closePath(); x.fill(); }, oval=(x,c,X,Y,a,b,r=0)=>{ x.fillStyle=c; x.beginPath(); x.ellipse(X,Y,a,b,r,0,TAU); x.fill(); };
const limb=(x,c,w,...p)=>{ x.lineCap='round'; x.lineJoin='round'; x.strokeStyle=c; x.lineWidth=w; x.beginPath(); x.moveTo(p[0][0],p[0][1]); if (p.length===3) x.quadraticCurveTo(p[1][0],p[1][1],p[2][0],p[2][1]); else p.slice(1).forEach(q=>x.lineTo(q[0],q[1])); x.stroke(); };
function hawk(x,X,Y,s,dir,flap,fold){ x.save(); x.translate(X,Y); x.scale(dir,1); const w=Math.sin(flap)*.7; if (!fold){ poly(x,'#4d3422',[-s*.05,-s*.04],[-s*.24,-s*(.1+w*.72)],[-s*.62,-s*(.16+w*1.0)],[-s*.5,-s*(.02+w*.7)],[-s*.4,-s*(w*.52)],[s*.12,s*.05]); } oval(x,'#6a4a2f',0,0,s*.3,s*.115,.12); oval(x,'#e2d2b4',s*.05,s*.04,s*.2,s*.06,.12); for (let i=0;i<4;i++) line(x,'#7a5a3c',s*.012,[s*(-.08+i*.07),s*.01],[s*(-.06+i*.07),s*.085]); poly(x,'#4d3422',[-s*.22,-s*.05],[-s*.62,s*.0],[-s*.6,s*.1],[-s*.2,s*.08]); line(x,'#caa97c',s*.02,[-s*.5,s*.0],[-s*.49,s*.09]); oval(x,'#5b3f28',s*.29,-s*.06,s*.1,s*.09); poly(x,'#e0b23a',[s*.37,-s*.08],[s*.47,-s*.03],[s*.37,-s*.02]); oval(x,'#f3c53c',s*.32,-s*.075,s*.022,s*.022); oval(x,'#111',s*.324,-s*.075,s*.011,s*.011); if (fold) poly(x,'#4d3422',[s*.14,-s*.08],[-s*.5,-s*.03],[-s*.52,s*.03],[s*.1,s*.05]); else poly(x,'#5b3f28',[s*.14,-s*.05],[s*.0,-s*(.14+w*.8)],[-s*.3,-s*(.2+w*1.2)],[-s*.28,-s*(.04+w*.8)],[-s*.2,-s*(w*.5)],[-s*.1,s*.05]); x.restore(); }
function preyArt(x,k,X,Y,s,dir,t){
  x.save(); x.translate(X,Y); x.scale(dir,1); if (k==='hare'){ const h=Math.abs(Math.sin(t*7)); x.translate(0,-h*s*.3); limb(x,'#7a6248',s*.12,[-s*.3,s*.06],[-s*.46,s*(.2-h*.1)]); limb(x,'#7a6248',s*.09,[s*.22,s*.06],[s*.36,s*(.22-h*.14)]); oval(x,'#8e7456',0,0,s*.4,s*.2,-.12); oval(x,'#efe6d4',-s*.42,-s*.02,s*.09,s*.08); oval(x,'#8e7456',s*.38,-s*.14,s*.15,s*.12); limb(x,'#7a6248',s*.07,[s*.32,-s*.22],[s*.14,-s*.44]); limb(x,'#8e7456',s*.07,[s*.38,-s*.24],[s*.24,-s*.5]); oval(x,'#191210',s*.43,-s*.16,s*.022,s*.022); x.restore(); return; }
  const C={crane:['#f3f1ea','#1e1e22',1.25],goose:['#9a8a70','#5d5140',1],duck:['#8b7a60','#3c4a44',.85],pheasant:['#8c4a26','#2f5b45',.9],quail:['#a48a5e','#6b5638',.6]}[k], q=s*C[2], w=Math.sin(t*(k==='crane'?5:k==='quail'||k==='pheasant'?17:10));
  poly(x,C[1],[-q*.04,0],[-q*.34,-q*w*.75-q*.06],[-q*.5,-q*w*.6],[-q*.24,q*.04]); oval(x,C[0],0,0,q*.34,q*.13,-.06);
  if (k==='crane'){ limb(x,C[0],q*.06,[q*.28,-q*.03],[q*.52,-q*.1],[q*.74,-q*.12]); limb(x,'#1e1e22',q*.055,[q*.42,-q*.08],[q*.7,-q*.12]); oval(x,'#c8332a',q*.77,-q*.155,q*.045,q*.03); line(x,'#8a7a4a',q*.025,[q*.8,-q*.12],[q*.96,-q*.1]); line(x,'#2a2826',q*.025,[-q*.3,q*.03],[-q*.8,q*.08]); line(x,'#2a2826',q*.025,[-q*.3,q*.06],[-q*.78,q*.13]); } else { limb(x,k==='duck'||k==='pheasant'?'#2c6a4c':C[0],q*.11,[q*.26,-q*.03],[q*(k==='goose'?.54:.42),-q*.1]); oval(x,k==='duck'||k==='pheasant'?'#2c6a4c':C[0],q*(k==='goose'?.58:.46),-q*.12,q*.085,q*.075); if (k==='pheasant') oval(x,'#b5291f',q*.48,-q*.12,q*.045,q*.04); line(x,'#d99a3a',q*.04,[q*(k==='goose'?.65:.53),-q*.11],[q*(k==='goose'?.76:.63),-q*.09]); if (k==='pheasant') for (let i=0;i<3;i++) line(x,'#7a4a28',q*.03,[-q*.3,q*.02],[-q*1.0,q*(-.02+i*.06)]); else poly(x,C[1],[-q*.3,-q*.04],[-q*.48,q*.0],[-q*.3,q*.07]); }
  poly(x,C[0],[q*.12,-q*.03],[-q*.12,-q*w*.95-q*.08],[-q*.36,-q*w*1.05-q*.06],[-q*.18,q*.03]); poly(x,C[1],[-q*.12,-q*w*.95-q*.08],[-q*.36,-q*w*1.05-q*.06],[-q*.3,-q*w*.7]); x.restore();
}
/* 背景は、ゲーム内の歴史画・戦場画・対面の絵を使う。催しを開いたときに初めて読み込む */
const DIR='assets/sengoku/gpt/', ART={bugei:'battles/sengoku-battlefield-plain-road-gpt-image-2.webp',sumo:'fete/sumo-tachiai.webp',sumo1:'fete/sumo-kumi.webp',sumo2:'fete/sumo-win.webp',sumo3:'fete/sumo-lose.webp',tea0:'fete/tea-soan.webp',tea1:'fete/tea-shoin.webp',tea2:'fete/tea-nodate.webp',imai_sokyu:'merchants/imai-sokyu.webp',shimai_soshitsu:'merchants/shimai-soshitsu.webp',kamiya_sotan:'merchants/kamiya-sotan.webp',kurata_gorozaemon:'merchants/kurata-gorozaemon.webp',river:'battles/sengoku-battlefield-river-marsh-gpt-image-2.webp',plain:'battles/sengoku-battlefield-hitoribashi-gpt-image-2.webp',hill:'battles/sengoku-battlefield-forest-mountain-gpt-image-2.webp',men:'units/unit-spear.webp',horse:'units/unit-cavalry.webp',bow:'units/unit-bow.webp'}, pics={};
const art=k=>{ if (!pics[k]){ const im=new Image(); im.src=DIR+ART[k]; pics[k]=im; } const im=pics[k]; return im.complete&&im.naturalWidth?im:null; };
/* 絵を枠いっぱいに置く。fy=縦の見せどころ、t を渡すとゆっくり寄る */
function scene(x,k,X,Y,w,h,fy=.5,t=0,dim=0,near=0,dx=0){
  const im=art(k); x.fillStyle='#2a2018'; x.fillRect(X,Y,w,h); if (im){ const fig=/^(sumo|tea)/.test(k), z=(fig?1.015:1.04)+(fig?.012:.03)*Math.sin(t*.11)+near, s=Math.max(w/im.naturalWidth,h/im.naturalHeight)*z, sw=w/s, sh=h/s, sx=clamp((im.naturalWidth-sw)*(fig?.5:.5+.3*Math.sin(t*.07))-dx/s,0,im.naturalWidth-sw), sy=(im.naturalHeight-sh)*fy; /* 相撲と茶会は人物が主役なので、横に流さず中央に据える */ x.imageSmoothingQuality='high'; x.drawImage(im,sx,sy,sw,sh,X,Y,w,h); }
  if (dim){ x.fillStyle='rgba(12,8,6,'+dim+')'; x.fillRect(X,Y,w,h); } const g=x.createRadialGradient(X+w/2,Y+h*.45,h*.35,X+w/2,Y+h*.5,w*.62); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(6,4,3,.62)'); x.fillStyle=g; x.fillRect(X,Y,w,h);
}
/* 名のない者の顔は、足軽の絵から切り出す */
const MEN=[[596,470],[260,412],[900,434],[461,224],[708,246]];
function manFace(x,i,X,Y,s){ const im=art('men'), m=MEN[i%MEN.length]; const g=x.createLinearGradient(X,Y,X,Y+s); g.addColorStop(0,'#3b332a'); g.addColorStop(1,'#17120e'); x.fillStyle=g; x.fillRect(X,Y,s,s); if (im) x.drawImage(im,m[0]-118,m[1]-100,236,236,X,Y,s,s); }
/* 相撲の絵。立合い→組み合い→勝ち・負けと重ねて移す。土俵の外の景色は4枚でほぼ同じ */
const SUMO=['sumo','sumo1','sumo2','sumo3'];
function ring(x,X,Y,w,h,t,from,to,u,near=0,dx=0){
  SUMO.forEach(art); if (!art(SUMO[to])||u<1) scene(x,SUMO[from],X,Y,w,h,from===3?.43:.52,t,0,near,dx); if (u>0&&art(SUMO[to])){ x.save(); x.globalAlpha*=u; scene(x,SUMO[to],X,Y,w,h,to===3?.43:.52,t,0,near,dx); x.restore(); }
}
/* 豪商の顔。絵が届くまでは足軽の顔で代える */
function merFace(x,id,X,Y,s){ const im=ART[id]&&art(id); if (im) x.drawImage(im,X,Y,s,s); else manFace(x,4,X,Y,s); }
/* 大きな肖像。lose=0〜1 で色を失って沈む。tilt=傾き */
function bust(x,o,X,Y,s,{tilt=0,lose=0,glow=0}={}){
  x.save(); x.translate(X,Y+lose*s*.16); x.rotate(tilt); x.shadowColor=glow?'rgba(255,205,110,.9)':'rgba(0,0,0,.75)'; x.shadowBlur=glow?46:30; x.shadowOffsetY=glow?0:14; x.fillStyle='#17110d'; x.beginPath(); x.roundRect(-s/2-9,-s/2-9,s+18,s+18,16); x.fill(); x.shadowColor='transparent';
  x.save(); x.beginPath(); x.roundRect(-s/2,-s/2,s,s,10); x.clip(); if (o.gid) drawGeneralPortrait(x,o.gid,-s*.53,-s*.53,s*1.06,{radius:0}); else if (o.mer) merFace(x,o.mer,-s/2,-s/2,s); else manFace(x,o.man||0,-s/2,-s/2,s); if (lose){ x.globalCompositeOperation='saturation'; x.fillStyle='rgba(128,128,128,'+(lose*.85).toFixed(2)+')'; x.fillRect(-s/2,-s/2,s,s); x.globalCompositeOperation='source-over'; x.fillStyle='rgba(8,6,5,'+(lose*.45).toFixed(2)+')'; x.fillRect(-s/2,-s/2,s,s); } x.restore();
  const g=x.createLinearGradient(0,-s/2,0,s/2); g.addColorStop(0,'#f6dfa4'); g.addColorStop(.5,'#a87a35'); g.addColorStop(1,'#f0cf88'); x.strokeStyle=g; x.lineWidth=6; x.beginPath(); x.roundRect(-s/2-4,-s/2-4,s+8,s+8,13); x.stroke(); x.restore();
}
const plate=(x,jp,sub,X,Y,w)=>{ x.save(); const g=x.createLinearGradient(X-w/2,0,X+w/2,0); g.addColorStop(0,'rgba(14,9,6,0)'); g.addColorStop(.2,'rgba(14,9,6,.86)'); g.addColorStop(.8,'rgba(14,9,6,.86)'); g.addColorStop(1,'rgba(14,9,6,0)'); x.fillStyle=g; x.fillRect(X-w/2,Y,w,92); x.restore(); T(x,jp,X,Y+10,{size:34,weight:'bold',color:'#fff3df',align:'center'}); T(x,sub,X,Y+54,{size:24,color:'#f0c98c',align:'center'}); };
function clash(x,X,Y,a,r){ if (a<=0) return; x.save(); x.globalCompositeOperation='lighter'; const g=x.createRadialGradient(X,Y,4,X,Y,r); g.addColorStop(0,'rgba(255,244,205,'+(.95*a).toFixed(3)+')'); g.addColorStop(.25,'rgba(255,190,90,'+(.55*a).toFixed(3)+')'); g.addColorStop(1,'rgba(255,120,40,0)'); x.fillStyle=g; x.fillRect(X-r,Y-r,r*2,r*2); for (let i=0;i<22;i++){ const q=i*2.399, d=r*(.25+((i*37)%17)/17*.8)*(1.3-a*.5); oval(x,'rgba(255,214,140,'+(a*.9).toFixed(3)+')',X+Math.cos(q)*d,Y+Math.sin(q)*d*.75,3.4,2.2,q); } x.restore(); }
/* 絵の中の鳥や兎は、遠い空気の色になじませて影絵ぎみに置く */
let pad=null; function far(x,X,Y,s,f){ if (!pad) pad=document.createElement('canvas'); const n=Math.ceil(s*2.6); if (pad.width!==n){ pad.width=pad.height=n; } const c=pad.getContext('2d'); c.setTransform(1,0,0,1,0,0); c.globalCompositeOperation='source-over'; c.clearRect(0,0,n,n); c.translate(n/2,n/2); f(c); c.setTransform(1,0,0,1,0,0); c.globalCompositeOperation='source-atop'; const g=c.createLinearGradient(0,0,0,n); g.addColorStop(0,'rgba(46,40,34,.22)'); g.addColorStop(1,'rgba(18,15,13,.62)'); c.fillStyle=g; c.fillRect(0,0,n,n); x.save(); x.shadowColor='rgba(0,0,0,.35)'; x.shadowBlur=5; x.shadowOffsetY=4; x.drawImage(pad,X-n/2,Y-n/2); x.restore(); }
function thumb(ctx,k,X,Y,w,h,t){ ctx.save(); ctx.beginPath(); ctx.roundRect(X,Y,w,h,14); ctx.clip(); const im=k==='bugei'&&art('men'); scene(ctx,{bugei:'bugei',sumo:'sumo1',tea:'tea0',hawk:'river'}[k],X,Y,w,h,k==='hawk'?.1:.5,t*.6);
  if (im) ctx.drawImage(im,X+w*.17,Y+h*.12,w*.7,w*.7); if (k==='hawk'){ far(ctx,X+w*.72,Y+h*.27,h*.24,c=>preyArt(c,'crane',0,0,h*.24,1,t)); far(ctx,X+w*.36,Y+h*.36,h*.42,c=>hawk(c,0,0,h*.42,1,calm()?1:t*7)); } ctx.restore(); }

/* ================= 画面 ================= */
const box=()=>({x:W/2-900,y:H/2-590,w:1800,h:1180}), PIC=B=>({x:B.x+50,y:B.y+130,w:1700,h:620});
function open(scene){ const f=rec(scene.state); if (!f.salt) f.salt=1+Math.floor(Math.abs(scene.state.seed||scene.state.turn*7919+hash(me(scene.state)))%99991); scene._fete={step:'hub',now:0}; scene.overlay={type:'fete'}; SFX.play('advice'); }
function setup(scene,k){ const st=scene.state, own=ownedProvinces(st,me(st)), pid=scene.selected&&own.includes(scene.selected)?scene.selected:seat(st), L=mine(st).sort((a,b)=>DATA.genById[b].stats.bu-DATA.genById[a].stats.bu); scene._fete={kind:k,step:'set',now:0,pid,page:0,art:'ken',fav:L[0]||null,who:L[0]||null,field:'river',sel:{room:null,bowl:null,flower:null},guest:k==='tea'?guests(st)[0]:null,ware:null}; }
function begin(scene){
  const st=scene.state, v=scene._fete, k=v.kind; if (v.step!=='set'||!pay(st,k)) return false; v.now=0; v.t=scene.t;
  if (k==='bugei'){ v.L=entrants(st,v.art,v.fav); v.q=[0,1,2,3,4,5,6,7]; v.next=[]; v.log=[]; v.round=0; v.pair=v.q.splice(0,2); v.step='play'; } else if (k==='sumo'){ Object.assign(v,{bout:0,push:0,wins:0,res:[],done:false,step:'play'}); pose(st,v); } else if (k==='tea') v.step='play'; else { Object.assign(v,{tries:TRIES,bag:[],step:'play'}); flush(st,v); }
  scene._save(); return true;
}
const pageOf=(L,p,n)=>L.slice(p*n,p*n+n);
function buttons(scene){
  const st=scene.state, v=scene._fete||(scene._fete={step:'hub',now:0}), B=box(), bs=[], Y=B.y+B.h-112, grey='rgba(148,163,184,0.6)', gold='rgba(232,192,122,0.75)', close=()=>{ scene.overlay=null; scene._fete=null; }, add=(x,y,w,h,jp,en,action,o={})=>bs.push(Object.assign({x,y,w,h,jp,en,sz:30,ensz:17,accent:grey,action},o));
  if (v.step==='hub'){ Object.keys(KIND).forEach((k,i)=>{ const no=why(st,k), x=B.x+50+i*431; add(x+20,B.y+870,366,100,no||'開く（'+KIND[k].cost+'貫）',no?'Not now':'Hold it',()=>setup(scene,k),{on:!no,accent:gold,_fete:k}); }); add(W/2-150,Y,300,84,'閉じる','Close',close); return bs; }
  if (v.step==='end'){ if (v.hire) add(W/2-640,Y,560,84,'召し抱える（100貫）','Take into service',()=>{ if (hire(st,v)){ SFX.play('advice'); scene._save(); } },{accent:gold,on:D(st).gold>=100,_fete:'hire'}); add(v.hire?W/2+80:W/2-150,Y,300,84,'終える','Finish',()=>{ close(); }); return bs; }
  if (v.step==='set'){
    add(B.x+50,Y,260,84,'戻る','Back',()=>{ scene._fete={step:'hub',now:0}; }); add(B.x+B.w-470,Y,420,84,'始める（'+KIND[v.kind].cost+'貫）','Begin',()=>{ if (begin(scene)) SFX.play('advice'); },{accent:gold,on:!why(st,v.kind),_fete:'begin'});
    const list=(L,key,y)=>{ const n=5, pages=Math.max(1,Math.ceil(L.length/n)); v.page=clamp(v.page,0,pages-1); pageOf(L,v.page,n).forEach((g,i)=>bs.push({x:B.x+130+i*310,y,w:290,h:250,_hitFirst:true,_noRender:true,_feteCard:g,action:()=>{ v[key]=g; }})); if (pages>1){ add(B.x+40,y+75,76,100,'◀','',()=>{ v.page=Math.max(0,v.page-1); },{on:v.page>0}); add(B.x+B.w-116,y+75,76,100,'▶','',()=>{ v.page=Math.min(pages-1,v.page+1); },{on:v.page<pages-1}); } };
    const sorted=mine(st).sort((a,b)=>DATA.genById[b].stats.bu-DATA.genById[a].stats.bu);
    if (v.kind==='bugei'){ Object.keys(ARTS).forEach((a,i)=>add(B.x+130+i*390,B.y+560,360,96,ARTS[a].jp,ARTS[a].en,()=>{ v.art=a; },{accent:v.art===a?'#f3cf9a':grey,sz:36})); list(sorted,'fav',B.y+760); }
    else if (v.kind==='sumo'||v.kind==='hawk'){ const own=ownedProvinces(st,me(st)); if (v.kind==='hawk') Object.keys(FIELD).forEach((a,i)=>add(B.x+130+i*520,B.y+560,490,110,FIELD[a].jp+'（'+FIELD[a].tip+'）',FIELD[a].en,()=>{ v.field=a; },{accent:v.field===a?'#f3cf9a':grey,sz:30})); if (own.length>1) add(B.x+B.w-420,B.y+(v.kind==='hawk'?474:580),370,72,'別の城にする','Another castle',()=>{ v.pid=own[(own.indexOf(v.pid)+1)%own.length]; },{sz:26}); list(sorted,'who',B.y+760); }
    else guests(st).forEach((g,i)=>bs.push({x:B.x+60+i*282,y:B.y+640,w:268,h:360,_hitFirst:true,_noRender:true,_feteCard:g.type+g.id,_g:g,action:()=>{ v.guest=g; }}));
    return bs;
  }
  // 催しの最中
  if (v.kind==='bugei'){ if (v.pair){ const fav=v.fav&&v.pair.some(i=>v.L[i].gid===v.fav); add(B.x+B.w-470,Y,420,84,'勝負！','Fight',()=>{ fight(st,v,false); SFX.play('melee'); if (!v.pair) scene._save(); },{accent:gold,_fete:'fight'}); if (fav&&!v.cheered) add(B.x+B.w-960,Y,460,84,'声をかける（一度きり）','Cheer once',()=>{ fight(st,v,true); SFX.play('advice'); },{accent:'rgba(248,140,100,.8)',_fete:'cheer'}); add(B.x+50,Y,300,84,'終わりまで','Skip to end',()=>{ while (v.pair) fight(st,v,false); endBugei(st,v); scene._save(); }); } else add(B.x+B.w-470,Y,420,84,'表彰','Award',()=>{ endBugei(st,v); SFX.play('advice'); scene._save(); },{accent:gold,_fete:'award'}); }
  else if (v.kind==='sumo'){ if (v.done) add(W/2-210,Y,420,84,v.bout<2?'次の一番へ':'結び','Next',()=>{ nextBout(st,v); if (v.step==='end') scene._save(); },{accent:gold,_fete:'next'}); else TECH.forEach((q,i)=>add(B.x+130+i*520,Y-26,490,110,q.jp+'（'+q.tip+'）',q.en,()=>{ grapple(st,v,i); SFX.play('drums'); },{accent:gold,sz:34,_fete:'tech'+i})); }
  else if (v.kind==='tea'){ Object.keys(SET).forEach((k,r)=>SET[k].opt.forEach((o,i)=>add(B.x+720+i*340,B.y+772+r*86,326,76,o[0],o[1],()=>{ v.sel[k]=i; },{accent:v.sel[k]===i?'#f3cf9a':grey,sz:26,ensz:14}))); const m=meibutsu(st); if (m) add(B.x+50,Y,560,84,(v.ware?'飾った: ':'名物を飾る: ')+m.nameJP,'Show a treasure',()=>{ v.ware=v.ware?null:m.id; },{sz:26,accent:v.ware?'#f3cf9a':grey}); add(B.x+B.w-470,Y,420,84,'茶を点てる','Serve',()=>{ serve(st,v); SFX.play('advice'); scene._save(); },{accent:gold,on:Object.values(v.sel).every(x=>x!==null),_fete:'serve'}); }
  else add(W/2-330,Y-50,660,134,'鷹を放つ（あと'+v.tries+'）','Release the hawk',()=>{ if (release(v)) SFX.play('bow'); },{accent:gold,sz:44,ensz:20,on:!v.fly&&v.tries>0,_fete:'release'});
  return bs;
}
function wrap(ctx,text,x,y,w,o){ ctx.save(); ctx.font=(o.weight?o.weight+' ':'')+o.size+'px "Hiragino Sans","Yu Gothic","Segoe UI",sans-serif'; let l=''; const out=[]; for (const ch of text){ if (l&&ctx.measureText(l+ch).width>w&&!'、。」）'.includes(ch)){ out.push(l); l=ch; } else l+=ch; } out.push(l); ctx.restore(); out.forEach((q,i)=>T(ctx,q,x,y+i*o.size*1.42,o)); return y+out.length*o.size*1.42; }
function card(ctx,x,y,w,h,on){ ctx.save(); ctx.fillStyle=on?'rgba(94,66,34,.85)':'rgba(26,20,16,.85)'; ctx.beginPath(); ctx.roundRect(x,y,w,h,14); ctx.fill(); ctx.strokeStyle=on?'#f3cf9a':'rgba(214,170,110,.3)'; ctx.lineWidth=on?4:2; ctx.stroke(); ctx.restore(); }
function face(ctx,gid,x,y,s,man=0,mer=null){ if (gid) return drawGeneralPortrait(ctx,gid,x,y,s,{stroke:'rgba(243,207,154,.8)',lineWidth:3}); ctx.save(); ctx.beginPath(); ctx.roundRect(x,y,s,s,10); ctx.clip(); mer?merFace(ctx,mer,x,y,s):manFace(ctx,man,x,y,s); ctx.restore(); ctx.save(); ctx.strokeStyle='rgba(243,207,154,.8)'; ctx.lineWidth=3; ctx.beginPath(); ctx.roundRect(x,y,s,s,10); ctx.stroke(); ctx.restore(); }
function faces(ctx,scene,v,key,stat){ buttons(scene).filter(b=>b._feteCard).forEach(b=>{ const g=b._feteCard, s=DATA.genById[g].stats; card(ctx,b.x,b.y,b.w,b.h,v[key]===g); face(ctx,g,b.x+85,b.y+14,120); T(ctx,nameOf(g),b.x+b.w/2,b.y+146,{size:28,weight:'bold',color:'#fff3df',align:'center'}); T(ctx,stat(s),b.x+b.w/2,b.y+184,{size:24,color:'#f0c98c',align:'center'}); T(ctx,'忠誠 '+(scene.state.generals[g].loyalty??60),b.x+b.w/2,b.y+214,{size:22,color:'#cdb89c',align:'center'}); }); if (!mine(scene.state).length) T(ctx,'出せる家臣がいない（村の力自慢が代わりを務める）',W/2,box().y+860,{size:28,color:'#cdb89c',align:'center'}); }
/* 茶席。選んだ席の絵に、客と、選んだ茶碗・花の札を添える */
function teaView(ctx,v,x,y,w,h,t){ const c=v.sel; scene(ctx,'tea'+(c.room??0),x,y,w,h,[.53,.52,.6][c.room??0],t); bust(ctx,v.guest.type==='mer'?{mer:v.guest.id}:v.guest.face?{gid:v.guest.face}:{man:4},x+w-120,y+110,160); plate(ctx,v.guest.jp,{gen:'家臣',dai:'他家',mer:'豪商'}[v.guest.type],x+w-150,y+200,300); const L=[c.room!==null&&SET.room.opt[c.room],c.bowl!==null&&SET.bowl.opt[c.bowl],c.flower!==null&&SET.flower.opt[c.flower]].filter(Boolean); L.forEach((o,i)=>plate(ctx,o[0],o[1],x+220+i*400,y+16,400)); if (v.ware) T(ctx,'名物 '+treasureById(v.ware).nameJP,x+40,y+h-66,{size:38,weight:'bold',color:'#ffe08a',shadow:true}); }
function draw(ctx,host){
  const st=host.state, v=host._fete||(host._fete={step:'hub',now:0}), B=box(), P=PIC(B); tick(host,v); const t=calm()&&v.kind!=='hawk'?0:v.now, pic=f=>{ ctx.save(); ctx.beginPath(); ctx.roundRect(P.x,P.y,P.w,P.h,16); ctx.clip(); f(P.x,P.y,P.w,P.h); ctx.restore(); ctx.save(); ctx.strokeStyle='rgba(243,207,154,.5)'; ctx.lineWidth=3; ctx.beginPath(); ctx.roundRect(P.x,P.y,P.w,P.h,16); ctx.stroke(); ctx.restore(); };
  ctx.save(); ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillRect(0,0,W,H); ctx.restore(); GameKit.UI.glassPanel(ctx,B.x,B.y,B.w,B.h,{radius:22,fill:'rgba(20,15,12,0.985)',stroke:'rgba(232,192,122,0.55)'}); const K=KIND[v.kind];
  T(ctx,K?K.jp+' / '+K.en:'催し / Festivities',W/2,B.y+26,{size:46,weight:'bold',color:'#f3cf9a',align:'center'});
  if (v.step==='hub'){ T(ctx,'月にひとつ。同じ催しは三か月おき。旬に開くと効き目が大きい',W/2,B.y+86,{size:25,color:'#cdb89c',align:'center'});
    Object.keys(KIND).forEach((k,i)=>{ const Q=KIND[k], x=B.x+50+i*431; card(ctx,x,B.y+140,406,850,false); thumb(ctx,k,x+14,B.y+154,378,300,calm()?0:v.now); T(ctx,Q.jp,x+203,B.y+474,{size:42,weight:'bold',color:'#fff3df',align:'center'}); T(ctx,Q.en,x+203,B.y+526,{size:22,color:'#cdb89c',align:'center'}); wrap(ctx,Q.tip,x+26,B.y+572,354,{size:25,color:'#e9dcc4'}); T(ctx,'得るもの: '+Q.gain,x+26,B.y+772,{size:24,weight:'bold',color:'#f0c98c'}); T(ctx,'旬: '+Q.when+(inSeason(st,k)?'　いまが旬':''),x+26,B.y+812,{size:24,weight:'bold',color:inSeason(st,k)?'#a7e3a0':'#cdb89c'}); }); return; }
  if (v.step==='set'){
    T(ctx,K.tip,W/2,B.y+88,{size:25,color:'#cdb89c',align:'center'}); 
    if (v.kind==='bugei'){ ctx.save(); ctx.beginPath(); ctx.roundRect(P.x,P.y,P.w,350,16); ctx.clip(); scene(ctx,'bugei',P.x,P.y,P.w,350,.55,t); { const im=art({yumi:'bow',uma:'horse'}[v.art]||'men'); if (im) ctx.drawImage(im,W/2-190,P.y-14,380,380); } ctx.restore(); T(ctx,'何で競うか',B.x+130,B.y+506,{size:28,weight:'bold',color:'#f3cf9a'}); T(ctx,'贔屓の者を決める（一度だけ声をかけられる）',B.x+130,B.y+704,{size:28,weight:'bold',color:'#f3cf9a'}); faces(ctx,host,v,'fav',s=>ARTS[v.art].jp+'の腕 '+Math.round(ARTS[v.art].f(s))); }
    else if (v.kind==='sumo'){ ctx.save(); ctx.beginPath(); ctx.roundRect(P.x,P.y,P.w,400,16); ctx.clip(); scene(ctx,'sumo',P.x,P.y,P.w,400,.46,t); ctx.restore(); T(ctx,castle(v.pid)+'の城下で開く（民忠 '+Math.round(st.provinces[v.pid].minchu??60)+'・兵 '+Math.round(st.provinces[v.pid].soldiers)+'）',B.x+130,B.y+596,{size:30,weight:'bold',color:'#f3cf9a'}); T(ctx,'土俵に上がる者',B.x+130,B.y+704,{size:28,weight:'bold',color:'#f3cf9a'}); faces(ctx,host,v,'who',s=>'武 '+s.bu); }
    else if (v.kind==='hawk'){ ctx.save(); ctx.beginPath(); ctx.roundRect(P.x,P.y,P.w,320,16); ctx.clip(); scene(ctx,v.field,P.x,P.y,P.w,320,.12,t); far(ctx,P.x+800,P.y+130,170,c=>hawk(c,0,0,170,1,calm()?1:t*6)); ctx.restore(); T(ctx,castle(v.pid)+'の近くで　見回りの効き目: '+FIELD[v.field].gain,B.x+130,B.y+488,{size:29,weight:'bold',color:'#f3cf9a'}); T(ctx,'供をする者',B.x+130,B.y+704,{size:28,weight:'bold',color:'#f3cf9a'}); faces(ctx,host,v,'who',s=>'武 '+s.bu+'・智 '+s.chi); }
    else { ctx.save(); ctx.beginPath(); ctx.roundRect(P.x,P.y,P.w,440,16); ctx.clip(); scene(ctx,'tea0',P.x,P.y,P.w,440,.5,t); ctx.restore(); T(ctx,'誰を招くか',B.x+60,B.y+592,{size:28,weight:'bold',color:'#f3cf9a'}); buttons(host).filter(b=>b._feteCard).forEach(b=>{ const g=b._g; card(ctx,b.x,b.y,b.w,b.h,v.guest&&v.guest.type===g.type&&v.guest.id===g.id); face(ctx,g.face,b.x+49,b.y+20,170,0,g.type==='mer'?g.id:null); T(ctx,g.jp,b.x+b.w/2,b.y+212,{size:g.jp.length>7?23:28,weight:'bold',color:'#fff3df',align:'center'}); wrap(ctx,g.sub,b.x+20,b.y+262,b.w-40,{size:23,color:'#f0c98c'}); }); }
    return;
  }
  if (v.step==='end'){
    pic((x,y,w,h)=>{ if (v.kind==='bugei'){ scene(ctx,'bugei',x,y,w,h,.45,t,.2); clash(ctx,x+w/2,y+250,.35,420); bust(ctx,{gid:v.champ.gid,man:v.champ.man},x+w/2,y+250,380,{glow:1}); plate(ctx,'優勝　'+eName(v.champ),ARTS[v.art].jp+'の腕 '+Math.round(skill(v.champ,v.art)),x+w/2,y+494,760); } else if (v.kind==='sumo'){ const k=v.wins>1?2:3; ring(ctx,x,y,w,h,t,k,k,1); bust(ctx,{gid:v.who,man:3},x+130,y+130,190,{glow:v.wins>1?1:0}); plate(ctx,v.who?nameOf(v.who):'村の力自慢','白星 '+v.wins+' / 3',x+w-330,y+516,560); } else if (v.kind==='tea') teaView(ctx,v,x,y,w,h,t); else { scene(ctx,v.field,x,y,w,h,.2,t); far(ctx,x+w*.5,y+h*.26,h*.34,c=>hawk(c,0,0,h*.34,1,calm()?1:t*5)); if (v.bag.length) plate(ctx,v.bag.map(k=>PREY[k].jp).join('・'),'今日の獲物',x+w/2,y+494,760); if (v.who) bust(ctx,{gid:v.who},x+210,y+400,230); } });
    let y=B.y+776; v.out.forEach((l,i)=>{ T(ctx,l,W/2,y,{size:i?29:34,weight:i?'':'bold',color:i?'#e9dcc4':'#f3cf9a',align:'center'}); y+=i?42:52; }); if (v.kind==='tea') T(ctx,'客の好み: '+['room','bowl','flower'].map((k,i)=>SET[k].opt[v.want[i]][0]+(v.got[i]?' ○':' ×')).join('　'),W/2,y+6,{size:25,color:'#cdb89c',align:'center'}); return;
  }
  if (v.kind==='bugei') pic((x,y,w,h)=>{
    scene(ctx,'bugei',x,y,w,h,.45,t,.18); const L=v.last, show=L&&v.now-L.at<1.15?L:null, a=show?[show.i,show.j]:v.pair||[L.i,L.j], u=show?clamp((v.now-show.at)/.55,0,1):v.pair?0:1, win=show?show.win:v.pair?null:L.win, rush=win===null?0:u<.45?Math.pow(u/.45,2):1-(u-.45)/.55*.55, br=calm()?0:Math.sin(t*2.2)*5, jolt=u>.42&&u<.75?Math.sin(u*90)*9:0;
    [0,1].forEach(s=>{ const e=v.L[a[s]], dir=s?-1:1, lose=win!==null&&win!==a[s]?clamp((u-.5)*2,0,1):0, X=x+w/2-dir*(420-rush*225)+jolt, Y=y+h*.42+(win===null?br*dir:0); bust(ctx,e,X,Y,win===a[s]?340+30*clamp((u-.5)*2,0,1):340,{tilt:dir*(rush*.07-lose*.12),lose,glow:win===a[s]&&u>.55?1:0}); plate(ctx,eName(e)+(e.gid&&e.gid===v.fav?'（贔屓）':''),(e.guest?'旅の武芸者　':e.gid?'':'飛び入り　')+ARTS[v.art].jp+'の腕 '+Math.round(skill(e,v.art)),x+w/2-dir*440,y+500,560); if (win===a[s]&&u>.6) T(ctx,'勝ち',X-dir*290,y+h*.36,{size:72,weight:'bold',color:'#ffe08a',align:'center',shadow:true}); });
    if (win===null) T(ctx,ARTS[v.art].jp,x+w/2,y+h*.32,{size:110,weight:'bold',color:'#f7e3b2',align:'center',shadow:true}); clash(ctx,x+w/2,y+h*.42,win!==null?1-Math.abs(u-.5)*3.2:0,380);
  }), T(ctx,v.pair?['一回戦','準決勝','決勝'][v.round]+(v.pair.some(i=>v.L[i].gid&&v.L[i].gid===v.fav)?'　贔屓の者の出番':''):'すべての勝負が終わった',W/2,B.y+770,{size:34,weight:'bold',color:'#f3cf9a',align:'center'}), v.log.forEach((l,i)=>T(ctx,['一回戦','準決勝','決勝'][i<4?0:i<6?1:2]+' ○'+eName(v.L[l[2]])+'　●'+eName(v.L[l[2]===l[0]?l[1]:l[0]]),B.x+90+(i%2)*840,B.y+830+Math.floor(i/2)*46,{size:26,color:'#e9dcc4'}));
  else if (v.kind==='sumo'){ const L=v.last, u=L?clamp((v.now-L.at)/.45,0,1):1, from=L&&!calm()?v.push-L.r:v.push, off=(from+(v.push-from)*u)*110, over=v.done?u:0;
    pic((x,y,w,h)=>{ const lost=v.done&&v.push<0, won=v.done&&v.push>0, hit=L&&!calm()?1-u:0, P3=[[-16,14,-.16],[4,-16,.08],[-4,16,0]][v.done?2:v.show], eye=v.feint&&!v.done&&!calm()?Math.sin(t*9)*5:0; // 相手の構えは、右上の肖像の傾きと高さで見せる
      ring(ctx,x,y,w,h,t,v.done?1:0,v.done?(won?2:3):1,L?(calm()?1:v.done?u:v.first===L?u:1):0,.03+hit*.03,clamp(off*.14,-28,28)); clash(ctx,x+w/2+off*.3,y+h*.45,hit*.8,240);
      bust(ctx,{gid:v.who,man:3},x+110,y+110,150,{lose:lost?over:0,glow:won?1:0}); bust(ctx,{man:v.bout},x+w-110+P3[0]+eye,y+110+P3[1],150,{tilt:P3[2],lose:won?over:0,glow:lost?1:0});
      plate(ctx,v.who?nameOf(v.who):'村の力自慢','力 '+(v.who?DATA.genById[v.who].stats.bu:55),x+350,y+22,330); plate(ctx,RIVAL[v.bout][0],'力 '+RIVAL[v.bout][1],x+w-370,y+22,330); if (v.done) T(ctx,won?'白星！':'黒星……',x+w-250,y+h-110,{size:78,weight:'bold',color:won?'#ffe08a':'#d9cbbd',align:'center',shadow:true}); });
    for (let i=-2;i<=2;i++) oval(ctx,i===v.push?'#f3cf9a':'rgba(214,170,110,.25)',W/2+i*70,B.y+792,i===v.push?17:11,i===v.push?17:11); T(ctx,'第'+(v.bout+1)+'番　白星 '+v.wins,B.x+90,B.y+774,{size:30,weight:'bold',color:'#f3cf9a'});
    if (!v.done){ T(ctx,'相手は'+POSE[v.show].jp+(v.feint?'……が、目が泳いでいる':''),W/2,B.y+836,{size:38,weight:'bold',color:v.feint?'#ffb59a':'#fff3df',align:'center'}); T(ctx,'前のめり→いなす　腰が高い→押す　どっしり→投げる　　目が泳ぐなら、次の構えに移る（前のめり→腰高→どっしり→前のめり）',W/2,B.y+900,{size:24,color:'#cdb89c',align:'center'}); }
    if (L) T(ctx,(L.feint&&L.d!==0?'見せかけだった。':'')+TECH[L.t].jp+'……'+(L.d===0?'見事に決まった！':L.r>0?'力くらべで押し勝った':L.d===2?'裏目に出た':'力くらべで負けた'),W/2,B.y+950,{size:30,color:L.r>0?'#a7e3a0':'#f2a69a',align:'center'}); }
  else if (v.kind==='tea'){ pic((x,y,w,h)=>teaView(ctx,v,x,y,w,h,t));
    const want=tastes(st,v.guest.type+v.guest.id); Object.keys(SET).forEach((k,i)=>{ const y=B.y+782+i*86; T(ctx,SET[k].jp,B.x+56,y+8,{size:30,weight:'bold',color:'#f3cf9a'}); wrap(ctx,SET[k].say[want[i]],B.x+146,y-4,560,{size:24,color:'#e9dcc4'}); }); }
  else pic((x,y,w,h)=>{ // 鷹狩り
    scene(ctx,v.field,x,y,w,h,.12,0); const q=v.prey, Q=PREY[q.k], rx=x+w*RING, ry=y+h*Q.y; ctx.save(); ctx.strokeStyle='rgba(255,240,190,.9)'; ctx.lineWidth=5; ctx.setLineDash([14,10]); ctx.beginPath(); ctx.ellipse(rx,ry,w*.05,w*.05,0,0,TAU); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle='rgba(255,240,190,.35)'; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(rx,ry,w*.095,w*.095,0,0,TAU); ctx.stroke(); ctx.restore();
    const hx=x+w*.2, hy=y+h*.60; const F=v.fly, caught=F&&F.done&&F.hit, u=F?clamp((v.now-F.at)/FLY,0,1):0, after=F&&F.done?v.now-F.done:0; let X=x+w*preyX(q,v.now), Yy=ry+(q.k==='hare'?0:Math.sin(v.now*2)*8); if (caught){ X=x+w*preyX(q,F.done); Yy=ry+Math.min(1,after/.8)*h*(.86-Q.y); }
    if (v.who){ bust(ctx,{gid:v.who},x+210,y+h*.76,210); } far(ctx,X,Yy,h*.18,c=>preyArt(c,q.k,0,0,h*.18,q.dir,caught?0:v.now)); if (!F) far(ctx,hx,hy-h*.05,h*.24,c=>hawk(c,0,0,h*.24,1,0,true)); else { const e=1-Math.pow(1-u,2), tx=caught?X:rx+(F.done?after*w*.18:0), ty=caught?Yy-22:ry-(F.done?after*h*.2:0); far(ctx,hx+(tx-hx)*e,hy+(ty-hy)*e-Math.sin(u*Math.PI)*h*.08,h*.32,c=>hawk(c,0,0,h*.32,1,v.now*16,false)); }
    if (F&&F.done) T(ctx,v.note,x+w/2,y+36,{size:58,weight:'bold',color:F.hit?'#ffe08a':'#f4ede0',align:'center',shadow:true}); else T(ctx,Q.jp+'が飛び出した！'.replace('飛び',q.k==='hare'?'躍り':'飛び'),x+w/2,y+30,{size:40,weight:'bold',color:'#fff8e6',align:'center',shadow:true});
  }), T(ctx,'鷹が輪に届くまで少しかかる。獲物が輪へ入る手前で放て',W/2,B.y+776,{size:30,weight:'bold',color:'#f3cf9a',align:'center'}), T(ctx,'獲物: '+(v.bag.length?v.bag.map(k=>PREY[k].jp).join('・'):'まだ無い'),W/2,B.y+832,{size:28,color:'#e9dcc4',align:'center'});
}
const watched=(st,pid)=>(+((st.provinces[pid]||{}).watchUntil)||0)>st.turn;
window.SengokuFete={KIND,ARTS,PREY,FIELD,SET,POSE,TECH,RIVAL,EVERY,RING,FLY,why,pay,open,setup,begin,buttons,draw,tick,entrants,odds,fight,endBugei,hire,grapple,pose,nextBout,endSumo,guests,tastes,serve,meibutsu,flush,release,judge,preyX,endHawk,mine,watched,inSeason};
})();
