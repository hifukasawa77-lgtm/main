/* 街区王 — 規則。画面にも音にも触らない（Node の検査と自動対戦が同じものを使う）
 * 状態 st は JSON にできる値だけ。変化は st.ev に出来事として積み、画面側が取り出して見せる。 */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(require('./data.js')); else root.BB = f(root.BB_DATA); })(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  var T = D.tiles, N = T.length, has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var K = { cash: 2400, start: 300, hand: 3, lv: [0, 1, 1.9, 3.1], control: 1.5, link: .2, mark: 1.6, buyout: 1.8, sell: .7, rate: .04, bonus: 400 };
  var CARD = Object.keys(D.CARDS), MIS = Object.keys(D.MISSIONS), PH = ['boom', 'calm', 'slump'];
  var WARDS = T.map(function (t, i) { return i; }).filter(function (i) { return T[i].type === 'ward'; });

  // 乱数は種を状態に持つ（同じ種なら同じ対局。保存して再開しても続きが同じ）
  function rnd(st) { st.seed = (st.seed + 0x6D2B79F5) >>> 0; var t = st.seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function ri(st, n) { return Math.floor(rnd(st) * n); }
  function ev(st, k, o) { o = o || {}; o.k = k; st.ev.push(o); }

  function create(o) {
    o = o || {}; var n = Math.max(2, Math.min(4, o.players || 3)), humans = Math.max(1, Math.min(n, o.humans || 1));
    var st = { v: 1, seed: (o.seed === undefined ? Math.floor(Math.random() * 4294967296) : o.seed) >>> 0, level: has({ easy: 1, normal: 1, hard: 1 }, o.level) ? o.level : 'normal', max: [12, 20, 30].indexOf(o.max) >= 0 ? o.max : 20,
      round: 1, cur: 0, phase: 'start', dice: [], rolled: false, mult: 1, flags: {}, tile: 0, market: { now: 'calm', next: 'boom', left: 3 }, ev: [], winner: null, auction: null, offer: null, bought: 0, built: 0,
      players: [], wards: {}, missions: [], done: {}, hist: [] };
    for (var i = 0; i < n; i++) st.players.push({ id: i, ai: i >= humans, persona: [0, 1, 0, 2][i], cash: K.cash, pos: 0, loan: 0, hand: [], shield: 0, grant: 0, out: false });
    WARDS.forEach(function (w) { st.wards[w] = { lots: Array.from({ length: T[w].lots }, function () { return null; }), idx: 1, mark: false, strike: 0 }; });
    var pool = MIS.slice(); while (st.missions.length < 3) st.missions.push(pool.splice(ri(st, pool.length), 1)[0]);
    st.players.forEach(function (p) { draw(st, p, true); });
    st.hist.push(st.players.map(function (p) { return assets(st, p.id); }));
    ev(st, 'turn', { p: 0 });
    return st;
  }
  function draw(st, p, quiet) { if (p.hand.length >= K.hand) { p.cash += 60; if (!quiet) ev(st, 'cash', { p: p.id, n: 60, why: 'full' }); return null; } var c = CARD[ri(st, CARD.length)]; p.hand.push(c); if (!quiet) ev(st, 'card', { p: p.id, c: c }); return c; }

  // ---- 値段 ----
  var r10 = function (v) { return Math.round(v / 5) * 5; };
  function price(st, w) { return r10(T[w].price * st.wards[w].idx); }
  function buyPrice(st, w) { return r10(price(st, w) * (st.bought ? 1.3 : 1)); }      // 同じターンの2口目は3割増し
  function upCost(st, w, lot, p) { var l = st.wards[w].lots[lot]; return r10(price(st, w) * .5 * l.lv * (p && p.grant ? .5 : 1)); }
  function markCost(st, w) { return r10(price(st, w) * 1.3); }
  function lotValue(st, w, lot) { var l = st.wards[w].lots[lot]; if (!l) return 0; return r10(price(st, w) * (1 + (l.lv > 1 ? .45 : 0) + (l.lv > 2 ? .9 : 0)) + (st.wards[w].mark ? markCost(st, w) / T[w].lots * .8 : 0)); }
  function buyout(st, w, lot) { return r10(lotValue(st, w, lot) * K.buyout * (st.flags.talks ? .6 : 1)); }
  function owner(st, w) { var L = st.wards[w].lots; return L.every(function (l) { return l && l.o === L[0].o; }) ? L[0].o : null; }
  function owned(st, p) { var a = []; WARDS.forEach(function (w) { st.wards[w].lots.forEach(function (l, i) { if (l && l.o === p) a.push([w, i]); }); }); return a; }
  function controls(st, p, area) { return WARDS.filter(function (w) { return (!area || T[w].area === area) && owner(st, w) === p; }); }
  function mk(st, use) { var m = st.market.now; return use === 'res' ? 1 : use === 'com' ? (m === 'boom' ? 1.3 : m === 'slump' ? .65 : 1) : (m === 'boom' ? 1.15 : m === 'slump' ? .85 : 1); }
  function rentLot(st, w, i) {
    var q = st.wards[w], l = q.lots[i]; if (!l) return 0;
    var v = price(st, w) * .15 * D.USES[l.use].rent * K.lv[l.lv] * mk(st, l.use);
    if (owner(st, w) === l.o) { v *= K.control * (1 + K.link * (controls(st, l.o, T[w].area).length - 1)); if (q.mark) v *= K.mark; }
    if (q.strike > 0) v *= .5;
    return r10(v);
  }
  function rents(st, w, visitor) { var a = st.players.map(function () { return 0; }); st.wards[w].lots.forEach(function (l, i) { if (l && l.o !== visitor && !st.players[l.o].out) a[l.o] += rentLot(st, w, i); }); return a; }
  function income(st, p) {
    var s = 0, m = st.market.now;
    owned(st, p).forEach(function (a) { var l = st.wards[a[0]].lots[a[1]], b = price(st, a[0]) * K.lv[l.lv]; s += l.use === 'res' ? b * .05 : l.use === 'off' ? b * (m === 'boom' ? .075 : m === 'calm' ? .025 : 0) : 0; });
    return Math.round(s);
  }
  function interest(p) { return Math.round(p.loan * K.rate); }
  function property(st, p) { return owned(st, p).reduce(function (s, a) { return s + lotValue(st, a[0], a[1]); }, 0); }
  function assets(st, p) { var q = st.players[p]; return q.out ? 0 : q.cash - q.loan + property(st, p); }
  function credit(st, p) { return Math.max(0, Math.floor((property(st, p) * .5 + 400) / 100) * 100 - st.players[p].loan); }
  function ranking(st) { return st.players.map(function (p) { return p.id; }).sort(function (a, b) { return (st.players[a].out - st.players[b].out) || assets(st, b) - assets(st, a) || a - b; }); }
  function leaderOther(st, p) { return ranking(st).filter(function (i) { return i !== p && !st.players[i].out; })[0]; }
  function bump(st, w, d) { var q = st.wards[w]; q.idx = Math.max(.5, Math.min(2.6, Math.round(q.idx * (1 + d) * 1000) / 1000)); }

  // ---- 目標 ----
  function missionOk(st, p, id) {
    var L = owned(st, p), lot = function (a) { return st.wards[a[0]].lots[a[1]]; }, use = function (u) { return L.filter(function (a) { return lot(a).use === u; }).length; };
    if (id === 'wards5') return controls(st, p).length >= 4;
    if (id === 'areas4') return 'ENWC'.split('').every(function (z) { return L.some(function (a) { return T[a[0]].area === z; }); });
    if (id === 'homes6') return use('res') >= 5; if (id === 'shops6') return use('com') >= 5; if (id === 'office6') return use('off') >= 5;
    if (id === 'tower3') return L.filter(function (a) { return lot(a).lv === 3; }).length >= 3;
    if (id === 'mark1') return WARDS.some(function (w) { return st.wards[w].mark && owner(st, w) === p; });
    if (id === 'link3') return 'ENWC'.split('').some(function (z) { return controls(st, p, z).length >= 3; });
    return false;
  }
  function checkMissions(st) { st.missions.forEach(function (id) { if (has(st.done, id)) return; var order = st.players.map(function (_, i) { return (st.cur + i) % st.players.length; }); for (var j = 0; j < order.length; j++) { var p = st.players[order[j]]; if (!p.out && missionOk(st, p.id, id)) { st.done[id] = p.id; p.cash += K.bonus; ev(st, 'mission', { p: p.id, id: id, n: K.bonus }); break; } } }); }

  // ---- 支払いと倒産 ----
  function settle(st, pid) {       // 現金が足りないときは、借入 → 安い物件から売却 → 倒産 の順
    var p = st.players[pid]; if (p.out || p.cash >= 0) return;
    var c = Math.min(credit(st, pid), Math.ceil(-p.cash / 100) * 100); if (c > 0) { p.loan += c; p.cash += c; ev(st, 'loan', { p: pid, n: c, forced: true }); }
    while (p.cash < 0) { var L = owned(st, pid); if (!L.length) break; L.sort(function (a, b) { return (owner(st, a[0]) === pid) - (owner(st, b[0]) === pid) || lotValue(st, a[0], a[1]) - lotValue(st, b[0], b[1]); }); doSell(st, pid, L[0][0], L[0][1], true); }
    if (p.cash < 0) { p.out = true; p.cash = 0; p.loan = 0; p.hand = []; ev(st, 'out', { p: pid }); var alive = st.players.filter(function (q) { return !q.out; }); if (alive.length === 1 || st.players.every(function (q) { return q.ai || q.out; })) finish(st); }
  }
  function doSell(st, pid, w, i, forced) { var n = r10(lotValue(st, w, i) * K.sell), q = st.wards[w]; q.lots[i] = null; if (q.mark) q.mark = false; st.players[pid].cash += n; ev(st, 'sell', { p: pid, w: w, i: i, n: n, forced: !!forced }); var p = st.players[pid], over = p.loan - Math.floor((property(st, pid) * .5 + 400) / 100) * 100; if (over > 0 && p.cash > 0) { var b = Math.min(over, p.cash); p.loan -= b; p.cash -= b; ev(st, 'repay', { p: pid, n: b }); } }
  function finish(st) { if (st.phase === 'over') return; st.phase = 'over'; st.auction = null; st.offer = null; st.hist.push(st.players.map(function (p) { return assets(st, p.id); })); st.winner = ranking(st)[0]; ev(st, 'over', { p: st.winner }); }

  // ---- 手番 ----
  function legal(st) { return st.phase !== 'over'; }
  function roll(st, fixed) {
    if (st.phase !== 'start') return false; var p = st.players[st.cur], n = st.flags.triple ? 3 : 2, d = [];
    if (st.flags.express) d = [st.flags.express]; else for (var i = 0; i < n; i++) d.push(fixed && fixed[i] ? fixed[i] : 1 + ri(st, 6));
    st.dice = d; st.rolled = true; var s = d.reduce(function (a, b) { return a + b; }, 0); ev(st, 'dice', { p: p.id, d: d, exact: !!st.flags.express });
    if (d.length === 2 && d[0] === d[1]) draw(st, p);
    move(st, p, s); arrive(st); return true;
  }
  function move(st, p, s) { var from = p.pos; p.pos = (p.pos + s) % N; ev(st, 'move', { p: p.id, from: from, to: p.pos, n: s }); if (from + s >= N) { p.cash += K.start; ev(st, 'cash', { p: p.id, n: K.start, why: 'start', at: 0 }); } }
  function arrive(st) {
    var p = st.players[st.cur], t = T[p.pos]; st.tile = p.pos; st.phase = 'act';
    if (t.type === 'ward') {
      var inc = r10(price(st, p.pos) * .1); p.cash += inc; ev(st, 'cash', { p: p.id, n: inc, why: 'visit', at: p.pos });
      var R = rents(st, p.pos, p.id), sum = R.reduce(function (a, b) { return a + b; }, 0);
      if (sum > 0) { if (p.shield > 0) { p.shield--; ev(st, 'shield', { p: p.id, n: sum }); } else { R.forEach(function (n, o) { if (n > 0) { p.cash -= n; st.players[o].cash += n; ev(st, 'rent', { p: p.id, o: o, n: n, w: p.pos }); } }); settle(st, p.id); } }
    } else if (t.type === 'start') { p.cash += 150; ev(st, 'cash', { p: p.id, n: 150, why: 'hq', at: 0 }); }
    else if (t.type === 'bank') { var g = 100 + Math.round(p.loan * .1); if (p.loan) { p.loan = Math.max(0, p.loan - g); ev(st, 'relief', { p: p.id, n: g }); } else { p.cash += 150; ev(st, 'cash', { p: p.id, n: 150, why: 'bank', at: 8 }); } }
    else if (t.type === 'plan') { var c = []; while (c.length < 3) { var x = CARD[ri(st, CARD.length)]; if (c.indexOf(x) < 0) c.push(x); } st.offer = c; st.phase = 'pick'; }
    else if (t.type === 'air') { st.phase = 'fly'; }
    else if (t.type === 'chance') fortune(st, p);
    else if (t.type === 'auction') openAuction(st);
    if (st.phase !== 'over') checkMissions(st);
    if (p.out && st.phase !== 'over') endTurn(st);
  }
  function fortune(st, p) {
    var k = ri(st, 8), w, L;
    if (k === 0) { p.cash += 250; ev(st, 'fortune', { p: p.id, f: 'grant', n: 250 }); }
    else if (k === 1) { var n = 60 + owned(st, p.id).length * 25; p.cash -= n; ev(st, 'fortune', { p: p.id, f: 'tax', n: -n }); settle(st, p.id); }
    else if (k === 2) { draw(st, p); ev(st, 'fortune', { p: p.id, f: 'card', n: 0 }); }
    else if (k === 3) { L = owned(st, p.id); if (L.length) { w = L[ri(st, L.length)][0]; bump(st, w, .2); ev(st, 'fortune', { p: p.id, f: 'up', n: 0, w: w }); } else { p.cash += 150; ev(st, 'fortune', { p: p.id, f: 'grant', n: 150 }); } }
    else if (k === 4) { var g = 0, from = {}; st.players.forEach(function (q) { if (q.id !== p.id && !q.out) { var x = Math.min(70, Math.max(0, q.cash)); q.cash -= x; g += x; from[q.id] = x; } }); p.cash += g; ev(st, 'fortune', { p: p.id, f: 'party', n: g, from: from }); }
    else if (k === 5) { L = []; WARDS.forEach(function (a) { st.wards[a].lots.forEach(function (l, i) { if (!l && T[a].price <= 340) L.push([a, i]); }); }); if (L.length) { var a = L[ri(st, L.length)]; st.wards[a[0]].lots[a[1]] = { o: p.id, use: 'res', lv: 1 }; ev(st, 'fortune', { p: p.id, f: 'land', n: 0, w: a[0] }); } else { p.cash += 200; ev(st, 'fortune', { p: p.id, f: 'grant', n: 200 }); } }
    else if (k === 6) { w = income(st, p.id) + 80; p.cash += w; ev(st, 'fortune', { p: p.id, f: 'income', n: w }); }
    else { L = owned(st, p.id).filter(function (a) { return st.wards[a[0]].lots[a[1]].lv < 3; }); if (L.length) { var b = L[ri(st, L.length)]; st.wards[b[0]].lots[b[1]].lv++; ev(st, 'fortune', { p: p.id, f: 'build', n: 0, w: b[0] }); } else { p.cash += 150; ev(st, 'fortune', { p: p.id, f: 'grant', n: 150 }); } }
  }
  function canBuy(st, w) { var p = st.players[st.cur]; return st.phase === 'act' && w === p.pos && T[w].type === 'ward' && st.bought < 2 && st.wards[w].lots.indexOf(null) >= 0 && p.cash >= buyPrice(st, w); }
  function buy(st, use) { var p = st.players[st.cur], w = p.pos; if (!canBuy(st, w) || !has(D.USES, use)) return false; var n = buyPrice(st, w), i = st.wards[w].lots.indexOf(null); p.cash -= n; st.wards[w].lots[i] = { o: p.id, use: use, lv: 1 }; st.bought++; ev(st, 'buy', { p: p.id, w: w, i: i, n: n, use: use }); after(st, p, w, use); return true; }
  function after(st, p, w, use) { bump(st, w, .03); if (use === 'off') WARDS.forEach(function (x) { if (T[x].area === T[w].area) bump(st, x, .015); }); if (owner(st, w) === p.id) { ev(st, 'control', { p: p.id, w: w }); if (controls(st, p.id, T[w].area).length === 3) ev(st, 'area', { p: p.id, a: T[w].area }); } checkMissions(st); }
  function canOut(st, w, i) { var p = st.players[st.cur], q = st.wards[w], l = q && q.lots[i]; return st.phase === 'act' && w === p.pos && !!l && l.o !== p.id && !q.mark && st.bought < 1 && p.cash >= buyout(st, w, i); }
  function takeover(st, i) { var p = st.players[st.cur], w = p.pos; if (!canOut(st, w, i)) return false; var n = buyout(st, w, i), l = st.wards[w].lots[i], o = l.o; p.cash -= n; st.players[o].cash += n; l.o = p.id; st.bought++; ev(st, 'takeover', { p: p.id, o: o, w: w, i: i, n: n }); after(st, p, w); return true; }
  // 増築は「止まった区」か「支配している区」で、1ターン2回まで
  function canUp(st, w, i) { var p = st.players[st.cur], q = st.wards[w], l = q && q.lots[i]; return st.phase === 'act' && !!l && l.o === p.id && l.lv < 3 && st.built < 2 && (w === p.pos || owner(st, w) === p.id) && p.cash >= upCost(st, w, i, p); }
  function upgrade(st, w, i) { if (!canUp(st, w, i)) return false; var p = st.players[st.cur], n = upCost(st, w, i, p); p.cash -= n; if (p.grant) p.grant--; st.wards[w].lots[i].lv++; st.built++; ev(st, 'build', { p: p.id, w: w, i: i, n: n, lv: st.wards[w].lots[i].lv }); bump(st, w, .02); checkMissions(st); return true; }
  function canMark(st, w) { var p = st.players[st.cur], q = st.wards[w]; return st.phase === 'act' && !!q && !q.mark && owner(st, w) === p.id && st.built < 2 && q.lots.every(function (l) { return l.lv >= 2; }) && p.cash >= markCost(st, w); }
  function landmark(st, w) { if (!canMark(st, w)) return false; var p = st.players[st.cur], n = markCost(st, w); p.cash -= n; st.wards[w].mark = true; st.built = 2; ev(st, 'mark', { p: p.id, w: w, n: n }); bump(st, w, .06); checkMissions(st); return true; }
  function manage(st) { return st.phase === 'act' || st.phase === 'start'; }
  function sell(st, w, i) { var l = st.wards[w] && st.wards[w].lots[i]; if (!manage(st) || !l || l.o !== st.cur) return false; doSell(st, st.cur, w, i); return true; }
  function borrow(st, n) { if (!manage(st) || !(n > 0) || n % 100 || n > credit(st, st.cur)) return false; var p = st.players[st.cur]; p.loan += n; p.cash += n; ev(st, 'loan', { p: p.id, n: n }); return true; }
  function repay(st, n) { var p = st.players[st.cur]; n = Math.min(n, p.loan, p.cash); if (!manage(st) || !(n > 0)) return false; p.loan -= n; p.cash -= n; ev(st, 'repay', { p: p.id, n: n }); return true; }

  // ---- カード ----
  function canCard(st, c, arg) {
    var p = st.players[st.cur]; if (!has(D.CARDS, c) || p.hand.indexOf(c) < 0 || !manage(st)) return false; var d = D.CARDS[c]; if (d.when === 'start' && st.phase !== 'start') return false;
    if ((c === 'express' || c === 'triple') && (st.flags.express || st.flags.triple)) return false;
    if (arg === undefined) { if (c === 'zone') return owned(st, p.id).length > 0; if (c === 'strike') return WARDS.some(function (w) { return st.wards[w].lots.some(function (l) { return l && l.o !== p.id; }); }); return true; }
    if (c === 'express') return arg >= 1 && arg <= 6 && arg % 1 === 0; if (c === 'zone') return has(st.wards, arg) && st.wards[arg].lots.some(function (l) { return l && l.o === p.id; }); if (c === 'strike') return has(st.wards, arg) && st.wards[arg].lots.some(function (l) { return l && l.o !== p.id; }); return true;
  }
  function useCard(st, c, arg) {
    if ((has(D.CARDS, c) && (D.CARDS[c].pick || c === 'express') && arg === undefined) || !canCard(st, c, arg)) return false; var p = st.players[st.cur]; p.hand.splice(p.hand.indexOf(c), 1); var o = { p: p.id, c: c, w: D.CARDS[c].pick ? +arg : undefined };
    if (c === 'express') st.flags.express = arg; else if (c === 'triple') st.flags.triple = 1; else if (c === 'talks') st.flags.talks = 1; else if (c === 'shield') p.shield++; else if (c === 'grant') p.grant++;
    else if (c === 'zone') bump(st, arg, .25); else if (c === 'strike') st.wards[arg].strike = 2;
    else if (c === 'levy') { var t = st.players[leaderOther(st, p.id)]; o.n = t ? Math.max(0, Math.round(t.cash * .12)) : 0; if (t) { t.cash -= o.n; p.cash += o.n; o.o = t.id; } }
    ev(st, 'use', o); return true;
  }
  function pick(st, i) { if (st.phase !== 'pick' || !st.offer || !st.offer[i]) return false; var p = st.players[st.cur], c = st.offer[i]; if (p.hand.length >= K.hand) { p.cash += 60; ev(st, 'cash', { p: p.id, n: 60, why: 'full' }); } else { p.hand.push(c); ev(st, 'card', { p: p.id, c: c }); } st.offer = null; st.phase = 'act'; return true; }
  function fly(st, w) { if (st.phase !== 'fly') return false; if (w === null) { st.phase = 'act'; return true; } if (!has(st.wards, w)) return false; w = +w; var p = st.players[st.cur], from = p.pos; p.pos = w; ev(st, 'fly', { p: p.id, from: from, to: w }); arrive(st); return true; }

  // ---- 競売（1口を順に競り上げる。最後に残った人が払う） ----
  function openAuction(st) {
    var L = []; WARDS.forEach(function (w) { if (st.wards[w].lots.indexOf(null) >= 0) L.push(w); });
    if (!L.length) { var p = st.players[st.cur]; p.cash += 150; ev(st, 'cash', { p: p.id, n: 150, why: 'noauction', at: p.pos }); return; }
    var w = L[ri(st, L.length)]; st.auction = { w: w, bid: r10(price(st, w) * .5), by: null, turn: st.cur, live: st.players.filter(function (q) { return !q.out; }).map(function (q) { return q.id; }) }; st.phase = 'auction'; ev(st, 'auction', { w: w });
  }
  function nextBid(st, big) { var a = st.auction; return a.by === null ? (big ? r10(a.bid * 1.4) : a.bid) : r10(a.bid + price(st, a.w) * (big ? .25 : .1)); }
  function bid(st, mode) {
    var a = st.auction; if (st.phase !== 'auction' || !a) return false; var who = a.turn, i = a.live.indexOf(who), nx = a.live[(i + 1) % a.live.length];
    if (mode === 'pass') { a.live.splice(i, 1); ev(st, 'bid', { p: who, pass: true }); } else { var n = nextBid(st, mode === 'big'); if (n > st.players[who].cash) return false; a.bid = n; a.by = who; ev(st, 'bid', { p: who, n: n }); }
    if (!a.live.length || (a.live.length === 1 && a.by === a.live[0])) {
      if (a.by === null) ev(st, 'nobid', { w: a.w });
      else { var p = st.players[a.by], q = st.wards[a.w], k = q.lots.indexOf(null); p.cash -= a.bid; q.lots[k] = { o: p.id, use: bestUse(st, a.w, p.id), lv: 1 }; ev(st, 'won', { p: p.id, w: a.w, i: k, n: a.bid }); after(st, p, a.w); }
      st.auction = null; st.phase = 'act'; return true;
    }
    a.turn = nx; return true;
  }
  function bestUse(st, w, pid) { var c = { res: 0, com: 0, off: 0 }; owned(st, pid).forEach(function (a) { c[st.wards[a[0]].lots[a[1]].use]++; }); var m = st.market.now === 'slump' ? st.market.next : st.market.now; if (T[w].rank === 'S' || T[w].rank === 'A') return m === 'boom' && c.off < c.com ? 'off' : 'com'; return c.res <= c.com ? 'res' : 'com'; }

  function endTurn(st) {
    if (st.phase !== 'act' && !(st.players[st.cur].out && st.phase !== 'over')) return false;
    var n = st.players.length, i = st.cur, wrap = false; do { i++; if (i >= n) { i = 0; wrap = true; } } while (st.players[i].out);
    st.cur = i; st.flags = {}; st.dice = []; st.rolled = false; st.bought = 0; st.built = 0; st.offer = null; st.auction = null;
    if (wrap && newRound(st)) return true;
    st.phase = 'start'; var p = st.players[i]; st.tile = p.pos; ev(st, 'turn', { p: i });
    var g = income(st, i), t = interest(p); if (g) { p.cash += g; ev(st, 'income', { p: i, n: g }); } if (t) { p.cash -= t; ev(st, 'interest', { p: i, n: t }); settle(st, i); if (st.phase !== 'over' && p.out) return endTurn(st); }
    return true;
  }
  function newRound(st) {
    st.hist.push(st.players.map(function (p) { return assets(st, p.id); })); st.round++;
    if (st.round > st.max) { st.round = st.max; st.hist.pop(); finish(st); return true; }
    WARDS.forEach(function (w) { var q = st.wards[w]; if (q.strike > 0) q.strike--; });
    var m = st.market; m.left--; if (m.left <= 0) { m.now = m.next; m.left = 2 + ri(st, 3); var r = rnd(st); m.next = m.now === 'calm' ? (r < .55 ? 'boom' : 'slump') : m.now === 'boom' ? (r < .55 ? 'slump' : 'calm') : (r < .6 ? 'calm' : 'boom'); ev(st, 'market', { now: m.now }); }
    var d = { boom: .025, calm: .006, slump: -.022 }[m.now]; WARDS.forEach(function (w) { bump(st, w, d + (rnd(st) - .5) * .02); });
    if (rnd(st) < .5) { var k = ri(st, D.NEWS.length), w = WARDS[ri(st, WARDS.length)]; bump(st, w, D.NEWS[k].d); ev(st, 'news', { n: k, w: w }); }
    if (st.round % 5 === 1) { var R = ranking(st).filter(function (i) { return !st.players[i].out; }), last = st.players[R[R.length - 1]]; last.cash += 120; draw(st, last); ev(st, 'quarter', { rank: R, last: last.id, n: 120 }); }
    checkMissions(st); return false;
  }

  // ---- 保存データ。形の合わない値は捨てる（壊れた保存で起動ごと落ちないように） ----
  function parse(raw) {
    try {
      var s = typeof raw === 'string' ? JSON.parse(raw) : raw; if (!s || s.v !== 1 || !Array.isArray(s.players) || s.players.length < 2 || s.players.length > 4) return null;
      var int = function (v, a, b) { if (typeof v !== 'number' || !isFinite(v) || v < a || v > b) throw 0; return Math.round(v); }, one = function (v, L) { if (L.indexOf(v) < 0) throw 0; return v; }, n = s.players.length;
      var st = create({ players: n, seed: 1 }); st.ev = []; st.seed = int(s.seed, 0, 4294967295); st.level = one(s.level, ['easy', 'normal', 'hard']); st.max = one(s.max, [12, 20, 30]); st.round = int(s.round, 1, st.max); st.cur = int(s.cur, 0, n - 1); st.phase = one(s.phase, ['start', 'act', 'pick', 'fly', 'auction']);
      st.market = { now: one(s.market.now, PH), next: one(s.market.next, PH), left: int(s.market.left, 0, 9) }; st.bought = int(s.bought, 0, 2); st.built = int(s.built, 0, 2); st.rolled = s.rolled === true; st.dice = (Array.isArray(s.dice) ? s.dice : []).slice(0, 3).map(function (d) { return int(d, 1, 6); });
      var f = s.flags || {}; if (f.express) st.flags.express = int(f.express, 1, 6); if (f.triple) st.flags.triple = 1; if (f.talks) st.flags.talks = 1;
      st.players = s.players.map(function (p, i) { return { id: i, ai: p.ai === true, persona: int(p.persona, 0, 2), cash: int(p.cash, 0, 1e8), pos: int(p.pos, 0, N - 1), loan: int(p.loan, 0, 1e7), hand: (Array.isArray(p.hand) ? p.hand : []).slice(0, K.hand).map(function (c) { return one(c, CARD); }), shield: int(p.shield || 0, 0, 9), grant: int(p.grant || 0, 0, 9), out: p.out === true }; });
      if (st.players[st.cur].out) return null; st.tile = st.players[st.cur].pos;
      WARDS.forEach(function (w) { var q = s.wards[w]; st.wards[w] = { idx: Math.max(.5, Math.min(2.6, +q.idx || 1)), mark: q.mark === true, strike: int(q.strike || 0, 0, 2), lots: T[w].lots === q.lots.length ? q.lots.map(function (l) { return l === null ? null : { o: int(l.o, 0, n - 1), use: one(l.use, ['res', 'com', 'off']), lv: int(l.lv, 1, 3) }; }) : (function () { throw 0; })() }; if (st.wards[w].mark && owner(st, w) === null) st.wards[w].mark = false; });
      st.missions = s.missions.slice(0, 3).map(function (m) { return one(m, MIS); }); st.done = {}; st.missions.forEach(function (m) { if (has(s.done || {}, m)) st.done[m] = int(s.done[m], 0, n - 1); });
      st.hist = (Array.isArray(s.hist) ? s.hist : []).slice(-40).map(function (r) { return st.players.map(function (_, i) { return int(r[i], -1e8, 1e8); }); });
      if (st.phase === 'pick') st.offer = s.offer.slice(0, 3).map(function (c) { return one(c, CARD); });
      if (st.phase === 'auction') { var a = s.auction; if (!has(st.wards, a.w) || st.wards[a.w].lots.indexOf(null) < 0) throw 0; st.auction = { w: +a.w, bid: int(a.bid, 0, 1e6), by: a.by === null ? null : int(a.by, 0, n - 1), turn: int(a.turn, 0, n - 1), live: a.live.map(function (i) { return int(i, 0, n - 1); }) }; if (st.auction.live.indexOf(st.auction.turn) < 0) throw 0; }
      return st;
    } catch (_) { return null; }
  }
  function serialize(st) { var o = {}; Object.keys(st).forEach(function (k) { if (k !== 'ev') o[k] = st[k]; }); return JSON.stringify(o); }

  return { K: K, N: N, T: T, WARDS: WARDS, create: create, parse: parse, serialize: serialize, rnd: rnd, roll: roll, buy: buy, canBuy: canBuy, takeover: takeover, canOut: canOut, upgrade: upgrade, canUp: canUp, landmark: landmark, canMark: canMark, sell: sell, borrow: borrow, repay: repay, canCard: canCard, useCard: useCard, pick: pick, fly: fly, bid: bid, nextBid: nextBid, endTurn: endTurn,
    price: price, buyPrice: buyPrice, upCost: upCost, markCost: markCost, lotValue: lotValue, buyout: buyout, owner: owner, owned: owned, controls: controls, rentLot: rentLot, rents: rents, income: income, interest: interest, property: property, assets: assets, credit: credit, ranking: ranking, leaderOther: leaderOther, bestUse: bestUse, missionOk: missionOk, legal: legal };
});
