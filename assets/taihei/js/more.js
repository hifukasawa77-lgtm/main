/* 太平風雲記 — 手ほどき・出来事の映像・計略の札・実績と番付・戦果の絵。app.js の App に混ぜて使う */
'use strict';

/* 実績。test は、その時の形勢 c を見て満たしたかを返す */
const FEATS = [
  ['first_win', '初陣の誉れ', 'First Blood', '合戦に一度勝つ', 'Win a battle', (c) => c.win], ['lands10', '十国の主', 'Lord of Ten', '10国を治める', 'Hold 10 provinces', (c) => c.lands >= 10], ['lands20', '大大名', 'Great Lord', '20国を治める', 'Hold 20 provinces', (c) => c.lands >= 20], ['kyoto', '上洛', 'Into the Capital', '山城を治める', 'Hold Yamashiro', (c) => c.st.provinces.yamashiro.owner === c.st.playerCamp],
  ['plan', '計略の冴え', 'Stratagem', '計略を用いて勝つ', 'Win using a stratagem', (c) => c.win && c.plan], ['kagyu', '火牛、野を駆ける', 'Fire Oxen', '火牛の計を用いて勝つ', 'Win with fire oxen', (c) => c.win && c.plan === 'kagyu'], ['underdog', '寡兵の勝利', 'Against the Odds', '自分より多い敵に勝つ', 'Beat a larger army', (c) => c.win && c.few], ['history', '史実の合戦を制す', 'Historic Victor', '史実の合戦に勝つ', 'Win a historic battle', (c) => c.win && c.event],
  ['change', '歴史を変えた者', 'History Changer', '史実と違う結末にする', 'Change a historic outcome', (c) => (c.st.flags.ifCount || 0) > 0], ['heroes10', '名将の友', 'Friend of Heroes', '名将録に10名を載せる', 'Record 10 heroes', (c) => c.heroes >= 10], ['short', 'ひと勝負', 'The Wager', '短編で目標を果たす', 'Win a short game', (c) => c.st.ending === 'short_win'], ['unify', '天下統一', 'Unifier', '全国統一を果たす', 'Unify the realm', (c) => c.st.ending === 'zenkoku_toitsu' && evaluateRun(c.st).verdict === 'victory'],
];
const TUTOR = [
  { on: 'grow', at: '#info .acts.simple .btn:nth-child(1)', jp: '「育てる」を押す。国が豊かになり、毎月の銭が増える。', en: 'Press Develop. Your province prospers and earns more.' },
  { on: 'recruit', at: '#info .acts.simple .btn:nth-child(2)', jp: '「兵を集める」を押す。兵が多いほど、攻めも守りも強い。', en: 'Press Recruit. More troops make you stronger.' },
  { on: 'march', at: '#info .acts.simple .btn:nth-child(4)', jp: '「攻める」を押し、勝ち目の高い国を選ぶ。計略を付けると勝ち目が上がる。', en: 'Press Attack and choose a land with good odds. A stratagem raises them.' },
  { on: 'month', at: '#endTurn', jp: '「翌月へ」を押す。命令の回数が戻り、銭が入る。', en: 'Press End month to regain orders and collect income.' },
];

const AppMore = {
  /* ---- 手ほどき: 初めての人に、4つの命令を順に押してもらう ---- */
  tutor: null,
  startTutor() { this.tutor = 0; this.drawTutor(); },
  tutorDone(on) { if (this.tutor == null || !TUTOR[this.tutor] || TUTOR[this.tutor].on !== on) return; this.tutor += 1; if (this.tutor >= TUTOR.length) { this.tutor = null; toast('手ほどきはここまで。あとは思うままに。', 'That is all you need. Good fortune!', 'good'); } this.drawTutor(); },
  drawTutor() {
    let b = $('guide'); document.querySelectorAll('.guided').forEach((e) => e.classList.remove('guided')); if (b) b.remove(); document.body.classList.toggle('tutoring', this.tutor != null); const s = TUTOR[this.tutor]; if (this.tutor == null || !s || this.screen !== 'game') return;
    b = h('div', { id: 'guide', role: 'status' }, h('b', {}, `${this.tutor + 1} / ${TUTOR.length}`), h('p', {}, bi(s.jp, s.en, 'block')), h('div', {}, btn('次へ', 'Next', () => this.tutorDone(s.on)), btn('やめる', 'Skip', () => { this.tutor = null; this.drawTutor(); }, { cls: 'ghost' }))); $('hud').append(b); const e = document.querySelector(s.at); if (e) e.classList.add('guided');
  },

  /* ---- 出来事の映像 ---- */
  seenFilms() { const v = save.get('films'); return Array.isArray(v) ? v.filter((id) => TIMELINE_EVENTS.some((e) => e.id === id)) : []; },
  async film(ev, lines, force) {
    const seen = this.seenFilms(); if (!force && (this.prefs.movie === false || REDUCED.matches || seen.includes(ev.id))) return false; if (!seen.includes(ev.id)) save.set('films', seen.concat(ev.id));
    try { return await TaiheiMovie.play(ev, lines, this.st, this.prefs.lang || 'both'); } catch (e) { console.error('[Taihei movie]', e); return false; }
  },
  scroll() {
    const seen = this.seenFilms(); sheet('歴史絵巻', 'Picture Scroll', [para('遊びの中で見た出来事の映像（30秒）を、いつでも見返せる。', 'Rewatch the 30-second films of events you have met.'), h('div', { class: 'cards small films' }, TIMELINE_EVENTS.map((e) => { const on = seen.includes(e.id); return h('button', { type: 'button', class: 'filmcard', disabled: !on, onclick: () => this.film(e, e.lines, true) }, on ? art(EVENT_ART_DEFS[e.id]) : h('span', { class: 'blank' }, '？'), h('b', {}, on ? bi(e.jp, e.en, 'block') : bi('まだ見ていない', 'Not yet seen', 'block')), h('small', {}, `${e.year}年`)); }))]);
  },

  /* ---- 計略を選ぶ札 ---- */
  planPicker(side, cur, fn) {
    const gold = campGold(this.st, this.st.playerCamp), wet = this.st.month === 6; return h('fieldset', { class: 'plans' }, h('legend', {}, bi('計略', 'Stratagem')), h('div', { class: 'seg' }, btn('なし', 'None', () => fn(null), { pressed: !cur }), Object.entries(PLANS).filter(([, p]) => side === 'def' || !p.def).map(([k, p]) => btn(p.jp, p.en, () => fn(k), { pressed: cur === k, off: gold < p.cost, note: p.cost + '貫' }))), h('p', { class: 'muted' }, cur ? bi(PLANS[cur].note.jp, PLANS[cur].note.en) : bi(`智略の高い大将ほどよく効く。${wet ? 'いまは梅雨。' : ''}`, 'Cunning commanders use them best.')));
  },
  seasonNote(toId) { const s = seasonOf(this.st.month), t = DATA.provById[toId].terrain; return s === 'winter' && t === 'mountain' ? ['冬の山国：雪で攻めが 12% 弱まる', 'Winter mountains: attack −12%'] : this.st.month === 6 ? ['梅雨：攻めが 5% 弱まり、火は湿り、水が使える', 'Rainy season: attack −5%, fire weak, flood strong'] : s === 'autumn' ? ['秋：空気が乾き、火矢がよく燃える', 'Autumn: dry air feeds fire'] : null; },

  /* ---- 実績と番付（この端末の中だけ） ---- */
  records() {
    const r = save.get('records') || {}, n = (v) => (Number.isFinite(v) ? v : 0), f = r.feats && typeof r.feats === 'object' ? r.feats : {}, feats = {}; for (const [id] of FEATS) if (Object.prototype.hasOwnProperty.call(f, id)) feats[id] = 1;
    return { feats, best: (Array.isArray(r.best) ? r.best : []).filter((x) => x && SCENARIOS.some((s) => s.id === x.sc) && typeof x.key === 'string' && typeof x.house === 'string').map((x) => ({ key: x.key.slice(0, 80), sc: x.sc, house: x.house.slice(0, 40), score: Math.round(n(x.score)), rank: /^[SABCD]$/.test(x.rank) ? x.rank : 'D', lands: Math.round(n(x.lands)), year: Math.round(n(x.year)), short: !!x.short })).sort((a, b) => b.score - a.score).slice(0, 10) };
  },
  feat(extra) {
    const st = this.st; if (!st) return []; const R = this.records(), c = Object.assign({ st, lands: campProvinces(st, st.playerCamp).length, heroes: Object.keys(this.heroes().got).length }, extra), got = FEATS.filter(([id, , , , , t]) => !R.feats[id] && t(c)); if (!got.length) return got;
    for (const [id] of got) R.feats[id] = 1; save.set('records', R); for (const [, j, e] of got) toast(`実績「${j}」`, `Achievement: ${e}`, 'good'); sfx('court', { delay: 0.4 }); return got;
  },
  enlist(r) { const st = this.st, R = this.records(), key = [st.scenarioId, st.playerCamp, st.turn, st.rngSeq].join('-'); if (R.best.some((x) => x.key === key)) return; R.best.push({ key, sc: st.scenarioId, house: st.camps[st.playerCamp].jp, score: r.score, rank: r.rank, lands: r.provinces, year: st.year, short: !!st.short }); R.best.sort((a, b) => b.score - a.score); R.best = R.best.slice(0, 10); save.set('records', R); },
  board() {
    const R = this.records(); sheet('実績と番付', 'Feats and Rankings', [h('h3', {}, bi(`実績 ${Object.keys(R.feats).length} / ${FEATS.length}`, 'Achievements')), h('ul', { class: 'wars feats' }, FEATS.map(([id, j, e, t, u]) => h('li', { class: R.feats[id] ? 'on' : '' }, h('span', { 'aria-hidden': 'true' }, R.feats[id] ? '達' : '—'), h('span', {}, bi(j, e), h('small', {}, bi(t, u)))))), h('h3', {}, bi('番付（この端末の上位10）', 'Top ten on this device')), R.best.length ? h('ol', { class: 'best' }, R.best.map((b) => h('li', {}, h('b', {}, b.rank), h('span', {}, `${b.house}・${b.lands}国${b.short ? '・短編' : ''}`), h('small', {}, SCENARIOS.find((s) => s.id === b.sc).jp), h('strong', {}, nf(b.score) + '点')))) : para('一度遊び終えると、ここに載る。', 'Finish a game to appear here.')]);
  },

  /* ---- 戦果の絵: SNSなどで見せられる1枚 ---- */
  async resultCard() {
    const st = this.st, r = evaluateRun(st), t = this.endingText(st), me = st.camps[st.playerCamp], cv = h('canvas', { width: 1200, height: 630 }), g = cv.getContext('2d'), im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = SCENARIO_ART_DEFS[st.scenarioId]; }), F = '"Yuji Boku","Hiragino Mincho ProN",serif';
    g.fillStyle = '#0b0e15'; g.fillRect(0, 0, 1200, 630); if (im) { const z = Math.max(1200 / im.naturalWidth, 630 / im.naturalHeight); g.drawImage(im, (1200 - im.naturalWidth * z) / 2, (630 - im.naturalHeight * z) / 2, im.naturalWidth * z, im.naturalHeight * z); } const q = g.createLinearGradient(0, 0, 1200, 0); q.addColorStop(0, 'rgba(6,8,14,.94)'); q.addColorStop(0.62, 'rgba(6,8,14,.72)'); q.addColorStop(1, 'rgba(6,8,14,.25)'); g.fillStyle = q; g.fillRect(0, 0, 1200, 630); g.strokeStyle = '#c9a867'; g.lineWidth = 3; g.strokeRect(20, 20, 1160, 590);
    const text = (s, x, y, size, c, max, a) => { g.fillStyle = c; g.textAlign = a || 'left'; g.font = `${size}px ${F}`; g.fillText(s, x, y, max); }; text('太平風雲記', 60, 92, 40, '#e8c887'); text(`${scenarioOf(st).jp}${st.short ? '（短編）' : ''}`, 60, 134, 25, '#cfd6e2', 700); g.save(); g.translate(92, 214); drawKamon(g, me, 0, 0, 34); g.restore(); text(me.jp, 144, 230, 46, '#fffaf0', 620); text(t.title.jp, 60, 318, 50, '#f6e5bd', 800);
    text(`${st.year}年 ${kanjiMonth(st.month)}　領国 ${r.provinces}国　勝ち戦 ${nf(me.battleWins)}`, 60, 392, 32, '#fffaf0', 800); text(`変えた歴史 ${st.flags.ifCount || 0}　名将録 ${Object.keys(this.heroes().got).length}名`, 60, 442, 28, '#cfd6e2', 800); text(`${nf(r.score)}点`, 60, 548, 64, '#e8c887'); text(r.rank, 1010, 420, 260, '#f6e5bd', 300, 'center'); text('評定', 1010, 500, 34, '#cfd6e2', 200, 'center'); return cv;
  },
  async share() {
    const st = this.st, r = evaluateRun(st), cv = await this.resultCard(), blob = await new Promise((ok) => cv.toBlob(ok, 'image/png')), url = 'https://hifukasawa77-lgtm.github.io/main/taihei.html', text = `太平風雲記で${st.camps[st.playerCamp].jp}を率い、${r.provinces}国を治めて評定${r.rank}（${nf(r.score)}点）。 #太平風雲記`; cv.className = 'cardimg'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', text); const file = blob && typeof File === 'function' ? new File([blob], 'taihei-result.png', { type: 'image/png' }) : null, can = file && navigator.canShare && navigator.canShare({ files: [file] });
    sheet('戦果の絵', 'Share your result', [cv, para('この絵は端末の中で作られ、押すまでどこへも送られない。', 'Made on your device; nothing is sent until you choose to share.')], { actions: [can && btn('共有する', 'Share', () => navigator.share({ files: [file], text, url }).catch(() => {}), { cls: 'primary' }), btn('絵を保存', 'Save image', () => { const a = h('a', { href: URL.createObjectURL(blob), download: 'taihei-result.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, { cls: can ? '' : 'primary' }), btn('文を写す', 'Copy text', async () => { try { await navigator.clipboard.writeText(`${text} ${url}`); toast('写した', 'Copied', 'good'); } catch (e) { toast('写せなかった', 'Could not copy', 'bad'); } })].filter(Boolean) });
  },
};
