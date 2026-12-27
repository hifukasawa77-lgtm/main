/* 幕末風雲記 — 藩主編の進行。題字 → 支度 → 月ごとの命令 → 事件・防衛・申し入れ → 結末。
 * 規則は rules.js、画面の部品は desk.js、合戦は fight.js。待ちはすべて約束(Promise)で書き、
 * 題字へ戻ったら A.gen を進めて、古い待ちの続きが走らないようにする */
(function (root) {
  'use strict';
  const B = root.BAKU, U = B.ui, R = B.rules, D = B.desk, A = B.app, K = B.battle, { h, $, num, btn, modal, chips, crest, bi } = U, { F, SITE, CMD } = R;
  R.usePeople([...GAME_DATA.people, ...B.PEOPLE]);
  A.gen = 0; const start = $('start-dialog'), ART = (n) => `assets/bakumatsu/actions/${n}.webp`;
  const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
  /* 選ぶまで閉じない問い。戻り値は選んだ値 */
  const ask = A.ask = (o) => new Promise((ok) => { modal(Object.assign({ lock: 1 }, o, { foot: o.options.map((x) => btn(x.ja, x.en, () => { U.sfx('ui_ok', 0.5); U.close(); ok(x.v); }, { main: x.main, disabled: x.disabled, note: x.note, title: x.title, data: { v: String(x.v) } })) })); });

  /* ---- 記録 ---- */
  const KEY = 'bakumatsu-fuunki-v2:', OLD = 'bakumatsu-fuunki-map-v1', END = 'bakumatsu-fuunki-endings';
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const read = (k) => { try { const x = JSON.parse(get(k) || 'null'), S = R.parse(x); return S ? { S, at: typeof x.at === 'number' && isFinite(x.at) ? x.at : 0 } : null; } catch (e) { return null; } };
  const slots = () => [...['auto', '1', '2', '3'].map((n) => ({ key: KEY + n, name: n === 'auto' ? '自動の記録' : `記録${'一二三'[n - 1]}`, en: n === 'auto' ? 'Autosave' : `Slot ${n}`, n })), ...[OLD, OLD + ':1', OLD + ':2', OLD + ':3'].map((key, i) => ({ key, name: i ? `旧版の記録${'一二三'[i - 1]}` : '旧版の記録', en: 'Older version', old: 1 }))].map((x) => Object.assign(x, { got: read(x.key) }));
  let warned = false;
  /* 合戦の途中の盤は記録しない。出した兵は城から引かれ、行き先は合戦の側だけが知っているので、
   * そのまま残すと、読み直したときに兵が消える。片づくまでは、始める前の盤（hold）を記録する */
  let hold = null; const keep = () => { hold = JSON.stringify(A.S); };
  A.save = (n = 'auto') => { if (!A.S) return false; const ok = put(KEY + n, JSON.stringify(Object.assign({}, hold ? JSON.parse(hold) : A.S, { at: Date.now() }))); if (!ok && !warned) { warned = true; U.toast({ text: 'この端末では記録を残せません。閉じると進み具合が消えます。', bad: 1, ms: 6000 }); } return ok; };
  const when = (t) => { if (!t) return ''; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const slotRow = (x, onclick, off) => { const S = x.got && x.got.S; return h('button.d-row', { onclick, disabled: off, data: { slot: x.key } }, S ? crest(F[S.faction]) : h('span.crest.none'), h('span', null, h('b', null, x.name), h('small', null, S ? `${F[S.faction].name}・${D.date(S.year, S.month)}（${S.year}）・${R.mine(S).length}拠点` : '空き')), h('small', null, S ? `${R.diff(S).name} ${when(x.got.at)}` : '')); };
  A.loadBox = () => { const l = slots().filter((x) => x.got); modal({ title: '記録から再開', en: 'Continue', cls: 'small', body: l.length ? h('div.list', null, l.map((x) => slotRow(x, () => { U.close(); play(x.got.S); }))) : h('p', null, 'まだ記録がありません。') }); };
  A.menu = () => {
    const inGame = !!A.S && !start.open, chk = (k, ja, en) => h('label.row.check', null, h('input', { type: 'checkbox', checked: U.prefs[k], onchange: (e) => U.pref(k, e.target.checked) }), h('span', null, ...bi(ja, en)));
    modal({ title: '記録と設定', en: 'Menu', cls: 'small', body: [inGame && h('h4', null, ...bi('記録する', 'Save')), inGame && h('div.list', null, slots().filter((x) => !x.old && x.n !== 'auto').map((x) => slotRow(x, () => { if (A.save(x.n)) { U.sfx('ui_ok'); U.close(); U.toast({ text: `${x.name}へ記録した。` }); } }))), h('p.hint', null, '毎月、自動でも記録しています。記録はこの端末の中だけに残ります。'), h('h4', null, ...bi('設定', 'Settings')), chk('movies', '事件のとき歴史絵巻を流す', 'Play movies at events')], foot: [btn('再開', 'Load', A.loadBox), inGame && btn('題字へ', 'Title', () => { A.save(); title(); }), btn('閉じる', 'Close', () => U.close(), { main: 1 })].filter(Boolean) });
  };

  /* ---- 画面の描き直し ---- */
  /* 地図の見える広さを決める。帯・命令・拠点の札に隠れる分を、地図の余白（pad）として渡す */
  const layout = () => { const v = A.view; if (!v) return; const m = D.narrow(), hud = $('hud').getBoundingClientRect(), card = $('right'), e = $('game'), land = innerWidth > innerHeight; if (!hud.height) return; e.style.setProperty('--ht', Math.round(hud.bottom) + 'px'); const low = card.offsetHeight; e.style.setProperty('--sh', (land ? 0 : low + 8) + 'px'); v.pad = m ? { l: 0, r: 0, t: hud.bottom + 6, b: low && !land ? low + 14 : 8 } : { l: $('left').getBoundingClientRect().right + 10, r: 22, t: hud.bottom + 8, b: 22 }; v.clampView(v.view); v.dirty = true; };
  A.refresh = () => {
    const S = A.S; if (!S) return; const g = $('game'); g.dataset.sheet = A.sheet; $('right').hidden = D.narrow() && (!A.card || A.sheet === 'orders'); D.hud(); D.left(); D.right(); A.view.setState(S); A.view.selected = A.sel;
    const b = R.budget(S), al = $('alert'), t = S.over ? '' : S.gold + b.net < 0 ? `来月、蔵が空になります（${num(S.gold)}両・毎月 −${num(-b.net)}両）` : S.people < 20 ? '民心が尽きかけています。農政を急ぎましょう' : ''; al.hidden = !t; if (al.textContent !== t) al.textContent = t;
    const e = $('advance-button'); e.classList.toggle('done', S.ap < 1); e.classList.remove('sure'); e.textContent = '月を進める'; layout();
  };
  /* k は orders（スマホの命令の盤）・窓の名前（naisei / arms / plot / domains / state / people / counsel）・空（盤をたたむ） */
  A.open = (k) => { A.sheet = k === 'orders' && D.narrow() ? 'orders' : ''; U.sfx('ui_click', 0.35); A.refresh(); if (A.S && D.win[k]) D.win[k](A.S); };
  A.pick = (id, fly) => { if (!A.S) return; if (!id) { if (D.narrow()) { A.card = A.sheet === 'orders'; A.sheet = ''; A.refresh(); } return; } A.sel = A.S.selected = id; A.card = true; A.sheet = ''; U.sfx('ui_click', 0.35); A.refresh(); if (fly || D.narrow()) A.view.focus(id); };
  A.terr = () => { U.pref('terr', !U.prefs.terr); A.view.terrOn = U.prefs.terr; U.sfx('ui_click', 0.35); A.refresh(); };

  /* ---- 命令 ---- */
  const CMD_SND = { farm: 'ui_ok', reform: 'wallhit', drill: 'bugle', recruit: 'march', move: 'march', corps: 'drum_rally', ship: 'splash', hire: 'ui_ok' };
  let busy = false;
  const locked = () => busy || !A.S || !!A.S.over;
  A.order = (id, a, choose) => {
    if (locked()) return; const S = A.S, c = CMD[id], whole = c.args && (!a || choose), ok = R.can(S, id, whole ? undefined : a);
    if (!ok.ok && !(whole && ['build', 'arms', 'corps', 'ship'].includes(c.args) && S.ap > 0)) { U.sfx('ui_click', 0.4); U.toast({ text: `${c.name}：${ok.reason}`, bad: 1 }); return; }
    if (whole) return D.ask[c.args](S, a, id); A.run(id, a);
  };
  A.run = (id, a) => {
    if (locked()) return; const S = A.S, r = R.run(S, id, a); if (!r.ok) { U.toast({ text: r.reason, bad: 1 }); return; } U.drop(); A.sheet = ''; const snd = id === 'arms' ? (R.armory(S).find((x) => x.k === a.k && x.i === a.i) || { w: {} }).w.snd : CMD_SND[id] || 'ui_ok'; U.sfx(snd, 0.75);
    A.save(); A.refresh(); U.toast({ text: r.log, fx: r.fx, art: r.art && ART(r.art) }); if (S.over) flow();
  };

  /* ---- 合戦。指揮するか、任せるか ---- */
  const side = (q, s) => { const x = q[s]; return h('div', null, crest(x), h('b', null, x.label || x.name), h('small', null, q.kind === 'naval' ? `${x.ships.length}隻` : `${num(x.troops)}人`), h('small', null, q.kind === 'naval' ? x.ships.map((y) => y.name).join('・') : `${B.WEAPONS[x.weapon].name}・${B.CANNONS[x.art].name}`)); };
  const versus = (q) => { const foe = q.me === 'atk' ? 'def' : 'atk'; return h('div.versus', null, side(q, q.me), h('i', null, '対'), side(q, foe)); };
  const WX = { clear: '晴れ', rain: '雨。火縄やゲベールは撃ちにくい', snow: '雪', fog: '霧。遠くが見えない' };
  const war = async (q) => { const g = A.gen, r = await B.fight(q); if (g !== A.gen) return null; B.audio.bgm('map'); A.view.resize(); return r; };
  const conduct = async (q, o) => { const g = A.gen, v = await ask(Object.assign({ title: q.title, en: 'Battle', art: `assets/battlefields/${q.field}.webp`, body: [o.lead, versus(q), h('p.hint', null, `空模様：${WX[q.weather]}${q.night ? '・夜の戦い' : ''}`)], options: [{ ja: '自ら指揮する', en: 'Take command', v: 'fight', main: 1 }, { ja: 'おまかせ', en: 'Leave it to the officers', v: 'auto' }, ...(o.more || [])] }, o.box)); if (g !== A.gen) return null; if (v === 'fight') { const r = await war(q); return r && { r }; } if (v === 'auto') { const r = K.auto(q); U.sfx(r.winner === q.me ? 'win' : 'lose', 0.8); return { r, auto: 1 }; } return { v }; };
  const report = (q, o, auto) => U.toast({ text: `${q.title}に${o.win ? '勝利した' : '敗れた'}。`, lines: o.lines, fx: o.fx, bad: !o.win, art: auto ? `assets/battlefields/${q.field}.webp` : null, ms: 5200 });

  A.invade = async (a) => {
    if (locked()) return; const S = A.S, g = A.gen, was = S.control[a.to], ok = R.can(S, 'invade', a); if (!ok.ok) { U.toast({ text: ok.reason, bad: 1 }); return; }
    U.drop(); busy = true; keep(); const x = R.invade(S, a); if (!x.ok) { busy = false; hold = null; U.toast({ text: x.reason, bad: 1 }); return; } A.sheet = ''; A.refresh(); A.view.focus(a.to); A.view.addEffect({ from: a.from, to: a.to, color: F[S.faction].color }); U.sfx('horagai', 0.8); await nap(B.REDUCED.matches ? 100 : 1300); if (g !== A.gen) return;
    let go = true;
    if (x.naval) { const c = await conduct(x.naval, { lead: h('p.lead', null, `${F[was].name}の艦隊が沖で待ち構えている。海を制しなければ、兵を上陸させられない。`) }); if (!c) return; const o = R.settleNaval(S, x.naval, c.r, x.spec); report(x.naval, o, c.auto); go = o.win; A.refresh(); if (c.auto) await nap(900); if (g !== A.gen) return; }
    if (go) { const c = await conduct(x.spec, { lead: h('p.lead', null, `${SITE[a.to].name}へ攻め入る。${x.harass ? `海の上で敵の軍艦に襲われ、${num(x.harass)}人を失った。` : ''}${x.spec.ally ? `同盟の${F[x.spec.ally.f].name}も兵を出した。` : ''}`) }); if (!c) return; const o = R.settle(S, x.spec, c.r); report(x.spec, o, c.auto); }
    busy = false; hold = null; A.sel = a.to; A.save(); A.refresh(); flow();
  };

  /* ---- 事件・防衛・申し入れ ---- */
  const gains = (S, fx) => chips(R.fxText(S, R.scaleFx(S, fx)));
  const event = async (id) => {
    const S = A.S, e = B.eventById[id], g = A.gen, art = D.eventArt(e), eyebrow = `${D.date(e.y, e.m)}（${e.y}）`; if (U.prefs.movies && B.movies.ready(id)) { await B.movies.play(id); if (g !== A.gen) return; }
    const q = R.eventSpec(S, e); let r = null, done = null; U.sfx('drum_rally', 0.5);
    if (q) { const c = await conduct(q, { lead: h('p.body', null, e.body), more: [{ ja: '兵を出さない', en: 'Stay out', v: 'none' }], box: { title: e.title, en: e.en, art, eyebrow } }); if (!c) return; if (c.r) { r = c.r; done = R.settle(S, q, r); A.refresh(); } }
    const v = await ask({ title: e.title, en: e.en, art, eyebrow, body: [done ? h('p' + (done.win ? '.good' : '.warn'), null, `この戦に${done.win ? '勝利した' : '敗れた'}。${done.lines.join('。')}`) : h('p.body', null, e.body), h('h4', null, ...bi('当藩の決断', 'Your decision'))], cls: 'decide', options: e.opts.map((o, i) => { const ok = R.optOk(S, o); return { ja: o.label, en: '', v: i, disabled: !ok, note: ok ? gains(S, o.fx) : `必要：${Object.entries(o.min).map(([k, n]) => `${B.FX_NAME[k]}${n}`).join('・')}` }; }) }); if (g !== A.gen) return;
    const x = R.resolveEvent(S, id, v, r); if (x) U.toast({ text: x.log, fx: x.fx, art, ms: 5200 }); if (id === 'toba' || id === 'edojo') B.audio.bgm('map');
  };
  const defend = async () => {
    const S = A.S, p = S.pending, g = A.gen, sea = R.navalDefend(S); A.view.focus(p.to); U.sfx('horagai', 0.8); await nap(B.REDUCED.matches ? 60 : 700); if (g !== A.gen) return; const lead = h('p.lead', null, `${F[p.f].name}の軍勢 ${num(p.n)}人が${SITE[p.to].name}へ迫っている。城を守る兵は ${num(S.garrison[p.to])}人。`);
    if (sea) { const c = await conduct(sea, { lead: [lead, h('p.hint', null, '敵は海から来る。上陸する前に、沖で迎え撃つこともできる。')], more: [{ ja: '城で待つ', en: 'Wait at the castle', v: 'land' }] }); if (!c) return; if (c.r) { const o = R.settleNaval(S, sea, c.r); report(sea, o, c.auto); A.refresh(); if (!S.pending) return; await nap(600); if (g !== A.gen) return; } }
    const q = R.defendSpec(S), c = await conduct(q, { lead: [h('p.lead', null, `${F[p.f].name}の軍勢 ${num(p.n)}人が${SITE[p.to].name}へ迫っている。`), q.ally && h('p.good', null, `同盟の${F[q.ally.f].name}が援軍 ${num(q.ally.troops)}人を寄こした。`)], more: [{ ja: '城を明け渡す', en: 'Give up the castle', v: 'yield' }] }); if (!c) return;
    const o = c.r ? R.settle(S, q, c.r) : R.yieldSite(S); report(q, o, c.auto || !c.r);
  };
  const offer = async () => {
    const S = A.S, x = R.offer(S), g = A.gen; if (!x) return; const fx = (o) => { const t = R.fxText(S, Object.assign({}, o.fx, o.rel ? { rel: { [x.f.id]: o.rel } } : {})); return t.length ? chips(t) : ''; };
    const v = await ask({ title: x.o.title, en: x.o.en, eyebrow: `${x.f.name}からの申し入れ`, cls: 'small decide', art: ART('moderate'), body: h('div.d-top', null, crest(x.f, 'big'), h('p.body', null, x.text)), options: [{ ja: x.o.yes.label, en: '', v: 1, main: 1, disabled: !x.can, note: x.can ? fx(x.o.yes) : `${x.need}両が必要` }, { ja: x.o.no.label, en: '', v: 0, note: fx(x.o.no) }] }); if (g !== A.gen) return; const r = R.answer(S, !!v); if (r) U.toast({ text: r.log, fx: r.fx });
  };
  const news = async (l) => { for (const n of l) { const p = R.person(n.id), g = A.gen, T = { leave: ['脱藩', 'A retainer leaves', '志を異にして、夜のうちに藩邸を出た。藩論と志が離れた人物は、忠誠が下がっていく。'], hurt: ['京の凶刃', 'Ambush in Kyoto', '夜道で襲われ、深手を負った。四か月のあいだ役目に就けない。'], dead: ['京の凶刃', 'Assassination in Kyoto', '夜道で襲われ、帰らぬ人となった。京都詰めには護衛を付けられる（「家臣団」の窓）。'] }[n.k]; if (!T || !p) continue; await ask({ title: T[0], en: T[1], cls: 'small', body: h('div.p-top', null, D.face(p, '.big'), h('div', null, h('h3', null, p.name), h('small', null, `${p.faction}・${p.role}`), h('p', null, T[2]))), options: [{ ja: '分かった', en: 'Continue', v: 1, main: 1 }] }); if (g !== A.gen) return; } };
  /* いま片づけるべき出来事を、無くなるまで順に出す */
  const flow = A.flow = async (rep) => {
    if (busy || !A.S) return; busy = true; const g = A.gen, S = A.S;
    try {
      if (rep && rep.news && rep.news.length) await news(rep.news); let n = 40;
      while (g === A.gen && !S.over && n-- && (S.queue.length || S.pending)) { keep(); if (S.queue.length) await event(S.queue[0]); else await defend(); if (g !== A.gen) return; hold = null; A.save(); A.refresh(); if (S.queue.length || S.pending) await nap(500); }
      if (g === A.gen && !S.over && S.offer) { await offer(); if (g === A.gen) { S.offer = null; A.save(); A.refresh(); } }
    } finally { if (g === A.gen) { busy = false; hold = null; } }
    if (g === A.gen && S.over) ending();
  };
  const advance = () => {
    if (locked()) return; const S = A.S, e = $('advance-button'); if (S.ap > 0 && !e.classList.contains('sure')) { e.classList.add('sure'); e.textContent = `あと${S.ap}回 動けます`; e.title = 'もう一度押すと進む / Press again to end'; U.sfx('ui_click', 0.5); setTimeout(() => { if (e.classList.contains('sure')) { e.classList.remove('sure'); e.textContent = '月を進める'; e.title = '月を進める / End the month'; } }, 3200); return; }
    U.hush(); U.sfx('drum_rally', 0.6); const rep = R.endMonth(S); A.sheet = ''; A.save(); A.refresh(); const b = rep.budget; if (b) U.toast({ text: `${D.date(S.year, S.month)}になった。収支 ${b.net >= 0 ? '+' : '−'}${num(Math.abs(b.net))}両`, lines: rep.lines.slice(0, 5), ms: rep.lines.length ? 6000 : 2600 }); flow(rep);
  };

  /* ---- 結末 ---- */
  const seenEnds = () => { try { const l = JSON.parse(get(END) || '[]'); return Array.isArray(l) ? l.filter((x) => R.ENDINGS.some((e) => e.id === x)) : []; } catch (e) { return []; } };
  const ending = () => {
    const S = A.S, e = R.ending(S), f = F[S.faction], got = new Set(seenEnds()); got.add(e.id); put(END, JSON.stringify([...got])); U.hush(); B.audio.bgm('theme'); U.sfx(['fall', 'collapse', 'foreign', 'edge'].includes(e.id) ? 'lose' : 'win', 0.9);
    const hist = B.EVENTS.filter((x) => S.seen[x.id] && S.seen[x.id] !== 'past');
    modal({ title: e.title, en: e.en, eyebrow: `${f.name}・${D.date(S.year, S.month)}（${S.year}）`, art: `assets/${e.art}.webp`, lock: 1, cls: 'wide ending', body: [h('p.body', null, e.body), h('dl.nums', null, [['拠点', R.mine(S).length], ['兵', num(R.troopsOf(S, S.faction))], ['勝った合戦', S.won], ['威信', Math.round(S.prestige)], ['近代化', Math.round(S.modern)], ['民心', Math.round(S.people)], ['評点', num(R.score(S))]].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, String(b))))), hist.length && [h('h4', null, 'この藩が歩んだ幕末'), h('ol.log', null, hist.map((x) => h('li', null, h('small', null, `${x.y}年`), h('span', null, h('b', null, x.title), `　${S.seen[x.id] === 'alt' ? 'この歴史では起こらなかった' : S.seen[x.id]}`))))], h('p.hint', null, `これまでに見た結末 ${got.size} / ${R.ENDINGS.length}`)], foot: [btn('題字へ', 'Title', () => { U.close(); title(); }, { main: 1 })] });
  };

  /* ---- 指南 ---- */
  const HELP = [['月ごとに藩を動かす', '左の命令（スマホは「≡ コマンド」）で行動力を使い、内政・軍備・調略・外交を進めます。終わったら「月を進める」。明治二年の夏までが勝負です。'], ['まず役目を決める', '「家臣団」で奉行・大将・京都詰め・密偵を任じます。奉行がいると、毎月の行動力が1つ増えます。'], ['近代化と兵器', '近代化を進めると、火縄銃からミニエー銃、スナイドル銃、アームストロング砲へと替えられます。雨の日に撃てない銃もあります。'], ['藩論と人の心', '藩論は佐幕から倒幕まで動き、近い志の藩とは手を結びやすく、志の離れた家臣は忠誠が下がります。'], ['合戦', '自ら指揮すると六角のマスで戦います。橙の破線（城門・石垣）は壊せば入れます。水色（海・川・水堀）と赤茶（崖・大屋根）には入れません。'], ['歴史の事件', '黒船来航から箱館戦争まで29の事件が、史実の年月に起こります。あなたの決断と戦の結果で、起こらなくなる事件もあります。'], ['気をつけること', '民心が0になると藩が倒れます。外国依存が75を超えると、結末が変わります。城をすべて失えば落城です。']];
  A.help = () => modal({ title: '遊び方', en: 'How to play', body: [h('ol.tips', null, HELP.map(([a, b]) => h('li', null, h('b', null, a), h('span', null, b)))), h('p.hint', null, '地図は指でつまむ・ホイールで拡大できます。矢印キーで隣の拠点、＋と−で拡大・縮小。数値と勝敗はゲームとしての抽象化で、史実の評価ではありません。')], foot: [btn('分かった', 'Got it', () => U.close(), { main: 1 })] });
  A.gallery = () => { const S = A.S; modal({ title: '歴史絵巻', en: 'Movies', cls: 'wide', body: B.movies.gallery(S && S.seen) }); };

  /* ---- 題字と支度 ---- */
  const step = (n) => { start.querySelectorAll('.step').forEach((e) => { e.hidden = e.dataset.step !== n; }); start.dataset.step = n; start.scrollTop = 0; };
  const title = A.title = () => { A.gen++; busy = false; hold = null; U.hush(); if (U.isOpen()) U.close(); A.sheet = ''; step('title'); const any = slots().some((x) => x.got); $('continue-start').disabled = !any; if (!start.open) start.showModal(); start.focus({ preventScroll: true }); B.audio.bgm('theme'); };
  /* 支度は戦国風雲記と同じ順に、一画面ずつ：時代 → その時代の物語 → 手ごわさ → 藩。藩を選ぶと始まる */
  let pick = { scenario: 'blackships', faction: 'satsuma', difficulty: 'normal' };
  const page = (n, cls) => { const el = $('step-setup'); el.className = 'step' + (cls ? ' ' + cls : ''); el.dataset.page = n; return el; };
  const setHead = (ja, en, sub) => h('header.set-h', null, h('h2', null, ja, h('small', { lang: 'en' }, en)), h('p', null, sub));
  const goRow = (...l) => h('footer.set-go', null, l.map(([ja, en, f, next]) => h('button.end-turn', { onclick: () => { U.sfx('ui_click', 0.4); f(); }, data: next ? { next: '1' } : null }, ja, h('small', null, en))));
  const show = (el, ...kids) => { el.replaceChildren(...kids); start.scrollTop = 0; const f = el.querySelector('[data-next]') || el.querySelector('[aria-current=true]') || el.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
  const setup = () => show(page('scenario'), setHead('シナリオを選択', 'Choose a Scenario', '始める年代を選び、次に率いる藩を選んでください'), h('div.sc-grid', null, B.SCENARIOS.map((s) => h('button.sc', { 'aria-current': String(s.id === pick.scenario), data: { scenario: s.id }, onclick: () => { pick.scenario = s.id; U.sfx('ui_ok', 0.5); story(); } }, h('b', null, `${s.year}年　${s.title}`), h('small', { lang: 'en' }, `${s.en} (${s.year})`), h('span', null, s.copy)))), goRow(['← 戻る', 'Back', () => step('title')]));
  const story = () => {
    const s = B.SCENARIOS.find((x) => x.id === pick.scenario), next = B.EVENTS.filter((e) => (e.y - s.year) * 12 + e.m - s.month >= 0).slice(0, 4).map((e) => e.title);
    show(page('story', 'story'), h('div.set-art', { style: `background-image:url("${D.eventArt(B.eventById[s.art])}")` }), h('div.set-story', null, h('p', null, `${s.year}年${s.month}月（${B.ERA[s.year]}年）　/　OPENING STORY`), h('h2', null, s.title), h('small', { lang: 'en' }, s.en), h('p', null, `${s.copy}この先に待つのは、${next.join('・')}。`)), goRow(['← シナリオ選択へ', 'Scenarios', setup], ['この時代で開始 →', 'Continue', hard, 1]));
  };
  const hard = () => { const s = B.SCENARIOS.find((x) => x.id === pick.scenario); show(page('difficulty'), setHead('手ごわさを選択', 'Choose Difficulty', `${s.year}年　${s.title}`), ...B.DIFFICULTIES.map((d) => h('button.di.' + d.id, { 'aria-current': String(d.id === pick.difficulty), data: { difficulty: d.id }, onclick: () => { pick.difficulty = d.id; U.sfx('ui_ok', 0.5); domain(); } }, h('b', null, d.name, h('small', { lang: 'en' }, d.en)), h('em', null, `はじめの国力 ×${d.startMul}　敵の強さ ×${d.foe}　行動 月${d.ap}回`), h('span', null, d.copy))), goRow(['← 物語へ戻る', 'Back', story])); };
  const domain = () => {
    const s = B.SCENARIOS.find((x) => x.id === pick.scenario), d = B.DIFFICULTIES.find((x) => x.id === pick.difficulty), living = (p) => s.year <= (B.DEATH[p.id] || 9999) && s.year >= (B.BIRTH[p.id] || 0), all = Object.values(R.people());
    const lead = (id) => all.filter((p) => B.HOME[p.faction] === id && living(p)).sort((a, b) => B.LORDS.includes(b.id) - B.LORDS.includes(a.id) || !!b.portrait - !!a.portrait || Math.max(...b.stats) - Math.max(...a.stats))[0];
    const card = (id, sm) => { const f = F[id], p = lead(id), q = f.start, big = q.troops >= 9000 ? '大藩' : q.troops >= 4500 ? '中藩' : '小藩'; return h('button.fa' + (sm ? '.sm' : ''), { 'aria-current': String(id === pick.faction), data: { faction: id }, onclick: () => { pick.faction = id; play(R.newGame(Object.assign({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 }, pick)), true); }, style: `--c:${U.lite(f.color)}` }, sm && !(p && p.portrait) ? crest(f) : D.face(p || { faction: f.name, home: id }), h('span', null, h('b', null, f.name), h('u', null, p ? p.name : f.en), h('i', null, f.doctrine), h('em', null, sm ? `${big}　兵 ${num(q.troops)}` : `居城 ${f.capital}　兵 ${num(q.troops)}`), sm ? null : h('i', null, `金 ${num(q.gold)}　近代化 ${q.modern}　民心 ${q.people}`)), sm ? null : crest(f)); };
    /* 主な藩は大きな札、諸藩は地方ごとに小さな札。上の目次から地方へ飛べる */
    const parts = B.REGIONS.map((g) => ({ g, list: g.list.filter((id) => s.players.includes(id)) })).filter((x) => x.list.length), kids = [];
    parts.forEach(({ g, list }) => { const head = h('h3.fa-h', { id: 'fa-' + g.id, tabindex: '-1' }, g.name, h('small', { lang: 'en' }, g.en), h('i', null, `${list.length}`)); kids.push(head, h('div.fa-grid' + (g.id === 'main' ? '' : '.sm'), null, list.map((id) => card(id, g.id !== 'main')))); });
    show(page('faction', 'wide'), setHead('率いる藩を選択', 'Choose Your Domain', `${s.year}年　${s.title}　・　${d.name}　— 藩を押すと、すぐに始まります（小藩ほど手ごわい）`), h('nav.fa-nav', { 'aria-label': '地方で探す / Regions' }, parts.map(({ g, list }) => h('button', { type: 'button', data: { region: g.id }, onclick: () => { const e = $('fa-' + g.id); U.sfx('ui_click', 0.4); start.scrollTop += e.getBoundingClientRect().top - start.getBoundingClientRect().top - (D.narrow() ? 62 : 14); e.focus({ preventScroll: true }); } }, `${g.name} ${list.length}`))), ...kids, goRow(['← 手ごわさ選択', 'Back', hard]));
  };
  const play = async (S, fresh) => {
    A.gen++; const g = A.gen; busy = false; hold = null; A.S = S; A.sel = S.selected; A.card = true; A.sheet = ''; if (start.open) start.close(); if (U.isOpen()) U.close(); B.audio.bgm('map'); A.view.resize(); A.refresh(); A.view.showAll(true); A.save();
    await nap(60); if (g !== A.gen) return; A.view.resize(); layout(); A.view.focus(SITE[A.sel].id, D.narrow() ? 0.5 : 0.8);
    if (S.over) return ending(); if (fresh && !U.prefs.tip) { U.pref('tip', true); await new Promise((ok) => { modal({ title: `${F[S.faction].name}を託す`, en: 'Before you begin', body: [h('ol.tips', null, HELP.slice(0, 3).map(([a, b]) => h('li', null, h('b', null, a), h('span', null, b)))), h('p.hint', null, 'くわしい遊び方は、右上の「？」でいつでも読めます。')], foot: [btn('はじめる', 'Begin', () => U.close(), { main: 1 })], close: ok }); }); if (g !== A.gen) return; } flow();
  };
  A.play = play;

  /* ---- 組み立て ---- */
  A.view = new B.MapView($('map'), { pick: (id) => A.pick(id), zoom: (n) => { $('zoom-pct').textContent = `${n}%`; } }); A.view.terrOn = U.prefs.terr; A.view.resize(); A.view.showAll(true);
  $('advance-button').onclick = advance; $('reset-button').onclick = () => { if (A.S) A.save(); title(); };
  $('hud-clan').onclick = () => { if (A.S) D.clan(); }; $('tool-help').onclick = $('title-help').onclick = A.help; $('tool-sound').onclick = $('title-sound').onclick = U.sound; $('tool-menu').onclick = A.menu; $('tool-counsel').onclick = () => A.open('counsel'); $('tool-terr').onclick = A.terr;
  ['tool-full', 'title-full'].forEach((id) => { $(id).onclick = U.full; $(id).disabled = !U.canFull; }); $('menu-toggle').onclick = () => A.open(A.sheet === 'orders' ? '' : 'orders');
  $('zoom-in').onclick = () => A.view.zoomStep(1.5); $('zoom-out').onclick = () => A.view.zoomStep(1 / 1.5);
  $('title-start').onclick = () => { step('setup'); setup(); U.sfx('ui_open', 0.5); }; $('continue-start').onclick = A.loadBox; $('title-movies').onclick = A.gallery;
  start.addEventListener('cancel', (e) => { e.preventDefault(); if (start.dataset.step === 'setup') { const n = $('step-setup').dataset.page; if (n === 'faction') hard(); else if (n === 'difficulty') story(); else if (n === 'story') setup(); else step('title'); } });
  start.addEventListener('close', () => { if (!A.S && !root.bakumatsuCharacterActive) start.showModal(); });
  root.addEventListener('resize', layout); if (root.ResizeObserver) new ResizeObserver(layout).observe($('hud'));
  title();
})(window);
