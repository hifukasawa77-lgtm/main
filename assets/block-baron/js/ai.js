/* 街区王 — 相手の考え方。1回呼ぶと1手だけ指す（画面は1手ずつ見せる）。盤の情報だけで決め、のぞき見はしない */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(require('./rules.js'), require('./data.js')); else root.BB_AI = f(root.BB, root.BB_DATA); })(typeof self !== 'undefined' ? self : this, function (B, D) {
  'use strict';
  var T = B.T;
  function worst(st, me) {        // これから12マスで払うかもしれない賃料の大きいほう
    var p = st.players[me], m = 0; for (var d = 1; d <= 12; d++) { var w = (p.pos + d) % B.N; if (T[w].type !== 'ward') continue; var s = B.rents(st, w, me).reduce(function (a, b) { return a + b; }, 0); if (s > m) m = s; } return m;
  }
  function reserve(st, me) { var P = D.PERSONAS[st.players[me].persona], lv = { easy: 1.5, normal: 1, hard: .8 }[st.level], end = st.max - st.round < 2 ? .5 : 1; return Math.max(120, worst(st, me) * .75) * P.reserve * lv * end; }
  function want(st, w, me) {      // その区の1口の魅力（1が並）
    var v = 1, L = st.wards[w].lots, mine = 0, foe = {}, z = T[w].area; L.forEach(function (l) { if (!l) return; if (l.o === me) mine++; else foe[l.o] = (foe[l.o] || 0) + 1; });
    if (mine === L.length - 1) v += .7; else if (mine) v += .3; if (Object.keys(foe).some(function (o) { return foe[o] === L.length - 1; })) v += .45; v += .12 * B.controls(st, me, z).length;
    if (st.market.now === 'slump' && st.market.next !== 'slump') v += .1; return v;
  }
  function step(st) {
    if (st.phase === 'auction') {
      var a = st.auction, me0 = a.turn, p0 = st.players[me0], n = B.nextBid(st), max = B.price(st, a.w) * want(st, a.w, me0) * ({ easy: .7, normal: .88, hard: .98 }[st.level]) * (.9 + .2 * B.rnd(st));
      return B.bid(st, n <= max && p0.cash - n > reserve(st, me0) * .6 ? 'bid' : 'pass');
    }
    var me = st.cur, p = st.players[me], hard = st.level === 'hard', easy = st.level === 'easy', keep = reserve(st, me), i, w;
    if (st.phase === 'pick') { var pr = ['grant', 'zone', 'levy', 'shield', 'talks', 'strike', 'express', 'triple'], b = 0; st.offer.forEach(function (c, k) { if (pr.indexOf(c) < pr.indexOf(st.offer[b])) b = k; }); return B.pick(st, b); }
    if (st.phase === 'fly') {
      var best = null, bs = .15; B.WARDS.forEach(function (x) { var c = B.price(st, x), rent = B.rents(st, x, me).reduce(function (s, r) { return s + r; }, 0), s = -rent / 300; if (st.wards[x].lots.indexOf(null) >= 0 && p.cash - rent - c > keep) s += want(st, x, me) * (c / 400); if (B.owner(st, x) === me) s += .2; if (s > bs) { bs = s; best = x; } }); return B.fly(st, best);
    }
    // 手札
    if (!easy || B.rnd(st) < .3) for (i = 0; i < p.hand.length; i++) {
      var c = p.hand[i];
      if (c === 'levy' && B.canCard(st, c)) { var t = st.players[B.leaderOther(st, me)]; if (t && t.cash > 700) return B.useCard(st, c); }
      if (c === 'shield' && !p.shield && B.canCard(st, c) && worst(st, me) > 150) return B.useCard(st, c);
      if (c === 'zone' && B.canCard(st, c)) { var o = B.owned(st, me).sort(function (x, y) { return B.property(st, me) && (B.price(st, y[0]) * cnt(st, y[0], me) - B.price(st, x[0]) * cnt(st, x[0], me)); }); if (o.length > 1) return B.useCard(st, c, o[0][0]); }
      if (c === 'strike' && B.canCard(st, c)) { var m = 0, mw = null; for (var d = 2; d <= 12; d++) { w = (p.pos + d) % B.N; if (T[w].type !== 'ward') continue; var r = B.rents(st, w, me).reduce(function (s, x) { return s + x; }, 0); if (r > m) { m = r; mw = w; } } if (mw !== null && m > 180) return B.useCard(st, c, mw); }
      if (c === 'grant' && !p.grant && st.phase === 'act' && B.owned(st, me).some(function (x) { return st.wards[x[0]].lots[x[1]].lv < 3 && (B.canUp(st, x[0], x[1])); })) return B.useCard(st, c);
      if (c === 'express' && B.canCard(st, c)) { var be = 0, bv = .9; for (d = 1; d <= 6; d++) { w = (p.pos + d) % B.N; var v = 0; if (T[w].type === 'ward') { v = st.wards[w].lots.indexOf(null) >= 0 && p.cash - B.price(st, w) > keep ? want(st, w, me) : 0; v -= B.rents(st, w, me).reduce(function (s, x) { return s + x; }, 0) / 250; } else if (w === 0 || w === 24) v = 1; if (v > bv) { bv = v; be = d; } } if (be) return B.useCard(st, c, be); }
      if (c === 'talks' && st.phase === 'act' && !st.flags.talks && hot(st, me, keep, .6) >= 0) return B.useCard(st, c);
    }
    if (st.phase === 'start') { if (p.loan && p.cash - p.loan > keep * 2.2) return B.repay(st, p.loan); return B.roll(st); }
    if (st.phase !== 'act') return false;
    w = p.pos;
    if (T[w].type === 'ward') {
      if (B.canBuy(st, w) && p.cash - B.buyPrice(st, w) > keep * (want(st, w, me) > 1.4 ? .6 : 1) * (st.bought ? 1.8 : 1)) return B.buy(st, B.bestUse(st, w, me));
      if (hard && st.bought < 1 && st.wards[w].lots.indexOf(null) >= 0 && want(st, w, me) > 1.4) { var need = Math.ceil((B.price(st, w) + keep * .6 - p.cash) / 100) * 100; if (need > 0 && need <= B.credit(st, me) && p.loan < 600) return B.borrow(st, need); }
      i = easy ? -1 : hot(st, me, keep, st.flags.talks ? 1 : 1); if (i >= 0 && B.canOut(st, w, i)) return B.takeover(st, i);
    }
    var L = B.controls(st, me).filter(function (x) { return B.canMark(st, x) && p.cash - B.markCost(st, x) > keep; }); if (L.length && st.max - st.round > 1) return B.landmark(st, L[L.length - 1]);
    var U = B.owned(st, me).filter(function (x) { return B.canUp(st, x[0], x[1]) && p.cash - B.upCost(st, x[0], x[1], p) > keep * (easy ? 1.6 : 1.1); }).sort(function (x, y) { return (B.owner(st, y[0]) === me) - (B.owner(st, x[0]) === me) || st.wards[x[0]].lots[x[1]].lv - st.wards[y[0]].lots[y[1]].lv || B.price(st, y[0]) - B.price(st, x[0]); });
    if (U.length && st.max - st.round > 0) return B.upgrade(st, U[0][0], U[0][1]);
    return B.endTurn(st);
  }
  function cnt(st, w, me) { return st.wards[w].lots.filter(function (l) { return l && l.o === me; }).length; }
  function hot(st, me, keep, f) {  // 買収する価値のある口
    var p = st.players[me], w = p.pos; if (T[w].type !== 'ward' || st.bought || st.wards[w].mark) return -1; var bold = p.persona === 1, L = st.wards[w].lots, best = -1;
    L.forEach(function (l, i) { if (!l || l.o === me) return; var n = B.buyout(st, w, i) * f, ok = cnt(st, w, me) === L.length - 1 || (B.owner(st, w) === l.o && (bold || st.level === 'hard')); if (ok && p.cash - n > keep * (bold ? .8 : 1.2) && (best < 0 || n < B.buyout(st, w, best) * f)) best = i; }); return best;
  }
  return { step: step, reserve: reserve, want: want };
});
