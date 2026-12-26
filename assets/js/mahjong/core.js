/*
 * AI麻雀 ルール部（DOM に触らない。ブラウザの <script> と Node の検査で共用）
 * 牌ID 0..135（種類 = id>>2）。種類 0-8 萬 / 9-17 筒 / 18-26 索 / 27-30 東南西北 / 31-33 白發中
 * 赤5は 16・52・88。局面 S は素の JSON（保存・待ったがそのまま効く）。
 */
(function (root) {
  'use strict';
  const RED = [16, 52, 88], WINDS = ['東', '南', '西', '北'];
  const NAMES = [...'一二三四五六七八九'].map(k => k + '萬').concat([...'①②③④⑤⑥⑦⑧⑨'].map(k => k + '筒'), [...'１２３４５６７８９'].map(k => k + '索'), ['東', '南', '西', '北', '白', '發', '中']);
  const EN = [];
  for (const s of ['m', 'p', 's']) for (let i = 1; i < 10; i++) EN.push(i + s);
  EN.push('East', 'South', 'West', 'North', 'White', 'Green', 'Red');
  const ty = id => id >> 2, isRed = (id, on = true) => on && RED.includes(id);
  const suit = t => t < 27 ? t / 9 | 0 : 3, num = t => t % 9 + 1;
  const isHonor = t => t >= 27, isTerm = t => t < 27 && (t % 9 === 0 || t % 9 === 8), isYao = t => isHonor(t) || isTerm(t);
  const YAO = []; for (let t = 0; t < 34; t++) if (isYao(t)) YAO.push(t);
  const counts = ts => { const c = new Array(34).fill(0); for (const t of ts) c[t]++; return c; };
  const doraOf = t => t < 27 ? (t % 9 === 8 ? t - 8 : t + 1) : t < 31 ? (t === 30 ? 27 : t + 1) : (t === 33 ? 31 : t + 1);

  /* ── シャンテン数 ── 1色ごとに「面子m個のとき塔子は最大いくつ」を覚えておいて足し合わせる */
  const memo = new Map();
  function suitTable(c, from, len) {
    // 字牌の鍵は 25×5^7＝5^9 から始め、数牌（5^9 未満）と決して重ねない。重なると計算した順で答えが変わる
    let key = len === 7 ? 25 : 0; for (let i = 0; i < len; i++) key = key * 5 + c[from + i];
    const hit = memo.get(key); if (hit) return hit;
    const a = c.slice(from, from + len), out = [new Int8Array(5).fill(-9), new Int8Array(5).fill(-9)], seq = len === 9;
    (function go(i, m, t, p) {
      while (i < len && !a[i]) i++;
      if (i >= len) { if (t > out[p][m]) out[p][m] = t; return; }
      const use = (d, f) => { for (const k of d) a[k]--; f(); for (const k of d) a[k]++; };
      if (a[i] >= 3 && m < 4) use([i, i, i], () => go(i, m + 1, t, p));
      if (seq && i < 7 && a[i + 1] && a[i + 2] && m < 4) use([i, i + 1, i + 2], () => go(i, m + 1, t, p));
      if (a[i] >= 2) { if (!p) use([i, i], () => go(i, m, t, 1)); if (t < 4) use([i, i], () => go(i, m, t + 1, p)); }
      if (seq && t < 4) { if (i < 8 && a[i + 1]) use([i, i + 1], () => go(i, m, t + 1, p)); if (i < 7 && a[i + 2]) use([i, i + 2], () => go(i, m, t + 1, p)); }
      use([i], () => go(i, m, t, p));
    })(0, 0, 0, 0);
    if (memo.size > 60000) memo.clear();
    memo.set(key, out); return out;
  }
  function shantenStd(c, melds = 0) {
    let dp = [[0, -9, -9, -9, -9], [-9, -9, -9, -9, -9]];
    for (let s = 0; s < 4; s++) {
      const T = suitTable(c, s * 9, s === 3 ? 7 : 9), nx = [[-9, -9, -9, -9, -9], [-9, -9, -9, -9, -9]];
      for (let p = 0; p < 2; p++) for (let m = 0; m < 5; m++) if (dp[p][m] >= 0) for (let q = 0; p + q < 2; q++) for (let k = 0; m + k < 5; k++) if (T[q][k] >= 0) nx[p + q][m + k] = Math.max(nx[p + q][m + k], dp[p][m] + T[q][k]);
      dp = nx;
    }
    let best = 8;
    for (let p = 0; p < 2; p++) for (let m = 0; m + melds < 5; m++) if (dp[p][m] >= 0) best = Math.min(best, 8 - 2 * (m + melds) - Math.min(dp[p][m], 4 - m - melds) - p);
    return best;
  }
  function shantenChiitoi(c) { let p = 0, k = 0; for (const n of c) { if (n) k++; if (n >= 2) p++; } return 6 - p + Math.max(0, 7 - k); }
  function shantenKokushi(c) { let k = 0, p = 0; for (const t of YAO) { if (c[t]) k++; if (c[t] >= 2) p = 1; } return 13 - k - p; }
  const shanten = (c, melds = 0) => melds ? shantenStd(c, melds) : Math.min(shantenStd(c), shantenChiitoi(c), shantenKokushi(c));
  /** 13枚相当の手の待ち。自分で4枚使い切った牌は待ちに数えない */
  function waits(c, melds = 0, used = null) {
    const r = []; if (shanten(c, melds) !== 0) return r;
    for (let t = 0; t < 34; t++) { if (c[t] + (used ? used[t] : 0) >= 4) continue; c[t]++; if (shanten(c, melds) < 0) r.push(t); c[t]--; }
    return r;
  }

  /* ── 役と点数 ── */
  const Y = (name, en, han) => ({ name, en, han });
  function decompose(c) {
    const out = [], a = c.slice();
    const go = (i, sets, head) => {
      while (i < 34 && !a[i]) i++;
      if (i === 34) { out.push({ head, sets: sets.map(s => ({ ...s })) }); return; }
      if (a[i] >= 3) { a[i] -= 3; sets.push({ k: 'pon', t: i }); go(i, sets, head); sets.pop(); a[i] += 3; }
      if (i < 27 && i % 9 < 7 && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; sets.push({ k: 'chi', t: i }); go(i, sets, head); sets.pop(); a[i]++; a[i + 1]++; a[i + 2]++; }
    };
    for (let h = 0; h < 34; h++) if (a[h] >= 2) { a[h] -= 2; go(0, [], h); a[h] += 2; }
    return out;
  }
  function basePoints(han, fu, yakuman) {
    if (yakuman) return 8000 * yakuman;
    if (han >= 13) return 8000; if (han >= 11) return 6000; if (han >= 8) return 4000; if (han >= 6) return 3000;
    return Math.min(2000, han >= 5 ? 2000 : fu * 2 ** (han + 2));
  }
  function limitName(han, fu, yakuman) {
    if (yakuman) return yakuman > 1 ? `${yakuman}倍役満` : '役満'; if (han >= 13) return '数え役満'; if (han >= 11) return '三倍満'; if (han >= 8) return '倍満'; if (han >= 6) return '跳満';
    return basePoints(han, fu) >= 2000 ? '満貫' : '';
  }
  /**
   * あがりの評価。x = { hand:[種類…あがり牌こみ], melds:[{type,t}], win:種類, tsumo, seat, round(風の種類),
   *   riichi:0|1|2, ippatsu, rinshan, chankan, last, first, dora, ura, red }
   * 役が無ければ null
   */
  function evaluate(x) {
    const c = counts(x.hand), melds = x.melds || [], closed = melds.every(m => m.type === 'ankan'), all = c.slice();
    for (const m of melds) if (m.type === 'chi') { all[m.t]++; all[m.t + 1]++; all[m.t + 2]++; } else all[m.t] += m.type === 'pon' ? 3 : 4;
    const kinds = []; for (let t = 0; t < 34; t++) if (all[t]) kinds.push(t);
    const luck = [], ym0 = [];
    if (x.riichi === 2) luck.push(Y('ダブル立直', 'Double Riichi', 2)); else if (x.riichi) luck.push(Y('立直', 'Riichi', 1));
    if (x.ippatsu) luck.push(Y('一発', 'Ippatsu', 1)); if (x.tsumo && closed) luck.push(Y('門前清自摸和', 'Menzen Tsumo', 1));
    if (x.rinshan) luck.push(Y('嶺上開花', 'Rinshan', 1)); if (x.chankan) luck.push(Y('槍槓', 'Chankan', 1));
    if (x.last && !x.rinshan) luck.push(x.tsumo ? Y('海底摸月', 'Haitei', 1) : Y('河底撈魚', 'Houtei', 1));
    if (x.first && x.tsumo) ym0.push(x.seat === 27 ? Y('天和', 'Tenhou', 13) : Y('地和', 'Chiihou', 13));
    const suits = new Set(kinds.filter(t => t < 27).map(suit)), honors = kinds.some(isHonor);
    const flush = suits.size === 1 ? (honors ? Y('混一色', 'Honitsu', closed ? 3 : 2) : Y('清一色', 'Chinitsu', closed ? 6 : 5)) : null;
    if (!honors && kinds.every(isTerm)) ym0.push(Y('清老頭', 'Chinroutou', 13)); if (!suits.size) ym0.push(Y('字一色', 'Tsuuiisou', 13));
    if (kinds.every(t => [19, 20, 21, 23, 25, 32].includes(t))) ym0.push(Y('緑一色', 'Ryuuiisou', 13));
    let best = null;
    const offer = (yaku, ym, fu) => {
      let list, han = 0;
      if (ym.length) { list = ym; }
      else {
        if (!yaku.length) return; list = yaku.slice();
        if (x.dora) list.push(Y('ドラ', 'Dora', x.dora)); if (x.red) list.push(Y('赤ドラ', 'Red Dora', x.red)); if (x.ura) list.push(Y('裏ドラ', 'Ura Dora', x.ura));
        han = list.reduce((s, y) => s + y.han, 0);
      }
      const r = { yaku: list, han: ym.length ? 13 * ym.length : han, fu, yakuman: ym.length }; r.base = basePoints(han, fu, ym.length); r.limit = limitName(han, fu, ym.length);
      if (!best || r.base > best.base || (r.base === best.base && r.han > best.han)) best = r;
    };
    if (!melds.length) {
      if (shantenKokushi(c) < 0) { offer([], [...ym0, Y('国士無双', 'Kokushi Musou', 13)], 25); return best; }
      if (shantenChiitoi(c) < 0) {
        const y = [...luck, Y('七対子', 'Chiitoitsu', 2)]; if (!kinds.some(isYao)) y.push(Y('断么九', 'Tanyao', 1)); if (kinds.every(isYao)) y.push(Y('混老頭', 'Honroutou', 2)); if (flush) y.push(flush);
        offer(y, ym0, 25);
      }
    }
    for (const d of decompose(c)) {
      if (d.sets.length + melds.length !== 4) continue;
      // あがり牌がどの組に入ったかで、待ちと暗刻の数が変わる。全部試して高い方を採る
      const spots = []; if (d.head === x.win) spots.push(-1);
      d.sets.forEach((s, i) => { if (s.k === 'pon' ? s.t === x.win : x.win >= s.t && x.win <= s.t + 2) spots.push(i); });
      for (const sp of spots) {
        const sets = d.sets.map((s, i) => ({ k: s.k, t: s.t, open: !x.tsumo && s.k === 'pon' && i === sp })).concat(melds.map(m => ({ k: m.type === 'chi' ? 'chi' : m.type === 'pon' ? 'pon' : 'kan', t: m.t, open: m.type !== 'ankan' })));
        let wait = 'tanki'; if (sp >= 0) { const s = d.sets[sp]; wait = s.k === 'pon' ? 'shanpon' : x.win === s.t + 1 ? 'kanchan' : (s.t % 9 === 0 && x.win === s.t + 2) || (s.t % 9 === 6 && x.win === s.t) ? 'penchan' : 'ryanmen'; }
        const chis = sets.filter(s => s.k === 'chi'), trip = sets.filter(s => s.k !== 'chi'), kans = trip.filter(s => s.k === 'kan'), anko = trip.filter(s => !s.open).length;
        const y = luck.slice(), ym = ym0.slice(), has = t => trip.some(s => s.t === t);
        const headFu = (d.head >= 31 ? 2 : 0) + (d.head === x.seat ? 2 : 0) + (d.head === x.round ? 2 : 0);
        const pinfu = closed && chis.length === 4 && !headFu && wait === 'ryanmen';
        if (pinfu) y.push(Y('平和', 'Pinfu', 1)); if (!kinds.some(isYao)) y.push(Y('断么九', 'Tanyao', 1));
        for (const [t, n, e] of [[31, '白', 'White'], [32, '發', 'Green'], [33, '中', 'Red']]) if (has(t)) y.push(Y(`役牌・${n}`, `${e} Dragon`, 1));
        if (has(x.seat)) y.push(Y(`自風・${WINDS[x.seat - 27]}`, 'Seat Wind', 1)); if (has(x.round)) y.push(Y(`場風・${WINDS[x.round - 27]}`, 'Round Wind', 1));
        if (closed) { const k = {}; for (const s of chis) k[s.t] = (k[s.t] || 0) + 1; const n = Object.values(k).reduce((a, v) => a + (v >> 1), 0); if (n === 2) y.push(Y('二盃口', 'Ryanpeikou', 3)); else if (n) y.push(Y('一盃口', 'Iipeikou', 1)); }
        for (let v = 0; v < 9; v++) { if ([0, 9, 18].every(b => chis.some(s => s.t === b + v))) y.push(Y('三色同順', 'Sanshoku', closed ? 2 : 1)); if ([0, 9, 18].every(b => has(b + v))) y.push(Y('三色同刻', 'Sanshoku Doukou', 2)); }
        for (const b of [0, 9, 18]) if ([0, 3, 6].every(v => chis.some(s => s.t === b + v))) y.push(Y('一気通貫', 'Ittsuu', closed ? 2 : 1));
        const touch = f => f(d.head) && sets.every(s => s.k === 'chi' ? f(s.t) || f(s.t + 2) : f(s.t));
        if (kinds.every(isYao)) y.push(Y('混老頭', 'Honroutou', 2)); else if (chis.length) { if (touch(isTerm)) y.push(Y('純全帯么九', 'Junchan', closed ? 3 : 2)); else if (touch(isYao)) y.push(Y('混全帯么九', 'Chanta', closed ? 2 : 1)); }
        if (trip.length === 4) y.push(Y('対々和', 'Toitoi', 2)); if (anko === 3) y.push(Y('三暗刻', 'Sanankou', 2)); if (anko === 4) ym.push(Y('四暗刻', 'Suuankou', 13));
        if (kans.length === 3) y.push(Y('三槓子', 'Sankantsu', 2)); if (kans.length === 4) ym.push(Y('四槓子', 'Suukantsu', 13)); if (flush) y.push(flush);
        const dr = [31, 32, 33].filter(has).length, wd = [27, 28, 29, 30].filter(has).length;
        if (dr === 3) ym.push(Y('大三元', 'Daisangen', 13)); else if (dr === 2 && d.head >= 31) y.push(Y('小三元', 'Shousangen', 2));
        if (wd === 4) ym.push(Y('大四喜', 'Daisuushii', 13)); else if (wd === 3 && d.head >= 27 && d.head < 31) ym.push(Y('小四喜', 'Shousuushii', 13));
        if (!melds.length && flush && !honors) { const b = [...suits][0] * 9; if (c[b] >= 3 && c[b + 8] >= 3 && [1, 2, 3, 4, 5, 6, 7].every(i => c[b + i])) ym.push(Y('九蓮宝燈', 'Chuuren Poutou', 13)); }
        let fu = 20; if (closed && !x.tsumo) fu += 10; if (x.tsumo && !pinfu) fu += 2; fu += headFu; if (['tanki', 'kanchan', 'penchan'].includes(wait)) fu += 2;
        for (const s of trip) fu += (isYao(s.t) ? 4 : 2) * (s.open ? 1 : 2) * (s.k === 'kan' ? 4 : 1);
        fu = Math.ceil(fu / 10) * 10; if (fu === 20 && !pinfu) fu = 30;
        offer(y, ym, fu);
      }
    }
    return best;
  }

  /* ── 局の進行 ── */
  function rnd(S) { S.rng = (S.rng + 0x6D2B79F5) | 0; let t = Math.imul(S.rng ^ S.rng >>> 15, 1 | S.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  const each = (S, f) => Array.from({ length: S.n }, (_, i) => f(i));
  function newMatch(o = {}) {
    const n = o.n === 2 ? 2 : 4;
    const S = { v: 1, n, rounds: o.length === 'east' ? n : n * 2, red: o.red !== false, rng: (o.seed ?? Math.random() * 2 ** 31) | 0, scores: Array(n).fill(25000), honba: 0, sticks: 0, round: 0, dealer: 0, hand: 0, over: null };
    S.dealer = S.first = Math.floor(rnd(S) * n); startHand(S); return S;
  }
  const seatWind = (S, p) => 27 + (p - S.dealer + S.n) % S.n, roundWind = S => 27 + Math.min(3, S.round / S.n | 0);
  const roundName = S => `${WINDS[Math.min(3, S.round / S.n | 0)]}${S.round % S.n + 1}局`;
  function startHand(S, wall) {
    S.hand++;
    if (wall) S.wall = wall.slice(); else { const w = Array.from({ length: 136 }, (_, i) => i); for (let i = 135; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; } S.wall = w; }
    S.pos = 0; S.kans = 0; S.doras = 1; S.pendingDora = 0; S.turn = S.dealer; S.drawn = null; S.last = null; S.result = null; S.rinshan = false; S.turns = 0; S.calls = 0; S.kuikae = [];
    S.hands = each(S, () => []); S.rivers = each(S, () => []); S.melds = each(S, () => []); S.riichi = each(S, () => 0); S.ippatsu = each(S, () => false); S.pend = null; S.tempF = each(S, () => false); S.permF = each(S, () => false); S.safe = each(S, () => []);
    for (let r = 0; r < 3; r++) for (let k = 0; k < S.n; k++) for (let i = 0; i < 4; i++) S.hands[(S.dealer + k) % S.n].push(S.wall[S.pos++]);
    for (let k = 0; k < S.n; k++) S.hands[(S.dealer + k) % S.n].push(S.wall[S.pos++]);
    for (const h of S.hands) h.sort((a, b) => a - b);
    draw(S); return S;
  }
  const left = S => 122 - S.kans - S.pos;
  const doraTiles = S => Array.from({ length: S.doras }, (_, i) => S.wall[130 - 2 * i]), uraTiles = S => Array.from({ length: S.doras }, (_, i) => S.wall[131 - 2 * i]);
  function draw(S) {
    if (left(S) <= 0) return exhaustive(S);
    const id = S.wall[S.pos++]; S.hands[S.turn].push(id); S.drawn = id; S.phase = 'act'; S.rinshan = false; S.kuikae = []; S.turns++; return S;
  }
  const closedHand = (S, p) => S.melds[p].every(m => m.type === 'ankan');
  const handTypes = (S, p) => S.hands[p].map(ty);
  const meldInfo = (S, p) => S.melds[p].map(m => ({ type: m.type === 'kakan' || m.type === 'minkan' ? 'kan' : m.type, t: Math.min(...m.ids.map(ty)) }));
  const meldUsed = (S, p) => counts(S.melds[p].flatMap(m => m.ids.map(ty)));
  function waitsOf(S, p) {
    const h = S.hands[p].slice(); if (h.length % 3 === 2) { const i = h.indexOf(S.drawn); if (i < 0) return []; h.splice(i, 1); }
    return waits(counts(h.map(ty)), S.melds[p].length, meldUsed(S, p));
  }
  function furiten(S, p, w = waitsOf(S, p)) { return S.tempF[p] || S.permF[p] || w.some(t => S.rivers[p].some(r => ty(r.id) === t)); }
  function winInfo(S, p, id, tsumo, o = {}) {
    const ids = tsumo ? S.hands[p] : S.hands[p].concat(id), types = ids.map(ty); if (shanten(counts(types), S.melds[p].length) >= 0) return null;
    const every = ids.concat(S.melds[p].flatMap(m => m.ids)), cnt = list => list.reduce((s, d) => s + every.filter(i => ty(i) === doraOf(ty(d))).length, 0);
    return evaluate({ hand: types, melds: meldInfo(S, p), win: ty(id), tsumo, seat: seatWind(S, p), round: roundWind(S), riichi: S.riichi[p], ippatsu: S.ippatsu[p], rinshan: tsumo && S.rinshan, chankan: !!o.chankan, last: left(S) === 0 && !o.chankan, first: tsumo && !S.calls && S.turns <= S.n && !S.rivers[p].length, dora: cnt(doraTiles(S)), ura: S.riichi[p] ? cnt(uraTiles(S)) : 0, red: S.red ? every.filter(i => RED.includes(i)).length : 0 });
  }
  /** 手番の人ができること */
  function legal(S) {
    const p = S.turn, h = S.hands[p], out = { tsumo: null, ankan: [], kakan: [], riichi: [], kyushu: false, discards: [] }; if (S.phase !== 'act') return out;
    const c = counts(h.map(ty)), m = S.melds[p].length, ri = S.riichi[p];
    if (S.drawn !== null) {
      out.tsumo = winInfo(S, p, S.drawn, true);
      if (left(S) > 0 && S.kans < 4) {
        for (let t = 0; t < 34; t++) if (c[t] === 4) {
          if (ri) { if (ty(S.drawn) !== t) continue; const b = c.slice(); b[t]--; const w0 = waits(b, m, meldUsed(S, p)); b[t] = 0; const used = meldUsed(S, p); used[t] += 4; const w1 = waits(b, m + 1, used); if (String(w0) !== String(w1)) continue; }
          out.ankan.push(t);
        }
        if (!ri) for (const x of S.melds[p]) if (x.type === 'pon' && c[ty(x.ids[0])]) out.kakan.push(ty(x.ids[0]));
      }
      if (!S.calls && !S.rivers[p].length && YAO.filter(t => c[t]).length >= 9) out.kyushu = true;
    }
    if (ri) out.discards = [S.drawn]; else {
      out.discards = h.filter(id => !S.kuikae.includes(ty(id)));
      if (S.drawn !== null && closedHand(S, p) && S.scores[p] >= 1000 && left(S) >= S.n && shanten(c, m) <= 0) {
        const seen = new Set();
        for (const id of h) { const t = ty(id); if (!seen.has(t)) { seen.add(t); c[t]--; const used = meldUsed(S, p); if (waits(c, m, used).length) seen.add('ok' + t); c[t]++; } if (seen.has('ok' + t)) out.riichi.push(id); }
      }
    }
    return out;
  }
  function flipDora(S) { while (S.pendingDora) { S.pendingDora--; if (S.doras < 5) S.doras++; } }
  function breakTurn(S) { S.calls++; S.ippatsu = S.ippatsu.map(() => false); }
  function act(S, a) {
    const p = S.turn, L = legal(S), h = S.hands[p];
    if (a.type === 'tsumo') { if (!L.tsumo) throw Error('ツモれない'); return win(S, [{ p, from: null, id: S.drawn, info: L.tsumo }]); }
    if (a.type === 'kyushu') { if (!L.kyushu) throw Error('九種九牌ではない'); return abort(S, '九種九牌'); }
    if (a.type === 'ankan' || a.type === 'kakan') {
      if (!L[a.type].includes(a.t)) throw Error('カンできない');
      flipDora(S); const mine = h.filter(id => ty(id) === a.t); S.hands[p] = h.filter(id => ty(id) !== a.t); S.drawn = null;
      if (a.type === 'ankan') { S.melds[p].push({ type: 'ankan', ids: mine, from: null }); breakTurn(S); S.kans++; if (S.doras < 5) S.doras++; return rinshan(S); }
      const m = S.melds[p].find(x => x.type === 'pon' && ty(x.ids[0]) === a.t); m.type = 'kakan'; m.ids.push(mine[0]); m.added = mine[0];
      S.last = { p, id: mine[0], kakan: true }; S.phase = 'react'; return S;
    }
    if (a.type !== 'discard' || !L.discards.includes(a.id)) throw Error('捨てられない牌');
    if (a.riichi && !L.riichi.includes(a.id)) throw Error('リーチできない');
    h.splice(h.indexOf(a.id), 1); h.sort((x, y) => x - y);
    S.rivers[p].push({ id: a.id, tg: a.id === S.drawn, ri: !!a.riichi, called: false });
    S.tempF[p] = false; if (S.riichi[p]) S.ippatsu[p] = false;
    S.safe.forEach((s, q) => { if (q !== p && S.riichi[q]) s.push(ty(a.id)); });
    S.pend = a.riichi ? { p, dbl: !S.calls && S.rivers[p].length === 1 } : null; S.last = { p, id: a.id, kakan: false }; S.drawn = null; S.kuikae = []; S.rinshan = false; flipDora(S); S.phase = 'react'; return S;
  }
  /** 捨て牌（または加槓）に対して各自ができること。何も無い人は載せない */
  function reactions(S) {
    const out = {}; if (S.phase !== 'react') return out; const { p, id, kakan } = S.last, t = ty(id);
    for (let k = 1; k < S.n; k++) {
      const q = (p + k) % S.n, o = { ron: null, pon: [], kan: false, chi: [] }, h = S.hands[q], c = counts(h.map(ty)), w = waitsOf(S, q);
      if (w.includes(t) && !furiten(S, q, w)) o.ron = winInfo(S, q, id, false, { chankan: kakan });
      if (!kakan && !S.riichi[q] && left(S) > 0) {
        const same = h.filter(i => ty(i) === t), red = i => S.red && RED.includes(i);
        const okAfter = (ids, ban) => h.some(i => !ids.includes(i) && !ban.includes(ty(i)));
        if (same.length >= 2) { const pl = same.filter(i => !red(i)), r = same.find(red); if (pl.length >= 2) o.pon.push(pl.slice(0, 2)); if (r !== undefined && pl.length) o.pon.push([r, pl[0]]); o.pon = o.pon.filter(x => okAfter(x, [t])); }
        if (same.length === 3 && S.kans < 4) o.kan = true;
        if (k === 1 && t < 27) for (const [a, b] of [[t - 2, t - 1], [t - 1, t + 1], [t + 1, t + 2]]) {
          if (a < 0 || b > 26 || suit(a) !== suit(t) || suit(b) !== suit(t) || !c[a] || !c[b]) continue;
          const pick = v => { const l = h.filter(i => ty(i) === v), n = l.find(i => !red(i)), r = l.find(red); return [n, r].filter(i => i !== undefined); };
          for (const i of pick(a)) for (const j of pick(b)) if (okAfter([i, j], kuikaeOf(t, a, b))) o.chi.push([i, j]);
        }
      }
      if (o.ron || o.pon.length || o.kan || o.chi.length) out[q] = o;
    }
    return out;
  }
  function kuikaeOf(t, a, b) { const r = [t]; if (a === t + 1 && b === t + 2 && num(t) <= 6) r.push(t + 3); if (a === t - 2 && b === t - 1 && num(t) >= 4) r.push(t - 3); return r; }
  /** 全員の返事 ch = { 席: {type:'ron'|'pon'|'kan'|'chi', ids} } をまとめて裁く。ロン > ポン・カン > チー */
  function resolve(S, ch = {}) {
    const R = reactions(S), { p, id, kakan } = S.last, t = ty(id), rons = [];
    for (let k = 1; k < S.n; k++) { const q = (p + k) % S.n; if (ch[q]?.type === 'ron') { if (!R[q]?.ron) throw Error('ロンできない'); rons.push({ p: q, from: p, id, info: R[q].ron }); } }
    if (rons.length) return win(S, rons);
    // 見逃し: 待ちの牌が通ったら、次に自分が捨てるまで（リーチ後はずっと）フリテン
    for (let q = 0; q < S.n; q++) if (q !== p && waitsOf(S, q).includes(t)) { if (S.riichi[q]) S.permF[q] = true; else S.tempF[q] = true; }
    if (kakan) { breakTurn(S); S.kans++; S.pendingDora++; return rinshan(S); }
    if (S.pend) { const r = S.pend; S.pend = null; S.scores[r.p] -= 1000; S.sticks++; S.riichi[r.p] = r.dbl ? 2 : 1; S.ippatsu[r.p] = true; S.safe[r.p] = []; }
    for (const kind of [['pon', 'kan'], ['chi']]) for (let k = 1; k < S.n; k++) {
      const q = (p + k) % S.n, a = ch[q]; if (!a || !kind.includes(a.type)) continue; const o = R[q], key = x => x.slice().sort((m, n) => m - n).join();
      const ids = a.type === 'kan' ? S.hands[q].filter(i => ty(i) === t) : a.ids;
      if (!o || (a.type === 'kan' ? !o.kan : !o[a.type].some(x => key(x) === key(ids)))) throw Error('鳴けない');
      S.rivers[p][S.rivers[p].length - 1].called = true; S.hands[q] = S.hands[q].filter(i => !ids.includes(i));
      S.melds[q].push({ type: a.type === 'kan' ? 'minkan' : a.type, ids: [id, ...ids], from: p, called: id }); breakTurn(S); S.turn = q; S.drawn = null; S.tempF[q] = false;
      if (a.type === 'kan') { S.kans++; S.pendingDora++; return rinshan(S); }
      S.kuikae = a.type === 'pon' ? [t] : kuikaeOf(t, ...ids.map(ty).sort((m, n) => m - n)); S.phase = 'act'; return S;
    }
    S.turn = (p + 1) % S.n; return draw(S);
  }
  function rinshan(S) { const id = S.wall[136 - S.kans]; S.hands[S.turn].push(id); S.drawn = id; S.rinshan = true; S.kuikae = []; S.phase = 'act'; return S; }

  /* ── 局の終わり ── */
  function win(S, wins) {
    const before = S.scores.slice(), up = v => Math.ceil(v / 100) * 100;
    // リーチ宣言牌でロンされたら、リーチは成立しない（棒は出ない）
    S.pend = null;
    wins.forEach((w, i) => {
      const b = w.info.base, dealer = w.p === S.dealer, hb = i ? 0 : S.honba * 300; w.pay = Array(S.n).fill(0);
      if (w.from !== null) { const v = up(b * (dealer ? 6 : 4)) + hb; w.pay[w.from] -= v; w.pay[w.p] += v; w.points = v - hb; }
      else {
        w.parts = []; w.points = 0;
        for (let q = 0; q < S.n; q++) if (q !== w.p) { const v = S.n === 2 ? up(b * (dealer ? 6 : 4)) : up(b * (dealer || q === S.dealer ? 2 : 1)); w.points += v; w.parts.push(v); const x = v + hb / (S.n - 1); w.pay[q] -= x; w.pay[w.p] += x; }
      }
      if (!i) { w.pay[w.p] += S.sticks * 1000; w.sticks = S.sticks; w.honba = S.honba; }
      w.pay.forEach((v, q) => { S.scores[q] += v; }); w.hand = S.hands[w.p].slice(); if (w.from !== null) w.hand.push(w.id);
    });
    S.sticks = 0; S.result = { type: 'win', wins, before, renchan: wins.some(w => w.p === S.dealer), dealer: S.dealer, dora: doraTiles(S), ura: wins.some(w => S.riichi[w.p]) ? uraTiles(S) : [] };
    S.phase = 'end'; return S;
  }
  function exhaustive(S) {
    const before = S.scores.slice(), nag = each(S, p => p).filter(p => S.rivers[p].length && S.rivers[p].every(r => isYao(ty(r.id)) && !r.called));
    const ten = each(S, p => waitsOf(S, p).length > 0), k = ten.filter(Boolean).length;
    if (nag.length) for (const p of nag) for (let q = 0; q < S.n; q++) if (q !== p) { const v = S.n === 2 ? (p === S.dealer ? 12000 : 8000) : p === S.dealer || q === S.dealer ? 4000 : 2000; S.scores[q] -= v; S.scores[p] += v; }
    if (!nag.length && k && k < S.n) { const pot = S.n === 2 ? 1000 : 3000; ten.forEach((x, p) => { S.scores[p] += x ? pot / k : -pot / (S.n - k); }); }
    S.result = { type: 'draw', name: nag.length ? '流し満貫' : '流局', ten, nag, before, renchan: ten[S.dealer], dealer: S.dealer }; S.phase = 'end'; return S;
  }
  function abort(S, name) { S.result = { type: 'abort', name, ten: each(S, () => false), nag: [], before: S.scores.slice(), renchan: true, dealer: S.dealer }; S.phase = 'end'; return S; }
  const ranking = S => each(S, i => i).sort((a, b) => S.scores[b] - S.scores[a] || (a - S.first + S.n) % S.n - (b - S.first + S.n) % S.n);
  /** 次の局へ。半荘が終わっていれば S.over に順位を入れる */
  function next(S) {
    if (S.phase !== 'end' || S.over) return S; const r = S.result, lastRound = S.round >= S.rounds - 1, top = ranking(S)[0];
    const bust = S.scores.some(v => v < 0), dealerStop = lastRound && r.renchan && r.type !== 'abort' && top === S.dealer;
    if (bust || dealerStop || (lastRound && !r.renchan)) { S.scores[top] += S.sticks * 1000; S.sticks = 0; S.over = { rank: ranking(S), why: bust ? '飛び終了' : dealerStop ? 'アガリやめ' : '終局' }; return S; }
    if (r.renchan) S.honba++; else { S.honba = r.type === 'win' ? 0 : S.honba + 1; S.round++; S.dealer = (S.dealer + 1) % S.n; }
    return startHand(S);
  }
  /** 保存データの検疫。形が崩れたものは null（読み込まない） */
  function revive(o) {
    try {
      const int = v => Number.isInteger(v), arr = (a, n) => Array.isArray(a) && a.length === n, id = v => int(v) && v >= 0 && v < 136;
      if (!o || o.v !== 1 || (o.n !== 2 && o.n !== 4) || !['act', 'react', 'end'].includes(o.phase) || !arr(o.wall, 136) || new Set(o.wall).size !== 136 || !o.wall.every(id)) return null;
      for (const k of ['scores', 'hands', 'rivers', 'melds', 'riichi', 'ippatsu', 'tempF', 'permF', 'safe']) if (!arr(o[k], o.n)) return null;
      for (const k of ['turn', 'dealer', 'first']) if (!int(o[k]) || o[k] < 0 || o[k] >= o.n) return null;
      for (const k of ['pos', 'kans', 'doras', 'honba', 'sticks', 'round', 'rounds', 'rng', 'turns', 'calls', 'hand', 'pendingDora']) if (!int(o[k])) return null;
      if (!o.scores.every(int) || o.pos < 0 || o.pos > 122 || o.doras < 1 || o.doras > 5 || o.kans < 0 || o.kans > 4 || !Array.isArray(o.kuikae)) return null;
      const all = []; for (const h of o.hands) all.push(...h); for (const r of o.rivers) for (const x of r) if (!x.called) all.push(x.id);
      for (const ms of o.melds) for (const m of ms) { if (!['chi', 'pon', 'minkan', 'kakan', 'ankan'].includes(m.type)) return null; all.push(...m.ids); }
      if (!all.every(id) || new Set(all).size !== all.length || all.length !== o.pos + o.kans) return null;
      const S = JSON.parse(JSON.stringify(o)); if (S.phase === 'act') legal(S); else if (S.phase === 'react') reactions(S); return S;
    } catch { return null; }
  }
  const api = { RED, WINDS, NAMES, EN, YAO, ty, isRed, suit, num, isHonor, isTerm, isYao, counts, doraOf, shanten, shantenStd, waits, evaluate, basePoints, newMatch, startHand, legal, act, reactions, resolve, next, left, doraTiles, uraTiles, waitsOf, furiten, winInfo, seatWind, roundWind, roundName, closedHand, meldUsed, ranking, revive, rnd };
  root.MJ = Object.assign(root.MJ || {}, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MJ;
})(typeof window !== 'undefined' ? window : globalThis);
