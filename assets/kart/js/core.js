/* ターボカート・グランプリ 3D: 数学・乱数・形状づくり・WebGL2 の薄い土台（外部ライブラリなし） */
(function () {
  'use strict';
  const K = window.KART = {};
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrapPi = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // なめらかな2次元ノイズ（地形・配置のゆらぎ用。-1〜1）
  function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  function noise2(x, y, s = 0) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), u), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), u), v) * 2 - 1; }
  function fbm2(x, y, o, s = 0) { let a = .5, r = 0; for (let i = 0; i < o; i++) { r += a * noise2(x, y, s + i * 17); x *= 2.03; y *= 2.03; a *= .5; } return r; }

  /* ---- ベクトル・行列（列優先） ---- */
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]), mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  const M = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(a, b, o = new Float32Array(16)) { const r = []; for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; o.set(r); return o; },
    persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
    ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
    look(e, c, up = [0, 1, 0]) { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(up, z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
    // 位置と右・上・後ろの軸から物体の行列を作る
    basis: (p, x, y, z, s = 1) => new Float32Array([x[0] * s, x[1] * s, x[2] * s, 0, y[0] * s, y[1] * s, y[2] * s, 0, z[0] * s, z[1] * s, z[2] * s, 0, p[0], p[1], p[2], 1]),
    trs(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) { const c = Math.cos(ry), s = Math.sin(ry); return new Float32Array([c * sx, 0, -s * sx, 0, 0, sy, 0, 0, s * sz, 0, c * sz, 0, x, y, z, 1]); },
    rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    rotY: a => M.trs(0, 0, 0, a), rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    move: (x, y, z) => M.trs(x, y, z), scale: (x, y = x, z = x) => M.trs(0, 0, 0, 0, x, y, z), chain: (...m) => m.reduce((a, b) => M.mul(a, b)),
    pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
    dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
    inv(m, o = new Float32Array(16)) {
      const [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * p - j * n, H = i * q - k * n, I = i * r - l * n, J = j * q - k * p, L = j * r - l * p, N = k * r - l * q;
      const t = 1 / (A * N - B * L + C * J + D * I - E * H + F * G);
      o.set([(f * N - g * L + h * J) * t, (c * L - b * N - d * J) * t, (p * F - q * E + r * D) * t, (k * E - j * F - l * D) * t, (g * I - e * N - h * H) * t, (a * N - c * I + d * H) * t, (q * C - n * F - r * B) * t, (i * F - k * C + l * B) * t, (e * L - f * I + h * G) * t, (b * I - a * L - d * G) * t, (n * E - p * C + r * A) * t, (j * C - i * E - l * A) * t, (f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (p * B - n * D - q * A) * t, (i * D - j * B + k * A) * t]); return o;
    },
    // 視錐台の6平面（[a,b,c,d]×6）
    planes(m) { const r = i => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = r(3), o = []; for (let i = 0; i < 3; i++) { const q = r(i); for (const s of [1, -1]) { const p = w.map((v, k) => v + s * q[k]), l = Math.hypot(p[0], p[1], p[2]); o.push(p.map(v => v / l)); } } return o; }
  };
  const boxVisible = (pl, b) => { for (const p of pl) if (p[0] * (p[0] > 0 ? b[3] : b[0]) + p[1] * (p[1] > 0 ? b[4] : b[1]) + p[2] * (p[2] > 0 ? b[5] : b[2]) + p[3] < 0) return false; return true; };

  /* ---- 形状づくり。1頂点32バイト: 位置12 法線4 uv8 色4 材質4 ---- */
  class Geo {
    constructor(n = 2048) { this.n = 0; this.ni = 0; this._alloc(n); this.idx = new Uint32Array(n * 2); this.m = null; this.c = [1, 1, 1, 1]; this.mt = [0, 1, 0, 0]; }
    _alloc(n) { const b = new ArrayBuffer(n * 32); if (this.f) new Uint8Array(b).set(this.b); this.room = n; this.f = new Float32Array(b); this.i = new Int32Array(b); this.b = new Uint8Array(b); }
    // 色は見た目どおり(sRGB)の 0〜1。layer=材質名の番号, rough=粗さの倍率(1が標準), metal, emit
    color(r, g, b, a = 1) { this.c = Array.isArray(r) ? [r[0], r[1], r[2], r[3] ?? 1] : [r, g, b, a]; return this; }
    mat(layer, rough = 1, metal = 0, emit = 0) { this.mt = [layer, rough, metal, emit]; return this; }
    at(m) { this.m = m; return this; }
    v(x, y, z, nx, ny, nz, u = 0, w = 0) {
      if (this.n >= this.room) this._alloc(this.room * 2); const m = this.m, o = this.n * 8;
      if (m) { const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13]; z = m[2] * x + m[6] * y + m[10] * z + m[14]; x = X; y = Y; const A = m[0] * nx + m[4] * ny + m[8] * nz, B = m[1] * nx + m[5] * ny + m[9] * nz; nz = m[2] * nx + m[6] * ny + m[10] * nz; nx = A; ny = B; }
      const l = 511 / (Math.hypot(nx, ny, nz) || 1), f = this.f; f[o] = x; f[o + 1] = y; f[o + 2] = z;
      this.i[o + 3] = (Math.round(nx * l) & 1023) | (Math.round(ny * l) & 1023) << 10 | (Math.round(nz * l) & 1023) << 20; f[o + 4] = u; f[o + 5] = w;
      const q = o * 4 + 24, b = this.b, c = this.c, t = this.mt; for (let k = 0; k < 4; k++) b[q + k] = clamp(c[k], 0, 1) * 255 + .5; b[q + 4] = t[0]; b[q + 5] = clamp(t[1] * 127.5, 0, 255); b[q + 6] = clamp(t[2], 0, 1) * 255; b[q + 7] = clamp(t[3], 0, 1) * 255; return this.n++;
    }
    tri(a, b, c) { if (this.ni + 3 > this.idx.length) { const z = new Uint32Array(this.idx.length * 2); z.set(this.idx); this.idx = z; } this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
    // 反時計回りが表。uv は辺の実寸(m)を基本にする
    quad(a, b, c, d, u0 = 0, v0 = 0, u1 = null, v1 = null) {
      const n = V.norm(V.cross(V.sub(b, a), V.sub(d, a))); if (u1 === null) { u1 = u0 + V.len(V.sub(b, a)); v1 = v0 + V.len(V.sub(d, a)); }
      const i = this.v(...a, ...n, u0, v0); this.v(...b, ...n, u1, v0); this.v(...c, ...n, u1, v1); this.v(...d, ...n, u0, v1); this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3); return this;
    }
    // 直方体（中心x,z・底面y）。sides:側面だけ
    box(x, y, z, sx, sy, sz, o = {}) {
      const a = x - sx / 2, b = x + sx / 2, c = z - sz / 2, d = z + sz / 2, t = y + sy, k = o.uv || 1, q = (p, q2, r, s, w, h) => this.quad(p, q2, r, s, 0, 0, w * k, h * k);
      q([a, y, d], [b, y, d], [b, t, d], [a, t, d], sx, sy); q([b, y, c], [a, y, c], [a, t, c], [b, t, c], sx, sy); q([b, y, d], [b, y, c], [b, t, c], [b, t, d], sz, sy); q([a, y, c], [a, y, d], [a, t, d], [a, t, c], sz, sy);
      if (!o.noTop) q([a, t, d], [b, t, d], [b, t, c], [a, t, c], sx, sz); if (o.bottom) q([a, y, c], [b, y, c], [b, y, d], [a, y, d], sx, sz); return this;
    }
    // 角を丸めた直方体（中心指定）
    rbox(x, y, z, sx, sy, sz, r = .02, seg = 2) {
      r = Math.min(r, sx / 2 - 1e-4, sy / 2 - 1e-4, sz / 2 - 1e-4); const h = [sx / 2 - r, sy / 2 - r, sz / 2 - r], N = seg * 2 + 1;
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, w = (ax + 2) % 3, base = this.n;
        for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const f = t => t <= seg ? [-1, Math.tan((t - seg) / seg * Math.PI / 4)] : [1, Math.tan((t - seg - 1) / seg * Math.PI / 4)], [a, da] = f(i), [b, db] = f(j), d = []; d[ax] = s; d[u] = da; d[w] = db; const n = V.norm(d), p = []; p[ax] = s * h[ax] + n[ax] * r; p[u] = a * h[u] + n[u] * r; p[w] = b * h[w] + n[w] * r; this.v(p[0] + x, p[1] + y, p[2] + z, n[0], n[1], n[2], p[u], p[w]); }
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = base + j * (N + 1) + i; if (s > 0) { this.tri(q, q + 1, q + N + 2); this.tri(q, q + N + 2, q + N + 1); } else { this.tri(q, q + N + 2, q + 1); this.tri(q, q + N + 1, q + N + 2); } } }
      return this;
    }
    // 環をつないだ面。rings[i][j]=[x,y,z]。法線は隣との差から滑らかに作る
    loft(rings, o = {}) {
      const R = rings.length, S = rings[0].length, closed = o.closed !== false, base = this.n, W = closed ? S + 1 : S; let vlen = 0;
      const P = (i, j) => rings[clamp(i, 0, R - 1)][closed ? (j + S) % S : clamp(j, 0, S - 1)];
      for (let i = 0; i < R; i++) { if (i) vlen += V.len(V.sub(P(i, 0), P(i - 1, 0))); let ulen = 0; for (let j = 0; j < W; j++) { const p = P(i, j); if (j) ulen += V.len(V.sub(p, P(i, j - 1))); let a = V.sub(P(i, j + 1), P(i, j - 1)), b = V.sub(P(i + 1, j), P(i - 1, j)); if (V.len(a) < 1e-6) a = V.sub(P(i ? i - 1 : 1, j + 1), P(i ? i - 1 : 1, j - 1)); let n = V.cross(a, b); if (o.flip) n = V.mul(n, -1); this.v(...p, ...n, o.u ? o.u(i, j) : ulen, o.vv ? o.vv(i, j) : vlen); } }
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < W - 1; j++) { const q = base + i * W + j; if (o.flip) { this.tri(q, q + W + 1, q + 1); this.tri(q, q + W, q + W + 1); } else { this.tri(q, q + 1, q + W + 1); this.tri(q, q + W + 1, q + W); } } return this;
    }
    // 回転体。prof=[[半径,高さ],...]（軸は y、下から上へ）
    lathe(prof, seg = 16, o = {}) {
      const base = this.n, a1 = o.arc || TAU; let vl = 0;
      for (let i = 0; i < prof.length; i++) { const p = prof[i], a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)]; if (i) vl += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]); let nr = b[1] - a[1], ny = a[0] - b[0]; for (let j = 0; j <= seg; j++) { const t = j / seg * a1, c = Math.cos(t), s = Math.sin(t); this.v(p[0] * c, p[1], p[0] * s, nr * c, ny, nr * s, j / seg * (o.ur || 1), o.vr ? vl * o.vr : vl); } }
      const W = seg + 1; for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) { const q = base + i * W + j; this.tri(q, q + W, q + W + 1); this.tri(q, q + W + 1, q + 1); } return this;
    }
    // 管。path=[[x,y,z],...], r=数値か各点の半径
    tube(path, r, seg = 8, caps = true) {
      const n = path.length, rr = i => typeof r === 'number' ? r : r[i], rings = []; let up = null;
      for (let i = 0; i < n; i++) { const t = V.norm(V.sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])); if (!up) up = Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; const x = V.norm(V.cross(up, t)), y = V.cross(t, x); up = y; const g = []; for (let j = 0; j < seg; j++) { const a = j / seg * TAU, c = Math.cos(a) * rr(i), s = Math.sin(a) * rr(i); g.push([path[i][0] + x[0] * c + y[0] * s, path[i][1] + x[1] * c + y[1] * s, path[i][2] + x[2] * c + y[2] * s]); } rings.push(g); }
      this.loft(rings); if (caps) { this.cap(rings[0], true); this.cap(rings[n - 1], false); } return this;
    }
    cap(ring, flip) { let c = [0, 0, 0]; for (const p of ring) c = V.add(c, p); c = V.mul(c, 1 / ring.length); let n = V.norm(V.cross(V.sub(ring[1], ring[0]), V.sub(ring[2], ring[1]))); if (flip) n = V.mul(n, -1); const i = this.v(...c, ...n, 0, 0); for (const p of ring) this.v(...p, ...n, p[0] - c[0], p[2] - c[2]); const S = ring.length; for (let j = 0; j < S; j++) flip ? this.tri(i, i + 1 + (j + 1) % S, i + 1 + j) : this.tri(i, i + 1 + j, i + 1 + (j + 1) % S); return this; }
    ball(x, y, z, rx, ry = rx, rz = rx, seg = 14, rows = 9) { const o = this.m, t = M.trs(x, y, z, 0, 1, 1, 1); this.m = o ? M.mul(o, t) : t; const base = this.n; for (let i = 0; i <= rows; i++) { const a = -Math.PI / 2 + i / rows * Math.PI, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= seg; j++) { const b = j / seg * TAU, X = c * Math.cos(b), Z = c * Math.sin(b); this.v(X * rx, s * ry, Z * rz, X / rx, s / ry, Z / rz, j / seg, i / rows); } } const W = seg + 1; for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const q = base + i * W + j; this.tri(q, q + W, q + W + 1); this.tri(q, q + W + 1, q + 1); } this.m = o; return this; }
    // 平らな多角形（xz 平面, y）
    poly(pts, y, up = 1) { let A = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; A += p[1] * q[0] - q[1] * p[0]; }); const ccw = (A > 0) === (up > 0), i0 = this.n; for (const p of pts) this.v(p[0], y, p[1], 0, up, 0, p[0], p[1]); for (let i = 1; i < pts.length - 1; i++) ccw ? this.tri(i0, i0 + i, i0 + i + 1) : this.tri(i0, i0 + i + 1, i0 + i); return this; }
    add(g, m) { // 別の形状を行列つきで取り込む
      const o = this.m; this.m = null; while (this.n + g.n > this.room) this._alloc(this.room * 2); const base = this.n; this.b.set(g.b.subarray(0, g.n * 32), base * 32);
      if (m) for (let k = 0; k < g.n; k++) { const q = (base + k) * 8, f = this.f, x = f[q], y = f[q + 1], z = f[q + 2], w = this.i[q + 3], nx = (w << 22 >> 22), ny = (w << 12 >> 22), nz = (w << 2 >> 22); f[q] = m[0] * x + m[4] * y + m[8] * z + m[12]; f[q + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; f[q + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; const A = m[0] * nx + m[4] * ny + m[8] * nz, B = m[1] * nx + m[5] * ny + m[9] * nz, C = m[2] * nx + m[6] * ny + m[10] * nz, l = 511 / (Math.hypot(A, B, C) || 1); this.i[q + 3] = (Math.round(A * l) & 1023) | (Math.round(B * l) & 1023) << 10 | (Math.round(C * l) & 1023) << 20; }
      this.n += g.n; const need = this.ni + g.ni; if (need > this.idx.length) { const z = new Uint32Array(Math.max(need, this.idx.length * 2)); z.set(this.idx); this.idx = z; } for (let k = 0; k < g.ni; k++) this.idx[this.ni + k] = g.idx[k] + base; this.ni = need; this.m = o; return this;
    }
    bounds() { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], f = this.f; for (let k = 0; k < this.n; k++) for (let a = 0; a < 3; a++) { const v = f[k * 8 + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; } return b; }
  }

  /* ---- WebGL2 ---- */
  let gl = null; const G = { ext: {}, info: {}, live: new Set() };
  G.init = function (canvas) {
    gl = G.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
    for (const e of ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic', 'KHR_parallel_shader_compile', 'EXT_disjoint_timer_query_webgl2', 'WEBGL_debug_renderer_info']) G.ext[e] = gl.getExtension(e);
    const d = G.ext.WEBGL_debug_renderer_info; G.info.renderer = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); G.info.soft = /swiftshader|llvmpipe|software|basic render/i.test(G.info.renderer); G.info.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE); G.info.samples = gl.getParameter(gl.MAX_SAMPLES); G.info.float = !!G.ext.EXT_color_buffer_float;
    G.empty = gl.createVertexArray(); return gl;
  };
  const UNITS = ['uAlb', 'uNrm', 'uShS', 'uShD', 'uEnv', 'uLit', 'uOcc', 'uFol', 'uNoi', 'uProbe', 'uDec', 'uSky', 'uT0', 'uT1', 'uT2', 'uT3']; G.unit = Object.fromEntries(UNITS.map((n, i) => [n, i])); G.unit.uProbe2 = 10; G.unit.uT4 = 9; // 路面だけが使う（路面は uDec を使わない）
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp samplerCube;precision highp sampler3D;precision highp sampler2DShadow;\n';
  G.chunks = {};
  // プログラムは作るだけ作り、使う瞬間に結果を確かめる（並列コンパイルを活かす）
  G.program = function (name, vs, fs, defs = '') {
    const p = gl.createProgram(), P = { name, p, u: null, ok: false }, d = defs.split(/\s+/).filter(Boolean).map(x => '#define ' + x.replace('=', ' ') + '\n').join(''), inc = s => s.replace(/#include (\w+)/g, (_, n) => { if (!G.chunks[n]) throw new Error('chunk ' + n); return inc(G.chunks[n]); });
    P.sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, HEAD + d + inc(s)); gl.compileShader(h); gl.attachShader(p, h); return h; });
    ['aPos', 'aNrm', 'aUV', 'aCol', 'aMat', 'iA', 'iB', 'iC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); return P;
  };
  G.ready = P => P.ok || !G.ext.KHR_parallel_shader_compile || gl.getProgramParameter(P.p, G.ext.KHR_parallel_shader_compile.COMPLETION_STATUS_KHR);
  G.use = function (P) {
    if (!P.ok) {
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { if (gl.isContextLost()) return P; const log = P.sh.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(P.p); throw new Error('シェーダー ' + P.name + ': ' + log.slice(0, 900)); }
      P.sh.forEach(s => gl.deleteShader(s)); P.ok = true; P.u = {}; gl.useProgram(P.p); const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), l = gl.getUniformLocation(P.p, a.name), k = a.name.replace('[0]', ''); if (l) { P.u[k] = l; if (G.unit[k] !== undefined) gl.uniform1i(l, G.unit[k]); } }
      const b = gl.getUniformBlockIndex(P.p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(P.p, b, 0);
    } else gl.useProgram(P.p); return P;
  };
  G.bind = (name, tex, target = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + G.unit[name]); gl.bindTexture(target, tex); };
  G.tex = function (o) { // o:{target,w,h,d,ifmt,levels,wrap,min,mag,aniso,cmp}
    const T = o.target || gl.TEXTURE_2D, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(T, t);
    if (T === gl.TEXTURE_2D_ARRAY || T === gl.TEXTURE_3D) gl.texStorage3D(T, o.levels || 1, o.ifmt, o.w, o.h, o.d); else gl.texStorage2D(T, o.levels || 1, o.ifmt, o.w, o.h);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, o.min || ((o.levels || 1) > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, o.mag || gl.LINEAR); const w = o.wrap || gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, w); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w); if (T === gl.TEXTURE_3D) gl.texParameteri(T, gl.TEXTURE_WRAP_R, w);
    if (o.cmp) { gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(T, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    const a = G.ext.EXT_texture_filter_anisotropic; if (o.aniso && a) gl.texParameterf(T, a.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, gl.getParameter(a.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t;
  };
  G.fbo = function (colors, depth) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); if (!colors.length) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } return f; };
  G.full = () => { gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  // 頂点配列をGPUへ。戻り値の draw() で描く
  G.mesh = function (geo, inst) {
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, geo.b.subarray(0, geo.n * 32), gl.STATIC_DRAW); G.layout(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); const big = geo.n > 65535; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? geo.idx.subarray(0, geo.ni) : new Uint16Array(geo.idx.subarray(0, geo.ni)), gl.STATIC_DRAW);
    const m = { vao, vb, ib, n: geo.ni, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, sz: big ? 4 : 2, box: geo.n ? geo.bounds() : null, draw(a = 0, c = m.n) { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, c, m.type, a * m.sz); }, inst(count, a = 0, c = m.n) { gl.bindVertexArray(m.ivao || vao); gl.drawElementsInstanced(gl.TRIANGLES, c, m.type, a * m.sz, count); }, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); if (m.ibuf) gl.deleteBuffer(m.ibuf); } };
    if (inst) { m.ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.ibuf); gl.bufferData(gl.ARRAY_BUFFER, inst.data, inst.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); m.count = inst.data.length / 8; for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(5 + i, 1); } }
    gl.bindVertexArray(null); return m;
  };
  G.layout = () => { [[3, gl.FLOAT, false, 0], [4, gl.INT_2_10_10_10_REV, true, 12], [2, gl.FLOAT, false, 16], [4, gl.UNSIGNED_BYTE, true, 24], [4, gl.UNSIGNED_BYTE, false, 28]].forEach((a, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], a[1], a[2], 32, a[3]); }); };
  // インスタンスの開始位置をずらして描く（区画ごとの間引き用）
  G.instRange = function (m, first, count, a = 0, c = m.n) { gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.ibuf); for (let i = 0; i < 2; i++) gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 32, first * 32 + i * 16); gl.drawElementsInstanced(gl.TRIANGLES, c, m.type, a * m.sz, count); };
  Object.assign(K, { TAU, clamp, lerp, smooth, wrapPi, damp, rng, noise2, fbm2, hash2, V, M, Geo, G, boxVisible });
})();
