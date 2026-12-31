/* 戦国風雲記: スマホで重くならないための仕組みの検査（描く画素・先読み・海陸の判定・指の位置）。
   どれも元へ戻っても見た目は変わらず、エラーも出ない。
   node scripts/verify-sengoku-mobile.mjs ／ 故障注入: --inject */
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HT = '/sengoku.html';
const INJECT = [
  ['スマホも2560で塗る', 'if (IS_TOUCH) RENDER.set(0);', '', 1], ['指の位置がずれる', 'canvas.dataset.logicalWidth=W;', '', 2], ['縮めた分の変換を忘れる', "game.ctx.setTransform(w/W,0,0,h/H,0,0);", '', 1],
  ['絵を全部先読みする', 'if (IS_TOUCH){ const all=', 'if (0){ const all=', 3], ['海陸を1画素ずつ読む', 'const o=(py*iw+px)*4;', 'const cc=MAP_LAND_SAMPLE.cc||(MAP_LAND_SAMPLE.cc=(()=>{const c=document.createElement("canvas");c.width=iw;c.height=ih;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0);return x})()); const D=cc.getImageData(px,py,1,1).data,o=0; memo.fill(0);', 4],
  ['海陸の判定が1段ずれる', 'const o=(py*iw+px)*4;', 'const o=(Math.min(ih-1,py+6)*iw+px)*4;', 4], ['遅くても細かさを下げない', 'if (m>30){', 'if (0){', 5], ['速い端末でも下げる', 'if (m>30){', 'if (m>5){', 5], ['PCまで粗くする', 'if (IS_TOUCH) RENDER.set(0);', 'RENDER.set(0);', 6],
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.json': 'application/json', '.webp': 'image/webp', '.css': 'text/css' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(/favicon/.test(q.url) ? 204 : 404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--mute-audio'] });
async function run(inj) {
  const res = [], errs = [], say = (n, ok, t, d = '') => res.push({ n, ok: !!ok, t, d }), html = fs.readFileSync(path.join(ROOT, 'sengoku.html'), 'utf8'); if (inj && !html.includes(inj[1])) throw new Error('注入先が無い: ' + inj[0]);
  const open = async o => { const cx = await browser.newContext(o), p = await cx.newPage(), seen = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', r => seen.push(new URL(r.url()).pathname)); if (inj) await p.route('**' + HT, r => r.fulfill({ body: html.replace(inj[1], inj[2]), contentType: 'text/html' })); await p.goto(base + HT); await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 90000 }); return { cx, p, seen }; };
  const { cx, p, seen } = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  const a = await p.evaluate(() => { const m = game.ctx.getTransform(); return { w: canvas.width, h: canvas.height, a: m.a, d: m.d, W, H }; }); say(1, a.w <= 1920 && Math.abs(a.a - a.w / a.W) < 1e-6 && Math.abs(a.d - a.h / a.H) < 1e-6, 'スマホでは塗る画素を減らし、座標はそのまま', JSON.stringify(a));
  const q = await p.evaluate(() => { document.querySelector('#fsGate').style.display = 'none'; const b = game.scene.buttons.find(b => b.jp === '新規ゲーム'), r = canvas.getBoundingClientRect(); window.B = b; return [r.x + (b.x + b.w / 2) * r.width / W, r.y + (b.y + b.h / 2) * r.height / H]; }); await p.touchscreen.tap(...q); await p.waitForTimeout(400);
  const t = await p.evaluate(() => ({ step: game.scene.step, c: canvasLocalFromPointerEvent({ clientX: canvas.getBoundingClientRect().right, clientY: canvas.getBoundingClientRect().bottom }), p: [game.input.pointer.x, game.input.pointer.y], b: [B.x + B.w / 2, B.y + B.h / 2] })); say(2, t.step === 'slots' && Math.hypot(t.p[0] - t.b[0], t.p[1] - t.b[1]) < 12 && Math.abs(t.c.x - 2560) < 1 && Math.abs(t.c.y - 1440) < 1, '指で押した所と、ゲームの座標が合う', JSON.stringify(t));
  const o = await p.evaluate(async () => {
    RENDER.tick = () => {}; const o = {}, s = new MapScene(buildGameState(1560, 'oda', 'normal')); game.changeScene(s); s.overlay = null; await new Promise(r => setTimeout(r, 900));
    let n = 0; const P = CanvasRenderingContext2D.prototype, org = P.getImageData; P.getImageData = function (...v) { n++; return org.apply(this, v); }; s._computeCastleLayout(); o.reads = n; const ts = []; for (let i = 0; i < 5; i++) { const t = performance.now(); s._computeCastleLayout(); ts.push(performance.now() - t); } o.ms = Math.min(...ts); P.getImageData = org;
    /* もとの読み方（1画素ずつ、3×3 の平均）と同じ答えになるか */
    const im = ASSETS.img.map, iw = im.naturalWidth, ih = im.naturalHeight, c = document.createElement('canvas'); c.width = iw; c.height = ih; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); o.diff = 0; const w = MAP.world, k = w.w / iw; let land = 0;
    for (let i = 0; i < 4000; i++) { const X = (i * 7919) % iw, Y = (i * 104729 + 13) % ih; let r = 0, g = 0, b = 0; for (const dy of [-2, 0, 2]) for (const dx of [-2, 0, 2]) { const d = x.getImageData(clamp(X + dx, 0, iw - 1), clamp(Y + dy, 0, ih - 1), 1, 1).data; r += d[0]; g += d[1]; b += d[2]; } r /= 9; g /= 9; b /= 9;
      const L = !((b > 58 && b > g * 1.08 && b > r * 1.32) || (b > 76 && g > 62 && r < 82 && b > r * 1.45) || (b > 44 && g > 32 && r < 46 && b > g * 1.02)), wx = w.x + (X + .5) * k, wy = w.y + w.h / 2 + (Y + .5 - ih / 2) * k; if (wy < w.y || wy > w.y + w.h) continue; if (L) land++; if (isLandWorld(wx, wy) !== L) o.diff++; } o.land = land; return o; });
  say(4, o.reads === 0 && o.diff === 0 && o.land > 300, '城の名札の配置で画素を読み直さず、海陸の答えは前と同じ', JSON.stringify(o)); if (!inj) console.log('  城の名札の配置 ' + o.ms.toFixed(1) + 'ms');
  await p.waitForTimeout(1500); const heavy = seen.filter(u => /historical-events|\/battles\/|\/siege|sengoku-portrait|kengo\//.test(u)), art = seen.filter(u => /\.(webp|jpg|png)$/.test(u)).length;
  const early = await p.evaluate(() => [...ASSET_QUEUE.state.keys()].filter(k => /^(event|battle[A-Z]|siege|portrait)/.test(k)).length);
  const ask = await p.evaluate(async () => { const k = 'eventItsukushima'; ASSETS.img[k]; for (let i = 0; i < 80; i++) { if (ASSETS.img[k]) return true; await new Promise(r => setTimeout(r, 50)); } return false; }); say(3, early < 40 && ask, 'スマホでは顔・合戦・出来事の絵を先読みせず、要るときに届く', JSON.stringify([art, early, heavy.length, heavy.slice(0, 4), ask]));
  await cx.close(); const s2 = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const st = await s2.p.evaluate(() => { const feed = d => { let t = 1e7 + Math.random(); RENDER.last = t; RENDER.hold = 0; RENDER.gaps.length = 0; for (let i = 0; i < 400; i++) { t += i % 25 === 9 ? 250 : d; RENDER.tick(t); } return canvas.width; }; game.scene.draw = () => {}; const o = {}; RENDER.set(0); o.fast = feed(16.7); RENDER.set(0); o.slow = feed(45); const m = game.ctx.getTransform(); o.k = m.a * W; return o; }); say(5, st.fast === 1920 && st.slow === 1280 && Math.abs(st.k - 1280) < .01, 'コマ落ちが続く端末だけ、もう一段ずつ細かさを下げる', JSON.stringify(st)); await s2.cx.close();
  const pc = await open({ viewport: { width: 1280, height: 720 } }), w = await pc.p.evaluate(() => [canvas.width, canvas.height, game.ctx.getTransform().a]); say(6, w.join() === '2560,1440,1', 'PC は 2560x1440 のまま', w.join()); await pc.cx.close();
  say(7, !errs.length, 'ページのエラーが無い', errs.slice(0, 3).join(' / ')); return res;
}
let ng = 0;
if (process.argv.includes('--inject')) { const only = process.argv[process.argv.indexOf('--inject') + 1], L = INJECT.filter(v => !only || v[0].includes(only)); if (!L.length) ng++; for (let i = 0; i < L.length; i += 3) await Promise.all(L.slice(i, i + 3).map(async v => { const f = (await run(v)).filter(x => !x.ok).map(x => x.n), ok = f.includes(v[3]); if (!ok) ng++; console.log((ok ? '✓ 検出 ' : '✗ 見逃し ') + v[0] + ' → ' + f.join()); })); }
else for (const r of await run()) { if (!r.ok) ng++; console.log((r.ok ? '✓ ' : '✗ ') + r.n + ' ' + r.t + '  ' + (r.ok ? '' : r.d)); }
await browser.close(); server.close(); console.log(ng ? '不合格 ' + ng : 'すべて合格'); process.exit(ng ? 1 : 0);
