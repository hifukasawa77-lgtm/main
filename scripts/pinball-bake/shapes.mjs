// 焼き込み用の立体の輪郭。当たり判定（engine.mjs の座標）から組み立てる。
import { POSTS, SLINGS } from '../../assets/pinball/engine.mjs';

export const ORG = [-20, -20];
export const SIZE = [528, 744];
const FPX = 2;

const ARC = [[28, 509], [28, 160], [39, 108], [74, 65], [138, 36], [225, 25], [330, 35], [410, 63], [451, 101], [467, 145], [467, 688]];

/** 折れ線の角を、当たり判定から 2 単位以上離れない範囲で丸める。 */
function soften(points) {
  const turn = points.map((p, i) => {
    if (!i || i === points.length - 1) return 0;
    const [ax, ay] = points[i - 1], [bx, by] = points[i + 1];
    const a = Math.atan2(p[1] - ay, p[0] - ax), b = Math.atan2(by - p[1], bx - p[0]);
    return Math.atan2(Math.sin(b - a), Math.cos(b - a));
  });
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1], length = Math.hypot(bx - ax, by - ay);
    const sag = length > 200 ? 0 : Math.max(-2, Math.min(2, length * (turn[i] + turn[i + 1]) / 2 / 8 * .62));
    const nx = (by - ay) / length, ny = -(bx - ax) / length;
    for (let k = 0; k < 10; k++) { const t = k / 10, bulge = 4 * sag * t * (1 - t); out.push([ax + (bx - ax) * t + nx * bulge, ay + (by - ay) * t + ny * bulge]); }
  }
  out.push(points.at(-1));
  return out;
}

const WALL = soften(ARC);
const GUIDE_L = [[28, 509], [63, 554], [152, 604]];
const GUIDE_R = [[431, 491], [401, 548], [327, 604]];
const PIVOTS = [[153, 607], [327, 607]];
const PLAY = [...WALL, [431, 688], [431, 491], [401, 548], [327, 604], [334, 624], [352, 650], [372, 740], [108, 740], [128, 650], [146, 624], [152, 604], [63, 554]];
export const APRON = [[40, 544], [62, 570], [132, 609], [140, 632], [164, 661], [316, 661], [338, 632], [347, 611], [406, 566], [424, 534], [424, 716], [4, 716], [4, 590], [40, 590]];

export function slingPlate(index) {
  const [x1, y1, x2, y2] = SLINGS[index], s = index ? -1 : 1;
  return [[x1 - 3 * s, y1 + 3], [x2 - 6 * s, y2 + 1], [x1 - 19 * s, y1 + 45]];
}

/** 外枠の上に並ぶ電球（照明）。z=20 */
export const BULBS = [
  ...[186, 250, 314, 378, 442, 500].map(y => [14, y]), [20, 122], [70, 46], [122, 24], [176, 11], [230, 6], [284, 9], [338, 17], [394, 38],
  ...[118, 186, 254, 322, 390, 458, 526, 594].map(y => [478, y]), [30, 528], [68, 571], [106, 592], [366, 588], [400, 563], [423, 520]
];
export const SCREWS = [[14, 218], [14, 346], [14, 470], [100, 12], [204, 4], [312, 4], [420, 12], [478, 88], [478, 220], [478, 356], [478, 492], [478, 628], [16, 606], [16, 700], [128, 668], [340, 668], [416, 700], [416, 600], [54, 598], [449, 697]];

/** 折れ線までの距離。158万点×数百辺を回すので、配列の展開や hypot は使わない。 */
function polyline(points) {
  const n = points.length - 1, d = new Float64Array(n * 5);
  for (let i = 0; i < n; i++) { const [ax, ay] = points[i], [bx, by] = points[i + 1], dx = bx - ax, dy = by - ay; d.set([ax, ay, dx, dy, 1 / (dx * dx + dy * dy || 1)], i * 5); }
  return (x, y) => {
    let best = 1e18;
    for (let i = 0; i < d.length; i += 5) {
      const px = x - d[i], py = y - d[i + 1]; let t = (px * d[i + 2] + py * d[i + 3]) * d[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - d[i + 2] * t, qy = py - d[i + 3] * t, q = qx * qx + qy * qy; if (q < best) best = q;
    }
    return Math.sqrt(best);
  };
}
function polygon(points) {
  const edge = polyline([...points, points[0]]), n = points.length, xs = Float64Array.from(points, p => p[0]), ys = Float64Array.from(points, p => p[1]);
  return (x, y) => {
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) if ((ys[i] > y) !== (ys[j] > y) && x < (xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i]) + xs[i]) inside = !inside;
    return inside ? -edge(x, y) : edge(x, y);
  };
}
const nearest = points => { const xs = Float64Array.from(points, p => p[0]), ys = Float64Array.from(points, p => p[1]); return (x, y) => { let best = 1e18; for (let i = 0; i < xs.length; i++) { const dx = x - xs[i], dy = y - ys[i], q = dx * dx + dy * dy; if (q < best) best = q; } return Math.sqrt(best); }; };

/** 2次元の距離場を2枚のRGBAに詰める。 */
export function fields() {
  const width = SIZE[0] * FPX, height = SIZE[1] * FPX;
  const wall = polyline(WALL), lane = polyline([[431, 130], [431, 688]]), left = polyline(GUIDE_L), right = polyline(GUIDE_R);
  const play = polygon(PLAY), apron = polygon(APRON), plates = [0, 1].map(i => polygon(slingPlate(i))), screws = nearest(SCREWS), bulbs = nearest(BULBS), pivots = nearest(PIVOTS);
  const a = new Float32Array(width * height * 4), b = new Float32Array(width * height * 4);
  for (let j = 0, k = 0; j < height; j++) for (let i = 0; i < width; i++, k += 4) {
    const x = ORG[0] + (i + .5) / FPX, y = ORG[1] + (j + .5) / FPX, pivot = pivots(x, y);
    a[k] = Math.max(Math.min(wall(x, y), lane(x, y), left(x, y), right(x, y)), 13 - pivot);
    a[k + 1] = Math.min(play(x, y), pivot - 11.5);
    a[k + 2] = apron(x, y) - 1.5;
    a[k + 3] = Math.min(plates[0](x, y), plates[1](x, y)) - 5.5;
    b[k] = screws(x, y); b[k + 1] = bulbs(x, y);
  }
  return { width, height, a, b };
}
export { POSTS };
