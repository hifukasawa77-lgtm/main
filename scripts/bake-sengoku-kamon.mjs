#!/usr/bin/env node
/* 戦国風雲記の家紋のうち、図形で正しく描けるものを焼く（黒地に金。1枚1家・512×512）。
     node scripts/bake-sengoku-kamon.mjs [家のid ...]
   書き出し先: assets/sengoku/gpt/kamon/kamon-<id>.webp。sengoku.html の CUSTOM_KAMON_SLOT と ASSETS に1行ずつ足して使う。
   図は中心を原点・半径1の円の中で考える（地図では円で切り抜くので、.92 より外へ描かない）。 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/* 丸に二つ引両（足利二つ引）。輪の内側を、同じ太さの横線2本で割る */
const KAMON = {
  imagawa: `ring(.86,.13); clip(.80); bar(-.27,.25); bar(.27,.25);`,
};
const want = process.argv.slice(2), ids = Object.keys(KAMON).filter(k => !want.length || want.includes(k));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), p = await b.newPage();
for (const id of ids) {
  const d = await p.evaluate(code => {
    const N = 512, R = N * .47, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, m = mk(), x = m.getContext('2d'); x.translate(N / 2, N / 2); x.scale(R, R); x.fillStyle = x.strokeStyle = '#fff';
    const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r - w / 2, 0, 7); x.stroke(); }, clip = r => { x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip(); }, bar = (y, h) => x.fillRect(-1, y - h / 2, 2, h);
    new Function('x', 'ring', 'clip', 'bar', code)(x, ring, clip, bar);
    const o = mk(), g = o.getContext('2d'); const bg = g.createRadialGradient(N * .4, N * .35, 10, N / 2, N / 2, N * .7); bg.addColorStop(0, '#1d1c1b'); bg.addColorStop(1, '#0b0a0a'); g.fillStyle = bg; g.fillRect(0, 0, N, N);
    const tint = f => { const c = mk(), y = c.getContext('2d'); y.drawImage(m, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = f(y); y.fillRect(0, 0, N, N); return c; };
    g.drawImage(tint(() => 'rgba(0,0,0,.8)'), 4, 6); g.drawImage(tint(() => '#f6dc8e'), -1.5, -2); g.drawImage(tint(() => '#6f4c12'), 1.5, 2); // 影・光の縁・陰の縁
    g.drawImage(tint(y => { const l = y.createLinearGradient(0, 0, N * .7, N); l.addColorStop(0, '#e3bb57'); l.addColorStop(.5, '#cb9c38'); l.addColorStop(1, '#a87a24'); return l; }), 0, 0);
    return o.toDataURL('image/webp', .92);
  }, KAMON[id]);
  const f = path.join(ROOT, 'assets/sengoku/gpt/kamon/kamon-' + id + '.webp'); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log(path.relative(ROOT, f), (fs.statSync(f).size / 1024).toFixed(1) + 'KB');
}
await b.close();
