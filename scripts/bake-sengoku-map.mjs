#!/usr/bin/env node
/**
 * bake-sengoku-map.mjs — 戦国風雲記の日本地図を、拡大に強い「層」へ分けて焼く。
 *
 * 元の絵（1672×941）は最大拡大で1画素が17px以上に引き伸ばされ、どう補間してもぼやける。
 * そこで絵を ①陸の色 ②海の色 ③形（海岸線までの距離・山らしさ・起伏）に分け、
 * assets/js/sengoku-map-gl.js が画面の解像度で海岸線・尾根・樹冠・田・波を描き足す。
 * 海岸線は「画素」でなく「距離」で持つので、何倍に拡大しても線がにじまない。
 *
 * 元の絵は、頸城平野などが山のまま描かれている。実際の平野の形（sengoku-plains.mjs）を重ねて、足りない平地を足す（海岸線は変えない）。
 *
 *   node scripts/bake-sengoku-map.mjs      （元の地図か平野の形を変えたときだけ実行。続けて relief → hamlets を焼き直す）
 * 依存: playwright ＋ CHROMIUM_PATH（無ければ同梱 Chromium）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { plains, mountsBack } from './sengoku-plains.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets/sengoku/gpt/sengoku-japan-map-user-v2.webp');
const OUT = path.join(ROOT, 'assets/sengoku/map');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage(); page.on('console', m => console.log(m.text()));
const win = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'assets/js/sengoku-lakes.js'), 'utf8'))(win); // もとの絵に無い湖（諏訪湖・浜名湖など）
const lakes = []; for (const o of win.SengokuLakes.LIST) if (o.p) for (let y = Math.floor((o.y - o.ry - 5) * 2); y <= (o.y + o.ry + 5) * 2; y++) for (let x = Math.floor((o.x - o.rx - 5) * 2); x <= (o.x + o.rx + 5) * 2; x++) lakes.push([x, y, +win.SengokuLakes.dist(x / 2, y / 2, [o]).toFixed(3)]);
const flat = Buffer.from(await plains(page)).toString('base64'), hills = Buffer.from(await mountsBack(page)).toString('base64');
const res = await page.evaluate(async ([src, flat, lakes, hills]) => {
  const im = new Image(); im.src = src; await im.decode();
  const W = im.width * 2, H = im.height * 2, N = W * H;
  const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d', { willReadFrequently: true });
  cx.imageSmoothingQuality = 'high'; cx.drawImage(im, 0, 0, W, H);
  const px = cx.getImageData(0, 0, W, H).data;
  const blur = (a, r) => { // 箱ぼかし3回 ≒ ガウス
    let s = a, d = new Float32Array(N); const w = 2 * r + 1;
    for (let k = 0; k < 3; k++) {
      for (let y = 0; y < H; y++) { let t = 0; const o = y * W; for (let i = -r; i <= r; i++) t += s[o + Math.min(W - 1, Math.max(0, i))]; for (let x = 0; x < W; x++) { d[o + x] = t / w; t += s[o + Math.min(W - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } }
      const e = new Float32Array(N);
      for (let x = 0; x < W; x++) { let t = 0; for (let i = -r; i <= r; i++) t += d[Math.min(H - 1, Math.max(0, i)) * W + x]; for (let y = 0; y < H; y++) { e[y * W + x] = t / w; t += d[Math.min(H - 1, y + r + 1) * W + x] - d[Math.max(0, y - r) * W + x]; } }
      s = e;
    }
    return s;
  };
  // 陸らしさ: 海は青が赤を大きく上回る
  let f = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; f[i] = Math.max(-1, Math.min(1, (r + g * 0.35 - b * 0.95 + 6) / 40)); }
  f = blur(f, 1); const raw = f.slice(); // 池などの青い点（下で陸へ直す）の色は陸の色に混ぜない
  // 海の中の1〜2画素の粒（波の光）と、山中の暗い点は消す
  const lab = new Int32Array(N), st = new Int32Array(N); let n = 0;
  for (let i = 0; i < N; i++) if (!lab[i]) {
    n++; const land = f[i] > 0; let sp = 0, q = 0; st[sp++] = i; lab[i] = n; const mem = [];
    while (sp) { const p = st[--sp]; q++; if (q <= 60) mem.push(p); const x = p % W; for (const j of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (j >= 0 && j < N && !lab[j] && (f[j] > 0) === land) { lab[j] = n; st[sp++] = j; } }
    if (q <= 60 && (land ? q < 14 : true)) for (const p of mem) f[p] = land ? -0.2 : 0.2;
  }
  // 元の絵では陸つづきになっている海を細く開ける（元絵の画素で x,y の折れ線と、片側の幅）。関門海峡と、厳島のまわり（大野瀬戸で広島湾を開き、東は江田島との間）
  const CUTS = [[2, [246, 587], [251, 588.4], [256, 588.6], [261, 588]], [1.5, [403, 584], [399.5, 586.8], [394, 589]], [1.7, [406, 584], [410.5, 588], [414.2, 592], [414.6, 596], [411.5, 601.5], [406, 608]]];
  for (const [hw, ...L] of CUTS) { const X = L.map(p => p[0] * 2), Y = L.map(p => p[1] * 2); for (let y = Math.floor(Math.min(...Y)) - 14; y < Math.max(...Y) + 14; y++) for (let x = Math.floor(Math.min(...X)) - 14; x < Math.max(...X) + 14; x++) { let d = 99; for (let k = 1; k < L.length; k++) { const [ax, ay] = L[k - 1], [bx, by] = L[k], u = bx - ax, v = by - ay, t = Math.max(0, Math.min(1, ((x / 2 - ax) * u + (y / 2 - ay) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x / 2 - ax - u * t, y / 2 - ay - v * t)); } if (d > hw + 3) continue; const i = y * W + x; f[i] = Math.min(f[i], Math.max(-1, (d - hw) / 1.5)); } }
  for (const [x, y, d] of lakes) { const i = y * W + x; if (d < 3) f[i] = Math.min(f[i], Math.max(-1, d / 1.5)); }
  // 海岸線までの距離（副画素の精度を f の傾きから持たせる）
  const INF = 1e9;
  const edt = (inside) => {
    const g = new Float32Array(N); for (let i = 0; i < N; i++) g[i] = inside(i) ? INF : 0;
    const line = (get, set, L) => { const v = new Int32Array(L), z = new Float32Array(L + 1); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; const fn = new Float32Array(L); for (let q = 0; q < L; q++) fn[q] = get(q);
      for (let q = 1; q < L; q++) { let s; do { const r = v[k]; s = ((fn[q] + q * q) - (fn[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
      k = 0; for (let q = 0; q < L; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; set(q, d * d + fn[v[k]]); } };
    for (let x = 0; x < W; x++) line(q => g[q * W + x], (q, v) => { g[q * W + x] = v; }, H);
    for (let y = 0; y < H; y++) line(q => g[y * W + q], (q, v) => { g[y * W + q] = v; }, W);
    return g;
  };
  const dl = edt(i => f[i] > 0), ds = edt(i => f[i] <= 0);
  let sdf = new Float32Array(N);
  for (let i = 0; i < N; i++) sdf[i] = f[i] > 0 ? Math.sqrt(dl[i]) - 0.5 : 0.5 - Math.sqrt(ds[i]);
  sdf = blur(sdf, 1);
  // 色を海岸線の向こうへ延ばす（正規化畳み込み）。元絵の海岸の縁取りは使わない
  const spread = (ok, keep) => {
    const out = new Uint8ClampedArray(N * 4), w0 = new Float32Array(N); for (let i = 0; i < N; i++) w0[i] = ok(i) ? 1 : 0;
    const w1 = blur(w0, 3), w2 = blur(w0, 14), w3 = blur(w0, 60);
    for (let c = 0; c < 3; c++) {
      const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = px[i * 4 + c] * w0[i];
      const a1 = blur(a, 3), a2 = blur(a, 14), a3 = blur(a, 60);
      for (let i = 0; i < N; i++) out[i * 4 + c] = keep && w0[i] ? px[i * 4 + c] : w1[i] > 0.05 ? a1[i] / w1[i] : w2[i] > 0.01 ? a2[i] / w2[i] : w3[i] > 1e-4 ? a3[i] / w3[i] : (c === 2 ? 60 : 30);
    }
    for (let i = 0; i < N; i++) out[i * 4 + 3] = 255; return out;
  };
  const bad = new Float32Array(N); for (let i = 0; i < N; i++) bad[i] = sdf[i] > 2.6 && raw[i] < 0.05 ? -1 : 0;
  const clean = blur(bad, 4);
  const land = spread(i => sdf[i] > 2.6 && raw[i] > 0.12 && clean[i] > -0.02, true), sea = spread(i => sdf[i] < -2.2 && raw[i] < 0, false);
  { const o = (1088 * W + 1715) * 4; for (const [x, y, d] of lakes) if (d < 4) for (let c = 0; c < 3; c++) sea[(y * W + x) * 4 + c] = sea[o + c]; } // 足した湖は海から遠く、延ばした海の色が濁る。琵琶湖の水の色にそろえる
  // 山らしさ（緑が濃く暗い）と起伏（明るさの大きなうねり）
  let mt = new Float32Array(N), lum = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = land[i * 4], g = land[i * 4 + 1], b = land[i * 4 + 2]; const l = r * .3 + g * .59 + b * .11; lum[i] = l; mt[i] = Math.max(0, Math.min(1, (g * 1.04 - r) / 26)) * Math.max(0, Math.min(1, (150 - l) / 45)); }
  mt = blur(mt, 3);
  { // 足りない平野を足す。色は近くにある元からの平野の色、縁はでこぼこに
    const b = atob(flat), w2 = W / 2; let q = new Float32Array(N); for (let i = 0; i < N; i++) q[i] = b.charCodeAt((i / W >> 1) * w2 + (i % W >> 1)); q = blur(q, 4);
    let sd = 1583; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const nz = r => { const a = blur(new Float32Array(N).map(() => rnd() - .5), r); let v = 0; for (const x of a) v += x * x; v = Math.sqrt(v / N); return a.map(x => x / v); }, wa = nz(12), wb = nz(4), wob = wa.map((v, i) => v * .11 + wb[i] * .05); // 縁のでこぼこ（大きなうねりと細かいぎざぎざ）
    const near = q.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (sdf[i] < -26 || sdf[i] > 18) continue; const gx = sdf[i + 1] - sdf[i - 1], gy = sdf[i + W] - sdf[i - W], g = Math.hypot(gx, gy) || 1; for (const e of [8, 15]) { const s = e + Math.max(0, -sdf[i]); const X = Math.round(x + gx / g * s), Y = Math.round(y + gy / g * s); if (X > 0 && Y > 0 && X < W && Y < H) near[i] = Math.max(near[i], q[Y * W + X]); } } // 物差しのずれで海ぎわに山の帯が残らないように。海の側へも延ばす（海岸で山らしさが急に変わると、圧縮のにじみで海岸線まで動く）
    q = blur(near, 2); const old = new Float32Array(N), c0 = [0, 1, 2].map(() => new Float32Array(N)); for (let i = 0; i < N; i++) { old[i] = sdf[i] > 4 && mt[i] < .08 ? 1 : 0; for (let c = 0; c < 3; c++) c0[c][i] = old[i] * land[i * 4 + c]; }
    const wn = blur(old, 40), wf = blur(old, 160), cn = c0.map(a => blur(a, 40)), cf = c0.map(a => blur(a, 160)); let added = 0;
    for (let i = 0; i < N; i++) { const t = Math.max(0, Math.min(1, (q[i] + wob[i] - .30) / .26)), w = t * t * (3 - 2 * t) * Math.min(1, mt[i] / .06); if (w <= 0) continue; if (w > .5 && sdf[i] > 0) added++;
      const tone = [0, 1, 2].map(c => (cn[c][i] + cf[c][i] * .15) / (wn[i] + wf[i] * .15 + 1e-6)), l = land[i * 4] * .3 + land[i * 4 + 1] * .59 + land[i * 4 + 2] * .11; for (let c = 0; c < 3; c++) land[i * 4 + c] += ((wf[i] > 1e-4 ? tone[c] : [168, 160, 84][c]) * (.94 + .06 * Math.min(1.6, l / 110)) - land[i * 4 + c]) * w; mt[i] *= 1 - w; lum[i] = land[i * 4] * .3 + land[i * 4 + 1] * .59 + land[i * 4 + 2] * .11; }
    mt = blur(mt, 3); // 段差をなくす（色のにじみで海岸線が動かないように）
    console.log('足した平野', (added / 4 | 0) + '画素');
  }
  { // 平野になってしまった山を戻す（弥彦山・角田山など）。色は近くにある元からの山の色
    const b = atob(hills), w2 = W / 2; let q = new Float32Array(N); for (let i = 0; i < N; i++) q[i] = b.charCodeAt((i / W >> 1) * w2 + (i % W >> 1)) / 255; q = blur(q, 1);
    const old = new Float32Array(N), c0 = [0, 1, 2].map(() => new Float32Array(N)); for (let i = 0; i < N; i++) { old[i] = sdf[i] > 4 && mt[i] > .6 ? 1 : 0; for (let c = 0; c < 3; c++) c0[c][i] = old[i] * land[i * 4 + c]; }
    const wn = blur(old, 50), cn = c0.map(a => blur(a, 50)); let added = 0;
    // もとからの山はさわらない（一様に濃くすると、起伏と色のむらが消える）。足りない所だけ、ふつうの山の濃さまで持ち上げる
    for (let i = 0; i < N; i++) { const t = q[i] * Math.max(0, Math.min(1, (sdf[i] - 1) / 4)) * .78; if (t <= mt[i] || t < .01) continue; const w = (t - mt[i]) / .78; if (mt[i] < .25 && t > .4) added++; if (wn[i] > 1e-4) for (let c = 0; c < 3; c++) land[i * 4 + c] += (cn[c][i] / wn[i] * (.94 + .06 * lum[i] / 110) - land[i * 4 + c]) * w; mt[i] = t; lum[i] = land[i * 4] * .3 + land[i * 4 + 1] * .59 + land[i * 4 + 2] * .11; }
    console.log('戻した山', (added / 4 | 0) + '画素');
  }
  const l1 = blur(lum, 1), l8 = blur(lum, 9);
  const field = new Uint8ClampedArray(N * 4);
  for (let i = 0; i < N; i++) { field[i * 4] = 128 + sdf[i] * 4; field[i * 4 + 1] = mt[i] * 255; field[i * 4 + 2] = 128 + (l1[i] - l8[i]) * 1.6; field[i * 4 + 3] = 255; }
  const enc = async (data, w, h, q) => { const c = new OffscreenCanvas(W, H); c.getContext('2d').putImageData(new ImageData(data, W, H), 0, 0); let o = c; if (w !== W) { o = new OffscreenCanvas(w, h); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); } const b = new Uint8Array(await (await o.convertToBlob({ type: 'image/webp', quality: q })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  return { 'terrain-land.webp': await enc(land, W, H, .9), 'terrain-sea.webp': await enc(sea, W / 4, H / 4 | 0, .95), 'terrain-field.webp': await enc(field, W, H, .95) };
}, ['data:image/webp;base64,' + fs.readFileSync(SRC).toString('base64'), flat, lakes, hills]);
await browser.close();
fs.mkdirSync(OUT, { recursive: true });
for (const [n, b] of Object.entries(res)) { const buf = Buffer.from(b, 'base64'); fs.writeFileSync(path.join(OUT, n), buf); console.log(n, (buf.length / 1024 | 0) + 'KB'); }
