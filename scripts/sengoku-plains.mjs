/* 実際の平野の形を、戦国の絵地図（1672×941）の画素で返す。
   元は、公開の標高データから焼いた太平風雲記の地図（assets/taihei/map/l1-*.webp。平らで低い土地は黄土色）。
   太平の投影の式（scripts/build-taihei-map.py の to_px）と、戦国の物差し（sengoku-geo.mjs の geoToPx）を突き合わせて写すので、新しい取得物は要らない。 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { geoToPx, castleGeo, SHIFT } from './sengoku-geo.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const W = 1672, H = 941, TW = 4096, TH = 2304;
const ROT = 24 * Math.PI / 180, KX = Math.cos(36.35 * Math.PI / 180), SPAN = 15.3;
export const taiheiPx = (lon, lat) => { const x = (lon - 135.85) * KX, y = lat - 36.35, rx = x * Math.cos(ROT) + y * Math.sin(ROT), ry = -x * Math.sin(ROT) + y * Math.cos(ROT), s = TW / SPAN; return [(rx - .05) * s + TW / 2, (-ry + .05) * s + TH / 2]; };
/* 絵地図の画素 → 経緯度（物差しを逆にたどる） */
export function pxToGeo() {
  const seeds = []; for (let lo = 128.5; lo <= 142.6; lo += .25) for (let la = 30.5; la <= 42; la += .25) seeds.push([...geoToPx(lo, la), lo, la]);
  return (x, y, near) => { let lo, la; if (near) [lo, la] = near; else { let b = 1e9; for (const s of seeds) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2; if (d < b) { b = d; lo = s[2]; la = s[3]; } } }
    for (let k = 0; k < 8; k++) { const p = geoToPx(lo, la), e = 1e-3, a = geoToPx(lo + e, la), b = geoToPx(lo, la + e), A = (a[0] - p[0]) / e, B = (b[0] - p[0]) / e, C = (a[1] - p[1]) / e, D = (b[1] - p[1]) / e, q = A * D - B * C || 1e-6, dx = x - p[0], dy = y - p[1]; if (dx * dx + dy * dy < 1e-4) break; lo += Math.max(-.3, Math.min(.3, (dx * D - dy * B) / q)); la += Math.max(-.3, Math.min(.3, (dy * A - dx * C) / q)); } return [lo, la]; };
}
/* page: 画像を開くための playwright のページ。戻り値 0〜255（平野らしさ） */
export async function realPlain(page) {
  const tiles = []; for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) tiles.push([x, y, 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, `assets/taihei/map/l1-${x}-${y}.webp`)).toString('base64')]);
  const inv = pxToGeo(), ST = 4, gw = Math.ceil(W / ST) + 1, gh = Math.ceil(H / ST) + 1, map = []; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const g = inv(i * ST, j * ST); const t = taiheiPx(...g); map.push(+t[0].toFixed(2), +t[1].toFixed(2)); }
  const s = await page.evaluate(async ({ tiles, map, W, H, TW, TH, ST, gw }) => {
    const c = new OffscreenCanvas(TW, TH), x = c.getContext('2d', { willReadFrequently: true }); for (const [a, b, u] of tiles) { const i = new Image(); i.src = u; await i.decode(); x.drawImage(i, a * 1024, b * 1024); }
    const d = x.getImageData(0, 0, TW, TH).data, N = TW * TH, P = new Float32Array(N), blur = (a, r) => { for (let k = 0; k < 2; k++) for (const [n, m, sn, sm] of [[TH, TW, TW, 1], [TW, TH, 1, TW]]) { const o = new Float32Array(N); for (let i = 0; i < n; i++) { let t = 0; const at = j => a[i * sn + Math.min(m - 1, Math.max(0, j)) * sm]; for (let j = -r; j <= r; j++) t += at(j); for (let j = 0; j < m; j++) { o[i * sn + j * sm] = t / (2 * r + 1); t += at(j + r + 1) - at(j - r); } } a = o; } return a; };
    const K = new Float32Array(N); for (let i = 0; i < N; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], wet = b > r; K[i] = wet ? 0 : 1; P[i] = wet ? 0 : Math.min(1, Math.max(0, (r / Math.max(1, g) - .90) / .10)) * (r < 215 ? 1 : 0); } // 川と海は数えず、まわりの陸の割合で決める
    const a = blur(P, 5), k = blur(K, 5); let s = ''; for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const gx = X / ST, gy = y / ST, i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, at = q => { const f = (m, n) => map[((j + n) * gw + i + m) * 2 + q]; return (f(0, 0) * (1 - u) + f(1, 0) * u) * (1 - v) + (f(0, 1) * (1 - u) + f(1, 1) * u) * v; }, tx = Math.round(at(0)), ty = Math.round(at(1)); let o = 0; if (tx >= 0 && ty >= 0 && tx < TW && ty < TH) { const q = ty * TW + tx; o = k[q] > .12 ? a[q] / k[q] : 0; } s += String.fromCharCode(Math.round(Math.min(1, o) * 255)); }
    return btoa(s); }, { tiles, map, W, H, TW, TH, ST, gw });
  return new Uint8Array(Buffer.from(s, 'base64'));
}
/* 標高が高い・扇状地があるなどで、上の色分けから漏れる平野と盆地（東経,北緯 の多角形。地形図で見える縁をなぞったもの） */
export const BASINS = {
  頸城平野: [[138.17, 37.175], [138.25, 37.20], [138.33, 37.245], [138.40, 37.30], [138.44, 37.25], [138.43, 37.16], [138.42, 37.08], [138.37, 37.03], [138.30, 36.99], [138.25, 36.95], [138.21, 36.96], [138.20, 37.04], [138.19, 37.11]],
  会津盆地: [[139.80, 37.44], [139.81, 37.58], [139.84, 37.70], [139.90, 37.70], [139.95, 37.58], [139.97, 37.47], [139.90, 37.41]],
  米沢盆地: [[140.03, 37.87], [140.04, 37.98], [140.10, 38.08], [140.18, 38.06], [140.17, 37.95], [140.14, 37.87]],
  山形盆地: [[140.26, 38.20], [140.25, 38.35], [140.33, 38.50], [140.40, 38.49], [140.40, 38.33], [140.37, 38.19]],
  新庄盆地: [[140.25, 38.68], [140.24, 38.80], [140.32, 38.86], [140.37, 38.77], [140.33, 38.68]],
  松本盆地: [[137.90, 36.08], [137.84, 36.22], [137.83, 36.42], [137.86, 36.50], [137.90, 36.38], [137.98, 36.25], [138.01, 36.12]],
  佐久平: [[138.42, 36.16], [138.39, 36.27], [138.46, 36.33], [138.53, 36.27], [138.50, 36.15]],
  伊那谷: [[137.78, 35.47], [137.88, 35.60], [137.92, 35.80], [137.95, 35.98], [138.00, 35.97], [137.98, 35.78], [137.94, 35.58], [137.84, 35.44]],
  郡山盆地: [[140.32, 37.30], [140.32, 37.52], [140.39, 37.53], [140.42, 37.40], [140.40, 37.28]],
  上野盆地: [[136.08, 34.72], [136.09, 34.81], [136.18, 34.83], [136.23, 34.76], [136.17, 34.70]],
  人吉盆地: [[130.70, 32.19], [130.78, 32.27], [130.95, 32.29], [131.00, 32.24], [130.85, 32.18]],
  都城盆地: [[130.99, 31.68], [131.00, 31.83], [131.09, 31.88], [131.14, 31.78], [131.10, 31.66]] };
/* 城のある小さな盆地と平野。1kmほどのます目では縁の山と混ざって平らに見えない */
export const SMALL = {
  善光寺平: [[138.12, 36.55], [138.11, 36.63], [138.17, 36.69], [138.27, 36.76], [138.34, 36.77], [138.33, 36.70], [138.27, 36.63], [138.23, 36.57], [138.21, 36.53], [138.15, 36.50], [138.11, 36.51]],
  静岡平野: [[138.34, 34.93], [138.34, 35.01], [138.40, 35.02], [138.46, 35.03], [138.50, 35.01], [138.46, 34.98], [138.42, 34.93]],
  山口盆地: [[131.40, 34.10], [131.42, 34.19], [131.47, 34.23], [131.53, 34.22], [131.53, 34.15], [131.47, 34.10], [131.42, 34.07]],
  亀岡盆地: [[135.52, 34.98], [135.51, 35.04], [135.53, 35.09], [135.57, 35.08], [135.61, 35.03], [135.61, 34.98]],
  津山盆地: [[133.92, 35.03], [133.92, 35.09], [134.02, 35.10], [134.08, 35.08], [134.07, 35.03], [134.00, 35.02]],
  白石盆地: [[140.56, 37.95], [140.57, 38.04], [140.62, 38.08], [140.68, 38.05], [140.67, 37.96]],
  中村平野: [[132.90, 32.95], [132.90, 33.01], [132.94, 33.03], [132.99, 33.01], [132.97, 32.95]],
  鳥取平野: [[134.13, 35.45], [134.13, 35.53], [134.23, 35.54], [134.26, 35.50], [134.24, 35.43], [134.20, 35.40]],
  横手盆地: [[140.48, 39.18], [140.45, 39.35], [140.45, 39.52], [140.52, 39.58], [140.60, 39.45], [140.60, 39.30], [140.57, 39.18]],
  松山平野: [[132.70, 33.80], [132.71, 33.88], [132.78, 33.89], [132.83, 33.86], [132.84, 33.79], [132.76, 33.76]],
  出水平野: [[130.28, 32.06], [130.31, 32.13], [130.38, 32.12], [130.40, 32.06], [130.34, 32.04]],
  大村: [[129.92, 32.88], [129.92, 32.96], [129.98, 32.95], [129.99, 32.88]],
  館山平野: [[139.82, 34.94], [139.82, 35.02], [139.88, 35.05], [139.95, 35.03], [139.96, 34.97], [139.88, 34.93]],
  常陸太田: [[140.48, 36.48], [140.48, 36.55], [140.52, 36.58], [140.56, 36.55], [140.57, 36.48]] };
/* 低い丘が続くだけで、平野とは呼ばない所（中心と半径。度） */
export const HILLS = [['能登の丘', 137.05, 37.33, .34, .17], ['志摩の丘', 136.83, 34.28, .2, .13], ['国東', 131.6, 33.62, .2, .16], ['長崎', 129.8, 32.95, .3, .35], ['対馬・壱岐', 129.5, 34.1, .5, .6]];
/* もとの絵では平野になっているが、実際には山のある所を戻す（弥彦山・恐山・和泉山脈・福智山地など。2027-01-01 深澤指示）。
   標高から測ったけわしさ（sengoku-rough.webp）が元で、全国に効く。MOUNTS（東経,北緯 の多角形）の中だけは、低い丘まで戻す */
export const MOUNTS = {
  弥彦山地と西山丘陵: [[138.60, 37.36], [138.60, 37.50], [138.74, 37.68], [138.76, 37.83], [138.87, 37.83], [138.90, 37.74], [138.86, 37.60], [138.83, 37.47], [138.76, 37.36]],
  東山丘陵: [[138.89, 37.40], [138.93, 37.53], [139.00, 37.62], [139.08, 37.72], [139.20, 37.72], [139.24, 37.55], [139.10, 37.40]] };
/* 山を戻さない所。谷が狭く、見せるために実際より広く描いている信濃・甲斐の盆地と、頸城平野 */
export const KEEP_FLAT = {
  信濃と甲斐: [[137.70, 35.40], [137.70, 36.60], [138.05, 36.88], [138.45, 36.88], [138.62, 36.30], [138.80, 35.72], [138.70, 35.50], [138.20, 35.48]],
  頸城: [[138.13, 36.90], [138.13, 37.22], [138.40, 37.33], [138.47, 37.20], [138.46, 36.95]] };
const cross = (P, x, y) => { let on = false, d = 1e9; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const [ax, ay] = P[a], [bx, by] = P[b]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) on = !on; const u = bx - ax, v = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * u + (y - ay) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - ax - u * t, y - ay - v * t)); } return on ? d : -d; };
const ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/* 山を戻す強さ（0〜255） */
export async function mountsBack(page) {
  const R = await gray(page, 'scripts/sengoku-rough.webp'), F = await realFlat(page), M = new Uint8Array(W * H), px = o => Object.values(o).map(p => p.map(([a, b]) => geoToPx(a, b))), up = px(MOUNTS), keep = [...px(KEEP_FLAT), ...px(BASINS), ...px(SMALL)];
  const flat = fs.readFileSync(path.join(ROOT, 'siro_ichi.csv'), 'utf8').split(/\r?\n/).slice(1).map(l => l.split(',')).filter(c => castleGeo[c[0]] && /^(平城|館)$/.test((c[14] || '').trim())).flatMap(c => [geoToPx(...castleGeo[c[0]]).map((v, i) => v + (SHIFT[c[0]] || [0, 0])[i]), [+c[11] * 1.2947 - 9.8, +c[12] * 1.2947 - 114.3]]); // 平城と館は平地に建つ。そのまわりは平らなまま（実際の位置と、海をよけるなどして地図に描く位置＝CSVの X,Y の両方）
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, r = R[i] * 2; if (r < 60) continue;
    let w = ramp(r, 130, 250) * (1 - ramp(F[i] / 255, .3, .55)); for (const p of up) { const d = cross(p, x, y); if (d > 0) w = Math.max(w, ramp(r, 60, 170) * Math.min(1, d / 3)); } if (w < .01) continue;
    for (const p of keep) { const d = cross(p, x, y); if (d > -3) w *= Math.min(1, Math.max(0, -d / 3)); } for (const c of flat) w *= ramp(Math.hypot(x - c[0], y - c[1]), 4, 8); M[i] = Math.round(255 * w); }
  return M;
}
async function gray(page, f) {
  const s = await page.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data; let s = ''; for (let k = 0; k < d.length; k += 4) s += String.fromCharCode(d[k]); return btoa(s); }, 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, f)).toString('base64'));
  return new Uint8Array(Buffer.from(s, 'base64'));
}
/* 実際の標高から測った、平らな土地の割合（0〜255）。scripts/bake-sengoku-flat.py が焼く */
export const realFlat = page => gray(page, 'scripts/sengoku-flat.webp');
/* 地図へ足す平野（0〜255）。小さな点は捨て、縁はなだらかに */
export async function plains(page) {
  const R = await realPlain(page), inv = pxToGeo(), poly = Object.values(BASINS).map(p => p.map(([a, b]) => geoToPx(a, b))), M = new Uint8Array(W * H);
  const hill = HILLS.map(([, lo, la, a, b]) => { const c = geoToPx(lo, la), e = geoToPx(lo + a, la), n = geoToPx(lo, la + b); return [c[0], c[1], Math.hypot(e[0] - c[0], e[1] - c[1]), Math.hypot(n[0] - c[0], n[1] - c[1])]; });
  for (let i = 0; i < W * H; i++) { const x = i % W, y = i / W | 0; if (R[i] > 128 && !hill.some(h => ((x - h[0]) / h[2]) ** 2 + ((y - h[1]) / h[3]) ** 2 < 1)) M[i] = 1; for (const p of poly) { let on = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][1] > y !== p[b][1] > y && x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) on = !on; if (on) M[i] = 1; } }
  const seen = new Uint8Array(W * H); for (let s = 0; s < W * H; s++) if (M[s] && !seen[s]) { const q = [s]; seen[s] = 1; for (let k = 0; k < q.length; k++) for (const d of [1, -1, W, -W]) { const j = q[k] + d; if (j >= 0 && j < W * H && M[j] && !seen[j]) { seen[j] = 1; q.push(j); } } if (q.length < 45) for (const j of q) M[j] = 0; }
  // 実際の標高から測った平地（bake-sengoku-flat.py）を足す。上の色分けは低い平野しか拾えず、福島の中通り・善光寺平の東・駿府などが山のままだった
  const F = await realFlat(page), B = new Uint8Array(W * H), S = new Uint8Array(W * H), at = i => F[i] > 128 && !hill.some(h => ((i % W - h[0]) / h[2]) ** 2 + (((i / W | 0) - h[1]) / h[3]) ** 2 < 1) ? 1 : 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) n += at((y + b) * W + x + a); B[y * W + x] = n > 4 || M[y * W + x] ? 1 : 0; }
  for (let s = 0; s < W * H; s++) if (B[s] && !S[s]) { const q = [s]; S[s] = 1; for (let k = 0; k < q.length; k++) for (const d of [1, -1, W, -W]) { const j = q[k] + d; if (j >= 0 && j < W * H && B[j] && !S[j]) { S[j] = 1; q.push(j); } } if (q.length >= 25) for (const j of q) M[j] = 1; } // 山あいの点々は足さない
  const small = Object.values(SMALL).map(p => p.map(([a, b]) => geoToPx(a, b))); for (let i = 0; i < W * H; i++) { const x = i % W, y = i / W | 0; for (const p of small) { let on = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][1] > y !== p[b][1] > y && x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) on = !on; if (on) M[i] = 1; } }
  return M;
}
