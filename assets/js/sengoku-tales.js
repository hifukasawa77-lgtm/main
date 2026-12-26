/* 戦国風雲記の「風聞」「道普請」「家臣の願い」。
   風聞     … 勝ち戦の噂が戦場から月ごとに広がり、届いた先の手薄な小城が、降りたいと使者をよこす。
   道普請   … 城のまわりの街道を三段階まで整える。行軍が速く、兵糧が軽く、迎撃を受けにくくなる。
   家臣の願い … 家臣が願いを申し出る。約束して果たせば忠誠と戦功が、破れば不信が残る。
   状態は state.rumors / province.road / state.wishes に入る（無くても動く＝古い記録もそのまま読める）。 */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), px=pid=>provinceScreenPoint(DATA.provById[pid]), mapK=()=>MAP.world.w/1672;
const far=(a,b)=>{ const p=px(a), q=px(b); return Math.hypot(p[0]-q[0],p[1]-q[1])/mapK(); };
const arr=(st,k)=>Array.isArray(st[k])?st[k]:(st[k]=[]), nameOf=g=>DATA.genById[g]?DATA.genById[g].nameJP:'家臣', castle=pid=>castleNameForProvince(DATA.provById[pid]);
const MONTHS=3, reach=r=>34+(r.age||0)*36;
const roadOf=p=>clamp(Math.round((p&&p.road)||0),0,3);

/* ---- 合戦のあと ---- */
function afterBattle(st,o){ // {won, pid, foe, gens, mine, theirs}
  const L=arr(st,'rumors');
  if (o.won && o.foe && DATA.provById[o.pid]){ const odds=o.theirs/Math.max(1,o.mine); L.push({pid:o.pid,foe:o.foe,age:0,power:clamp(.30+odds*.34,.34,.95)}); if (L.length>4) L.shift(); }
  st.wishes=arr(st,'wishes').filter(w=>{
    if (!(o.gens||[]).includes(w.gid)) return true;
    if (w.kind==='valor' && o.won){ settle(st,w,true); return false; }
    if (w.kind==='rest'){ settle(st,w,false); return false; }
    return true;
  });
}
function settle(st,w,kept){
  const g=st.generals[w.gid]; if (!g||!g.alive||g.daimyo!==st.playerDaimyo) return;
  g.loyalty=clamp((g.loyalty??60)+(kept?14:-10),0,100); if (kept){ const h=retHonors(g); h.merit+=10; }
  arr(st,'taleLog').push(kept?'【約束】'+nameOf(w.gid)+'の願いを果たした（忠誠+14）  /  Promise kept':'【約束】'+nameOf(w.gid)+'との約束を破ってしまった（忠誠-10）  /  Promise broken');
}
/* ---- 月ごと ---- */
function monthly(st){
  const me=st.playerDaimyo; st.rumors=arr(st,'rumors').filter(r=>r&&DATA.provById[r.pid]&&(r.age=(r.age||0)+1)<=MONTHS);
  st.wishes=arr(st,'wishes').filter(w=>{
    const g=st.generals[w.gid]; if (!g||!g.alive||g.daimyo!==me) return false;
    if (w.kind==='move' && g.location && g.location!==w.from){ settle(st,w,true); return false; }
    if (st.turn>=w.until){ settle(st,w,w.kind==='rest'); return false; } return true;
  });
  let toll=0; ownedProvinces(st,me).forEach(pid=>{ toll+=roadOf(st.provinces[pid])*8; }); if (toll) st.daimyo[me].gold+=toll;
  const log=arr(st,'taleLog'); st.taleLog=[]; if (toll) log.push('【道】整えた街道に商人が行き交う（金+'+toll+'貫）'); return log;
}
/* ---- 風聞を聞いた城からの使者 ---- */
function shaken(st,isFoe){
  const me=st.playerDaimyo, own=ownedProvinces(st,me), R=arr(st,'rumors'), out=[]; if (!R.length) return out;
  for (const pid of Object.keys(st.provinces)){
    const p=st.provinces[pid], o=p.owner; if (!DATA.provById[pid]||!o||o===me||!isFoe(o)) continue;
    const r=R.filter(x=>far(x.pid,pid)<=reach(x)).sort((a,b)=>b.power-a.power)[0]; if (!r) continue;
    const n=ownedProvinces(st,o).length; if (n<2||(r.foe!==o&&n>3)) continue;
    const gens=(p.generals||[]).filter(g=>st.generals[g]&&st.generals[g].alive), def=daimyoDef(st,o); if (gens.some(g=>(def&&def.lord===g)||isClanKin(st,g,o))) continue;
    const near=own.map(q=>[q,far(q,pid)]).filter(x=>x[1]<96).sort((a,b)=>st.provinces[b[0]].soldiers-st.provinces[a[0]].soldiers)[0]; if (!near||p.soldiers>st.provinces[near[0]].soldiers*.7) continue;
    const loy=gens.length?gens.reduce((s,g)=>s+(st.generals[g].loyalty??60),0)/gens.length:35;
    out.push({pid,gens,owner:o,near:near[0],chance:clamp(r.power*(1.15-loy/130),.04,.6)});
  }
  return out.sort((a,b)=>b.chance-a.chance);
}
function envoy(st,isFoe){
  if (st.turn-(st.lastEnvoy??-9)<3) return null; const c=shaken(st,isFoe)[0]; if (!c||srand(st)>=c.chance) return null; st.lastEnvoy=st.turn;
  const p=st.provinces[c.pid], me=st.playerDaimyo, who=c.gens[0], fee=100+Math.round(p.soldiers/40)*2, take=()=>{ p.owner=me; p.hasActed=true; p.townProjects=p.townProjects||[]; };
  return {taleKind:'envoy', color:'rgba(232,192,122,0.65)', titleJP:'風聞に揺れる城', titleEN:'A Castle Wavers',
    descJP:'先の勝ち戦の噂が'+castle(c.pid)+'まで届いた。'+(who?nameOf(who)+'の':'留守居の')+'使者が夜道を抜けて来て、こう告げる。「城を開きまする。どうか城の者をお助けくだされ」（守兵'+Math.round(p.soldiers)+'）',
    descEN:'Word of your victory has reached the castle. Its keeper offers to open the gates.',
    choices:[
      {jp:'そのまま城を任せる（'+fee+'貫）', en:'Accept and confirm the keeper', sub:'城と守兵・武将を味方に / 民忠はそのまま', on:st.daimyo[me].gold>=fee, effect:s=>{ if (p.owner!==c.owner) return ''; s.daimyo[me].gold-=fee; take(); c.gens.forEach(g=>{ const x=s.generals[g]; if (x&&x.alive&&x.location===c.pid){ x.daimyo=me; x.loyalty=68; } }); return '【風聞】'+castle(c.pid)+'が戦わずに門を開き、味方に加わった'; }},
      {jp:'城だけを受け取る', en:'Take the castle only', sub:'武将は主家へ帰る / 守兵は半分に・民忠-10', effect:s=>{ if (p.owner!==c.owner) return ''; const home=clanHomeCastle(s,c.owner,c.pid); c.gens.forEach(g=>{ const x=s.generals[g]; if (x&&x.alive&&x.location===c.pid){ if (home) seatGeneral(s,g,home,c.owner); else { takeGeneralOffCastle(s,g); x.daimyo=null; } } }); take(); p.soldiers=Math.round(p.soldiers*.5); p.minchu=Math.max(0,(p.minchu??60)-10); return '【風聞】'+castle(c.pid)+'を受け取り、城の者は主家へ帰した'; }},
      {jp:'戦場で会おうと帰す', en:'Send the envoy home', sub:'威信+4 / 出陣できる家臣の忠誠+2', effect:s=>{ const d=s.daimyo[me]; d.prestige=(d.prestige||0)+4; Object.values(s.generals).forEach(g=>{ if (g.alive&&g.daimyo===me) g.loyalty=clamp((g.loyalty??60)+2,0,100); }); return '【風聞】使者を丁重に帰した。堂々たる振る舞いが語り草になった（威信+4）'; }}
    ]};
}
/* ---- 家臣の願い ---- */
const WISH={
  valor:{months:6,jp:'「次の戦では、どうか拙者を先手の陣に加えていただきたい。必ずや勝ち鬨を上げてご覧に入れまする」',en:'"Take me on your next campaign and I will bring you victory."',goal:'六月のうちに、この者を連れて戦に勝つ',en2:'Win a battle with them within 6 months'},
  rest:{months:3,jp:'「戦が続き、郎党も田も荒れておりまする。三月だけ、村へ帰らせてはくださらぬか」',en:'"My men are weary. Grant us three months away from war."',goal:'三月のあいだ、この者を戦に出さない',en2:'Keep them out of battle for 3 months'},
  move:{months:5,jp:'「長くこの城を預かりましたが、新しき土地で力を試しとうございます」',en:'"Let me prove myself at another castle."',goal:'五月のうちに、別の城へ移す',en2:'Move them to another castle within 5 months'}
};
function wish(st){
  if (arr(st,'wishes').length>=2||st.turn-(st.lastWish??-9)<3||srand(st)>=.24) return null; const me=st.playerDaimyo, own=ownedProvinces(st,me);
  const pool=Object.keys(st.generals).filter(g=>{ const x=st.generals[g]; return x.alive&&x.daimyo===me&&DATA.genById[g]&&own.includes(x.location)&&!isPlayerLord(st,g)&&(x.loyalty??60)<92&&!st.wishes.some(w=>w.gid===g); }); if (!pool.length) return null;
  const gid=pool[Math.floor(srand(st)*pool.length)], s=DATA.genById[gid].stats, r=srand(st), kind=own.length>1&&r<.28?'move':(s.bu>=68||r>.68?'valor':'rest'), W=WISH[kind], from=st.generals[gid].location; st.lastWish=st.turn;
  return {taleKind:'wish', gid, color:'rgba(125,211,252,0.6)', titleJP:nameOf(gid)+'の願い', titleEN:"A Retainer's Wish", descJP:W.jp+'　― '+castle(from)+'の'+nameOf(gid)+'（忠誠'+Math.round(st.generals[gid].loyalty??60)+'）', descEN:W.en,
    choices:[
      {jp:'聞き届けると約束する', en:'Give your word', sub:W.goal+' ／ 果たせば忠誠+14、破れば-10', effect:z=>{ arr(z,'wishes').push({gid,kind,from,until:z.turn+W.months}); return '【約束】'+nameOf(gid)+'と約束した（'+W.goal+'）'; }},
      {jp:'酒を酌み交わしてなだめる（60貫）', en:'Share a drink instead', sub:'忠誠+4', on:st.daimyo[me].gold>=60, effect:z=>{ z.daimyo[me].gold-=60; const g=z.generals[gid]; g.loyalty=clamp((g.loyalty??60)+4,0,100); return '【家臣】'+nameOf(gid)+'と夜更けまで語り合った（忠誠+4）'; }},
      {jp:'いまは聞けぬと断る', en:'Refuse', sub:'忠誠-4', effect:z=>{ const g=z.generals[gid]; g.loyalty=clamp((g.loyalty??60)-4,0,100); return '【家臣】'+nameOf(gid)+'の願いを退けた（忠誠-4）'; }}
    ]};
}
function promises(st){ return arr(st,'wishes').filter(w=>st.generals[w.gid]&&WISH[w.kind]).map(w=>({gid:w.gid,pid:st.generals[w.gid].location,left:Math.max(0,w.until-st.turn),name:nameOf(w.gid),goal:WISH[w.kind].goal,en:WISH[w.kind].en2})); }
/* ---- 道普請 ---- */
const ROAD=['獣道','踏み固めた道','並木の街道','石敷きの大路'];
function roadCost(p){ return 140+roadOf(p)*110; }
function buildRoad(st,pid){ const p=st.provinces[pid], d=st.daimyo[st.playerDaimyo], c=roadCost(p); if (!p||p.owner!==st.playerDaimyo||roadOf(p)>=3||d.gold<c) return false; d.gold-=c; p.road=roadOf(p)+1; return true; }
function roadEffect(st,pid){ const r=roadOf(st.provinces[pid]); return {rice:1-r*.12, speed:1+r*.25, sally:1-r*.2}; }
/* 風聞の広がりを地図に描く */
function drawRumors(ctx,scene){
  const st=scene.state, L=st.rumors; if (!Array.isArray(L)||!L.length) return; const clip=MAP.clip, k=mapK(); ctx.save(); ctx.beginPath(); ctx.rect(clip.x,clip.y,clip.w,clip.h); ctx.clip();
  for (const r of L){ if (!DATA.provById[r.pid]) continue; const p=px(r.pid), s=scene._worldToScreen(p[0],p[1]), R=reach(r)*k*scene.cam.zoom, V=MAP_VERTICAL_STRETCH, a=1-(r.age||0)/(MONTHS+1);
    for (let i=0;i<3;i++){ const q=(scene.t*.10+i/3)%1; ctx.strokeStyle='rgba(255,226,160,'+(a*.85*Math.sin(q*Math.PI)).toFixed(3)+')'; ctx.lineWidth=7; ctx.beginPath(); ctx.ellipse(s.x,s.y,Math.max(1,R*q),Math.max(1,R*q*V),0,0,Math.PI*2); ctx.stroke(); }
    ctx.strokeStyle='rgba(255,226,160,'+(a*.9).toFixed(3)+')'; ctx.lineWidth=4; ctx.setLineDash([4,14]); ctx.beginPath(); ctx.ellipse(s.x,s.y,R,R*V,0,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
    ctx.font='700 26px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineWidth=6; ctx.strokeStyle='rgba(20,14,8,.85)'; ctx.strokeText('風聞 / Rumor',s.x,s.y+R*V); ctx.fillStyle='#ffe6b0'; ctx.fillText('風聞 / Rumor',s.x,s.y+R*V); }
  ctx.restore();
}
window.SengokuTales={afterBattle,monthly,envoy,shaken,wish,promises,roadOf,roadCost,buildRoad,roadEffect,ROAD,WISH,reach,drawRumors};
})();
