/*
 * AI麻雀 進行と画面（部品の組み立ては textContent と createElement だけ。innerHTML は使わない）
 */
(function () {
  'use strict';
  const GUIDE = window.GUIDE;
  const MJ = window.MJ, AI = window.MJAI, { ty } = MJ, $ = id => document.getElementById(id);
  const KEY = { opt: 'mahjong_opts_v2', stat: 'mahjong_stats_v1', save: 'mahjong_save_v2' };
  const CAST = {
    speed: { name: '颯', en: 'Hayate', img: 'hayate', cv: '九州そら', type: '速攻型', d: '鳴いて早くあがる' }, guard: { name: '玄斎', en: 'Gensai', img: 'gensai', cv: '麒ヶ島宗麟', type: '守備型', d: '危ない牌は切らない' },
    value: { name: '豪', en: 'Go', img: 'go', cv: '青山龍星', type: '打点型', d: 'ドラと染め手で大きく狙う' },
  };
  const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e; };
  const put = (e, ...k) => e.replaceChildren(...k.flat().filter(x => x != null && x !== false)); // null をそのまま渡すと「null」と表示される
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 保存できない端末でも遊べる */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* 同上 */ } } };
  const DEF = { mode: '4', length: 'half', level: 'normal', speed: 'normal', felt: 'green', back: 'gold', hint: true, sound: true, voice: true, bgm: false, noCall: false, autoWin: false, reveal: false };
  const PICK = { mode: ['4', '2'], length: ['half', 'east'], level: ['easy', 'normal', 'hard'], speed: ['slow', 'normal', 'fast'], felt: ['green', 'navy', 'plum'], back: ['gold', 'green', 'blue'] };
  const opt = { ...DEF }; { const o = store.get(KEY.opt) || {}; for (const k in DEF) if (PICK[k] ? PICK[k].includes(o[k]) : typeof o[k] === 'boolean') opt[k] = o[k]; }
  const stat = (() => { const s = store.get(KEY.stat) || {}, n = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0, r = { games: n(s.games), rank: [0, 1, 2, 3].map(i => n(s.rank?.[i])), hands: n(s.hands), win: n(s.win), deal: n(s.deal), riichi: n(s.riichi), best: n(s.best), match: n(s.match), moves: n(s.moves), yaku: {} }; if (s.yaku && typeof s.yaku === 'object') for (const y of YAKU_NAMES()) if (n(s.yaku[y])) r.yaku[y] = n(s.yaku[y]); return r; })();
  function YAKU_NAMES() { return GUIDE.map(g => g[0]); }

  const view = new window.MJView($('board')); let S = null, meta = null, run = 0, pending = null, history = [], log = [], riichiMode = false, auto = false, review = [], hintList = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'); view.calm = reduce.matches; reduce.addEventListener?.('change', e => { view.calm = e.matches; });
  const wait = ms => new Promise(r => setTimeout(r, window.__MJ_FAST ? 0 : ms)), pace = () => ({ slow: 720, normal: 380, fast: 90 })[opt.speed], fly = () => window.__MJ_FAST ? 1 : ({ slow: 330, normal: 230, fast: 110 })[opt.speed];
  const cast = s => s === 0 ? { name: 'あなた', en: 'You', img: 'you', cv: '玄野武宏' } : CAST[meta.cast[s]], mpsz = t => MJ.NAMES[t], say = t => { $('live').textContent = t; };

  /* ── 音。効果音と曲はその場で合成、掛け声は voice/<人>.wav（6つの声を同じ長さの枠に詰めた1本。scripts/mahjong-voice/say.py） ── */
  const VOICE = { slot: .7, words: ['リーチ', 'ロン', 'ツモ', 'ポン', 'チー', 'カン'], v: '20261228' };
  const audio = (() => {
    let ac = null, out = null, noise = null, timer = 0; const on = () => opt.sound || opt.bgm || opt.voice, clips = {}, said = [];
    const boot = () => { if (!on()) return null; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); const v = ac.createGain(); v.gain.value = .55; out.connect(v).connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; } catch { return null; } };
    const click = (at, f, v, len = .05) => { const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 3.2; const g = ac.createGain(); g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0008, at + len); s.connect(b).connect(g).connect(out); s.start(at); s.stop(at + len + .02); };
    const tone = (at, f, v, len, type = 'sine') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(v, at + .006); g.gain.exponentialRampToValueAtTime(.0004, at + len); o.connect(g).connect(out); o.start(at); o.stop(at + len + .05); };
    const pluck = (at, f, v = .12, len = 1.5) => { tone(at, f, v, len, 'triangle'); tone(at, f * 2.003, v * .4, len * .6); tone(at, f * 3.01, v * .16, len * .3); click(at, 2600, v * .5, .02); };
    const SC = [146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392, 440, 466.2];
    const bgm = () => { clearTimeout(timer); if (!opt.bgm || document.hidden) return; if (boot() && ac.state === 'running') { const t = ac.currentTime + .05; let i = Math.floor(Math.random() * 7); for (let k = 0; k < 3 + Math.random() * 3; k++) { pluck(t + k * (.42 + Math.random() * .3), SC[Math.max(0, Math.min(9, i))], .045, 2.4); i += Math.floor(Math.random() * 5) - 2; } tone(t, SC[0] / 2, .03, 4.5); } timer = setTimeout(bgm, 3600 + Math.random() * 2400); };
    const play = n => { if (!opt.sound || !boot()) return; const t = ac.currentTime + (opt.voice && /^(riichi|win|lose)$/.test(n) ? .4 : .005); ({ tile() { click(t, 1900 + Math.random() * 500, .85, .045); click(t + .004, 720, .5, .07); tone(t, 1240, .05, .06); }, draw() { click(t, 2600, .2, .03); }, call() { click(t, 1700, .9, .05); click(t + .07, 1500, .7, .05); pluck(t, 293.7, .16, .7); }, riichi() { [293.7, 392, 440, 587.3].forEach((f, i) => pluck(t + i * .085, f, .17, 1.3)); }, win() { [293.7, 392, 440, 587.3, 659.3, 880].forEach((f, i) => pluck(t + i * .1, f, .19, 2)); click(t, 900, 1, .16); }, lose() { [293.7, 233.1, 196, 146.8].forEach((f, i) => pluck(t + i * .17, f, .14, 1.6)); }, yaku() { pluck(t, 587.3, .09, .6); click(t, 1500, .3, .04); }, sel() { click(t, 3200, .08, .02); } })[n]?.(); };
    // 対局に出る人の声だけを取りに行く。取れなくても対局は止めない（文字と効果音は出る）
    const load = names => { if (!opt.voice || !boot()) return Promise.resolve(); return Promise.all(names.map(n => clips[n] ||= fetch(`assets/mahjong-table/voice/${n}.wav?v=${VOICE.v}`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).then(b => { clips[n].buf = b; }).catch(() => { delete clips[n]; }))); };
    const call = (p, word, late = 0) => { const i = VOICE.words.indexOf(word), n = cast(p).img, b = clips[n]?.buf; if (!opt.voice || i < 0 || !b || !boot()) return; const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createStereoPanner?.(); s.buffer = b; g.gain.value = 2.2; if (q) { q.pan.value = S.n === 2 ? 0 : [0, .5, 0, -.5][p]; s.connect(g).connect(q).connect(out); } else s.connect(g).connect(out); s.start(ac.currentTime + .01 + late, i * VOICE.slot, VOICE.slot); said.push([n, word]); if (said.length > 40) said.shift(); };
    return { boot, play, load, call, said, bgm, stop: () => clearTimeout(timer) };
  })();
  addEventListener('pointerdown', () => audio.boot(), { passive: true }); document.addEventListener('visibilitychange', () => audio.bgm());

  /* ── 席札・表示 ── */
  function seatCards() {
    for (let i = 0; i < 4; i++) { const box = $('seat' + i), s = !S ? -1 : S.n === 2 ? (i === 0 ? 0 : i === 2 ? 1 : -1) : i; box.hidden = s < 0; if (s < 0) continue; const c = cast(s), im = box.querySelector('img'); if (im && s) { const u = `assets/mahjong-table/${c.img}.webp`; if (im.getAttribute('src') !== u) im.src = u; im.alt = ''; }
      box.querySelector('.nm').textContent = c.name; box.querySelector('.tp').textContent = s ? c.type : opt.hint ? '助言あり' : ''; box.querySelector('.wd').textContent = MJ.WINDS[MJ.seatWind(S, s) - 27]; box.querySelector('.pt').textContent = S.scores[s].toLocaleString(); box.classList.toggle('on', S.turn === s && S.phase !== 'end'); box.classList.toggle('dealer', S.dealer === s); box.classList.toggle('ri', !!S.riichi[s]); }
  }
  function dora() { const box = $('dora'); box.hidden = false; put(box, h('span', {}, 'ドラ', h('small', {}, 'DORA')), ...MJ.doraTiles(S).map(d => view.chip(MJ.doraOf(ty(d)) * 4 + 1, 26, { plain: true }))); $('round').textContent = `${MJ.roundName(S)} ${S.honba}本場`; $('left').textContent = `残り${MJ.left(S)}枚`; }
  function note(t) { log.push(t); if (log.length > 60) log.shift(); const b = $('log'); b.append(h('div', {}, t)); while (b.childElementCount > 60) b.firstChild.remove(); b.scrollTop = b.scrollHeight; }
  function sync() { view.S = S; view.ui.show = opt.reveal ? [1, 2, 3] : S.phase === 'end' ? showdown() : []; seatCards(); dora(); view.touch(); }
  const showdown = () => { const r = S.result; if (!r) return []; return r.type === 'win' ? r.wins.map(w => w.p) : r.ten.map((x, i) => x ? i : 0); };

  /* ── 助言 ── */
  const riskWord = r => r <= .1 ? '安全' : r < 3 ? 'ほぼ安全' : r < 6 ? 'やや危険' : r < 10 ? '危険' : 'とても危険';
  const shWord = s => s < 0 ? 'あがり' : s === 0 ? '聴牌' : s + '向聴';
  function hint(id) {
    const box = $('hint'); if (!S || S.phase === 'end') { box.hidden = true; return; }
    if (S.riichi[0] || !hintList) { const w = MJ.waitsOf(S, 0); box.hidden = !w.length; if (w.length) put(box, h('b', {}, '待ち ', h('small', {}, 'WAITS')), waitsRow(w), MJ.furiten(S, 0, w) ? h('em', {}, 'フリテン（ロン不可）') : null); return; }
    const x = hintList.find(v => v.t === (id == null ? hintList[0].t : ty(id))); if (!x || !opt.hint) { const s = Math.min(...hintList.map(v => v.s)); box.hidden = false; put(box, h('b', {}, shWord(s))); return; }
    box.hidden = false; const th = AI.threats(S, 0).length, best = x === hintList[0];
    put(box, h('div', { class: 'ht' }, view.chip(x.id, 24), h('span', {}, 'を切ると ', h('b', {}, shWord(x.s))), best ? h('i', {}, 'おすすめ') : null), x.s === 0 ? h('div', {}, '待ち ', waitsRow(x.waits.map(w => w.t))) : h('div', { class: 'acc' }, `受け入れ ${x.list.length}種${x.n}枚 `, x.list.slice(0, 9).map(a => view.chip(a.t * 4 + 1, 17, { plain: true })), x.list.length > 9 ? '…' : null), th ? h('div', { class: 'rk' + (x.risk >= 6 ? ' bad' : x.risk < 3 ? ' good' : '') }, `放銃の危険: ${riskWord(x.risk)}`) : null);
  }
  function waitsRow(w) { const seen = AI.visible(S, 0); return h('span', { class: 'wr' }, w.length ? w.map(t => h('span', {}, view.chip(t * 4 + 1, 22, { plain: true }), `${Math.max(0, 4 - seen[t])}枚`)) : 'なし'); }
  function marks() { view.ui.marks = {}; if (!opt.hint || !hintList || S.riichi[0]) return; const th = AI.threats(S, 0).length; for (const x of hintList) view.ui.marks[x.t] = { best: x === hintList[0], risk: th ? x.risk : 0 }; }
  function select(i, quiet) { const n = view.handBox.length; view.ui.sel = i < 0 ? -1 : (i + n) % n; const b = view.handBox[view.ui.sel]; if (b && !quiet) { audio.play('sel'); hint(b.id); say(MJ.NAMES[ty(b.id)] + (MJ.RED.includes(b.id) ? '（赤）' : '')); } else hint(); view.touch(); }

  /* ── ボタン ── */
  function buttons(list) { const box = $('acts'); put(box, ...list.map(([t, en, cls, f, tiles, key]) => h('button', { type: 'button', class: 'act ' + cls, 'data-k': key, on: { click: f } }, tiles ? h('span', { class: 'tl' }, tiles.map(i => view.chip(i, 20))) : null, h('b', {}, t), h('small', {}, en)))); box.hidden = !list.length; }
  function answer(v) { const p = pending; if (!p) return; pending = null; riichiMode = false; view.ui.dim = null; view.ui.marks = {}; view.ui.sel = -1; buttons([]); $('ask').textContent = ''; p.done(v); }
  function ask(kind, data, my) { return new Promise(done => { pending = { kind, ...data, done: v => my === run && done(v) }; }); }
  function actButtons() {
    const { L } = pending, b = []; if (riichiMode) { buttons([['やめる', 'Cancel', 'pass', () => { riichiMode = false; view.ui.dim = dimOf(L); actButtons(); view.touch(); }, null, 'x']]); $('ask').textContent = 'リーチ: 捨てる牌を選んでください'; return; }
    if (L.tsumo) b.push(['ツモ', 'Tsumo', 'win', () => answer({ type: 'tsumo' }), null, 't']); if (L.riichi.length) b.push(['リーチ', 'Riichi', 'riichi', () => { riichiMode = true; view.ui.dim = new Set(S.hands[0].filter(i => !L.riichi.includes(i))); actButtons(); view.touch(); }, null, 'r']);
    for (const t of L.ankan) b.push(['暗槓', 'Kan', 'kan', () => answer({ type: 'ankan', t }), [t * 4 + 1], 'k']); for (const t of L.kakan) b.push(['加槓', 'Kan', 'kan', () => answer({ type: 'kakan', t }), [t * 4 + 1], 'k']);
    if (L.kyushu) b.push(['九種九牌', 'Abort', 'pass', () => answer({ type: 'kyushu' }), null, 'n']); buttons(b); $('ask').textContent = S.riichi[0] ? (b.length ? '見送るなら引いた牌を捨てます' : '') : window.matchMedia('(pointer:coarse)').matches ? '牌を選び、もう一度タップで捨てる' : '捨てる牌をクリック';
  }
  const dimOf = L => { const d = new Set(S.hands[0].filter(i => !L.discards.includes(i))); return d.size ? d : null; };
  function choose(i) { const b = view.handBox[i], p = pending; if (!b || !p || p.kind !== 'act') return; if (riichiMode ? !p.L.riichi.includes(b.id) : !p.L.discards.includes(b.id)) { say('その牌は捨てられません'); return; } answer({ type: 'discard', id: b.id, riichi: riichiMode }); }

  /* ── 進行 ── */
  const voices = () => S ? audio.load(S.hands.map((_, i) => cast(i).img)) : Promise.resolve();
  function begin(state, m) { S = state; meta = m; history = []; log = []; review = []; put($('log'), ); $('title').close?.(); document.body.classList.add('playing'); note(`${MJ.roundName(S)} 開始`); sync(); view.resize(); voices(); loop(); }
  function start() { const n = +opt.mode, ks = Object.keys(CAST).sort(() => Math.random() - .5); begin(MJ.newMatch({ n, length: opt.length }), { level: opt.level, cast: [null, ...ks.slice(0, n - 1)], undo: 0, auto: false }); }
  const save = () => store.set(KEY.save, { S, meta });
  function loadSave() { const o = store.get(KEY.save); if (!o) return null; const s = MJ.revive(o.S), m = o.meta; if (!s || s.over || !m || !AI.LEVEL[m.level] || !Array.isArray(m.cast) || m.cast.length !== s.n || !m.cast.slice(1).every(k => Object.hasOwn(CAST, k))) { store.del(KEY.save); return null; } return { S: s, meta: { level: m.level, cast: m.cast, undo: m.undo ? 1 : 0, auto: !!m.auto } }; }
  async function loop() { const my = ++run; pending = null; riichiMode = false; view.ui.dim = null; view.ui.marks = {}; view.ui.sel = -1; hintList = null; view.finish(); buttons([]); try { while (my === run) { if (S.phase === 'act') await turn(my); else if (S.phase === 'react') await react(my); else { await ending(my); return; } } } catch (e) { console.error(e); $('ask').textContent = '進行でエラーが起きました。「新しい対局」から始め直せます。'; throw e; } }
  async function turn(my) {
    const p = S.turn, L = MJ.legal(S); sync(); let a;
    if (p === 0 && !auto) {
      if (S.drawn !== null) { audio.play('draw'); view.drawn(S.drawn, fly() * .8); }
      if (S.riichi[0] && !L.tsumo && !L.ankan.length) { hintList = null; hint(); await wait(pace() * 1.1); a = { type: 'discard', id: S.drawn }; }
      else if (L.tsumo && opt.autoWin) { await wait(pace()); a = { type: 'tsumo' }; }
      else {
        history.push(JSON.stringify(S)); if (history.length > 40) history.shift(); save(); hintList = S.riichi[0] ? null : AI.rate(S, 0); marks(); view.ui.dim = dimOf(L); const q = ask('act', { L }, my); view.layoutHand(); actButtons(); hint(); say(`あなたの番です。${S.drawn !== null ? '引いた牌は' + MJ.NAMES[ty(S.drawn)] : ''}`); a = await q;
        if (a.type === 'discard' && hintList && hintList.length > 1) { const x = hintList.find(v => v.t === ty(a.id)), b = hintList[0]; if (x) review.push({ turn: S.rivers[0].length + 1, x: { id: x.id, s: x.s, n: x.n, risk: x.risk }, b: { id: b.id, s: b.s, n: b.n, risk: b.risk }, loss: b.v - x.v }); }
      } hintList = null;
    } else { if (p === 0) meta.auto = true; await wait(pace() * (.75 + Math.random() * .5)); if (my !== run) return; a = AI.decide(S, p, p ? meta.cast[p] : 'even', p ? meta.level : 'hard'); }
    if (my !== run) return; const who = cast(p).name, before = S.hands[p], at = a.type === 'discard' ? (a.id === S.drawn ? 6.5 : before.indexOf(a.id) - before.length / 2) : 0;
    const pre = view.handBox.find(b => b.id === a.id); MJ.act(S, a);
    if (a.type === 'discard') { note(`${who} 打 ${mpsz(ty(a.id))}${a.riichi ? ' リーチ' : ''}`); if (a.riichi) { view.burst(p, 'リーチ', 'riichi'); audio.call(p, 'リーチ'); audio.play('riichi'); if (p) $('live').textContent = who + ' リーチ'; } sync(); const u = p ? at : pre ? (pre.x + pre.w / 2 - view.W / 2) / view.tw * 1.4 : 0; await view.discard(p, a.id, fly(), u); audio.play('tile'); if (a.riichi) await wait(pace() * .8); }
    else if (a.type !== 'tsumo' && a.type !== 'kyushu') { note(`${who} カン ${mpsz(a.t)}`); view.burst(p, 'カン'); audio.call(p, 'カン'); audio.play('call'); sync(); await wait(pace() * 1.4); }
  }
  async function react(my) {
    const R = MJ.reactions(S), ch = {}; let ron = false; for (const q of Object.keys(R)) if (q !== '0' || auto) { const a = AI.answer(S, +q, R[q], +q ? meta.cast[q] : 'even', +q ? meta.level : 'hard'); if (a) { ch[q] = a; if (a.type === 'ron') ron = true; } }
    const me = R[0]; if (me && !auto && (me.ron || (!opt.noCall && !ron))) {
      if (me.ron && opt.autoWin) ch[0] = { type: 'ron' }; else {
        const q = ask('react', {}, my), t = S.last.id, b = []; if (me.ron) b.push(['ロン', 'Ron', 'win', () => answer({ type: 'ron' }), null, 't']);
        if (!opt.noCall && !ron) { for (const ids of me.pon) b.push(['ポン', 'Pon', 'pon', () => answer({ type: 'pon', ids }), [...ids, t], 'p']); if (me.kan) b.push(['カン', 'Kan', 'kan', () => answer({ type: 'kan' }), [t], 'k']); for (const ids of me.chi) b.push(['チー', 'Chi', 'chi', () => answer({ type: 'chi', ids }), [...ids, t].sort((x, y) => x - y), 'c']); }
        b.push(['見送る', 'Pass', 'pass', () => answer(null), null, 'x']); buttons(b); hintList = null; hint(); $('ask').textContent = `${cast(S.last.p).name}の ${mpsz(ty(t))}`; say(`${cast(S.last.p).name}が${mpsz(ty(t))}を捨てました。${b.map(x => x[0]).join('、')}`); sync(); const a = await q; if (a) ch[0] = a;
      }
    }
    if (my !== run) return; const calls = Object.entries(ch), had = S.sticks; MJ.resolve(S, ch); if (S.sticks > had) note('リーチ成立（供託1000点）');
    if (S.phase === 'end') return; const c = calls.find(([q]) => +q === S.turn && S.drawn === null || (ch[q].type === 'kan' && +q === S.turn && S.rinshan)); if (c && ch[c[0]].type !== 'ron') { const q = +c[0], w = { pon: 'ポン', chi: 'チー', kan: 'カン' }[ch[q].type]; note(`${cast(q).name} ${w}`); view.burst(q, w); audio.call(q, w); audio.play('call'); sync(); await wait(pace() * 1.3); }
  }

  /* ── 局の結果 ── */
  function dialog(id, ...kids) { const d = $(id); put(d, ...kids.flat().filter(Boolean)); if (!d.open) d.showModal(); return d; }
  const signed = v => (v > 0 ? '+' : '') + v.toLocaleString();
  function scoreTable(before) { return h('div', { class: 'scores' }, S.scores.map((v, s) => { const d = v - before[s]; return h('div', { class: d > 0 ? 'up' : d < 0 ? 'dn' : '' }, h('span', {}, `${MJ.WINDS[MJ.seatWind(S, s) - 27]} ${cast(s).name}`), h('b', {}, v.toLocaleString()), h('i', {}, d ? signed(d) : '±0')); })); }
  function handRow(p, ids, win) { const own = ids.slice(); let w = null; if (win !== undefined) { own.splice(own.indexOf(win), 1); w = win; } own.sort((a, b) => a - b); return h('div', { class: 'hand' }, own.map(i => view.chip(i, 32)), w !== null ? h('span', { class: 'wt' }, view.chip(w, 32)) : null, S.melds[p].map(m => h('span', { class: 'mg' }, m.ids.map((i, k) => view.chip(i, 27, { back: m.type === 'ankan' && (k === 0 || k === 3) }))))); }
  function reviewBox() {
    if (!review.length) return null; const hit = review.filter(r => r.loss < 6).length, rate = Math.round(hit / review.length * 100), bad = review.filter(r => r.loss >= 12).sort((a, b) => b.loss - a.loss).slice(0, 2), why = r => r.x.s > r.b.s ? `手が${shWord(r.x.s)}に戻る（推奨は${shWord(r.b.s)}）` : r.x.risk - r.b.risk > 3 ? `放銃の危険が高い（${riskWord(r.x.risk)}）` : r.b.n > r.x.n ? `受け入れ ${r.x.n}枚 → 推奨なら${r.b.n}枚` : 'ドラや形の価値が残る';
    return h('details', { class: 'review', open: bad.length > 0 }, h('summary', {}, `打牌の振り返り　一致率 ${rate}%（${hit}/${review.length}）`, h('small', {}, ' Review')), bad.length ? bad.map(r => h('p', {}, `${r.turn}巡目 `, view.chip(r.x.id, 22), ' → 推奨 ', view.chip(r.b.id, 22), ` ${why(r)}`)) : h('p', {}, '大きく損をした打牌はありませんでした。'));
  }
  async function ending(my) {
    const r = S.result, me = r.type === 'win' ? r.wins.find(w => w.p === 0) : null; sync(); hint(); buttons([]); $('ask').textContent = '';
    if (r.type === 'win') { for (const [i, w] of r.wins.entries()) { const word = w.from === null ? 'ツモ' : 'ロン'; view.burst(w.p, word, 'win'); audio.call(w.p, word, i * .45); note(`${cast(w.p).name} ${w.from === null ? 'ツモ' : 'ロン'} ${w.points}点`); } audio.play(me ? 'win' : r.wins.some(w => w.from === 0) ? 'lose' : 'call'); if (me && me.info.base >= 2000) view.petals(); } else { note(r.name); audio.play('call'); }
    const fair = !meta.undo && !meta.auto; if (fair && S.counted !== S.hand) { S.counted = S.hand; stat.hands++; if (S.riichi[0]) stat.riichi++; if (r.type === 'win') { if (r.wins.some(w => w.from === 0)) stat.deal++; if (me) { stat.win++; stat.best = Math.max(stat.best, me.points); for (const y of me.info.yaku) { const k = GUIDE.find(g => g[0] === y.name || (g[3] || []).includes(y.name)); if (k) stat.yaku[k[0]] = (stat.yaku[k[0]] || 0) + 1; } } } stat.moves += review.length; stat.match += review.filter(v => v.loss < 6).length; store.set(KEY.stat, stat); }
    save(); await wait(view.calm ? 500 : 1150); if (my !== run) return; const rv = reviewBox(), go = h('button', { type: 'button', class: 'go', autofocus: true, on: { click: () => next(my) } }, '次へ ', h('small', {}, 'Next'));
    if (r.type === 'win') {
      const w = r.wins.map(w => { const i = w.info, dealer = w.p === r.dealer; return h('section', { class: 'winner' }, h('div', { class: 'who' }, w.p ? h('img', { src: `assets/mahjong-table/${cast(w.p).img}.webp`, alt: '' }) : null, h('h2', {}, `${cast(w.p).name}の${w.from === null ? 'ツモ' : 'ロン'}`, h('small', {}, w.from === null ? ' Tsumo' : ` Ron ← ${cast(w.from).name}`)), h('span', { class: 'dr' }, 'ドラ表示', r.dora.map(d => view.chip(d, 20)), S.riichi[w.p] ? ['裏', r.ura.map(d => view.chip(d, 20))] : null)), handRow(w.p, w.hand, w.id), h('ol', { class: 'yaku' }, i.yaku.map((y, k) => h('li', { style: `--i:${k}` }, h('span', {}, y.name, h('small', {}, ' ' + y.en)), h('b', {}, i.yakuman ? '役満' : y.han + '翻')))), h('p', { class: 'pts' }, i.yakuman ? '' : `${i.fu}符${i.han}翻 `, i.limit ? h('strong', {}, i.limit) : null, ' ', h('em', {}, w.points.toLocaleString() + '点'), w.parts && S.n > 2 ? h('small', {}, dealer ? ` ${w.parts[0]}点オール` : ` ${Math.min(...w.parts)}・${Math.max(...w.parts)}点`) : null)); });
      dialog('result', w, scoreTable(r.before), rv, go); if (!view.calm) r.wins[0].info.yaku.slice(0, 8).forEach((_, k) => setTimeout(() => my === run && audio.play('yaku'), 120 + k * 130));
    } else dialog('result', h('h2', {}, r.name, h('small', {}, ' Draw')), r.nag.length ? h('p', {}, r.nag.map(p => cast(p).name).join('・') + 'の流し満貫（満貫ツモと同じ点）') : null, r.type === 'draw' ? S.hands.map((ids, p) => h('div', { class: 'ten' }, h('b', {}, `${cast(p).name} ${r.ten[p] ? '聴牌' : 'ノーテン'}`), r.ten[p] ? handRow(p, ids) : null)) : null, scoreTable(r.before), rv, go);
    go.focus();
  }
  function next(my) { if (my !== run) return; $('result').close(); review = []; history = []; MJ.next(S); if (S.over) { final(); return; } note(`${MJ.roundName(S)} ${S.honba}本場`); save(); loop(); }
  function final() {
    const rk = S.over.rank, mine = rk.indexOf(0); if (!meta.undo && !meta.auto && !S.counted2) { S.counted2 = true; stat.games++; if (S.n === 4) stat.rank[mine]++; store.set(KEY.stat, stat); } store.del(KEY.save); run++; sync(); audio.play(mine === 0 ? 'win' : 'lose'); if (mine === 0) view.petals(140); const uma = [15, 5, -5, -15];
    dialog('result', h('h2', {}, mine === 0 ? '一位でした！' : `${mine + 1}位でした`, h('small', {}, ` ${S.over.why}`)), h('ol', { class: 'final' }, rk.map((p, i) => h('li', { class: p === 0 ? 'me' : '' }, h('b', {}, `${i + 1}位`), p ? h('img', { src: `assets/mahjong-table/${cast(p).img}.webp`, alt: '' }) : h('span', { class: 'you' }, '私'), h('span', {}, cast(p).name), h('strong', {}, S.scores[p].toLocaleString()), S.n === 4 ? h('i', {}, ((S.scores[p] - 30000) / 1000 + uma[i] + (i ? 0 : 20)).toFixed(1)) : null))), meta.undo || meta.auto ? h('p', { class: 'mut' }, '「待った」か「おまかせ」を使ったので、戦績には入れていません。') : null, h('div', { class: 'row' }, h('button', { type: 'button', class: 'go', on: { click: () => { $('result').close(); start(); } } }, 'もう一度 ', h('small', {}, 'Again')), h('button', { type: 'button', class: 'sub', on: { click: () => { $('result').close(); title(); } } }, 'タイトルへ')));
  }
  function undo() { if (!S || S.phase === 'end' || auto) return; if (pending?.kind === 'act') history.pop(); const s = history.pop(); if (!s) { say('これ以上は戻せません'); $('ask').textContent = 'これ以上は戻せません'; if (pending?.kind === 'act') history.push(JSON.stringify(S)); return; } S = JSON.parse(s); meta.undo = 1; review.pop(); note('待った'); loop(); }

  /* ── 設定・戦績・ルール ── */
  function applyOpt(k) { store.set(KEY.opt, opt); if (k === 'felt' || k === 'back') view.theme(opt.felt, opt.back); if (k === 'bgm') audio.bgm(); if (k === 'voice') voices(); if (S) { marks(); hint(); sync(); } }
  function seg(k, items) { const box = h('div', { class: 'seg', role: 'group' }); for (const [v, t, en] of items) box.append(h('button', { type: 'button', 'aria-pressed': String(opt[k] === v), on: { click: e => { opt[k] = v; for (const b of box.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); applyOpt(k); } } }, t, en ? h('small', {}, en) : null)); return box; }
  const chk = (k, t, en) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: opt[k], on: { change: e => { opt[k] = e.target.checked; applyOpt(k); } } }), h('span', {}, t, h('small', {}, ' ' + en))), row = (t, c) => h('div', { class: 'opt' }, h('span', {}, t), c), closeBtn = id => h('button', { type: 'button', class: 'go', on: { click: () => $(id).close() } }, '閉じる ', h('small', {}, 'Close'));
  const looks = () => [row('進む速さ Speed', seg('speed', [['slow', 'ゆっくり'], ['normal', 'ふつう'], ['fast', '速い']])), row('羅紗 Felt', seg('felt', [['green', '翠'], ['navy', '藍'], ['plum', '葡萄']])), row('牌の背 Back', seg('back', [['gold', '琥珀'], ['green', '若竹'], ['blue', '瑠璃']]))];
  function settings() { dialog('panel', h('h2', {}, '設定', h('small', {}, ' Settings')), looks(), chk('hint', '打牌の助言と危険度を出す', 'Advice'), chk('noCall', '鳴きの確認を出さない（ロンは出る）', 'No calls'), chk('autoWin', 'あがれるとき自動であがる', 'Auto win'), chk('voice', '掛け声（リーチ・ロンなど）', 'Voice'), chk('sound', '効果音', 'Sound'), chk('bgm', '琴の音楽', 'Music'), chk('reveal', '相手の手牌を見る（練習用）', 'Reveal hands'), h('p', { class: 'mut' }, 'キー: ←→ 選ぶ / Enter 捨てる / R リーチ / T ツモ・ロン / P ポン / C チー / K カン / X 見送り / Z 待った'), h('p', { class: 'mut' }, `掛け声 VOICEVOX:${CAST.speed.cv} / VOICEVOX:${CAST.guard.cv} / VOICEVOX:${CAST.value.cv} / VOICEVOX:玄野武宏`), h('div', { class: 'row' }, h('button', { type: 'button', class: 'sub', on: { click: () => { $('panel').close(); title(); } } }, '新しい対局 New game'), closeBtn('panel'))); }
  function record() { const pc = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '—', g4 = stat.rank.reduce((a, b) => a + b, 0), box = (t, v) => h('div', {}, h('span', {}, t), h('b', {}, v)); dialog('panel', h('h2', {}, '戦績', h('small', {}, ' Record')), h('div', { class: 'stats' }, box('対局数', stat.games), box('平均順位（4人）', g4 ? (stat.rank.reduce((a, b, i) => a + b * (i + 1), 0) / g4).toFixed(2) : '—'), box('トップ率', pc(stat.rank[0], g4)), box('和了率', pc(stat.win, stat.hands)), box('放銃率', pc(stat.deal, stat.hands)), box('リーチ率', pc(stat.riichi, stat.hands)), box('最高打点', stat.best ? stat.best.toLocaleString() + '点' : '—'), box('打牌の一致率', pc(stat.match, stat.moves))), h('p', { class: 'mut' }, `あがった役 ${Object.keys(stat.yaku).length} / ${GUIDE.length} 種。記録はこのブラウザの中だけに残ります。`), h('div', { class: 'got' }, GUIDE.map(g => h('span', { class: stat.yaku[g[0]] ? 'on' : '' }, g[0], stat.yaku[g[0]] ? ` ×${stat.yaku[g[0]]}` : ''))), closeBtn('panel')); }
  function rules() {
    dialog('panel', h('h2', {}, 'ルールと役', h('small', {}, ' Rules & Yaku')), h('p', {}, '14枚で「3枚1組×4＋同じ牌2枚」を作るとあがりです。あがるには役が1つ以上必要です。'), h('ul', {}, ['25,000点持ち・30,000点返し。東風戦または半荘戦', '符計算・ドラ・裏ドラ・槓ドラ・赤ドラ各1枚', 'フリテン（捨て牌・同巡・リーチ後の見逃し）あり。喰い替えは不可', '一発・ダブルリーチ・槍槓・嶺上開花・流し満貫・九種九牌あり', '親は聴牌で連荘。最終局で親がトップならそこで終了。持ち点がマイナスになると終了', 'ダブロンあり。四風連打・四家立直の流局と責任払いは採用していません', '2人戦のツモは、ロンと同じ点を相手が払います'].map(t => h('li', {}, t))), h('div', { class: 'guide' }, GUIDE.map(([n, r, han, , d, tiles]) => h('div', {}, h('h3', {}, h('ruby', {}, n, h('rt', {}, r)), h('b', {}, han)), h('p', {}, d), h('div', { class: 'hand' }, parse(tiles).map(t => view.chip(t * 4 + 1, 20, { plain: true })))))), closeBtn('panel'));
  }
  const parse = s => { const o = []; for (const m of s.matchAll(/(\d+)([mpsz])/g)) for (const d of m[1]) o.push('mpsz'.indexOf(m[2]) * 9 + +d - 1); return o; };
  function title() {
    run++; pending = null; buttons([]); const s = loadSave(); const d = $('title');
    put(d, h('p', { class: 'kick' }, 'AI MAHJONG'), h('h1', {}, 'AI麻雀'), h('p', { class: 'lead' }, '打ち筋の違う三人と、夜の座敷で卓を囲む。'), h('div', { class: 'cast' }, Object.values(CAST).map(c => h('figure', {}, h('img', { src: `assets/mahjong-table/${c.img}.webp`, alt: '', width: 96, height: 96 }), h('figcaption', {}, h('b', {}, c.name), h('i', {}, c.type), h('small', {}, c.d))))), row('人数 Players', seg('mode', [['4', '4人'], ['2', '2人']])), row('長さ Length', seg('length', [['east', '東風戦'], ['half', '半荘戦']])), row('強さ Level', seg('level', [['easy', '入門', 'Easy'], ['normal', '標準', 'Normal'], ['hard', '本気', 'Hard']])), h('div', { class: 'row' }, s ? h('button', { type: 'button', class: 'go', id: 'btnResume', on: { click: () => begin(s.S, s.meta) } }, '続きから ', h('small', {}, `${MJ.roundName(s.S)} Resume`)) : null, h('button', { type: 'button', class: s ? 'sub' : 'go', id: 'btnStart', on: { click: start } }, '対局を始める ', h('small', {}, 'Start'))), h('div', { class: 'row lk' }, h('button', { type: 'button', on: { click: rules } }, 'ルールと役'), h('button', { type: 'button', on: { click: record } }, '戦績'), h('button', { type: 'button', on: { click: settings } }, '設定')));
    if (!d.open) d.showModal(); d.querySelector('.go').focus();
  }
  function toggleAuto() { if (!S || S.phase === 'end') return; auto = !auto; $('bAuto').setAttribute('aria-pressed', String(auto)); if (auto) meta.auto = true; loop(); }

  /* ── 入力 ── */
  const cv = $('board'), xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !S) return; const i = view.hit(...xy(e)); cv.style.cursor = i >= 0 && pending?.kind === 'act' ? 'pointer' : 'default'; if (pending?.kind === 'act' && i !== view.ui.sel) select(i, i < 0); });
  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && S && view.ui.sel >= 0 && document.activeElement !== cv) select(-1, true); });
  cv.addEventListener('pointerup', e => { if (e.button || !pending || pending.kind !== 'act') return; const i = view.hit(...xy(e)); if (i < 0) { select(-1, true); return; } if (e.pointerType === 'mouse' || view.ui.sel === i) choose(i); else select(i); });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || !S) return; const k = e.key.toLowerCase(), onBtn = e.target.closest?.('button,a,input,summary');
    if (k === 'z') { undo(); return; } if (!pending) return; const b = [...$('acts').children].find(x => x.dataset.k === k); if (b) { e.preventDefault(); b.click(); return; } if (pending.kind !== 'act') return;
    if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); select(view.ui.sel < 0 ? view.handBox.length - 1 : view.ui.sel + (k === 'arrowleft' ? -1 : 1)); } else if ((k === 'enter' || k === ' ') && !onBtn && view.ui.sel >= 0) { e.preventDefault(); choose(view.ui.sel); }
  });
  for (const id of ['title', 'result']) $(id).addEventListener('cancel', e => e.preventDefault());
  $('bSet').onclick = settings; $('bRule').onclick = rules; $('bRec').onclick = record; $('bUndo').onclick = undo; $('bAuto').onclick = toggleAuto;
  new ResizeObserver(() => view.resize()).observe($('stage'));
  view.felt = opt.felt; view.back = opt.back;
  view.init().then(() => { $('load').remove(); title(); audio.bgm(); }).catch(e => { console.error(e); $('load').textContent = '画像を読み込めませんでした。通信を確かめて、ページを読み込み直してください。'; });
  if (window.__MJ_TEST) window.MAHJONG = { get S() { return S; }, set S(v) { S = v; }, get meta() { return meta; }, get pending() { return pending; }, get history() { return history; }, view, audio, voices, VOICE, CAST, opt, stat, start, loop, begin, answer, choose, select, undo, toggleAuto, title, next: () => next(run), get auto() { return auto; } };
})();
