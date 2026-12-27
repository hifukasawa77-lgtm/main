/* 志士編の斬り合いの規則。画面には触らない（絵は bakumatsu-duel-view.js）。
 * 三つの手：斬る ＞ 突く ＞ 受け流す ＞ 斬る。相手は次の手を先に決めていて、その気配だけが見える。
 * 気配は外れることがある（読みの確かさ）。「見切る」と、次の気配はほとんど外れない。
 * 気が3つたまると奥義。奥義は受け流せば半分、見切れば全部かわせる。命までは取らない作りで、残酷な描写はしない。 */
(function (root) {
  'use strict';
  const MOVES = {
    slash: { name: '斬る', en: 'Slash', beats: 'thrust', sign: '刀を大きく振りかぶった', tell: '斬ってきそう' },
    thrust: { name: '突く', en: 'Thrust', beats: 'parry', sign: '切っ先がまっすぐこちらを向いた', tell: '突いてきそう' },
    parry: { name: '受け流す', en: 'Parry', beats: 'slash', sign: '刀を立て、腰を落とした', tell: '受け流す構え' },
    focus: { name: '見切る', en: 'Read', beats: null },
    art: { name: '奥義', en: 'Secret art', beats: null, sign: '全身に気が満ちた', tell: '奥義が来る' }
  };
  const RPS = ['slash', 'thrust', 'parry'];
  /* 種類ごとの約束。real＝体力がそのまま減る。竹刀の手合わせと練習は、体力とは別の「持ちこたえ」で競う */
  const KINDS = {
    threat: { name: '斬り合い', real: true, place: 'yugure' }, challenge: { name: '果たし合い', real: true, place: 'chikurin' },
    ambush: { name: '夜の襲撃', real: true, place: 'yoru' }, match: { name: '手合わせ', real: false, place: 'yugure' }, practice: { name: '稽古', real: false, place: 'yugure' }
  };
  const HABITS = { 脅迫: [5, 3, 2], 威圧: [5, 2, 3], 理論: [2, 3, 5], 本音: [3, 5, 2], 賄賂: [1, 1, 1] };   // 斬る・突く・受け流す の出やすさ
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), int = Math.round;
  const counter = (m) => RPS.find((k) => MOVES[k].beats === m);
  const readRate = (d) => { const r = 0.56 + (d.me.sword - d.foe.sword) * 0.005 + (d.level === 'easy' ? 0.12 : d.level === 'hard' ? -0.05 : 0); return clamp(d.sure ? r + 0.3 : r, 0.42, 0.95); };

  function plan(d, rng) {   // 相手の次の手を決め、気配を見せる
    if (d.foeKi >= 3) { d.next = d.sign = 'art'; d.sure = true; return; }
    const w = (HABITS[d.foe.habit] || HABITS['賄賂']).slice(); if (d.run >= 2) w[RPS.indexOf(d.last)] = 0;   // 同じ手は続けて2度まで
    let x = rng() * w.reduce((a, b) => a + b, 0), i = 0; while (i < 2 && (x -= w[i]) >= 0) i++;
    d.next = RPS[i];
    d.sign = rng() < readRate(d) ? d.next : RPS.filter((k) => k !== d.next)[rng() < 0.5 ? 0 : 1];
  }
  function create(o, rng = Math.random) {
    const K = KINDS[o.kind]; if (!K) throw Error('斬り合いの種類が不正です。');
    const stat = (v) => clamp(int(Number(v) || 0), 0, 100), d = {
      version: 2, kind: o.kind, targetId: o.targetId || null, level: ['easy', 'normal', 'hard'].includes(o.level) ? o.level : 'normal',
      me: { sword: stat(o.me.sword), military: stat(o.me.military) }, foe: { name: String(o.foe.name), sword: stat(o.foe.sword), military: stat(o.foe.military), habit: HABITS[o.foe.habit] ? o.foe.habit : '賄賂' },
      hp: K.real ? clamp(int(o.hp), 1, 100) : 100, foeHp: 100, foeMax: 100, ki: 0, foeKi: 0, next: 'slash', sign: 'slash', sure: false, last: '', run: 0, round: 1, over: null
    };
    if (o.foe.hp) d.foeHp = d.foeMax = clamp(int(o.foe.hp), 20, 100);
    plan(d, rng); return d;
  }
  const power = (a) => 12 + a.sword * 0.13 + a.military * 0.03;
  /* 1合ぶん。何が起きたかを返す（画面はこれを絵にする） */
  function strike(d, move, rng = Math.random) {
    if (!d || d.over) return { ok: false, message: '斬り合いは終わっています。' };
    if (!Object.hasOwn(MOVES, move)) return { ok: false, message: '手を選んでください。' };
    if (move === 'art' && d.ki < 3) return { ok: false, message: '奥義には、気が3つ要ります。' };
    const foe = d.next, wob = () => int(rng() * 4), soft = d.level === 'easy' ? 0.85 : d.level === 'hard' ? 1.3 : 1.15;
    const mine = () => power(d.me) + wob(), his = () => (power(d.foe) + wob()) * soft; let give = 0, take = 0, out = 'draw', text = '';
    if (move === 'focus') {
      out = 'focus'; if (foe === 'slash' || foe === 'thrust') { take = his() * 0.55; text = `${d.foe.name}の${MOVES[foe].name}を、紙一重で外した。次の手が見える。`; } else text = foe === 'art' ? '奥義の太刀筋を見切り、身をかわした！' : '間合いを取り、相手の呼吸を読んだ。次の手が見える。';
    } else if (move === 'art') {
      if (foe === 'art') { give = mine() * 1.3; take = his() * 1.3; out = 'both'; text = '奥義と奥義がぶつかった！'; }
      else { give = mine() * (foe === 'parry' ? 1.1 : 1.7); out = 'art'; text = foe === 'parry' ? '奥義が、受けの上から押し切った！' : '奥義が決まった！'; }
    } else if (foe === 'art') { take = his() * (move === 'parry' ? 0.85 : 1.8); if (move === 'parry') { out = 'guard'; text = '奥義を受け流したが、しびれが残る。'; } else { give = mine() * 0.6; out = 'lose'; text = `${d.foe.name}の奥義をまともに受けた！`; } }
    else if (move === foe) { if (move === 'parry') text = '互いに受けの構え。にらみ合いが続く。'; else { const push = d.me.military + rng() * 60 > d.foe.military + 30; if (push) give = 5 + wob(); else take = 5 + wob(); text = push ? '鍔ぜり合いを押し勝った。' : '鍔ぜり合いに押された。'; } }
    else if (MOVES[move].beats === foe) { give = mine() * 0.82; out = 'win'; text = move === 'parry' ? '受け流して、返す刀が入った！' : move === 'thrust' ? '受けの隙を突いた！' : '突きをかいくぐり、斬り込んだ！'; }
    else { take = his(); out = 'lose'; text = `${d.foe.name}の${{ slash: '斬り', thrust: '突き', parry: '受け流し' }[foe]}が入った。`; }
    give = Math.min(d.foeHp, int(give)); take = Math.min(d.hp, int(take)); d.foeHp -= give; d.hp -= take;
    d.ki = move === 'art' ? 0 : Math.min(3, d.ki + (out === 'win' || out === 'focus' || (out === 'draw' && move === 'parry') ? 1 : 0));
    d.foeKi = foe === 'art' ? 0 : Math.min(3, d.foeKi + (out === 'lose' || (d.round % 3 === 0) ? 1 : 0));
    d.run = foe === d.last ? d.run + 1 : 1; d.last = foe; d.round++;
    if (d.foeHp <= 0) d.over = 'win'; else if (d.hp <= 0) d.over = 'lose'; else if (d.round > 30) d.over = d.hp >= d.foeHp ? 'win' : 'lose';
    d.sure = move === 'focus'; if (!d.over) plan(d, rng);
    return { ok: true, move, foe, out, give, take, text };
  }
  /* 気配に対するおすすめの手（「易しい」では画面にも印を出す） */
  const advise = (d) => d.sign === 'art' ? (d.ki >= 3 ? 'art' : 'focus') : d.ki >= 3 ? 'art' : counter(d.sign);
  const reading = (d) => d.sign === 'art' ? 1 : readRate(d);
  /* 記録は信用せず、値域を見てから使う。旧版（stance・enemyHp）は、いまの形へ移す */
  function revive(v, make) {
    if (!v || typeof v !== 'object') throw Error('戦闘データが不正です。');
    if (v.version !== 2) { const hp = Number.isInteger(v.enemyHp) && v.enemyHp >= 1 && v.enemyHp <= 100 ? v.enemyHp : null; if (!hp) throw Error('戦闘データが不正です。'); const d = make(); d.foeHp = hp; return d; }
    const n = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, st = (o) => o && n(o.sword, 0, 100) && n(o.military, 0, 100);
    if (!KINDS[v.kind] || !Object.hasOwn(KINDS, v.kind) || !st(v.me) || !st(v.foe) || typeof v.foe.name !== 'string' || !v.foe.name || v.foe.name.length > 40 || !n(v.hp, 1, 100) || !n(v.foeMax, 20, 100) || !n(v.foeHp, 1, v.foeMax) || !n(v.ki, 0, 3) || !n(v.foeKi, 0, 3) || !n(v.round, 1, 31) || !n(v.run, 0, 9) || v.over !== null
      || !['easy', 'normal', 'hard'].includes(v.level) || ![...RPS, 'art'].includes(v.next) || ![...RPS, 'art'].includes(v.sign) || !['', ...RPS, 'art'].includes(v.last) || typeof v.sure !== 'boolean' || !(v.targetId === null || typeof v.targetId === 'string')) throw Error('戦闘データが不正です。');
    return { version: 2, kind: v.kind, targetId: v.targetId, level: v.level, me: { sword: v.me.sword, military: v.me.military }, foe: { name: v.foe.name, sword: v.foe.sword, military: v.foe.military, habit: Object.hasOwn(HABITS, v.foe.habit) ? v.foe.habit : '賄賂' }, hp: v.hp, foeHp: v.foeHp, foeMax: v.foeMax, ki: v.ki, foeKi: v.foeKi, next: v.next, sign: v.sign, sure: v.sure, last: v.last, run: v.run, round: v.round, over: null };
  }
  const api = { MOVES, RPS, KINDS, HABITS, create, strike, advise, reading, counter, revive };
  root.BakumatsuDuel = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
