/* コース: 中心線・高低差・走行ライン・路面・縁石・地形 */
(function () {
  'use strict';
  const K = window.KART, { G, Geo, clamp, lerp, smooth, noise2, fbm2, rng, Tex } = K;
  const S = .25; // 旧版の座標 → m
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  K.buildTrack = function (st) {
    const P = st.points.map(p => [(p[0] - 1190) * S * (st.scale || 1), (p[1] - 690) * S * (st.scale || 1)]), H = st.heights, n = P.length, raw = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) { const t = k / 40, g = (a, j) => a[(i + j + n) % n]; raw.push([cr(g(P, -1)[0], g(P, 0)[0], g(P, 1)[0], g(P, 2)[0], t), cr(g(P, -1)[1], g(P, 0)[1], g(P, 1)[1], g(P, 2)[1], t), cr(g(H, -1), g(H, 0), g(H, 1), g(H, 2), t)]); }
    // 1m間隔に取り直し、角ばりをならす
    const cum = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L0 = cum[raw.length], N = Math.round(L0), T = { n: N, x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), tx: new Float32Array(N), tz: new Float32Array(N), k: new Float32Array(N), bank: new Float32Array(N), line: new Float32Array(N), vmax: new Float32Array(N), sl: new Float32Array(N) };
    let j = 0; for (let i = 0; i < N; i++) { const s = (i / N * L0 + (st.start ?? 62)) % L0; if (cum[j] > s) j = 0; while (cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length]; T.x[i] = lerp(a[0], b[0], t); T.z[i] = lerp(a[1], b[1], t); T.y[i] = lerp(a[2], b[2], t); }
    const w = i => (i % N + N) % N, sm = (A, r, it) => { for (let q = 0; q < it; q++) { const o = A.slice(); let sum = 0; for (let k = -r; k <= r; k++) sum += o[w(k)]; for (let i = 0; i < N; i++) { A[i] = sum / (2 * r + 1); sum += o[w(i + r + 1)] - o[w(i - r)]; } } };
    sm(T.x, 5, 2); sm(T.z, 5, 2); sm(T.y, 12, 3);
    const hw = T.hw = st.width * .0475; let len = 0; T.s = new Float32Array(N + 1); for (let i = 0; i < N; i++) { T.s[i] = len; len += Math.hypot(T.x[w(i + 1)] - T.x[i], T.z[w(i + 1)] - T.z[i]); } T.s[N] = len; T.len = len; T.step = len / N;
    for (let i = 0; i < N; i++) { const a = w(i - 1), b = w(i + 1), dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a], l = Math.hypot(dx, dz); T.tx[i] = dx / l; T.tz[i] = dz / l; T.sl[i] = (T.y[b] - T.y[a]) / l; }
    for (let i = 0; i < N; i++) { const a = w(i - 2), b = w(i + 2); T.k[i] = (T.tx[a] * T.tz[b] - T.tz[a] * T.tx[b]) / (4 * T.step); } sm(T.k, 3, 2); // +なら右カーブ
    for (let i = 0; i < N; i++) T.bank[i] = clamp(-T.k[i] * 3.2, -.09, .09); sm(T.bank, 9, 2);
    // 走行ライン: 道幅の中でいちばん曲がりの緩い線を、少しずつ引き寄せて求める
    const lim = hw - 1.5, U = T.line; for (let it = 0; it < 420; it++) { const h = it < 200 ? 9 : it < 330 ? 5 : 2; for (let i = 0; i < N; i++) { const a = w(i - h), b = w(i + h), ax = T.x[a] - T.tz[a] * U[a], az = T.z[a] + T.tx[a] * U[a], bx = T.x[b] - T.tz[b] * U[b], bz = T.z[b] + T.tx[b] * U[b], mx = (ax + bx) / 2 - T.x[i], mz = (az + bz) / 2 - T.z[i], u = -mx * T.tz[i] + mz * T.tx[i]; U[i] = clamp(lerp(U[i], u, .6), -lim, lim); } }
    sm(U, 3, 2); T.lk = new Float32Array(N); { const X = i => T.x[i] - T.tz[i] * U[i], Z = i => T.z[i] + T.tx[i] * U[i]; for (let i = 0; i < N; i++) { const a = w(i - 4), b = w(i + 4), ax = X(i) - X(a), az = Z(i) - Z(a), bx = X(b) - X(i), bz = Z(b) - Z(i); T.lk[i] = (ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz) * (Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2); } sm(T.lk, 3, 1); }
    T.maxK = Math.max(...T.k.map(Math.abs)); T.wrap = w;
    // 格子で最寄り点を引く
    const cell = 16, grid = new Map(), key = (x, z) => (x + 500) * 1000 + z + 500; for (let i = 0; i < N; i += 2) { const k = key(Math.floor(T.x[i] / cell), Math.floor(T.z[i] / cell)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    T.nearest = function (x, z, hint) {
      let b = -1, d = 1e12; const q = i => { i = w(i); const e = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (e < d) { d = e; b = i; } };
      if (hint >= 0) { for (let o = -14; o <= 26; o++) q(hint + o); if (d < 900) return b; b = -1; d = 1e12; }
      const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let r = 0; r < 40; r++) { for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (Math.max(Math.abs(a), Math.abs(c)) === r) { const l = grid.get(key(cx + a, cz + c)); if (l) l.forEach(q); } if (b >= 0 && d < (r * cell) ** 2) break; } q(b - 1); q(b + 1); return b;
    };
    // 位置 → 区間の中での走行距離 s、中心からの横ずれ u
    T.locate = function (x, z, hint, o = {}) { let i = T.nearest(x, z, hint), dx = x - T.x[i], dz = z - T.z[i], f = (dx * T.tx[i] + dz * T.tz[i]) / T.step; if (f < 0) { i = w(i - 1); dx = x - T.x[i]; dz = z - T.z[i]; f = (dx * T.tx[i] + dz * T.tz[i]) / T.step; } f = clamp(f, 0, 1); const k = w(i + 1), tx = lerp(T.tx[i], T.tx[k], f), tz = lerp(T.tz[i], T.tz[k], f), px = lerp(T.x[i], T.x[k], f), pz = lerp(T.z[i], T.z[k], f); o.i = i; o.f = f; o.s = (T.s[i] + f * T.step) % len; o.u = -(x - px) * tz + (z - pz) * tx; o.tx = tx; o.tz = tz; o.y = lerp(T.y[i], T.y[k], f); o.bank = lerp(T.bank[i], T.bank[k], f); o.sl = lerp(T.sl[i], T.sl[k], f); return o; };
    T.at = function (s, u = 0) { s = ((s % len) + len) % len; let i = Math.min(N - 1, Math.floor(s / T.step)); const f = s / T.step - i, k = w(i + 1), tx = lerp(T.tx[i], T.tx[k], f), tz = lerp(T.tz[i], T.tz[k], f), l = Math.hypot(tx, tz); return { i, x: lerp(T.x[i], T.x[k], f) - tz / l * u, z: lerp(T.z[i], T.z[k], f) + tx / l * u, y: lerp(T.y[i], T.y[k], f) + T.surf(u, lerp(T.bank[i], T.bank[k], f)), tx: tx / l, tz: tz / l, k: T.k[i], line: lerp(U[i], U[k], f) }; };
    // 横断面: 中央が少し高く、外は緩く下がる。縁石は少し盛り上がる
    T.surf = (u, bank) => { const a = Math.abs(u), e = Math.min(a, hw); return bank * u * (a > hw + 6 ? (hw + 6) / a : 1) - .012 * e * e / hw - Math.max(0, a - hw) * .02; };
    T.wall = hw + (st.verge ?? 4.6); // 壁の位置（中心から）
    // 縁石: 曲がりの内側と、出口の外側
    T.curb = new Int8Array(N); for (let i = 0; i < N; i++) { const k = T.k[i]; if (Math.abs(k) > .011) { const r = k > 0 ? 1 : 2; for (let q = -5; q <= 5; q++) T.curb[w(i + q)] |= r; for (let q = 14; q <= 30; q++) if (Math.abs(T.k[w(i + q)]) < .012) T.curb[w(i + q)] |= 3 - r; } }
    T.curbAt = (i, u) => { const a = Math.abs(u) - hw; return a > -.1 && a < 1.0 && (T.curb[i] & (u > 0 ? 1 : 2)); };
    return T;
  };
  // 色つきの帯メッシュを区画に分けて返す
  const chunked = (g, marks) => { const ch = []; for (let i = 0; i < marks.length; i++) { const a = marks[i], b = i + 1 < marks.length ? marks[i + 1] : g.ni; if (b <= a) continue; const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = a; k < b; k++) { const q = g.idx[k] * 8; for (let c = 0; c < 3; c++) { const v = g.f[q + c]; if (v < box[c]) box[c] = v; if (v > box[c + 3]) box[c + 3] = v; } } ch.push({ first: a, count: b - a, box }); } return ch; };
  K.chunked = chunked;
  K.buildRoad = function (T, st) {
    const g = new Geo(16000), marks = [], hw = T.hw, cs = [-hw - .55, -hw, -hw + .6, -hw * .62, -hw * .3, 0, hw * .3, hw * .62, hw - .6, hw, hw + .55], n = Math.round(T.len / 1.6), W = cs.length;
    for (let j = 0; j <= n; j++) { const s = j / n * T.len, c = T.at(s === T.len ? 0 : s), br = clamp(Math.abs(T.lk[c.i]) * 26, .25, 1); for (let q = 0; q < W; q++) { const u = cs[q], out = q === 0 || q === W - 1, y = c.y - T.surf(0, 0) + T.surf(u, T.bank[c.i]) - (out ? .34 : 0), nx = -c.tz * u + c.x, nz = c.tx * u + c.z, bk = T.bank[c.i]; g.c = [clamp(c.line / hw * .5 + .5, 0, 1), br, hw / 12, 1]; const sl = T.sl[c.i]; g.v(nx, y, nz, -c.tx * sl + c.tz * bk, 1, -c.tz * sl - c.tx * bk, u, s); } }
    for (let j = 0; j < n; j++) { if (j % 20 === 0) marks.push(g.ni); for (let q = 0; q < W - 1; q++) { const a = j * W + q; g.tri(a, a + W + 1, a + W); g.tri(a, a + 1, a + W + 1); } }
    return { mesh: G.mesh(g), chunks: chunked(g, marks) };
  };
  K.buildCurbs = function (g, T, st) {
    const hw = T.hw, L = Tex.id('worn'), A = st.curb[0], B = st.curb[1], m = Math.round(T.len), prof = [[-.10, .0], [.06, .035], [.42, .055], [.78, .045], [.98, -.02], [1.05, -.25]];
    for (let j = 0; j < m; j++) { const s = j / m * T.len, i = Math.min(T.n - 1, Math.floor(s / T.step)); for (const sd of [1, -1]) { if (!(T.curb[i] & (sd > 0 ? 1 : 2))) continue; const c = (j >> 1) & 1 ? A : B; g.color(c).mat(L, 1.1); const p = T.at(s), q = T.at(s + T.len / m), P = (o, k) => { const u = sd * (hw + prof[k][0]); return [o.x - o.tz * u, o.y - T.surf(0, 0) + T.surf(sd * hw, T.bank[o.i]) + prof[k][1], o.z + o.tx * u]; }; for (let k = 0; k < prof.length - 1; k++) { const a = P(p, k), b = P(p, k + 1), d = P(q, k), e = P(q, k + 1), y0 = s % 3, u0 = k * .3; sd > 0 ? g.quad(a, b, e, d, u0, y0, u0 + .3, y0 + 1) : g.quad(b, a, d, e, u0, y0, u0 + .3, y0 + 1); } } }
  };
  /* ---- 地形 ---- */
  K.buildTerrain = function (T, st, H) {
    const pad = st.pad || 120, b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < T.n; i++) { b[0] = Math.min(b[0], T.x[i]); b[1] = Math.min(b[1], T.z[i]); b[2] = Math.max(b[2], T.x[i]); b[3] = Math.max(b[3], T.z[i]); }
    const cs = 2.5, x0 = b[0] - pad, z0 = b[1] - pad, gn = Math.ceil((b[2] - b[0] + pad * 2) / cs) + 1, gm = Math.ceil((b[3] - b[1] + pad * 2) / cs) + 1, W = { x0, z0, w: (gn - 1) * cs, d: (gm - 1) * cs, gn, gm, cs };
    // 粗い格子で「周りの道の高さ」をならして求める
    const q = 10, cn = Math.ceil(W.w / q) + 2, cm = Math.ceil(W.d / q) + 2, co = new Float32Array(cn * cm); for (let j = 0; j < cm; j++) for (let i = 0; i < cn; i++) { const x = x0 + i * q, z = z0 + j * q; let a = 0, s = 0; for (let k = 0; k < T.n; k += 8) { const d = (T.x[k] - x) ** 2 + (T.z[k] - z) ** 2, v = 1 / (d * d + 4000); a += v; s += v * T.y[k]; } co[j * cn + i] = s / a; }
    const coarse = (x, z) => { const u = clamp((x - x0) / q, 0, cn - 1.001), v = clamp((z - z0) / q, 0, cm - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j; return lerp(lerp(co[j * cn + i], co[j * cn + i + 1], f), lerp(co[(j + 1) * cn + i], co[(j + 1) * cn + i + 1], f), g); };
    const loc = {}, gh = new Float32Array(gn * gm), du = new Float32Array(gn * gm);
    const height = W.height = (x, z) => { T.locate(x, z, -1, loc); const a = Math.abs(loc.u), out = a - T.hw, near = loc.y + T.surf(loc.u, loc.bank); W._d = a; const far = coarse(x, z) + (st.hills ? st.hills(x, z, a) * smooth(T.wall + 4, T.wall + 60, a) : 0); let y = lerp(near, far, smooth(T.wall + 2.5, T.wall + 26, a)); if (out < .25) y -= .16 * smooth(.25, -.6, out) + .1; else if (out > 1.2) y += noise2(x * .7, z * .7, 3) * .035 * smooth(1.2, 3, out); if (H) y = H(x, z, y, a); return y; };
    const g = new Geo(gn * gm + 9000); for (let j = 0; j < gm; j++) for (let i = 0; i < gn; i++) { gh[j * gn + i] = height(x0 + i * cs, z0 + j * cs); du[j * gn + i] = W._d; } W.gh = gh; W.du = du;
    W.sample = (x, z) => { const u = clamp((x - x0) / cs, 0, gn - 1.001), v = clamp((z - z0) / cs, 0, gm - 1.001), i = u | 0, j = v | 0, f = u - i, h = v - j; return lerp(lerp(gh[j * gn + i], gh[j * gn + i + 1], f), lerp(gh[(j + 1) * gn + i], gh[(j + 1) * gn + i + 1], f), h); };
    for (let j = 0; j < gm; j++) for (let i = 0; i < gn; i++) { const k = j * gn + i, a = gh[j * gn + Math.max(0, i - 1)], c = gh[j * gn + Math.min(gn - 1, i + 1)], d = gh[Math.max(0, j - 1) * gn + i], e = gh[Math.min(gm - 1, j + 1) * gn + i], x = x0 + i * cs, z = z0 + j * cs, nx = (a - c) / (2 * cs), nz = (d - e) / (2 * cs); g.c = [...st.splat(x, z, du[k] - T.hw, Math.hypot(nx, nz), T.wall - T.hw)]; g.v(x, gh[k], z, nx, 1, nz); }
    const marks = [], B = 20; for (let J = 0; J < gm - 1; J += B) for (let I = 0; I < gn - 1; I += B) { marks.push(g.ni); for (let j = J; j < Math.min(gm - 1, J + B); j++) for (let i = I; i < Math.min(gn - 1, I + B); i++) { const a = j * gn + i; if ((i + j) & 1) { g.tri(a, a + gn, a + 1); g.tri(a + 1, a + gn, a + gn + 1); } else { g.tri(a, a + gn, a + gn + 1); g.tri(a, a + gn + 1, a + 1); } } }
    // 外側の遠景（盤の縁から外へ広げる）
    const per = [], ed = 26; for (let i = 0; i < ed; i++) per.push([i / ed, 0]); for (let i = 0; i < ed; i++) per.push([1, i / ed]); for (let i = 0; i < ed; i++) per.push([1 - i / ed, 1]); for (let i = 0; i < ed; i++) per.push([0, 1 - i / ed]);
    const rings = [0, .03, .09, .18, .32, .5, .75, 1], base = g.n, cx = x0 + W.w / 2, cz = z0 + W.d / 2, pn = per.length, pos = []; for (const r of rings) for (const p of per) { const ex = x0 + p[0] * W.w, ez = z0 + p[1] * W.d, dx = ex - cx, dz = ez - cz, l = Math.hypot(dx, dz), x = ex + dx / l * r * 2100, z = ez + dz / l * r * 2100, e = W.sample(ex, ez); pos.push([x, r === 0 ? e - .02 : lerp(e, (st.far ? st.far(x, z, r * 2100) : 0), smooth(0, .18, r)), z, r]); }
    pos.forEach((p, k) => { const R = Math.floor(k / pn), i = k % pn, a = pos[R * pn + (i + 1) % pn], c = pos[R * pn + (i + pn - 1) % pn], d = pos[Math.min(rings.length - 1, R + 1) * pn + i], e = pos[Math.max(0, R - 1) * pn + i]; let n = K.V.cross(K.V.sub(a, c), K.V.sub(d, e)); if (n[1] < 0) n = n.map(v => -v); n = K.V.norm(n); g.c = [...st.splat(p[0], p[2], 200, Math.hypot(n[0], n[2]) / Math.max(.1, n[1]), 5)]; g.v(p[0], p[1], p[2], ...n); });
    marks.push(g.ni); for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < pn; i++) { const a = base + r * pn + i, c = base + r * pn + (i + 1) % pn; g.tri(a, c, c + pn); g.tri(a, c + pn, a + pn); }
    // 面の向きをそろえる（上向き）
    for (let k = 0; k < g.ni; k += 3) { const [a, c, d] = [g.idx[k] * 8, g.idx[k + 1] * 8, g.idx[k + 2] * 8], f = g.f; if ((f[c + 2] - f[a + 2]) * (f[d] - f[a]) - (f[c] - f[a]) * (f[d + 2] - f[a + 2]) < 0) { const t = g.idx[k + 1]; g.idx[k + 1] = g.idx[k + 2]; g.idx[k + 2] = t; } }
    W.terrain = { mesh: G.mesh(g), chunks: chunked(g, marks) }; return W;
  };
})();
