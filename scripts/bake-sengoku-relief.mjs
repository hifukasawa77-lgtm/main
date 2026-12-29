#!/usr/bin/env node
/**
 * bake-sengoku-relief.mjs — 山の起伏（谷と尾根のひだ）を計算して焼く。
 *
 * 模様を散らすのではなく、雨が土地を削る計算（流域の広さと勾配で削れる量が決まる式）を回す。
 * 海と、地図に描かれている川を低い所として固定するので、支谷は必ずその川へ集まる。
 * 出力 assets/sengoku/map/terrain-relief.webp … R=北西からの光の当たり方, G=谷筋, B=高さ
 *
 *   node scripts/bake-sengoku-relief.mjs   （terrain-field.webp か川を変えたときだけ実行）
 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'assets/sengoku/map');
const win = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'assets/js/sengoku-map-network.js'), 'utf8'))(win); const rivers = win.SENGOKU_NETWORK.rivers.map(r => ({ w: r.w, p: r.p }));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), page = await browser.newPage();
const px = await page.evaluate(async b => { const im = new Image(); im.src = b; await im.decode(); const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data; let s = ''; for (let i = 0; i < d.length; i += 4) s += String.fromCharCode(d[i], d[i + 1]); return { W: im.width, H: im.height, s: btoa(s) }; }, 'data:image/webp;base64,' + fs.readFileSync(path.join(DIR, 'terrain-field.webp')).toString('base64'));
const { W, H } = px, N = W * H, raw = Buffer.from(px.s, 'base64');
let seed = 1560; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const blur = (a, r) => { let s = a; const w = 2 * r + 1; for (let k = 0; k < 3; k++) { const d = new Float32Array(N), e = new Float32Array(N); for (let y = 0; y < H; y++) { const o = y * W; let t = 0; for (let i = -r; i <= r; i++) t += s[o + Math.min(W - 1, Math.max(0, i))]; for (let x = 0; x < W; x++) { d[o + x] = t / w; t += s[o + Math.min(W - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } } for (let x = 0; x < W; x++) { let t = 0; for (let i = -r; i <= r; i++) t += d[Math.min(H - 1, Math.max(0, i)) * W + x]; for (let y = 0; y < H; y++) { e[y * W + x] = t / w; t += d[Math.min(H - 1, y + r + 1) * W + x] - d[Math.max(0, y - r) * W + x]; } } s = e; } return s; };
const land = new Uint8Array(N), base = new Uint8Array(N); let up = new Float32Array(N);
for (let i = 0; i < N; i++) { land[i] = raw[i * 2] > 128 ? 1 : 0; up[i] = land[i] ? Math.min(1, raw[i * 2 + 1] / 255 * 1.15) : 0; if (!land[i]) base[i] = 1; }
for (let i = 0; i < W; i++) base[i] = base[N - 1 - i] = 1; for (let y = 0; y < H; y++) base[y * W] = base[y * W + W - 1] = 1;
// 川は低い所として固定（上流ほど高くなるよう、川に沿って流す）
const riv = new Uint8Array(N); for (const r of rivers) for (let i = 1; i < r.p.length; i++) { const [a, b] = r.p[i - 1], [c, d] = r.p[i], n = Math.ceil(Math.hypot(c - a, d - b) * 4) + 1; for (let k = 0; k <= n; k++) { const x = Math.round((a + (c - a) * k / n) * 2), y = Math.round((b + (d - b) * k / n) * 2); if (x > 0 && y > 0 && x < W - 1 && y < H - 1) riv[y * W + x] = 1; } }
const mt = blur(up, 5), big = blur(up, 26), noise = Float32Array.from({ length: N }, rnd), n1 = blur(noise, 3), n2 = blur(noise, 12);
const U = new Float32Array(N); for (let i = 0; i < N; i++) U[i] = land[i] ? (.012 + mt[i] * (.45 + .75 * big[i])) * Math.max(.35, 1 + (n1[i] - .5) * 3 + (n2[i] - .5) * 9) : 0;
const cells = []; for (let i = 0; i < N; i++) if (!base[i]) cells.push(i);
let h = new Float32Array(N); for (let i = 0; i < N; i++) h[i] = base[i] ? 0 : U[i] * 6 + rnd() * .6 + n1[i] * 2;
const jit = Float32Array.from({ length: N * 8 }, () => .55 + rnd() * .9), hard = new Float32Array(N); for (let i = 0; i < N; i++) hard[i] = Math.max(.25, 1 + (n1[i] - .5) * 7 + (noise[i] - .5) * .9); // 岩のかたさのむら。方眼に沿った筋を崩す
const DX = [-1, 1, 0, 0, -1, 1, -1, 1], DY = [0, 0, -1, 1, -1, -1, 1, 1], OFF = DX.map((d, k) => d + DY[k] * W), LEN = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
const rec = new Int32Array(N), rl = new Float32Array(N), order = new Int32Array(N), area = new Float32Array(N), seen = new Uint8Array(N);
// 窪地を埋めながら海から登る順に並べる（Priority-Flood）。各マスは、来た方の隣へ水を流す
const hk = new Float32Array(N), hi = new Int32Array(N);
function route() {
  let n = 0, m = 0; seen.fill(0);
  const push = (i, k) => { let c = n++; while (c > 0) { const p = (c - 1) >> 1; if (hk[p] <= k) break; hk[c] = hk[p]; hi[c] = hi[p]; c = p; } hk[c] = k; hi[c] = i; };
  const pop = () => { const r = hi[0], k = hk[--n], v = hi[n]; let c = 0; for (;;) { let q = c * 2 + 1; if (q >= n) break; if (q + 1 < n && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; hk[c] = hk[q]; hi[c] = hi[q]; c = q; } hk[c] = k; hi[c] = v; return r; };
  for (let i = 0; i < N; i++) if (base[i]) { seen[i] = 1; rec[i] = i; const x = i % W, y = i / W | 0; let e = false; if (x && y && x < W - 1 && y < H - 1) for (const o of OFF) if (!base[i + o]) { e = true; break; } if (e) push(i, 0); }
  while (n) { const i = pop(); if (!base[i]) order[m++] = i; const x = i % W, y = i / W | 0; if (!x || !y || x === W - 1 || y === H - 1) continue; for (let k = 0; k < 8; k++) { const j = i + OFF[k]; if (seen[j]) continue; seen[j] = 1; if (h[j] <= h[i]) h[j] = h[i] + 1e-3; rec[j] = i; rl[j] = LEN[k]; push(j, riv[j] ? h[i] + (h[j] - h[i]) * .02 : h[j]); } }
  // 埋め終えてから、いちばん急な下りへ付け替える（川は来た方へ流したまま）
  for (let q = 0; q < m; q++) { const i = order[q]; if (riv[i]) continue; let best = 0; for (let k = 0; k < 8; k++) { const j = i + OFF[k], s = (h[i] - h[j]) / LEN[k] * jit[i * 8 + k]; if (s > best) { best = s; rec[i] = j; rl[i] = LEN[k]; } } }
  return m;
}
const STEPS = 60, DT = 1.0, KF = .55, ME = .45, sorted = new Int32Array(N);
for (let s = 0; s < STEPS; s++) {
  const m = route();
  // 高い順に流域を足し、低い順に削る（陰解法。時間刻みを大きくしても暴れない）
  const idx = order.subarray(0, m), key = h; sorted.set(idx); const L = sorted.subarray(0, m); L.sort((a, b) => key[a] - key[b]);
  area.fill(1); for (let q = m - 1; q >= 0; q--) { const i = L[q]; area[rec[i]] += area[i]; }
  for (let q = 0; q < m; q++) { const i = L[q], f = KF * hard[i] * (riv[i] ? 4 : 1) * DT * Math.pow(area[i], ME) / rl[i]; h[i] = Math.max(0, (h[i] + U[i] * DT * 3 + f * h[rec[i]]) / (1 + f)); }
  // 斜面のくずれ（ひだの角を少し丸める）
  if (s < STEPS - 1) for (let r = 0; r < 1; r++) { const g = Float32Array.from(h); for (const i of cells) h[i] = g[i] + .09 * (g[i - 1] + g[i + 1] + g[i - W] + g[i + W] - 4 * g[i]); }
  if (s % 10 === 9) console.log('step', s + 1, 'max', h.reduce((a, b) => Math.max(a, b), 0).toFixed(1));
}
if (process.env.RELIEF_RAW) fs.writeFileSync(process.env.RELIEF_RAW, Buffer.concat([Buffer.from(h.buffer), Buffer.from(area.buffer)]));
// 光と谷筋
const hs = h.slice(), one = blur(h, 1), out = Buffer.alloc(N * 3); let hmax = 0; { const v = cells.filter((_, k) => k % 50 === 0).map(i => h[i]).sort((a, b) => a - b); hmax = v[Math.floor(v.length * .995)]; }
for (let i = 0; i < N; i++) hs[i] = h[i] * .55 + one[i] * .45;
const cv = blur(h, 3), lit = new Float32Array(N), val = new Float32Array(N);
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x, gx = (hs[i + 1] - hs[i - 1]) / 2, gy = (hs[i + W] - hs[i - W]) / 2, z = 1.6, l = Math.hypot(gx, gy, z); lit[i] = land[i] ? (gx * .56 + gy * .56 + z * .61) / l - .61 : 0; // 北西の光
  val[i] = land[i] ? Math.min(1, Math.max(0, (cv[i] - h[i]) / (hmax * .035))) * Math.min(1, Math.max(0, (Math.log2(area[i]) - 4) / 6)) : 0;
}
// 落ち影（北西の低い日ざしを山が遮る）と、谷の奥ほど空が見えない暗がり
const wide = blur(h, 9), sun = new Float32Array(N); for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) { const i = y * W + x; sun[i] = Math.max(h[i], sun[i - W - 1] - 1.05, h[i - W - 1] - 1.05); } // sun=影の天井の高さ
const cast = new Float32Array(N); for (let i = 0; i < N; i++) cast[i] = land[i] ? -.30 * Math.min(1, Math.max(0, (sun[i] - h[i]) / 5)) - .30 * Math.min(1, Math.max(0, (wide[i] - h[i]) / (hmax * .16))) + .12 * Math.min(1, Math.max(0, (h[i] - wide[i]) / (hmax * .16))) : 0; const cs = blur(cast, 1); for (let i = 0; i < N; i++) lit[i] += cs[i];
const soft = a => { const o = a.slice(); for (let i = W; i < N - W; i++) o[i] = a[i] * .36 + (a[i - 1] + a[i + 1] + a[i - W] + a[i + W]) * .11 + (a[i - W - 1] + a[i - W + 1] + a[i + W - 1] + a[i + W + 1]) * .05; return o; }, L1 = soft(lit), V1 = soft(val);
for (let i = 0; i < N; i++) { out[i * 3] = Math.max(0, Math.min(255, 128 + L1[i] * 135)); out[i * 3 + 1] = Math.min(255, V1[i] * 330); out[i * 3 + 2] = Math.min(255, one[i] / hmax * 255); }
for (let i = 0; i < N; i++) if (!land[i]) { out[i * 3] = 128; out[i * 3 + 1] = 0; out[i * 3 + 2] = 0; }
const b64 = await page.evaluate(async ([s, W, H, q]) => { const b = atob(s), d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { d[i * 4] = b.charCodeAt(i * 3); d[i * 4 + 1] = b.charCodeAt(i * 3 + 1); d[i * 4 + 2] = b.charCodeAt(i * 3 + 2); d[i * 4 + 3] = 255; } const c = new OffscreenCanvas(W, H); c.getContext('2d').putImageData(new ImageData(d, W, H), 0, 0); const B = await c.convertToBlob({ type: 'image/webp', quality: q }), u = new Uint8Array(await B.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); }, [out.toString('base64'), W, H, .84]);
await browser.close(); const buf = Buffer.from(b64, 'base64'); fs.writeFileSync(path.join(DIR, 'terrain-relief.webp'), buf); console.log('terrain-relief.webp', (buf.length / 1024 | 0) + 'KB', 'hmax', hmax.toFixed(1));
