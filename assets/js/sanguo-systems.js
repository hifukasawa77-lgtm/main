/*
 * 三国志・天下三分 — 追加の仕組み（2026-12 大改修）
 *
 *  1. 史実の決断 … 歴史絵巻のあと、わが軍の動きを選ぶ。効果は国のデータに実際に効く
 *  2. 武将の成長と固有戦法 … 経験で位階が上がり、戦意が満ちると必殺の戦法を放てる
 *  3. 陣形 … 魚鱗・鶴翼・錐行・雁行・方円の五すくみ。初手の前まで組み替えられる
 *  4. 挟撃 … 味方が隣り合う敵を攻めると威力が増す
 *  5. 国策と位 … 威信をためて国の力を伸ばす。領地が広がると太守から皇帝へ昇る
 *
 * AI の勢力にも同じ式が効く。規則はここだけに置き、本体（sanguo.html）からは S.◯◯ で呼ぶ。
 */
window.SanguoSystems=function(G){
  'use strict';
  const {state,CITIES,cityById,FACTIONS,factionById,clamp}=G,S={};
  const R=(a,b)=>a+Math.random()*(b-a);
  // ===== 国策 =====
  const TECH=S.TECH={
    farm:{jp:'屯田制',en:'MILITARY FARMS',ic:'田',d:n=>`兵糧の収穫 +${n*8}%`,e:n=>`Harvest +${n*8}%`},
    trade:{jp:'均輸平準',en:'STATE TRADE',ic:'市',d:n=>`金の収入 +${n*8}%`,e:n=>`Income +${n*8}%`},
    drill:{jp:'練兵',en:'DRILL',ic:'練',d:n=>`合戦の初期士気 +${n*4}・徴兵 +${n*2}`,e:n=>`Morale +${n*4}, levy +${n*2}`},
    arms:{jp:'百錬の鋼',en:'FINE STEEL',ic:'鋼',d:n=>`部隊の攻撃 +${n*5}%`,e:n=>`Attack +${n*5}%`},
    fort:{jp:'築城術',en:'FORTIFICATION',ic:'城',d:n=>`守る合戦の防御 +${n*6}%`,e:n=>`Defence +${n*6}%`},
    talent:{jp:'求賢令',en:'CALL FOR TALENT',ic:'賢',d:n=>`探索・登用の成功率 +${n*5}%・経験 +${n*15}%`,e:n=>`Recruiting +${n*5}%, exp +${n*15}%`}
  };
  const COST=S.TECH_COST=[12,22,36,54,76],MAX=COST.length;
  S.tech=(fid,k)=>{const t=state.tech&&state.tech[fid];const n=t&&t[k];return typeof n==='number'?clamp(n|0,0,MAX):0;};
  S.foodMul=f=>1+S.tech(f,'farm')*.08;S.goldMul=f=>1+S.tech(f,'trade')*.08;S.atkMul=f=>1+S.tech(f,'arms')*.05;S.defMul=f=>1+S.tech(f,'fort')*.06;
  S.levyAdd=f=>S.tech(f,'drill')*2;S.moraleAdd=f=>S.tech(f,'drill')*4;S.talentAdd=f=>S.tech(f,'talent')*.05;S.expMul=f=>1+S.tech(f,'talent')*.15;
  S.prestige=f=>{const v=state.prestige&&state.prestige[f];return typeof v==='number'&&isFinite(v)?v:0;};
  S.addPrestige=(f,n)=>{if(!f||f==='han'&&f!==state.faction)return;if(!state.prestige||typeof state.prestige!=='object')state.prestige={};state.prestige[f]=clamp(Math.round(S.prestige(f)+n),0,999);};
  S.techWhy=k=>{const n=S.tech(state.faction,k);if(n>=MAX)return '極めた / Mastered';if(S.prestige(state.faction)<COST[n])return `威信が足りない（${COST[n]}必要） / Need ${COST[n]} prestige`;return '';};
  function setTech(f,k,n){if(!state.tech||typeof state.tech!=='object')state.tech={};if(!state.tech[f]||typeof state.tech[f]!=='object')state.tech[f]={};state.tech[f][k]=n;}
  S.learn=k=>{if(!Object.prototype.hasOwnProperty.call(TECH,k)||S.techWhy(k))return false;const f=state.faction,n=S.tech(f,k);S.addPrestige(f,-COST[n]);setTech(f,k,n+1);
    G.addLog(`国策「${TECH[k].jp}」を第${n+1}段へ進めた（${TECH[k].d(n+1)}）。 / ${TECH[k].en} Lv.${n+1}`);G.sfx('gain');G.updateUI();G.saveGame();return true;};
  // AI は威信がたまったら、いちばん低い国策から伸ばす。漢室は中立の寄り合いなので伸ばさない
  function aiTech(f){const ks=Object.keys(TECH).sort((a,b)=>S.tech(f,a)-S.tech(f,b)||Math.random()-.5),k=ks[0],n=S.tech(f,k);if(n<MAX&&S.prestige(f)>=COST[n]*1.4){S.addPrestige(f,-COST[n]*1.4);setTech(f,k,n+1);}}

  // ===== 位 =====
  const RANKS=S.RANKS=[[0,'県令','MAGISTRATE',0],[3,'太守','GOVERNOR',0],[7,'州牧','INSPECTOR',0],[13,'公','DUKE',1],[19,'王','KING',2],[27,'皇帝','EMPEROR',3]];
  S.rankOf=f=>{const n=G.factionCounts()[f]||0;let r=0;RANKS.forEach((x,i)=>{if(n>=x[0])r=i;});return r;};
  S.apBonus=()=>RANKS[S.rankOf(state.faction)][3];
  S.checkRank=()=>{const r=S.rankOf(state.faction),old=typeof state.rank==='number'?state.rank:r;if(r>old){const x=RANKS[r];S.addPrestige(state.faction,6+r*3);G.addLog(`★ ${factionById[state.faction].name}は「${x[1]}」の位に昇った（威信+${6+r*3}${x[3]?`・政務+${x[3]}`:''}）。 / Raised to ${x[2]}.`);S.toast(`${x[1]}に昇る`,`RAISED TO ${x[2]}`,x[3]?`政務の手数 +${x[3]} / +${x[3]} actions`:'威信が高まった / Prestige rises');G.sfx('gain');}state.rank=r;};

  // ===== 武将の成長 =====
  const EXP=S.EXP=[0,3,8,15,24,35,48,63,80,100];
  S.level=id=>{const g=state.gen[id],e=g&&typeof g.exp==='number'?g.exp:0;let n=1;while(n<EXP.length&&e>=EXP[n])n++;return n;};
  S.lvBonus=id=>S.level(id)-1;
  S.gainExp=(ids,n,fid)=>{(ids||[]).forEach(id=>{if(state.dead&&state.dead[id])return;const g=G.genOf(id),b=S.level(id);g.exp=Math.round(((g.exp||0)+n*S.expMul(fid))*10)/10;const a=S.level(id);
    if(a>b&&fid===state.faction){G.addLog(`${G.genName(id)}の位階が${a}に上がった（武・知・統 +1）。 / ${G.genName(id)} reaches Lv.${a}`);if(state.battle)state.battle.levelUps=(state.battle.levelUps||[]).concat(`${G.genName(id)} Lv.${a}`);}});};

  // ===== 陣形 =====
  const FORMS=S.FORMS={
    gyorin:{jp:'魚鱗',en:'FISH SCALE',atk:1.08,def:1,beats:'kakuyoku',d:'攻撃+8%。中央突破の基本形',e:'Attack +8%'},
    kakuyoku:{jp:'鶴翼',en:'CRANE WING',atk:1,def:.96,beats:'suiko',flank:2,d:'挟撃の効果が2倍',e:'Flanking ×2'},
    suiko:{jp:'錐行',en:'ARROWHEAD',atk:1.1,def:.9,move:1,beats:'ganko',d:'攻撃+10%・移動+1、防御-10%',e:'Attack +10%, move +1'},
    ganko:{jp:'雁行',en:'WILD GEESE',atk:1,def:1,bow:1.22,beats:'hoen',d:'弓兵の攻撃+22%',e:'Archers +22%'},
    hoen:{jp:'方円',en:'CIRCLE',atk:.94,def:1.16,beats:'gyorin',d:'防御+16%・士気が崩れにくい',e:'Defence +16%, steady'}
  };
  const form=side=>FORMS[state.battle&&state.battle.forms&&state.battle.forms[side]]||FORMS.gyorin;
  S.formOf=side=>(state.battle&&state.battle.forms&&state.battle.forms[side])||'gyorin';
  S.beats=(a,b)=>FORMS[a].beats===b;
  S.formEdge=side=>{const a=S.formOf(side),b=S.formOf(side==='atk'?'def':'atk');return S.beats(a,b)?1.1:S.beats(b,a)?.93:1;};
  S.setForm=k=>{const B=state.battle;if(!B||B.over||B.formLocked||!Object.prototype.hasOwnProperty.call(FORMS,k))return false;B.forms[B.playerSide]=k;G.sfx('phase');G.bSyncHUD();if(B.sel)G.bSelect(B.sel);return true;};
  S.lockForm=()=>{const B=state.battle;if(B&&!B.formLocked&&B.forms){B.formLocked=true;S.syncForm();}};
  function aiForm(stacks){const n={spear:0,cav:0,bow:0};stacks.forEach(s=>n[s.type]+=s.count);const w={gyorin:2,kakuyoku:stacks.length>=3?2.4:.8,suiko:.6+(n.cav>n.bow+n.spear*.5?2.4:0),ganko:.6+(n.bow>=n.spear?2.2:0),hoen:1.6};let r=Math.random()*Object.values(w).reduce((a,b)=>a+b);for(const k in w)if((r-=w[k])<=0)return k;return 'gyorin';}

  // ===== 合戦の補正 =====
  S.flankers=(a,d)=>state.battle.stacks.filter(o=>o!==a&&o.side===a.side&&o.count>0&&!o.routed&&!o.hidden&&G.bDist(o.col,o.row,d.col,d.row)<=1).length;
  S.flankMul=(a,d)=>1+Math.min(.3,S.flankers(a,d)*.1)*(form(a.side).flank||1);
  const owner=side=>{const B=state.battle;return B.owners?B.owners[side]:(cityById[side==='atk'?B.aCity:B.dCity]||{}).owner;};
  S.owner=owner;
  const buff=(s,k)=>{const b=s[k];return b&&b.until>=state.battle.round?b.mul:1;};
  S.atkMod=(a,d)=>{const f=form(a.side);return S.atkMul(owner(a.side))*f.atk*(a.type==='bow'&&f.bow||1)*S.formEdge(a.side)*S.flankMul(a,d)*buff(a,'buffAtk');};
  S.defMod=(a,d)=>form(d.side).def*(d.side==='def'?S.defMul(owner('def')):1)*buff(d,'buffDef');
  S.moveAdd=s=>state.battle?form(s.side).move||0:0;
  S.steady=s=>state.battle&&S.formOf(s.side)==='hoen'?.65:1;
  S.addGauge=(s,n)=>{if(!s||s.count<=0||s.routed)return;s.gauge=clamp((s.gauge||0)+n,0,100);};
  // 城どうしの簡易な決着（AI の進軍・自動決着）にも国策を効かせる
  S.simMul=(af,df)=>S.atkMul(af)/S.defMul(df);
  S.autoMul=()=>{const a=form('atk'),d=form('def');return S.atkMul(owner('atk'))/S.defMul(owner('def'))*(a.atk*a.def)/(d.atk*d.def)*S.formEdge('atk')/S.formEdge('def');};
  S.initBattle=(aCity,dCity)=>{const B=state.battle;B.owners={atk:aCity.owner,def:dCity.owner};B.forms={atk:'gyorin',def:'gyorin'};B.formLocked=false;
    const ai=B.playerSide==='atk'?'def':'atk';B.forms[ai]=aiForm(B.stacks.filter(s=>s.side===ai));
    const mm=state.mod&&state.mod.morale?state.mod.morale:0;
    B.stacks.forEach(s=>{s.gauge=clamp(Math.round(22+(s.st.tou||50)/6+(s.commander?10:0)),0,60);const add=S.moraleAdd(owner(s.side))+(s.side===B.playerSide?mm:0);s.morale=clamp(s.morale+add,G.MORALE.min,G.MORALE.max);s.morale0=s.morale;});
    if(mm&&state.mod){state.mod.morale=0;}S.syncForm();};
  S.roundGauge=()=>state.battle.stacks.forEach(s=>S.addGauge(s,12+(s.commander?4:0)));

  // ===== 固有戦法 =====
  const SKILL=S.SKILL={
    musou:{jp:'無双乱舞',en:'PEERLESS FURY',d:'隣接するすべての敵を薙ぎ払う（反撃なし）',e:'Strikes every adjacent enemy'},
    charge:{jp:'猛虎突撃',en:'TIGER CHARGE',d:'隣の敵に1.7倍の一撃。押し退ける',e:'1.7× blow, pushes back'},
    volley:{jp:'連弩斉射',en:'REPEATING VOLLEY',d:'3マス以内の敵すべてに矢を浴びせる',e:'Hits all enemies within 3'},
    inferno:{jp:'業火の計',en:'GREAT CONFLAGRATION',d:'3マス以内の敵と周りを火の海にする（雨は不可）',e:'Sets the foe and field ablaze'},
    eight:{jp:'八陣の図',en:'EIGHT GATES',d:'3マス以内の敵2隊を必ず混乱させる',e:'Confuses two enemies within 3'},
    jintoku:{jp:'仁徳の旗',en:'BANNER OF VIRTUE',d:'全軍の士気+15、兵の1割が戻る',e:'All allies: morale +15, 10% return'},
    wall:{jp:'鉄壁の陣',en:'IRON WALL',d:'自隊と隣の味方の防御1.6倍（2合）',e:'Defence ×1.6 for two rounds'},
    decree:{jp:'覇者の号令',en:'CONQUEROR’S CALL',d:'全軍の攻撃1.3倍（2合）',e:'All allies: attack ×1.3 for two rounds'}
  };
  const WHO={musou:'lu_bu guan_yu zhang_fei zhao_yun dian_wei xu_chu ma_chao yan_liang wen_chou',charge:'zhang_liao xiahou_dun sun_ce sun_jian gan_ning taishi_ci wei_yan xu_huang ma_teng pang_de lady_zhurong meng_huo gongsun_zan cao_zhang zhang_he',
    volley:'huang_zhong xiahou_yuan sun_shangxiang cao_hong han_dang',inferno:'zhou_yu lu_xun huang_gai pang_tong lu_meng guo_jia li_ru',eight:'zhuge_liang sima_yi jia_xu xun_yu xun_you jiang_wei deng_ai chen_gong fa_zheng xu_shu tian_feng ju_shou cheng_yu',
    jintoku:'liu_bei lu_su wang_yun liu_biao tao_qian zhang_lu zhang_jiao',wall:'cao_ren hao_zhao man_chong yu_jin zhou_tai cheng_pu wang_ping',decree:'cao_cao sun_quan yuan_shao dong_zhuo cao_pi yuan_shu'};
  const map={};Object.keys(WHO).forEach(k=>WHO[k].split(' ').forEach(id=>map[id]=k));
  S.skillOf=s=>{if(!s||!s.gen)return 'wall';if(Object.prototype.hasOwnProperty.call(map,s.gen))return map[s.gen];const st=s.st;if(st.chi>=88)return (G.hashStr(s.gen)&1)?'inferno':'eight';if(s.type==='cav')return 'charge';if(s.type==='bow')return 'volley';return st.bu>=80?'charge':'wall';};
  const foes=(s,r)=>state.battle.stacks.filter(o=>o.side!==s.side&&o.count>0&&!o.routed&&!o.hidden&&o.col>=0&&G.bDist(s.col,s.row,o.col,o.row)<=r&&G.bVisible(o,s.side));
  const mates=(s,r=99)=>state.battle.stacks.filter(o=>o.side===s.side&&o.count>0&&!o.routed&&o.col>=0&&G.bDist(s.col,s.row,o.col,o.row)<=r);
  const reach={musou:1,charge:1,volley:3,inferno:3,eight:3};
  S.skillWhy=s=>{const B=state.battle,k=S.skillOf(s);if(!B||B.over||B.duel||!s||s.count<=0||s.routed||s.col<0)return '使えない / Unavailable';if(!s.gen)return '将がいない / No general';if((s.gauge||0)<100)return `戦意 ${Math.floor(s.gauge||0)} / 100`;if(s.hasActed)return '行動済み / Already acted';if(G.bConfused(s))return '混乱中 / Confused';
    if(reach[k]&&!foes(s,reach[k]).length)return `${reach[k]}マス以内に敵がいない / No enemy within ${reach[k]}`;if(k==='inferno'&&!(G.weatherOf().fireMul>0))return '雨で火が使えない / Rain';return '';};
  S.useSkill=s=>{
    if(S.skillWhy(s))return false;const B=state.battle,k=S.skillOf(s),d=SKILL[k];
    S.lockForm();s.gauge=0;s.hasMoved=true;s.hasActed=true;s.hidden=false;
    const hit=(t,mul)=>{const l=G.bResolveMelee(s,t,{mul,noCounter:true,quiet:true});B.lastSkillLoss=(B.lastSkillLoss||0)+l;return l;};B.lastSkillLoss=0;
    G.onSkill(s,k,d);
    G.bLog(`★ ${G.escHtml(s.name)}の戦法「${d.jp}」！ / ${d.en}!`);
    if(k==='musou')foes(s,1).forEach(t=>{hit(t,1.15);G.bAddMorale(t,-8,d.jp);});
    else if(k==='charge'){const t=foes(s,1).sort((a,b)=>b.count-a.count)[0];hit(t,1.7);G.bAddMorale(t,-10,d.jp);if(t.count>0&&!t.routed){const a=G.bHexNeighbors(t.col,t.row).filter(n=>G.bIsFree(n[0],n[1])&&G.bDist(n[0],n[1],s.col,s.row)===2);if(a.length&&!(B.castle&&t.row<=1)){const n=a[Math.random()*a.length|0];t.col=n[0];t.row=n[1];}}}
    else if(k==='volley')foes(s,3).forEach(t=>hit(t,.75));
    else if(k==='inferno'){const t=foes(s,3).sort((a,b)=>b.count-a.count)[0];const loss=Math.max(1,Math.round(t.count*.2*Math.min(1.5,G.weatherOf().fireMul)));t.count=Math.max(0,t.count-loss);B.lastSkillLoss=loss;G.bAddFx(t.col,t.row,'-'+loss,'#ff9c6c');G.bAddMorale(t,-12,d.jp);[[t.col,t.row],...G.bHexNeighbors(t.col,t.row)].forEach(([c,r])=>{const o=G.bStackAt(c,r);if((!o||o.side!==s.side)&&G.bFlammable(c,r)>0&&(c===t.col&&r===t.row||Math.random()<.6))G.bIgnite(c,r);});}
    else if(k==='eight')foes(s,3).sort((a,b)=>b.count-a.count).slice(0,2).forEach(t=>{t.confusedUntil=B.round+1;t.hasMoved=t.hasActed=true;G.bAddFx(t.col,t.row,'混乱','#c9a4d8');});
    else if(k==='jintoku')mates(s).forEach(o=>{G.bAddMorale(o,15,d.jp);const h=Math.min(o.count0-o.count,Math.round(o.count0*.1));if(h>0){o.count+=h;G.bAddFx(o.col,o.row,'+'+h,'#a8e6a0');}else G.bAddFx(o.col,o.row,'士気+15','#e4c27b');});
    else if(k==='wall')mates(s,1).forEach(o=>{o.buffDef={mul:1.6,until:B.round+1};G.bAddFx(o.col,o.row,'鉄壁','#a9c8ea');});
    else if(k==='decree')mates(s).forEach(o=>{o.buffAtk={mul:1.3,until:B.round+1};G.bAddFx(o.col,o.row,'攻↑','#ffd27a');});
    if(B.sel===s)G.bSelect(null);G.bCleanup();G.bCheckEnd();G.bSyncHUD();return true;};
  // AI は満ちたらすぐ放つ。ただし味方を強める戦法は、敵が近づくまで待つ
  S.aiSkill=s=>{if(S.skillWhy(s))return false;const k=S.skillOf(s);if(!reach[k]&&!foes(s,3).length)return false;if(k==='jintoku'&&mates(s).every(o=>o.count>o.count0*.85&&o.morale>60))return false;return S.useSkill(s);};
  S.buffMark=s=>{const B=state.battle;if(s.buffDef&&s.buffDef.until>=B.round)return '鉄';if(s.buffAtk&&s.buffAtk.until>=B.round)return '覇';return '';};
  S.skillHtml=s=>{const B=state.battle,k=S.skillOf(s),d=SKILL[k],w=S.skillWhy(s),g=Math.floor(s.gauge||0),mine=s.side===B.playerSide,lv=s.gen?S.level(s.gen):0;
    return `<div class="sgSkill"><div>${lv?`位階 / LV <b>${lv}</b>　`:''}戦意 / SPIRIT <b>${g}</b><i class="sgBar"><i style="width:${g}%"></i></i></div>`+(s.gen?`<button type="button" class="sgSkillBtn${!w&&mine?' ready':''}" id="bSkillBtn"${w||!mine||B.phase!=='player'?' disabled':''} title="${G.escHtml(w||d.e)}"><b>${d.jp}</b><small>${d.en}</small></button><div class="sgNote">${d.d}</div>`:'')+`</div>`;};

  // ===== 陣形の帯 =====
  S.syncForm=()=>{const el=document.getElementById('bFormBar'),B=state.battle;if(!el)return;if(!B||B.over||!B.forms){el.classList.add('hidden');return;}
    const me=B.playerSide,foe=me==='atk'?'def':'atk',mf=S.formOf(me),ff=S.formOf(foe),v=S.beats(mf,ff)?'<b class="good">有利 ADVANTAGE</b>':S.beats(ff,mf)?'<b class="bad">不利 DISADVANTAGE</b>':'<b>互角 EVEN</b>';
    el.classList.remove('hidden');el.classList.toggle('locked',!!B.formLocked);
    el.innerHTML=`<div class="sgFormHead"><span>陣形 / FORMATION</span><span>我 <b>${FORMS[mf].jp}</b> 対 敵 <b>${FORMS[ff].jp}</b>　${v}</span></div>`+(B.formLocked?'':`<div class="sgForms">${Object.keys(FORMS).map(k=>`<button type="button" data-form="${k}" class="${k===mf?'on':''}${S.beats(k,ff)?' win':S.beats(ff,k)?' lose':''}" title="${FORMS[k].d} / ${FORMS[k].e}"><b>${FORMS[k].jp}</b><small>${FORMS[k].en}</small></button>`).join('')}</div><div class="sgNote">${FORMS[mf].d}。${FORMS[FORMS[mf].beats].jp}に強い。部隊を動かすと陣形が決まる</div>`);};

  // ===== 史実の決断 =====
  const cities=()=>G.myCities(),each=(k,n,cap=100)=>cities().forEach(c=>c[k]=clamp((c[k]||0)+n,0,cap)),gens=()=>cities().flatMap(c=>c.generals||[]);
  const loyal=n=>gens().forEach(id=>{const g=G.genOf(id);g.loyalty=clamp((g.loyalty||0)+n,0,100);});
  const border=()=>{const s=new Set();cities().forEach(c=>c.neighbors.forEach(n=>{const d=cityById[n];if(d&&d.owner!==state.faction)s.add(d);}));return [...s];};
  const strongest=()=>border().filter(d=>!G.isAllied(state.faction,d.owner)).sort((a,b)=>b.garrison-a.garrison)[0];
  const EVENTS=S.EVENTS={
    191:{movie:'hulao',lead:'虎牢関に諸侯の兵が集う。飛将・呂布の武名が天下に轟くなか、わが軍はどう動くか。',en:'The lords gather at Hulao Pass. How shall we act?',opts:[
      {jp:'義兵を募る',en:'Raise volunteers',eff:'全州の兵 +10（金120）',effEn:'+10 troops everywhere (120 gold)',gold:120,run:()=>each('garrison',10,150)},
      {jp:'武芸を磨かせる',en:'Train the officers',eff:'武将全員に経験 +3',effEn:'All officers gain 3 exp',run:()=>S.gainExp(gens(),3,state.faction)},
      {jp:'大義を掲げる',en:'Proclaim the cause',eff:'威信 +12',effEn:'Prestige +12',run:()=>S.addPrestige(state.faction,12)}]},
    198:{movie:'xiapi',lead:'下邳は水に沈み、呂布は捕らえられた。降る将を、どう遇するか。',en:'Lü Bu is taken at Xiapi. How shall we treat those who yield?',opts:[
      {jp:'降将を厚く遇する',en:'Honour those who yield',eff:'武将全員の忠誠 +10（金100）',effEn:'Loyalty +10 for all (100 gold)',gold:100,run:()=>loyal(10)},
      {jp:'軍紀を正す',en:'Tighten discipline',eff:'次の合戦の士気 +15',effEn:'Morale +15 in the next battle',run:()=>{state.mod.morale=15;}},
      {jp:'城の水堀を深くする',en:'Deepen the moats',eff:'全州の城壁 +8',effEn:'Walls +8 everywhere',run:()=>each('wall',8)}]},
    200:{movie:'wuchao',lead:'烏巣の兵糧が燃えた。大軍も、食がなければ崩れる。',en:'Wuchao burns. Even a great host cannot fight unfed.',opts:[
      {jp:'敵の兵糧を狙う',en:'Raid enemy stores',eff:'最も兵の多い隣の敵城の兵 -20%（金80）',effEn:'Strongest neighbour loses 20% (80 gold)',gold:80,ok:()=>!!strongest(),run:()=>{const d=strongest();d.garrison=Math.max(8,Math.round(d.garrison*.8));d.food=Math.round((d.food||0)*.5);return `${d.name}の兵糧が焼け、兵が散った。`;}},
      {jp:'兵站を固める',en:'Secure supply lines',eff:'兵糧 +320',effEn:'Food +320',run:()=>{state.food+=320;}},
      {jp:'奇策の才を求める',en:'Seek bold minds',eff:'威信 +12',effEn:'Prestige +12',run:()=>S.addPrestige(state.faction,12)}]},
    207:{movie:'visits',lead:'隆中の草廬に賢者あり。人を得ることは、城を得ることに勝る。',en:'A sage dwells at Longzhong. To win a man is worth more than a city.',opts:[
      {jp:'在野の賢者を訪ねる',en:'Visit a hidden sage',eff:'知力の最も高い在野の士が仕える（金150）',effEn:'The wisest free talent joins (150 gold)',gold:150,ok:()=>cities().some(c=>(c.wild||[]).length+(c.found||[]).length),run:()=>{let b=null;cities().forEach(c=>[...(c.wild||[]),...(c.found||[])].forEach(id=>{const v=G.statFor(id).chi;if(!b||v>b.v)b={v,id,c};}));b.c.wild=(b.c.wild||[]).filter(x=>x!==b.id);b.c.found=(b.c.found||[]).filter(x=>x!==b.id);b.c.generals.push(b.id);const g=G.genOf(b.id);g.loyalty=85;g.service=state.faction;g.at=b.c.id;return `${G.genName(b.id)}が${b.c.name}で仕官した。`;}},
      {jp:'国づくりに専念する',en:'Build the realm',eff:'全州の農業・商業 +6',effEn:'Farming and trade +6',run:()=>{each('agriculture',6);each('commerce',6);G.deriveProsperity();}}]},
    208:{movie:'redcliffs',lead:'東南の風が吹き、長江が炎に染まった。少数でも、時を得れば大軍を破れる。',en:'The southeast wind sets the Yangtze aflame.',opts:[
      {jp:'諸侯と手を結ぶ',en:'Seek allies',eff:'国境を接する勢力すべての好感 +18（金80）',effEn:'Friendship +18 with all neighbours (80 gold)',gold:80,ok:()=>border().length>0,run:()=>new Set(border().map(d=>d.owner)).forEach(f=>{const r=G.ensureRel(state.faction,f);r.friend=clamp((r.friend||0)+18,-100,100);})},
      {jp:'鋼を鍛える',en:'Forge better arms',eff:'国策「百錬の鋼」+1段（上限なら威信+16）',effEn:'Fine Steel +1',run:()=>{const n=S.tech(state.faction,'arms');if(n<MAX)setTech(state.faction,'arms',n+1);else S.addPrestige(state.faction,16);}},
      {jp:'勝鬨に続く',en:'Ride the momentum',eff:'次の合戦の士気 +20',effEn:'Morale +20 in the next battle',run:()=>{state.mod.morale=20;}}]},
    214:{movie:'yizhou',lead:'劉備は蜀の民に迎えられた。民の心を得た者が、その地を長く治める。',en:'The people of Shu welcome Liu Bei.',opts:[
      {jp:'民の声を聴く',en:'Listen to the people',eff:'全州の民忠 +12',effEn:'Public loyalty +12',run:()=>each('loyalty',12)},
      {jp:'蔵を開かせる',en:'Open the vaults',eff:'金 +350、民忠 -6',effEn:'Gold +350, loyalty -6',run:()=>{state.gold+=350;each('loyalty',-6);}},
      {jp:'蜀錦の商いを広げる',en:'Trade in brocade',eff:'国策「均輸平準」+1段（上限なら威信+16）',effEn:'State Trade +1',run:()=>{const n=S.tech(state.faction,'trade');if(n<MAX)setTech(state.faction,'trade',n+1);else S.addPrestige(state.faction,16);}}]},
    219:{movie:'fancheng',lead:'秋の長雨、漢水あふれ、樊城は水の底に沈む。天の時をどう使うか。',en:'The Han floods and Fancheng drowns.',opts:[
      {jp:'水計を仕掛ける',en:'Loose the waters',eff:'最も兵の多い隣の敵城の兵 -25%・城壁 -15（金150）',effEn:'Strongest neighbour: troops -25%, walls -15 (150 gold)',gold:150,ok:()=>!!strongest(),run:()=>{const d=strongest();d.garrison=Math.max(8,Math.round(d.garrison*.75));d.wall=Math.max(0,(d.wall||0)-15);return `${d.name}に濁流が押し寄せた。`;}},
      {jp:'堤を築く',en:'Build the dykes',eff:'全州の城壁 +10・農業 +4',effEn:'Walls +10, farming +4',run:()=>{each('wall',10);each('agriculture',4);G.deriveProsperity();}}]},
    222:{movie:'baidi',lead:'白帝城に病む劉備は、すべてを諸葛亮に託した。志は、人から人へ受け継がれる。',en:'At Baidicheng, Liu Bei entrusts all to Zhuge Liang.',opts:[
      {jp:'遺志を継ぐ',en:'Carry on the will',eff:'武将全員の忠誠 +12・経験 +2',effEn:'Loyalty +12 and 2 exp for all',run:()=>{loyal(12);S.gainExp(gens(),2,state.faction);}},
      {jp:'喪に服し国力を養う',en:'Mourn and rebuild',eff:'金 +180・兵糧 +260',effEn:'Gold +180, food +260',run:()=>{state.gold+=180;state.food+=260;}}]},
    234:{movie:'wuzhang',lead:'五丈原に秋風が立ち、巨星が落ちた。英雄たちの時代は、終わりへ向かう。',en:'Autumn wind on Wuzhang Plains; a great star falls.',opts:[
      {jp:'北伐の志を掲げる',en:'March for the dream',eff:'威信 +20・次の合戦の士気 +15',effEn:'Prestige +20, morale +15 next battle',run:()=>{S.addPrestige(state.faction,20);state.mod.morale=15;}},
      {jp:'兵を休める',en:'Rest the troops',eff:'最も強い隣国と4巡の停戦',effEn:'Four-turn truce with the strongest neighbour',ok:()=>!!strongest(),run:()=>{const f=strongest().owner,r=G.ensureRel(state.faction,f);r.truceUntil=Math.max(r.truceUntil||0,state.turn+4);return `${factionById[f].name}と停戦した。`;}}]}
  };
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
  let box=null;
  function modal(){if(!box){box=el('div','scenarioModal hidden');box.id='sgModal';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');document.body.appendChild(box);box.addEventListener('keydown',e=>{if(e.key==='Escape'&&box.dataset.close==='1'){e.stopPropagation();S.closeModal();}});}box.replaceChildren();box.classList.remove('hidden');box.dataset.close='';return box;}
  S.closeModal=()=>{if(box)box.classList.add('hidden');};
  S.modalOpen=()=>!!(box&&!box.classList.contains('hidden'));
  S.optWhy=o=>o.gold&&state.gold<o.gold?`金が足りない（${o.gold}金） / Not enough gold`:o.ok&&!o.ok()?'いまは選べない / Not available':'';
  S.choose=(y,i)=>{const ev=EVENTS[y],o=ev&&ev.opts[i];if(!o||S.optWhy(o)||state.pending!==y)return false;if(o.gold)state.gold-=o.gold;if(!state.mod||typeof state.mod!=='object')state.mod={};const m=o.run();state.pending=0;
    G.addLog(`【${y}年】${o.jp}：${m||o.eff} / ${o.en}`);G.sfx('ok');S.closeModal();G.updateUI();G.draw();G.saveGame();return true;};
  S.openEvent=y=>{const ev=EVENTS[y];if(!ev)return false;state.pending=y;const m=window.SanguoMovies&&SanguoMovies.byId[ev.movie],b=modal(),x=el('div','scenarioBox sgEvent'),im=el('img','storyArt');
    im.src=SanguoMovies.DIR+ev.movie+'.webp'+SanguoMovies.V;im.alt=m.jp;x.append(im,el('div','eyebrow',`HISTORICAL EVENT / 歴史の一幕　${y}年`),el('h2','storyTitle',m.jp),el('p','storyCopy',ev.lead),el('p','subtle',ev.en));
    const g=el('div','sgOpts');ev.opts.forEach((o,i)=>{const w=S.optWhy(o),q=el('button','sgOpt');q.disabled=!!w;q.dataset.opt=i;q.append(el('b','',o.jp),el('small','',o.en),el('span','',w||o.eff),el('small','',w?'':o.effEn));q.onclick=()=>S.choose(y,i);g.appendChild(q);});x.appendChild(g);
    const r=el('button','','▶ 絵巻をもう一度 / REPLAY');r.style.marginTop='12px';r.onclick=()=>SanguoMovies.play(ev.movie);x.appendChild(r);b.appendChild(x);const f=g.querySelector('button:not(:disabled)');if(f)f.focus({preventScroll:true});return true;};
  // 年が替わったときに1度だけ。絵巻を流してから決断へ
  S.fireEvent=y=>{if(!Object.prototype.hasOwnProperty.call(EVENTS,y))return false;if(!Array.isArray(state.seen))state.seen=[];if(state.seen.indexOf(y)>=0)return false;state.seen.push(y);state.pending=y;
    if(state.over)return false;if(!window.SanguoMovies){state.pending=0;return false;}SanguoMovies.play(EVENTS[y].movie,()=>{if(state.screen==='game'&&!state.over&&state.pending===y)S.openEvent(y);});return true;};
  // 決断の途中で閉じたセーブは、開いたときに続きを出す
  S.resume=()=>{if(state.pending&&EVENTS[state.pending]&&!state.over)S.openEvent(state.pending);};

  // ===== 国策の頁・絵巻の頁 =====
  function page(title,sub){const b=modal();b.dataset.close='1';const x=el('div','scenarioBox'),h=el('div','rosterHeader'),t=el('div'),c=el('button','','閉じる / CLOSE');t.append(el('h2','',title),el('div','subtle',sub));c.onclick=S.closeModal;h.append(t,c);x.appendChild(h);b.appendChild(x);c.focus({preventScroll:true});return x;}
  S.openTech=()=>{const f=state.faction,x=page('国策','STATE POLICIES ／ 威信を投じて国の力を伸ばす'),r=RANKS[S.rankOf(f)],nx=RANKS[S.rankOf(f)+1];
    const p=el('p','sgPrestige');p.innerHTML=`威信 / PRESTIGE <b>${S.prestige(f)}</b>　位 / RANK <b>${r[1]}</b> <small>${r[2]}</small>${nx?`　<span class="subtle">次は「${nx[1]}」：${nx[0]}都市</span>`:''}`;x.appendChild(p);
    const g=el('div','sgTechs');Object.keys(TECH).forEach(k=>{const T=TECH[k],n=S.tech(f,k),w=S.techWhy(k),b=el('button','sgTech');b.disabled=!!w;b.dataset.tech=k;
      const pip=Array.from({length:MAX},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('');b.innerHTML=`<span class="sgIc">${T.ic}</span><span><b>${T.jp}</b><small>${T.en}</small><span class="sgPips">${pip}</span><span class="sgNow">${n?T.d(n):'未着手 / Not started'}</span><span class="sgNext">${n>=MAX?'極めた / Mastered':`次：${T.d(n+1)}　<b>威信 ${COST[n]}</b>`}</span></span>`;b.title=w||T.e(n+1);b.onclick=()=>{if(S.learn(k))S.openTech();};g.appendChild(b);});x.appendChild(g);
    x.appendChild(el('p','subtle','威信は、毎巡・合戦の勝利・城の攻略・位の昇進・歴史の決断で得られます。 / Earn prestige each turn, by victories, conquests, promotions and decisions.'));};
  S.openGallery=()=>{const x=page('歴史絵巻','HISTORY SCROLLS ／ 十の名場面を15秒の動画で'),g=el('div');SanguoMovies.gallery(g);x.appendChild(g);};
  S.openSound=()=>{const x=page('音の設定','SOUND ／ 曲と効果音の大きさ'),A=window.SanguoAudio;[['bgm','音楽 / MUSIC'],['sfx','効果音 / EFFECTS']].forEach(([k,n])=>{const l=el('label','sgVol'),i=el('input'),o=el('output','',Math.round(A.get(k)*100));i.type='range';i.min=0;i.max=100;i.value=Math.round(A.get(k)*100);i.setAttribute('aria-label',n);i.oninput=()=>{A.set(k,i.value/100);o.textContent=i.value;SanguoMovies.setVolume();};if(k==='sfx')i.onchange=()=>G.sfx('hit');l.append(el('span','',n),i,o);x.appendChild(l);});
    const d=A.debug(),t=d.want&&A.TITLE[d.want];x.appendChild(el('p','subtle',t?`♪ いまの曲：${t[0]} / ${t[1]}`:'♪ —'));};
  S.toast=(a,b,c)=>{const d=el('div','sgToast');d.setAttribute('role','status');d.append(el('small','',b),el('b','',a),el('span','',c||''));document.body.appendChild(d);setTimeout(()=>d.classList.add('out'),2600);setTimeout(()=>d.remove(),3300);};

  // ===== 毎巡・保存 =====
  S.turn=()=>{const n=G.factionCounts();Object.keys(n).forEach(f=>{S.addPrestige(f,1+Math.floor(n[f]/7));if(f!==state.faction&&f!=='han')aiTech(f);});S.checkRank();};
  S.reset=()=>{state.pending=0;S.closeModal();if(window.SanguoMovies)SanguoMovies.skip();   // 前の盤面の決断を持ち越さない（残すと巡が進まなくなる）
    state.tech={};state.prestige={};state.seen=[];state.pending=0;state.mod={};state.rank=null;state.prestige[state.faction]=10;
    state.seen=Object.keys(EVENTS).map(Number).filter(y=>y<=state.year);state.rank=S.rankOf(state.faction);};
  S.pack=()=>({tech:state.tech,prestige:state.prestige,seen:state.seen,pending:state.pending,mod:state.mod,rank:state.rank});
  // 保存データは壊れていることがある。形を確かめ、知らない鍵は捨てる
  S.unpack=d=>{const o=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},x=o(d);state.tech={};state.prestige={};
    FACTIONS.forEach(f=>{const t=o(o(x.tech)[f.id]);Object.keys(TECH).forEach(k=>{if(Number.isFinite(t[k])&&t[k]>0)setTech(f.id,k,clamp(t[k]|0,0,MAX));});const p=o(x.prestige)[f.id];if(Number.isFinite(p))state.prestige[f.id]=clamp(p,0,999);});
    state.seen=Array.isArray(x.seen)?x.seen.filter(y=>Number.isInteger(y)):Object.keys(EVENTS).map(Number).filter(y=>y<=state.year);
    state.pending=EVENTS[x.pending]&&Number.isInteger(x.pending)?x.pending:0;const m=o(x.mod).morale;state.mod=Number.isFinite(m)?{morale:clamp(m,0,30)}:{};state.rank=Number.isInteger(x.rank)?clamp(x.rank,0,RANKS.length-1):S.rankOf(state.faction);};
  return S;
};
