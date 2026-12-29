// 光線計算のざらつきを、形と模様の境目を残したまま消す（分散つき à-trous）。
// 模様（albedo）で割って明るさだけをならし、最後に掛け戻すので、印刷の細部はぼけない。
const FLOOR = .06;

export function denoise(color, half, albedo, shape, w, h, passes = 4) {
  const n = w * h; let light = new Float32Array(n * 3), next = new Float32Array(n * 3); const lum = new Float32Array(n), raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let a = 0, b = 0;
    for (let c = 0; c < 3; c++) { const k = 1 / (albedo[i * 4 + c] + FLOOR), v = color[i * 4 + c] * k, first = half[i * 4 + c] * k; light[i * 3 + c] = v; a += v / 3; b += first / 3; }
    raw[i] = (a - b) * (a - b); // 前半と全体の差の2乗 ＝ 全体の平均の分散の見積もり
  }
  // 分散は1画素だけでは当てにならないので、縦横7画素でならす
  let variance = box(raw, w, h, 3);
  const kernel = [1 / 16, 1 / 4, 3 / 8, 1 / 4, 1 / 16];
  for (let pass = 0; pass < passes; pass++) {
    const step = 1 << pass, spread = new Float32Array(n);
    for (let i = 0; i < n; i++) lum[i] = (light[i * 3] + light[i * 3 + 1] + light[i * 3 + 2]) / 3;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const inv = 1 / (3.2 * Math.sqrt(variance[i]) + .004 + lum[i] * .012), nx = shape[i * 4], ny = shape[i * 4 + 1], nz = shape[i * 4 + 2], z = shape[i * 4 + 3];
      let sr = 0, sg = 0, sb = 0, sw = 0, sv = 0;
      for (let dy = -2; dy <= 2; dy++) { const yy = y + dy * step; if (yy < 0 || yy >= h) continue;
        for (let dx = -2; dx <= 2; dx++) { const xx = x + dx * step; if (xx < 0 || xx >= w) continue;
          const j = yy * w + xx, e = Math.abs(nx - shape[j * 4]) + Math.abs(ny - shape[j * 4 + 1]) + Math.abs(nz - shape[j * 4 + 2]), dz = Math.abs(z - shape[j * 4 + 3]);
          const q = e * 9 + dz * .7 + Math.abs(lum[i] - lum[j]) * inv; if (q > 7) continue;
          const k = kernel[dx + 2] * kernel[dy + 2] * Math.exp(-q); sr += light[j * 3] * k; sg += light[j * 3 + 1] * k; sb += light[j * 3 + 2] * k; sw += k; sv += variance[j] * k * k; } }
      next[i * 3] = sr / sw; next[i * 3 + 1] = sg / sw; next[i * 3 + 2] = sb / sw; spread[i] = sv / (sw * sw);
    }
    [light, next] = [next, light]; variance = spread;
  }
  despeckle(light, w, h);
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[i * 4 + c] = light[i * 3 + c] * (albedo[i * 4 + c] + FLOOR);
  return out;
}

export function box(source, w, h, radius) {
  const temp = new Float32Array(source.length), out = new Float32Array(source.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, k = 0; for (let d = -radius; d <= radius; d++) if (x + d >= 0 && x + d < w) { s += source[y * w + x + d]; k++; } temp[y * w + x] = s / k; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, k = 0; for (let d = -radius; d <= radius; d++) if (y + d >= 0 && y + d < h) { s += temp[(y + d) * w + x]; k++; } out[y * w + x] = s / k; }
  return out;
}

/** 物の縁に残る1画素だけの白い点・黒い点を、周り8画素の明るさの幅に収める。 */
function despeckle(light, w, h) {
  const lum = new Float32Array(w * h); for (let i = 0; i < lum.length; i++) lum[i] = light[i * 3] + light[i * 3 + 1] + light[i * 3 + 2];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = lum[i], ring = [lum[i - w - 1], lum[i - w], lum[i - w + 1], lum[i - 1], lum[i + 1], lum[i + w - 1], lum[i + w], lum[i + w + 1]].sort((a, b) => a - b);
    const low = ring[1], high = ring[6]; if (v >= low && v <= high) continue;
    const k = (v < low ? low : high) / (v || 1e-6); if (v < 1e-6) continue;
    for (let c = 0; c < 3; c++) light[i * 3 + c] *= k;
  }
}
