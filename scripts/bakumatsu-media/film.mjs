/* 絵巻の映像を書き出す。音は mix.py が後から付ける（語りを足すとき、映像を描き直さなくてよい）。
 *   BAKU_WORK=<作業フォルダ> node scripts/bakumatsu-media/film.mjs still|poster|film <事件id>...
 * MEDIA_DIR=scripts/genpei-media を付けると、そのフォルダの movies.js（場面割り）で焼く。描画はここの film.js を共用する
 * 作業フォルダの fonts/ に @fontsource の yuji-syuku と shippori-mincho（OFL）を展開しておく（README.md） */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), MEDIA = path.resolve(process.env.MEDIA_DIR || HERE), WORK = path.resolve(process.env.BAKU_WORK || '.bakumatsu-media-work'), OUT = WORK + '/film'; fs.mkdirSync(OUT, { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff' }, enc = {};
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/frame/')) { const e = enc[path.basename(u)], b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { const done = () => r.end('ok'); if (e.stdin.write(Buffer.concat(b))) done(); else e.stdin.once('drain', done); }); return; }
  const f = u.startsWith('/fonts/') ? WORK + u : u.startsWith('/assets/') ? ROOT + u : path.join(u === '/movies.js' ? MEDIA : HERE, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok)); const [mode, ...names] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const n of names) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), t0 = Date.now(); p.on('pageerror', (e) => console.log('ERR', n, e.message)); await p.goto(`http://127.0.0.1:${srv.address().port}/film.html`); await p.waitForFunction(() => window.ok);
  if (mode === 'still') fs.writeFileSync(`${OUT}/${n}-still.jpg`, Buffer.from((await p.evaluate(([n, t]) => window.still(n, t), [n, (process.env.AT || '2.5,8.6,14.8,20.6,27.4').split(',').map(Number)])).split(',')[1], 'base64'));
  else if (mode === 'poster') fs.writeFileSync(`${OUT}/${n}.jpg`, Buffer.from((await p.evaluate((n) => window.poster(n), n)).split(',')[1], 'base64'));
  else { const e = enc[n] = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '24', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '1150k', '-bufsize', '3M', '-pix_fmt', 'yuv420p', '-g', '72', '-movflags', '+faststart', `${OUT}/${n}.part.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] }), end = new Promise((ok, no) => e.on('close', (c) => c ? no(Error('ffmpeg ' + c)) : ok())); await p.evaluate((n) => window.film(n), n); e.stdin.end(); await end; fs.renameSync(`${OUT}/${n}.part.mp4`, `${OUT}/${n}.mp4`); }
  console.log(mode, n, Math.round((Date.now() - t0) / 1000) + '秒'); await p.close();
}
await b.close(); srv.close();
