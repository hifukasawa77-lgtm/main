#!/usr/bin/env node
/*
 * verify-estate-tycoon.mjs — 街区王（estate-tycoon.html / assets/block-baron/）の必須チェック
 *   core  規則（盤と絵の並び・4組×60試合の自動対戦・資金の釣り合い・保存の往復・壊れた保存）
 *   art   絵（部品がそろうか・座標表が画像の中か・昼と夜で形が同じか・盤が実際に描かれるか）
 *   ui    実画面（題字→釦だけで12ラウンド完走・再開・壊れた保存・日英・スマホ幅・音の実音・キー操作）
 * 使い方: node scripts/verify-estate-tycoon.mjs [--only=core,art,ui] [--inject [--part=1/3]]
 *   --inject  故障を仕込み、狙った検査が ❌ になることを確かめる（偽の緑の防止）
 * ブラウザ: CHROMIUM_PATH があればそれ、無ければ playwright 同梱。
 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), JS = 'assets/block-baron/js/', ART = 'assets/block-baron/art/', arg = process.argv.slice(2);
const only = (arg.find(a => a.startsWith('--only=')) || '--only=core,art,ui').slice(7).split(',');
const norm = t => JSON.stringify(JSON.parse(t), (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);     // 並び順の違いは無視
let edits = {}, bad = [], quiet = false;
const src = f => { let s = fs.readFileSync(path.join(ROOT, f), 'utf8'); for (const [a, b] of edits[f] || []) { if (!s.includes(a)) throw new Error('故障の仕込み先が見つからない: ' + f + ' ' + a); s = s.replace(a, b); } return s; };
const ok = (c, name, more = '') => { if (!c) bad.push(name); if (!quiet) console.log(`${c ? '✅' : '❌'} ${name}${!c && more ? ' — ' + more : ''}`); };

function core() {
  const w = {}; w.window = w; const cx = vm.createContext(w); for (const f of ['data', 'rules', 'ai']) vm.runInContext(src(JS + f + '.js'), cx);
  const B = w.BB, D = w.BB_DATA, A = w.BB_AI, py = src('scripts/estate-media/board.py');
  const list = n => JSON.parse(py.match(new RegExp('^' + n + ' = (\\[[^\\]]+\\])', 'm'))[1].replace(/'/g, '"'));
  const kind = list('KIND'), lots = list('LOTS');
  ok(D.tiles.length === 32 && D.tiles.every((t, i) => (t.type === 'ward' ? t.area === kind[i] && t.lots === lots[i] : t.type === kind[i])), '盤の絵（board.py）とデータ（data.js）の並びが同じ');
  ok(new Set(D.tiles.filter(t => t.type === 'ward').map(t => t.ja)).size === 23, '東京23区がすべてそろう');
  let stuck = 0, neg = 0, leak = '', trip = '', games = 0; const seen = new Set();
  for (const [players, level, max] of [[2, 'easy', 12], [3, 'normal', 20], [4, 'hard', 30], [4, 'normal', 20]]) for (let k = 0; k < 60; k++) {
    let s = B.create({ players, humans: 0, level, max, seed: 1000 + k }), n = 0, cash = s.players.map(p => p.cash); games++;
    while (s.phase !== 'over' && n++ < 20000) {
      if (!A.step(s)) B.endTurn(s);
      for (const e of s.ev.splice(0)) { seen.add(e.k); const a = cash;
        if (['cash', 'income', 'mission', 'loan', 'sell'].includes(e.k)) a[e.p] += e.n; else if (['interest', 'repay', 'buy', 'won', 'build', 'mark'].includes(e.k)) a[e.p] -= e.n; else if (e.k === 'rent' || e.k === 'takeover') { a[e.p] -= e.n; a[e.o] += e.n; } else if (e.k === 'fortune' && e.n) { a[e.p] += e.n; for (const o in e.from) a[o] -= e.from[o]; } else if (e.k === 'quarter' && e.last !== undefined) a[e.last] += e.n; else if (e.k === 'out') a[e.p] = 0; else if (e.k === 'use') s.players.forEach((p, i) => a[i] = p.cash); }
      s.players.forEach((p, i) => { if (!(p.cash >= 0) || !Number.isFinite(p.cash)) neg++; if (!leak && !p.out && p.cash !== cash[i]) leak = `種${1000 + k} R${s.round} ${i}: 画面${cash[i]} 規則${p.cash}`; });
      if (n % 97 === 0 && s.phase !== 'over') { const q = B.parse(B.serialize(s)); if (!q || norm(B.serialize(q)) !== norm(B.serialize(s))) trip = trip || `種${1000 + k} R${s.round} ${s.phase} ` + (q ? Object.keys(s).filter(x => JSON.stringify(JSON.parse(B.serialize(s))[x]) !== JSON.stringify(JSON.parse(B.serialize(q))[x]) && x !== 'wards').map(x => x + JSON.stringify(s[x]) + '→' + JSON.stringify(q[x])).join(' ').slice(0, 300) : 'null'); else { q.ev = []; s = q; } }
    }
    if (s.phase !== 'over') stuck++;
  }
  ok(!stuck, `自動対戦 ${games} 試合が最後まで進む`, stuck + '試合が止まった'); ok(!neg, '現金が負や NaN にならない', String(neg)); ok(!leak, '出来事の金額を足すと、所持金とぴったり合う', leak); ok(!trip, '保存→読み込みで盤面が変わらない', trip);
  const need = ['rent', 'buy', 'takeover', 'control', 'area', 'build', 'mark', 'sell', 'loan', 'repay', 'auction', 'won', 'nobid', 'market', 'news', 'quarter', 'mission', 'card', 'use', 'fly', 'fortune', 'out']; const miss = need.filter(k => !seen.has(k)); ok(!miss.length, '仕組みがすべて実際に起きる（買収・競売・連携・倒産など）', miss.join(','));
  const base = B.create({ players: 2, humans: 1, level: 'normal', max: 12, seed: 5 }), wreck = [null, '', '{', '[]', '{"v":1}', '{"__proto__":{"a":1}}']; for (const k of Object.keys(JSON.parse(B.serialize(base)))) for (const v of [null, -1, 'x', [], { constructor: 1 }]) { const o = JSON.parse(B.serialize(base)); o[k] = v; wreck.push(JSON.stringify(o)); }
  let boom = ''; for (const t of wreck) try { const q = B.parse(t); if (q) { for (let i = 0; i < 400 && q.phase !== 'over'; i++) { q.players.forEach(p => p.ai = true); if (!A.step(q)) B.endTurn(q); } if (q.players.some(p => !Number.isFinite(p.cash))) boom = boom || 'NaN ' + t.slice(0, 80); } } catch (e) { boom = boom || e.message + ' ' + t.slice(0, 80); }
  ok(!boom, `壊れた保存データ ${wreck.length} 種で落ちない`, boom);
}

const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]).slice(1); if (p === 'favicon.ico') { r.writeHead(204); return r.end(); } const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory() || edits[p] === 404) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[p.split('.').pop()] || 'application/octet-stream' }); r.end(edits[p] ? src(p) : fs.readFileSync(f)); });
let browser, url;
async function open(o = {}) {
  const c = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, hasTouch: !!o.touch, reducedMotion: o.reduce ? 'reduce' : 'no-preference', serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', q => { if (!q.url().startsWith(url) && !/^(data|blob):/.test(q.url())) errs.push('外部通信 ' + q.url()); });
  await p.addInitScript(o => { window.__BB_TEST = true; if (!sessionStorage.t) { sessionStorage.t = 1; localStorage.setItem('blockbaron_pref', JSON.stringify({ lang: 'ja', speed: 4, seen: true, sound: true, music: false, time: 'day', max: 12, players: 2, ...o.pref })); if (o.save) localStorage.setItem('blockbaron_v1', o.save); } }, { pref: o.pref, save: o.save });
  await p.goto(url + 'estate-tycoon.html'); await p.waitForSelector('#dlg[open]', { timeout: 20000 }); return { c, p, errs };
}
async function art() {
  const { c, p, errs } = await open(); await p.waitForFunction(() => BLOCK_BARON.V.ready(), null, { timeout: 20000 }).catch(() => {});
  const r = await p.evaluate(async () => {
    const V = BLOCK_BARON.V, m = V.meta().s, D = BB_DATA, need = [], px = async u => { const i = new Image(); i.src = 'assets/block-baron/art/' + u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); };
    for (const u of ['res', 'com', 'off']) for (const l of [1, 2, 3]) need.push(u + l); D.tiles.forEach(t => t.lm && need.push('lm_' + t.lm)); for (let i = 0; i < 4; i++) need.push('tok' + i); for (let i = 1; i < 7; i++) need.push('die' + i); for (let i = 0; i < 8; i++) need.push('roll' + i, 'train' + i); for (let k = 0; k < 4; k++) for (let i = 0; i < 16; i++) need.push('car' + k + '_' + i);
    const a = await px('sprites-day.webp'), b = await px('sprites-night.webp'), out = [], empty = []; for (const [n, q] of Object.entries(m)) { if (q[0] < 0 || q[1] < 0 || q[0] + q[2] > a.width || q[1] + q[3] > a.height) { out.push(n); continue; } for (const im of [a, b]) { let k = 0, t = 0; for (let y = q[1]; y < q[1] + q[3]; y += 3) for (let x = q[0]; x < q[0] + q[2]; x += 3) { t++; if (im.data[(y * im.width + x) * 4 + 3] > 200) k++; } if (k / t < .06) empty.push(n); } }
    return { miss: need.filter(n => !(n in m)), out, empty, same: a.width === b.width && a.height === b.height, ready: V.ready(), lms: D.tiles.filter(t => t.lm).length };
  });
  ok(!r.miss.length && r.lms === 23, '建物・ランドマーク・駒・サイコロの絵がそろう', r.miss.join(',') + ' lm=' + r.lms); ok(!r.out.length && !r.empty.length && r.same, '座標表が画像の中を指し、昼も夜も絵が入っている', [...r.out, ...r.empty].join(',')); ok(r.ready, '大きな盤の絵（昼・夜）が読み込まれる');
  await p.evaluate(() => { const B = BLOCK_BARON.B, s = B.create({ players: 2, humans: 2, level: 'normal', max: 12, seed: 3 }); s.ev = []; BLOCK_BARON.begin(s); }); await p.waitForTimeout(900);
  const grab = () => p.evaluate(() => { const g = document.getElementById('game'), c = document.createElement('canvas'); c.width = 160; c.height = 100; const x = c.getContext('2d'); x.drawImage(g, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data, set = new Set(); let l = 0; for (let i = 0; i < d.length; i += 4) { set.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); l += d[i] + d[i + 1] + d[i + 2]; } return [set.size, l / 48000]; });
  const day = await grab(); const diff = await p.evaluate(async () => { const st = BLOCK_BARON.st, V = BLOCK_BARON.V, g = document.getElementById('game'), w = 1, q = V.screen(...V.tilePos(w)), dpr = g.width / g.clientWidth, f = () => g.getContext('2d').getImageData((q[0] - 70) * dpr, (q[1] - 60) * dpr, 140 * dpr, 100 * dpr).data, z = ms => new Promise(r => setTimeout(r, ms)), put = (use, lv) => { st.wards[w].lots.forEach((_, i) => { st.wards[w].lots[i] = { o: 0, use, lv }; }); V.touch(); }; put('res', 1); await z(500); const a = f(); put('off', 3); await z(500); const b = f(); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n / (a.length / 4); });
  ok(day[0] > 90, '盤が細かな色で描かれている（単色や空白でない）', '色数 ' + day[0]); ok(diff > .06, '建てた建物が、その区の上に描かれる', '変わった画素 ' + (diff * 100).toFixed(1) + '%');
  await p.evaluate(() => { BLOCK_BARON.V.S.nightTo = 1; }); await p.waitForTimeout(2600); const night = await grab(); ok(night[1] < day[1] * .75, '夜になると街が暗くなる', `昼${day[1].toFixed(0)} 夜${night[1].toFixed(0)}`);
  const e = [...errs, ...await p.evaluate(() => BLOCK_BARON.V.errors)]; ok(!e.length, '描画の例外・404・外部通信が無い', e.slice(0, 3).join(' / ')); await c.close();
}
const press = async p => p.evaluate(() => {      // 人の番なら、押せる釦を1つ押す（規則は直接呼ばない）
  const G = BLOCK_BARON, d = document.getElementById('dlg'), q = s => [...document.querySelectorAll(s)].filter(b => !b.disabled && b.offsetParent); if (G.st && G.st.phase === 'over') return 'over'; if (d.open) { const g = d.querySelector('.btn.gold'); if (g) g.click(); else document.getElementById('dlgx').click(); return 'dlg'; } if (G.busy) return 'busy';
  const s = G.st, k = s.phase; if (k === 'start') { q('#act .go')[0].click(); return 'roll'; } if (k === 'act') { const b = q('#ward .use')[s.round % 3] || q('#ward .mini:not(.red):not(.ghost)')[0] || q('#ward .btn.wide.gold')[0]; if (b) { b.click(); return 'build'; } q('#act .go')[0].click(); return 'end'; } if (k === 'pick') { q('#ward .btn')[0].click(); return 'pick'; } if (k === 'auction') { const b = s.auction.bid < G.B.price(s, s.auction.w) && q('#ward .btn.gold')[0]; (b || q('#ward .btn.ghost')[0]).click(); return b ? 'bid' : 'pass'; }
  if (k === 'fly') { const c = q('#ward .chip'); if (c.length > 5) { c[3].click(); return 'flyto'; } const g = q('#ward .btn.gold')[0]; g.click(); return 'fly'; } return k; });
async function play() {
  const { c, p, errs } = await open({ reduce: true, w: 1280 }); await p.click('#dlg .btn.gold'); await p.waitForFunction(() => BLOCK_BARON.st, null, { timeout: 5000 }); const did = {}, t0 = Date.now(); let r; while (Date.now() - t0 < 50000) { r = await press(p); did[r] = (did[r] || 0) + 1; if (r === 'over' || did.end > 300) break; await p.waitForTimeout(r === 'busy' ? 25 : 5); }
  const st = await p.evaluate(() => ({ r: BLOCK_BARON.st.round, ph: BLOCK_BARON.st.phase, win: document.getElementById('dlgbody').textContent.slice(0, 40), open: document.getElementById('dlg').open })); await p.waitForTimeout(400);
  ok(r === 'over' && did.build > 0, '画面の釦だけで12ラウンドを最後まで遊べる', JSON.stringify([did, st])); ok(await p.evaluate(() => document.querySelector('#dlg[open] .chart') && !localStorage.getItem('blockbaron_v1')), '結末の順位と推移が出て、保存が片づく'); const e = [...errs, ...await p.evaluate(() => BLOCK_BARON.V.errors)]; ok(!e.length, '遊んでいる間の例外が無い', e.slice(0, 3).join(' / ')); await c.close();
}
async function ui2() {
  const { c, p, errs } = await open({ reduce: true }); await p.click('#dlg .btn.gold'); await p.waitForFunction(() => BLOCK_BARON.st && !BLOCK_BARON.busy); await p.keyboard.press('r'); await p.waitForFunction(() => !BLOCK_BARON.busy && BLOCK_BARON.st.phase !== 'start', null, { timeout: 15000 }).catch(() => {}); const a = await p.evaluate(() => [BLOCK_BARON.st.phase, BLOCK_BARON.B.serialize(BLOCK_BARON.st)]); ok(a[0] !== 'start', 'R キーでサイコロを振れる');
  await p.reload(); await p.waitForSelector('#dlg[open]'); await p.locator('#dlg .btn.gold').first().click(); await p.waitForTimeout(300); ok(norm(await p.evaluate(() => BLOCK_BARON.B.serialize(BLOCK_BARON.st))) === norm(a[1]), '開き直すと「つづきから」で同じ盤面に戻る');
  const snd = await p.evaluate(async () => { const X = BLOCK_BARON.X, o = []; X.init(); X.set(true, false); for (const n of X.names) { X.play(n); let m = 0; for (let i = 0; i < 9; i++) { await new Promise(r => setTimeout(r, 22)); m = Math.max(m, X.peak()); } if (m < .004) o.push(n + ' ' + m.toFixed(4)); await new Promise(r => setTimeout(r, 40)); } return o; }); ok(!snd.length, '効果音がすべて実際に鳴る', snd.join(', '));
  await p.click('#bset'); await p.locator('.seg button', { hasText: 'English' }).click(); await p.keyboard.press('Escape'); await p.evaluate(() => BLOCK_BARON.choose(1)); const ja = await p.evaluate(() => { const o = [], w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (e.offsetParent && !/SCRIPT|CANVAS|NOSCRIPT/.test(e.tagName) && /[ぁ-んァ-ヶ一-龠]/.test(w.currentNode.textContent)) o.push(w.currentNode.textContent.slice(0, 20)); } return o; }); ok(!ja.length, '英語表示に日本語が残らない', ja.slice(0, 5).join(' / '));
  ok(!errs.length, '操作中の例外が無い', errs.slice(0, 3).join(' / ')); await c.close();
}
async function phone() {
  const { c, p, errs } = await open({ w: 390, h: 844, touch: true, reduce: true, pref: { players: 4 } }); const t = await p.evaluate(() => document.getElementById('dlg').getBoundingClientRect().right); await p.click('#dlg .btn.gold'); await p.waitForFunction(() => BLOCK_BARON.st && !BLOCK_BARON.busy); await p.evaluate(() => { const s = BLOCK_BARON.st; s.players[0].hand = ['express', 'zone', 'grant']; s.players[0].cash = 12345; BLOCK_BARON.run(() => true); }); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const g = document.getElementById('game'), b = g.getBoundingClientRect(), o = []; document.querySelectorAll('button,.meter').forEach(e => { const q = e.getBoundingClientRect(); if (e.offsetParent && (q.right > innerWidth + 1 || q.left < -1 || q.bottom > innerHeight + 1)) o.push((e.id || e.className) + ' ' + Math.round(q.right) + ',' + Math.round(q.bottom)); }); return { o, sq: Math.abs(g.width / g.height - b.width / b.height), h: b.height }; }); ok(!r.o.length && t <= 390, 'スマホ幅で釦がすべて画面の中にある', r.o.join(' / ')); ok(r.sq < .02 && r.h > 180, 'スマホで盤がつぶれず、十分な高さで見える', JSON.stringify(r)); ok(!errs.length, 'スマホ幅の例外が無い', errs[0]); await c.close();
  const x = await open({ reduce: true, save: '{"v":1,"players":[{"cash":"<img src=x onerror=alert(1)>"}]}', pref: { lang: '<b>', speed: 'constructor' } }); ok(await x.p.evaluate(() => document.querySelector('#dlg h1').textContent === '街区王' && !document.querySelector('#dlg img')) && !x.errs.length, '壊れた保存・設定でも題字が出る', x.errs[0]); await x.c.close();
}
async function all(groups) {
  bad = []; if (groups.includes('core')) core(); const jobs = []; if (groups.includes('art')) jobs.push(art); if (groups.includes('ui')) jobs.push(play, ui2, phone); if (groups.includes('play')) jobs.push(play); if (groups.includes('ui2')) jobs.push(ui2); if (groups.includes('phone')) jobs.push(phone);
  await Promise.all(jobs.map(j => j().catch(e => ok(false, j.name + ' が途中で止まった', e.message.split('\n')[0])))); return bad;
}
const F = [      // [名前, 組, ファイル, 元, 故障, ❌になるはずの検査]
  ['賃料が持ち主に渡らない', 'core', JS + 'rules.js', 'st.players[o].cash += n; ev(st, \'rent\'', 'ev(st, \'rent\'', 'ぴったり合う'],
  ['盤の絵とデータの並びがずれる', 'core', 'scripts/estate-media/board.py', "'start', 'E', 'E', 'chance'", "'start', 'E', 'chance', 'E'", '並びが同じ'],
  ['盤が読めない', 'art', ART + 'board-day.webp', 404, 0, '読み込まれる'],
  ['建物を描かない', 'art', JS + 'view.js', 'if (!meta || !Object.prototype', 'if (/^(res|com|off)/.test(name)) return; if (!meta || !Object.prototype', '区の上に描かれる'],
  ['夜の絵に替わらない', 'art', JS + 'view.js', 'S.night += ', 'S.nightTo = 0; S.night += ', '暗くなる'],
  ['ターン終了が効かない', 'play', JS + 'app.js', "run(function () { return B.endTurn(st); }); })];", "})];", '最後まで遊べる'],
  ['保存を忘れる', 'ui2', JS + 'app.js', '!store(KEY, B.serialize(st))', 'false', '同じ盤面に戻る'],
  ['英語の訳し忘れ', 'ui2', JS + 'app.js', "t('資金', 'Finance'), p.loan", "'資金', p.loan", '日本語が残らない'],
  ['スマホで手札がはみ出す', 'phone', 'assets/block-baron/style.css', '#hand{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))', '#hand{display:grid;grid-template-columns:repeat(3,190px)', '画面の中'],
  ['盤の大きさに追従しない', 'phone', JS + 'app.js', 'if (window.ResizeObserver) new', 'if (0) new', 'つぶれず'],
];
await new Promise(r => server.listen(0, '127.0.0.1', r)); url = `http://127.0.0.1:${server.address().port}/`;
if (only.some(g => g !== 'core') || arg.includes('--inject')) { let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/opt/node-tools/')('playwright'); } browser = await (pw.chromium || pw.default.chromium).launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] }); }
let fail = 0;
if (arg.includes('--inject')) { quiet = true;
  const [pi, pn] = (arg.find(a => a.startsWith('--part=')) || '--part=1/1').slice(7).split('/').map(Number);
  for (const [name, g, f, a, b, want] of F.filter((_, i) => i % pn === pi - 1)) { edits = { [f]: a === 404 ? 404 : [[a, b]] }; const r = await all([g]), hit = r.some(x => x.includes(want)); console.log(`${hit ? '✅ 検出' : '❌ 素通り'} ${name}${hit ? '' : ' → ' + (r.join(' / ') || 'すべて緑')}`); if (!hit) fail++; }
} else fail = (await all(only)).length;
if (browser) await browser.close(); server.close(); console.log(fail ? `\n❌ ${fail} 件` : '\n✅ すべて合格'); process.exit(fail ? 1 : 0);
