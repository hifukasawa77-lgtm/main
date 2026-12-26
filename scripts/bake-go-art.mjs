// 囲碁（go.html）の絵を焼く。自作の小さなパストレーサーで榧の盤・碁石・碁笥・畳を計算し、WebPで書き出す。
//   node scripts/bake-go-art.mjs            全部（数分）
//   node scripts/bake-go-art.mjs hero lid   名前を指定して一部だけ
//   node scripts/bake-go-art.mjs --draft    粗く速く（構図の確認用）
// 外部素材・AI生成は使わない（出自は全てこのファイル）。WebPへの変換だけブラウザ（Playwright）に任せる。
// 単位は mm。x=右, y=奥, z=上。色は線形。乱数は行ごとの固定種なので、何度焼いても同じ絵になる。
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SELF = fileURLToPath(import.meta.url);
const OUT = join(dirname(SELF), '..', 'assets', 'go');

// ───────────── 焼くもの ─────────────
// cam: ortho は真上／正面からの平行投影。alpha は主光線の当たり判定で抜く。
const CELL = 256;
const JOBS = {
  board:    { w: 1600, h: 1600, spp: 48, q: 0.9 },
  face:     { w: 1600, h: 160, spp: 160, q: 0.9 },
  stones:   { w: CELL * 6, h: CELL * 2, spp: 400, q: 0.92, alpha: true },
  shadow:   { w: 384, h: 384, spp: 600, q: 0.92, alpha: true },
  lid:      { w: 480, h: 480, spp: 196, q: 0.9, alpha: true },
  'bowl-black': { w: 480, h: 480, spp: 196, q: 0.9, alpha: true },
  'bowl-white': { w: 480, h: 480, spp: 196, q: 0.9, alpha: true },
  tatami:   { w: 1920, h: 1280, spp: 16, q: 0.8 },
  hero:     { w: 1920, h: 1080, spp: 144, q: 0.88 },
};

// ───────────── 乱数とノイズ ─────────────
let seed = 1;
function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; }
function hash(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, t) => a + (b - a) * t;
  return L(
    L(L(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), L(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    L(L(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), L(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ───────────── 場面 ─────────────
const M_WOOD = 1, M_BLACK = 2, M_WHITE = 3, M_BOWL = 4, M_TATAMI = 5, M_WALL = 6, M_INK = 7, M_FLAT = 8;
const RA = 10.7, RC = 4.7; // 碁石の半径と半分の厚み
let S; // { board, floorZ, stones[], cells, sdf[], win, env, lines }

function makeStone(x, y, z, white, id, tx = 0, ty = 0) {
  // 傾き (tx,ty) を法線に持つ偏平な楕円体
  let nx = tx, ny = ty, nz = 1; const l = Math.hypot(nx, ny, nz);
  nx /= l; ny /= l; nz /= l;
  return { x, y, z, white, id, nx, ny, nz, ang: hash(id, 7, 3) * Math.PI * (white ? 0.5 : 1) - 0.4 };
}

function pile(cx, cy, z0, white, n, rMax, sd) {
  // 碁笥の中の石の山: 1個ずつ落として、触れる高さで止める
  const out = [];
  for (let i = 0; i < n; i++) {
    let best = null;
    for (let k = 0; k < 14; k++) {
      const a = hash(i, k, sd) * 6.283, r = Math.sqrt(hash(i, k, sd + 1)) * rMax;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      let z = z0 + (r / rMax) ** 4 * 5;
      for (const s of out) {
        const d = Math.hypot(x - s.x, y - s.y) / (RA * 1.95);
        if (d < 1) z = Math.max(z, s.z + RC * 1.9 * Math.sqrt(1 - d * d));
      }
      if (!best || z < best.z) best = { x, y, z };
    }
    const t = 0.55;
    out.push(makeStone(best.x, best.y, best.z, white, i + sd * 100, (hash(i, 1, sd + 5) - 0.5) * t, (hash(i, 2, sd + 5) - 0.5) * t));
  }
  return out;
}

const HERO_MOVES = { // 13路の中盤らしい形
  b: ['D10','C7','D4','F3','K4','L6','K10','J11','G10','F9','E7','F6','G7','H4','J5','C11','L9','M8'],
  w: ['E10','E11','C5','C4','E4','F4','G5','H6','J7','K7','L10','L11','K11','H9','G9','F8','J3','D6'],
};

function buildScene(name) {
  const topWin = { c: [-250, 250, 500], w: 430, h: 430, Le: 7.6, bars: 4 };
  const base = { board: null, floorZ: null, stones: [], cells: null, sdf: [], win: topWin, env: [0.30, 0.27, 0.24], lines: 0 };
  if (name === 'board') return { ...base, board: { x: 150, y: 150, t: 40 } };
  if (name === 'face') return { ...base, board: { x: 150, y: 150, t: 30 }, env: [0.62, 0.52, 0.42] };
  if (name === 'stones') return { ...base, floorZ: 0, floorMat: M_FLAT, hideFloor: true, stones: [],
    variants: Array.from({ length: 12 }, (_, i) => makeStone(0, 0, RC, i >= 6, i + 1)) }; // 光の向きを揃えるため、1個ずつ原点に置いて焼く
  if (name === 'shadow') return { ...base, floorZ: 0, floorMat: M_FLAT, stones: [makeStone(0, 0, RC, false, 1)] };
  if (name === 'lid') return { ...base, floorZ: 0, floorMat: M_FLAT, hideFloor: true, sdf: [{ k: 1, x: 0, y: 0, z: 17, R: 60 }] };
  if (name.startsWith('bowl-')) {
    const w = name === 'bowl-white';
    return { ...base, floorZ: 0, floorMat: M_FLAT, hideFloor: true, sdf: [{ k: 0, x: 0, y: 0, z: 38, R: 80 }], stones: pile(0, 0, 14, w, 58, 35, w ? 3 : 2) };
  }
  if (name === 'tatami') return { ...base, floorZ: 0, floorMat: M_TATAMI };
  // hero
  const p = 22, stones = [], cells = new Map();
  const put = (m, white, i) => {
    const c = 'ABCDEFGHJKLMN'.indexOf(m[0]), r = 13 - Number(m.slice(1));
    const id = i * 2 + (white ? 1 : 0) + 20;
    const s = makeStone((c - 6) * p + (hash(id, 1, 1) - 0.5) * 0.5, (6 - r) * p + (hash(id, 2, 1) - 0.5) * 0.5, RC, white, id);
    stones.push(s); cells.set(c + r * 13, s);
  };
  HERO_MOVES.b.forEach((m, i) => put(m, false, i));
  HERO_MOVES.w.forEach((m, i) => put(m, true, i));
  const bowl = (x, y, w, sd) => ({ k: 0, x, y, z: -60 + 38, R: 80, stones: pile(x, y, -60 + 14, w, 58, 35, sd) });
  return {
    board: { x: 151, y: 151, t: 60 }, floorZ: -60, floorMat: M_TATAMI, stones, cells, lines: 13,
    sdf: [bowl(96, 262, false, 2), bowl(-86, 280, true, 3), { k: 1, x: 236, y: 120, z: -43, R: 60, stones: [
      makeStone(222, 112, -45, true, 91, 0.1, 0.05), makeStone(244, 130, -45, true, 92, -0.1, -0.08), makeStone(240, 108, -44.6, true, 93, -0.05, 0.14)] }],
    win: { c: [-420, 620, 400], w: 620, h: 520, Le: 8.5, bars: 5 }, env: [0.21, 0.185, 0.16], wallY: 1500,
  };
}

// ───────────── 交差判定 ─────────────
let hT, hx, hy, hz, nx, ny, nz, hM, hS; // 当たった距離・点・法線・材質・石
function ellipsoid(s, ox, oy, oz, dx, dy, dz) {
  // 法線方向だけ RA/RC 倍に伸ばすと球になる
  const px = ox - s.x, py = oy - s.y, pz = oz - s.z, k = RA / RC - 1;
  const pn = (px * s.nx + py * s.ny + pz * s.nz) * k, dn = (dx * s.nx + dy * s.ny + dz * s.nz) * k;
  const ax = px + s.nx * pn, ay = py + s.ny * pn, az = pz + s.nz * pn;
  const bx = dx + s.nx * dn, by = dy + s.ny * dn, bz = dz + s.nz * dn;
  const A = bx * bx + by * by + bz * bz, B = ax * bx + ay * by + az * bz, C = ax * ax + ay * ay + az * az - RA * RA;
  const D = B * B - A * C; if (D <= 0) return;
  const q = Math.sqrt(D); let t = (-B - q) / A; if (t < 1e-3) t = (-B + q) / A;
  if (t < 1e-3 || t >= hT) return;
  hT = t; hS = s; hM = s.white ? M_WHITE : M_BLACK;
  const gx = ax + bx * t, gy = ay + by * t, gz = az + bz * t, gn = (gx * s.nx + gy * s.ny + gz * s.nz) * k;
  nx = gx + s.nx * gn; ny = gy + s.ny * gn; nz = gz + s.nz * gn;
  const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
}
function ell2(r, z, a, b) { const k0 = Math.hypot(r / a, z / b), k1 = Math.hypot(r / (a * a), z / (b * b)); return k1 < 1e-9 ? -b : k0 * (k0 - 1) / k1; }
function smax(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0); return Math.max(a, b) + h * h / (4 * k); }
function sdf(o, x, y, z) {
  const r = Math.hypot(x, y);
  if (o.k === 0) { // 碁笥
    const d = ell2(r, z, 68, 47);
    const body = smax(d, -(z + 38), 5), cav = smax(d + 7.5, -(z + 31), 5);
    return smax(smax(body, -cav, 3), z - 30, 3);
  }
  const body = smax(ell2(r, z, 57, 17), z, 3), cav = ell2(r, z - 1, 51.5, 11); // 裏返したふた
  return smax(smax(body, -cav, 2.5), -(z + 14.5), 2);
}
function marchSdf(o, ox, oy, oz, dx, dy, dz) {
  const px = ox - o.x, py = oy - o.y, pz = oz - o.z;
  const B = px * dx + py * dy + pz * dz, C = px * px + py * py + pz * pz - o.R * o.R, D = B * B - C;
  if (D <= 0) return;
  const q = Math.sqrt(D), end = Math.min(-B + q, hT); let t = Math.max(-B - q, 0.02);
  if (o.stones) for (const s of o.stones) ellipsoid(s, ox, oy, oz, dx, dy, dz);
  for (let i = 0; i < 110 && t < end; i++) {
    const x = px + dx * t, y = py + dy * t, z = pz + dz * t, d = sdf(o, x, y, z);
    if (d < 0.012) {
      if (t >= hT) return;
      const e = 0.05;
      let gx = sdf(o, x + e, y, z) - sdf(o, x - e, y, z), gy = sdf(o, x, y + e, z) - sdf(o, x, y - e, z), gz = sdf(o, x, y, z + e) - sdf(o, x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (gx * dx + gy * dy + gz * dz > 0) { t += 0.05; continue; } // 出発した面から離れるところ
      hT = t; hM = M_BOWL; hS = o; nx = gx; ny = gy; nz = gz; return;
    }
    t += Math.min(d * 0.85, o.k ? 2 : 7); // 楕円の距離は中心付近で過大になるので歩幅を抑える
  }
}
function trace(ox, oy, oz, dx, dy, dz, tMax, primary) {
  hT = tMax; hM = 0; hS = null;
  const b = S.board;
  if (b) {
    let t0 = -Infinity, t1 = Infinity, ax = 0;
    const lo = [-b.x, -b.y, -b.t], hi = [b.x, b.y, 0], o = [ox, oy, oz], d = [dx, dy, dz];
    for (let i = 0; i < 3; i++) {
      const inv = 1 / (d[i] || 1e-12); let a = (lo[i] - o[i]) * inv, c = (hi[i] - o[i]) * inv;
      if (a > c) { const s = a; a = c; c = s; }
      if (a > t0) { t0 = a; ax = i; } if (c < t1) t1 = c;
    }
    if (t0 < t1 && t0 > 1e-3 && t0 < hT) {
      hT = t0; hM = M_WOOD; nx = ny = nz = 0;
      const s = d[ax] > 0 ? -1 : 1; if (ax === 0) nx = s; else if (ax === 1) ny = s; else nz = s;
      // 角の面取り（法線だけ曲げる）
      const x = ox + dx * t0, y = oy + dy * t0, z = oz + dz * t0, R = 2.2;
      const bend = (v) => Math.max(0, 1 - v / R) * 0.9;
      if (ax === 2) { nx += bend(b.x - x) - bend(b.x + x); ny += bend(b.y - y) - bend(b.y + y); }
      else if (ax === 1) { nz += bend(-z); nx += bend(b.x - x) - bend(b.x + x); }
      else { nz += bend(-z); ny += bend(b.y - y) - bend(b.y + y); }
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    }
  }
  if (S.floorZ !== null && dz < 0 && !(primary && S.hideFloor)) {
    const t = (S.floorZ - oz) / dz;
    if (t > 1e-3 && t < hT) { hT = t; hM = S.floorMat; nx = ny = 0; nz = 1; }
  }
  if (S.wallY && dy > 0) { const t = (S.wallY - oy) / dy; if (t > 1e-3 && t < hT) { hT = t; hM = M_WALL; nx = nz = 0; ny = -1; } }
  if (S.cells) { // 盤上の石は升目をたどって1升1個だけ調べる
    const zt = RC * 2;
    let a = 0.0, c = hT;
    if (Math.abs(dz) > 1e-9) { let p = (0 - oz) / dz, q = (zt - oz) / dz; if (p > q) { const s = p; p = q; q = s; } a = Math.max(a, p); c = Math.min(c, q); }
    else if (oz < 0 || oz > zt) c = -1;
    if (a < c) {
      const P = 22, H = 6.5 * P;
      let x = ox + dx * a, y = oy + dy * a, ix = Math.floor((x + H) / P), iy = Math.floor((H - y) / P);
      const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? -1 : 1;
      const tdx = Math.abs(P / (dx || 1e-12)), tdy = Math.abs(P / (dy || 1e-12));
      let tx = a + Math.abs(((ix + (dx > 0 ? 1 : 0)) * P - H - x) / (dx || 1e-12));
      let ty = a + Math.abs((H - (iy + (dy > 0 ? 0 : 1)) * P - y) / (dy || 1e-12));
      for (let i = 0; i < 40; i++) {
        if (ix >= 0 && ix < 13 && iy >= 0 && iy < 13) { const s = S.cells.get(ix + iy * 13); if (s) { ellipsoid(s, ox, oy, oz, dx, dy, dz); if (hS === s) break; } }
        else if ((ix < 0 && sx < 0) || (ix > 12 && sx > 0) || (iy < 0 && sy < 0) || (iy > 12 && sy > 0)) break;
        if (tx < ty) { if (tx > c) break; ix += sx; tx += tdx; } else { if (ty > c) break; iy += sy; ty += tdy; }
      }
    }
  } else for (const s of S.stones) ellipsoid(s, ox, oy, oz, dx, dy, dz);
  for (const o of S.sdf) marchSdf(o, ox, oy, oz, dx, dy, dz);
  if (!hM) return false;
  hx = ox + dx * hT; hy = oy + dy * hT; hz = oz + dz * hT;
  return true;
}

// ───────────── 材質 ─────────────
let ar, ag, ab, f0, rough;
function wood(x, y, z) { // 榧: 年輪を立体の模様として持つので、天面の柾目と木口の弧がつながる
  const wob = (fbm(x * 0.012, y * 0.004, z * 0.012) - 0.5) * 16 + (noise(x * 0.05, y * 0.012, z * 0.05) - 0.5) * 2.2;
  const r = Math.hypot(x + 430, z + 250) + wob;
  const ph = r / 4.4 + (noise(r * 0.05, 3, 1) - 0.5) * 7, ri = Math.floor(ph), f = ph - ri;
  const late = sstep(0.25, 0.93, f) * (1 - sstep(0.95, 1, f)) * (0.12 + 0.88 * hash(ri, 5, 9) ** 1.6);
  const fiber = noise(x * 2.6, y * 0.05, z * 2.6) * 0.6 + noise(x * 6.5, y * 0.16, z * 6.5) * 0.4;
  const pore = sstep(0.78, 0.95, noise(x * 5, y * 0.35, z * 5)) * 0.10;
  const tone = fbm(r * 0.02, y * 0.0035, 7);
  const k = Math.min(1, late * 0.62 + (tone - 0.5) * 0.5 + 0.12), m = (0.915 + fiber * 0.17) * (1 - pore);
  ar = (0.700 - 0.270 * k) * m; ag = (0.405 - 0.225 * k) * m; ab = (0.138 - 0.095 * k) * m;
}
function rush(x, y) { // い草の高さ
  const P = 2.3, j = Math.floor(y / P), f = (y / P - j) * 2 - 1;
  const col = x / 15 + (j & 1) * 0.5, g = (col - Math.round(col)) * 15;
  return Math.sqrt(Math.max(0, 1 - f * f)) * 0.8 * (1 - 0.75 * Math.exp(-g * g / 3.2));
}
function shade() {
  f0 = 0.04; rough = 0.3;
  if (hM === M_BLACK) { // 那智黒: ごく細かい曇り
    const n = noise(hx * 3, hy * 3, hz * 3 + hS.id * 9);
    ar = 0.009 + n * 0.006; ag = 0.010 + n * 0.006; ab = 0.012 + n * 0.007; rough = 0.11; f0 = 0.05;
  } else if (hM === M_WHITE) { // 蛤: 縞目
    const ca = Math.cos(hS.ang), sa = Math.sin(hS.ang), px = hx - hS.x, py = hy - hS.y, pz = hz - hS.z;
    const u = px * ca + py * sa, v = -px * sa + py * ca, bow = 0.012 + hash(hS.id, 4, 4) * 0.014;
    const q = (u + v * v * bow + pz * 0.5 + (noise(u * 0.25, v * 0.25, hS.id) - 0.5) * 0.9) / (0.95 + hash(hS.id, 5, 5) * 0.5) + 40;
    const qi = Math.floor(q), qf = q - qi;
    const st = Math.exp(-((qf - 0.5) ** 2) / 0.022) * (0.4 + 0.6 * hash(qi, hS.id, 2));
    const m = (1 - 0.17 * st) * (0.97 + 0.05 * noise(u * 0.3, v * 0.3, hS.id + 5));
    ar = 0.86 * m; ag = 0.835 * (m - st * 0.012); ab = 0.775 * (m - st * 0.035); rough = 0.065; f0 = 0.05;
  } else if (hM === M_WOOD) {
    wood(hx, hy, hz); rough = 0.24; f0 = 0.035;
    if (S.lines && nz > 0.9) { // 漆の線と星
      const H = 6 * 22, cx = Math.min(6, Math.max(-6, Math.round(hx / 22))) * 22, cy = Math.min(6, Math.max(-6, Math.round(hy / 22))) * 22;
      const onX = Math.abs(hx - cx) < 0.42 && Math.abs(hy) < H + 0.42, onY = Math.abs(hy - cy) < 0.42 && Math.abs(hx) < H + 0.42;
      const star = Math.hypot(hx - Math.round(hx / 66) * 66, hy - Math.round(hy / 66) * 66) < 1.9 && Math.abs(hx) < 90 && Math.abs(hy) < 90;
      if (onX || onY || star) { ar = 0.022; ag = 0.014; ab = 0.010; rough = 0.12; }
    }
  } else if (hM === M_BOWL) { // 漆を拭いた花梨
    const x = hx - hS.x, y = hy - hS.y, z = hz - hS.z;
    const r = Math.hypot(x * 0.35 + 60, z + 20) + (fbm(x * 0.03, y * 0.02, z * 0.05) - 0.5) * 18;
    const q = Math.abs(((r / 6.5) % 1 + 1) % 1 * 2 - 1), k = q * q * 0.34 + noise(x * 1.8, y * 0.12, z * 1.8) * 0.36 + fbm(x * 0.05, y * 0.02, z * 0.05) * 0.3;
    ar = 0.30 - 0.17 * k; ag = 0.105 - 0.07 * k; ab = 0.036 - 0.024 * k; rough = 0.09; f0 = 0.05;
  } else if (hM === M_TATAMI) {
    const e = 0.12, h = rush(hx, hy); let bx = (rush(hx + e, hy) - h) / e, by = (rush(hx, hy + e) - h) / e;
    bx = Math.max(-1.2, Math.min(1.2, bx)); by = Math.max(-1.2, Math.min(1.2, by));
    const l = Math.hypot(bx, by, 1); nx = -bx / l; ny = -by / l; nz = 1 / l;
    const j = Math.floor(hy / 2.3), n = hash(j, Math.floor(hx / 90 + hash(j, 1, 1)), 3), m = (0.42 + 0.58 * h / 0.8) * (0.8 + 0.4 * noise(hx * 0.05, j * 0.9, 2)) * (0.9 + 0.2 * noise(hx * 0.01, hy * 0.01, 5));
    ar = (0.43 + 0.12 * n) * m; ag = (0.335 + 0.05 * n) * m; ab = (0.150 - 0.02 * n) * m; rough = 0.55; f0 = 0.03;
  } else if (hM === M_WALL) { ar = 0.10; ag = 0.07; ab = 0.05; f0 = 0; }
  else { ar = 0.52; ag = 0.31; ab = 0.11; f0 = 0; }
}

// ───────────── 光（障子の窓） ─────────────
function setupWindow() {
  const w = S.win, l = Math.hypot(...w.c); const n = w.c.map(v => -v / l); // 原点を向く
  const u = [-n[1], n[0], 0], ul = Math.hypot(u[0], u[1]); u[0] /= ul; u[1] /= ul;
  w.n = n; w.u = u; w.v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
}
function lattice(a, b) { // a,b ∈ [-.5,.5]
  const n = S.win.bars, fa = Math.abs(((a + 0.5) * n) % 1 - 0.5), fb = Math.abs(((b + 0.5) * n * 0.75) % 1 - 0.5);
  return fa > 0.455 || fb > 0.46 ? 0.08 : 1;
}
let Lr, Lg, Lb;
function radiance(ox, oy, oz, dx, dy, dz) {
  Lr = Lg = Lb = 0; let tr = 1, tg = 1, tb = 1, spec = true, hit0 = false;
  const w = S.win;
  for (let d = 0; d < 5; d++) {
    const hit = trace(ox, oy, oz, dx, dy, dz, 1e6, d === 0);
    if (d === 0) hit0 = hit;
    if (spec && d > 0) {
      const dn = dx * w.n[0] + dy * w.n[1] + dz * w.n[2];
      if (dn < 0) {
        const t = ((w.c[0] - ox) * w.n[0] + (w.c[1] - oy) * w.n[1] + (w.c[2] - oz) * w.n[2]) / dn;
        if (t > 0 && (!hit || t < hT)) {
          const x = ox + dx * t - w.c[0], y = oy + dy * t - w.c[1], z = oz + dz * t - w.c[2];
          const a = (x * w.u[0] + y * w.u[1] + z * w.u[2]) / w.w, b = (x * w.v[0] + y * w.v[1] + z * w.v[2]) / w.h;
          if (Math.abs(a) < 0.5 && Math.abs(b) < 0.5) { const e = w.Le * lattice(a, b); Lr += tr * e; Lg += tg * e * 0.95; Lb += tb * e * 0.86; return hit0; }
        }
      }
    }
    if (!hit) { const k = 0.45 + 0.75 * Math.max(0, dz); Lr += tr * S.env[0] * k; Lg += tg * S.env[1] * k; Lb += tb * S.env[2] * k; return hit0; }
    shade();
    if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; }
    const Nx = nx, Ny = ny, Nz = nz, X = hx + Nx * 0.03, Y = hy + Ny * 0.03, Z = hz + Nz * 0.03;
    const c = Math.max(0, -(Nx * dx + Ny * dy + Nz * dz)), F = f0 ? f0 + (1 - f0) * (1 - c) ** 5 * (1 - rough * 1.4 > 0 ? 1 - rough * 1.4 : 0) : 0;
    const P = f0 ? Math.min(0.85, Math.max(0.2, F)) : 0;
    if (rnd() < P) {
      if (!spec) return hit0; // 拡散の後の鏡面は粒の元になるだけなので追わない
      const k = F / P; tr *= k; tg *= k; tb *= k;
      let a, b, e; do { a = rnd() * 2 - 1; b = rnd() * 2 - 1; e = rnd() * 2 - 1; } while (a * a + b * b + e * e > 1);
      const q = 2 * (Nx * dx + Ny * dy + Nz * dz);
      dx += a * rough - q * Nx; dy += b * rough - q * Ny; dz += e * rough - q * Nz;
      const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      if (dx * Nx + dy * Ny + dz * Nz <= 0) return hit0;
    } else {
      const k = (1 - F) / (1 - P); tr *= ar * k; tg *= ag * k; tb *= ab * k;
      const a = rnd() - 0.5, b = rnd() - 0.5, e = lattice(a, b) * w.Le;
      let lx = w.c[0] + w.u[0] * a * w.w + w.v[0] * b * w.h - X, ly = w.c[1] + w.u[1] * a * w.w + w.v[1] * b * w.h - Y, lz = w.c[2] + w.u[2] * a * w.w + w.v[2] * b * w.h - Z;
      const D = Math.hypot(lx, ly, lz); lx /= D; ly /= D; lz /= D;
      const c1 = lx * Nx + ly * Ny + lz * Nz, c2 = -(lx * w.n[0] + ly * w.n[1] + lz * w.n[2]);
      if (c1 > 0 && c2 > 0 && !trace(X, Y, Z, lx, ly, lz, D - 0.1, false)) {
        const g = e * c1 * c2 * w.w * w.h / (D * D * Math.PI); Lr += tr * g; Lg += tg * g * 0.95; Lb += tb * g * 0.86;
      }
      const u1 = rnd() * 6.28318, s = rnd() * 2 - 1, r = Math.sqrt(1 - s * s);
      dx = Nx + Math.cos(u1) * r; dy = Ny + Math.sin(u1) * r; dz = Nz + s;
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; spec = false;
      if (d >= 2) { const p = Math.max(tr, tg, tb); if (rnd() > p) return hit0; tr /= p; tg /= p; tb /= p; }
    }
    ox = X; oy = Y; oz = Z;
  }
  return hit0;
}

// ───────────── 1画素 ─────────────
const HERO = { eye: [-34, -268, 142], at: [-30, 38, -4], fov: 34, focus: 292, lens: 3.4 };
let heroBasis;
function sample(name, u, v, W, H) { // u,v は画素座標
  if (name === 'hero') {
    if (!heroBasis) {
      const { eye, at } = HERO, f = at.map((a, i) => a - eye[i]), fl = Math.hypot(...f).valueOf(); f.forEach((_, i) => { f[i] /= fl; });
      const r = [f[1], -f[0], 0], rl = Math.hypot(r[0], r[1]); r[0] /= rl; r[1] /= rl;
      heroBasis = { f, r, u: [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]] };
    }
    const { f, r, u: up } = heroBasis, k = Math.tan(HERO.fov * Math.PI / 360);
    const a = (u / W * 2 - 1) * k * W / H, b = (1 - v / H * 2) * k;
    const an = rnd() * 6.28318, ra = Math.sqrt(rnd()) * HERO.lens, la = Math.cos(an) * ra, lb = Math.sin(an) * ra;
    const o = [0, 1, 2].map(i => HERO.eye[i] + r[i] * la + up[i] * lb);
    const d = [0, 1, 2].map(i => HERO.eye[i] + (f[i] + r[i] * a + up[i] * b) * HERO.focus - o[i]), l = Math.hypot(...d);
    return radiance(o[0], o[1], o[2], d[0] / l, d[1] / l, d[2] / l);
  }
  if (name === 'face') return radiance((u / W - 0.5) * 300, -500, -v / H * 30, 0, 1, 0);
  let x, y;
  if (name === 'board') { x = (u / W - 0.5) * 300; y = (0.5 - v / H) * 300; }
  else if (name === 'stones') { // 1マス = 石の直径ちょうど（＋縁の余白1.5%）
    const cx = Math.floor(u / CELL), cy = Math.floor(v / CELL), k = RA * 2.03 / CELL;
    S.stones = [S.variants[cy * 6 + cx]];
    x = (u - (cx + 0.5) * CELL) * k; y = -(v - (cy + 0.5) * CELL) * k;
  } else if (name === 'tatami') { x = u * 0.36; y = -v * 0.36; }
  else { const m = name === 'lid' ? 118 : 142; x = (u / W - 0.5) * m; y = (0.5 - v / H) * m; }
  return radiance(x, y, 400, 0, 0, -1);
}

const tone = (x) => { x = Math.max(0, x); if (x > 0.62) x = 0.62 + 0.38 * (1 - Math.exp(-(x - 0.62) / 0.38)); return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055; };

function row(name, y, W, H, spp) {
  const out = new Uint8ClampedArray(W * 4), g = Math.ceil(Math.sqrt(spp));
  seed = (Math.imul(y + 1, 2654435761) ^ 0x5bd1e995) | 1;
  for (let i = 0; i < 8; i++) rnd();
  for (let x = 0; x < W; x++) {
    let r = 0, gr = 0, b = 0, cov = 0;
    if (name === 'shadow') { // 影の濃さ = 石がある時の照度 / 無い時の照度（床に当たる光だけ）
      const px = (x / W - 0.5) * RA * 4, py = (0.5 - y / H) * RA * 4;
      const st = S.stones; let lit = 0, un = 0;
      for (let s = 0; s < spp; s++) {
        const a = rnd() - 0.5, c = rnd() - 0.5, w = S.win;
        let lx = w.c[0] + w.u[0] * a * w.w + w.v[0] * c * w.h - px, ly = w.c[1] + w.u[1] * a * w.w + w.v[1] * c * w.h - py, lz = w.c[2] + w.v[2] * c * w.h;
        const D = Math.hypot(lx, ly, lz); lx /= D; ly /= D; lz /= D;
        const e = lattice(a, c) * lz * 0.72; un += e; hT = D; hS = null; ellipsoid(st[0], px, py, 0.02, lx, ly, lz); if (!hS) lit += e;
        const u1 = rnd() * 6.283, z = Math.sqrt(rnd()), q = Math.sqrt(1 - z * z); // 天空光の遮り
        un += 0.28; hT = 1e6; hS = null; ellipsoid(st[0], px, py, 0.02, Math.cos(u1) * q, Math.sin(u1) * q, z); if (!hS) lit += 0.28;
      }
      out[x * 4 + 3] = (1 - lit / un) * 235; continue; // 色は黒
    }
    for (let s = 0; s < g * g; s++) {
      const hit = sample(name, x + (s % g + rnd()) / g, y + (Math.floor(s / g) + rnd()) / g, W, H);
      if (hit || !JOBS[name].alpha) { cov++; r += Math.min(Lr, 12); gr += Math.min(Lg, 12); b += Math.min(Lb, 12); }
    }
    const k = 1 / Math.max(1, cov);
    let m = 1;
    if (name === 'tatami') { // 障子越しの光だまり。焼き込みなので画面側のCSSは暗さだけを決める
      const u = (x + y * 0.55) / 300, v = (y - x * 0.10) / 250, fu = Math.abs(u % 1 - 0.5), fv = Math.abs((v + 9) % 1 - 0.5);
      const pane = (1 - sstep(0.41, 0.49, fu)) * (1 - sstep(0.40, 0.49, fv));
      m = 0.42 + 0.68 * pane * sstep(-300, 700, W - x * 0.55 - y * 0.35 - 300) + 0.0;
    }
    out[x * 4] = tone(r * k * m) * 255; out[x * 4 + 1] = tone(gr * k * m) * 255; out[x * 4 + 2] = tone(b * k * m) * 255; out[x * 4 + 3] = cov / (g * g) * 255;
  }
  return out;
}

// ───────────── 進行 ─────────────
if (!isMainThread) {
  const { name, W, H, spp, next } = workerData;
  S = buildScene(name); setupWindow();
  const ctr = new Int32Array(next);
  for (let y; (y = Atomics.add(ctr, 0, 1)) < H;) { const px = row(name, y, W, H, spp); parentPort.postMessage({ y, px }, [px.buffer]); }
} else {
  const args = process.argv.slice(2), draft = args.includes('--draft');
  const outDir = args.find(a => a.startsWith('--out='))?.slice(6) || OUT;
  const names = args.filter(a => !a.startsWith('--')), list = names.length ? names : Object.keys(JOBS);
  for (const n of list) if (!JOBS[n]) { console.error(`知らない名前: ${n}（${Object.keys(JOBS).join(' / ')}）`); process.exit(1); }
  const { chromium } = await import('playwright');
  const opt = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
  const browser = await chromium.launch(opt).catch(() => chromium.launch({ channel: 'chrome' })).catch(() => chromium.launch({ channel: 'msedge' }));
  const page = await browser.newPage();
  mkdirSync(outDir, { recursive: true });
  for (const name of list) {
    const j = JOBS[name], t0 = Date.now(), div = draft && name === 'hero' ? 2 : 1;
    const W = j.w / div, H = j.h / div, spp = draft ? Math.max(4, Math.round(j.spp / 12)) : j.spp;
    const img = Buffer.alloc(W * H * 4), next = new SharedArrayBuffer(4);
    await Promise.all(Array.from({ length: Math.max(1, cpus().length - 1) }, () => new Promise((ok, ng) => {
      const w = new Worker(SELF, { workerData: { name, W, H, spp, next } });
      w.on('message', m => img.set(m.px, m.y * W * 4)); w.on('error', ng); w.on('exit', ok);
    })));
    const b64 = await page.evaluate(async ({ d, W, H, q }) => {
      const bin = atob(d), a = new Uint8ClampedArray(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(a, W, H), 0, 0);
      return c.toDataURL('image/webp', q).split(',')[1];
    }, { d: img.toString('base64'), W, H, q: j.q });
    const buf = Buffer.from(b64, 'base64');
    writeFileSync(join(outDir, `${name}.webp`), buf);
    console.log(`${name}.webp ${W}x${H} ${spp}spp  ${(buf.length / 1024).toFixed(0)}KB  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  await browser.close();
}
