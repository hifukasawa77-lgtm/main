/* 幕末風雲記 — 藩主編のルール。画面にもDOMにも触らない（Nodeでそのまま試験できる）。
 * 状態 S は素のJSON。乱数は S.seed を進めて引くので、同じ記録からは同じ月が来る */
(function (root) {
  'use strict';
  const B = root.BAKU, R = B.rules = {};
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v)), int = Math.round;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const F = Object.fromEntries([...B.FACTIONS, B.NEUTRAL].map((x) => [x.id, x])), SITE = Object.fromEntries(B.SITES.map((x) => [x.id, x]));
  const LINK = {}; B.SITES.forEach((s) => { LINK[s.id] = []; }); B.EDGES.forEach(([a, b, sea]) => { LINK[a].push({ id: b, sea: !!sea }); LINK[b].push({ id: a, sea: !!sea }); });
  const SCEN = Object.fromEntries(B.SCENARIOS.map((x) => [x.id, x]));
  Object.assign(R, { clamp, F, SITE, LINK });
  let PEOPLE = {}; R.usePeople = (list) => { PEOPLE = Object.fromEntries(list.map((p) => [p.id, p])); };
  R.person = (id) => PEOPLE[id]; R.people = () => PEOPLE;
  const rnd = R.rnd = (S) => { let t = S.seed = (S.seed + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];

  /* ---- 参照 ---- */
  R.owner = (S, id) => S.control[id];
  const sitesOf = R.sitesOf = (S, f) => B.SITES.filter((s) => S.control[s.id] === f);
  const mine = R.mine = (S) => sitesOf(S, S.faction);
  const troopsOf = R.troopsOf = (S, f) => sitesOf(S, f).reduce((n, s) => n + S.garrison[s.id], 0);
  const alive = R.alive = (S, f) => B.SITES.some((s) => S.control[s.id] === f);
  R.others = (S) => B.FACTIONS.filter((x) => x.id !== S.faction && alive(S, x.id));
  const hanronOf = R.hanronOf = (S, f) => (f === S.faction ? S.hanron : S.npc[f] ? S.npc[f].hanron : 50);
  const modernOf = R.modernOf = (S, f) => (f === S.faction ? S.modern : S.npc[f] ? S.npc[f].modern : 10);
  const camp = R.camp = (S, f) => { const h = hanronOf(S, f); return f === 'neutral' ? 'court' : h < 36 ? 'sabaku' : h >= 58 ? 'tobaku' : 'neutral'; };
  R.CAMP = { sabaku: '佐幕派', tobaku: '倒幕派', neutral: '日和見', court: '朝廷' };
  const opposed = R.opposed = (S, a, b) => { const x = camp(S, a), y = camp(S, b); return (x === 'sabaku' && y === 'tobaku') || (x === 'tobaku' && y === 'sabaku'); };
  R.band = (list, v) => list.find((b) => v < b.max) || list[list.length - 1];
  const built = R.built = (S, id) => mine(S).filter((s) => (S.build[s.id] || []).includes(id)).length;
  R.diff = (S) => B.DIFFICULTIES.find((d) => d.id === S.difficulty) || B.DIFFICULTIES[1];
  const PAIR = { 'choshu|satsuma': -34, 'choshu|kokura': -40, 'aizu|choshu': -36, 'aizu|kuwana': 34, 'aizu|shonai': 30, 'aizu|bakufu': 24, 'aizu|yonezawa': 28, 'aizu|sendai': 20, 'hikone|mito': -40, 'satsuma|tosa': 12, 'choshu|tosa': 10, 'bakufu|fukui': 12, 'aizu|nagaoka': 14, 'akita|shonai': -18, 'nanbu|tsugaru': -40, 'bakufu|kuwana': 20, 'bakufu|choshu': -22, 'saga|satsuma': 8, 'aki|choshu': 12, 'okayama|tottori': 18, 'choshu|okayama': 10, 'choshu|tottori': 12, 'kumamoto|satsuma': -6, 'bakufu|owari': 8, 'bakufu|kishu': 22, 'bakufu|odawara': 12, 'bakufu|sakura': 14, 'bakufu|takasaki': 14, 'bakufu|himeji': 16, 'bakufu|obama': 16, 'bakufu|iwakitaira': 14, 'bakufu|fukuyama': 12, 'bakufu|bmatsuyama': 18, 'bakufu|ogaki': 10, 'choshu|hamada': -34, 'choshu|tsuwano': 16, 'choshu|tsushima': 18, 'fukuyama|hamada': 12, 'hamada|mito': 10, 'mito|takamatsu': 8, 'hikone|nobeoka': 14, 'sendai|uwajima': 18, 'satsuma|uwajima': 14, 'fukui|uwajima': 12, 'tosa|uwajima': 12, 'nihonmatsu|sendai': 18, 'aizu|nihonmatsu': 14, 'iwakitaira|sendai': 12, 'matsumae|tsugaru': 8, 'kuwana|tsu': 6, 'kokura|nakatsu': 8, 'kaga|toyama': 26, 'bakufu|matsumoto': 12, 'bakufu|tsuyama': 12, 'fukui|tsuyama': 10, 'matsumoto|matsushiro': 6, 'nobeoka|obi': 8, 'obi|satsuma': 10 };
  const pair = (a, b) => PAIR[[a, b].sort().join('|')] || 0;
  R.baseRel = (S, a, b) => clamp(22 - Math.abs(hanronOf(S, a) - hanronOf(S, b)) * 0.75 + pair(a, b), -100, 100);

  /* ---- 人材 ---- */
  const LV = [0, 5, 13, 24, 38];
  const level = R.level = (S, id) => { const e = S.exp[id] || 0; let l = 1; LV.forEach((v, i) => { if (e >= v) l = i + 1; }); return l; };
  R.stat = (S, id, i) => { const p = PEOPLE[id]; return p ? Math.min(120, p.stats[i] + (level(S, id) - 1) * 5) * (S.loyal && S.loyal[id] < 40 ? 0.85 : 1) : 0; };
  R.postPower = (S, k) => { const id = S.post[k]; if (!id) return 0; const st = B.POSTS[k].stat; return st.reduce((n, i) => n + R.stat(S, id, i), 0) / st.length; };
  R.pool = (S) => Object.values(PEOPLE).filter((p) => {
    if (S.roster.includes(p.id) || S.gone.includes(p.id)) return false;
    if (S.year > (B.DEATH[p.id] || 9999) || S.year < (B.BIRTH[p.id] || 0)) return false;
    return !(B.LORDS.includes(p.id) && B.HOME[p.faction] !== S.faction);
  });
  R.candidates = (S) => { /* 自藩の人物が出やすい。藩校があると腕の立つ者が来る */
    const bag = R.pool(S).map((p) => ({ p, w: (B.HOME[p.faction] === S.faction ? 7 : !B.HOME[p.faction] ? 1.6 : 1) * (1 + built(S, 'hanko') * 0.012 * (Math.max(...p.stats) - 80)) })), out = [];
    while (out.length < 3 && bag.length) { let t = rnd(S) * bag.reduce((n, x) => n + Math.max(0.1, x.w), 0), i = 0; while (i < bag.length - 1 && (t -= Math.max(0.1, bag[i].w)) > 0) i++; out.push(bag.splice(i, 1)[0].p.id); }
    return out;
  };

  /* ---- 年月・行動力・収支 ---- */
  R.season = (m) => (m <= 2 || m === 12 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn');
  R.apMax = (S) => Math.min(6, R.diff(S).ap + (S.post.magistrate ? 1 : 0) + (mine(S).length >= 5 ? 1 : 0));
  R.budget = (S) => {
    const list = mine(S), k = 0.55 + S.people / 190, kin = S.faction === 'bakufu' ? 0.62 : 1;
    const land = int(list.reduce((n, s) => n + s.income * (S.unrest[s.id] ? 0.25 : 1), 0) * 1.7 * k * kin);
    const works = int(list.reduce((n, s) => n + (S.build[s.id] || []).reduce((m, b) => m + (B.BUILDINGS[b].fx.income || 0), 0), 0));
    const post = int(R.postPower(S, 'magistrate') * 0.42), tribute = R.others(S).filter((f) => S.pact[f.id] === 2).length * 6;
    const upkeep = int(troopsOf(S, S.faction) / 1000 * (6.4 + B.WEAPONS[S.weapon].ammo) + S.cannon * 3 + (S.gatling ? 10 : 0)), pay = S.roster.length * 4, admin = int(9 * Math.pow(Math.max(0, list.length - 2), 1.35));
    const extra = S.fleet ? R.plus.cost(S) : 0; return { land, works, post, tribute, upkeep, pay, admin, extra, net: land + works + post + tribute - upkeep - pay - admin - extra };
  };
  /* 兵器: その藩が、その年と近代化で持てるか */
  const armModern = R.armModern = (w, f) => w.modern - ((w.home && w.home[f]) || 0);
  const bestArm = (list, f, year, modern) => list.reduce((b, w, i) => (w.year <= year && armModern(w, f) <= modern && (w.power + w.range * 0.1 > list[b].power + list[b].range * 0.1) ? i : b), 0);
  R.armCost = (S, w) => int(w.cost * (0.7 + troopsOf(S, S.faction) / 24000) * (built(S, 'shokan') ? 0.85 : 1) * (built(S, 'hansharo') && B.CANNONS.includes(w) ? 0.8 : 1));
  R.armory = (S) => [...B.WEAPONS.map((w, i) => ({ w, k: 'weapon', i, own: S.weapon === i })), ...B.CANNONS.map((w, i) => ({ w, k: 'cannon', i, own: S.cannon === i })), { w: B.GATLING, k: 'gatling', i: 0, own: S.gatling }].map((x) => { const need = armModern(x.w, S.faction); return Object.assign(x, { need, cost: R.armCost(S, x.w), why: x.own ? '配備ずみ' : x.w.year > S.year ? `${x.w.year}年から` : S.modern < need ? `近代化 ${need} が必要` : x.k !== 'gatling' && x.i === 0 ? '旧式' : '' }); });
  const cap = (S, id) => SITE[id].income * 74 * (S.control[id] === 'bakufu' ? 0.62 : 1) + 1500;

  /* ---- 効果 ---- */
  const LIM = { gold: [-9999, 99999], modern: [0, 100], prestige: [0, 100], people: [0, 100], hanron: [0, 100], kyotoInfluence: [0, 100], foreignDependency: [0, 100], drill: [0, 100], auth: [0, 100], moment: [0, 100] };
  const SOFT = { modern: 58, prestige: 70, drill: 66 }; /* 40を超えると伸びが鈍る。近代化は98、威信は110で頭打ち */
  const log = R.log = (S, text, kind = '') => { S.log.unshift({ y: S.year, m: S.month, t: text, k: kind }); S.log.length = Math.min(S.log.length, 60); };
  R.addTroops = (S, n) => { /* 兵の増減は拠点の兵数に比例して割る */
    const l = mine(S), sum = troopsOf(S, S.faction); if (!l.length) return;
    l.forEach((s) => { S.garrison[s.id] = Math.max(0, int(S.garrison[s.id] + n * (sum ? S.garrison[s.id] / sum : 1 / l.length))); });
  };
  R.addRel = (S, f, n) => { if (f !== S.faction && F[f] && f !== 'neutral') S.rel[f] = clamp((S.rel[f] || 0) + n, -100, 100); };
  R.scaleFx = (S, fx) => { const o = {}, k = R.diff(S).badMul; Object.entries(fx || {}).forEach(([a, v]) => { o[a] = a === 'rel' ? v : v < 0 && ['people', 'prestige', 'gold', 'troops'].includes(a) ? int(v * k) : v; }); return o; };
  const apply = R.apply = (S, fx) => {
    Object.entries(fx || {}).forEach(([k, v]) => {
      if (k === 'rel') Object.entries(v).forEach(([f, n]) => R.addRel(S, f, n));
      else if (k === 'troops') R.addTroops(S, v);
      else if (LIM[k]) S[k] = clamp(S[k] + (v > 0 && SOFT[k] ? v * Math.max(0.12, 1 - Math.max(0, S[k] - 40) / SOFT[k]) : v), ...LIM[k]);
    });
  };
  /* 実際に動いた分だけを文にする（高いほど伸びにくいので、予定の値とは違う） */
  const snap = (S) => Object.assign(Object.fromEntries(Object.keys(LIM).map((k) => [k, S[k]])), { troops: troopsOf(S, S.faction) });
  const delta = (S, a) => { const b = snap(S), o = {}; Object.keys(b).forEach((k) => { const v = Math.abs(b[k] - a[k]) < 1 ? Math.round((b[k] - a[k]) * 10) / 10 : int(b[k] - a[k]); if (v) o[k] = v; }); return o; };
  R.fxText = (S, fx) => Object.entries(fx || {}).flatMap(([k, v]) => (k === 'rel' ? Object.entries(v).filter(([f]) => f !== S.faction).map(([f, n]) => `${F[f].name} ${n > 0 ? '+' : ''}${n}`) : [`${B.FX_NAME[k] || k} ${v > 0 ? '+' : ''}${v}`]));

  /* ---- はじめる ---- */
  R.newGame = (o) => {
    const sc = B.SCENARIOS.find((x) => x.id === o.scenario) || B.SCENARIOS[0], d = B.DIFFICULTIES.find((x) => x.id === o.difficulty) || B.DIFFICULTIES[1];
    const f = sc.players.includes(o.faction) ? F[o.faction] : F.satsuma, yrs = sc.year - 1853;
    const S = { v: 2, scenario: sc.id, faction: f.id, difficulty: d.id, year: sc.year, month: sc.month, turn: 1, selected: f.seat, ap: 0, seed: (o.seed || 1) >>> 0,
      gold: int((f.start.gold * 0.5 + yrs * 14) * d.startMul), modern: clamp(f.start.modern + int(yrs * 1.4)), prestige: f.start.prestige, people: clamp(int(f.start.people * (0.7 + 0.3 * d.startMul))), hanron: f.hanron, kyotoInfluence: f.kyoto,
      foreignDependency: clamp(8 + yrs), drill: 30, weapon: 0, cannon: 0, gatling: false, control: {}, garrison: {}, build: {}, works: [], unrest: {}, sortie: 0, rel: {}, pact: {}, truce: {}, npc: {}, moment: sc.moment, auth: sc.auth, roster: [], exp: {}, post: {}, gone: [], flags: {}, seen: {}, queue: [], pending: null, log: [], riot: 0, over: null, won: 0 };
    B.SITES.forEach((s) => { S.control[s.id] = B.ownerAt(sc, s); S.build[s.id] = []; }); R.plus.start(S);
    if (sc.year >= 1868) { S.flags.satcho = 'made'; }
    B.FACTIONS.forEach((x) => { if (x.id !== f.id) S.npc[x.id] = { modern: clamp(x.start.modern + yrs * 1.6), hanron: x.hanron }; });
    [...B.FACTIONS, B.NEUTRAL].forEach((x) => { const l = sitesOf(S, x.id), sum = l.reduce((n, s) => n + s.income, 0), n = (x.start.troops + yrs * 110) * (x.id === f.id ? d.startMul : 1); l.forEach((s) => { S.garrison[s.id] = int(n * s.income / sum); }); });
    S.weapon = bestArm(B.WEAPONS, f.id, sc.year - 1, S.modern - 4); S.cannon = bestArm(B.CANNONS, f.id, sc.year - 1, S.modern - 4);
    B.FACTIONS.forEach((x) => { if (x.id !== f.id) { S.rel[x.id] = int(R.baseRel(S, x.id, f.id)); S.pact[x.id] = 0; } });
    if (S.flags.satcho === 'made' && ['satsuma', 'choshu'].includes(f.id)) { const p = f.id === 'satsuma' ? 'choshu' : 'satsuma'; S.rel[p] = 72; S.pact[p] = 2; }
    S.roster = R.pool(S).filter((p) => B.HOME[p.faction] === f.id).sort((a, b) => (B.LORDS.includes(b.id) - B.LORDS.includes(a.id)) || Math.max(...b.stats) - Math.max(...a.stats)).slice(0, 3).map((p) => p.id);
    if (!S.roster.length) S.roster = R.candidates(S).slice(0, 1);
    R.plus.staff(S); S.ap = R.apMax(S);
    log(S, `${sc.title}。${f.name}の命運を託された。`, 'event');
    B.EVENTS.forEach((e) => { if (e.y < sc.year || (e.y === sc.year && e.m < sc.month)) S.seen[e.id] = 'past'; });
    R.queueEvents(S);
    return S;
  };

  /* ---- 史実の事件 ---- */
  R.eventState = (S, e) => {
    if (e.need && !e.need(S)) return 'alt';
    if (e.boshin && !S.flags.boshin) return 'alt';
    return 'on';
  };
  R.queueEvents = (S) => B.EVENTS.forEach((e) => {
    if (e.y !== S.year || e.m !== S.month || S.seen[e.id]) return;
    if (R.eventState(S, e) === 'alt') { S.seen[e.id] = 'alt'; log(S, e.alt || `「${e.title}」は起こらなかった。歴史は別の道を進んでいる。`, 'event'); return; }
    S.queue.push(e.id);
  });
  /* 当藩がこの合戦でどちらに立てるか。当事者の藩か、戊辰戦争なら藩論で決まる */
  R.side = (S, e) => {
    const b = e.battle; if (!b) return null;
    if (Array.isArray(b.atk) && b.atk.includes(S.faction)) return 'atk';
    if (Array.isArray(b.def) && b.def.includes(S.faction)) return 'def';
    if (!S.flags.boshin && e.id !== 'toba') return null;
    const c = camp(S, S.faction), kan = Array.isArray(b.atk) && b.atk.some((x) => ['satsuma', 'choshu', 'tosa'].includes(x)) ? 'atk' : 'def';
    return c === 'tobaku' ? kan : c === 'sabaku' ? (kan === 'atk' ? 'def' : 'atk') : null;
  };
  R.optOk = (S, o) => !o.min || Object.entries(o.min).every(([k, v]) => S[k] >= v);
  /* 事件の決断。battle=自分で戦った結果（無ければ史実どおり） */
  R.resolveEvent = (S, id, i, battle) => {
    const e = B.eventById[id]; if (!e || S.seen[id]) return null;
    const op = e.opts[i] && R.optOk(S, e.opts[i]) ? e.opts[i] : e.opts[0], fx = R.scaleFx(S, op.fx), was = snap(S);
    apply(S, fx); apply(S, e.base); const got = Object.assign(delta(S, was), fx.rel ? { rel: fx.rel } : {}); Object.assign(S.flags, e.flag, op.flag);
    if (id === 'satcho' && S.flags.satcho === 'made') ['satsuma', 'choshu'].forEach((f) => { if (S.npc[f]) S.npc[f].hanron = clamp(S.npc[f].hanron + 14); });
    if (id === 'toba') ['aizu', 'kuwana', 'shonai', 'sendai', 'yonezawa', 'nanbu', 'nagaoka', 'nihonmatsu', 'iwakitaira'].forEach((f) => { if (S.npc[f]) S.npc[f].hanron = Math.min(S.npc[f].hanron, 24); });
    if (id === 'toba') ['tsu', 'ogaki'].forEach((f) => { if (S.npc[f]) S.npc[f].hanron = Math.max(S.npc[f].hanron, 60); }); /* 山崎の津藩は勅命を受けて砲を転じ、大垣藩は東山道軍の先鋒に回った */
    if (id === 'akita' && S.npc.akita) S.npc.akita.hanron = 74;
    const take = e.take || (e.battle && e.battle.take), hist = !battle || battle.winner === e.battle.win;
    if (take && hist) take.forEach(([s, to]) => { if (S.control[s] !== S.faction && alive(S, to) && to !== S.control[s] && camp(S, S.control[s]) !== 'tobaku') { S.control[s] = to === S.faction ? S.faction : to; S.garrison[s] = Math.max(1200, int(S.garrison[s] * 0.5)); } });
    if (battle && !hist) { log(S, `「${e.title}」— 史実とは違う結末になった。`, 'event'); S.flags['alt_' + id] = true; }
    S.seen[id] = op.label; S.queue = S.queue.filter((x) => x !== id);
    log(S, `${e.title}：${op.log}`, 'event');
    return { log: op.log, fx: R.fxText(S, got) };
  };

  /* ---- 命令 ---- */
  const C = R.CMD = {}, no = (reason) => ({ ok: false, reason }), yes = { ok: true };
  const cmd = (id, group, name, en, icon, o) => { C[id] = Object.assign({ id, group, name, en, icon, ap: 1, cost: () => 0, check: () => yes }, o); };
  const pol = (S) => Math.max(40, ...S.roster.map((x) => R.stat(S, x, 3)));
  cmd('farm', '内政', '農政', 'Tend the fields', '農', { desc: '用水と新田を整え、民をいたわる', cost: () => 55, run: (S) => ({ people: 5 + (S.people < 40 ? 2 : 0), prestige: 1 }), art: 'reform', log: '用水が引かれ、村に笑顔が戻った。' });
  cmd('tax', '内政', '御用金', 'Raise a levy', '税', { desc: '豪商と村々から臨時の金を集める。民心が下がる', check: (S) => (S.people < 18 ? no('民心が低すぎて、集めれば一揆になる') : yes), run: (S) => ({ gold: int(R.budget(S).land * 0.95 + 40), people: -7 }), art: 'trade', log: '蔵に金が運び込まれた。村の目は冷たい。' });
  cmd('reform', '内政', '近代化', 'Modernise', '革', { desc: '洋学・製鉄・軍制を進める。兵器の購入に要る', cost: () => 105, run: (S) => ({ modern: 4 + (pol(S) > 88 ? 1 : 0), hanron: S.hanron > 70 ? -1 : 0 }), art: 'reform', log: '蘭書と図面が広げられ、新しい工場に火が入った。' });
  cmd('build', '内政', '普請', 'Build', '普', { desc: '拠点に施設を建てる（1拠点3つまで・数か月）', args: 'build', cost: (S, a) => (a && B.BUILDINGS[a.b] ? B.BUILDINGS[a.b].cost : 120),
    check: (S, a) => {
      if (!a) return mine(S).some((s) => R.slots(S, s.id) > 0) ? yes : no('どの拠点も空きがない');
      const b = B.BUILDINGS[a.b], s = SITE[a.site]; if (!b || !s || S.control[a.site] !== S.faction) return no('建てられない場所です');
      if (S.build[a.site].includes(a.b) || S.works.some((w) => w.site === a.site && w.id === a.b)) return no('すでにある'); if (b.port && !s.sea) return no('港のある拠点だけ'); return R.slots(S, a.site) > 0 ? yes : no('空きがない');
    }, run: (S, a) => { S.works.push({ site: a.site, id: a.b, left: B.BUILDINGS[a.b].mon }); return {}; }, logf: (S, a) => `${SITE[a.site].name}で${B.BUILDINGS[a.b].name}の普請を始めた（あと${B.BUILDINGS[a.b].mon}か月）。`, art: 'reform' });
  cmd('hire', '内政', '登用', 'Recruit talent', '登', { desc: '三人の候補から一人を召し抱える', args: 'hire', cost: () => 85, check: (S, a) => (S.roster.length >= 14 ? no('召し抱えは14人まで') : R.pool(S).length ? (a && !(S.cand || []).includes(a.id) ? no('候補ではない') : yes) : no('招ける人物がいない')), run: (S, a) => { S.roster.push(a.id); S.loyal[a.id] = B.HOME[PEOPLE[a.id].faction] === S.faction ? 78 : 62; S.cand = null; return { prestige: 1 }; }, logf: (S, a) => `${PEOPLE[a.id].name}が当藩に加わった。`, art: 'retain' });
  cmd('radical', '内政', '尊攘を説く', 'Stir the loyalists', '攘', { desc: '藩論を倒幕へ動かす。倒幕派の藩と近づく', cost: () => 40, run: () => ({ hanron: 9, people: -1, moment: 1 }), art: 'radicalize', log: '藩校で尊王の論が熱を帯びた。' });
  cmd('moderate', '内政', '恭順を説く', 'Counsel loyalty', '恭', { desc: '藩論を佐幕へ動かす。倒幕の気運も少し鎮まる', cost: () => 40, run: () => ({ hanron: -9, people: 1, auth: 1, moment: -1.5 }), art: 'moderate', log: '重臣が若い藩士を諭し、藩論を鎮めた。' });

  cmd('recruit', '軍事', '徴兵', 'Raise troops', '徴', { desc: '選んだ自領で兵を募る', args: 'mysite', cost: () => 85, check: (S, a) => (a && S.control[a.site] !== S.faction ? no('自領を選んでください') : S.people < 15 ? no('民心が低く、誰も応じない') : a && S.unrest[a.site] ? no('まだ当藩に服していない土地') : a && S.garrison[a.site] >= cap(S, a.site) * 1.15 ? no('この土地では、これ以上集まらない') : yes), run: (S, a) => { const n = int(420 + SITE[a.site].income * 4 + S.people * 2); S.garrison[a.site] += n; return { people: -3, drill: -1.5 }; }, logf: (S, a) => `${SITE[a.site].name}で兵を募った。`, art: 'march' });
  cmd('drill', '軍事', '調練', 'Drill', '練', { desc: '練度を上げる。合戦での命中と士気が上がる', cost: () => 55, run: (S) => ({ drill: 7 + built(S, 'heiei') }), art: 'drill', log: '号令と太鼓に合わせ、隊列が動いた。' });
  const arm = (S, a) => a && R.armory(S).find((x) => x.k === a.k && x.i === a.i);
  cmd('arms', '軍事', '兵器購入', 'Buy arms', '銃', { desc: '小銃・大砲・ガトリング砲を買い、全軍に配る', args: 'arms', cost: (S, a) => (arm(S, a) || { cost: 0 }).cost, check: (S, a) => { const l = R.armory(S), x = arm(S, a); if (!a) return l.some((y) => !y.why) ? yes : no('いま買える新しい兵器がない'); return !x ? no('その兵器はない') : x.why ? no(x.why) : yes; }, run: (S, a) => { const x = arm(S, a); if (x.k === 'gatling') S.gatling = true; else S[x.k] = x.i; a.name = x.w.name; return { foreignDependency: x.w.home && x.w.home[S.faction] ? 1 : 4 }; }, logf: (S, a) => (a.k === 'gatling' ? 'ガトリング砲が届き、専用の一隊が組まれた。' : `全軍に${a.name}が行き渡った。`), art: 'british-arms' });
  cmd('move', '軍事', '兵を動かす', 'March', '移', { desc: '地続きの自領へ兵を送る', args: 'move', check: (S, a) => { if (!a) return mine(S).length > 1 ? yes : no('ほかに自領がない'); return S.control[a.from] === S.faction && S.control[a.to] === S.faction && R.joined(S, a.from).includes(a.to) && a.n > 0 && a.n <= S.garrison[a.from] ? yes : no('そこへは送れない'); }, run: (S, a) => { S.garrison[a.from] -= a.n; S.garrison[a.to] += a.n; return {}; }, logf: (S, a) => `${SITE[a.from].name}から${SITE[a.to].name}へ ${a.n.toLocaleString()}人を送った。`, art: 'march' });
  cmd('invade', '軍事', '出兵', 'Invade', '攻', { ap: 2, desc: '隣の拠点へ攻め入り、合戦を指揮する', args: 'invade', cost: () => 70, check: (S, a) => { const t = R.targets(S); if (!a) return S.sortie === S.turn ? no('出兵は月に一度まで') : t.length ? yes : no('攻め込める隣国がない'); if (S.sortie === S.turn) return no('出兵は月に一度まで'); if (!t.some((x) => x.from === a.from && x.to === a.to)) return no('そこへは攻め込めない'); return a.n >= 300 && a.n <= S.garrison[a.from] ? yes : no('兵は300人以上が必要'); }, run: () => ({}), art: 'march' });

  const foe = (S, a) => a && a.f !== S.faction && F[a.f] && a.f !== 'neutral' && alive(S, a.f);
  cmd('envoy', '外交', '使者', 'Send an envoy', '使', { desc: '進物を携えた使者を送り、友好を深める', args: 'faction', cost: () => 45, check: (S, a) => (a && !foe(S, a) ? no('相手がいない') : yes), run: (S, a) => { R.addRel(S, a.f, int(8 + pol(S) / 14 - (opposed(S, a.f, S.faction) ? 5 : 0))); return {}; }, logf: (S, a) => `${F[a.f].name}へ使者を送った（友好 ${S.rel[a.f]}）。`, art: 'moderate' });
  cmd('secret', '外交', '密約', 'Secret pact', '密', { desc: '互いに攻めない約束。友好40以上', args: 'faction', cost: () => 90, check: (S, a) => (!a ? yes : !foe(S, a) ? no('相手がいない') : S.pact[a.f] ? no('すでに約束がある') : S.rel[a.f] < 40 ? no('友好が40に届かない') : yes), run: (S, a) => { S.pact[a.f] = 1; R.addRel(S, a.f, 6); return { prestige: 1 }; }, logf: (S, a) => `${F[a.f].name}と密約を結んだ。`, art: 'moderate' });
  cmd('ally', '外交', '同盟', 'Alliance', '盟', { desc: '援軍と貢ぎ物を得る固い盟約。友好65以上・密約が先', args: 'faction', cost: () => 160, check: (S, a) => (!a ? yes : !foe(S, a) ? no('相手がいない') : S.pact[a.f] === 2 ? no('すでに同盟している') : S.pact[a.f] !== 1 ? no('先に密約を結ぶ') : S.rel[a.f] < 65 ? no('友好が65に届かない') : opposed(S, a.f, S.faction) && S.flags.boshin ? no('敵味方に分かれている') : yes), run: (S, a) => { S.pact[a.f] = 2; const c = camp(S, S.faction); return { prestige: 4, moment: c === 'tobaku' ? 4 : 0, auth: c === 'sabaku' ? 4 : 0 }; }, logf: (S, a) => `${F[a.f].name}と同盟を結んだ。`, art: 'moderate' });
  cmd('court', '外交', '朝廷工作', 'Work the Court', '朝', { desc: '公卿に近づき、朝議を動かす。80で隣国を「朝敵」にできる', cost: () => 85, run: (S) => ({ kyotoInfluence: 5 + int(R.postPower(S, 'kyoto') / 28), prestige: 1 }), art: 'radicalize', log: '御所の奥に、当藩の声が届いた。' });
  cmd('edict', '外交', '朝敵の勅', 'Imperial edict', '勅', { desc: '朝廷80以上。一つの藩を朝敵とし、攻める大義を得る', args: 'faction', cost: () => 120, check: (S, a) => (S.kyotoInfluence < 80 ? no('朝廷 80 が必要') : !a ? yes : !foe(S, a) ? no('相手がいない') : S.flags.choteki === a.f ? no('すでに朝敵') : yes), run: (S, a) => { S.flags.choteki = a.f; R.addRel(S, a.f, -45); S.pact[a.f] = 0; return { kyotoInfluence: -25 }; }, logf: (S, a) => `${F[a.f].name}を朝敵とする勅が下った。`, art: 'radicalize' });
  cmd('plot', '外交', '離反工作', 'Subversion', '謀', { desc: '密偵を放ち、敵の兵を散らし、拠点を寝返らせる', args: 'faction', cost: () => 95, check: (S, a) => (!S.post.spy ? no('密偵を任命する') : a && !foe(S, a) ? no('相手がいない') : yes),
    run: (S, a) => { const l = sitesOf(S, a.f), k = 0.3 + R.postPower(S, 'spy') / 210 + S.prestige / 500; a.hit = rnd(S) < k; R.addRel(S, a.f, a.hit ? -6 : -14); if (!a.hit) return { prestige: -3 }; const s = l.sort((x, y) => S.garrison[x.id] - S.garrison[y.id])[0]; a.site = s.id; if (l.length > 1 && rnd(S) < 0.34 && LINK[s.id].some((n) => S.control[n.id] === S.faction)) { a.flip = true; S.control[s.id] = S.faction; S.garrison[s.id] = int(S.garrison[s.id] * 0.6); } else l.forEach((x) => { S.garrison[x.id] = int(S.garrison[x.id] * 0.84); }); return {}; },
    logf: (S, a) => (!a.hit ? '工作は見破られ、密偵は命からがら戻った。' : a.flip ? `${SITE[a.site].name}が当藩に寝返った！` : `${F[a.f].name}の兵の一部が離散した。`), art: 'radicalize' });
  cmd('submit', '外交', '恭順勧告', 'Demand submission', '降', { desc: '力の差が大きい隣の小藩を、戦わずに従える', args: 'faction', cost: () => 60, check: (S, a) => { if (!a) return yes; if (!foe(S, a)) return no('相手がいない'); if (a.f === 'bakufu') return no('将軍家に恭順は迫れない'); if (!sitesOf(S, a.f).some((s) => LINK[s.id].some((n) => S.control[n.id] === S.faction))) return no('領地が接していない'); return R.submitOdds(S, a.f) > 0 ? yes : no('まだ力の差が足りない（兵が相手の3倍以上）'); }, run: (S, a) => { a.hit = rnd(S) < R.submitOdds(S, a.f); if (a.hit) { sitesOf(S, a.f).forEach((s) => { S.control[s.id] = S.faction; S.unrest[s.id] = 8; S.garrison[s.id] = int(S.garrison[s.id] * 0.5); }); S.pact[a.f] = 0; return { prestige: 5 }; } R.addRel(S, a.f, -12); return { prestige: -2 }; }, logf: (S, a) => (a.hit ? `${F[a.f].name}が恭順し、城を開いた。` : `${F[a.f].name}は勧告を退けた。`), art: 'moderate' });
  cmd('foreign', '外交', '異国と通じる', 'Foreign ties', '洋', { desc: '英国の武器商か仏国の軍事顧問を招く。外国依存が進む', args: 'foreign', cost: () => 95, run: (S, a) => (a.who === 'fr' ? { drill: 12, modern: 2, foreignDependency: 8, auth: 1 } : { modern: 7, foreignDependency: 8 }), logf: (S, a) => (a.who === 'fr' ? '仏国の軍事顧問が、練兵場で号令をかけた。' : '英国商人の船から、機械と図面が降ろされた。'), artf: (a) => (a && a.who === 'fr' ? 'french-advisors' : 'british-arms') });
  R.slots = (S, id) => B.SLOTS - S.build[id].length - S.works.filter((w) => w.site === id).length;
  R.joined = (S, from) => { const q = [from]; for (const a of q) LINK[a].forEach((n) => { if (S.control[n.id] === S.faction && !q.includes(n.id)) q.push(n.id); }); if (S.build[from].includes('zosen')) mine(S).forEach((s) => { if (s.sea && !q.includes(s.id)) q.push(s.id); }); return q.slice(1); };
  R.targets = (S) => { /* 攻め込める組。造船所があれば海に面したどこへでも */
    const o = []; mine(S).forEach((s) => { const l = new Map(LINK[s.id].map((n) => [n.id, n.sea])); l.forEach((sea, id) => { if (S.control[id] !== S.faction) o.push({ from: s.id, to: id, sea }); }); }); return o;
  };
  R.submitOdds = (S, f) => { const r = troopsOf(S, S.faction) / Math.max(1, troopsOf(S, f)); return r < 3 ? 0 : clamp((r - 2) * 0.13 + S.prestige / 260 + S.rel[f] / 400 - sitesOf(S, f).length * 0.06 - S.auth / 300 - mine(S).length * 0.02, 0.03, 0.85); };
  R.can = (S, id, a) => { const c = C[id]; if (!c) return no('命令がない'); if (S.over) return no('すでに幕は下りた'); if (S.ap < c.ap) return no('今月の行動力を使い切った'); const g = c.cost(S, a); if (S.gold < g) return no(`金が足りない（${g}両）`); return c.check(S, a); };
  R.run = (S, id, a = {}) => {
    const c = C[id], ok = R.can(S, id, a); if (!ok.ok) return ok;
    const cost = c.cost(S, a); const was = snap(S); S.ap -= c.ap; S.gold -= cost;
    apply(S, c.run(S, a) || {}); const text = c.logf ? c.logf(S, a) : c.log || '';
    if (text) log(S, text);
    return { ok: true, log: text, fx: R.fxText(S, delta(S, was)), art: c.artf ? c.artf(a) : c.art };
  };
  R.assign = (S, post, id) => { if (!B.POSTS[post]) return; Object.keys(S.post).forEach((k) => { if (S.post[k] === id) delete S.post[k]; }); if (id && S.roster.includes(id)) S.post[post] = id; else delete S.post[post]; };

  /* ---- 合戦の用意と後始末 ---- */
  const idx = (list, id) => list.findIndex((w) => w.id === id);
  R.force = (S, f, n) => { const me = f === S.faction, x = F[f]; return { f, name: x.name, color: x.color, crest: x.crest, troops: int(n), modern: modernOf(S, f), weapon: me ? S.weapon : bestArm(B.WEAPONS, f, S.year - 1, modernOf(S, f) - 4), art: me ? S.cannon : bestArm(B.CANNONS, f, S.year - 1, modernOf(S, f) - 4), gatling: me ? S.gatling : S.year >= 1868 && f === 'nagaoka', drill: me ? S.drill : clamp(28 + (S.year - 1853) * 1.8 + modernOf(S, f) * 0.25 + (['aizu', 'kuwana', 'shonai', 'satsuma', 'choshu'].includes(f) ? 12 : 0)), general: me ? S.post.general || null : null, corps: R.corpsOf(S, f), gen: me ? R.postPower(S, 'general') : 58 + (['satsuma', 'choshu', 'aizu', 'shonai', 'nagaoka'].includes(f) ? 12 : 0), cannon: 1 + (modernOf(S, f) >= 45 ? 1 : 0) + (me ? Math.min(1, built(S, 'hansharo')) : 0) }; };
  const sky = (S, m) => { const r = rnd(S), rain = m === 5 || m === 6 ? 0.45 : m <= 2 || m === 12 ? 0.3 : 0.2; return r < rain ? (m <= 2 || m === 12 ? 'snow' : 'rain') : r > 0.9 ? 'fog' : 'clear'; };
  R.cause = (S, f) => (f === 'neutral' ? null : S.flags.choteki === f ? '朝敵を討つ勅がある' : S.flags.boshin && opposed(S, f, S.faction) ? '戊辰の戦の敵味方' : (S.rel[f] || 0) <= -40 ? '積年の遺恨' : null);
  R.allyFor = (S, against, site) => R.others(S).filter((f) => S.pact[f.id] === 2 && f.id !== against && sitesOf(S, f.id).some((s) => s.id === site || LINK[s.id].some((n) => n.id === site || LINK[n.id].some((m) => m.id === site)))).sort((a, b) => troopsOf(S, b.id) - troopsOf(S, a.id))[0];
  R.invade = (S, a) => {
    const ok = R.can(S, 'invade', a); if (!ok.ok) return ok;
    const to = S.control[a.to], cause = R.cause(S, to); S.sortie = S.turn; S.ap -= 2; S.gold -= C.invade.cost(S, a);
    if (S.pact[to]) { S.pact[to] = 0; apply(S, { prestige: -12 }); R.others(S).forEach((f) => R.addRel(S, f.id, -8)); log(S, `${F[to].name}との約束を破って兵を出した。`, 'battle'); }
    if (to === 'neutral') { apply(S, { prestige: -18, people: -6 }); R.others(S).forEach((f) => R.addRel(S, f.id, -16)); } else { if (!cause) { const h = S.auth / 100; apply(S, { prestige: -int(5 + h * 9), people: -2 }); R.others(S).forEach((f) => R.addRel(S, f.id, -int(4 + h * 7))); } R.addRel(S, to, -35); }
    S.garrison[a.from] -= a.n; const al = R.allyFor(S, to, a.to);
    return { ok: true, spec: { kind: 'invade', from: a.from, site: a.to, field: SITE[a.to].field, title: `${SITE[a.to].name}の戦い`, atk: R.force(S, S.faction, a.n), def: Object.assign(R.force(S, to, S.garrison[a.to]), { fort: 1 }), me: 'atk', ally: al ? { f: al.id, troops: int(Math.min(1600, troopsOf(S, al.id) * 0.16)) } : null, weather: sky(S, S.month), night: false, spy: R.postPower(S, 'spy'), seed: int(rnd(S) * 1e9) } };
  };
  R.defendSpec = (S) => { const p = S.pending; if (!p) return null; const al = R.allyFor(S, p.f, p.to); return { kind: 'defend', from: p.from, site: p.to, field: SITE[p.to].field, title: `${SITE[p.to].name}の防衛`, atk: R.force(S, p.f, p.n), def: Object.assign(R.force(S, S.faction, S.garrison[p.to]), { fort: 1, daiba: S.build[p.to].includes('daiba') }), me: 'def', ally: al ? { f: al.id, troops: int(Math.min(1600, troopsOf(S, al.id) * 0.16)) } : null, weather: sky(S, S.month), night: rnd(S) < 0.18, spy: R.postPower(S, 'spy'), seed: int(rnd(S) * 1e9) }; };
  R.eventSpec = (S, e) => {
    const me = R.side(S, e), b = e.battle; if (!me) return null;
    const from = mine(S).slice().sort((x, y) => S.garrison[y.id] - S.garrison[x.id])[0], share = int(Math.min(b.size * 0.75, S.garrison[from.id] * 0.6));
    if (share < 300) return null;
    const mk = (k) => { const l = b[k]; if (!Array.isArray(l)) return { f: k === 'atk' ? 'foreign' : 'rebel', name: b.foe || '敵軍', color: b[k] === 'foreign' ? '#6f7f95' : '#8a5a44', crest: 'igeta', troops: b.size, modern: b[k] === 'foreign' ? 88 : 24, weapon: idx(B.WEAPONS, b[k] === 'foreign' ? 'enfield' : 'gewehr'), art: idx(B.CANNONS, b[k] === 'foreign' ? 'armstrong' : 'ozutsu'), drill: b[k] === 'foreign' ? 72 : 42, general: null, gen: 62, cannon: b[k] === 'foreign' ? 3 : 1, foreign: b[k] === 'foreign' }; const f = k === me ? S.faction : l.find((x) => alive(S, x)) || l[0]; return R.force(S, f, f === S.faction ? Math.max(share, int(b.size * 0.8)) : b.size); };
    const s = { kind: 'event', event: e.id, from: from.id, share, field: b.field, title: e.title, atk: mk('atk'), def: Object.assign(mk('def'), { fort: 1 }), me, ally: null, weather: { toba: 'snow', kozanji: 'snow', ooda: 'snow', ueno: 'rain', bonari: 'fog', satuei: 'rain', hatcho: 'fog' }[e.id] || 'clear', night: !!b.night, spy: R.postPower(S, 'spy'), big: !!b.big, seed: int(rnd(S) * 1e9) };
    s[me].label = `${F[S.faction].name}ほか`; return s;
  };
  R.quality = (x) => (0.7 + x.drill / 170) * (0.68 + B.WEAPONS[x.weapon].power * 0.3 + B.CANNONS[x.art || 0].power * 0.08 + (x.gatling ? 0.05 : 0)) * (0.88 + x.gen / 420);
  /* 決着を国へ返す。r={winner,loss:{atk,def}}（損害は0〜1の割合） */
  R.settle = (S, q, r) => {
    const win = r.winner === q.me, foeSide = q.me === 'atk' ? 'def' : 'atk', out = { win, lines: [] };
    const gain = (S.post.general ? 3 : 0); if (gain) S.exp[S.post.general] = (S.exp[S.post.general] || 0) + gain + (win ? 2 : 0);
    if (q.kind === 'event') { S.garrison[q.from] = Math.max(0, int(S.garrison[q.from] - q.share * r.loss[q.me])); out.lines.push(`損害 ${int(q.share * r.loss[q.me]).toLocaleString()}人`); }
    else if (q.kind === 'invade') {
      const left = int(q.atk.troops * (1 - r.loss.atk)), dleft = int(q.def.troops * (1 - r.loss.def));
      if (win) { const old = S.control[q.site]; retreat(S, q.site, old, dleft); S.control[q.site] = S.faction; S.garrison[q.site] = left; S.unrest[q.site] = 14; S.build[q.site] = S.build[q.site].filter(() => rnd(S) < 0.6); out.taken = q.site; if (!alive(S, old) && old !== 'neutral') { out.lines.push(`${F[old].name}は城を失い、降った`); S.pact[old] = 0; } } else { S.garrison[q.from] += left; S.garrison[q.site] = Math.max(200, dleft); }
      out.lines.push(`損害 ${(q.atk.troops - left).toLocaleString()}人`);
    } else {
      const left = int(q.def.troops * (1 - r.loss.def)), aleft = int(q.atk.troops * (1 - r.loss.atk));
      if (win) { S.garrison[q.site] = left; S.garrison[q.from] = (S.garrison[q.from] || 0) + aleft; } else { retreat(S, q.site, S.faction, left); S.works = S.works.filter((w) => w.site !== q.site); S.control[q.site] = q.atk.f; S.garrison[q.site] = aleft; out.lost = q.site; }
      S.truce[q.atk.f] = S.turn + (win ? 5 : 3); S.pending = null; out.lines.push(`損害 ${(q.def.troops - left).toLocaleString()}人`);
    }
    const c = camp(S, S.faction), fx = win ? { prestige: 6, people: 1, drill: 2 } : { prestige: -5, people: -3 };
    if (win && q[foeSide].f in F && opposed(S, q[foeSide].f, S.faction)) { if (c === 'tobaku') { fx.moment = 4; fx.auth = -4; } if (c === 'sabaku') { fx.auth = 4; fx.moment = -4; } }
    if (win) S.won++; R.plus.fought(S, win);
    const was = snap(S); apply(S, R.scaleFx(S, fx)); out.fx = R.fxText(S, delta(S, was));
    log(S, `${q.title}に${win ? '勝利した' : '敗れた'}。${out.lines.join('。')}。`, 'battle');
    if (!mine(S).length) S.over = 'fall';
    return out;
  };
  const retreat = (S, site, f, n) => { const to = LINK[site].map((x) => x.id).filter((x) => S.control[x] === f && x !== site)[0]; if (to) S.garrison[to] += int(n * 0.75); };

  /* ---- 月を進める ---- */
  R.UNIFY = Math.round(B.SITES.length * 0.7); /* 天下に号令するのに要る拠点の数 */
  R.endMonth = (S) => {
    if (S.over) return { over: S.over };
    const rep = { gold: 0, lines: [] }, d = R.diff(S), b = R.budget(S);
    S.gold += b.net; rep.budget = b;
    if (S.gold < 0) { S.gold = 0; R.addTroops(S, -troopsOf(S, S.faction) * 0.06); apply(S, { people: -3, prestige: -2 }); rep.lines.push('蔵が空になり、禄を払えぬ兵が去った'); }
    S.works.forEach((w) => { w.left--; }); S.works.filter((w) => w.left <= 0).forEach((w) => { if (S.control[w.site] === S.faction) { S.build[w.site].push(w.id); const t = `${SITE[w.site].name}に${B.BUILDINGS[w.id].name}が完成した`; rep.lines.push(t); log(S, t + '。', 'good'); } }); S.works = S.works.filter((w) => w.left > 0);
    mine(S).forEach((s) => S.build[s.id].forEach((id) => { const x = B.BUILDINGS[id].fx; S.modern = clamp(S.modern + (x.modern || 0)); S.people = clamp(S.people + (x.people || 0)); S.drill = clamp(S.drill + (x.drill || 0)); S.foreignDependency = clamp(S.foreignDependency + (x.foreign || 0)); if (x.troops) S.garrison[s.id] = Math.min(cap(S, s.id) * 1.8, S.garrison[s.id] + x.troops); }));
    Object.keys(S.unrest).forEach((id) => { if (S.control[id] !== S.faction || --S.unrest[id] <= 0) { delete S.unrest[id]; return; } if (rnd(S) < 0.09) { const n = int(S.garrison[id] * 0.2); S.garrison[id] -= n; const t = `${SITE[id].name}で一揆と残党が蜂起し、${n}人を失った`; rep.lines.push(t); log(S, t + '。', 'battle'); } });
    /* 役目 */
    if (S.post.kyoto) S.kyotoInfluence = clamp(S.kyotoInfluence + 0.6 + R.postPower(S, 'kyoto') / 70);
    Object.values(S.post).forEach((id) => { const l = level(S, id); S.exp[id] = (S.exp[id] || 0) + 1 + built(S, 'hanko') * 0.35; if (level(S, id) > l) { const t = `${PEOPLE[id].name}が Lv${level(S, id)} に育った`; rep.lines.push(t); log(S, t + '。', 'good'); } });
    /* 世の流れ */
    S.drill = clamp(S.drill - 0.6); S.kyotoInfluence = clamp(S.kyotoInfluence - 0.5 - Math.max(0, S.kyotoInfluence - 60) * 0.07); /* 高いほど早く冷める。留守居役を置いただけで禁裏を制さない */ S.people = clamp(S.people + (S.people > 62 ? -0.5 : S.people < 42 ? 0.3 : 0) - (S.hanron > 80 || S.hanron < 12 ? 0.25 : 0) - (S.foreignDependency > 60 ? 0.8 : 0) * d.badMul);
    if (S.year >= 1859) S.auth = clamp(S.auth - 0.12); S.moment = clamp(S.moment + (S.auth < 45 ? 0.3 : 0) + (S.year >= 1862 ? 0.12 : 0));
    R.others(S).forEach((f) => { const n = S.npc[f.id], x = f.id; n.modern = clamp(n.modern + (['satsuma', 'choshu', 'saga', 'fukui'].includes(x) ? 0.3 : 0.17) * d.foe, 0, 92); if (!['bakufu', 'aizu', 'kuwana', 'hikone', 'kishu', 'shonai'].includes(x)) n.hanron = clamp(n.hanron + (S.moment - S.auth) / 260, 0, 96);
      const r = S.rel[x], goal = R.baseRel(S, x, S.faction) + (S.pact[x] ? 30 : 0) - Math.max(0, mine(S).length - B.SITES.filter((s) => B.ownerAt(SCEN[S.scenario], s) === S.faction).length) * 5; S.rel[x] = clamp(r + clamp((goal - r) * 0.04, -2, 0.9), -100, 100); if (S.pact[x] && S.rel[x] < 15) { S.pact[x] = 0; const t = `${f.name}が当藩との約束を破棄した`; rep.lines.push(t); log(S, t + '。', 'battle'); } });
    Object.keys(S.rel).forEach((k) => { S.rel[k] = int(S.rel[k] * 10) / 10; });
    B.SITES.forEach((s) => { const o = S.control[s.id]; if (o === S.faction || o === 'neutral') return; const c = cap(S, s.id) * d.foe; if (S.garrison[s.id] < c) S.garrison[s.id] = int(Math.min(c, S.garrison[s.id] + s.income * 1.5 * d.foe)); });
    npcWars(S, rep); B.SITES.forEach((s) => { S.garrison[s.id] = Math.max(0, int(S.garrison[s.id])); });
    R.plus.month(S, rep);
    /* 民心 */
    if (S.people <= 0) { if (S.riot >= 1) S.over = 'collapse'; else { S.riot = 1; S.people = 18; apply(S, { prestige: -10 }); R.addTroops(S, -troopsOf(S, S.faction) * 0.2); const t = '御家騒動！ 一揆が城下に迫り、重臣が総入れ替えとなった。次は藩が倒れる'; rep.lines.push(t); log(S, t + '。', 'battle'); } } else if (S.people < 20 && rnd(S) < 0.25) { const g = Math.min(S.gold, 60); S.gold -= g; rep.lines.push(`一揆が起き、鎮めるのに${g}両かかった`); }
    /* 暦 */
    S.month++; S.turn++; if (S.month > 12) { S.month = 1; S.year++; }
    S.ap = R.apMax(S); S.cand = null;
    if (!mine(S).length) S.over = 'fall'; else if (mine(S).length >= R.UNIFY) S.over = 'unify'; else if (S.year > 1869 || (S.year === 1869 && S.month > 6)) S.over = 'end';
    if (!S.over) R.queueEvents(S);
    return rep;
  };
  const npcWars = (S, rep) => {
    const d = R.diff(S), war = !!S.flags.boshin;
    /* 当藩へ攻めてくるか */
    if (!S.pending && S.turn > 4) {
      const c = []; mine(S).forEach((s) => LINK[s.id].forEach((n) => { const o = S.control[n.id]; if (o === S.faction || o === 'neutral' || S.pact[o] || (S.truce[o] || 0) > S.turn) return; const foe = war && opposed(S, o, S.faction), r = S.rel[o]; if (!foe && r > -26) return; const send = S.garrison[n.id] * 0.72, w = send * R.quality(R.force(S, o, 1)) / Math.max(200, S.garrison[s.id] * R.quality(R.force(S, S.faction, 1)) * 1.15); if (w > (foe ? 0.62 : 0.9)) c.push({ from: n.id, to: s.id, f: o, n: int(send), w: Math.min(2, w) * (foe ? 1 : 0.3) }); }));
      const p = Math.min(0.45, c.reduce((n, x) => n + x.w * 0.11, 0)) * d.foe;
      if (c.length && rnd(S) < p) { const x = c.sort((a, b) => b.w - a.w)[Math.floor(rnd(S) * Math.min(3, c.length))]; S.pending = { from: x.from, to: x.to, f: x.f, n: x.n }; S.garrison[x.from] -= x.n; log(S, `${F[x.f].name}の軍勢 ${x.n.toLocaleString()}人が${SITE[x.to].name}へ迫っている！`, 'battle'); }
    }
    /* 諸藩どうし */
    if (!war) return;
    const l = B.EDGES.map(([a, b]) => [a, b]).filter(([a, b]) => { const x = S.control[a], y = S.control[b]; return x !== y && ![x, y].includes(S.faction) && ![x, y].includes('neutral') && opposed(S, x, y); });
    for (let i = 0; i < 3 && l.length; i++) {
      if (rnd(S) > 0.55) continue; let [a, b] = pick(S, l); const pw = (s) => S.garrison[s] * R.quality(R.force(S, S.control[s], 1)); if (camp(S, S.control[a]) !== 'tobaku') [a, b] = [b, a]; if (pw(a) < pw(b) * 0.7) [a, b] = [b, a];
      if (S.control[a] === S.control[b]) continue; const send = S.garrison[a] * 0.7, x = pw(a) * 0.7 * (camp(S, S.control[a]) === 'tobaku' ? 1.15 + S.moment / 400 : 0.9) * (0.75 + rnd(S) * 0.5), y = pw(b) * 1.12, A = F[S.control[a]], D = F[S.control[b]];
      if (x > y) { S.garrison[a] = int(S.garrison[a] - send); retreat(S, b, D.id, S.garrison[b] * 0.4); S.control[b] = A.id; S.garrison[b] = int(send * 0.68); const t = `${A.name}が${D.name}の${SITE[b].name}を落とした`; rep.lines.push(t); log(S, t + '。', 'battle'); } else { S.garrison[a] = int(S.garrison[a] - send * 0.32); S.garrison[b] = int(S.garrison[b] * 0.86); log(S, `${D.name}が${SITE[b].name}で${A.name}を退けた。`, 'battle'); }
    }
  };
  /* 迎え撃たずに城を明け渡す */
  R.yieldSite = (S) => { const p = S.pending; if (!p) return; const q = { kind: 'defend', site: p.to, from: p.from, title: `${SITE[p.to].name}の明け渡し`, atk: { f: p.f, troops: p.n }, def: { f: S.faction, troops: S.garrison[p.to] }, me: 'def' }; return R.settle(S, q, { winner: 'atk', loss: { atk: 0, def: 0 } }); };

  /* ---- 結末 ---- */
  R.ENDINGS = [
    { id: 'fall', test: (S) => S.over === 'fall', title: '落城', en: 'The Castle Falls', body: '最後の城が落ち、藩の旗は降ろされた。語り継ぐ者だけが、山の向こうへ去っていく。', art: 'battlefields/aizu-war' },
    { id: 'collapse', test: (S) => S.over === 'collapse', title: '政権瓦解', en: 'Collapse of the Domain', body: '民心を失い、藩は内側から崩れ落ちた。もはや政局を語る力は残っていない。', art: 'battlefields/kinmon' },
    { id: 'unify', test: (S) => S.over === 'unify', title: '天下に号令す', en: 'Master of the Realm', body: '日本の大半が、この藩の旗のもとに集まった。幕末の動乱は、この手で収束する。', art: 'battlefields/ueno' },
    { id: 'foreign', test: (S) => S.foreignDependency >= 75, title: '外国従属の代償', en: 'Price of Foreign Dependence', body: '列強への依存が国の背骨を蝕んだ。開国の利は、独立の誇りと引き換えになった。', art: 'battlefields/shimonoseki' },
    { id: 'kogi', test: (S) => S.flags.taisei === 'support' && !S.flags.boshin && S.prestige >= 40, title: '公議の国', en: 'A Nation of Councils', body: '内戦は起こらなかった。諸侯と志士が一つの広間に集い、言葉で国の形を決めていく。龍馬が夢見た朝が来た。', art: 'battlefields/kinmon' },
    { id: 'ezo', test: (S) => ['bakufu', 'aizu', 'kuwana', 'shonai'].includes(S.faction) && S.flags.boshin && S.control.ezo === S.faction && S.flags.alt_hakodate, title: '蝦夷の夢', en: 'The Republic in the North', body: '五稜郭に掲げた旗は、ついに降ろされなかった。北の大地に、もう一つの国が生まれる。', art: 'battlefields/hakodate' },
    { id: 'guard', test: (S) => camp(S, S.faction) === 'sabaku' && S.auth >= 35 && S.prestige >= 45, title: '幕藩体制の守護者', en: 'Guardian of the Shogunate', body: '佐幕の志を貫き、旧き秩序を守り抜いた。変わらぬこともまた、一つの答えである。', art: 'battlefields/ueno' },
    { id: 'restore', test: (S) => camp(S, S.faction) === 'tobaku' && S.auth <= 24 && S.prestige >= 45 && (mine(S).length >= 4 || S.won >= 3), title: '王政復古の立役者', en: 'Architect of the Restoration', body: '倒幕の旗のもと、諸藩をまとめ上げた。新しい時代は、この手で切り開かれた。', art: 'battlefields/toba' },
    { id: 'court', test: (S) => S.kyotoInfluence >= 85, title: '禁裏を制する者', en: 'Master of the Imperial Court', body: '朝廷内で並ぶ者なき信を得た。もはや政局の帰趨は、この藩の一存で動く。', art: 'battlefields/kinmon' },
    { id: 'great', test: (S) => mine(S).length >= 14, title: '天下の大藩', en: 'The Dominant Power', body: '東に西に版図を広げ、列藩の首座に就いた。新政府も、この藩の声を無視できない。', art: 'battlefields/campaign' },
    { id: 'tech', test: (S) => S.modern >= 85 && S.people >= 45, title: '近代の先駆け', en: 'Pioneer of Modernity', body: '煙を上げる工場、港に並ぶ蒸気船。この藩が育てた技と人が、次の時代の礎となる。', art: 'battlefields/shimonoseki' },
    { id: 'edge', test: (S) => S.prestige < 25, title: '辺境残存', en: 'A Domain on the Edge', body: 'かつての勢いは失われ、領地を守り抜くのが精一杯だった。それでも藩は生き延びた。', art: 'battlefields/bonari' },
    { id: 'base', test: () => true, title: '新時代への礎', en: 'A Foundation for a New Era', body: '激動の幕末を越え、新しい時代への礎を築いた。歴史はまだ、この先も続く。', art: 'battlefields/hakodate' },
  ];
  R.ending = (S) => R.ENDINGS.find((e) => e.test(S));
  R.score = (S) => int(mine(S).length * 60 + S.prestige * 6 + S.people * 4 + S.modern * 4 + S.won * 40 + Object.values(S.pact).filter((x) => x === 2).length * 50 + (100 - S.foreignDependency) * 2);

  /* ---- 記録の検疫。壊れた記録・よその形は直すか捨てる。旧版（v1）は新しい形へ移す ---- */
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d), str = (v, ok, d) => (typeof v === 'string' && ok(v) ? v : d);
  R.parse = (x) => {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    if (!(typeof x.faction === 'string' && has(F, x.faction) && F[x.faction].play)) return null;
    const S = R.newGame({ scenario: str(x.scenario, (v) => B.SCENARIOS.some((s) => s.id === v), 'blackships'), faction: x.faction, difficulty: str(x.difficulty, (v) => B.DIFFICULTIES.some((d) => d.id === v), 'normal'), seed: num(x.seed, 1, 4294967295, 7) }), v1 = x.v !== 2;
    S.year = int(num(x.year, 1853, 1869, S.year)); S.month = int(num(x.month, 1, 12, S.month)); S.turn = int(num(x.turn, 1, 999, 1));
    ['modern', 'prestige', 'people', 'hanron', 'kyotoInfluence', 'foreignDependency'].forEach((k) => { S[k] = num(x[k], 0, 100, S[k]); }); S.gold = int(num(x.gold, 0, 99999, S.gold)); S.queue = []; S.log = []; S.seen = {};
    const ctl = x.control; if (ctl && typeof ctl === 'object') B.SITES.forEach((s) => { const o = has(ctl, s.id) ? ctl[s.id] : null; if (typeof o === 'string' && has(F, o)) S.control[s.id] = o; });
    /* 拠点が37だった頃の記録。足した拠点は、はじめの持ち主のまま現れる。宇都宮だけは当時、幕府の持ち物として記録されている */
    if (ctl && typeof ctl === 'object' && !has(ctl, 'matsumae') && ctl.utsunomiya === 'bakufu' && S.faction !== 'bakufu') S.control.utsunomiya = 'utsunomiya';
    if (!mine(S).length) S.control[F[S.faction].seat] = S.faction;
    if (v1) { /* 旧版: 兵は総数だけ。持っていた拠点へ割り振る */
      const n = num(x.troops, 0, 200000, troopsOf(S, S.faction)), l = mine(S), sum = l.reduce((a, s) => a + s.income, 0); l.forEach((s) => { S.garrison[s.id] = Math.max(300, int(n * s.income / sum)); });
      /* 登用した人物も連れてくる。14人を超える分は腕の立つ者から。他藩の藩主は、いまの規則では召し抱えられない */
      const top = (p) => Math.max(...PEOPLE[p].stats), old = (Array.isArray(x.roster) ? x.roster : []).filter((p) => typeof p === 'string' && has(PEOPLE, p) && !(B.LORDS.includes(p) && B.HOME[PEOPLE[p].faction] !== S.faction));
      S.roster = [...new Set([...S.roster, ...old.sort((a, b) => top(b) - top(a))])].slice(0, 14);
      const yrs = S.year - 1853; S.auth = clamp(78 - yrs * 3.4); S.moment = clamp(8 + yrs * 4.6); if (S.year >= 1868) S.flags.boshin = true;
      Object.keys(S.npc).forEach((f) => { S.npc[f].modern = clamp(F[f].start.modern + yrs * 1.8); });
      B.EVENTS.forEach((e) => { if (e.y < S.year || (e.y === S.year && e.m < S.month)) S.seen[e.id] = 'past'; });
      R.plus.parse(S, x, num); S.ap = R.apMax(S); log(S, '以前の記録を、新しい政局へ引き継いだ。', 'event'); R.queueEvents(S); return S;
    }
    ['auth', 'moment', 'drill'].forEach((k) => { S[k] = num(x[k], 0, 100, S[k]); }); S.weapon = int(num(x.weapon, 0, B.WEAPONS.length - 1, 0)); S.cannon = int(num(x.cannon, 0, B.CANNONS.length - 1, 0)); S.gatling = x.gatling === true; S.won = int(num(x.won, 0, 999, 0)); S.riot = int(num(x.riot, 0, 1, 0));
    const O = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), A = (v) => (Array.isArray(v) ? v : []);
    B.SITES.forEach((s) => { S.garrison[s.id] = int(num(O(x.garrison)[s.id], 0, 99999, S.garrison[s.id])); S.build[s.id] = [...new Set(A(O(x.build)[s.id]).filter((b) => typeof b === 'string' && has(B.BUILDINGS, b)))].slice(0, B.SLOTS); });
    S.sortie = int(num(x.sortie, 0, 9999, 0)); S.unrest = {}; Object.entries(O(x.unrest)).forEach(([k, v]) => { if (has(SITE, k) && S.control[k] === S.faction) S.unrest[k] = int(num(v, 1, 24, 6)); });
    S.works = A(x.works).filter((w) => w && has(SITE, w.site) && has(B.BUILDINGS, w.id) && S.control[w.site] === S.faction).map((w) => ({ site: w.site, id: w.id, left: int(num(w.left, 1, 12, 3)) })).slice(0, 40);
    S.roster = [...new Set(A(x.roster).filter((p) => typeof p === 'string' && has(PEOPLE, p)))].slice(0, 14); S.gone = A(x.gone).filter((p) => typeof p === 'string' && has(PEOPLE, p)).slice(0, 400); S.post = {}; Object.keys(B.POSTS).forEach((k) => { const id = O(x.post)[k]; if (S.roster.includes(id)) S.post[k] = id; }); S.exp = {}; S.roster.forEach((p) => { S.exp[p] = num(O(x.exp)[p], 0, 999, 0); });
    Object.keys(S.rel).forEach((f) => { S.rel[f] = num(O(x.rel)[f], -100, 100, S.rel[f]); S.pact[f] = int(num(O(x.pact)[f], 0, 2, 0)); const n = O(O(x.npc)[f]); S.npc[f] = { modern: num(n.modern, 0, 100, S.npc[f].modern), hanron: num(n.hanron, 0, 100, S.npc[f].hanron) }; const t = O(x.truce)[f]; if (typeof t === 'number') S.truce[f] = int(num(t, 0, 9999, 0)); });
    S.flags = {}; const FL = { blackships: 1, treaty: 1, purge: 1, namamugi: 1, ikedaya: 1, choshu1: 1, satcho: 1, taisei: 1, edo: 1 }; Object.entries(O(x.flags)).forEach(([k, v]) => { if (k === 'boshin') S.flags.boshin = v === true; else if (k === 'choteki') { if (typeof v === 'string' && has(F, v)) S.flags.choteki = v; } else if (FL[k] && /^[a-z]{2,12}$/.test(String(v))) S.flags[k] = v; else if (/^alt_[a-z-]+$/.test(k) && v === true) S.flags[k] = true; });
    B.EVENTS.forEach((e) => { const v = O(x.seen)[e.id]; if (typeof v === 'string') S.seen[e.id] = v === 'past' || v === 'alt' || e.opts.some((o) => o.label === v) ? v : 'past'; });
    S.queue = [...new Set(A(x.queue).filter((id) => typeof id === 'string' && has(B.eventById, id) && !S.seen[id]))];
    const p = x.pending; S.pending = p && has(SITE, p.from) && has(SITE, p.to) && S.control[p.to] === S.faction && typeof p.f === 'string' && has(F, p.f) ? { from: p.from, to: p.to, f: p.f, n: int(num(p.n, 200, 99999, 1500)) } : null;
    S.log = A(x.log).filter((l) => l && typeof l.t === 'string').slice(0, 60).map((l) => ({ y: int(num(l.y, 1853, 1869, S.year)), m: int(num(l.m, 1, 12, S.month)), t: l.t.slice(0, 160), k: ['event', 'battle', 'good'].includes(l.k) ? l.k : '' }));
    S.over = ['fall', 'collapse', 'unify', 'end'].includes(x.over) ? x.over : null; S.selected = str(x.selected, (v) => has(SITE, v), F[S.faction].seat); S.ap = int(num(x.ap, 0, 6, R.apMax(S))); S.cand = A(x.cand).filter((c) => typeof c === 'string' && has(PEOPLE, c)).slice(0, 3); if (!S.cand.length) S.cand = null;
    R.plus.parse(S, x, num); return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
