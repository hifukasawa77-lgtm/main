#!/usr/bin/env node
/*
 * gen-taihei-og.mjs — 太平風雲記の OGP 画像（1200×630 JPEG）を実画面から起こす
 *
 * genpei/sengoku と同じ方針: og:image は JPEG（PNGだとクローラ取得が重い）。
 * 手描きモックではなく実際に動いている画面を撮るので、UIを変えたら撮り直せば追随する。
 * 併せて index.html の作品カード用サムネイル（WebP）も同じ実行で書き出す。
 *
 * 使い方: node scripts/gen-taihei-og.mjs [--scene title|map] [--out assets/og/taihei.jpg]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const SCENE = arg('scene', 'map');   // 姉妹作（sengoku/genpei/sanguo）に合わせて地図画面を既定にする
const OUT = path.resolve(ROOT, arg('out', 'assets/og/taihei.jpg'));
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.webp': 'image/webp' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const file = path.join(ROOT, url === '/' ? 'taihei.html' : url.replace(/^\//, ''));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH
    || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined),
});
const page = await browser.newPage({ viewport: { width: 1200, height: 675 }, deviceScaleFactor: 1.5 });
await page.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort()); // 外部フォントは使わず、手元の字形で撮る
await page.goto(`http://127.0.0.1:${server.address().port}/taihei.html`);
await page.waitForFunction(() => window.TAIHEI_DEBUG, null, { timeout: 30000 });
if (SCENE === 'map') {
  await page.evaluate(() => {
    const { App, Rule } = window.TAIHEI_DEBUG;
    localStorage.setItem('gamekit:taihei:seenHelp2', 'true');
    App.setPref('movie', false);
    App.enter(Rule.buildState({ playerCamp: 'ashikaga', scenarioId: 'nanboku', seed: 3 }));
    document.querySelectorAll('dialog').forEach((d) => d.remove());
    App.select(null, true); App.map.pad = { l: 0, r: 0, t: 0, b: 0 };
    for (const id of ['cmd', 'zoom', 'advice', 'top']) document.getElementById(id).style.display = 'none';
    document.querySelector('.history-music')?.remove();
    const t = document.createElement('div'); t.style.cssText = 'position:fixed;left:44px;top:26px;z-index:99;font:400 88px/1.15 "Yuji Boku","Hiragino Mincho ProN",serif;color:#fbf3df;text-shadow:0 3px 18px #000,0 0 6px #000';
    t.textContent = '太平風雲記'; const s = document.createElement('div'); s.style.cssText = 'font:600 24px system-ui,sans-serif;color:#e8c887'; s.textContent = '南北朝の天下を争う歴史シミュレーション'; t.append(s); document.body.append(t);
    App.map.flyTo(1790, 1120, 0.6);
  });
}
await page.waitForTimeout(3500); // 地図の高精細タイルが届くまで待つ
const jpg = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 675 } });
const shots = await page.evaluate(async (b64) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
  const cut = (w, h, type, q) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; const sh = Math.min(im.height, im.width * h / w); g.drawImage(im, 0, 0, im.width, sh, 0, 0, w, h); return c.toDataURL(type, q); };
  return { og: cut(1200, 630, 'image/jpeg', 0.84), thumb: cut(960, 540, 'image/webp', 0.86) };
}, jpg.toString('base64'));

await browser.close();
server.close();

const write = (file, dataUrl) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  return (fs.statSync(file).size / 1024).toFixed(0);
};
const kb = write(OUT, shots.og);
console.log(`✓ ${path.relative(ROOT, OUT)} を書き出した（${SCENE} 画面 / 1200×630 / ${kb}KB）`);
if (kb > 300) console.warn(`  ⚠ ${kb}KB は OGP としては重い。品質を下げるか scene を変えること`);

const THUMB = path.resolve(ROOT, 'assets/taihei/taihei-thumb.webp');
console.log(`✓ ${path.relative(ROOT, THUMB)} を書き出した（${SCENE} 画面 / 960×540 / ${write(THUMB, shots.thumb)}KB）`);
