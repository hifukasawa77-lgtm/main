/* 太平風雲記 — ゲームのルール（画面を持たない純粋なロジック）
 * 状態 state を受け取って書き換えるだけで、DOM・Canvas・時計・Math.random には触らない。
 * 乱数は srand(state) だけを使う（同じセーブからは同じ結果になる）。 */
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const SAVE_VERSION = 2;

/* ---- 乱数・参照 ---- */
function srand(state) {
  state.rngSeq = (state.rngSeq + 0x6D2B79F5) >>> 0;
  let t = state.rngSeq;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pick(state, list) { return list.length ? list[Math.floor(srand(state) * list.length)] : null; }
function neighborsOf(pid) { const p = DATA.provById[pid]; return (p && p.adjacency) || []; }
function provJp(pid) { return DATA.provById[pid] ? DATA.provById[pid].jp : pid; }
function provEn(pid) { return DATA.provById[pid] ? DATA.provById[pid].en : pid; }
function campJp(state, id) { return id ? (state.camps[id] ? state.camps[id].jp : id) : '在地勢力'; }
function campEn(state, id) { return id ? (state.camps[id] ? state.camps[id].en : id) : 'Local clans'; }
function pushLog(state, entry) {
  state.log.push(Object.assign({ turn: state.turn, year: state.year, month: state.month || 1 }, entry));
  if (state.log.length > 300) state.log.shift();
}
function campGenerals(state, campId) {
  const out = [];
  for (const g of Object.values(state.generals)) if (g.camp === campId && !g.dead && !g.unborn) out.push(g);
  return out;
}
function campProvinces(state, campId) { return Object.values(state.provinces).filter((p) => p.owner === campId); }
function campAlive(state, campId) {
  const camp = state.camps[campId];
  if (!camp || camp.eliminated) return false;
  for (const p of Object.values(state.provinces)) if (p.owner === campId) return true;
  return campId === 'nancho' && !!state.flags.nanchoExile;
}
function generalAlive(state, id) { const g = state.generals[id]; return !!g && !g.dead && !g.unborn; }
function generalLoyalty(state, id) { const g = state.generals[id]; return g ? g.loyalty : 0; }
function kokuOf(pid) { return DATA.provById[pid] ? DATA.provById[pid].koku : 0; }
function campTotalKoku(state, campId) { let s = 0; for (const p of Object.values(state.provinces)) if (p.owner === campId) s += kokuOf(p.id); return s; }
function campTroops(state, campId) { let s = 0; for (const p of Object.values(state.provinces)) if (p.owner === campId) s += p.garrison; return s; }
function otherCamps(state, excludeId) { return Object.keys(state.camps).filter((id) => id !== excludeId && campAlive(state, id)); }
function campGold(state, campId) { const c = state.camps[campId]; return c ? (c.gold || 0) : 0; }
function spendGold(state, campId, amount) { const c = state.camps[campId]; if (c) c.gold = Math.max(0, (c.gold || 0) - amount); }
function addGold(state, campId, amount) { const c = state.camps[campId]; if (c) c.gold = (c.gold || 0) + amount; }
function addPrestige(state, campId, amount) { const c = state.camps[campId]; if (c) c.prestige = clamp((c.prestige || 0) + amount, 0, 999); }
function scenarioOf(state) { return SCENARIOS.find((s) => s.id === state.scenarioId) || SCENARIOS[0]; }

/* ---- 当主 ---- */
function leaderOf(state, campId) {
  for (const id of LEADER_LINE[campId] || []) if (generalAlive(state, id) && state.generals[id].camp === campId) return state.generals[id];
  let best = null;
  for (const g of campGenerals(state, campId)) if (!best || g.stats.tosotsu > best.stats.tosotsu) best = g;
  return best;
}
function isLeader(state, gen) { const l = leaderOf(state, gen.camp); return !!l && l.id === gen.id; }

/* ---- 行動力（采配）---- */
function apMax(state, campId) { return Math.min(RULE.ap.max, RULE.ap.base + Math.floor(campProvinces(state, campId).length / RULE.ap.perProvinces)); }
function useAp(state, campId) {
  if (campId !== state.playerCamp) return true; // AI は aiTurn の中で数える
  if ((state.ap || 0) <= 0) return false;
  state.ap -= 1; return true;
}
function hasAp(state, campId) { return campId !== state.playerCamp || (state.ap || 0) > 0; }

/* ---- 生き死にと皇位 ---- */
function killGeneral(state, id) {
  const g = state.generals[id];
  if (!g || g.dead) return;
  g.dead = true;
  pushLog(state, { kind: 'life', jp: `${g.jp}が没した`, en: `${g.en} has died.` });
  if (g.isEmperor) {
    const court = state.courts[g.isEmperor];
    if (court && court.emperor.generalId === id) { court.emperor.alive = false; updateSuccession(state, g.isEmperor, true); }
  }
}
function updateSuccession(state, courtId, vacant) {
  const court = state.courts[courtId], line = SUCCESSION[courtId];
  if (!court || !line || !court.active) return;
  const at = line.findIndex((e) => e.jp === court.emperor.jp);
  let next = -1;
  for (let i = 0; i < line.length; i++) if (line[i].from <= state.year) next = i;
  if (vacant && next <= at) next = Math.min(at + 1, line.length - 1);
  if (next <= at) return;
  const e = line[next];
  court.emperor = { jp: e.jp, en: e.en, generalId: e.generalId || null, alive: true };
  if (e.generalId && state.generals[e.generalId]) state.generals[e.generalId].isEmperor = courtId;
  court.legitimacy = Math.round(court.legitimacy * RULE.court.emperorDeathLegitimacyMul);
  pushLog(state, { kind: 'court', jp: `${court.jp}で${e.jp}が践祚した`, en: `${e.en} accedes in the ${court.en}.` });
}
function comesOfAge(g) { return g.born != null ? g.born + RULE.life.genpuku : (g.era ? g.era[0] : null); }
function leavesAt(g) { return g.died != null ? g.died : (g.era ? g.era[1] : null); }
function updateGeneralLifeCycle(state) {
  for (const g of Object.values(state.generals)) {
    if (g.dead) continue;
    const from = comesOfAge(g), to = leavesAt(g);
    if (g.unborn && (from == null || state.year >= from)) {
      g.unborn = false;
      if (!campAlive(state, g.camp)) { const home = state.provinces[g.province]; if (home && home.owner) g.camp = home.owner; }
      if (g.camp === state.playerCamp) pushLog(state, { kind: 'life', jp: `${g.jp}が元服し、家中に加わった`, en: `${g.en} has come of age.` });
    }
    if (!g.unborn && to != null && state.year > to) {
      if (g.died != null) killGeneral(state, g.id);
      else { g.dead = true; if (g.camp === state.playerCamp) pushLog(state, { kind: 'life', jp: `${g.jp}は老いて表舞台を退いた`, en: `${g.en} withdraws from public life.` }); }
    }
  }
}

/* ---- 朝廷との関係 ---- */
function courtRelKey(campId, courtId) { return campId + '|' + courtId; }
function getCourtRelRec(state, campId, courtId) {
  const key = courtRelKey(campId, courtId);
  if (!state.courtRel[key]) state.courtRel[key] = { campId, courtId, courtRel: 0, kaniRank: -1, actedTurn: -1 };
  return state.courtRel[key];
}
function courtRelValue(state, campId, courtId) { return getCourtRelRec(state, campId, courtId).courtRel; }
function setCourtRel(state, campId, courtId, value) { getCourtRelRec(state, campId, courtId).courtRel = clamp(value, 0, 100); }
function adjustCourtRelPair(state, campId, courtId, delta) { const rec = getCourtRelRec(state, campId, courtId); rec.courtRel = clamp(rec.courtRel + delta, 0, 100); return rec.courtRel; }
function adjustCourtRel(state, campId, delta) {
  const camp = state.camps[campId];
  return camp && camp.court ? adjustCourtRelPair(state, campId, camp.court, delta) : null;
}
function adjustLegitimacy(state, courtId, delta) { const c = state.courts[courtId]; if (c) c.legitimacy = clamp(c.legitimacy + delta, 0, 100); }
function effectiveLegitimacy(state, courtId) {
  const c = state.courts[courtId];
  return c ? clamp(c.legitimacy + (c.heldBy ? RULE.court.keepHolderLegitimacyBonus : 0), 0, 100) : 0;
}

/* ---- 勢力どうしの関係（-100〜100）・盟約・停戦 ---- */
function relKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
function pact(state, a, b) {
  const k = relKey(a, b);
  if (!state.relations[k]) state.relations[k] = { v: 0, truceUntil: -1, ally: false };
  return state.relations[k];
}
function sameCourt(state, a, b) { const x = state.camps[a], y = state.camps[b]; return !!(x && y && x.court && x.court === y.court); }
function rivalCourts(state, a, b) { const x = state.camps[a], y = state.camps[b]; return !!(x && y && x.court && y.court && x.court !== y.court); }
function relationValue(state, a, b) {
  if (!a || !b) return -20;
  if (a === b) return 100;
  const p = pact(state, a, b);
  return Math.round(clamp(p.v + (sameCourt(state, a, b) ? 25 : 0) - (rivalCourts(state, a, b) ? 30 : 0) + (p.ally ? 25 : 0), -100, 100));
}
function adjustRelation(state, a, b, d) { if (a && b && a !== b) { const p = pact(state, a, b); p.v = clamp(p.v + d, -100, 100); } }
/* 盟約・停戦中は攻められない。同じ朝廷に仕える家は攻められるが、代償がある（courtBetrayal*） */
function underPact(state, a, b) { if (!a || !b) return false; const p = pact(state, a, b); return p.ally || p.truceUntil >= state.turn; }
function friendly(state, a, b) { return a === b || (!!a && !!b && (underPact(state, a, b) || sameCourt(state, a, b))); }

function chooseCourtsForHouses(state) {
  // 二つの朝廷が並び立ったとき、地方の家はそれぞれの思惑で仕える先を選ぶ
  const south = new Set(['date']);
  for (const id of Object.keys(state.camps)) {
    const c = state.camps[id];
    if (id === state.playerCamp || c.court || id === 'hojo' || !campAlive(state, id)) continue;
    c.court = south.has(id) ? 'nancho' : 'hokucho';
    setCourtRel(state, id, c.court, 30);
  }
  pushLog(state, { kind: 'court', jp: '諸国の武家は、北朝と南朝のいずれかに旗色を定めた', en: 'The great houses declare for one court or the other.' });
}
function diplomacy(state, campId, targetId, action, opts) {
  opts = opts || {};
  const camp = state.camps[campId];
  if (action === 'pledge') {
    const court = state.courts[opts.courtId];
    if (!court || !court.active) return { ok: false, reason: 'court_inactive' };
    if (campId === 'nancho' || campId === 'hojo' || (campId === 'ashikaga' && !state.flags.ashikagaBreak)) return { ok: false, reason: 'cannot' };
    if (camp.court === opts.courtId) return { ok: false, reason: 'same_court' };
    if (camp.pledgeTurn != null && state.turn - camp.pledgeTurn < 36) return { ok: false, reason: 'cooldown' };
    if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
    const old = camp.court;
    camp.court = opts.courtId; camp.pledgeTurn = state.turn;
    if (old) { setCourtRel(state, campId, old, 0); addPrestige(state, campId, -12); for (const o of courtCampsAlive(state, old)) adjustRelation(state, campId, o, -30); }
    setCourtRel(state, campId, opts.courtId, Math.max(20, courtRelValue(state, campId, opts.courtId)));
    adjustLegitimacy(state, opts.courtId, 4);
    pushLog(state, { kind: 'court', jp: `${camp.jp}が${court.jp}に帰順した`, en: `${camp.en} pledges to the ${court.en}.` });
    return { ok: true, success: true };
  }
  if (!state.camps[targetId] || targetId === campId || !campAlive(state, targetId)) return { ok: false, reason: 'invalid_target' };
  const p = pact(state, campId, targetId), rel = relationValue(state, campId, targetId);
  if (action === 'gift') {
    const gold = opts.gold || 100;
    if (campGold(state, campId) < gold) return { ok: false, reason: 'insufficient_gold' };
    if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
    spendGold(state, campId, gold); addGold(state, targetId, gold);
    const up = Math.round(gold * 0.13); adjustRelation(state, campId, targetId, up);
    return { ok: true, success: true, up };
  }
  if (action === 'break') {
    if (!p.ally && p.truceUntil < state.turn) return { ok: false, reason: 'cannot' };
    if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
    p.ally = false; p.truceUntil = -1; adjustRelation(state, campId, targetId, -45); addPrestige(state, campId, -15);
    pushLog(state, { kind: 'diplo', jp: `${camp.jp}が${campJp(state, targetId)}との約定を破棄した`, en: `${camp.en} breaks its pact with ${campEn(state, targetId)}.` });
    return { ok: true, success: true };
  }
  if (underPact(state, campId, targetId) && !(action === 'alliance' && !p.ally)) return { ok: false, reason: 'cannot' };
  const chance = diplomacyChance(state, campId, targetId, action);
  if (action === 'alliance') {
    if (rivalCourts(state, campId, targetId)) return { ok: false, reason: 'hostile_courts' };
    if (rel < 40) return { ok: false, reason: 'relation_low' };
  }
  const cost = action === 'alliance' ? 150 : 80;
  if (campGold(state, campId) < cost) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  spendGold(state, campId, cost);
  if (srand(state) >= chance) { adjustRelation(state, campId, targetId, -3); return { ok: true, success: false, reason: 'refused' }; }
  if (action === 'alliance') p.ally = true; else p.truceUntil = state.turn + 24;
  adjustRelation(state, campId, targetId, 10);
  pushLog(state, { kind: 'diplo', jp: `${camp.jp}と${campJp(state, targetId)}が${action === 'alliance' ? '盟約を結んだ' : '二年の停戦に合意した'}`, en: `${camp.en} and ${campEn(state, targetId)} agree to ${action === 'alliance' ? 'an alliance' : 'a two-year truce'}.` });
  return { ok: true, success: true };
}
function diplomacyChance(state, campId, targetId, action) {
  const rel = relationValue(state, campId, targetId);
  const mine = campTroops(state, campId) + 1, theirs = campTroops(state, targetId) + 1;
  const base = action === 'alliance' ? (rel - 15) / 85 : 0.42 + rel / 130 + clamp((mine / theirs - 1) * 0.15, -0.15, 0.3);
  return clamp(base, 0.03, 0.95);
}

/* ---- 恩賞と忠義 ---- */
function accrueLandDesire(gen, v) { gen.landDesire = clamp(gen.landDesire + v * 0.8, 0, 100); }
function contribution(r) { return r.won ? (10 + (r.provincesCaptured || 0) * 25) : 2; }
function recordContribution(state, generalId, battleResult) {
  const gen = state.generals[generalId];
  if (!gen) return { ok: false, reason: 'invalid_general' };
  const c = contribution(battleResult);
  if (!gen.pendingContribution) gen.contribTurn = state.turn;
  gen.pendingContribution = (gen.pendingContribution || 0) + c;
  gen.merit = (gen.merit || 0) + c;
  accrueLandDesire(gen, c * 0.5);
  return { ok: true, contribution: c, landDesire: gen.landDesire };
}
function expectedReward(state, gen) {
  if (!gen.pendingContribution) return 0;
  const grace = state.flags.jitoGraceUntil && state.turn <= state.flags.jitoGraceUntil;
  return gen.pendingContribution * (1 + gen.landDesire / 100) * RULE.reward.minFulfillRatio * (grace ? RULE.reward.graceRelaxMul : 1);
}
function grantDirectReward(state, gen, value) {
  if (state.stats) state.stats.rewards += 1;
  if (!gen) return { ok: false, reason: 'invalid_general' };
  const need = expectedReward(state, gen);
  gen.recentRewardValue = (gen.recentRewardValue || 0) + value;
  gen.landDesire = clamp(gen.landDesire - value * 0.5, 0, 100);
  gen.loyalty = clamp(gen.loyalty + Math.min(18, value * 0.22), 0, 100);
  if (need && gen.recentRewardValue >= need) { gen.pendingContribution = 0; gen.recentRewardValue = 0; }
  const camp = state.camps[gen.camp];
  if (camp) camp.lastRewardOffer = { turn: state.turn, value };
  return { ok: true, value };
}
function rewardGold(state, campId, generalId, gold) {
  const gen = state.generals[generalId];
  if (!gen || gen.camp !== campId || gen.dead || gen.unborn) return { ok: false, reason: 'invalid_general' };
  if (!(gold > 0) || campGold(state, campId) < gold) return { ok: false, reason: 'insufficient_gold' };
  spendGold(state, campId, gold);
  return grantDirectReward(state, gen, gold / RULE.reward.goldPerValue);
}
function grantFief(state, campId, generalId, provinceId) {
  const gen = state.generals[generalId], prov = state.provinces[provinceId];
  if (!gen || gen.camp !== campId || gen.dead || gen.unborn) return { ok: false, reason: 'invalid_general' };
  if (!prov || prov.owner !== campId) return { ok: false, reason: 'not_owner' };
  if (prov.fiefs.length >= RULE.reward.fiefPerProvince) return { ok: false, reason: 'fief_full' };
  prov.fiefs.push(generalId);
  gen.base = clamp(gen.base + 8, 0, 95);
  const r = grantDirectReward(state, gen, RULE.reward.fiefValue);
  gen.loyalty = clamp(gen.loyalty + 10, 0, 100);
  pushLog(state, { kind: 'reward', jp: `${gen.jp}に${provJp(provinceId)}の地頭職が与えられた`, en: `${gen.en} receives a fief in ${provEn(provinceId)}.` });
  return r;
}
function evaluateReward(state, campId) {
  for (const gen of campGenerals(state, campId)) {
    if (!gen.pendingContribution) { gen.recentRewardValue = 0; continue; }
    if ((gen.recentRewardValue || 0) >= expectedReward(state, gen)) { gen.pendingContribution = 0; gen.recentRewardValue = 0; continue; }
    if (state.turn - (gen.contribTurn != null ? gen.contribTurn : state.turn) < RULE.reward.patienceTurns) continue;
    gen.pendingContribution = 0; gen.recentRewardValue = 0;
    if (gen.camp === state.playerCamp) pushLog(state, { kind: 'warn', jp: `${gen.jp}は恩賞が無いことに不満を募らせている`, en: `${gen.en} resents going unrewarded.` });
    adjustLoyalty(state, gen, -RULE.reward.unrewardedPenalty, 'unrewarded');
  }
}
function adjustLoyalty(state, gen, delta, reason) {
  const table = IDEOLOGY_MUL[gen.ideology];
  gen.loyalty = clamp(gen.loyalty + delta * ((table && table[reason] != null) ? table[reason] : 1), 0, 100);
  checkDefection(state, gen);
}
function checkDefection(state, gen) {
  if (gen.dead || gen.unborn || gen.loyalty >= RULE.loyalty.defectBelow || gen.isEmperor || isLeader(state, gen)) return;
  const dest = pickDefectionTarget(state, gen);
  if (dest) defect(state, gen, dest);
}
function pickDefectionTarget(state, gen) {
  const myCourt = state.camps[gen.camp] ? state.camps[gen.camp].court : null;
  const candidates = otherCamps(state, gen.camp).filter((id) => id !== 'nancho' || gen.ideology !== 'bakufu');
  if (!candidates.length) return null;
  const best = (pool, score) => pool.length ? pool.reduce((b, id) => (score(id) > score(b) ? id : b), pool[0]) : null;
  const koku = (id) => campTotalKoku(state, id);
  switch (gen.ideology) {
    case 'sonno': {
      const opp = myCourt === 'nancho' ? 'hokucho' : (myCourt === 'hokucho' ? 'nancho' : null);
      return best(candidates.filter((id) => (opp ? state.camps[id].court === opp : state.camps[id].court)), koku);
    }
    case 'bakufu': return best(candidates, (id) => (state.camps[id].battleWins || 0) - (state.camps[id].battleLosses || 0));
    case 'yashin': {
      const offer = (id) => { const o = state.camps[id].lastRewardOffer; return o && state.turn - o.turn <= 5 ? o.value : 0; };
      return best(candidates, (id) => offer(id) * 1000 + koku(id) / 100);
    }
    default: return best(candidates, koku);
  }
}
function defect(state, gen, dest) {
  if (state.stats) state.stats.defections += 1;
  const from = gen.camp;
  // 野心家が、行き先と隣り合う国に一人で在国しているときは、国ごと寝返る
  const prov = state.provinces[gen.province];
  const turnsProvince = prov && prov.owner === from && gen.ideology === 'yashin' && campProvinces(state, from).length > 1
    && neighborsOf(prov.id).some((n) => state.provinces[n].owner === dest) && !campGenerals(state, from).some((g) => g.id !== gen.id && g.province === prov.id) && srand(state) < 0.35;
  state.flags.defections = (state.flags.defections || 0) + 1;
  gen.camp = dest; gen.loyalty = 48; gen.base = clamp(gen.base, 40, 70); gen.landDesire = Math.round(gen.landDesire * 0.5);
  gen.pendingContribution = 0; gen.recentRewardValue = 0;
  for (const p of Object.values(state.provinces)) p.fiefs = p.fiefs.filter((id) => id !== gen.id);
  pushLog(state, { kind: 'defect', camps: [from, dest], jp: `${gen.jp}が${campJp(state, from)}から離反し、${campJp(state, dest)}へ奔った`, en: `${gen.en} defected from ${campEn(state, from)} to ${campEn(state, dest)}.` });
  if (turnsProvince) { transferProvinceOwner(state, prov.id, dest, prov.garrison * 0.7); } else placeGeneral(state, gen);
}
/* 忠義は、その武将の気質（base）・所領への不満・家の威信・寺社で決まる落ち着き先へ少しずつ寄る。
 * 旧版は毎月0.3ずつ下がるだけで、放っておくと全員が必ず離反した */
function loyaltyTarget(state, gen) {
  const camp = state.camps[gen.camp], prov = state.provinces[gen.province];
  return clamp(gen.base - gen.landDesire * 0.28 + Math.min(12, (camp.prestige || 0) / 12) + (prov && prov.owner === gen.camp && facEffect(prov, 'loyaltyRegen') ? 6 : 0), 5, 98);
}
function decayLoyalty(state, campId) {
  for (const gen of campGenerals(state, campId)) {
    if (gen.ideology === 'yashin') gen.landDesire = clamp(gen.landDesire + 0.25, 0, 100);
    const d = loyaltyTarget(state, gen) - gen.loyalty;
    gen.loyalty = clamp(gen.loyalty + clamp(d, -RULE.loyalty.driftPerTurn, RULE.loyalty.driftPerTurn), 0, 100);
    checkDefection(state, gen);
  }
}
/* 客将: 名将録に載った武将を、始めるときに自分の家へ招く。当主・帝・この時代にいない者は招けない */
function canInvite(state, campId, id) { const g = state.generals[id]; return !!g && generalAlive(state, id) && !g.isEmperor && g.camp !== campId && !isLeader(state, g); }
function inviteGuest(state, id) {
  const me = state.playerCamp; if (!canInvite(state, me, id)) return false; const g = state.generals[id], l = leaderOf(state, me);
  g.camp = me; if (l) g.province = l.province; placeGeneral(state, g); g.base = Math.max(g.base, 70); g.loyalty = 80; return true;
}
/* 調略: 他家の武将を引き抜く */
function persuadeChance(state, campId, gen) {
  const agent = bestGeneral(state, campId, 'chiryaku');
  return clamp((62 - gen.loyalty) / 90 + ((agent ? agent.stats.chiryaku : 40) - 55) / 220 + gen.landDesire / 320, 0.03, 0.75);
}
function persuade(state, campId, generalId) {
  const gen = state.generals[generalId], cost = 90;
  if (!gen || gen.dead || gen.unborn || gen.camp === campId) return { ok: false, reason: 'invalid_general' };
  if (gen.isEmperor || isLeader(state, gen)) return { ok: false, reason: 'leader' };
  if (campGold(state, campId) < cost) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  const from = gen.camp, chance = persuadeChance(state, campId, gen);
  spendGold(state, campId, cost);
  if (srand(state) < chance) { defect(state, gen, campId); adjustRelation(state, campId, from, -12); return { ok: true, success: true }; }
  adjustRelation(state, campId, from, -6); gen.loyalty = clamp(gen.loyalty - 4, 0, 100);
  return { ok: true, success: false };
}

/* ---- 朝廷への働きかけ ---- */
function courtPropose(state, campId, courtId, action, opts) {
  opts = opts || {};
  const camp = state.camps[campId], court = state.courts[courtId];
  if (!camp || !court) return { ok: false, reason: 'invalid_camp_or_court' };
  if (!court.active) return { ok: false, reason: 'court_inactive' };
  const rec = getCourtRelRec(state, campId, courtId);
  if (rec.actedTurn === state.turn) return { ok: false, reason: 'already_acted_this_turn' };
  if (!hasAp(state, campId)) return { ok: false, reason: 'no_ap' };
  if (action === 'kani') return proposeKani(state, camp, court, rec);
  if (action === 'donate') return proposeDonate(state, camp, court, rec);
  if (action === 'onsho') return proposeOnsho(state, camp, court, rec, opts);
  if (action === 'tobatsurei') return issueTobatsurei(state, courtId, campId, opts.targetCampId);
  return { ok: false, reason: 'unknown_action' };
}
function grantKani(state, campId, courtId) {
  const rec = getCourtRelRec(state, campId, courtId), next = COURT_KANI_RANKS[rec.kaniRank + 1];
  if (!next) return null;
  rec.kaniRank += 1; addPrestige(state, campId, next.prestigeGain);
  return next;
}
function kaniChance(rec, next) { return rec.courtRel >= next.rel ? clamp((rec.courtRel + 5) / 100 * 0.9, 0, 0.95) : 0; }
function proposeKani(state, camp, court, rec) {
  const next = COURT_KANI_RANKS[rec.kaniRank + 1];
  if (!next) return { ok: false, reason: 'max_rank' };
  if (campGold(state, camp.id) < next.cost) return { ok: false, reason: 'insufficient_gold' };
  const chance = kaniChance(rec, next), meetsReq = rec.courtRel >= next.rel;
  if (!meetsReq) return { ok: false, reason: 'requirements_not_met', need: next.rel, detail: 'kani' };
  useAp(state, camp.id);
  spendGold(state, camp.id, next.cost); rec.actedTurn = state.turn;
  rec.courtRel = clamp(rec.courtRel + 5, 0, 100);
  if (srand(state) < chance) {
    grantKani(state, camp.id, court.id);
    pushLog(state, { kind: 'court', jp: `${camp.jp}が${next.jp}に任官した`, en: `${camp.en} was appointed to ${next.en}.` });
    return { ok: true, action: 'kani', success: true, meetsReq, kaniRank: rec.kaniRank };
  }
  addGold(state, camp.id, Math.round(next.cost * 0.5)); // 不首尾のときは礼物の半分が戻る
  return { ok: true, action: 'kani', success: false, meetsReq, kaniRank: rec.kaniRank };
}
function proposeDonate(state, camp, court, rec) {
  const gold = 120;
  if (campGold(state, camp.id) < gold) return { ok: false, reason: 'insufficient_gold' };
  useAp(state, camp.id); spendGold(state, camp.id, gold);
  rec.courtRel = clamp(rec.courtRel + 9, 0, 100); rec.actedTurn = state.turn;
  adjustLegitimacy(state, court.id, 1);
  return { ok: true, action: 'donate', success: true, courtRel: rec.courtRel };
}
function proposeOnsho(state, camp, court, rec, opts) {
  const gen = state.generals[opts.generalId];
  if (!gen || gen.camp !== camp.id || gen.dead || gen.unborn) return { ok: false, reason: 'invalid_general' };
  const relCost = opts.relCost != null ? opts.relCost : 10;
  if (rec.courtRel < relCost) return { ok: false, reason: 'insufficient_court_rel' };
  useAp(state, camp.id);
  rec.courtRel = clamp(rec.courtRel - relCost, 0, 100); rec.actedTurn = state.turn;
  const value = opts.value != null ? opts.value : (25 + relCost * 2.5);
  grantDirectReward(state, gen, value);
  return { ok: true, action: 'onsho', success: true, value };
}
function issueTobatsurei(state, courtId, issuingCampId, targetCampId) {
  const court = state.courts[courtId], camp = state.camps[issuingCampId];
  if (!court || !camp) return { ok: false, reason: 'invalid_camp_or_court' };
  if (!court.active) return { ok: false, reason: 'court_inactive' };
  const rec = getCourtRelRec(state, issuingCampId, courtId);
  if (rec.actedTurn === state.turn) return { ok: false, reason: 'already_acted_this_turn' };
  if (rec.courtRel < RULE.court.tobatsureiCourtRelMin || effectiveLegitimacy(state, courtId) < RULE.court.tobatsureiLegitimacyMin) return { ok: false, reason: 'requirements_not_met' };
  const target = state.camps[targetCampId];
  if (!target || targetCampId === issuingCampId || !campAlive(state, targetCampId) || target.court === courtId || underPact(state, issuingCampId, targetCampId)) return { ok: false, reason: 'invalid_target' };
  if (campGold(state, issuingCampId) < RULE.court.tobatsureiCost) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, issuingCampId)) return { ok: false, reason: 'no_ap' };
  spendGold(state, issuingCampId, RULE.court.tobatsureiCost); rec.actedTurn = state.turn;
  const expiresTurn = state.turn + RULE.court.tobatsureiDurationTurns;
  for (const cid of Object.keys(state.camps)) {
    if (state.camps[cid].court !== courtId && cid !== issuingCampId) continue;
    state.camps[cid].tobatsureiBuff = { targetCampId, courtId, expiresTurn, atkBonus: RULE.court.tobatsureiCombatBonus, moraleBonus: RULE.court.tobatsureiMoraleBonus };
    adjustRelation(state, cid, targetCampId, -15);
  }
  adjustLegitimacy(state, courtId, 3);
  pushLog(state, { kind: 'court', jp: `${court.jp}が${camp.jp}の求めに応じ、${target.jp}への討伐令を発した`, en: `The ${court.en} issued a punitive decree against ${target.en} at ${camp.en}’s request.` });
  return { ok: true, action: 'tobatsurei', success: true, targetCampId, expiresTurn };
}
function ashikagaAwaitingBreak(state, campId, camp) { return campId === 'ashikaga' && camp.court === 'nancho' && !state.flags.ashikagaBreak; }
function regenCourtRel(state) {
  for (const rec of Object.values(state.courtRel)) {
    const court = state.courts[rec.courtId], camp = state.camps[rec.campId];
    if (!court || !court.active || !camp || camp.court !== rec.courtId) continue;
    // 建武の新政下の足利方だけは、恩賞への不満で関係が悪くなっていく（中先代の乱＝離反の伏線）
    const d = ashikagaAwaitingBreak(state, rec.campId, camp) ? -1 : (court.heldBy === rec.campId ? 1.2 : 0.35);
    rec.courtRel = clamp(rec.courtRel + d, 0, 100);
  }
}

/* ---- 悪党 ---- */
function hireAkutou(state, campId, gold) {
  const pool = state.akutou[campId], unit = RULE.akutou.hireCostPerUnit;
  if (!pool) return { ok: false, reason: 'invalid_camp' };
  const room = RULE.akutou.poolCap - pool.count;
  if (room <= 0) return { ok: false, reason: 'pool_full' };
  const bought = Math.min(room, Math.floor(Math.min(gold, campGold(state, campId)) / unit));
  if (bought <= 0) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  spendGold(state, campId, bought * unit);
  pool.count += bought; pool.quality = clamp(pool.quality + 6, 0, 100);
  return { ok: true, success: true, hired: bought, count: pool.count };
}
function akutouChance(state, campId, kind) { return clamp(AKUTOU_COMMANDS[kind].baseSuccess * (0.7 + state.akutou[campId].quality / 160), 0.05, 0.95); }
function akutouCommand(state, campId, kind, targetProvinceId) {
  const cmd = AKUTOU_COMMANDS[kind], pool = state.akutou[campId];
  if (!cmd || !pool) return { ok: false, reason: 'invalid_command_or_camp' };
  if (pool.count <= 0 || pool.cooldown > 0) return { ok: false, reason: 'no_akutou_or_cooldown' };
  const target = state.provinces[targetProvinceId];
  if (!target || target.owner === campId) return { ok: false, reason: 'invalid_target' };
  if (friendly(state, campId, target.owner)) return { ok: false, reason: 'friendly' };
  if (campGold(state, campId) < cmd.cost) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  const success = srand(state) < akutouChance(state, campId, kind);
  spendGold(state, campId, cmd.cost); pool.count -= 1; pool.cooldown = RULE.akutou.cooldownTurns;
  if (success) {
    if (kind === 'yogeki') target.garrison = Math.round(target.garrison * 0.85);
    if (kind === 'housen') { target.kokuPenalty = { ratio: 0.6, untilTurn: state.turn + 3 }; target.order = clamp(target.order - 12, 0, 100); }
    if (kind === 'ryakudatsu') { const loot = Math.round(kokuOf(target.id) * 0.3); addGold(state, campId, loot); if (target.owner) spendGold(state, target.owner, Math.round(loot * 0.6)); target.kokuPenalty = { ratio: 0.85, untilTurn: state.turn + 3 }; }
    if (kind === 'jomonhakai') target.defenseDisabledUntilBattle = true;
    pool.quality = clamp(pool.quality + 3, 0, 100);
    pushLog(state, { kind: 'akutou', camps: [campId, target.owner], prov: target.id, jp: `${campJp(state, campId)}の悪党が${provJp(target.id)}で${cmd.jp}に成功した`, en: `${campEn(state, campId)}’s akutō succeeded at ${cmd.en} in ${provEn(target.id)}.` });
  } else {
    adjustCourtRel(state, campId, -6); adjustRelation(state, campId, target.owner, -12); addPrestige(state, campId, -2);
    pushLog(state, { kind: 'akutou', camps: [campId, target.owner], prov: target.id, jp: `${campJp(state, campId)}の悪党働きが${provJp(target.id)}で露見した`, en: `An akutō raid by ${campEn(state, campId)} was exposed in ${provEn(target.id)}.` });
  }
  return { ok: true, kind, success, targetProvinceId };
}

/* ---- 内政 ---- */
function facEffect(prov, key) { let s = 0; for (const f of prov.facilities) { const v = FACILITIES[f] && FACILITIES[f].effect[key]; if (v) s += v === true ? 1 : v; } return s; }
function garrisonCap(prov) { return Math.round(160 + kokuOf(prov.id) * 0.95 + facEffect(prov, 'garrisonCap')); }
function provinceIncome(state, prov) {
  const pen = prov.kokuPenalty && prov.kokuPenalty.untilTurn >= state.turn ? prov.kokuPenalty.ratio : 1;
  const land = kokuOf(prov.id) * RULE.economy.incomePerKoku * (0.65 + prov.dev / 110) * (0.45 + prov.order / 130) * (1 + facEffect(prov, 'kokuBonus')) * pen * (1 - RULE.reward.fiefIncomeCut * prov.fiefs.length);
  const harvest = state.month === RULE.economy.harvestMonth ? RULE.economy.harvestMul : 1;
  return { land: land * harvest, trade: facEffect(prov, 'goldIncome') * (0.5 + prov.order / 150) };
}
/* かんたんでは、細かい工夫（施設選び・討伐令・調略）で取り返せないぶん、手加減を足す */
function difficultyOf(state) { const d = RULE.difficulty[state.difficulty], e = RULE.simple; return state.simple ? { foe: d.foe * e.foe, income: d.income * e.income } : d; }
function campBudget(state, campId) {
  let land = 0, trade = 0, upkeep = 0;
  for (const p of campProvinces(state, campId)) { const i = provinceIncome(state, p); land += i.land; trade += i.trade; upkeep += p.garrison * RULE.economy.upkeepPerMan; }
  const mul = campId === state.playerCamp ? difficultyOf(state).income : 1;
  const n = campProvinces(state, campId).length, admin = RULE.economy.admin * Math.pow(n, 1.6) + Math.max(0, campGold(state, campId) - RULE.economy.storeFree) * RULE.economy.storeLoss;
  return { land: Math.round(land * mul), trade: Math.round(trade * mul), upkeep: Math.round(upkeep), admin: Math.round(admin), net: Math.round((land + trade) * mul - upkeep - admin) };
}
function orderTarget(state, prov) {
  if (!prov.owner) return 55;
  const n = campProvinces(state, prov.owner).length;
  const fresh = prov.takenTurn != null && state.turn - prov.takenTurn < 18 ? 14 : 0;
  const gov = strongestGeneralIn(state, prov.owner, prov.id);
  return clamp(58 + facEffect(prov, 'order') + (gov ? gov.stats.tosotsu / 9 : 0) - Math.max(0, n - 10) * 0.9 - fresh, 8, 95);
}
function domesticCost(prov, kind) {
  if (kind === 'kaikon') return Math.round(45 + kokuOf(prov.id) * 0.09);
  if (kind === 'chian') return 30;
  if (kind === 'kunren') return Math.round(20 + prov.garrison * 0.05);
  return 0;
}
function domestic(state, campId, provinceId, kind) {
  const prov = state.provinces[provinceId];
  if (!prov) return { ok: false, reason: 'invalid_province_or_facility' };
  if (prov.owner !== campId) return { ok: false, reason: 'not_owner' };
  const key = { kaikon: 'dev', chian: 'order', kunren: 'train' }[kind];
  if (!key) return { ok: false, reason: 'unknown_action' };
  if (prov[key] >= 100) return { ok: false, reason: 'maxed' };
  const cost = domesticCost(prov, kind);
  if (campGold(state, campId) < cost) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  spendGold(state, campId, cost);
  const g = strongestGeneralIn(state, campId, provinceId, { kaikon: 'chiryaku', chian: 'tosotsu', kunren: 'busou' }[kind]);
  const skill = g ? g.stats[{ kaikon: 'chiryaku', chian: 'tosotsu', kunren: 'busou' }[kind]] : 35;
  const up = Math.round(({ kaikon: 5, chian: 9, kunren: 8 }[kind]) + skill / 14 + srand(state) * 3);
  prov[key] = clamp(prov[key] + up, 0, 100);
  return { ok: true, success: true, key, up, value: prov[key] };
}
/* かんたん: 「育てる」1つで開発・治安・練度がまとめて上がり、豊かになると施設がひとりでに建つ */
const GROW = { extra: 15, order: 7, train: 6, buildAt: [45, 75] };
function growCost(prov) { return domesticCost(prov, 'kaikon') + GROW.extra; }
function growMaxed(prov) { return prov.dev >= 100 && prov.order >= 100 && prov.train >= 100; }
function growFacility(state, prov) {
  const n = prov.facilities.length; if (n >= FACILITY_SLOTS || prov.dev < GROW.buildAt[n]) return null;
  const f = facilityWish(state, prov).find((x) => !prov.facilities.includes(x)); if (f) prov.facilities.push(f); return f || null;
}
function grow(state, campId, provinceId) {
  const prov = state.provinces[provinceId];
  if (!prov || prov.owner !== campId) return { ok: false, reason: 'not_owner' };
  if (growMaxed(prov)) return { ok: false, reason: 'maxed' };
  const cost = growCost(prov); if (campGold(state, campId) < cost) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  spendGold(state, campId, cost);
  const g = strongestGeneralIn(state, campId, provinceId, 'chiryaku'), up = Math.round(5 + (g ? g.stats.chiryaku : 35) / 14 + srand(state) * 3), d0 = prov.dev;
  prov.dev = clamp(prov.dev + up, 0, 100); prov.order = clamp(prov.order + GROW.order, 0, 100); prov.train = clamp(prov.train + GROW.train, 0, 100);
  return { ok: true, success: true, up: Math.round(prov.dev - d0), built: growFacility(state, prov) };
}
/* かんたん: 恩賞・乱れた国の立て直し・朝廷への礼を、月の終わりに家臣が片づける（命令の回数は使わず、銭だけ使う） */
function stewardTurn(state) {
  const me = state.playerCamp, ap = state.ap, camp = state.camps[me];
  autoReward(state, me, campGold(state, me) * 0.6);
  for (const p of campProvinces(state, me).filter((x) => x.order < 45).sort((a, b) => a.order - b.order).slice(0, 2)) { state.ap = 1; if (campGold(state, me) >= 80) domestic(state, me, p.id, 'chian'); }
  if (state.month === 1 && camp.court && !ashikagaAwaitingBreak(state, me, camp) && campGold(state, me) > 500) {
    const rec = getCourtRelRec(state, me, camp.court), next = COURT_KANI_RANKS[rec.kaniRank + 1]; state.ap = 1;
    courtPropose(state, me, camp.court, next && rec.courtRel >= next.rel && campGold(state, me) > next.cost * 1.8 ? 'kani' : 'donate');
  }
  state.ap = ap;
}
function recruitAmount(prov) { return Math.max(0, Math.min(garrisonCap(prov) - Math.round(prov.garrison), Math.round((50 + kokuOf(prov.id) * 0.2) * (1 + facEffect(prov, 'recruit')) * (0.5 + prov.order / 120)))); }
function recruit(state, campId, provinceId) {
  const prov = state.provinces[provinceId];
  if (!prov || prov.owner !== campId) return { ok: false, reason: 'not_owner' };
  let n = recruitAmount(prov);
  if (n <= 0) return { ok: false, reason: 'at_cap' };
  n = Math.min(n, Math.floor(campGold(state, campId) / RULE.economy.recruitCost));
  if (n < 10) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  spendGold(state, campId, Math.round(n * RULE.economy.recruitCost));
  prov.train = Math.round((prov.train * prov.garrison + 25 * n) / (prov.garrison + n));
  prov.garrison += n; prov.order = clamp(prov.order - 5, 0, 100);
  return { ok: true, success: true, n };
}
function buildFacility(state, campId, provinceId, facilityId) {
  const prov = state.provinces[provinceId], def = FACILITIES[facilityId];
  if (!prov || !def) return { ok: false, reason: 'invalid_province_or_facility' };
  if (prov.owner !== campId) return { ok: false, reason: 'not_owner' };
  if (prov.facilities.includes(facilityId)) return { ok: false, reason: 'already_built' };
  if (prov.facilities.length >= FACILITY_SLOTS) return { ok: false, reason: 'no_slot' };
  if (def.coastal && DATA.provById[provinceId].terrain !== 'coast') return { ok: false, reason: 'not_coastal' };
  if (campGold(state, campId) < def.cost) return { ok: false, reason: 'insufficient_gold' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  spendGold(state, campId, def.cost); prov.facilities.push(facilityId);
  if (campId === state.playerCamp) pushLog(state, { kind: 'build', prov: provinceId, jp: `${provJp(provinceId)}に${def.jp}を築いた`, en: `Built a ${def.en} in ${provEn(provinceId)}.` });
  return { ok: true, success: true, facilityId };
}
function demolish(state, campId, provinceId, facilityId) {
  const prov = state.provinces[provinceId];
  if (!prov || prov.owner !== campId || !prov.facilities.includes(facilityId)) return { ok: false, reason: 'cannot' };
  prov.facilities = prov.facilities.filter((f) => f !== facilityId);
  return { ok: true, success: true };
}
function economyTurn(state) {
  for (const campId of Object.keys(state.camps)) {
    const provs = campProvinces(state, campId);
    if (!provs.length) continue;
    const b = campBudget(state, campId), camp = state.camps[campId];
    camp.gold = Math.round((camp.gold || 0) + b.net);
    if (campId === state.playerCamp) state.lastBudget = b;
    if (camp.gold < 0) {
      camp.gold = 0;
      for (const p of provs) p.garrison = Math.round(p.garrison * (1 - RULE.economy.desertion));
      if (campId === state.playerCamp) pushLog(state, { kind: 'warn', jp: '銭が尽き、兵が逃げ散っている', en: 'The treasury is empty and soldiers are deserting.' });
    }
  }
  for (const p of Object.values(state.provinces)) {
    const cap = garrisonCap(p), soft = p.owner ? cap * 0.62 : 70 + kokuOf(p.id) * 0.34;
    if (p.garrison < soft && p.order > 25) p.garrison = Math.min(soft, p.garrison + cap * 0.014 * (0.4 + p.order / 100));
    if (p.garrison > cap) p.garrison = Math.max(cap, p.garrison * 0.96);
    p.garrison = Math.round(p.garrison);
    const d = orderTarget(state, p) - p.order; p.order = clamp(p.order + clamp(d, -1.6, 1.2), 0, 100);
    if (p.order > 60 && p.dev < 45) p.dev = Math.min(45, p.dev + 0.15);
    if (p.train > 40) p.train = Math.max(40, p.train - 0.25);
    if (p.owner && p.order < 24 && srand(state) < 0.05) uprising(state, p);
  }
}
/* 国人一揆: 治安の崩れた国は支配を離れる。大きくなりすぎた勢力の歯止めでもある */
function uprising(state, prov) {
  const rebels = Math.round(garrisonCap(prov) * (0.3 + srand(state) * 0.35)), owner = prov.owner;
  if (rebels > prov.garrison * (0.75 + prov.train / 200)) {
    prov.owner = null; prov.garrison = rebels; prov.order = 50; prov.takenTurn = state.turn; prov.fiefs = [];
    for (const g of campGenerals(state, owner)) if (g.province === prov.id) placeGeneral(state, g);
    pushLog(state, { kind: 'revolt', camps: [owner], prov: prov.id, jp: `${provJp(prov.id)}で国人一揆が起こり、${campJp(state, owner)}の支配を離れた`, en: `The local clans of ${provEn(prov.id)} throw off ${campEn(state, owner)}.` });
    checkElimination(state, owner);
  } else {
    prov.garrison = Math.max(0, Math.round(prov.garrison - rebels * 0.4)); prov.order = clamp(prov.order + 18, 0, 100);
    if (owner === state.playerCamp) pushLog(state, { kind: 'revolt', camps: [owner], prov: prov.id, jp: `${provJp(prov.id)}の国人一揆を鎮めた`, en: `A rising in ${provEn(prov.id)} was put down.` });
  }
}

/* ---- 武将の居場所 ---- */
function strongestGeneralIn(state, campId, provinceId, stat) {
  let best = null; const k = stat || 'tosotsu';
  for (const g of campGenerals(state, campId)) if (g.province === provinceId && (!best || g.stats[k] > best.stats[k])) best = g;
  return best;
}
function bestGeneral(state, campId, stat) { let b = null; for (const g of campGenerals(state, campId)) if (!b || g.stats[stat] > b.stats[stat]) b = g; return b; }
function placeGeneral(state, gen) {
  const own = campProvinces(state, gen.camp);
  if (own.some((p) => p.id === gen.province) || !own.length) return;
  const seen = new Set([gen.province]); let front = [gen.province];
  while (front.length) {
    const next = [];
    for (const id of front) for (const n of neighborsOf(id)) if (!seen.has(n)) { if (state.provinces[n].owner === gen.camp) { gen.province = n; return; } seen.add(n); next.push(n); }
    front = next;
  }
  gen.province = own[0].id;
}
/* 領国づたいに行ける国（兵と武将の移動先） */
function connectedOwn(state, campId, fromId) {
  const seen = new Set([fromId]), q = [fromId];
  while (q.length) for (const n of neighborsOf(q.pop())) { const o = state.provinces[n].owner; if (!seen.has(n) && (o === campId || (o && pact(state, campId, o).ally))) { seen.add(n); q.push(n); } }
  seen.delete(fromId);
  return [...seen].filter((id) => state.provinces[id].owner === campId);
}
function moveForces(state, campId, fromId, toId, troops, generalIds) {
  const from = state.provinces[fromId], to = state.provinces[toId];
  if (!from || !to || from.owner !== campId || to.owner !== campId || fromId === toId) return { ok: false, reason: 'not_owner' };
  if (!connectedOwn(state, campId, fromId).includes(toId)) return { ok: false, reason: 'not_connected' };
  const ids = (generalIds || []).filter((id) => state.generals[id] && state.generals[id].camp === campId && state.generals[id].province === fromId && generalAlive(state, id));
  troops = Math.min(Math.round(troops || 0), Math.max(0, freshTroops(state, from)));
  if (troops <= 0 && !ids.length) return { ok: false, reason: 'too_few' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  if (troops > 0) {
    to.train = Math.round((to.train * to.garrison + from.train * troops) / Math.max(1, to.garrison + troops));
    from.garrison -= troops; to.garrison += troops;
    if (!facEffect(to, 'relay')) markArrived(state, to, troops);
  }
  for (const id of ids) state.generals[id].province = toId;
  return { ok: true, success: true, troops, generals: ids.length };
}
/* その月に着いたばかりの兵は出陣できない（1か月で国を渡り歩いて連戦するのを防ぐ） */
function markArrived(state, prov, n) { if (!prov.arrived || prov.arrived.turn !== state.turn) prov.arrived = { turn: state.turn, n: 0 }; prov.arrived.n += n; }
function freshTroops(state, prov) { return Math.round(Math.max(0, prov.garrison - (prov.arrived && prov.arrived.turn === state.turn ? prov.arrived.n : 0))); }

/* ---- 合戦 ----
 * 出陣 → order（合戦の注文書）→ 自動解決 or 戦術合戦（battle.js）→ applyBattleResult、の一本道。
 * 兵は出陣した時点で出発国から引かれ、生き残りだけが戻る（旧版は引かれず、勝つたびに兵が増えた） */
function lastStand(state, campId) { return !!campId && campProvinces(state, campId).length <= 3; }
const YOSHINO = new Set(['yamato', 'kii', 'kawachi']); // 吉野・金剛の山々。南朝が籠ると攻めにくい
function defenceInfo(state, prov) {
  const off = !!prov.defenseDisabledUntilBattle, terrain = DATA.provById[prov.id].terrain;
  const land = off ? 1 : ({ mountain: 1.28, coast: 1.12, plain: 1.06 }[terrain] || 1.06) * (prov.owner === 'nancho' && YOSHINO.has(prov.id) ? 1.2 : 1);
  const fort = off ? 0 : facEffect(prov, 'defBonus');
  return { terrain, land, fort, castle: fort >= 0.45 ? 2 : (fort > 0 ? 1 : 0), stand: lastStand(state, prov.owner) ? 1.22 : 1, off };
}
function generalMul(g) { return g ? 1 + ((g.stats.tosotsu * 0.5 + g.stats.busou * 0.3 + g.stats.chiryaku * 0.2) - 50) / 150 : 0.86; }
function trainMul(t) { return 0.8 + t / 220; }
function campCombatMul(state, campId, foeId) {
  let m = 1; const c = state.camps[campId];
  if (c && c.tobatsureiBuff && c.tobatsureiBuff.targetCampId === foeId && c.tobatsureiBuff.expiresTurn >= state.turn) m *= 1 + c.tobatsureiBuff.atkBonus;
  if (campId !== state.playerCamp && foeId === state.playerCamp) m *= difficultyOf(state).foe;
  return m;
}
/* 季節・性格・計略 */
function seasonOf(month) { return [12, 1, 2].includes(month) ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn'; }
function seasonMul(state, toId) { const t = DATA.provById[toId].terrain; return seasonOf(state.month) === 'winter' && t === 'mountain' ? 0.88 : state.month === 6 ? 0.95 : 1; }
function traitOf(g) { const s = g.stats; if (s.suiren >= 45) return 'umi'; return s.chiryaku >= s.busou && s.chiryaku >= s.tosotsu ? 'chi' : s.busou >= s.tosotsu ? 'mou' : 'ryo'; }
function planOf(order, side) { const k = order.plan && order.plan[side]; return typeof k === 'string' && Object.prototype.hasOwnProperty.call(PLANS, k) && (side === 'def' || !PLANS[k].def) ? k : null; }
function planMul(state, order, side) {
  const k = planOf(order, side); if (!k) return 1;
  const ev = order.kind === 'event', to = state.provinces[order.toId], land = DATA.provById[order.toId].terrain, fort = side === 'atk' && (ev ? (order.fort || 0) > 0 : defenceInfo(state, to).castle > 0), wet = state.month === 6, defT = order.defTroops != null ? order.defTroops : to.garrison, few = side === 'atk' ? order.troops < defT : defT < order.troops;
  let v = { fire: 0.1 + (fort ? 0.09 : 0) - (wet ? 0.07 : 0) + (seasonOf(state.month) === 'autumn' ? 0.03 : 0), kagyu: 0.14 + (land === 'mountain' ? 0.08 : 0) - (fort ? 0.05 : 0), youchi: 0.1 + (few ? 0.09 : 0), mizu: 0.09 + (land === 'plain' ? 0.06 : land === 'mountain' ? -0.05 : 0) + (wet ? 0.08 : 0), rakuseki: 0.08 + (land === 'mountain' ? 0.09 : 0) + (side === 'def' && !ev && defenceInfo(state, to).castle ? 0.05 : 0) }[k];
  const g = state.generals[side === 'atk' ? order.genId : order.defGenId], t = g && traitOf(g); v *= 0.7 + (g ? g.stats.chiryaku : 30) / 150; if (t === 'chi' || (t === 'umi' && k === 'mizu')) v *= 1.3;
  return 1 + v;
}
/* 計略の支度金を払って合戦に付ける */
function setPlan(state, order, side, k) { const camp = side === 'atk' ? order.campId : order.defCampId, c = state.camps[camp]; if (!k || !planOf({ plan: { [side]: k } }, side) || planOf(order, side) || !c || c.gold < PLANS[k].cost) return false; c.gold -= PLANS[k].cost; order.plan = Object.assign({}, order.plan, { [side]: k }); return true; }
const skillMul = (g) => (g && HERO_SKILLS[g.id] ? 1.04 : 1);
function battlePowers(state, order) {
  const to = state.provinces[order.toId], ev = order.kind === 'event', gA = state.generals[order.genId], gD = state.generals[order.defGenId];
  const d = ev ? { land: 1.15, fort: (order.fort || 0) * 0.25, stand: 1 } : defenceInfo(state, to);
  const defT = order.defTroops != null ? order.defTroops : to.garrison;
  return {
    atk: order.troops * generalMul(gA) * trainMul(order.train) * campCombatMul(state, order.campId, order.defCampId) * seasonMul(state, order.toId) * planMul(state, order, 'atk') * skillMul(gA),
    def: Math.max(1, defT) * generalMul(gD) * trainMul(ev ? 55 : to.train) * d.land * (1 + d.fort) * d.stand * campCombatMul(state, order.defCampId, order.campId) * planMul(state, order, 'def') * skillMul(gD),
  };
}
function winChance(state, order) { const p = battlePowers(state, order), r = Math.pow(p.atk / p.def, 2.6); return clamp(r / (1 + r), 0.01, 0.99); }
/* support = [{ id, troops }]: 攻め先と隣り合う別の領国からの加勢（合力） */
function makeOrder(state, campId, fromId, toId, troops, genId, support) {
  const from = state.provinces[fromId], to = state.provinces[toId], parts = [{ id: fromId, troops: Math.round(troops) }].concat((support || []).map((x) => ({ id: x.id, troops: Math.round(x.troops) })));
  const total = parts.reduce((s, x) => s + x.troops, 0);
  const dg = to.owner ? strongestGeneralIn(state, to.owner, toId) : null;
  return { kind: 'war', id: `w${state.turn}-${fromId}-${toId}`, campId, defCampId: to.owner, fromId, toId, troops: total, parts, train: total ? Math.round(parts.reduce((s, x) => s + state.provinces[x.id].train * x.troops, 0) / total) : from.train, genId: genId || null, defGenId: dg ? dg.id : null };
}
function canAttack(state, campId, fromId, toId) {
  const from = state.provinces[fromId], to = state.provinces[toId];
  if (!from || !to || from.owner !== campId) return { ok: false, reason: 'not_owner' };
  if (to.owner === campId) return { ok: false, reason: 'friendly' };
  if (!neighborsOf(fromId).includes(toId)) return { ok: false, reason: 'not_adjacent' };
  if (underPact(state, campId, to.owner)) return { ok: false, reason: 'friendly' };
  if (campId === 'ashikaga' && to.owner === 'hojo' && hojoAllied(state)) return { ok: false, reason: 'friendly' };
  return { ok: true, betrayal: !!to.owner && sameCourt(state, campId, to.owner) };
}
function hojoAllied(state) { return state.scenarioId === 'genko' && state.firedEvents.rokuhara_fall == null; }
function supportSources(state, campId, fromId, toId) { return neighborsOf(toId).filter((id) => id !== fromId && state.provinces[id].owner === campId && freshTroops(state, state.provinces[id]) >= RULE.war.minSortie); }
function launchAttack(state, campId, fromId, toId, troops, genId, support) {
  const c = canAttack(state, campId, fromId, toId);
  if (!c.ok) return c;
  const from = state.provinces[fromId], g = state.generals[genId];
  troops = Math.round(troops);
  if (troops < RULE.war.minSortie || troops > freshTroops(state, from)) return { ok: false, reason: 'too_few' };
  support = (support || []).filter((x) => x && x.troops > 0);
  const okSrc = supportSources(state, campId, fromId, toId);
  if (support.some((x, i) => !okSrc.includes(x.id) || x.troops > freshTroops(state, state.provinces[x.id]) || support.findIndex((y) => y.id === x.id) !== i)) return { ok: false, reason: 'too_few' };
  if (genId && (!g || g.camp !== campId || !generalAlive(state, genId) || g.province !== fromId)) return { ok: false, reason: 'invalid_general' };
  if (!useAp(state, campId)) return { ok: false, reason: 'no_ap' };
  const order = makeOrder(state, campId, fromId, toId, troops, genId, support);
  for (const x of order.parts) state.provinces[x.id].garrison -= x.troops;
  if (c.betrayal) {
    adjustCourtRel(state, campId, -RULE.war.courtBetrayalRel); addPrestige(state, campId, -RULE.war.courtBetrayalPrestige);
    for (const o of courtCampsAlive(state, state.camps[campId].court)) if (o !== campId) adjustRelation(state, campId, o, -12);
  }
  adjustRelation(state, campId, order.defCampId, -22);
  recordBattleOccurred(state);
  return { ok: true, order };
}
function autoResolve(state, order) {
  const p = battlePowers(state, order), chance = winChance(state, order), win = srand(state) < chance, r = p.atk / p.def;
  const defT = order.defTroops != null ? order.defTroops : state.provinces[order.toId].garrison;
  const j = () => 0.88 + srand(state) * 0.24;
  const res = win
    ? { winner: 'atk', atkLeft: Math.round(order.troops * (1 - clamp((0.12 + 0.24 / Math.max(0.6, r)) * j(), 0.05, 0.6))), defLeft: Math.round(defT * 0.32 * j()) }
    : { winner: 'def', atkLeft: Math.round(order.troops * (1 - clamp((0.42 + 0.08 / Math.max(0.4, r)) * j(), 0.3, 0.75))), defLeft: Math.round(defT * (1 - clamp(0.3 * Math.min(1.5, r) * j(), 0.03, 0.55))) };
  res.auto = true; return res;
}
function applyBattleResult(state, order, res) {
  recordBattleOccurred(state);
  if (order.kind === 'event') return applyEventBattle(state, order, res);
  const to = state.provinces[order.toId], atk = state.camps[order.campId], def = state.camps[order.defCampId], won = res.winner === 'atk';
  const gA = state.generals[order.genId], gD = state.generals[order.defGenId];
  if (atk) atk[won ? 'battleWins' : 'battleLosses'] = (atk[won ? 'battleWins' : 'battleLosses'] || 0) + 1;
  if (def) def[won ? 'battleLosses' : 'battleWins'] = (def[won ? 'battleLosses' : 'battleWins'] || 0) + 1;
  const report = { order, res, won, prov: order.toId };
  const parts = order.parts || [{ id: order.fromId, troops: order.troops }], leftRate = order.troops ? clamp(res.atkLeft / order.troops, 0, 1) : 0;
  const goHome = (x) => { const p = state.provinces[x.id], n = Math.round(x.troops * leftRate); if (p.owner === order.campId && n) { p.garrison += n; markArrived(state, p, n); } };
  if (won) {
    transferProvinceOwner(state, order.toId, order.campId, parts[0].troops * leftRate, res.defLeft);
    parts.slice(1).forEach(goHome);
    to.train = order.train; markArrived(state, to, to.garrison);
    if (gA) { gA.province = order.toId; recordContribution(state, gA.id, { won: true, provincesCaptured: 1 }); }
    addPrestige(state, order.campId, 4); if (def) addPrestige(state, order.defCampId, -4);
    for (const court of Object.values(state.courts)) if (court.active && court.capital === order.toId && atk && atk.court !== court.id) { adjustLegitimacy(state, court.id, -12); if (atk.court) adjustLegitimacy(state, atk.court, 6); pushLog(state, { kind: 'court', jp: `${court.jp}の御所が置かれた${provJp(order.toId)}が陥ちた`, en: `The seat of the ${court.en} in ${provEn(order.toId)} has fallen.` }); relocateCourtIfLost(state, court); }
  } else {
    to.garrison = Math.max(0, Math.round(res.defLeft)); to.order = clamp(to.order - 6, 0, 100); to.defenseDisabledUntilBattle = false;
    parts.forEach(goHome);
    if (gA) recordContribution(state, gA.id, { won: false });
    if (gD) recordContribution(state, gD.id, { won: true });
    if (def) addPrestige(state, order.defCampId, 3);
    pushLog(state, { kind: 'war', camps: [order.campId, order.defCampId], prov: order.toId, jp: `${campJp(state, order.defCampId)}が${provJp(order.toId)}で${campJp(state, order.campId)}の軍を退けた`, en: `${campEn(state, order.defCampId)} repels ${campEn(state, order.campId)} in ${provEn(order.toId)}.` });
  }
  // 合戦での討死（当主と史実イベントの主役は、合戦では死なない）
  const loser = won ? gD : gA;
  if (loser && !loser.isEmperor && !isLeader(state, loser) && loser.died == null && srand(state) < 0.05) { killGeneral(state, loser.id); report.fallen = loser.id; }
  return report;
}
function relocateCourtIfLost(state, court) {
  const holder = court.heldBy && campAlive(state, court.heldBy) ? court.heldBy : courtCampsAlive(state, court.id)[0];
  const own = holder ? campProvinces(state, holder) : [];
  if (own.length) { const pref = court.id === 'nancho' ? ['yamato', 'kawachi', 'kii'] : ['yamashiro', 'omi', 'mino']; court.capital = (pref.map((id) => own.find((p) => p.id === id)).find(Boolean) || own[0]).id; }
}
function transferProvinceOwner(state, provinceId, campId, survivors, defenders) {
  if (state.stats) state.stats.falls += 1;
  const prov = state.provinces[provinceId];
  if (!prov) return null;
  const old = prov.owner;
  prov.owner = campId; prov.garrison = Math.max(0, Math.round(survivors != null ? survivors : prov.garrison * 0.4));
  prov.defenseDisabledUntilBattle = false; prov.takenTurn = state.turn; prov.fiefs = [];
  prov.order = clamp(prov.order - 18, 5, 100); prov.dev = clamp(prov.dev - 5, 0, 100);
  if (old) {
    const refuge = neighborsOf(provinceId).filter((n) => state.provinces[n].owner === old);
    if (refuge.length && defenders) state.provinces[pick(state, refuge)].garrison += Math.round(defenders);
    for (const g of campGenerals(state, old)) if (g.province === provinceId) placeGeneral(state, g);
  }
  pushLog(state, { kind: 'war', camps: [campId, old], prov: provinceId, jp: `${provJp(provinceId)}が${campJp(state, campId)}の手に落ちた`, en: `${provEn(provinceId)} has fallen to ${campEn(state, campId)}.` });
  checkElimination(state, old);
  return old;
}
function checkElimination(state, campId) {
  const camp = state.camps[campId];
  if (!camp || camp.eliminated || campProvinces(state, campId).length) return;
  if (campId === 'nancho' && campId !== state.playerCamp && state.year < 1392) {
    if (!state.flags.nanchoExile) { state.flags.nanchoExile = state.turn; pushLog(state, { kind: 'court', jp: '南朝は国を失い、帝は吉野の奥へ身を潜めた', en: 'The Southern Court loses its last province and hides deep in Yoshino.' }); }
    return;
  }
  eliminateCamp(state, campId);
}
function eliminateCamp(state, campId) {
  const camp = state.camps[campId];
  camp.eliminated = true;
  pushLog(state, { kind: 'fall', camps: [campId], jp: `${camp.jp}は滅びた`, en: `${camp.en} is no more.` });
  if (campId === 'hojo') onHojoFall(state);
  for (const c of Object.values(state.courts)) if (c.heldBy === campId) c.heldBy = null;
  for (const g of Object.values(state.generals)) {
    if (g.camp !== campId || g.dead) continue;
    const dest = pickDefectionTarget(state, g);
    if (dest) { g.camp = dest; g.loyalty = 45; g.base = Math.min(g.base, 62); if (!g.unborn) placeGeneral(state, g); }
  }
}
function onHojoFall(state) { if (!state.flags.bakufuFallen) { state.flags.bakufuFallen = true; state.flags.bakufuFallenTurn = state.turn; } }
function nanchoReturn(state) {
  // 国を失った南朝は、山深い国で再起の兵を挙げる
  if (!state.flags.nanchoExile || srand(state) > 0.09) return;
  const spots = ['yamato', 'kii', 'higo', 'kawachi', 'ise'].map((id) => state.provinces[id]).filter((p) => p.owner !== state.playerCamp || p.order < 40);
  const p = spots.sort((a, b) => a.garrison - b.garrison)[0];
  if (!p) return;
  state.flags.nanchoExile = null;
  transferProvinceOwner(state, p.id, 'nancho', 320); p.order = 62; p.facilities = p.facilities.length ? p.facilities : ['yamajiro'];
  for (const g of campGenerals(state, 'nancho')) placeGeneral(state, g);
}
function recordBattleOccurred(state) { state.flags.lastBattleTurn = state.turn; }

/* ---- 史実イベントの効果 ---- */
function fallOfKamakura(state) {
  const share = { sagami: 'ashikaga', musashi: 'ashikaga', izu: 'nancho', yamashiro: 'nancho', settsu: 'nancho' };
  for (const p of campProvinces(state, 'hojo')) {
    p.owner = state.camps[share[p.id]] && campAlive(state, share[p.id]) ? share[p.id] : null;
    p.garrison = Math.round(p.garrison * 0.6); p.order = clamp(p.order - 15, 5, 100); p.takenTurn = state.turn;
  }
  if (!state.camps.hojo.eliminated) eliminateCamp(state, 'hojo');
  redistributeOwnerlessJito(state);
}
function redistributeOwnerlessJito(state) {
  for (const p of Object.values(state.provinces)) {
    if (p.owner !== null) continue;
    const near = neighborsOf(p.id).map((n) => state.provinces[n].owner), r = srand(state);
    const dest = r < 0.22 && near.includes('nancho') ? 'nancho' : (r < 0.4 && near.includes('ashikaga') ? 'ashikaga' : null);
    if (dest && campAlive(state, dest)) { p.owner = dest; p.takenTurn = state.turn; }
  }
  state.flags.jitoGraceUntil = state.turn + RULE.reward.gracePeriod;
  pushLog(state, { kind: 'reward', jp: '幕府滅亡で空いた地頭職が分け与えられた', en: 'Posts left empty by the shogunate’s fall are shared out.' });
}
function bushiIdeologyPenalty(state, ideologies, delta) {
  for (const gen of Object.values(state.generals)) if (!gen.dead && !gen.unborn && gen.camp !== 'hojo' && ideologies.includes(gen.ideology)) adjustLoyalty(state, gen, delta, 'court_shift');
}
function setCampCourt(state, campId, courtId) { if (state.camps[campId]) state.camps[campId].court = courtId; }
function flagAshikagaBreak(state) {
  state.flags.ashikagaBreak = true; state.flags.ashikagaBreakTurn = state.turn;
  const p = pact(state, 'ashikaga', 'nancho'); p.ally = false; p.truceUntil = -1; adjustRelation(state, 'ashikaga', 'nancho', -50);
}
function activateCourt(state, courtId) {
  const c = state.courts[courtId];
  if (!c) return;
  c.active = true; c.legitimacy = Math.max(c.legitimacy, 45); c.emperor.alive = true;
  if (courtId === 'hokucho') {
    Object.assign(c.emperor, { jp: '光明天皇', en: 'Emperor Kōmyō' }); c.heldBy = 'ashikaga'; setCourtRel(state, 'ashikaga', 'hokucho', 60); relocateCourtIfLost(state, c);
    Object.assign(state.courts.nancho, { jp: '南朝', en: 'Southern Court' });
    for (const id of ['ashikaga', 'nancho']) Object.assign(state.camps[id], { jp: CAMPS[id].jp, en: CAMPS[id].en });
  }
}
function relocateEmperor(state, courtId, provinceId) {
  const court = state.courts[courtId];
  if (!court) return;
  court.capital = provinceId;
  const g = court.emperor.generalId && state.generals[court.emperor.generalId];
  if (g) g.province = provinceId;
}
/* 観応の擾乱は、足利家中がまとまっていれば避けられる（足利方を選んだときの目標の一つ） */
function kannoAverted(state) {
  return state.playerCamp === 'ashikaga' && state.scenarioId !== 'kanno' && generalLoyalty(state, 'ashikaga_tadayoshi') >= 75 && (state.camps.ashikaga.prestige || 0) >= 80;
}
function splitCamp(state, campId, keepIds, leaveIds, opts) {
  const base = state.camps[campId]; opts = opts || {};
  if (!base) return null;
  let n = 0; while (state.camps[campId + '_split_' + n]) n++;
  const id = campId + '_split_' + n;
  state.camps[id] = { id, jp: opts.jp || base.jp + '（内訌方）', en: opts.en || base.en + ' (Breakaway)', color: '#7a5fb0', playable: false, ai: 'aggressive', court: opts.court !== undefined ? opts.court : base.court, home: [], parentGroup: base.id, gold: Math.round((base.gold || 0) * 0.35), prestige: Math.round((base.prestige || 0) * 0.5), battleWins: 0, battleLosses: 0 };
  base.gold = Math.round((base.gold || 0) * 0.65);
  state.akutou[id] = { campId: id, count: 0, quality: 0, cooldown: 0 };
  for (const gid of leaveIds) { const g = state.generals[gid]; if (g && g.camp === campId && !g.dead) { g.camp = id; g.loyalty = Math.max(g.loyalty, 65); g.base = Math.max(g.base, 65); g.pendingContribution = 0; } }
  // 領国も割れる: 京都から遠い国から順に、およそ3割が相手方へつく
  const kyoto = DATA.provById.yamashiro, dist = (p) => Math.hypot(DATA.provById[p.id].mx - kyoto.mx, DATA.provById[p.id].my - kyoto.my);
  const own = campProvinces(state, campId).filter((p) => p.id !== 'yamashiro').sort((a, b) => dist(b) - dist(a));
  const take = own.slice(0, Math.min(own.length - 1, Math.max(1, Math.round(own.length * 0.3))));
  for (const p of take) { p.owner = id; p.takenTurn = state.turn; p.fiefs = []; }
  for (const g of campGenerals(state, id).concat(campGenerals(state, campId))) placeGeneral(state, g);
  adjustRelation(state, campId, id, -60);
  pushLog(state, { kind: 'fall', camps: [campId, id], jp: `${base.jp}が割れ、${state.camps[id].jp}が兵を挙げた`, en: `${base.en} splits: ${state.camps[id].en} takes up arms.` });
  if (!take.length) state.camps[id].eliminated = true;
  return id;
}

/* ---- 史実イベントの判定と合戦 ---- */
function eventSideOf(state, spec) {
  // プレイヤーが指揮する側。元弘の足利方は、六波羅を攻めるまでは幕府軍として戦う
  const me = state.playerCamp, is = (id) => id === me || (id === 'hojo' && me === 'ashikaga' && hojoAllied(state));
  return is(spec.campId) ? 'atk' : (is(eventDefCamp(state, spec)) ? 'def' : null);
}
function eventDefCamp(state, spec) { return state.camps[spec.defCampId] ? spec.defCampId : (spec.defCampAlt || spec.defCampId); }
function eventOrder(state, ev) {
  const b = ev.battle, defCampId = eventDefCamp(state, b);
  const gen = (id, camp) => (id && generalAlive(state, id) ? id : (leaderOf(state, camp) || {}).id || null);
  return { kind: 'event', id: 'e-' + ev.id, eventId: ev.id, campId: b.campId, defCampId, fromId: b.fromProvinceId, toId: b.toProvinceId, troops: b.atkTroops, defTroops: b.defTroops, train: 55, genId: gen(b.generalId, b.campId), defGenId: gen(b.defGeneralId, defCampId), fort: b.fort || 0, expected: b.expectedWinner, side: eventSideOf(state, b) };
}
function checkTimelineEvents(state) {
  const sc = scenarioOf(state), start = calendarOrdinal(sc.startYear, sc.startMonth || 1);
  for (const ev of TIMELINE_EVENTS) {
    if (Object.prototype.hasOwnProperty.call(state.firedEvents, ev.id)) continue;
    const at = calendarOrdinal(ev.year, ev.month || 1), now = calendarOrdinal(state.year, state.month || 1);
    if (at < start || now < at) continue;
    if (ev.id === 'kamakura_bakufu_fall' && state.camps.hojo.eliminated) { state.firedEvents[ev.id] = state.turn; (state.flags.cutscenesShown = state.flags.cutscenesShown || {})[ev.id] = true; continue; }
    let met = false;
    try { met = !!ev.condition(state); } catch (e) { met = false; }
    if (!met) {
      // 史実の時期を2年過ぎても条件が整わないものは、起こらなかった歴史として見送る
      if (now - at > 24 && !['nakasendai_no_ran', 'kenmu_shinsei', 'nanboku_gouitsu', 'engen_no_ran'].includes(ev.id)) state.firedEvents[ev.id] = undefined;
      continue;
    }
    state.firedEvents[ev.id] = state.turn;
    pushLog(state, { kind: 'history', jp: `【史実】${ev.jp}`, en: `[History] ${ev.en}` });
    if (ev.battle) {
      const order = eventOrder(state, ev);
      if (order.side) { state.pending.push(order); break; } // 勝敗しだいで続きが変わるので、決着まで次の史実へ進めない
      applyEventBattle(state, order, { winner: ev.battle.expectedWinner, auto: true });
    } else runEffect(state, ev, ev.effect);
  }
}
function runEffect(state, ev, fn) { if (!fn) return; try { fn(state); } catch (e) { state.flags.eventError = ev.id; if (typeof console !== 'undefined') console.error('[Taihei] event effect error:', ev.id, e); } }
function applyEventBattle(state, order, res) {
  const ev = TIMELINE_EVENTS.find((e) => e.id === order.eventId), won = res.winner === 'atk', asHistory = res.winner === order.expected;
  recordBattleOccurred(state);
  const atk = state.camps[order.campId], def = state.camps[order.defCampId];
  if (atk) atk[won ? 'battleWins' : 'battleLosses'] = (atk[won ? 'battleWins' : 'battleLosses'] || 0) + 1;
  if (def) def[won ? 'battleLosses' : 'battleWins'] = (def[won ? 'battleLosses' : 'battleWins'] || 0) + 1;
  if (won) for (const pid of ev.battle.capture || []) {
    const p = state.provinces[pid], dest = ev.battle.captureFor && campAlive(state, ev.battle.captureFor) ? ev.battle.captureFor : order.campId;
    if (p.owner === order.defCampId && campAlive(state, dest)) transferProvinceOwner(state, pid, dest, Math.max(p.garrison * 0.6, 160));
  }
  runEffect(state, ev, asHistory ? ev.effect : ev.altEffect);
  if (order.side) {
    const mine = order.side === res.winner; addPrestige(state, state.playerCamp, mine ? 10 : -4);
    const g = state.generals[order.side === 'atk' ? order.genId : order.defGenId];
    if (g && mine && g.camp === state.playerCamp) recordContribution(state, g.id, { won: true });
  }
  if (!asHistory) {
    state.flags.ifCount = (state.flags.ifCount || 0) + 1;
    pushLog(state, { kind: 'if', jp: `【歴史改変】${ev.alt ? ev.alt.jp : ev.jp}`, en: `[What if] ${ev.alt ? ev.alt.en : ev.en}` });
  }
  return { order, res, won, asHistory, alt: asHistory ? null : ev.alt, prov: order.toId };
}
/* 発火したがまだ見せていないイベント。表示したものだけ shown を付けるので、
 * 途中で閉じても続きから見られる（旧版は再読み込みで消え、戦う前の合戦ごと失われた） */
function dequeueCutscenes(state, mark) {
  const shown = state.flags.cutscenesShown || (state.flags.cutscenesShown = {}), out = [];
  for (const ev of TIMELINE_EVENTS) if (state.firedEvents[ev.id] != null && !shown[ev.id]) { out.push(ev); if (mark !== false) shown[ev.id] = true; }
  return out;
}

/* ---- 集計とエンディング ---- */
function totalProvinceCount(state) { return Object.keys(state.provinces).length; }
function campControlledProvinceCount(state, campId) { return campProvinces(state, campId).length; }
function courtCamps(state, courtId) { return Object.keys(state.camps).filter((cid) => state.camps[cid].court === courtId); }
function courtCampsAlive(state, courtId) { return courtId ? courtCamps(state, courtId).filter((cid) => campAlive(state, cid)) : []; }
function courtControlledProvinceCount(state, courtId) { const s = new Set(courtCamps(state, courtId)); let n = 0; for (const p of Object.values(state.provinces)) if (p.owner && s.has(p.owner)) n++; return n; }
function courtTotalKoku(state, courtId) { return courtCamps(state, courtId).reduce((s, cid) => s + campTotalKoku(state, cid), 0); }
function grandTotalKoku(state) { let s = 0; for (const p of Object.values(state.provinces)) s += kokuOf(p.id); return s; }
function checkEndings(state) {
  const total = totalProvinceCount(state), R = RULE.ending;
  if (!total) return null;
  if (!campProvinces(state, state.playerCamp).length) return 'ruin';
  if (state.regime === 'kenmu' && !state.flags.ashikagaBreak && state.flags.kenmuStartTurn != null && state.turn - state.flags.kenmuStartTurn >= R.kenmuHoldTurns) return 'kenmu_success';
  const kanno = state.firedEvents.kanno_no_jouran;
  if (kanno != null && state.turn - kanno >= R.newBakufuDelayTurns && campAlive(state, 'ashikaga')) {
    const grand = grandTotalKoku(state);
    if (campTotalKoku(state, 'ashikaga') / grand >= R.newBakufuAshikagaKokuRatio && courtTotalKoku(state, 'nancho') / grand < R.newBakufuNanchoKokuRatio) return 'shinbakufu';
  }
  const beaten = (id) => state.courts[id].active ? (courtCampsAlive(state, id).length === 0 || effectiveLegitimacy(state, id) <= R.legitimacyCollapse || (id === 'hokucho' ? courtControlledProvinceCount(state, id) <= 2 : courtControlledProvinceCount(state, id) === 0 && state.turn - (state.flags.nanchoExile || 0) >= 24)) : false;
  if (state.courts.hokucho.active) {
    if (courtControlledProvinceCount(state, 'nancho') / total >= R.unificationProvinceRatio && beaten('hokucho')) return 'nancho_unification';
    if (courtControlledProvinceCount(state, 'hokucho') / total >= R.unificationProvinceRatio && beaten('nancho')) return 'hokucho_unification';
  }
  if (state.flags.courtsUnified) return 'tenka_taihei';
  for (const campId of Object.keys(state.camps)) if (campControlledProvinceCount(state, campId) / total >= R.fullConquestProvinceRatio) return 'zenkoku_toitsu';
  return null;
}
function leadingCamp(state) {
  let id = null, best = -1;
  for (const c of Object.keys(state.camps)) { const n = campAlive(state, c) ? campControlledProvinceCount(state, c) : -1; if (n > best) { best = n; id = c; } }
  return { campId: id, provinces: Math.max(0, best), ratio: totalProvinceCount(state) ? Math.max(0, best) / totalProvinceCount(state) : 0 };
}
/* 自分の勢力にとっての勝敗と評定 */
/* 短編を始める。目標は時代と家ごとに測った値 */
function startShort(state) { const n = campProvinces(state, state.playerCamp).length; state.short = { goal: Math.max(n + 1, SHORT.goals[state.scenarioId + ':' + state.playerCamp] || n + 3), until: SHORT.turns }; return state.short; }
function evaluateRun(state) {
  const me = state.playerCamp, camp = state.camps[me], n = campControlledProvinceCount(state, me), end = state.ending;
  const court = camp.court, start = playableCamps(state.scenarioId).find((c) => c.id === me), grew = n - (start ? start.provinces : 1);
  let verdict = 'draw';
  if (state.short && end !== 'ruin') { // 短編は、早く届くほど高い評定
    const won = end === 'short_win', left = Math.max(0, state.short.until - state.turn), score = Math.max(0, Math.round((won ? 700 : 150) + left * 60 + grew * 30 + (camp.battleWins || 0) * 5));
    return { verdict: won ? 'victory' : grew > 0 ? 'draw' : 'defeat', score, rank: won ? (left >= 8 ? 'S' : left >= 3 ? 'A' : 'B') : grew > 0 ? 'C' : 'D', provinces: n, grew };
  }
  if (end === 'ruin') verdict = 'defeat';
  else if (end === 'nancho_unification') verdict = court === 'nancho' ? 'victory' : 'defeat';
  else if (end === 'hokucho_unification') verdict = court === 'hokucho' ? 'victory' : 'defeat';
  else if (end === 'shinbakufu') verdict = me === 'ashikaga' ? 'victory' : (court === 'hokucho' ? 'draw' : 'defeat');
  else if (end === 'kenmu_success') verdict = court === 'nancho' ? 'victory' : 'draw';
  else if (end === 'zenkoku_toitsu') verdict = leadingCamp(state).campId === me ? 'victory' : 'defeat';
  else if (end === 'tenka_taihei' || end === 'scenario_end_fallback') verdict = grew >= 4 || leadingCamp(state).campId === me ? 'victory' : (grew < 0 ? 'defeat' : 'draw');
  const score = Math.max(0, Math.round(n * 12 + (camp.prestige || 0) * 1.2 + grew * 14 + (camp.battleWins || 0) * 3 + (state.flags.ifCount || 0) * 20 + (end === 'zenkoku_toitsu' && verdict === 'victory' ? 700 : 0) + (/unification|shinbakufu/.test(end) && verdict === 'victory' ? 480 : 0) + (verdict === 'victory' ? 220 : (verdict === 'defeat' ? -120 : 40))));
  const rank = score >= 1700 ? 'S' : score >= 1150 ? 'A' : score >= 700 ? 'B' : score >= 300 ? 'C' : 'D';
  return { verdict, score, rank, provinces: n, grew };
}

/* ---- 国々の出来事 ---- */
function rollLocalEvent(state) {
  if (state.localEvent || srand(state) > 0.13) return;
  const own = campProvinces(state, state.playerCamp), defs = LOCAL_EVENTS.filter((e) => !e.months || e.months.includes(state.month));
  if (own.length && defs.length) state.localEvent = { id: pick(state, defs).id, prov: pick(state, own).id };
}
function resolveLocalEvent(state, index) {
  const e = state.localEvent, def = e && LOCAL_EVENTS.find((x) => x.id === e.id), ch = def && def.choices[index], prov = e && state.provinces[e.prov];
  if (!ch || !prov) { state.localEvent = null; return { ok: false, reason: 'cannot' }; }
  if (ch.cost && campGold(state, state.playerCamp) < ch.cost) return { ok: false, reason: 'insufficient_gold' };
  state.localEvent = null;
  if (prov.owner !== state.playerCamp) return { ok: true };
  if (ch.cost) spendGold(state, state.playerCamp, ch.cost);
  const f = ch.eff;
  for (const k of ['order', 'dev', 'train']) if (f[k]) prov[k] = clamp(prov[k] + f[k], 0, 100);
  if (f.gold) addGold(state, state.playerCamp, f.gold);
  if (f.prestige) addPrestige(state, state.playerCamp, f.prestige);
  if (f.garrison) prov.garrison += f.garrison;
  if (f.garrisonPct) prov.garrison = Math.max(0, Math.round(prov.garrison * (1 + f.garrisonPct)));
  if (f.penalty) prov.kokuPenalty = { ratio: f.penalty[0], untilTurn: state.turn + f.penalty[1] };
  if (f.loyalty) for (const g of campGenerals(state, state.playerCamp)) g.loyalty = clamp(g.loyalty + f.loyalty, 0, 100);
  pushLog(state, { kind: 'local', prov: prov.id, jp: `${provJp(prov.id)}の${def.jp}に「${ch.jp}」と沙汰した`, en: `${def.en} in ${provEn(prov.id)}: “${ch.en}”.` });
  return { ok: true, eff: f };
}

/* ---- 初期化 ---- */
function normalizeProvince(p) {
  return Object.assign({ owner: null, garrison: 0, facilities: [], order: 60, dev: 25, train: 45, fiefs: [], takenTurn: null, arrived: null, kokuPenalty: null, defenseDisabledUntilBattle: false }, p);
}
function buildState(opts) {
  opts = opts || {};
  const sc = SCENARIOS.find((s) => s.id === (opts.scenarioId || RULE.scenario.defaultId)) || SCENARIOS[0];
  const state = {
    version: SAVE_VERSION, scenarioId: sc.id, turn: 0, year: sc.startYear, month: sc.startMonth || 5,
    rngSeq: (opts.seed != null ? opts.seed : 0x9e3779b9) >>> 0, playerCamp: opts.playerCamp || 'nancho',
    difficulty: RULE.difficulty[opts.difficulty] ? opts.difficulty : 'normal', regime: sc.regime || 'kamakura_end', ending: null,
    flags: { lastBattleTurn: -100, cutscenesShown: {}, ashikagaBreak: !!sc.lateState, ashikagaBreakTurn: sc.lateState ? 0 : null, kenmuStartTurn: sc.kenmuStart ? 0 : null, peaceTrackOpen: !!sc.peaceTrackOpen, bakufuFallen: sc.id !== 'genko' },
    firedEvents: {}, log: [], camps: {}, generals: {}, provinces: {}, courts: {}, courtRel: {}, akutou: {}, relations: {}, pending: [], offers: [], localEvent: null, ap: 0, lastBudget: null, stats: { defections: 0, rewards: 0, falls: 0 }, history: [],
  };
  for (const id of ['ashikaga', 'nancho', 'hojo']) state.camps[id] = Object.assign({}, CAMPS[id], factionInfo(id, sc.id), { home: CAMPS[id].home.slice() });
  for (const h of CHIHOU_HOUSES.concat(sc.lateState ? SHUGO_HOUSES : [])) state.camps[h.id] = { id: h.id, jp: h.jp, en: h.en, color: h.color, playable: true, ai: h.ai || 'opportunist', court: null, home: (h.home || []).slice() };
  const seed = ownerSeedFor(sc);
  for (const p of DATA.provinces || []) {
    const owner = seed[p.id] || null;
    state.provinces[p.id] = normalizeProvince({ id: p.id, owner, garrison: owner ? Math.round(130 + p.koku * 0.42) : Math.round(90 + p.koku * 0.3), dev: 20 + (p.koku % 17), order: owner ? 62 : 55 });
  }
  const forts = { kawachi: ['yamajiro'], yamato: ['yamajiro'], sagami: ['josai'], yamashiro: ['ichi'], settsu: ['minato'], chikuzen: ['minato'], suo: ['minato'], harima: ['yamajiro'], omi: ['sekisho'], higo: ['yamajiro'] };
  for (const [pid, f] of Object.entries(forts)) if (state.provinces[pid].owner) state.provinces[pid].facilities = f.slice();
  for (const id of Object.keys(state.camps)) {
    Object.assign(state.camps[id], { gold: Math.round(260 + campTotalKoku(state, id) * 0.35), prestige: 10, battleWins: 0, battleLosses: 0 });
    state.akutou[id] = { campId: id, count: 0, quality: 20, cooldown: 0 };
    if (!campProvinces(state, id).length) state.camps[id].eliminated = true;
  }
  // 後期の南朝は山深い国に拠る。兵は少なくても守りは固い
  if (sc.lateState) for (const p of campProvinces(state, 'nancho')) { p.garrison = Math.round(p.garrison * 1.7); p.order = 74; if (!facEffect(p, 'defBonus')) p.facilities.push('yamajiro'); }
  for (const g of GENERALS_DEF) {
    let camp = g.camp;
    if (sc.lateState) { const h = SHUGO_HOUSES.find((x) => x.gens.test(g.id)); if (h && (camp === 'ashikaga')) camp = h.id; if (camp === 'hojo') camp = 'nancho'; }
    const from = comesOfAge(g), to = leavesAt(g);
    state.generals[g.id] = {
      id: g.id, camp, jp: g.jp, en: g.en, born: g.born, died: g.died, era: g.era || null, province: g.province, stats: Object.assign({}, g.stats),
      loyalty: g.loyalty, base: g.loyalty, landDesire: g.landDesire, ideology: g.ideology, merit: 0,
      dead: !!(to != null && to < sc.startYear), unborn: !!(from != null && from > sc.startYear), pendingContribution: 0, recentRewardValue: 0, isEmperor: g.isEmperor || null,
    };
  }
  for (const g of Object.values(state.generals)) if (!g.dead) placeGeneral(state, g);
  for (const cid of Object.keys(COURTS_DEF)) { const d = COURTS_DEF[cid]; state.courts[cid] = { id: cid, jp: d.jp, en: d.en, emperor: Object.assign({}, d.emperor), legitimacy: d.legitimacy, active: d.active, heldBy: d.heldBy, capital: d.capital }; }
  state.courts.nancho.heldBy = 'nancho';
  if (sc.id === 'genko') { Object.assign(state.courts.nancho, { jp: '後醍醐朝廷', en: 'Go-Daigo’s Court', capital: 'yamato' }); setCampCourt(state, 'ashikaga', null); }
  if (sc.id === 'kenmu') { Object.assign(state.courts.nancho, { jp: '建武朝廷', en: 'Kenmu Court' }); setCourtRel(state, 'ashikaga', 'nancho', 40); }
  if (sc.lateState) {
    const find = (court) => SUCCESSION[court].filter((e) => e.from <= sc.startYear).pop();
    for (const cid of ['nancho', 'hokucho']) { const e = find(cid); state.courts[cid].emperor = { jp: e.jp, en: e.en, generalId: e.generalId || null, alive: true }; if (e.generalId) state.generals[e.generalId].isEmperor = cid; }
    Object.assign(state.courts.nancho, { capital: 'yamato', legitimacy: { nanboku: 60, kanno: 48, yoshimitsu: 32, genchu_itto: 24 }[sc.id] });
    Object.assign(state.courts.hokucho, { active: true, legitimacy: 55, heldBy: 'ashikaga', capital: 'yamashiro' });
    for (const id of Object.keys(state.camps)) if (id !== 'nancho' && id !== 'hojo') { state.camps[id].court = 'hokucho'; setCourtRel(state, id, 'hokucho', id === 'ashikaga' ? 60 : 35); }
    if (sc.id === 'nanboku' || sc.id === 'kanno') { state.camps.date.court = 'nancho'; setCourtRel(state, 'date', 'nancho', 35); }
  }
  setCourtRel(state, 'nancho', 'nancho', 50);
  if (sc.id === 'genko') pact(state, 'ashikaga', 'hojo').v = 60;
  state.ap = apMax(state, state.playerCamp);
  recordHistory(state);
  checkTimelineEvents(state);
  return state;
}
function recordHistory(state) {
  const h = {}; for (const id of Object.keys(state.camps)) { const n = campControlledProvinceCount(state, id); if (n) h[id] = n; }
  state.history.push({ y: state.year, c: h }); if (state.history.length > 80) state.history.shift();
}

/* 保存データの検疫。壊れた・古い・書き換えられたデータで画面ごと落ちないようにする */
// 「constructor」のような名前が、表に載っている項目として通らないようにする
for (const table of [FACILITIES, ENDING_TEXTS, RULE.difficulty, DATA.provById]) Object.setPrototypeOf(table, null);
function migrateState(raw) {
  if (!raw || typeof raw !== 'object' || (raw.version !== 1 && raw.version !== SAVE_VERSION)) return null;
  const sc = SCENARIOS.find((s) => s.id === raw.scenarioId);
  if (!sc || !raw.provinces || !raw.generals || !raw.camps || !Object.prototype.hasOwnProperty.call(raw.camps, String(raw.playerCamp))) return null;
  const num = (v, d, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : d);
  const fresh = buildState({ scenarioId: sc.id, playerCamp: raw.playerCamp, seed: num(raw.rngSeq, 1, 0, 4294967295), difficulty: raw.difficulty });
  const st = Object.assign({}, fresh, {
    turn: Math.round(num(raw.turn, 0, 0, 9999)), year: Math.round(num(raw.year, sc.startYear, 1300, 1400)), month: Math.round(num(raw.month, 1, 1, 12)), rngSeq: num(raw.rngSeq, 1, 0, 4294967295) >>> 0,
    regime: String(raw.regime || fresh.regime), ending: raw.ending && (ENDING_TEXTS[raw.ending] || raw.ending === 'scenario_end_fallback') ? raw.ending : null,
    flags: Object.assign({}, fresh.flags, raw.flags), firedEvents: Object.assign({}, raw.firedEvents), log: [], ap: Math.round(num(raw.ap, 3, 0, 9)),
    history: Array.isArray(raw.history) ? raw.history.filter((h) => h && Number.isFinite(h.y) && h.c && typeof h.c === 'object').slice(-80) : fresh.history,
  });
  for (const k of ['camps', 'provinces', 'generals', 'courts']) Object.setPrototypeOf(st[k], null);
  const text = (v, d) => (typeof v === 'string' ? v.slice(0, 200) : d);
  st.log = (Array.isArray(raw.log) ? raw.log : []).filter((e) => e && typeof e.jp === 'string').slice(-300).map((e) => ({ turn: num(e.turn, 0, 0, 9999), year: num(e.year, st.year, 1300, 1400), month: num(e.month, 1, 1, 12), jp: text(e.jp, ''), en: text(e.en, ''), kind: text(e.kind, ''), prov: DATA.provById[e.prov] ? e.prov : undefined, camps: Array.isArray(e.camps) ? e.camps : undefined }));
  for (const [id, c] of Object.entries(raw.camps)) {
    if (!c || typeof c !== 'object' || !/^[a-z0-9_]+$/.test(id)) continue;
    const base = st.camps[id] || { id, playable: false, ai: 'aggressive', home: [], jp: text(c.jp, id), en: text(c.en, id), color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#7a5fb0' };
    st.camps[id] = Object.assign({}, base, { jp: text(c.jp, base.jp), en: text(c.en, base.en), gold: Math.round(num(c.gold, 200, 0, 1e7)), prestige: num(c.prestige, 0, 0, 999), battleWins: num(c.battleWins, 0, 0, 9999), battleLosses: num(c.battleLosses, 0, 0, 9999), court: c.court === 'nancho' || c.court === 'hokucho' ? c.court : null, eliminated: !!c.eliminated, tobatsureiBuff: c.tobatsureiBuff && st.camps[c.tobatsureiBuff.targetCampId] ? c.tobatsureiBuff : null, pledgeTurn: Number.isFinite(c.pledgeTurn) ? c.pledgeTurn : null, nextWar: num(c.nextWar, 0, 0, 9999) });
  }
  for (const [id, p] of Object.entries(st.provinces)) {
    const r = raw.provinces[id]; if (!r) continue;
    const fac = Array.isArray(r.facilities) ? r.facilities : (r.facility ? [r.facility] : []);
    st.provinces[id] = normalizeProvince({ id, owner: st.camps[r.owner] ? r.owner : null, garrison: Math.round(num(r.garrison, p.garrison, 0, 99999)), facilities: fac.filter((f, i) => FACILITIES[f] && fac.indexOf(f) === i).slice(0, FACILITY_SLOTS), order: num(r.order, 60, 0, 100), dev: num(r.dev, 25, 0, 100), train: num(r.train, 45, 0, 100), fiefs: (Array.isArray(r.fiefs) ? r.fiefs : []).filter((g) => st.generals[g]).slice(0, 2), takenTurn: Number.isFinite(r.takenTurn) ? r.takenTurn : null, arrived: r.arrived && Number.isFinite(r.arrived.n) ? { turn: r.arrived.turn, n: r.arrived.n } : null, kokuPenalty: r.kokuPenalty && Number.isFinite(r.kokuPenalty.ratio) ? r.kokuPenalty : null, defenseDisabledUntilBattle: !!r.defenseDisabledUntilBattle });
  }
  for (const id of Object.keys(st.camps)) { if (!campProvinces(st, id).length) { if (id !== 'nancho' && id !== st.playerCamp) st.camps[id].eliminated = true; } else st.camps[id].eliminated = false; st.akutou[id] = Object.assign({ campId: id, count: 0, quality: 20, cooldown: 0 }, (raw.akutou || {})[id]); }
  for (const [id, g] of Object.entries(st.generals)) {
    const r = raw.generals[id]; if (!r) continue;
    // 版1の地方武将は所属が取り違えられていたので、所属と所在は作り直した値を使う
    if (raw.version === SAVE_VERSION && st.camps[r.camp]) { g.camp = r.camp; if (st.provinces[r.province]) g.province = r.province; g.dead = !!r.dead; g.unborn = !!r.unborn; g.isEmperor = r.isEmperor === 'nancho' || r.isEmperor === 'hokucho' ? r.isEmperor : null; }
    Object.assign(g, { loyalty: num(r.loyalty, g.loyalty, 0, 100), base: num(r.base, g.base, 0, 100), landDesire: num(r.landDesire, g.landDesire, 0, 100), pendingContribution: num(r.pendingContribution, 0, 0, 999), recentRewardValue: num(r.recentRewardValue, 0, 0, 9999), contribTurn: Number.isFinite(r.contribTurn) ? r.contribTurn : st.turn, merit: num(r.merit, 0, 0, 99999) });
  }
  for (const [id, c] of Object.entries(st.courts)) { const r = (raw.courts || {})[id]; if (r) { Object.assign(c, { jp: text(r.jp, c.jp), en: text(r.en, c.en), legitimacy: num(r.legitimacy, c.legitimacy, 0, 100), active: !!r.active, heldBy: st.camps[r.heldBy] ? r.heldBy : null, capital: st.provinces[r.capital] ? r.capital : c.capital }); if (r.emperor && typeof r.emperor.jp === 'string') c.emperor = { jp: text(r.emperor.jp, ''), en: text(r.emperor.en, ''), generalId: st.generals[r.emperor.generalId] ? r.emperor.generalId : null, alive: r.emperor.alive !== false }; } }
  for (const r of Object.values(raw.courtRel || {})) if (r && st.camps[r.campId] && st.courts[r.courtId]) st.courtRel[courtRelKey(r.campId, r.courtId)] = { campId: r.campId, courtId: r.courtId, courtRel: num(r.courtRel, 0, 0, 100), kaniRank: Math.round(num(r.kaniRank, -1, -1, COURT_KANI_RANKS.length - 1)), actedTurn: num(r.actedTurn, -1, -1, 9999) };
  if (raw.version === SAVE_VERSION) {
    for (const [k, r] of Object.entries(raw.relations || {})) if (r && k.split('|').every((x) => st.camps[x])) st.relations[k] = { v: num(r.v, 0, -100, 100), truceUntil: num(r.truceUntil, -1, -1, 9999), ally: !!r.ally };
    const okOrder = (o) => o && (o.kind === 'war' || (o.kind === 'event' && TIMELINE_EVENTS.some((e) => e.id === o.eventId))) && st.camps[o.campId] && st.provinces[o.toId] && st.provinces[o.fromId] && Number.isFinite(o.troops) && (o.kind === 'event' || (Array.isArray(o.parts) && o.parts.length && o.parts.every((x) => x && st.provinces[x.id] && Number.isFinite(x.troops))));
    st.pending = (Array.isArray(raw.pending) ? raw.pending : []).filter(okOrder); for (const o of st.pending) o.plan = { atk: planOf(o, 'atk'), def: planOf(o, 'def') };
    st.offers = (Array.isArray(raw.offers) ? raw.offers : []).filter((o) => o && st.camps[o.from]);
    st.localEvent = raw.localEvent && LOCAL_EVENTS.some((e) => e.id === raw.localEvent.id) && st.provinces[raw.localEvent.prov] ? { id: raw.localEvent.id, prov: raw.localEvent.prov } : null;
    st.autoDomestic = !!raw.autoDomestic; st.simple = !!raw.simple; st.lastBudget = raw.lastBudget && Number.isFinite(raw.lastBudget.net) ? raw.lastBudget : null;
  } else {
    st.pending = []; st.flags.bakufuFallen = st.flags.bakufuFallen || st.firedEvents.kamakura_bakufu_fall != null; st.ap = apMax(st, st.playerCamp);
    for (const id of Object.keys(TIMELINE_EVENTS)) { const ev = TIMELINE_EVENTS[id]; if (st.firedEvents[ev.id] != null) st.flags.cutscenesShown[ev.id] = true; }
    for (const g of Object.values(st.generals)) if (!g.dead) placeGeneral(st, g);
    updateGeneralLifeCycle(st);
  }
  st.short = raw.short && Number.isFinite(raw.short.goal) && Number.isFinite(raw.short.until) ? { goal: Math.round(clamp(raw.short.goal, 1, 66)), until: Math.round(clamp(raw.short.until, 1, 200)) } : null;
  st.version = SAVE_VERSION;
  return st;
}

/* ---- 命令の入口 ---- */
function applyOneAction(state, campId, a) {
  switch (a.type) {
    case 'courtKani': return courtPropose(state, campId, a.courtId, 'kani');
    case 'courtDonate': return courtPropose(state, campId, a.courtId, 'donate');
    case 'courtOnsho': return courtPropose(state, campId, a.courtId, 'onsho', a);
    case 'tobatsurei': return issueTobatsurei(state, a.courtId, campId, a.targetCampId);
    case 'hireAkutou': return hireAkutou(state, campId, a.gold);
    case 'akutouCommand': return akutouCommand(state, campId, a.kind, a.targetProvinceId);
    case 'directReward': return rewardGold(state, campId, a.generalId, a.gold);
    case 'fief': return grantFief(state, campId, a.generalId, a.provinceId);
    case 'domestic': return domestic(state, campId, a.provinceId, a.kind);
    case 'grow': return grow(state, campId, a.provinceId);
    case 'recruit': return recruit(state, campId, a.provinceId);
    case 'build': return buildFacility(state, campId, a.provinceId, a.facilityId);
    case 'move': return moveForces(state, campId, a.fromId, a.toId, a.troops, a.generalIds);
    case 'diplomacy': return diplomacy(state, campId, a.targetId, a.action, a);
    case 'persuade': return persuade(state, campId, a.generalId);
    default: return { ok: false, reason: 'unknown_action' };
  }
}
function applyActions(state, campId, actions) { return (actions || []).map((a) => applyOneAction(state, campId, a)); }
function advanceCalendar(state) { state.month = (state.month || 1) + 1; if (state.month > 12) { state.month = 1; state.year += 1; } }

/* ---- AI ---- */
const AI_STYLE = { aggressive: { ratio: 1.12, wait: 4, war: 0.75 }, central: { ratio: 1.22, wait: 5, war: 0.6 }, opportunist: { ratio: 1.3, wait: 6, war: 0.5 }, defensive: { ratio: 1.5, wait: 9, war: 0.35 } };
function threatTo(state, prov) {
  let t = 0;
  for (const n of neighborsOf(prov.id)) { const o = state.provinces[n]; if (o.owner && o.owner !== prov.owner && !friendly(state, prov.owner, o.owner)) t = Math.max(t, o.garrison); }
  return t;
}
function facilityWish(state, prov) {
  const front = threatTo(state, prov) > 0, coast = DATA.provById[prov.id].terrain === 'coast';
  return (front && !facEffect(prov, 'defBonus') ? ['yamajiro'] : []).concat(kokuOf(prov.id) > 330 ? ['shoen', 'ichi'] : ['ichi'], coast ? ['minato'] : [], ['jisha', 'sekisho', 'yakata']);
}
/* 委任（プレイヤー）と AI の両方が使う内政の判断。1手だけ打って true を返す */
function autoDomesticStep(state, campId, reserve) {
  const own = campProvinces(state, campId), gold = campGold(state, campId) - (reserve || 0);
  if (!own.length || gold < 40) return false;
  const act = (a) => applyOneAction(state, campId, a).ok;
  const weak = own.map((p) => ({ p, gap: threatTo(state, p) * 0.9 - p.garrison })).sort((a, b) => b.gap - a.gap)[0];
  const bad = own.filter((p) => p.order < 42).sort((a, b) => a.order - b.order)[0];
  if (bad && act({ type: 'domestic', provinceId: bad.id, kind: 'chian' })) return true;
  if (weak.gap > 0 && campBudget(state, campId).net > -20 && recruitAmount(weak.p) >= 20 && gold > 80 && act({ type: 'recruit', provinceId: weak.p.id })) return true;
  if (gold > 700) {
    // 余裕があれば兵を増やして次の戦に備える
    const p = own.filter((x) => recruitAmount(x) >= 40 && x.order > 48).sort((a, b) => threatTo(state, b) - threatTo(state, a))[0];
    if (p && act({ type: 'recruit', provinceId: p.id })) return true;
  }
  if (gold > 380) {
    const spot = own.filter((p) => p.facilities.length < FACILITY_SLOTS).sort((a, b) => kokuOf(b.id) - kokuOf(a.id))[0];
    if (spot) {
      for (const f of facilityWish(state, spot)) if (!spot.facilities.includes(f) && FACILITIES[f].cost <= gold && act({ type: 'build', provinceId: spot.id, facilityId: f })) return true;
    }
  }
  const dev = own.filter((p) => p.dev < 82).sort((a, b) => kokuOf(b.id) * (100 - b.dev) - kokuOf(a.id) * (100 - a.dev))[0];
  if (dev && gold > 140 && act({ type: 'domestic', provinceId: dev.id, kind: 'kaikon' })) return true;
  const raw = own.filter((p) => p.train < 58 && p.garrison > 80).sort((a, b) => threatTo(state, b) - threatTo(state, a))[0];
  return !!(raw && gold > 100 && act({ type: 'domestic', provinceId: raw.id, kind: 'kunren' }));
}
function autoReward(state, campId, limit) {
  for (const g of campGenerals(state, campId).filter((x) => x.pendingContribution > 0).sort((a, b) => b.stats.tosotsu - a.stats.tosotsu)) {
    const need = Math.ceil((expectedReward(state, g) - (g.recentRewardValue || 0)) * RULE.reward.goldPerValue) + 2;
    if (need > 0 && need <= limit && campGold(state, campId) >= need) { rewardGold(state, campId, g.id, need); limit -= need; }
  }
}
function aiTurn(state, campId) {
  const camp = state.camps[campId], own = campProvinces(state, campId);
  if (!camp || !own.length) return;
  const style = AI_STYLE[camp.ai] || AI_STYLE.opportunist;
  autoReward(state, campId, campGold(state, campId) * 0.6);
  let ap = apMax(state, campId) - 1;
  // 後方の兵を前線へ寄せる
  if (own.length > 1 && srand(state) < 0.6) {
    const rear = own.filter((p) => !threatTo(state, p) && freshTroops(state, p) > 150).sort((a, b) => b.garrison - a.garrison)[0];
    const front = own.filter((p) => threatTo(state, p) > 0 && p.garrison < garrisonCap(p) * 1.15).sort((a, b) => (threatTo(state, b) - b.garrison) - (threatTo(state, a) - a.garrison))[0];
    if (rear && front && rear !== front && moveForces(state, campId, rear.id, front.id, freshTroops(state, rear) * 0.55, []).ok) ap--;
  }
  // 国ごとに将を置く
  for (const p of own) {
    if (ap <= 0 || strongestGeneralIn(state, campId, p.id)) continue;
    const g = campGenerals(state, campId).filter((x) => !x.isEmperor && campGenerals(state, campId).filter((y) => y.province === x.province).length > 1).sort((a, b) => b.stats.tosotsu - a.stats.tosotsu)[1];
    if (g) g.province = p.id; // 前線の備えとして静かに配置替え
    break;
  }
  if (ap > 0 && aiWar(state, campId, style)) ap--;
  if (camp.court && ap > 0 && !ashikagaAwaitingBreak(state, campId, camp) && srand(state) < 0.12) {
    const rec = getCourtRelRec(state, campId, camp.court), next = COURT_KANI_RANKS[rec.kaniRank + 1];
    if (next && rec.courtRel >= next.rel && campGold(state, campId) > next.cost * 1.8) courtPropose(state, campId, camp.court, 'kani');
    else if (campGold(state, campId) > 500) courtPropose(state, campId, camp.court, 'donate');
    ap--;
  }
  const pool = state.akutou[campId];
  if (pool && ap > 0 && srand(state) < 0.05 && campGold(state, campId) > 350) {
    if (pool.count <= 0) hireAkutou(state, campId, 45);
    else if (pool.cooldown <= 0) {
      const t = own.flatMap((p) => neighborsOf(p.id)).map((id) => state.provinces[id]).filter((p) => p.owner && !friendly(state, campId, p.owner));
      if (t.length) akutouCommand(state, campId, pick(state, Object.keys(AKUTOU_COMMANDS)), pick(state, t).id);
    }
    ap--;
  }
  while (ap-- > 0) if (!autoDomesticStep(state, campId, 60)) break;
  aiDiplomacy(state, campId);
}
function aiWar(state, campId, style) {
  const camp = state.camps[campId];
  if ((camp.nextWar || 0) > state.turn || srand(state) > style.war) return false;
  let best = null;
  const spare = {};
  for (const p of campProvinces(state, campId)) spare[p.id] = Math.floor(freshTroops(state, p) - Math.max(RULE.war.keepGarrison, threatTo(state, p) * 0.22));
  const targets = new Set(Object.keys(spare).flatMap((id) => neighborsOf(id)));
  for (const n of targets) {
    const src = neighborsOf(n).filter((id) => spare[id] >= RULE.war.minSortie).sort((a, b) => spare[b] - spare[a]).slice(0, 3);
    if (!src.length || spare[src[0]] < 90) continue;
    const c = canAttack(state, campId, src[0], n), t = state.provinces[n];
    if (!c.ok) continue;
    // 同じ朝廷の家は、よほど仲が悪くなければ攻めない
    if (c.betrayal && (relationValue(state, campId, t.owner) > -12 || srand(state) > 0.25)) continue;
    const lead = src.map((id) => strongestGeneralIn(state, campId, id)), main = lead[0] ? 0 : Math.max(0, lead.findIndex(Boolean));
    const order = makeOrder(state, campId, src[main], n, spare[src[main]], lead[main] && lead[main].id, src.filter((_, i) => i !== main).map((id) => ({ id, troops: spare[id] })));
    const pw = battlePowers(state, order), r = pw.atk / pw.def, v = r * (0.7 + kokuOf(n) / 700) * (t.owner && rivalCourts(state, campId, t.owner) ? 1.25 : 1);
    if (r >= style.ratio && (!best || v > best.v)) best = { v, order };
  }
  if (!best) return false;
  const o = best.order, r = launchAttack(state, campId, o.fromId, o.toId, o.parts[0].troops, o.genId, o.parts.slice(1));
  if (!r.ok) return false;
  const n = campProvinces(state, campId).length;
  camp.nextWar = state.turn + style.wait + Math.floor(srand(state) * 7) + Math.floor(n / 3);
  if (r.order.defCampId === state.playerCamp) state.pending.push(r.order); else applyBattleResult(state, r.order, autoResolve(state, r.order));
  return true;
}
function aiDiplomacy(state, campId) {
  const p = state.playerCamp;
  if (srand(state) > 0.02 || !campAlive(state, p) || underPact(state, campId, p) || state.offers.length) return;
  const touching = campProvinces(state, campId).some((x) => neighborsOf(x.id).some((n) => state.provinces[n].owner === p));
  if (touching && campTroops(state, p) > campTroops(state, campId) * 0.9 && relationValue(state, campId, p) > -60) state.offers.push({ from: campId, kind: 'truce', turn: state.turn, gold: Math.min(120, Math.round(campGold(state, campId) * 0.25)) });
}
function answerOffer(state, accept) {
  const o = state.offers.shift(); if (!o || !campAlive(state, o.from)) return { ok: false, reason: 'cannot' };
  if (accept) { pact(state, o.from, state.playerCamp).truceUntil = state.turn + 24; adjustRelation(state, o.from, state.playerCamp, 12); spendGold(state, o.from, o.gold); addGold(state, state.playerCamp, o.gold); pushLog(state, { kind: 'diplo', jp: `${campJp(state, o.from)}からの停戦の申し入れを受けた`, en: `Accepted a truce from ${campEn(state, o.from)}.` }); } else adjustRelation(state, o.from, state.playerCamp, -5);
  return { ok: true };
}

/* ---- 月送り ----
 * endTurn は月を進め、プレイヤーが答えるべきこと（state.pending の合戦・offers・localEvent）を残して返る。
 * 全部に答え終わったら settleTurn が結末を判定する */
function endTurn(state) {
  if (state.ending) return state;
  // 残っている合戦は委任として片づける（答えずに月を進めても、合戦が消えない）
  while (state.pending.length) resolvePending(state, state.pending[0], null);
  if (state.autoDomestic) runDelegate(state);
  if (state.simple) stewardTurn(state);
  state.turn += 1; advanceCalendar(state); updateGeneralLifeCycle(state);
  for (const c of ['nancho', 'hokucho']) updateSuccession(state, c, false);
  economyTurn(state);
  for (const id of Object.keys(state.camps)) if (campAlive(state, id)) { evaluateReward(state, id); decayLoyalty(state, id); }
  // 毎回同じ順だと先頭の勢力が得をするので、開始位置をずらす
  const ids = Object.keys(state.camps), off = Math.floor(srand(state) * ids.length);
  for (let i = 0; i < ids.length; i++) { const id = ids[(i + off) % ids.length]; if (id !== state.playerCamp) aiTurn(state, id); }
  nanchoReturn(state); regenCourtRel(state);
  for (const pool of Object.values(state.akutou)) if (pool.cooldown > 0) pool.cooldown -= 1;
  for (const r of Object.values(state.relations)) r.v += r.v > 0 ? -0.12 : (r.v < 0 ? 0.18 : 0);
  const kyoto = state.provinces.yamashiro && state.provinces.yamashiro.owner;
  if (kyoto && state.month % 3 === 0) addPrestige(state, kyoto, 1);
  if (state.month === 1) recordHistory(state);
  if (campProvinces(state, 'hojo').length <= (state.year >= 1334 ? 2 : 0)) onHojoFall(state);
  state.offers = state.offers.filter((o) => campAlive(state, o.from));
  rollLocalEvent(state); checkTimelineEvents(state);
  state.ap = apMax(state, state.playerCamp);
  if (!state.pending.length) settleTurn(state);
  return state;
}
function runDelegate(state) { let guard = 12; while (state.ap > 0 && guard-- > 0) if (!autoDomesticStep(state, state.playerCamp, 100)) break; }
function settleTurn(state) {
  if (state.ending) return state.ending;
  if (state.short) { const n = campProvinces(state, state.playerCamp).length; if (!n) return (state.ending = 'ruin'); return (state.ending = n >= state.short.goal ? 'short_win' : state.turn >= state.short.until ? 'short_end' : null); }
  state.ending = checkEndings(state) || (state.turn >= scenarioOf(state).maxTurns ? 'scenario_end_fallback' : null);
  return state.ending;
}
/* 待っている合戦に決着をつける。res が null なら自動で解決する */
function resolvePending(state, order, res) {
  const i = state.pending.indexOf(order); if (i >= 0) state.pending.splice(i, 1);
  if (order.kind === 'war') {
    // 攻め込まれるまでの間に持ち主が変わっていたら（史実イベントの合戦など）、兵を引く
    const to = state.provinces[order.toId];
    if (to.owner !== order.defCampId) { for (const x of order.parts || []) if (state.provinces[x.id].owner === order.campId) state.provinces[x.id].garrison += x.troops; return { order, cancelled: true }; }
  }
  const out = applyBattleResult(state, order, res || autoResolve(state, order));
  if (order.kind === 'event') checkTimelineEvents(state);
  if (!state.pending.length) settleTurn(state);
  return out;
}

const Rule = {
  seasonOf, seasonMul, traitOf, planOf, planMul, setPlan, startShort, winChance, battlePowers,
  grow, growCost, stewardTurn, canInvite, inviteGuest,
  buildState, applyActions, applyOneAction, endTurn, settleTurn, aiTurn, courtPropose, issueTobatsurei, grantKani, kaniChance, accrueLandDesire, contribution, recordContribution, evaluateReward, expectedReward,
  adjustLoyalty, checkDefection, pickDefectionTarget, defect, persuade, persuadeChance, hireAkutou, akutouCommand, akutouChance, checkTimelineEvents, checkEndings, dequeueCutscenes, leadingCamp, evaluateRun,
  grantDirectReward, rewardGold, grantFief, updateGeneralLifeCycle, buildFacility, demolish, strongestGeneralIn, transferProvinceOwner, recordBattleOccurred, srand, campAlive, generalAlive, generalLoyalty, campGenerals, campTotalKoku, campTroops, campProvinces,
  courtRelValue, setCourtRel, adjustCourtRel, adjustLegitimacy, effectiveLegitimacy, killGeneral, migrateState, campGold, spendGold, addGold, addPrestige, neighborsOf, pushLog, totalProvinceCount, campControlledProvinceCount, courtCamps, courtCampsAlive, courtControlledProvinceCount, courtTotalKoku, grandTotalKoku,
  apMax, domestic, domesticCost, recruit, recruitAmount, garrisonCap, provinceIncome, campBudget, orderTarget, facEffect, moveForces, connectedOwn, freshTroops, canAttack, launchAttack, supportSources, makeOrder, battlePowers, winChance, autoResolve, applyBattleResult, resolvePending, defenceInfo, generalMul, trainMul, campCombatMul,
  diplomacy, diplomacyChance, relationValue, adjustRelation, pact, underPact, friendly, sameCourt, rivalCourts, leaderOf, isLeader, resolveLocalEvent, answerOffer, autoDomesticStep, runDelegate, autoReward, uprising, threatTo, eventOrder, nanchoReturn,
};
