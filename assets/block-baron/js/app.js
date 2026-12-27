/* 街区王 — 画面と進行。規則は BB（rules.js）、絵は BB_VIEW。文字は必ず textContent で入れる */
(function () {
  'use strict';
  var B = window.BB, D = window.BB_DATA, V = window.BB_VIEW, A = window.BB_AI, X = window.BB_SFX, T = B.T, KEY = 'blockbaron_v1', PREF = 'blockbaron_pref';
  var $ = function (id) { return document.getElementById(id); }, st = null, busy = false, epoch = 0, cash = [], sel = -1, last = [], openCard = null, logs = [];
  var pref = { lang: (navigator.language || 'ja').slice(0, 2) === 'ja' ? 'ja' : 'en', sound: true, music: true, speed: 1, time: 'auto', follow: innerWidth < 900, seen: false, players: 3, humans: 1, level: 'normal', max: 20 };
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (_) { return false; } }
  function read(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  (function () { try { var p = JSON.parse(read(PREF) || '{}'); Object.keys(pref).forEach(function (k) { if (p && Object.prototype.hasOwnProperty.call(p, k) && typeof p[k] === typeof pref[k]) pref[k] = p[k]; }); } catch (_) {} if (pref.lang !== 'en') pref.lang = 'ja'; if ([1, 2, 4].indexOf(pref.speed) < 0) pref.speed = 1; if (['auto', 'day', 'night'].indexOf(pref.time) < 0) pref.time = 'auto'; if ([2, 3, 4].indexOf(pref.players) < 0) pref.players = 3; if ([1, 2, 3, 4].indexOf(pref.humans) < 0) pref.humans = 1; if ([12, 20, 30].indexOf(pref.max) < 0) pref.max = 20; if (['easy', 'normal', 'hard'].indexOf(pref.level) < 0) pref.level = 'normal'; })();
  var savePref = function () { store(PREF, JSON.stringify(pref)); }, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var t = function (ja, en) { return pref.lang === 'ja' ? ja : en; }, L = function (o) { return pref.lang === 'ja' ? o.ja : o.en; }, yen = function (n) { return t(Math.round(n).toLocaleString('ja-JP') + '億', '¥' + (Math.round(n) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'B'); };
  function h(tag, cls, kids, on) { var e = document.createElement(tag); if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; (Array.isArray(kids) ? kids : kids === undefined || kids === null ? [] : [kids]).forEach(function (k) { if (k) e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); }); if (on) e.addEventListener('click', on); return e; }
  function put(e, kids) { e.replaceChildren.apply(e, kids.filter(Boolean)); }
  function btn(cls, main, sub, on, off) { var b = h('button', 'btn ' + cls, [h('b', '', main), sub ? h('small', '', sub) : null], on); b.disabled = !!off; return b; }
  function pname(i) { var p = st.players[i]; if (p.ai) return L(D.PERSONAS[p.persona]); var hs = st.players.filter(function (q) { return !q.ai; }).length; return hs === 1 ? t('あなた', 'You') : t('プレイヤー' + (i + 1), 'Player ' + (i + 1)); }
  function wname(i) { return L(T[i]); }
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, reduce ? Math.min(ms, 120) : ms / pref.speed); }); };
  function human() { return st && st.phase !== 'over' && !st.players[st.phase === 'auction' ? st.auction.turn : st.cur].ai; }

  // ---- 出来事を文にする ----
  function say(e) {
    var p = e.p !== undefined && st.players[e.p] ? pname(e.p) : '', n = e.n !== undefined ? yen(Math.abs(e.n)) : '', w = e.w !== undefined ? wname(e.w) : '';
    switch (e.k) {
      case 'turn': return t(p + 'の番です', p + (p === 'You' ? 'r turn' : "'s turn"));
      case 'dice': return t(p + 'の出目は ' + e.d.join(' と '), p + ' rolled ' + e.d.join(' + ')) + (e.d.length === 2 && e.d[0] === e.d[1] ? t('。ゾロ目でカードを1枚', '. Doubles: draw a card') : '');
      case 'cash': return { start: t(p + 'は本社を通過して ' + n, p + ' passed Head Office: ' + n), hq: t(p + 'は本社に到着。特別配当 ' + n, p + ' reached Head Office: bonus ' + n), bank: t('無借金の優遇で ' + n, 'Debt-free bonus: ' + n), visit: e.at !== undefined && T[e.at].type === 'ward' ? t(wname(e.at) + ': ' + T[e.at].noteJa + '（' + n + '）', wname(e.at) + ': ' + T[e.at].noteEn + ' (' + n + ')') : '', full: t('手札がいっぱい。カードを ' + n + ' に換えた', 'Hand full: card cashed for ' + n), noauction: t('売り出す土地がなく、手数料 ' + n, 'Nothing to sell: fee income ' + n) }[e.why] || '';
      case 'income': return t(p + 'の事業収入 ' + n, p + ' business income ' + n); case 'interest': return t(p + 'は利息 ' + n + ' を支払った', p + ' paid ' + n + ' interest');
      case 'rent': return t(p + 'は' + w + 'で ' + pname(e.o) + 'へ賃料 ' + n, p + ' paid ' + n + ' rent to ' + pname(e.o) + ' in ' + w); case 'shield': return t(p + 'は賃料 ' + n + ' を免除された', p + ' skipped ' + n + ' of rent');
      case 'buy': return t(p + 'が' + w + 'に' + D.USES[e.use].ja + 'を建てた（' + n + '）', p + ' built ' + D.USES[e.use].en.toLowerCase() + ' in ' + w + ' (' + n + ')'); case 'takeover': return t(p + 'が' + w + 'の物件を ' + pname(e.o) + 'から買収（' + n + '）', p + ' took over a lot in ' + w + ' from ' + pname(e.o) + ' (' + n + ')');
      case 'build': return t(p + 'が' + w + 'を Lv' + e.lv + ' に増築（' + n + '）', p + ' upgraded ' + w + ' to Lv' + e.lv + ' (' + n + ')'); case 'mark': return t(p + 'が「' + T[e.w].lmJa + '」を建てた！', p + ' built the ' + T[e.w].lmEn + '!');
      case 'control': return t(p + 'が' + w + 'を支配。賃料が上がる', p + ' now controls ' + w + '. Rent rises'); case 'area': return t(p + 'が' + D.AREAS[e.a].ja + 'エリアで3区連携！', p + ' linked 3 wards in the ' + D.AREAS[e.a].en + ' area!');
      case 'sell': return e.forced ? t(p + 'は資金繰りのため' + w + 'を ' + n + ' で手放した', p + ' had to sell in ' + w + ' for ' + n) : t(p + 'は' + w + 'の物件を ' + n + ' で売却', p + ' sold a lot in ' + w + ' for ' + n);
      case 'loan': return t(p + 'は ' + n + ' を借り入れた', p + ' borrowed ' + n); case 'repay': return t(p + 'は ' + n + ' を返済した', p + ' repaid ' + n); case 'relief': return t('中央銀行の支援で借入が ' + n + ' 減った', 'Bank relief cut debt by ' + n); case 'out': return t(p + 'は倒産した', p + (p === 'You' ? ' are' : ' is') + ' bankrupt');
      case 'card': return t(p + 'は「' + D.CARDS[e.c].ja + '」を手に入れた', p + ' got ' + D.CARDS[e.c].en); case 'use': return t(p + 'が「' + D.CARDS[e.c].ja + '」を使った', p + ' used ' + D.CARDS[e.c].en) + (w ? ' — ' + w : '') + (e.n ? '（' + n + '）' : '');
      case 'fly': return t(p + 'は' + wname(e.to) + 'へ移動', p + ' travelled to ' + wname(e.to)); case 'auction': return t(w + 'の1口が競売に出た', 'A lot in ' + w + ' is up for auction');
      case 'bid': return e.pass ? t(p + 'は降りた', p + ' passed') : t(p + 'が ' + n + ' を付けた', p + ' bid ' + n); case 'won': return t(p + 'が' + w + 'を ' + n + ' で落札', p + ' won the lot in ' + w + ' for ' + n); case 'nobid': return t('買い手がつかなかった', 'No bids');
      case 'market': return t('景気が「' + D.MARKET[e.now].ja + '」に変わった', 'The economy turned: ' + D.MARKET[e.now].en); case 'news': return t(w + ': ' + D.NEWS[e.n].ja, w + ': ' + D.NEWS[e.n].en) + t(D.NEWS[e.n].d > 0 ? '（地価上昇）' : '（地価下落）', D.NEWS[e.n].d > 0 ? ' (prices up)' : ' (prices down)');
      case 'quarter': return t('決算。最下位の' + pname(e.last) + 'に支援金 ' + n + ' とカード', 'Settlement. ' + pname(e.last) + ' gets ' + n + ' and a card'); case 'mission': return t(p + 'が目標達成「' + D.MISSIONS[e.id].ja + '」＋' + n, p + ' completed “' + D.MISSIONS[e.id].en + '” +' + n);
      case 'fortune': return p + ': ' + ({ grant: t('都市計画の補助金 ' + n, 'City grant ' + n), tax: t('固定資産税 ' + n, 'Property tax ' + n), card: t('良い縁に恵まれ、カードを1枚', 'A lucky meeting: one card'), up: t(w + 'の地価が大きく上がった', 'Land prices jump in ' + w), party: t('開業祝いを ' + n + ' 受け取った', 'Received ' + n + ' in gifts'), land: t(w + 'の土地を1口ゆずり受けた', 'Inherited a lot in ' + w), income: t('臨時の事業収入 ' + n, 'Extra business income ' + n), build: t(w + 'の建物が1段増築された', 'A free upgrade in ' + w) })[e.f];
      case 'over': return t('最終決算。勝者は' + pname(e.p), 'Final settlement. Winner: ' + pname(e.p));
    } return '';
  }
  function announce(s, big, color) { if (!s) return; logs.unshift(s); logs.length = Math.min(logs.length, 40); $('ticker').textContent = s; if (big) { var b = h('div', 'banner', s); if (color) b.style.setProperty('--c', color); $('banners').replaceChildren(b); setTimeout(function () { b.remove(); }, 2300 / pref.speed + 400); } }

  // ---- 出来事を順に見せる ----
  async function drain() {
    var my = epoch, q = st.ev.splice(0);
    for (var i = 0; i < q.length; i++) {
      var e = q[i], col = e.p !== undefined ? D.COLORS[e.p] : null, big = { mark: 1, area: 1, mission: 1, market: 1, quarter: 1, out: 1, fortune: 1 }[e.k]; announce(say(e), big || (e.k === 'turn' && st.players.filter(function (p) { return !p.ai; }).length > 1), col);
      var add = function (p, n) { cash[p] += n; hud(); };
      if (e.k === 'turn') { V.S.active = e.p; sel = V.S.pos[e.p]; V.S.sel = sel; if (!st.players[e.p].ai) X.play('turn'); sky(); hud(); if (pref.follow) V.focus(sel, zoomIn()); await wait(e.p && st.players[e.p].ai ? 380 : 200); }
      else if (e.k === 'dice') { if (e.exact) { await wait(200); } else { X.play('dice'); V.roll(e.d, reduce ? 60 : 850 / pref.speed, 650 / pref.speed); await wait(1250); } }
      else if (e.k === 'move') { for (var s = 0; s < e.n; s++) { var a = (e.from + s) % B.N, b = (a + 1) % B.N; await hop(e.p, a, b, 190, .32); if (my !== epoch) return; X.play('step'); if (pref.follow) V.focus(b, zoomIn()); } sel = e.to; V.S.sel = sel; ward(); await wait(160); }
      else if (e.k === 'fly') { X.play('fly'); await hop(e.p, e.from, e.to, 1000, 2.2); sel = e.to; V.S.sel = sel; if (pref.follow) V.focus(sel, zoomIn()); }
      else if (e.k === 'cash' || e.k === 'income') { add(e.p, e.n); V.float(e.k === 'income' ? V.S.pos[e.p] : e.at !== undefined ? e.at : V.S.pos[e.p], '+' + yen(e.n), '#8ff0b4'); X.play('coin'); await wait(e.why === 'visit' ? 260 : 380); }
      else if (e.k === 'rent') { add(e.p, -e.n); cash[e.o] += e.n; V.coinsTo(e.w, V.S.pos[e.o]); V.float(e.w, '−' + yen(e.n), '#ff9d8f', 0, 26); X.play('pay'); await wait(950); hud(); }
      else if (e.k === 'interest') { add(e.p, -e.n); await wait(260); } else if (e.k === 'loan') { add(e.p, e.n); await wait(200); } else if (e.k === 'repay') { add(e.p, -e.n); await wait(200); }
      else if (e.k === 'buy' || e.k === 'won') { add(e.p, -e.n); V.born(e.w + ':' + e.i); V.float(e.w, '−' + yen(e.n), '#ffd98a'); X.play('buy'); if (e.k === 'won') { sel = e.w; V.S.sel = sel; } await wait(620); }
      else if (e.k === 'build') { add(e.p, -e.n); V.born(e.w + ':' + e.i); V.float(e.w, 'Lv' + e.lv, '#8fe3ff', 0, 26); X.play('build'); await wait(620); }
      else if (e.k === 'mark') { add(e.p, -e.n); V.born(e.w + ':m'); X.play('fanfare'); if (!reduce) V.firework(); if (pref.follow) V.focus(e.w, zoomIn()); await wait(1700); }
      else if (e.k === 'takeover') { add(e.p, -e.n); cash[e.o] += e.n; V.touch(); V.coinsTo(e.w, V.S.pos[e.o]); X.play('buy'); await wait(800); }
      else if (e.k === 'sell') { add(e.p, e.n); V.touch(); V.float(e.w, '+' + yen(e.n), '#8ff0b4'); X.play('pay'); await wait(420); }
      else if (e.k === 'fortune') { if (e.from) Object.keys(e.from).forEach(function (o) { cash[o] -= e.from[o]; }); if (e.n) add(e.p, e.n); if (e.f === 'land') { st.wards[e.w].lots.forEach(function (l, k) { if (l && l.o === e.p) V.born(e.w + ':' + k); }); } V.touch(); X.play(e.f === 'tax' ? 'bad' : 'card'); await wait(1300); }
      else if (e.k === 'mission') { add(e.p, e.n); X.play('fanfare'); await wait(1500); } else if (e.k === 'area') { X.play('fanfare'); if (!reduce) V.firework(); await wait(1500); } else if (e.k === 'control') { V.touch(); X.play('coin'); V.float(e.w, t('支配', 'CONTROL'), '#ffe2a0', 0, 26); await wait(620); }
      else if (e.k === 'market') { X.play('news'); hud(); await wait(1200); } else if (e.k === 'news') { X.play('news'); V.touch(); V.float(e.w, D.NEWS[e.n].d > 0 ? t('地価 ↑', 'Price ↑') : t('地価 ↓', 'Price ↓'), D.NEWS[e.n].d > 0 ? '#8ff0b4' : '#ff9d8f', 0, 24); await wait(900); }
      else if (e.k === 'auction') { X.play('gavel'); sel = e.w; V.S.sel = sel; await wait(700); } else if (e.k === 'bid') { X.play('tap'); await wait(420); } else if (e.k === 'nobid') { await wait(500); }
      else if (e.k === 'card' || e.k === 'use' || e.k === 'shield') { X.play('card'); V.touch(); await wait(620); } else if (e.k === 'out') { cash[e.p] = 0; X.play('bad'); V.touch(); await wait(1500); } else if (e.k === 'quarter') { sync(); await wait(500); if (!allAi() && st.phase !== 'over') await report(e); }
      if (my !== epoch) return;
    }
    if (st.ev.length) return drain();
  }
  function hop(p, a, b, d, z) { return new Promise(function (r) { if (reduce) { V.S.pos[p] = b; return r(); } var done = false, f = function () { if (!done) { done = true; V.S.pos[p] = b; delete V.S.hops[p]; r(); } }; V.hop(p, a, b, d / pref.speed, z, f); setTimeout(f, d / pref.speed + 400); }); }   // 画面が裏に回って描画が止まっても進む
  function zoomIn() { return innerWidth < 900 ? Math.max(.95, V.cam.fit * 2.3) : V.cam.fit * 1.55; }
  function allAi() { return st.players.every(function (p) { return p.ai || p.out; }); }
  function sync() { cash = st.players.map(function (p) { return p.cash; }); V.touch(); hud(); }
  function sky() { V.S.nightTo = pref.time === 'day' ? 0 : pref.time === 'night' ? 1 : [0, 0, 0, .45, 1, 1, .5][(st ? st.round - 1 : 0) % 7]; }

  async function run(fn) {       // 1手指して、見せて、相手の番なら続ける
    if (busy || !st) return; var my = epoch; busy = true; openCard = null; V.S.pick = null;
    try {
      if (fn && fn() === false) { busy = false; render(); return; } render(); await drain(); if (my !== epoch) return; sync(); save();
      while (st.phase !== 'over' && !human()) { await wait(st.phase === 'auction' ? 260 : 330); if (my !== epoch) return; if (!A.step(st)) { B.endTurn(st); } ward(); await drain(); if (my !== epoch) return; sync(); save(); }
    } catch (e) { V.errors.push(String(e && e.stack || e)); } finally { if (my === epoch) busy = false; }
    if (my !== epoch) return; sync(); render(); if (st.phase === 'over') { store(KEY, null); X.play('fanfare'); if (!reduce) V.firework(); V.fit(); over(); }
  }
  function save() { if (st && st.phase !== 'over' && !store(KEY, B.serialize(st))) $('nosave').hidden = false; }

  // ---- 画面の部品 ----
  function hud() {
    if (!st) return; var R = B.ranking(st), m = st.market;
    put($('players'), st.players.map(function (p) {
      var c = h('button', 'pl' + (p.id === st.cur ? ' on' : '') + (p.out ? ' out' : ''), [V.thumb('tok' + p.id, 40, 48), h('span', 'pn', [h('b', '', pname(p.id)), h('span', 'cash', p.out ? t('倒産', 'Bankrupt') : yen(cash[p.id] === undefined ? p.cash : cash[p.id])), h('small', '', t('総資産 ', 'Worth ') + yen(B.assets(st, p.id)) + (p.loan ? t(' ／ 借入 ', ' / debt ') + yen(p.loan) : ''))]), h('span', 'pr', String(R.indexOf(p.id) + 1))], function () { who(p.id); });
      c.style.setProperty('--c', D.COLORS[p.id]); c.setAttribute('aria-label', pname(p.id) + ' ' + yen(p.cash) + ' ' + t((R.indexOf(p.id) + 1) + '位', 'rank ' + (R.indexOf(p.id) + 1))); return c;
    }));
    put($('round'), [h('b', '', st.round + ' / ' + st.max), h('small', '', t('ラウンド', 'Round'))]); var mk = $('market'); mk.dataset.m = m.now;
    put(mk, [h('b', '', L(D.MARKET[m.now])), h('small', '', t('あと' + m.left + 'R → ' + D.MARKET[m.next].ja, m.left + 'R → ' + D.MARKET[m.next].en))]);
    put($('missions'), [h('h2', '', t('先着の経営目標（＋400億）', 'Goals: first gets +¥40B'))].concat(st.missions.map(function (id) { var d = Object.prototype.hasOwnProperty.call(st.done, id) ? st.done[id] : null, e = h('p', d === null ? '' : 'done', [h('i', ''), h('span', '', L(D.MISSIONS[id])), d !== null ? h('b', '', pname(d)) : null]); if (d !== null) e.style.setProperty('--c', D.COLORS[d]); return e; })));
  }
  function stat(k, v, c) { return h('div', 'stat ' + (c || ''), [h('span', '', k), h('b', '', v)]); }
  function ward() {
    var box = $('ward'); if (!st) return; if (sel < 0) sel = st.tile; var d = T[sel], my = human() && !busy, me = st.cur, p = st.players[me], kids = [];
    if (st.phase === 'auction' && st.auction) return put(box, auctionUI());
    if (my && st.phase === 'pick') return put(box, [h('h2', '', t('都市計画局', 'City Planning')), h('p', 'note', t('3枚から1枚を選んで手札に加えます。', 'Choose one card to keep.'))].concat(st.offer.map(function (c, i) { return btn('wide card-' + c, L(D.CARDS[c]), t(D.CARDS[c].dJa, D.CARDS[c].dEn), function () { run(function () { return B.pick(st, i); }); }); })));
    if (my && st.phase === 'fly' && T[sel].type !== 'ward') { V.S.pick = B.WARDS.slice(); return put(box, [h('h2', '', t('交通ターミナル', 'Terminal')), h('p', 'note', t('行きたい区を盤の上で選んでください。着いた区で買い物もできます（賃料もかかります）。', 'Pick any ward on the board. You can buy there, and rent applies too.')), h('div', 'chips', B.WARDS.map(function (w) { return h('button', 'chip', wname(w), function () { choose(w); }); })), btn('wide ghost', t('移動しない', 'Stay here'), '', function () { run(function () { return B.fly(st, null); }); })]); }
    if (d.type !== 'ward') {
      var txt = { start: t('通過で300億、ぴったり止まると＋150億。', 'Pass for ¥30B, land for +¥15B.'), chance: t('8種類の運だめし。補助金・用地の譲渡・増築・税金など。', 'One of eight events: grants, land, upgrades or tax.'), auction: t('空いている1口が競売にかかります。全員が参加できます。', 'A vacant lot goes to auction. Everyone may bid.'), bank: t('借入があれば一部を帳消し。無ければ150億の優遇。', 'Cuts part of your debt, or pays ¥15B if you have none.'), plan: t('カード3枚から1枚を選べます。', 'Choose one of three cards.'), air: t('好きな区へ移動できます。', 'Travel to any ward.') }[d.type];
      kids = [h('h2', '', L(d)), h('p', 'note', txt)];
    } else {
      var q = st.wards[sel], own = B.owner(st, sel), ar = D.AREAS[d.area], here = p.pos === sel, act = my && st.phase === 'act', ch = Math.round((q.idx - 1) * 100), head = h('div', 'whead', [h('span', 'rank', d.rank), h('h2', '', L(d)), h('span', 'area', L(ar))]); head.style.setProperty('--c', ar.color); kids.push(head);
      kids.push(h('div', 'stats', [stat(t('1口の値段', 'Lot price'), yen(B.price(st, sel))), stat(t('地価', 'Land'), (ch > 0 ? '+' : '') + ch + '%', ch > 0 ? 'up' : ch < 0 ? 'down' : ''), stat(t('いま止まると', 'Rent now'), yen(B.rents(st, sel, me).reduce(function (a, b) { return a + b; }, 0)))]));
      kids.push(h('div', 'lots', q.lots.map(function (l, i) {
        var e = h('div', 'lot' + (l ? '' : ' empty')), more = []; if (!l) { put(e, [h('span', 'lt', ''), h('span', 'ln', [h('b', '', t('空き地', 'Vacant'))])]); return e; }
        e.style.setProperty('--c', D.COLORS[l.o]); if (act && l.o === me && l.lv < 3 && (here || own === me)) more.push(btn('mini', t('増築', 'Upgrade'), yen(B.upCost(st, sel, i, p)), function () { run(function () { return B.upgrade(st, sel, i); }); }, !B.canUp(st, sel, i)));
        if (act && here && l.o !== me && !q.mark) more.push(btn('mini red', t('買収', 'Take over'), yen(B.buyout(st, sel, i)), function () { run(function () { return B.takeover(st, i); }); }, !B.canOut(st, sel, i)));
        if (my && l.o === me && (st.phase === 'act' || st.phase === 'start')) more.push(btn('mini ghost', t('売却', 'Sell'), yen(B.lotValue(st, sel, i) * B.K.sell), function () { ask(t(wname(sel) + 'の' + D.USES[l.use].ja + 'を売りますか？', 'Sell this ' + D.USES[l.use].en.toLowerCase() + ' lot in ' + wname(sel) + '?'), function () { run(function () { return B.sell(st, sel, i); }); }); }));
        put(e, [h('span', 'lt', V.thumb(l.use + l.lv, 40, 46)), h('span', 'ln', [h('b', '', L(D.USES[l.use]) + ' Lv' + l.lv), h('small', '', pname(l.o) + t('・賃料 ', ' · rent ') + yen(B.rentLot(st, sel, i)))]), h('span', 'lb', more)]); return e;
      })));
      if (q.mark) kids.push(h('p', 'note gold', t('ランドマーク「' + d.lmJa + '」: 賃料1.6倍・買収されない', d.lmEn + ': rent ×1.6, immune to takeover'))); if (q.strike) kids.push(h('p', 'note warn', t('工事規制中: 賃料が半分（あと' + q.strike + 'ラウンド）', 'Roadworks: half rent for ' + q.strike + ' rounds')));
      if (own !== null) { var n = B.controls(st, own, d.area).length; kids.push(h('p', 'note', t(pname(own) + 'が支配（賃料1.5倍' + (n > 1 ? '・同エリア' + n + '区連携 +' + (n - 1) * 20 + '%' : '') + '）', pname(own) + ' controls it (rent ×1.5' + (n > 1 ? ', ' + n + '-ward link +' + (n - 1) * 20 + '%' : '') + ')'))); }
      if (my && st.phase === 'fly') kids.push(btn('wide gold', t('この区へ移動', 'Travel here'), t('賃料がかかる場合があります', 'Rent may apply'), function () { var w = sel; run(function () { return B.fly(st, w); }); }));
      if (act && here && q.lots.indexOf(null) >= 0) {
        if (st.bought < 2) kids.push(h('h3', '', t(st.bought ? '2口目を買う（3割増し） ' : '何を建てる？ ', st.bought ? 'Second lot (+30%) ' : 'Build what? ') + yen(B.buyPrice(st, sel))));
        if (st.bought < 2) kids.push(h('div', 'uses', ['res', 'com', 'off'].map(function (u) { var b = h('button', 'use', [V.thumb(u + '1', 54, 54), h('b', '', L(D.USES[u])), h('small', '', t(D.USES[u].dJa, D.USES[u].dEn))], function () { run(function () { return B.buy(st, u); }); }); b.disabled = !B.canBuy(st, sel); b.dataset.use = u; return b; })));
        if (st.bought < 2 && !B.canBuy(st, sel)) kids.push(h('p', 'note warn', t('現金が足りません。「資金」から借りられます。', 'Not enough cash. Use “Finance” to borrow.')));
      }
      if (act && own === me && !q.mark) kids.push(btn('wide gold', t('ランドマーク「' + d.lmJa + '」', d.lmEn), q.lots.every(function (l) { return l.lv >= 2; }) ? yen(B.markCost(st, sel)) + t('／このターンの増築枠を使い切る', ' / uses this turn’s upgrades') : t('全部の建物を Lv2 以上にすると建てられる', 'Needs every building at Lv2+'), function () { var w = sel; run(function () { return B.landmark(st, w); }); }, !B.canMark(st, sel)));
      if (act) { var U = B.controls(st, me).filter(function (w) { return w !== sel && (B.canMark(st, w) || st.wards[w].lots.some(function (_, i) { return B.canUp(st, w, i); })); }); if (U.length) kids.push(h('div', 'chips', [h('span', 'cl', t('ほかに増築できる区', 'Also upgradable'))].concat(U.map(function (w) { return h('button', 'chip', wname(w), function () { choose(w); }); })))); }
    }
    put(box, kids);
  }
  function auctionUI() {
    var a = st.auction, my = human() && !busy, me = a.turn, n1 = B.nextBid(st), n2 = B.nextBid(st, true), k = [h('h2', '', t('競売: ', 'Auction: ') + wname(a.w)), h('p', 'note', t('相場 ', 'Market price ') + yen(B.price(st, a.w)) + t('。最後まで残った人が買えます。', '. The last bidder wins.')), h('div', 'bid', [h('small', '', a.by === null ? t('開始価格', 'Opening price') : pname(a.by)), h('b', '', yen(a.bid))])];
    k.push(h('div', 'chips', st.players.filter(function (p) { return !p.out; }).map(function (p) { var c = h('span', 'chip' + (a.live.indexOf(p.id) < 0 ? ' off' : ''), pname(p.id)); c.style.borderColor = D.COLORS[p.id]; return c; })));
    if (my) k.push(btn('wide gold', yen(n1) + t(' を付ける', ' bid'), '', function () { run(function () { return B.bid(st, 'bid'); }); }, n1 > st.players[me].cash), btn('wide', yen(n2) + t(' まで一気に上げる', ' jump bid'), '', function () { run(function () { return B.bid(st, 'big'); }); }, n2 > st.players[me].cash), btn('wide ghost', t('降りる', 'Pass'), '', function () { run(function () { return B.bid(st, 'pass'); }); }));
    return k;
  }
  function dock() {
    if (!st) return; var my = human() && !busy, me = human() ? st.phase === 'auction' ? st.auction.turn : st.cur : st.players.findIndex(function (p) { return !p.ai && !p.out; }), p = st.players[me], act = [];
    put($('hand'), p ? p.hand.map(function (c, i) { var d = D.CARDS[c], ok = my && me === st.cur && B.canCard(st, c), b = h('button', 'pcard c-' + c + (openCard === i ? ' open' : ''), [h('b', '', L(d)), h('small', '', t(d.dJa, d.dEn))], function () { play(c, i); }); b.disabled = !ok; return b; }) : []);
    if (my && st.phase === 'start') act = [btn('go', st.flags.express ? t(st.flags.express + 'マス進む', 'Move ' + st.flags.express) : t('サイコロを振る', 'Roll dice'), st.flags.triple ? t('3個で振る', 'three dice') : t('Rキー', 'R key'), function () { run(function () { return B.roll(st); }); })];
    else if (my && st.phase === 'act') act = [btn('go end', t('ターン終了', 'End turn'), t('Eキー', 'E key'), function () { run(function () { return B.endTurn(st); }); })];
    else if (st.phase !== 'over' && !my) act = [h('div', 'thinking', [h('i'), h('span', '', st.phase === 'auction' ? t('競売中', 'Auction') : pname(st.cur) + t(' の番', ''))])];
    else if (st.phase === 'over') act = [btn('go', t('もう一度遊ぶ', 'Play again'), '', title)];
    if (my && (st.phase === 'start' || st.phase === 'act')) act.push(btn('side', t('資金', 'Finance'), p.loan ? t('借入 ', 'debt ') + yen(p.loan) : t('借入・返済', 'loans'), finance));
    put($('act'), act); $('tip').textContent = my ? tip(p) : '';
  }
  function tip(p) {
    if (st.phase === 'start') return p.hand.length ? t('振る前に手札を使えます。', 'You may play a card before rolling.') : t('まずはサイコロを。', 'Roll to begin your turn.');
    if (st.phase === 'act' && T[p.pos].type === 'ward') { if (B.canBuy(st, p.pos)) { var mine = st.wards[p.pos].lots.filter(function (l) { return l && l.o === p.id; }).length; return mine === T[p.pos].lots - 1 ? t('あと1口で' + wname(p.pos) + 'を支配できます！', 'One more lot to control ' + wname(p.pos) + '!') : t('区の全口をそろえると賃料が1.5倍になります。', 'Own every lot in a ward for ×1.5 rent.'); } return t('支配している区なら、離れていても増築できます。', 'You can upgrade any ward you control.'); }
    return st.phase === 'fly' ? t('盤の上の区を押してください。', 'Tap a ward on the board.') : '';
  }
  function render() { if (!st) return; hud(); if (!(human() && !busy && st.phase === 'fly') && !openCard) V.S.pick = null; ward(); dock(); }
  function choose(i) { if (V.S.pick && openCard !== null && V.S.pick.indexOf(i) >= 0) { var c = st.players[st.cur].hand[openCard]; openCard = null; V.S.pick = null; return run(function () { return B.useCard(st, c, i); }); } sel = i; V.S.sel = i; X.play('tap'); if (st) ward(); }
  function play(c, i) {
    var d = D.CARDS[c]; if (c === 'express') return modal(L(d), [h('p', 'note', t('進む数を選んでください。', 'Choose how far to move.')), h('div', 'six', [1, 2, 3, 4, 5, 6].map(function (n) { var to = (st.players[st.cur].pos + n) % B.N; return btn('', String(n), wname(to), function () { close(); run(function () { return B.useCard(st, c, n); }); }); }))]);
    if (d.pick) { if (openCard === i) { openCard = null; V.S.pick = null; return dock(); } openCard = i; V.S.pick = B.WARDS.filter(function (w) { return B.canCard(st, c, w); }); V.fit(); dock(); $('tip').textContent = t('光っている区を選んでください。', 'Choose a highlighted ward.'); return; }
    run(function () { return B.useCard(st, c); });
  }

  // ---- 窓 ----
  var dlg = $('dlg'), afterClose = null;
  function modal(titleText, kids, cls, lock) { put($('dlgbody'), [h('h2', '', titleText)].concat(kids)); dlg.className = cls || ''; dlg.dataset.lock = lock ? '1' : ''; $('dlgx').hidden = !!lock; $('dlgx').setAttribute('aria-label', t('閉じる', 'Close')); if (!dlg.open) dlg.showModal(); $('dlgbody').scrollTop = 0; }
  function close() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', function () { var f = afterClose; afterClose = null; if (f) f(); }); dlg.addEventListener('cancel', function (e) { if (dlg.dataset.lock) e.preventDefault(); }); dlg.addEventListener('click', function (e) { if (e.target === dlg && !dlg.dataset.lock) close(); }); $('dlgx').addEventListener('click', close);
  function ask(q, yes) { modal(q, [h('div', 'row', [btn('ghost', t('やめる', 'Cancel'), '', close), btn('gold', t('はい', 'Yes'), '', function () { close(); yes(); })])], 'small'); }
  function finance() {
    var p = st.players[st.cur], c = B.credit(st, p.id), re = Math.min(p.loan, p.cash); modal(t('資金', 'Finance'), [h('div', 'stats', [stat(t('現金', 'Cash'), yen(p.cash)), stat(t('借入', 'Debt'), yen(p.loan)), stat(t('あと借りられる額', 'Available credit'), yen(c))]), h('p', 'note', t('借入の利息は毎ターン4%。借りられる上限は、持っている物件の評価の半分＋400億です。', 'Interest is 4% each turn. Your limit is half your property value plus ¥40B.')),
      h('div', 'six', [200, 500, 1000].map(function (n) { return btn('', '+' + yen(n), t('借りる', 'borrow'), function () { close(); run(function () { return B.borrow(st, n); }); }, n > c); }).concat([200, 500, re].map(function (n, i) { return btn('ghost', '−' + yen(n), i === 2 ? t('全部返す', 'repay all') : t('返す', 'repay'), function () { close(); run(function () { return B.repay(st, n); }); }, !n || n > re); }))) , h('div', 'stats', [stat(t('次の事業収入', 'Next income'), yen(B.income(st, p.id))), stat(t('次の利息', 'Next interest'), yen(B.interest(p)))])]);
  }
  function who(i) { if (!st) return; var p = st.players[i], O = B.owned(st, i), W = O.map(function (a) { return a[0]; }).filter(function (w, k, a) { return a.indexOf(w) === k; }); modal(pname(i), [h('div', 'stats', [stat(t('現金', 'Cash'), yen(p.cash)), stat(t('物件', 'Property'), yen(B.property(st, i))), stat(t('借入', 'Debt'), yen(p.loan)), stat(t('毎ターンの収入', 'Income / turn'), yen(B.income(st, i))), stat(t('支配区', 'Wards held'), String(B.controls(st, i).length)), stat(t('手札', 'Cards'), String(p.hand.length))]), p.ai ? h('p', 'note', t('性格: ', 'Style: ') + t(D.PERSONAS[p.persona].sJa, D.PERSONAS[p.persona].sEn)) : null, h('div', 'chips', W.map(function (w) { return h('button', 'chip' + (B.owner(st, w) === i ? ' own' : ''), wname(w), function () { close(); choose(w); }); }))].filter(Boolean)); }
  function chart(w, hh) {
    var c = h('canvas', 'chart'), r = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'), H = st.hist, all = H.reduce(function (a, b) { return a.concat(b); }, []), hi = Math.max.apply(null, all.concat([100])), lo = Math.min(0, Math.min.apply(null, all)), pl = 50, pr = 14, pt = 10, pb = 22, X_ = function (i) { return pl + (w - pl - pr) * (H.length < 2 ? 0 : i / (H.length - 1)); }, Y = function (v) { return pt + (hh - pt - pb) * (1 - (v - lo) / (hi - lo)); };
    c.width = w * r; c.height = hh * r; c.style.aspectRatio = w + '/' + hh; c.setAttribute('role', 'img'); c.setAttribute('aria-label', t('総資産の推移', 'Net worth over time')); x.scale(r, r); x.font = '11px sans-serif'; x.textBaseline = 'middle'; var stp = Math.pow(10, Math.floor(Math.log10(hi))) / 2; while (hi / stp > 5) stp *= 2; for (var v = 0; v <= hi; v += stp) { x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 1; x.beginPath(); x.moveTo(pl, Y(v)); x.lineTo(w - pr, Y(v)); x.stroke(); x.fillStyle = '#b8b3a6'; x.textAlign = 'right'; x.fillText(v.toLocaleString(), pl - 6, Y(v)); }
    x.textAlign = 'center'; for (var i = 0; i < H.length; i += Math.max(1, Math.ceil(H.length / 7))) x.fillText(String(i), X_(i), hh - 8); st.players.forEach(function (p) { x.strokeStyle = D.COLORS[p.id]; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); H.forEach(function (row, i) { i ? x.lineTo(X_(i), Y(row[p.id])) : x.moveTo(X_(i), Y(row[p.id])); }); x.stroke(); x.fillStyle = D.COLORS[p.id]; x.beginPath(); x.arc(X_(H.length - 1), Y(H[H.length - 1][p.id]), 4, 0, 7); x.fill(); }); return c;
  }
  function table() { return h('div', 'rank-list', B.ranking(st).map(function (i, k) { var e = h('div', 'rk', [h('b', 'no', String(k + 1)), V.thumb('tok' + i, 34, 42), h('span', '', pname(i)), h('b', '', st.players[i].out ? t('倒産', 'Bankrupt') : yen(B.assets(st, i)))]); e.style.setProperty('--c', D.COLORS[i]); return e; })); }
  function report(e) { return new Promise(function (r) { afterClose = r; modal(t('第' + (st.round - 1) / 5 + '期 決算', 'Settlement ' + (st.round - 1) / 5), [table(), chart(520, 190), h('p', 'note', say(e)), btn('gold wide', t('続ける', 'Continue'), '', close)], 'report'); }); }
  function over() { var w = st.winner; modal(st.players[w].ai ? t(pname(w) + 'の勝ち', pname(w) + ' wins') : t('街区王 誕生！', 'Block Baron!'), [table(), chart(520, 210), h('p', 'note', t('支配した区 ', 'Wards held ') + st.players.map(function (p) { return pname(p.id) + ' ' + B.controls(st, p.id).length; }).join(t('／', ' / '))), h('div', 'row', [btn('ghost', t('盤を見る', 'View board'), '', close), btn('gold', t('もう一度遊ぶ', 'Play again'), '', function () { close(); title(); })])], 'report'); }
  function help() {
    var sec = function (a, b) { return [h('h3', '', a), h('p', '', b)]; }; modal(t('あそびかた', 'How to play'), [].concat(
      sec(t('目的', 'Goal'), t('東京23区をめぐって土地を買い、最終ラウンドの総資産（現金＋物件−借入）で1位を目指します。', 'Tour the 23 wards of Tokyo, buy land, and finish with the highest net worth: cash + property − debt.')),
      sec(t('1ターンの流れ', 'Your turn'), t('手札を使う（任意）→ サイコロ → 止まったマスで行動 → ターン終了。空き地は1ターン2口まで買えます（2口目は3割増し）。', 'Play cards (optional) → roll → act on the tile → end turn. Buy up to two lots per turn; the second costs 30% more.')),
      sec(t('建物は3種類', 'Three building types'), t('住宅: 毎ターン家賃が入り、不況に強い。商業: 止まった相手からの賃料が高い。オフィス: 好況に大きく稼ぎ、同じエリアの地価も上げる。', 'Homes: steady income, safe in a slump. Shops: high rent from visitors. Offices: big income in a boom and lift area prices.')),
      sec(t('支配・連携・ランドマーク', 'Control, links, landmarks'), t('区の全口を持つと支配（賃料1.5倍）。同じエリアの支配区が増えるほど＋20%ずつ。全棟を Lv2 以上にすると、その区だけのランドマークを建てられます。', 'Own all lots to control a ward (rent ×1.5). Each extra controlled ward in the same area adds 20%. With every building at Lv2+, build a unique landmark.')),
      sec(t('買収と競売', 'Takeovers and auctions'), t('相手の物件に止まったら、評価額の1.8倍で買収できます（1ターン1口。ランドマークの区は不可）。競売場では空き地を全員で競り合います。', 'Landing on a rival’s lot, buy it out at 1.8× its value (one per turn, not in landmark wards). At the auction house everyone bids for a vacant lot.')),
      sec(t('景気を読む', 'Read the economy'), t('好況・安定・不況がめぐり、次の景気は上の表示で予告されます。地価は景気・ニュース・開発で動きます。', 'Boom, steady and slump take turns, and the next phase is shown at the top. Land prices move with the economy, news and development.')),
      sec(t('操作', 'Controls'), t('盤はドラッグで移動、ホイール・ピンチで拡大。R＝振る、E＝終了、1〜3＝建てる、[ ]＝マスを順に見る、0＝全体表示。', 'Drag to pan, wheel or pinch to zoom. R roll, E end turn, 1–3 build, [ ] browse tiles, 0 whole board.'))), 'help'); pref.seen = true; savePref();
  }
  function seg(label, key, opts, fn) { return h('div', 'seg', [h('span', '', label), h('div', '', opts.map(function (o) { var b = h('button', pref[key] === o[0] ? 'on' : '', o[1], function () { pref[key] = o[0]; savePref(); X.init(); X.play('tap'); fn && fn(); }); b.setAttribute('aria-pressed', String(pref[key] === o[0])); return b; }))]); }
  function settings() { var again = function () { X.set(pref.sound, pref.music); sky(); V.S.lang = pref.lang; V.touch(); words(); render(); settings(); }; modal(t('設定', 'Settings'), [seg(t('言語', 'Language'), 'lang', [['ja', '日本語'], ['en', 'English']], again), seg(t('効果音と曲', 'Sound'), 'sound', [[true, t('入', 'On')], [false, t('切', 'Off')]], again), seg(t('曲', 'Music'), 'music', [[true, t('入', 'On')], [false, t('切', 'Off')]], again), seg(t('進む速さ', 'Speed'), 'speed', [[1, t('ふつう', 'Normal')], [2, t('はやい', 'Fast')], [4, t('とても', 'Fastest')]], again), seg(t('街の時間', 'Time of day'), 'time', [['auto', t('移り変わる', 'Cycle')], ['day', t('昼', 'Day')], ['night', t('夜', 'Night')]], again), seg(t('駒を追う', 'Follow pieces'), 'follow', [[true, t('する', 'On')], [false, t('しない', 'Off')]], function () { if (!pref.follow) V.fit(); again(); }), h('div', 'row', [btn('ghost', t('記録', 'Log'), '', function () { modal(t('記録', 'Log'), [h('ol', 'loglist', logs.map(function (s) { return h('li', '', s); }))]); }), btn('ghost', t('最初からやり直す', 'New game'), '', function () { close(); title(); })])]); }
  function title() {
    var saved = B.parse(read(KEY)); if (pref.humans > pref.players) pref.humans = pref.players;
    modal('', [h('div', 'tt', [h('p', 'en', 'BLOCK BARON TOKYO'), h('h1', '', '街区王'), h('p', 'sub', t('東京23区編', 'The 23 Wards of Tokyo'))]),
      h('div', 'toks', [0, 1, 2, 3].map(function (i) { return V.thumb('tok' + i, 62, 76); })),
      saved ? btn('gold wide', t('つづきから', 'Continue'), t(saved.round + ' / ' + saved.max + ' ラウンド・' + saved.players.length + '人', 'Round ' + saved.round + ' / ' + saved.max), function () { begin(saved); }) : null,
      seg(t('参加人数', 'Players'), 'players', [[2, '2'], [3, '3'], [4, '4']], title), seg(t('うち人が操作', 'Human players'), 'humans', [1, 2, 3, 4].filter(function (n) { return n <= pref.players; }).map(function (n) { return [n, String(n)]; }), title), seg(t('相手の強さ', 'Rivals'), 'level', [['easy', t('かんたん', 'Easy')], ['normal', t('ふつう', 'Normal')], ['hard', t('むずかしい', 'Hard')]], title), seg(t('長さ', 'Length'), 'max', [[12, t('短い 12', '12')], [20, t('標準 20', '20')], [30, t('長い 30', '30')]], title),
      btn((saved ? '' : 'gold ') + 'wide', t('新しく始める', 'New game'), saved ? t('いまの続きは消えます', 'Replaces the saved game') : '', function () { begin(B.create({ players: pref.players, humans: pref.humans, level: pref.level, max: pref.max })); }),
      h('div', 'row', [btn('ghost', t('あそびかた', 'How to play'), '', function () { afterClose = null; help(); afterClose = title; }), btn('ghost', pref.lang === 'ja' ? 'English' : '日本語', '', function () { pref.lang = pref.lang === 'ja' ? 'en' : 'ja'; savePref(); V.S.lang = pref.lang; V.touch(); words(); title(); }), h('a', 'btn ghost', h('b', '', t('作品一覧へ', 'All works')))])].filter(Boolean), 'title', true);
    dlg.querySelector('a').href = 'index.html#works';
  }
  function begin(s) {
    epoch++; busy = false; st = s; openCard = null; logs = []; V.S.st = st; V.S.hops = {}; V.S.floats = []; V.S.coins = []; V.S.dice = null; V.S.births = {}; V.S.pick = null; V.S.pos = st.players.map(function (p) { return p.pos; }); V.S.active = st.cur; sel = st.players[st.cur].pos; V.S.sel = sel; cash = st.players.map(function (p) { return p.cash; }); st.ev.unshift.apply(st.ev, []); afterClose = null; X.init(); X.set(pref.sound, pref.music); close(); document.body.classList.add('playing'); sky(); layout(); V.fit(); render(); save(); run(function () { return true; }); if (!pref.seen) help();
  }

  // ---- 入力 ----
  function layout() { V.resize(); var c = $('game').getBoundingClientRect(), wide = innerWidth >= 900, f = function (id) { var e = $(id), r = e.getBoundingClientRect(); return r.width ? r : null; }, L_ = f('left'), R_ = f('ward'), Dk = f('dock'); V.inset(wide && document.body.classList.contains('playing') ? { l: L_ ? L_.right - c.left + 6 : 0, r: R_ ? c.right - R_.left + 6 : 0, t: 4, b: Dk ? c.bottom - Dk.top + 4 : 0 } : { l: 0, r: 0, t: 0, b: 0 }); }
  var cv = $('game'), ptr = new Map(), moved = 0, pinch = 0, xy = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, xy(e)); if (ptr.size === 1) moved = 0; pinch = 0; X.init(); });
  cv.addEventListener('pointermove', function (e) { var p = xy(e); if (!ptr.has(e.pointerId)) { if (e.pointerType === 'mouse' && st) { V.S.hover = V.hit(p[0], p[1]); cv.style.cursor = V.S.hover >= 0 ? 'pointer' : 'grab'; } return; } var o = ptr.get(e.pointerId); ptr.set(e.pointerId, p); if (ptr.size === 1) { moved += Math.abs(p[0] - o[0]) + Math.abs(p[1] - o[1]); if (moved > 6) V.pan(p[0] - o[0], p[1] - o[1]); } else { moved = 99; var a = Array.from(ptr.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) V.zoomAt(d / pinch, (a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2); pinch = d; } });
  var up = function (e) { var p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && p && moved <= 6 && st) { var i = V.hit(p[0], p[1]); if (i >= 0) choose(i); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', function () { V.S.hover = -1; });
  cv.addEventListener('wheel', function (e) { e.preventDefault(); var p = xy(e); V.zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * .0022), p[0], p[1]); }, { passive: false }); cv.addEventListener('dblclick', function () { V.fit(); });
  addEventListener('keydown', function (e) { if (!st || dlg.open || e.ctrlKey || e.metaKey || e.altKey) return; var k = e.key.toLowerCase(), my = human() && !busy; if (k === 'r' && my && st.phase === 'start') run(function () { return B.roll(st); }); else if (k === 'e' && my && st.phase === 'act') run(function () { return B.endTurn(st); }); else if ('123'.indexOf(k) >= 0 && my && st.phase === 'act') { var u = ['res', 'com', 'off'][+k - 1]; if (B.canBuy(st, st.players[st.cur].pos)) run(function () { return B.buy(st, u); }); } else if (k === '[' || k === ']') choose((sel + (k === ']' ? 1 : 31)) % 32); else if (k === '0') V.fit(); else if (k === '+' || k === ';') V.zoomAt(1.25, cv.clientWidth / 2, cv.clientHeight / 2); else if (k === '-') V.zoomAt(.8, cv.clientWidth / 2, cv.clientHeight / 2); else return; e.preventDefault(); });
  var csz = ''; function refit() { var k = cv.clientWidth + 'x' + cv.clientHeight; if (k === csz) return; csz = k; layout(); if (pref.follow && st) V.focus(sel, zoomIn()); else V.fit(true); }
  if (window.ResizeObserver) new ResizeObserver(refit).observe(cv); addEventListener('resize', refit);
  $('bset').addEventListener('click', function () { X.init(); settings(); }); $('bhelp').addEventListener('click', help); $('bfit').addEventListener('click', function () { V.fit(); }); $('bzin').addEventListener('click', function () { V.zoomAt(1.4, cv.clientWidth / 2, cv.clientHeight / 2); }); $('bzout').addEventListener('click', function () { V.zoomAt(.7, cv.clientWidth / 2, cv.clientHeight / 2); });
  $('bspd').addEventListener('click', function () { pref.speed = pref.speed === 1 ? 2 : pref.speed === 2 ? 4 : 1; savePref(); words(); });
  function words() { document.documentElement.lang = pref.lang; $('bspd').textContent = '×' + pref.speed; [['bspd', t('進む速さ', 'Speed')], ['bset', t('設定', 'Settings')], ['bhelp', t('あそびかた', 'How to play')], ['bfit', t('全体を見る', 'Whole board')], ['bzin', t('拡大', 'Zoom in')], ['bzout', t('縮小', 'Zoom out')], ['back', t('作品一覧へ戻る', 'Back to works')]].forEach(function (a) { $(a[0]).setAttribute('aria-label', a[1]); $(a[0]).title = a[1]; }); $('nosave').textContent = t('この端末では保存できません。閉じると続きは残りません。', 'Saving is unavailable on this device.'); $('brand').textContent = t('街区王 東京23区編', 'Block Baron Tokyo'); cv.setAttribute('aria-label', t('東京23区の立体盤。マスを押すと右に詳細が出ます', '3D board of the 23 wards of Tokyo. Select a tile for details')); }

  V.S.lang = pref.lang; words(); V.init(cv, reduce); layout(); V.fit(true); X.set(pref.sound, pref.music);
  V.load(function (ok) { $('loading').hidden = true; if (!ok) { modal(t('絵を読み込めませんでした', 'Could not load the artwork'), [h('p', 'note', t('通信を確かめて、もう一度読み込んでください。', 'Check your connection and reload.')), btn('gold wide', t('読み込み直す', 'Reload'), '', function () { location.reload(); })], 'small', true); return; } title(); }, function (k) { $('bar').style.transform = 'scaleX(' + k + ')'; });
  if (window.__BB_TEST) window.BLOCK_BARON = { get st() { return st; }, get busy() { return busy; }, begin: begin, run: run, choose: choose, V: V, B: B, A: A, X: X, pref: pref, yen: yen, say: say, title: title };
})();
