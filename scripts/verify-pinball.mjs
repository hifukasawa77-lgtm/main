#!/usr/bin/env node
// NEON PINBALL の「焼いた絵」と「当たり判定」がずれていないかを見る。
//   node scripts/verify-pinball.mjs           検査（約15秒）
//   node scripts/verify-pinball.mjs --inject  故障を仕込んで ❌ が出ることを確かめる
// 絵は scripts/bake-pinball-table.mjs が engine.mjs の座標から焼いた画像なので、座標だけ変えて焼き忘れると
// 例外も404も出ないまま「見えている壁と、跳ね返る壁が違う」台になる。物理は scripts/test-pinball.mjs が見る。
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp' };
const { chromium } = await import('playwright');

/** 名前: [壊すファイル, 元の文, 壊した文, 落ちるはずの検査] 。壊した文が null ならファイルごと 404 にする */
const FAULTS = {
  '座標を変えて焼き忘れ': ['engine.mjs', /(export const BUMPERS = \[\s*\{[^}]*?x: )(\d+)/, (_, head, x) => head + (+x + 14), '座標'],
  '部品の絵の登録漏れ': ['atlas.mjs', /\n\s+flip1_7: .*?\],?(?=\n)/, () => '', '部品'],
  '部品の絵の位置ずれ': ['atlas.mjs', /(flip0_11: \[\d+,\d+,\d+,\d+,)(\d+)/, (_, head, x) => head + (+x + 12), '継ぎ目'],
  '盤面の絵が届かない': ['img/table.webp', null, null, '画像'],
  'ランプが点かない': ['render.mjs', 'if (level < .015) continue;', () => 'continue;', '点灯'],
  '球を描かない': ['render.mjs', 'ctx.drawImage(this.painter.canvas, place.x', () => 'if (0) ctx.drawImage(this.painter.canvas, place.x', '球'],
  '落ちた球が手前の板に乗って見える': ['render.mjs', "cut('apron', 1);", () => '', '前後'],
  '絵が無いと真っ暗': ['render.mjs', 'this.drawPlain(game);', () => '', '控え'],
  '大きな灯りが速く点滅': ['render.mjs', 'this.pulses - dt * 2.6', () => 'this.pulses - dt * .7', '点滅', /Math\.floor\(this\.pulses\) % 2/, () => 'Math.floor(this.pulses * 14) % 2'],
  '演出を抑えても火花が出る': ['render.mjs', 'if (this.reduced || this.quality === 0 ||', () => 'if (this.quality === 0 ||', '抑える']
};

const names = Object.keys(FAULTS);
const missing = new Set();
const server = createServer(async (req, res) => {
  const [, number, path] = decodeURIComponent(new URL(req.url, 'http://x').pathname).match(/^\/(\d+)\/(.*)$/) ?? [];
  const fault = FAULTS[names[number - 1]];
  if (!number) return void res.writeHead(204).end(); // favicon
  try {
    if (path === 'blank') return void res.writeHead(200, { 'Content-Type': types['.html'] }).end('<!doctype html><title>検査</title>');
    const file = resolve(root, path);
    if (!file.startsWith(resolve(root))) throw new Error('範囲外');
    let body = await readFile(file);
    if (fault && path === 'assets/pinball/' + fault[0]) {
      if (!fault[1]) throw new Error('故障');
      let text = body.toString();
      for (let i = 1; i < fault.length; i += 3) {
        const next = text.replace(fault[i], fault[i + 1]);
        if (next === text) throw new Error('故障を仕込めない: ' + names[number - 1]);
        text = next;
      }
      body = text;
    }
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  } catch (error) {
    if (error.message.startsWith('故障を')) { console.error('✗ ' + error.message); process.exitCode = 1; }
    missing.add(`${number}/${path}`);
    res.writeHead(404).end();
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

/** ページの中で動く検査。[名前, 合否, 説明] を返す */
async function inspect(base) {
  const load = name => import(`${base}/assets/pinball/${name}.mjs`);
  const [engine, view, layout, { ATLAS }, { Renderer }] = await Promise.all(['engine', 'view', 'layout', 'atlas', 'render'].map(load));
  const results = [], check = (name, ok, detail = '') => results.push([name, !!ok, detail]);
  const { BUMPERS, Pinball } = engine, { project, VIEW_W, VIEW_H } = view, { LAMPS, CHEVRONS, FLASHERS, FLIPPER_FRAMES, PLUNGER_FRAMES } = layout;

  check('座標: 焼いたときの当たり判定・カメラと今のものが同じ', ATLAS.geometry === view.geometryKey(), `焼いたとき ${ATLAS.geometry} / 今 ${view.geometryKey()}（違えば node scripts/bake-pinball-table.mjs）`);

  // 名前の過不足と、切り出しが画像の中に収まっているか
  const span = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const wanted = {
    lights: [...LAMPS, ...FLASHERS].map(l => l.id).concat(span(CHEVRONS.length, i => 'lane' + i)),
    parts: [0, 1].flatMap(s => span(FLIPPER_FRAMES - 1, i => `flip${s}_${i + 1}`)).concat(span(engine.TARGETS.length, i => 'down' + i), span(BUMPERS.length, i => 'ring' + i), ['kick0', 'kick1'], span(PLUNGER_FRAMES - 1, i => 'plunger' + (i + 1))),
    masks: ['apron', 'plate0', 'plate1', 'guide0', 'guide1'].concat(span(BUMPERS.length, i => 'bumper' + i), span(engine.POSTS.length, i => 'post' + i), span(engine.TARGETS.length, i => 'target' + i))
  };
  const images = {};
  for (const name of ['table', 'lights', 'parts', 'masks', 'backdrop']) {
    const image = new Image(); image.src = `${base}/assets/pinball/img/${name}.webp`;
    images[name] = await image.decode().then(() => image, () => null);
  }
  check('画像: 5枚とも読める', Object.values(images).every(Boolean), Object.entries(images).filter(([, v]) => !v).map(([k]) => k).join(' '));
  check('画像: 盤面の大きさが座標と合う', images.table?.naturalWidth === VIEW_W * ATLAS.scale && images.table?.naturalHeight === VIEW_H * ATLAS.scale);
  for (const [sheet, list] of Object.entries(wanted)) {
    const lost = list.filter(name => !ATLAS[sheet][name]), extra = Object.keys(ATLAS[sheet]).filter(name => !list.includes(name));
    const image = images[sheet], outside = image ? Object.entries(ATLAS[sheet]).filter(([, [x, y, w, h]]) => x + w > image.naturalWidth || y + h > image.naturalHeight).map(([k]) => k) : [];
    check(`部品: ${sheet} の名前と切り出しに過不足が無い`, !lost.length && !extra.length && !outside.length, `無い[${lost}] 余り[${extra}] はみ出し[${outside}]`);
  }

  const make = async (blocked = false) => {
    const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;left:0;top:0;width:480px'; document.body.append(canvas);
    let ready = 0; const renderer = new Renderer(canvas, () => ready++), until = performance.now() + (blocked ? 0 : 6000);
    while (ready < 4 && performance.now() < until) await new Promise(done => setTimeout(done, 20));
    renderer.resize();
    if (blocked) { renderer.images = {}; renderer.parts.clear(); }
    return { canvas, renderer };
  };
  const play = () => { const game = new Pinball({ date: '2026-12-29' }); game.state = 'playing'; game.balls = []; return game; };
  const { canvas, renderer } = await make();
  const shot = game => { renderer.draw(game); return renderer.ctx.getImageData(0, 0, canvas.width, canvas.height).data; };
  const k = canvas.width / VIEW_W, W = canvas.width;
  const light = (data, x, y) => { const i = ((y | 0) * W + (x | 0)) * 4; return data[i] * .3 + data[i + 1] * .5 + data[i + 2] * .2; };
  const around = (data, x, y, r) => { let sum = 0, n = 0; for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) { sum += light(data, (x + i) * k, (y + j) * k); n++; } return sum / n; };
  const rest = shot(play());

  // 可動部品の絵を重ねたとき、外周が下地と連続しているか
  const seams = [];
  for (const [name, part] of renderer.parts) {
    const { width: w, height: h } = part.canvas, data = part.canvas.getContext('2d').getImageData(0, 0, w, h).data; let sum = 0, n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x > 1 && y > 1 && x < w - 2 && y < h - 2) continue; const i = (y * w + x) * 4, j = ((y + part.y) * W + x + part.x) * 4; sum += Math.abs(data[i] - rest[j]) + Math.abs(data[i + 1] - rest[j + 1]) + Math.abs(data[i + 2] - rest[j + 2]); n += 3; }
    seams.push([name, sum / n]);
  }
  const worst = seams.sort((a, b) => b[1] - a[1])[0] ?? ['無し', 99];
  check('継ぎ目: 動く部品の絵の外周が下地とつながる', worst[1] < 9, `最大 ${worst[0]} ${worst[1].toFixed(1)}`);

  // 上げきったフリッパーが、当たり判定の線の上に描かれているか
  { const game = play(); for (const f of game.flippers) f.angle = f.active; const up = shot(game); const moved = game.flippers.map(f => { const [x, y] = project(f.x + Math.cos(f.active) * 46, f.y + Math.sin(f.active) * 46, 14); return Math.abs(around(up, x, y, 2) - around(rest, x, y, 2)); }); check('継ぎ目: 上げたフリッパーが当たり判定の位置にある', moved.every(v => v > 22), moved.map(v => v.toFixed(0)).join(' ')); }

  // 点灯
  const dim = [];
  for (const lamp of [...LAMPS, ...FLASHERS]) {
    const game = play(); for (const id of Object.keys(renderer.levels)) renderer.levels[id] = 0; renderer.levels[lamp.id] = 1;
    const [x, y] = project(lamp.x, lamp.y, lamp.z ?? 0), gain = around(shot(game), x, y, 7) - around(rest, x, y, 7); if (gain < 14) dim.push(`${lamp.id}+${gain.toFixed(0)}`);
  }
  for (const id of Object.keys(renderer.levels)) renderer.levels[id] = 0;
  check('点灯: どのランプも点くと明るくなる', !dim.length, dim.join(' '));

  // 球
  const ballAt = (x, y) => { const game = play(); game.balls = [{ ...new Pinball({ date: '2026-12-29' }).balls[0], lane: false, x, y, vx: 0, vy: 0, trail: [] }]; return game; };
  const changed = (x, y) => { const game = ballAt(x, y), { radius } = game.balls[0], data = shot(game), [sx, sy, zoom] = project(x, y, radius), r = radius * zoom; let hit = 0, all = 0; for (let j = -r; j <= r; j += .5) for (let i = -r; i <= r; i += .5) { if (i * i + j * j > r * r * .8) continue; const p = (Math.floor((sy + j) * k) * W + Math.floor((sx + i) * k)) * 4; all++; if (Math.abs(data[p] - rest[p]) + Math.abs(data[p + 1] - rest[p + 1]) + Math.abs(data[p + 2] - rest[p + 2]) > 36) hit++; } return hit / all; };
  const spots = [[150, 250], [234, 366], [300, 440], [234, 620], [449, 500], [90, 380]], seen = spots.map(([x, y]) => changed(x, y));
  check('球: どこにあっても背景と見分けがつく', Math.min(...seen) > .6, seen.map(v => v.toFixed(2)).join(' '));
  // 影と光の縁だけでも画素は変わるので、金属の面にしか出ない照り返しの白も見る
  const face = spots.map(([x, y]) => { const [sx, sy] = project(x, y, 8.5); const data = shot(ballAt(x, y)); let top = 0; for (let j = -5; j <= 5; j += .5) for (let i = -5; i <= 5; i += .5) top = Math.max(top, light(data, (sx + i) * k, (sy + j) * k)); return top; });
  check('球: 面に照り返しがある', Math.min(...face) > 210, face.map(v => v.toFixed(0)).join(' '));
  const under = changed(234, 680), open = changed(234, 640);
  check('前後: 落ちた球は手前の板の下に隠れる', under < .15 && open > .6, `板の下 ${under.toFixed(2)} 板の手前 ${open.toFixed(2)}`);

  // 光の点滅と「演出を抑える」
  { const game = play(); renderer.clear(); renderer.event({ type: 'multiball' }); const last = [0, 0], turns = [0, 0]; for (let i = 0; i < 120; i++) { game.time += 1 / 60; renderer.update(1 / 60, game); [0, 1].forEach(s => { const on = (renderer.levels['dome' + s] ?? 0) > .4 ? 1 : 0; if (on && !last[s]) turns[s]++; last[s] = on; }); } check('点滅: 大きな灯りの点滅は1秒に3回未満', Math.max(...turns) / 2 < 3 && Math.max(...turns) > 0, `2秒で ${turns.join('・')}回`); }
  { renderer.setReduced(true); for (const type of ['bumper', 'sling', 'target', 'nudge', 'multiball']) renderer.event({ type, index: 0, x: 200, y: 200 }); check('抑える: 火花・波紋・揺れが出ない', !renderer.particles.length && !renderer.ripples.length && !renderer.shake && !renderer.pulses, `火花${renderer.particles.length} 波紋${renderer.ripples.length}`); renderer.setReduced(false); renderer.clear(); }

  // 絵が届かないとき
  { const plain = await make(true), game = ballAt(234, 366); plain.renderer.draw(game); const data = plain.renderer.ctx.getImageData(0, 0, plain.canvas.width, plain.canvas.height).data, colors = new Set(); for (let i = 0; i < data.length; i += 4 * 97) colors.add(data[i] >> 4 << 8 | data[i + 1] >> 4 << 4 | data[i + 2] >> 4); check('控え: 絵が届かなくても図形の盤面で遊べる', colors.size > 12, `色数 ${colors.size}`); }

  // 速さ（3球・全部点灯）
  { const game = play(); game.balls = spots.slice(0, 3).map(([x, y]) => ballAt(x, y).balls[0]); for (const id of Object.keys(renderer.levels)) renderer.levels[id] = 1; const times = []; for (let i = 0; i < 40; i++) { const t = performance.now(); renderer.draw(game); times.push(performance.now() - t); } times.sort((p, q) => p - q); check('速さ: 1コマの描画が 8ms 以内（中央値）', times[20] < 8, times[20].toFixed(2) + 'ms'); }
  return results;
}

const browser = await chromium.launch({ channel: process.env.CHROMIUM_PATH ? undefined : 'chrome', executablePath: process.env.CHROMIUM_PATH, headless: true }).catch(() => chromium.launch({ headless: true }));
const run = async number => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(`${origin}/${number}/blank`);
    const results = await page.evaluate(inspect, `${origin}/${number}`).catch(error => [['例外: 検査の途中で止まった', false, error.message.split('\n')[0]]]);
    if (errors.length) results.push(['例外: 描画中の例外が無い', false, errors[0]]);
    return results;
  } finally { await page.close(); }
};
try {
  if (process.argv.includes('--inject')) {
    let caught = 0;
    for (let i = 0; i < names.length; i += 5) await Promise.all(names.slice(i, i + 5).map(async (name, j) => {
      const results = await run(i + j + 1), failed = results.filter(([, ok]) => !ok).map(([title, , detail]) => title.startsWith('例外') ? `${title}（${detail}）` : title), hit = failed.some(title => title.startsWith(FAULTS[name][3]));
      caught += hit; if (process.argv.includes('--detail')) console.log(results); console.log(`${hit ? '✅ 検出' : '❌ 見逃し'} ${name} → ${failed.join(' / ') || '全部通った'}`);
    }));
    console.log(`故障注入 ${caught}/${names.length} 検出`);
    if (caught !== names.length) process.exitCode = 1;
  } else {
    const results = await run(0);
    const html = await readFile(resolve(root, 'pinball.html'), 'utf8'), css = await readFile(resolve(root, 'assets/pinball/pinball.css'), 'utf8');
    results.push(['版: CSS と背景に ?v= が付いている（sw.js は cache-first）', /pinball\.css\?v=\d+/.test(html) && /backdrop\.webp\?v=\d+/.test(css), '']);
    results.push(['通信: 404 が無い', !missing.size, [...missing].join(' ')]);
    for (const [name, ok, detail] of results) console.log(`${ok ? '✅' : '❌'} ${name}${detail ? '  — ' + detail : ''}`);
    const bad = results.filter(([, ok]) => !ok).length;
    console.log(bad ? `❌ ${bad}件 失敗` : `✅ ${results.length}件すべて合格`);
    if (bad) process.exitCode = 1;
  }
} finally { await browser.close(); server.close(); }
