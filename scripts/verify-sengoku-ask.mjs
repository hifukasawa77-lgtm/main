/* 戦国風雲記: 確認・お知らせ・文字入力の窓（assets/js/sengoku-ask.js）の検査。
   ブラウザの confirm / alert / prompt が1つでも出ると、Android では全画面が解けて縦画面へ戻る。
   node scripts/verify-sengoku-ask.mjs ／ 故障注入: --inject（--inject 文字 で名前を絞る） */
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HT = '/sengoku.html', AS = '/assets/js/sengoku-ask.js', BU = '/assets/js/sengoku-build.js';
const INJECT = [
  ['上書きの確認をブラウザの窓へ戻す', HT, "occupied ? SengokuAsk.confirm(", "occupied ? ((a,b,f)=>{ if (window.confirm(a)) f(); })(", [1, 2]],
  ['確認せずに上書きする', HT, 'occupied ? SengokuAsk.confirm(', 'occupied&&0 ? SengokuAsk.confirm(', 2],
  ['開いた指が離れただけで決まる', AS, 'if (ev.detail>0&&!armed) return;', '', 3],
  ['やめるを押しても進む', AS, "buttons:[{jp:'やめる'},{jp:opt.ok", "buttons:[{jp:'やめる',fn:yes},{jp:opt.ok", 2],
  ['離した合図を止める', AS, "'pointerdown','mousedown','touchstart'", "'pointerdown','mouseup','touchend','mousedown','touchstart'", 3],
  ['城の名の入力をブラウザの窓へ戻す', BU, 'window.SengokuAsk.input(', "((a,b,v,f)=>f(window.prompt(a,v)))(", 1],
  ['打った字がゲームにも届く', AS, "root.addEventListener('keydown',e=>{ e.stopPropagation();", "root.addEventListener('keydown',e=>{", 4],
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.json': 'application/json', '.webp': 'image/webp', '.css': 'text/css' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(/favicon/.test(q.url) ? 204 : 404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--mute-audio'] });
async function run(inj) {
  const cx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await cx.newPage(), errs = [], native = [], res = [], say = (n, ok, t, d = '') => res.push({ n, ok: !!ok, t, d });
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { native.push(d.type() + ':' + d.message().slice(0, 24)); d.accept().catch(() => {}); });
  if (inj) await p.route('**' + inj[1] + '*', r => { const s = fs.readFileSync(path.join(ROOT, inj[1]), 'utf8'); if (!s.includes(inj[2])) throw new Error('注入先が無い: ' + inj[0]); r.fulfill({ body: s.replace(inj[2], inj[3]), contentType: MIME[path.extname(inj[1])] }); });
  await p.goto(base + HT); await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 90000 });
  const cv = (x, y) => p.evaluate(([x, y]) => { const r = canvas.getBoundingClientRect(); return [r.x + x * r.width / W, r.y + y * r.height / H]; }, [x, y]), tapB = async f => { const b = await p.evaluate(f), q = await cv(b.x + 60, b.y + 30); await p.touchscreen.tap(...q); await p.waitForTimeout(350); };
  const slot = '(()=>{const b=game.scene.buttons.find(b=>b._slot&&b._slot.n===1);return{x:b.x,y:b.y}})()', by = jp => `(()=>{const b=game.scene.buttons.find(b=>b.jp==='${jp}');return{x:b.x,y:b.y}})()`;
  const st = () => p.evaluate(() => ({ fs: !!document.fullscreenElement, scene: game.scene.constructor.name, open: !!document.querySelector('.sg-ask'), text: (document.querySelector('.sg-ask-jp') || {}).textContent || '', down: game.input.pointer.isDown, saved: !!save.get(slotSaveKey(1), null) }));
  const hit = async jp => { const b = p.locator('.sg-ask button', { hasText: jp }); if (await b.count()) { await b.tap(); await p.waitForTimeout(300); } };
  const title = () => p.evaluate(() => { SengokuAsk.close(); const s = buildGameState(1560, 'oda', 'normal'); s.saveSlot = 1; save.set(slotSaveKey(1), s); game.changeScene(new TitleScene()); }).then(() => p.waitForTimeout(250));
  await p.locator('#fsGate').tap(); await p.waitForTimeout(500); const f0 = (await st()).fs;
  /* 埋まった枠を選ぶ → 窓 → やめる／上書きする。全画面のまま */
  await title(); await tapB(by('新規ゲーム')); await tapB(slot); const a = await st(); await hit('やめる'); const b = await st(); await title(); await tapB(by('新規ゲーム')); await tapB(slot); await hit('上書きする'); const c = await st();
  say(2, f0 && a.fs && a.open && /スロット1を上書き/.test(a.text) && a.scene === 'TitleScene' && b.fs && !b.open && b.scene === 'TitleScene' && c.fs && c.scene === 'ScenarioSelectScene', '埋まった枠を選ぶとゲーム内で確かめ、やめる／上書きするが効き、全画面のまま', JSON.stringify([f0, a, b, c]));
  /* 削除・共有・コードで再現 */
  await title(); await tapB(by('続きから')); await tapB(by('削除')); const d0 = await st(); await hit('削除する'); const d1 = await st(); say(2, d0.open && d0.saved && !d1.saved, 'セーブの削除も、確かめてから消える', JSON.stringify([d0, d1]));
  await title(); await tapB(by('陣容を共有')); await tapB(slot); const url = await p.evaluate(() => (document.querySelector('.sg-ask textarea') || {}).value || ''); await hit('閉じる'); await title(); await tapB(by('コードで再現'));
  if (await p.locator('.sg-ask textarea').count()) await p.locator('.sg-ask textarea').fill('こわれたコード'); await hit('決める'); const e0 = await st(); await hit('閉じる'); await tapB(by('コードで再現')); if (await p.locator('.sg-ask textarea').count()) await p.locator('.sg-ask textarea').fill(url); await hit('決める'); const e1 = await p.evaluate(() => game.scene.slotMode);
  say(2, /#scn=/.test(url) && /読み込めません/.test(e0.text) && e1 === 'loadcode-dest', '共有のコードを写せて、貼り付けると再現へ進む', JSON.stringify([url.length, e0.text, e1]));
  /* 窓を開いた指が、出てきたボタンの上で離れても決まらない。離したことはゲームへ届く */
  await title(); await tapB(by('新規ゲーム')); await tapB(slot); const go = await p.locator('.sg-ask button').last().boundingBox().catch(() => null); await title(); await tapB(by('新規ゲーム'));
  let g = { none: 1 }; if (go) { const q = await cv(...(await p.evaluate(slot).then(v => [v.x + 60, v.y + 30]))); await p.mouse.move(...q); await p.mouse.down(); await p.waitForTimeout(300); await p.mouse.move(go.x + go.width / 2, go.y + go.height / 2); await p.mouse.up();
    await p.evaluate(([x, y]) => { const t = document.elementFromPoint(x, y); t.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x, clientY: y })); }, [go.x + go.width / 2, go.y + go.height / 2]); await p.waitForTimeout(250); g = await st(); }
  say(3, g.open && g.scene === 'TitleScene' && !g.down, '窓を開いた指が離れただけでは決まらず、押しっぱなしにもならない', JSON.stringify(g));
  /* 普請の名: 窓で決め、打った字はゲームへ届かない。Esc でやめる */
  await p.evaluate(() => { SengokuAsk.close(); const s = buildGameState(1560, 'oda', 'normal'); window.S = new MapScene(s); game.changeScene(S); S.overlay = null; }); await p.waitForTimeout(300);
  const n = await p.evaluate(async () => { const o = {}, q = provinceScreenPoint(DATA.provById.owari), k = S._mapPx(), g = SengokuBuild.builders ? SengokuBuild.builders(S.state)[0] : null; window.B0 = { v: 'ok', o: { kind: 'castle', scale: 0, gid: g || Object.keys(S.state.generals)[0] }, x: (q[0] - k.x) / k.k, y: (q[1] - k.y) / k.k, name: '試し' }; S.overlay = { type: 'build', b: B0 }; try { o.has = !!SengokuBuild.buttons(S).find(b => b.jp === '名を変える'); if (o.has) SengokuBuild.buttons(S).find(b => b.jp === '名を変える').action(); } catch (e) { o.err = e.message; } window.KEYS = 0; addEventListener('keydown', () => { KEYS++; }); return o; });
  const inp = p.locator('.sg-ask input'); if (await inp.count()) { await inp.fill(''); await p.keyboard.type('abc'); await p.keyboard.press('Enter'); } await p.waitForTimeout(150); const m = await p.evaluate(() => ({ name: B0.name, keys: KEYS, open: SengokuAsk.isOpen() }));
  const esc = await p.evaluate(() => { let y = 0; SengokuAsk.confirm('試し', '', () => { y = 1; }); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return [y, SengokuAsk.isOpen()]; });
  say(4, n.has && m.name === 'abc' && m.keys === 0 && !m.open && esc[0] === 0 && !esc[1], '普請の名を窓で決められ、打った字はゲームへ届かず、Esc でやめられる', JSON.stringify([n, m, esc]));
  /* 城の削除（城一覧の編集） */
  const del = await p.evaluate(() => { const id = 'owari'; S._deleteCastle(null, id); const r = [SengokuAsk.isOpen(), !!DATA.provById[id]]; document.querySelector('.sg-ask button').click(); return r.concat(SengokuAsk.isOpen(), !!DATA.provById[id]); }); say(2, del.join() === 'true,true,false,true', '城の削除も確かめ、やめれば残る', del.join());
  const src = [HT, ...fs.readdirSync(path.join(ROOT, 'assets/js')).filter(f => /^sengoku-(?!narration)/.test(f)).map(f => '/assets/js/' + f)], bad = src.filter(f => { let s = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (inj && inj[1] === f) s = s.replace(inj[2], inj[3]); return /window\.(confirm|alert|prompt)\b|(^|[^.\w])(confirm|alert|prompt)\((?!jp)/m.test(s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')); });
  say(1, !native.length && !bad.length, 'ブラウザの confirm / alert / prompt を一度も使わない', JSON.stringify([native, bad])); say(5, !errs.length, 'ページのエラーが無い', errs.slice(0, 3).join(' / ')); await cx.close(); return res;
}
let ng = 0;
if (process.argv.includes('--inject')) { const only = process.argv[process.argv.indexOf('--inject') + 1]; if (only) INJECT.splice(0, INJECT.length, ...INJECT.filter(v => v[0].includes(only))); if (!INJECT.length) ng++; for (let i = 0; i < INJECT.length; i += 3) await Promise.all(INJECT.slice(i, i + 3).map(async v => { const r = await run(v), f = r.filter(x => !x.ok).map(x => x.n), ok = [].concat(v[4]).some(n => f.includes(n)); if (!ok) ng++; console.log((ok ? '✓ 検出 ' : '✗ 見逃し ') + v[0] + ' → ' + f.join()); })); }
else for (const r of await run()) { if (!r.ok) ng++; console.log((r.ok ? '✓ ' : '✗ ') + r.n + ' ' + r.t + '  ' + (r.ok ? '' : r.d)); }
await browser.close(); server.close(); console.log(ng ? '不合格 ' + ng : 'すべて合格'); process.exit(ng ? 1 : 0);
