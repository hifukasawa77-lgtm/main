/*
 * AI麻雀 打ち手の頭脳（DOM に触らない）
 * 使うのは「その席から見える牌」だけ。山・他家の手牌・裏ドラは一切見ない（検査 verify-mahjong が見張る）。
 */
(function (root) {
  'use strict';
  const MJ = root.MJ || require('./core.js');
  const { ty, counts, shanten, waits, isYao, isHonor, suit, num, doraOf } = MJ;
  // 性格: call=鳴きやすさ / guard=守りの重さ / greed=打点の重さ / dama=ダマに構える割合
  const PERSONA = {
    speed: { call: 1.35, guard: .85, greed: .7 },
    guard: { call: .7, guard: 1.6, greed: .9 },
    value: { call: .45, guard: .95, greed: 1.7 },
    even: { call: 1, guard: 1.1, greed: 1 },
  };
  const LEVEL = { easy: { noise: 34, guard: 0, call: .25 }, normal: { noise: 5, guard: .75, call: .9 }, hard: { noise: 0, guard: 1, call: 1 } };

  /** 席 p から見えている枚数（自分の手・全員の副露と河・ドラ表示） */
  function visible(S, p) {
    const c = counts(S.hands[p].map(ty));
    for (const r of S.rivers) for (const x of r) if (!x.called) c[ty(x.id)]++;
    for (const ms of S.melds) for (const m of ms) for (const id of m.ids) c[ty(id)]++;
    for (const id of MJ.doraTiles(S)) c[ty(id)]++;
    return c;
  }
  const yakuhai = (S, p, t) => t >= 31 || t === MJ.seatWind(S, p) || t === MJ.roundWind(S);
  const doraValue = (S, id) => MJ.doraTiles(S).filter(d => doraOf(ty(d)) === ty(id)).length + (S.red && MJ.RED.includes(id) ? 1 : 0);

  /* 鳴いた手は「役のある道」だけで進み具合を測る。道に使えない牌は無いものとして数える */
  function roads(S, p, c, melds) {
    if (melds.every(m => m.type === 'ankan')) return [() => true];
    const r = [], kinds = melds.map(m => m.ids.map(ty)), pungs = melds.filter(m => m.type !== 'chi');
    if (pungs.some(m => yakuhai(S, p, ty(m.ids[0]))) || c.some((n, t) => n >= 3 && yakuhai(S, p, t))) r.push(() => true);
    if (kinds.every(k => !k.some(isYao))) r.push(t => !isYao(t));
    const s = new Set(kinds.flat().filter(t => t < 27).map(suit)); if (s.size <= 1) for (const k of s.size ? s : [0, 1, 2]) r.push(t => isHonor(t) || suit(t) === k);
    return r;
  }
  function progress(S, p, c, melds) {
    let best = null;
    for (const ok of roads(S, p, c, melds)) { const d = c.map((n, t) => ok(t) ? n : 0), s = MJ.shanten(d, melds.length); if (!best || s < best.s) best = { s, d, ok }; }
    return best || { s: 8, d: c, ok: () => false };
  }
  /** 受け入れ（引くと1つ進む牌）と残り枚数 */
  function accept(c, melds, s, seen, ok = () => true) {
    const list = []; let n = 0;
    for (let t = 0; t < 34; t++) { const rest = 4 - seen[t]; if (rest <= 0 || !ok(t)) continue; c[t]++; if (shanten(c, melds) < s) { list.push({ t, n: rest }); n += rest; } c[t]--; }
    return { list, n };
  }

  /* ── 危険度 ── */
  function threats(S, p) {
    const r = [];
    for (let q = 0; q < S.n; q++) if (q !== p) {
      if (S.riichi[q]) r.push({ q, w: q === S.dealer ? 1.35 : 1 });
      else { const open = S.melds[q].filter(m => m.type !== 'ankan').length; if (open >= 3 || (open === 2 && MJ.left(S) < 34)) r.push({ q, w: open >= 3 ? .62 : .38 }); }
    }
    return r;
  }
  /** 種類 t を捨てたときの放銃しやすさ 0（安全）〜15 */
  function danger(S, p, t, q, seen) {
    const safe = u => S.rivers[q].some(x => ty(x.id) === u) || S.safe[q].includes(u);
    if (safe(t)) return 0;
    if (isHonor(t)) { const rest = 4 - seen[t]; return rest <= 0 ? .3 : rest === 1 ? 1.4 : (yakuhai(S, q, t) ? 6 : 4) + rest; }
    const v = num(t), lo = v > 3 ? safe(t - 3) : true, hi = v < 7 ? safe(t + 3) : true;
    // 壁: 隣が4枚見えていれば、その側の両面は組めない
    const wallLo = v > 3 && (seen[t - 1] >= 4 || seen[t - 2] >= 4), wallHi = v < 7 && (seen[t + 1] >= 4 || seen[t + 2] >= 4);
    const open = (v > 3 && !lo && !wallLo ? 1 : 0) + (v < 7 && !hi && !wallHi ? 1 : 0);
    const base = v === 1 || v === 9 ? 1.6 : v === 2 || v === 8 ? 2.6 : 3.4;
    return base + open * (v >= 4 && v <= 6 ? 5 : v === 1 || v === 9 ? 4.6 : 6);
  }
  function risk(S, p, t, seen, th = threats(S, p)) { return th.reduce((s, x) => s + danger(S, p, t, x.q, seen) * x.w, 0); }

  /** 捨てられる牌を全部採点する。人への助言と講評も同じ関数を使う */
  function rate(S, p, persona = PERSONA.even, level = LEVEL.hard, only = null) {
    const h = S.hands[p], melds = S.melds[p], c = counts(h.map(ty)), seen = visible(S, p), th = threats(S, p), out = [], done = new Set();
    const ids = only || MJ.legal(S).discards;
    // 同じ種類なら赤でない方・いま引いた方を捨てる
    const order = ids.slice().sort((a, b) => (S.red ? MJ.RED.includes(a) - MJ.RED.includes(b) : 0) || (b === S.drawn) - (a === S.drawn));
    for (const id of order) {
      const t = ty(id); if (done.has(t)) continue; done.add(t); c[t]--;
      const pr = progress(S, p, c, melds), used = MJ.meldUsed(S, p), ac = accept(pr.d, melds.length, pr.s, seen, pr.ok), rk = risk(S, p, t, seen, th);
      const w = pr.s === 0 ? ac.list.filter(x => c[x.t] + used[x.t] < 4) : [];
      c[t]++;
      let v = -pr.s * 100 + ac.n * (pr.s === 0 ? 2.4 : 1.25);
      v -= doraValue(S, id) * 11 * persona.greed;
      // 孤立牌の軽い順: 客風 → 端 → 中張。役牌は重なりを少し待つ
      if (c[t] === 1) v += isHonor(t) ? (yakuhai(S, p, t) ? 1.5 : 4) : num(t) === 1 || num(t) === 9 ? 2 : num(t) === 2 || num(t) === 8 ? .8 : 0;
      if (persona.greed > 1.2 && pr.s >= 2) { const k = [0, 1, 2].map(s => h.filter(i => ty(i) < 27 && suit(ty(i)) === s).length), main = k.indexOf(Math.max(...k)); if (k[main] >= 7 && t < 27 && suit(t) !== main) v += 7; }
      // 押し引き: 遠い手ほど危険牌を嫌う
      const push = pr.s === 0 ? 1.6 : pr.s === 1 ? 5 : 20; v -= rk * push * persona.guard * level.guard;
      out.push({ id, t, s: pr.s, n: ac.n, list: ac.list, waits: w, risk: rk, v });
    }
    return out.sort((a, b) => b.v - a.v);
  }
  const jitter = (rng, L) => (rng() - .5) * 2 * L.noise;

  /** 手番の決定 */
  function decide(S, p, persona, level, rng = Math.random) {
    const L = MJ.legal(S), P = PERSONA[persona] || PERSONA.even, V = LEVEL[level] || LEVEL.normal;
    if (L.tsumo) return { type: 'tsumo' };
    if (L.kyushu && MJ.shanten(counts(S.hands[p].map(ty))) >= 4) return { type: 'kyushu' };
    const th = threats(S, p), before = progress(S, p, counts(S.hands[p].map(ty)), S.melds[p]).s;
    if (level !== 'easy' && (!th.length || before <= 0)) {
      for (const t of L.ankan) { const c = counts(S.hands[p].map(ty)); c[t] = 0; if (S.riichi[p] || progress(S, p, c, [...S.melds[p], { type: 'ankan', ids: [t * 4] }]).s <= before) return { type: 'ankan', t }; }
      for (const t of L.kakan) { const c = counts(S.hands[p].map(ty)); c[t]--; if (progress(S, p, c, S.melds[p]).s <= before) return { type: 'kakan', t }; }
    }
    if (S.riichi[p]) return { type: 'discard', id: S.drawn };
    const list = rate(S, p, P, V); for (const x of list) x.v += jitter(rng, V); list.sort((a, b) => b.v - a.v);
    const best = list[0], ri = L.riichi.find(i => ty(i) === best.t) !== undefined;
    if (ri && best.waits.length) {
      const n = best.waits.reduce((s, w) => s + w.n, 0), late = MJ.left(S) < 14;
      if (n > 0 && !(late && n <= 2) && !(th.length && n <= 3 && P.guard > 1.2) && !(level === 'easy' && rng() < .4)) return { type: 'discard', id: best.id, riichi: L.riichi.includes(best.id) };
    }
    return { type: 'discard', id: best.id };
  }
  /** 他家の捨て牌への返事。null なら見送り */
  function answer(S, p, opt, persona, level, rng = Math.random) {
    if (opt.ron) return { type: 'ron' };
    const P = PERSONA[persona] || PERSONA.even, V = LEVEL[level] || LEVEL.normal, th = threats(S, p), t = ty(S.last.id), c = counts(S.hands[p].map(ty)), wasClosed = MJ.closedHand(S, p);
    const now = wasClosed ? MJ.shanten(c, S.melds[p].length) : progress(S, p, c, S.melds[p]).s;
    if (th.some(x => x.w >= 1) && now >= 1) return null;
    let best = null;
    const consider = (type, ids) => {
      const d = c.slice(); for (const i of ids) d[ty(i)]--; const ms = [...S.melds[p], { type, ids: [S.last.id, ...ids] }];
      if (!roads(S, p, d, ms).length) return; const pr = progress(S, p, d, ms); if (pr.s >= now || pr.s > 3) return;
      // 残す手のドラ・役牌・早さで値打ちを付ける
      const all = S.hands[p].concat(S.last.id), dora = all.reduce((s, i) => s + (pr.ok(ty(i)) ? doraValue(S, i) : 0), 0), yk = type !== 'chi' && yakuhai(S, p, t);
      const worth = (3 - pr.s) * .9 + dora * .5 + (yk ? 1.3 : 0) - (wasClosed ? 1.25 * P.greed : 0) - (type === 'chi' ? .35 : 0) + (MJ.left(S) < 30 ? .5 : 0);
      if (!best || worth > best.worth) best = { type, ids, worth };
    };
    for (const ids of opt.pon) consider('pon', ids); for (const ids of opt.chi) consider('chi', ids);
    if (!best) return null; return best.worth * P.call * V.call > .5 && rng() < .35 + V.call * .62 ? { type: best.type, ids: best.ids } : null;
  }
  const api = { PERSONA, LEVEL, visible, rate, threats, risk, danger, decide, answer };
  root.MJAI = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
