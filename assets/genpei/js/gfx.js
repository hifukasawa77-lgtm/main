/* 源平争乱記 — 描画（規則には触らない）
 *   fit()     画面の実寸に合わせてキャンバスの画素を増やす。座標は 1440×810 のまま
 *   mapLayer()地図・川・街道・版図を1枚に焼いて控える（動かしたとき・月や持ち主が変わったときだけ描き直す）
 *   field()   合戦の盤面の地形を、規則の地形（TERRAIN）から描き起こす。絵と規則が食い違わない
 *   Fx        矢・太刀筋・土煙・数字などの、短い演出
 *   Cine      題字や選択画面の、ゆっくり動く絵 */
(function (root) {
  'use strict';
  const W = 1440, H = 810, MW = 1672, MH = 941, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const REDUCED = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hex = (h) => { const n = parseInt(String(h).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgba = (h, a) => { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const G = { scale: 1, cap: 2, REDUCED, errors: [] };

  /* ---------- 解像度 ---------- */
  let canvas = null, slow = 0, lastT = 0;
  G.fit = (c) => {
    canvas = c || canvas; if (!canvas) return;
    canvas.dataset.logicalWidth = W; canvas.dataset.logicalHeight = H;
    const r = canvas.getBoundingClientRect(), want = clamp(Math.ceil((r.width || W) * (root.devicePixelRatio || 1) / W * 4) / 4, 1, G.cap);
    if (canvas.width !== Math.round(W * want)) { canvas.width = Math.round(W * want); canvas.height = Math.round(H * want); }
    G.scale = want; const x = canvas.getContext('2d'); x.setTransform(want, 0, 0, want, 0, 0); x.imageSmoothingQuality = 'high';
  };
  /* 遅い端末では画素を減らす（1倍まで）。動きを取る */
  G.pace = (now) => {
    const d = now - lastT; lastT = now; if (d <= 0 || d > 400 || G.scale <= 1) return;
    slow = clamp(slow + (d > 45 ? 1 : -0.5), 0, 90); if (slow >= 90) { slow = 0; G.cap = Math.max(1, G.scale - 0.5); G.fit(); }
  };

  /* ---------- 地図 ---------- */
  const T = {}; let loading = null;
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  G.loadTerrain = () => loading || (loading = Promise.all(['land', 'sea', 'field', 'relief'].map((k) => load(`assets/sengoku/map/terrain-${k}.webp`).then((i) => { T[k] = i; }))).then(() => {
    const M = root.SengokuMapGL; if (M && T.land && T.sea && T.field && T.relief && M.state === 'idle') M.init(T); return !!(M && M.ready);
  }));
  const gl = () => { const M = root.SengokuMapGL; return M && M.ready ? M : null; };
  const season = (m) => [m === 1 || m === 2 ? 1 : m === 12 ? 0.7 : m === 3 ? 0.35 : 0, m === 11 ? 1 : m === 10 ? 0.6 : 0, m === 4 ? 1 : m === 3 ? 0.45 : 0];
  let shapes = null; const paths = {};
  const line = (p, a, n) => { p.moveTo(a[0], a[1]); for (let i = 2; i < n; i += 2) p.lineTo(a[i], a[i + 1]); };
  G.shape = (pid) => {
    if (!shapes) shapes = root.GENPEI_PROVINCE_SHAPES || { p: {} };
    if (paths[pid]) return paths[pid]; const s = shapes.p[pid]; if (!s) return null;
    const p = new Path2D(); for (const a of s) { line(p, a, a.length); p.closePath(); } return (paths[pid] = p);
  };
  /* 押した所が、どの国の土地か（mx,my は 0..1） */
  const probe = cv(1, 1).getContext('2d');
  G.provinceAt = (mx, my) => { if (!shapes) G.shape(''); for (const id of Object.keys(shapes.p)) if (probe.isPointInPath(G.shape(id), mx * MW, my * MH)) return id; return null; };
  let net = null;
  const network = () => { if (net) return net; const N = root.SENGOKU_NETWORK; if (!N) return (net = { rivers: [], roads: [] });
    const conv = (o) => { const p = new Path2D(), q = new Path2D(), n = o.e || o.p.length; o.p.forEach((v, i) => { i ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1]); if (i < n) { i ? q.lineTo(v[0], v[1]) : q.moveTo(v[0], v[1]); } }); return { w: o.w || 1, k: o.k, full: p, dry: q }; };
    return (net = { rivers: N.rivers.map(conv), roads: N.roads.filter((r) => r.k !== 9).map(conv) }); };

  const layers = {}; let glOwner = '';
  const tmp = {}; const scratch = (k, w, h) => { const c = tmp[k] || (tmp[k] = cv(w, h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.shadowColor = 'transparent'; x.clearRect(0, 0, w, h); return x; };

  /* 版図。内側ほど薄く、よその家と接する縁だけ濃い（縁は、外側をぼかした影を内側へ落として作る） */
  const territory = (x, view, rect, q, o, still) => {
    const k = view.s / MW, w = x.canvas.width, h = x.canvas.height, by = {};
    for (const [pid, fid] of Object.entries(o.owners)) if (fid && G.shape(pid)) (by[fid] || (by[fid] = [])).push(pid);
    const place = (c) => c.setTransform(q * k, 0, 0, q * k, (view.ox - rect.x) * q, (view.oy - rect.y) * q);
    for (const [fid, ids] of Object.entries(by)) {
      const col = o.colors[fid] || '#94a3b8', a = scratch('a', w, h); place(a); a.fillStyle = a.strokeStyle = col; a.lineWidth = 1.2 / k; a.lineJoin = 'round';
      for (const id of ids) { a.fill(G.shape(id)); a.stroke(G.shape(id)); }
      x.globalAlpha = o.tint; x.drawImage(a.canvas, 0, 0); x.globalAlpha = 1;
      if (!still) continue;
      const b = scratch('b', w, h); b.fillStyle = '#000'; b.fillRect(0, 0, w, h); b.globalCompositeOperation = 'destination-out'; b.drawImage(a.canvas, 0, 0);
      const c = scratch('c', w, h); c.shadowOffsetX = w * 2;
      for (const [blur, n, cc] of [[13 * q, 1, col], [3 * q, 2, col], [1.1 * q, 1, '#fff6dc']]) { c.shadowBlur = blur; c.shadowColor = cc; for (let i = 0; i < n; i++) c.drawImage(b.canvas, -w * 2, 0); }
      c.shadowColor = 'transparent'; c.globalCompositeOperation = 'destination-in'; c.drawImage(a.canvas, 0, 0);
      x.globalAlpha = o.edge; x.drawImage(c.canvas, 0, 0); x.globalAlpha = 1;
    }
    // 国ざかい
    x.save(); place(x); x.lineJoin = 'round'; x.strokeStyle = 'rgba(20,12,4,.42)'; x.lineWidth = 0.9 / k;
    for (const id of Object.keys(shapes.p)) x.stroke(G.shape(id));
    if (o.focus && G.shape(o.focus)) { x.fillStyle = 'rgba(255,240,196,.13)'; x.fill(G.shape(o.focus)); x.strokeStyle = 'rgba(30,18,4,.8)'; x.lineWidth = 4.4 / k; x.stroke(G.shape(o.focus)); x.strokeStyle = '#ffd977'; x.lineWidth = 2 / k; x.stroke(G.shape(o.focus)); }
    x.restore();
  };
  /* id=図の名 rect=描く枠 view={ox,oy,s}=地図の左上と横幅（どちらも論理座標） */
  G.mapLayer = (ctx, id, rect, view, o) => {
    const now = performance.now(), q = G.scale, M = gl(), L = layers[id] || (layers[id] = { cv: cv(1, 1), key: '', at: 0, still: false });
    if (!shapes) G.shape('');
    const own = Object.entries(o.owners).map((e) => e[1] || '-').join(), key = [rect.x, rect.y, rect.w, rect.h, view.ox.toFixed(2), view.oy.toFixed(2), view.s.toFixed(2), q, o.month, o.focus || '', o.tint, !!M, !!o.fallback, own].join('|');
    const changed = key !== L.key; if (changed) { L.quick = now - L.at < 160 && L.key !== ''; L.key = key; L.at = now; L.still = false; }
    if (changed || (!L.still && now - L.at > 170)) {
      const still = !changed || !L.quick; L.still = still;
      const w = Math.round(rect.w * q), h = Math.round(rect.h * q); if (L.cv.width !== w || L.cv.height !== h) { L.cv.width = w; L.cv.height = h; }
      const x = L.cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#04203c'; x.fillRect(0, 0, w, h);
      const base = () => x.setTransform(q, 0, 0, q, -rect.x * q, -rect.y * q); base();
      const world = { x: view.ox, y: view.oy, w: view.s, h: view.s * MH / MW }, m = new DOMMatrix([q, 0, 0, q, -rect.x * q, -rect.y * q]); let ok = false;
      if (M) { ok = M.draw(x, world, rect, m, season(o.month), now); if (ok && still) M.draw(x, world, rect, m, season(o.month), now + 400); glOwner = id; }
      if (!ok && o.fallback) {
        x.drawImage(o.fallback, world.x, world.y, world.w, world.h);
        const s = season(o.month), c = s[0] ? `rgba(226,236,248,${0.20 * s[0]})` : s[1] ? `rgba(196,104,36,${0.12 * s[1]})` : s[2] ? `rgba(255,196,214,${0.08 * s[2]})` : ''; if (c) { x.fillStyle = c; x.fillRect(rect.x, rect.y, rect.w, rect.h); }
      }
      const k = view.s / MW, N = network();
      x.save(); x.translate(view.ox, view.oy); x.scale(k, k); x.lineCap = x.lineJoin = 'round';
      const rw = clamp(k * 0.34, 0.35, 1.5);
      for (const [c, add, al] of [['#0b3148', 1.3, 0.5], ['#5fa9c6', 0, 0.9]]) { x.strokeStyle = c; x.globalAlpha = al; for (const r of N.rivers) { x.lineWidth = (r.w * rw + add) / k; x.stroke(ok ? r.full : r.dry); } }
      x.globalAlpha = 1; x.restore();
      base(); x.setTransform(1, 0, 0, 1, 0, 0); territory(x, view, rect, q, o, still); base();
      if (o.roads !== false) { x.save(); x.translate(view.ox, view.oy); x.scale(k, k); x.lineCap = 'round'; x.lineJoin = 'round';
        for (const r of N.roads) { if (r.k > 1 && k < 1.6) continue; const lw = r.k > 1 ? 1 : 1.8; x.strokeStyle = 'rgba(44,26,8,.6)'; x.lineWidth = (lw + 1.4) / k; x.setLineDash([]); x.stroke(r.full); x.strokeStyle = r.k > 1 ? 'rgba(226,200,150,.6)' : 'rgba(246,222,168,.92)'; x.lineWidth = lw / k; if (r.k > 1) x.setLineDash([5 / k, 4 / k]); x.stroke(r.full); } x.restore(); }
      if (ok) M.drawSea(x);
      { // 絵の端の外は、同じ海の色で続ける
        const e = world.w * 0.055, c = '#0b1c3a', X2 = world.x + world.w, Y2 = world.y + world.h, B = rect.x + rect.w, D = rect.y + rect.h; x.fillStyle = c;
        const band = (ax, ay, bx, by, l, t, wd, hh) => { const g = x.createLinearGradient(ax, ay, bx, by); g.addColorStop(0, c); g.addColorStop(1, 'rgba(11,28,58,0)'); x.fillStyle = g; x.fillRect(l, t, wd, hh); x.fillStyle = c; };
        if (world.y > rect.y) { x.fillRect(rect.x, rect.y, rect.w, world.y - rect.y + 1); band(0, world.y, 0, world.y + e, rect.x, world.y, rect.w, e); }
        if (Y2 < D) { x.fillRect(rect.x, Y2 - 1, rect.w, D - Y2 + 1); band(0, Y2, 0, Y2 - e, rect.x, Y2 - e, rect.w, e); }
        if (world.x > rect.x) { x.fillRect(rect.x, rect.y, world.x - rect.x + 1, rect.h); band(world.x, 0, world.x + e, 0, world.x, rect.y, e, rect.h); }
        if (X2 < B) { x.fillRect(X2 - 1, rect.y, B - X2 + 1, rect.h); band(X2, 0, X2 - e, 0, X2 - e, rect.y, e, rect.h); }
      }
    }
    ctx.drawImage(L.cv, rect.x, rect.y, rect.w, rect.h);
    if (o.waves && M && M.waving) {
      if (glOwner !== id) { if (now - L.at > 400 && L.still) { L.key = ''; L.at = -1e9; } } // 他の図を描いた後は、波の下地を戻してから動かす
      else if (M.drawWaves(scratch('w', 1, 1), now) && M.waveCanvas) ctx.drawImage(M.waveCanvas, rect.x, rect.y, rect.w, rect.h);
    }
    return L;
  };
  G.layerInfo = () => Object.fromEntries(Object.entries(layers).map(([k, v]) => [k, { still: v.still, w: v.cv.width, cv: v.cv }]));
  G.refresh = () => { for (const k of Object.keys(layers)) layers[k].key = ''; };

  /* ---------- 季節のもの（桜・雪・紅葉） ---------- */
  class Drift {
    constructor(kind, n, rect, seed) { this.r = rect; this.kind = kind; const R = rnd(seed || 5); this.p = Array.from({ length: REDUCED.matches ? 0 : n }, () => ({ x: R() * rect.w, y: R() * rect.h, z: 0.4 + R() * 0.9, a: R() * TAU, v: 0.6 + R() * 0.8 })); }
    draw(ctx, dt) {
      if (!this.p.length) return; const r = this.r, C = { petal: ['#ffd9e4', '#ffc0d2', '#fff1f4'], snow: ['#fff', '#e8f1fb', '#fff'], leaf: ['#d9652b', '#c23a24', '#e3a13c'], ember: ['#ffb45a', '#ff8a3c', '#ffe0a0'] }[this.kind];
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      this.p.forEach((p, i) => {
        const up = this.kind === 'ember' ? -1 : 1; p.a += dt * p.v; p.y += up * dt * (this.kind === 'snow' ? 24 : 30) * p.z; p.x += dt * (14 * Math.sin(p.a) + (this.kind === 'snow' ? 6 : 18)) * p.z;
        if (p.y > r.h + 8) p.y = -8; if (p.y < -9) p.y = r.h + 7; if (p.x > r.w + 8) p.x = -8;
        ctx.save(); ctx.translate(r.x + p.x, r.y + p.y); ctx.globalAlpha = 0.35 + 0.5 * Math.min(1, p.z); ctx.fillStyle = C[i % 3];
        if (this.kind === 'snow' || this.kind === 'ember') { ctx.beginPath(); ctx.arc(0, 0, 1.7 * p.z, 0, TAU); ctx.fill(); }
        else { ctx.rotate(p.a); ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(p.a * 1.7))); ctx.beginPath(); const s = 4.4 * p.z; ctx.moveTo(0, -s); ctx.quadraticCurveTo(s, -s * 0.3, 0, s); ctx.quadraticCurveTo(-s, -s * 0.3, 0, -s); ctx.fill(); }
        ctx.restore();
      });
      ctx.restore();
    }
  }
  G.Drift = Drift;
  G.driftFor = (m) => (m === 12 || m <= 2 ? 'snow' : m === 3 || m === 4 ? 'petal' : m === 10 || m === 11 ? 'leaf' : null);

  /* ---------- 題字・選択画面の動く絵 ---------- */
  class Cine {
    constructor(ids, o) { this.ids = ids; this.o = Object.assign({ hold: 9, fade: 2, dim: 0.35, kind: 'petal', n: 46 }, o); this.t = 0; this.d = new Drift(this.o.kind, this.o.n, { x: 0, y: 0, w: W, h: H }, 11); }
    update(dt) { this.t += dt; this.dt = dt; }
    draw(ctx, art) {
      ctx.fillStyle = '#080b11'; ctx.fillRect(0, 0, W, H); const im = this.ids.map((i) => art[i]).filter(Boolean), { hold, fade } = this.o;
      if (im.length) {
        const c = hold + fade, n = Math.floor(this.t / c), r = this.t % c, one = (i, age, a) => {
          const g = im[((i % im.length) + im.length) % im.length], z = REDUCED.matches ? 1.04 : 1.05 + 0.10 * (age / (c + fade)), s = Math.max(W / g.naturalWidth, H / g.naturalHeight) * z, w = g.naturalWidth * s, h = g.naturalHeight * s, d = i % 2 ? 1 : -1, sh = REDUCED.matches ? 0 : (age / (c + fade) - 0.5) * 46 * d;
          ctx.globalAlpha = a; ctx.drawImage(g, (W - w) / 2 + sh, (H - h) / 2, w, h); ctx.globalAlpha = 1; };
        one(n, r + (n ? fade : 0), 1); if (r > hold) one(n + 1, r - hold, (r - hold) / fade);
      }
      ctx.fillStyle = `rgba(6,8,13,${this.o.dim})`; ctx.fillRect(0, 0, W, H);
      const v = ctx.createRadialGradient(W / 2, H * 0.44, H * 0.2, W / 2, H / 2, W * 0.62); v.addColorStop(0, 'rgba(4,6,10,0)'); v.addColorStop(1, 'rgba(4,6,10,.82)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      this.d.draw(ctx, this.dt || 0);
    }
  }
  G.Cine = Cine;

  /* ---------- 合戦の盤面 ---------- */
  const noise = (seed) => { const R = rnd(seed), t = new Float32Array(65536); for (let i = 0; i < 65536; i++) t[i] = R(); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = (yi & 255) << 8, b = ((yi + 1) & 255) << 8, p = xi & 255, q = (xi + 1) & 255; return lerp(lerp(t[a | p], t[a | q], fx), lerp(t[b | p], t[b | q], fx), fy); }; };
  /* 地形ごとの [赤,緑,青, 高さ, 肌の荒さ]。水は高さが負 */
  const LOOK = { plain: [104, 118, 66, 0.10, 0.10], road: [156, 130, 88, 0.07, 0.05], forest: [58, 78, 40, 0.20, 0.16], hill: [122, 118, 72, 0.58, 0.20], mountain: [112, 100, 78, 1.05, 0.42], river: [84, 130, 138, -0.10, 0.03], ford: [120, 146, 138, -0.05, 0.03], bridge: [58, 104, 122, -0.24, 0.02], marsh: [86, 104, 72, -0.02, 0.10], mudflat: [138, 124, 92, 0.0, 0.05], rice_paddy: [112, 134, 72, 0.03, 0.03], earthwork: [132, 106, 68, 0.52, 0.12], gate: [150, 124, 84, 0.12, 0.05], saku: [118, 112, 68, 0.14, 0.08], sakamogi: [118, 108, 66, 0.14, 0.08], palisade: [128, 106, 68, 0.36, 0.08], cliff: [104, 94, 82, 1.0, 0.62], ravine: [46, 42, 38, -0.95, 0.5], deep_river: [36, 88, 114, -0.42, 0.02], wet_moat: [38, 82, 92, -0.5, 0.02], earthen_wall: [150, 132, 104, 0.2, 0.05], building: [136, 118, 84, 0.14, 0.04], garden_pond: [48, 104, 112, -0.4, 0.02], irrigation_channel: [70, 122, 132, -0.25, 0.02], sea: [24, 84, 112, -0.4, 0.03], deep_sea: [12, 58, 92, -0.6, 0.03], fast_current: [40, 110, 136, -0.4, 0.05], rocky_islet: [104, 98, 84, 0.9, 0.6], shore: [126, 158, 140, -0.16, 0.03] };
  const WET = new Set(['river', 'ford', 'bridge', 'deep_river', 'wet_moat', 'garden_pond', 'irrigation_channel', 'sea', 'deep_sea', 'fast_current', 'shore']);
  G.LOOK = LOOK; G.WET = WET;
  /* b.terrain から盤面を描き起こす。hs=マスの大きさ ox,oy=左上のマスの中心（盤の中の座標） w,h=盤の広さ */
  G.field = (b, hs, ox, oy, w, h, month, seed) => {
    const q = Math.min(2, Math.max(1, G.scale)), out = cv(w * q, h * q), x = out.getContext('2d'), R = rnd(seed), N = noise(seed ^ 77), snow = month === 12 || month <= 2, rows = b.terrain.length, cols = b.terrain[0].length;
    const dx = hs * Math.sqrt(3), cx = (c, r) => ox + dx * (c + 0.5 * (r & 1)), cy = (r) => oy + hs * 1.5 * r;
    const at = (c, r) => b.terrain[clamp(r, 0, rows - 1)][clamp(c, 0, cols - 1)], naval = b.mode === 'naval';
    /* 1. 画素ごとに、近いマスの地形を混ぜる → 高さから陰影 */
    const pw = Math.round(w), ph = Math.round(h), im = new ImageData(pw, ph), d = im.data, Z = new Float32Array(pw * ph), C = new Float32Array(pw * ph * 3), wet = new Float32Array(pw * ph);
    const g2 = 1 / (hs * hs * 0.30);
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
      const wx = i + (N(i / 26, j / 26) - 0.5) * hs * 0.62 + (N(i / 9 + 40, j / 9) - 0.5) * hs * 0.09, wy = j + (N(i / 26 + 90, j / 26 + 13) - 0.5) * hs * 0.62 + (N(i / 9, j / 9 + 70) - 0.5) * hs * 0.09;
      const r0 = Math.round((wy - oy) / (hs * 1.5)); let s = 0, cr = 0, cg = 0, cb = 0, z = 0, ro = 0, wt = 0;
      for (let r = r0 - 1; r <= r0 + 1; r++) { const c0 = Math.round((wx - ox) / dx - 0.5 * (r & 1)); for (let c = c0 - 1; c <= c0 + 1; c++) { const ex = wx - cx(c, r), ey = wy - cy(r), e2 = (ex * ex + ey * ey) * g2; if (e2 > 9) continue; const k = Math.exp(-e2 * 1.7), t = at(c, r), L = LOOK[t] || LOOK.plain; s += k; cr += L[0] * k; cg += L[1] * k; cb += L[2] * k; z += L[3] * k; ro += L[4] * k; if (WET.has(t)) wt += k; } }
      s = s || 1; const f = N(i / 40, j / 40) * 0.5 + N(i / 15 + 7, j / 15) * 0.3 + N(i / 5, j / 5 + 9) * 0.2, o = j * pw + i; ro /= s; wt /= s; wet[o] = wt;
      const v = 0.80 + 0.40 * f, y = N(i / 60 + 200, j / 60) - 0.5; Z[o] = z / s + (f - 0.5) * ro * 2.6 * (wt > 0.5 ? 0.3 : 1);
      C[o * 3] = cr / s * v + y * 24 * (1 - wt); C[o * 3 + 1] = cg / s * v + y * 9; C[o * 3 + 2] = cb / s * v;
    }
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
      const o = j * pw + i, gx = Z[Math.min(o + 1, j * pw + pw - 1)] - Z[Math.max(o - 1, j * pw)], gy = Z[Math.min(ph - 1, j + 1) * pw + i] - Z[Math.max(0, j - 1) * pw + i], wt = wet[o];
      let sh = 1 - (gx * 0.75 + gy * 1.05) * 6.4; sh = clamp(sh, 0.5, 1.34); let r = C[o * 3], g = C[o * 3 + 1], bb = C[o * 3 + 2];
      if (wt > 0.35 && wt < 0.62) { const e = 1 - Math.abs(wt - 0.485) / 0.135; r = lerp(r, naval ? 216 : 176, e * 0.62); g = lerp(g, naval ? 214 : 166, e * 0.62); bb = lerp(bb, naval ? 190 : 126, e * 0.62); }
      if (wt >= 0.5) sh = lerp(sh, 1 + (N(i / 16 + 9, j / 3.4) - 0.5) * 0.34, clamp((wt - 0.5) * 5, 0, 1));
      else if (snow) { const a = 0.62 * clamp(1.2 - Math.abs(gx + gy) * 9, 0, 1) * clamp(N(i / 22, j / 22 + 31) * 1.7 - 0.2, 0, 1); r = lerp(r, 226, a); g = lerp(g, 232, a); bb = lerp(bb, 240, a); }
      d[o * 4] = r * sh; d[o * 4 + 1] = g * sh; d[o * 4 + 2] = bb * sh; d[o * 4 + 3] = 255;
    }
    const lo = cv(pw, ph); lo.getContext('2d').putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(lo, 0, 0, out.width, out.height); x.setTransform(q, 0, 0, q, 0, 0);
    /* 2. 草・石・水の筋 */
    const isWet = (px, py) => wet[clamp(Math.round(py), 0, ph - 1) * pw + clamp(Math.round(px), 0, pw - 1)];
    x.lineCap = 'round';
    for (let i = 0; i < 5200; i++) { const px = R() * w, py = R() * h, wt = isWet(px, py);
      if (wt < 0.3 && !naval) { const s = 1.6 + R() * 2.6; x.strokeStyle = snow ? `rgba(120,116,86,${0.15 + R() * 0.25})` : R() < 0.5 ? `rgba(48,62,24,${0.18 + R() * 0.3})` : `rgba(186,186,110,${0.10 + R() * 0.22})`; x.lineWidth = 0.7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 2, py - s); x.stroke(); }
      else if (wt > 0.62 && i % 3 === 0) { const s = 4 + R() * 12; x.strokeStyle = `rgba(214,238,240,${0.05 + R() * 0.16})`; x.lineWidth = 0.6 + R() * 0.7; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + s / 2, py - 1.6, px + s, py); x.stroke(); } }
    /* 3. マスごとの立ちもの。奥（上）から手前へ */
    const pine = (px, py, s, tone) => { x.fillStyle = 'rgba(10,14,6,.38)'; x.beginPath(); x.ellipse(px + s * 0.42, py + s * 0.12, s * 0.72, s * 0.26, 0, 0, TAU); x.fill(); x.fillStyle = '#4a3420'; x.fillRect(px - s * 0.06, py - s * 0.3, s * 0.12, s * 0.38);
      for (let i = 0; i < 4; i++) { const yy = py - s * (0.22 + i * 0.36), ww = s * (0.60 - i * 0.12), hh = s * 0.56, g = x.createLinearGradient(px - ww, 0, px + ww, 0), k = snow ? 26 : 0; g.addColorStop(0, `rgb(${74 + tone + k * 3},${100 + tone + k * 2.6},${44 + k * 4})`); g.addColorStop(0.55, `rgb(${40 + tone + k},${66 + tone + k},${30 + k * 1.6})`); g.addColorStop(1, `rgb(${20 + k},${40 + k},${20 + k})`); x.fillStyle = g; x.beginPath(); x.moveTo(px, yy - hh); x.quadraticCurveTo(px + ww * 0.45, yy - hh * 0.3, px + ww, yy); x.quadraticCurveTo(px, yy + hh * 0.2, px - ww, yy); x.quadraticCurveTo(px - ww * 0.45, yy - hh * 0.3, px, yy - hh); x.fill(); } };
    const leafy = (px, py, s, tone) => { x.fillStyle = 'rgba(10,14,6,.36)'; x.beginPath(); x.ellipse(px + s * 0.34, py + s * 0.1, s * 0.74, s * 0.3, 0, 0, TAU); x.fill(); const au = month === 10 || month === 11, sp = month === 3 || month === 4; for (let i = 0; i < 7; i++) { const a = i * 2.4, rr = s * (0.26 + 0.16 * R()), qx = px + Math.cos(a) * s * 0.34, qy = py - s * 0.5 + Math.sin(a) * s * 0.26, c = snow ? [150, 150, 140] : au ? [164 + tone * 0.6, 88 + tone, 46] : sp && tone > 10 ? [236, 186, 200] : [86 + tone, 112 + tone, 50], g = x.createRadialGradient(qx - rr * 0.4, qy - rr * 0.5, rr * 0.1, qx, qy, rr); g.addColorStop(0, `rgb(${c[0] + 30},${c[1] + 30},${c[2] + 18})`); g.addColorStop(1, `rgb(${c[0] * 0.45 | 0},${c[1] * 0.5 | 0},${c[2] * 0.45 | 0})`); x.fillStyle = g; x.beginPath(); x.arc(qx, qy, rr, 0, TAU); x.fill(); } };
    const rock = (px, py, s) => { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(px + s * 0.3, py + s * 0.2, s * 0.9, s * 0.34, 0, 0, TAU); x.fill(); const n = 6, P = []; for (let i = 0; i < n; i++) { const a = Math.PI + i / (n - 1) * Math.PI; P.push([px + Math.cos(a) * s * (0.8 + R() * 0.3), py + s * 0.2 + Math.sin(a) * s * (0.8 + R() * 0.5)]); } const g = x.createLinearGradient(px - s, py - s, px + s, py + s * 0.3); g.addColorStop(0, snow ? '#eef1f3' : '#b3a994'); g.addColorStop(0.5, '#7b7263'); g.addColorStop(1, '#3c372f'); x.fillStyle = g; x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,248,226,.28)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(P[1][0], P[1][1]); x.lineTo(px, py - s * 0.1); x.lineTo(P[3][0], P[3][1]); x.stroke(); };
    const log = (ax, ay, bx, by2, t, c) => { x.strokeStyle = '#22150a'; x.lineWidth = t + 1.4; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by2); x.stroke(); x.strokeStyle = c || '#8a6438'; x.lineWidth = t; x.stroke(); x.strokeStyle = 'rgba(244,214,158,.5)'; x.lineWidth = t * 0.28; x.beginPath(); x.moveTo(ax - t * 0.22, ay); x.lineTo(bx - t * 0.22, by2); x.stroke(); };
    const stake = (px, py, t, tall) => { log(px, py, px, py - tall, t); x.fillStyle = '#d8b27a'; x.beginPath(); x.moveTo(px - t / 2, py - tall); x.lineTo(px, py - tall - t * 1.1); x.lineTo(px + t / 2, py - tall); x.fill(); };
    const WALL = new Set(['palisade', 'saku', 'earthen_wall', 'gate']), has = (c, r) => r >= 0 && r < rows && c >= 0 && c < cols && WALL.has(b.terrain[r][c]);
    /* 塀のつながる先（上の2マスと左隣）。盤の端では、端まで延ばす */
    const links = (c, r) => { const P = [], o = r & 1; for (const [c2, r2] of [[c - 1 + o, r - 1], [c + o, r - 1], [c - 1, r]]) if (has(c2, r2)) P.push([cx(c2, r2), cy(r2), b.terrain[r2][c2]]); if (r === 0) P.push([cx(c, r) + dx / 2, -8, '']); return P; };
    const run = (c, r, X, Y, f) => { const n = links(c, r); for (const e of n) { const g = e[2] === 'gate' ? 0.52 : 1; f([X + (e[0] - X) * g, Y + (e[1] - Y) * g], [X, Y]); } const o = r & 1; if (r === rows - 1) f([X, Y], [X + dx / 2, h + 10]); for (const [c2, r2] of [[c - 1 + o, r + 1], [c + o, r + 1], [c + 1, r]]) if (has(c2, r2) && b.terrain[r2][c2] === 'gate') f([X, Y], [X + (cx(c2, r2) - X) * 0.48, Y + (cy(r2) - Y) * 0.48]); };
    const seg = (a, e, up, wd, st, cap) => { x.lineCap = cap || 'round'; x.lineWidth = wd; x.strokeStyle = st; x.beginPath(); x.moveTo(a[0], a[1] - up); x.lineTo(e[0], e[1] - up); x.stroke(); };
    const roof = (a, e, up, wd) => { seg(a, e, up - 2, wd + 2, '#17191d'); seg(a, e, up, wd, '#474c54'); x.save(); x.setLineDash([1.3, 2.6]); seg(a, e, up, wd - 3, snow ? 'rgba(240,244,248,.75)' : 'rgba(150,158,168,.55)', 'butt'); x.restore(); seg(a, e, up + 2, 2.6, snow ? '#f2f5f8' : '#7d848d'); };
    /* 築地塀。石の裾 → 漆喰 → 瓦 */
    const wall = (a, e) => { x.save(); x.translate(9, 6); seg(a, e, 0, 14, 'rgba(0,0,0,.34)'); x.restore(); seg(a, e, -5, 12, '#6d6557'); for (let k = 0; k <= 13; k++) seg(a, e, k, 9, k < 1 ? '#8a7f69' : `rgb(${196 + k * 3},${183 + k * 3},${154 + k * 3})`); roof(a, e, 17, 14); };
    const house = (px, py, s) => { const t = G.art && G.art.house; if (t) { const k = s * 2.1; x.drawImage(t, px - k / 2, py - k * 0.62, k, k * t.height / t.width); } };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = at(c, r), X = cx(c, r), Y = cy(r), scat = (n, f, sp) => { const P = Array.from({ length: n }, () => { const a = R() * TAU, k = Math.sqrt(R()) * hs * (sp || 0.82); return [X + Math.cos(a) * k * 0.9, Y + Math.sin(a) * k * 0.86]; }).sort((a, e) => a[1] - e[1]); for (const p of P) f(p[0], p[1]); };
      if (t === 'forest') scat(15, (px, py) => (R() < 0.62 ? pine(px, py + 5, hs * (0.30 + R() * 0.10), R() * 22) : leafy(px, py + 4, hs * (0.27 + R() * 0.1), R() * 26)));
      else if (t === 'plain') { if (R() < 0.30) scat(1 + R() * 2, (px, py) => (R() < 0.5 ? leafy(px, py, hs * 0.19, R() * 20) : rock(px, py, 2.6 + R() * 3))); }
      else if (t === 'hill') scat(3, (px, py) => (R() < 0.6 ? pine(px, py, hs * 0.24, R() * 18) : rock(px, py, 4 + R() * 3)));
      else if (t === 'mountain') { scat(5, (px, py) => rock(px, py, 6 + R() * 8)); scat(3, (px, py) => pine(px, py, hs * 0.24, 0)); }
      else if (t === 'cliff' || t === 'rocky_islet') { scat(9, (px, py) => rock(px, py, 7 + R() * 10), 0.74); if (t === 'rocky_islet') pine(X, Y - 4, hs * 0.3, 6); }
      else if (t === 'ravine') { x.strokeStyle = 'rgba(180,164,134,.28)'; x.lineWidth = 1; for (let i = 0; i < 9; i++) { const px = X + (R() - 0.5) * hs * 1.5, py = Y + (R() - 0.5) * hs; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 4, py + 7 + R() * 9); x.stroke(); } scat(3, (px, py) => rock(px, py, 4 + R() * 4)); }
      else if (t === 'marsh' || t === 'mudflat') { scat(t === 'marsh' ? 7 : 4, (px, py) => { x.fillStyle = `rgba(96,132,134,${0.35 + R() * 0.3})`; x.beginPath(); x.ellipse(px, py, 4 + R() * 9, 2 + R() * 3, 0, 0, TAU); x.fill(); }); scat(t === 'marsh' ? 26 : 5, (px, py) => { x.strokeStyle = R() < 0.4 ? '#b9a866' : '#56683a'; x.lineWidth = 1; for (let i = -1; i < 2; i++) { x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + i, py - 6, px + i * 3.2, py - 9 - R() * 4); x.stroke(); } }); }
      else if (t === 'rice_paddy') { const ripe = month >= 8 && month <= 10, pw2 = hs * 0.58, ph2 = hs * 0.40; x.save(); x.translate(X, Y); x.transform(1, -0.10, 0.16, 1, 0, 0);
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const gx = (i + (j & 1) * 0.36) * pw2 * 1.03, gy = j * ph2 * 1.05; if (Math.hypot(gx, gy * 1.05) > hs * 0.88) continue; const k = R() * 16, a = gx - pw2 / 2, e = gy - ph2 / 2; x.fillStyle = 'rgba(96,98,52,.8)'; x.beginPath(); x.roundRect(a - 1, e - 1, pw2 + 2, ph2 + 2, 1); x.fill(); const g = x.createLinearGradient(a, e, a + pw2, e + ph2), m = snow ? [150, 156, 150] : ripe ? [150 + k, 136 + k * 0.8, 68] : [92 + k, 128 + k, 112]; g.addColorStop(0, `rgb(${m[0] + 6},${m[1] + 6},${m[2] + 5})`); g.addColorStop(1, `rgb(${m[0] - 6},${m[1] - 6},${m[2] - 5})`); x.fillStyle = g; x.beginPath(); x.roundRect(a, e, pw2, ph2, 0.8); x.fill(); x.strokeStyle = snow ? 'rgba(110,104,80,.6)' : ripe ? 'rgba(206,184,104,.55)' : 'rgba(150,190,96,.85)'; x.lineWidth = 0.8; for (let q2 = 0; q2 < 44; q2++) { const sx = a + 2 + R() * (pw2 - 4), sy = e + 4 + R() * (ph2 - 5); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + (R() - 0.5) * 1.6, sy - 3.2); x.stroke(); } } x.restore(); }
      else if (t === 'bridge') { const n = 13, L = hs * 1.9; x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(X - L / 2, Y - hs * 0.20, L, hs * 0.66); for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? '#97703f' : '#84602f'; x.fillRect(X - L / 2 + i * L / n, Y - hs * 0.30, L / n - 0.8, hs * 0.58); } log(X - L / 2, Y - hs * 0.34, X + L / 2, Y - hs * 0.34, 3); log(X - L / 2, Y + hs * 0.30, X + L / 2, Y + hs * 0.30, 3.4); for (let i = 0; i < 5; i++) { stake(X - L / 2 + i * L / 4, Y + hs * 0.34, 3.4, 11); } }
      else if (t === 'palisade' || t === 'saku') run(c, r, X, Y, (a, e) => { const n = Math.max(2, Math.round(Math.hypot(e[0] - a[0], e[1] - a[1]) / 7)); for (let i = 0; i < n; i++) stake(a[0] + (e[0] - a[0]) * i / n, a[1] + (e[1] - a[1]) * i / n + 8, 4.4, 20 + R() * 4); });
      else if (t === 'sakamogi') { for (let i = 0; i < 7; i++) { const yy = Y - hs * 0.66 + i * hs * 0.22; log(X + 13, yy + 9, X - 13, yy - 5, 2.8, '#7b5a34'); log(X - 10, yy + 9, X + 9, yy - 7, 2.4, '#6b4c2a'); } }
      else if (t === 'earthwork') { x.strokeStyle = 'rgba(66,46,22,.5)'; x.lineWidth = 1; for (let i = 0; i < 14; i++) { const px = X + (i / 13 - 0.5) * hs * 1.4; x.beginPath(); x.moveTo(px, Y - 4); x.lineTo(px + 2, Y + 12); x.stroke(); } }
      else if (t === 'earthen_wall') run(c, r, X, Y, wall);
      else if (t === 'gate') { const n = links(c, r), d2 = n.length ? [n[0][0] - X, n[0][1] - Y] : [0, -hs], l = Math.hypot(d2[0], d2[1]) || 1, ux = d2[0] / l * hs * 0.56, uy = d2[1] / l * hs * 0.56, A = [X + ux, Y + uy], E = [X - ux, Y - uy], up = A[1] < E[1] ? A : E, dn = up === A ? E : A; stake(up[0], up[1] + 8, 7, 34); x.fillStyle = 'rgba(30,20,10,.55)'; x.beginPath(); x.moveTo(up[0], up[1] + 6); x.lineTo(dn[0], dn[1] + 6); x.lineTo(dn[0] + 14, dn[1] + 12); x.lineTo(up[0] + 14, up[1] + 12); x.fill(); stake(dn[0], dn[1] + 8, 7, 34); roof(up, dn, 30, 19); }
      else if (t === 'building') house(X, Y + 2, hs);
      else if (t === 'fast_current') { x.strokeStyle = 'rgba(226,246,250,.55)'; x.lineWidth = 1.5; for (let i = 0; i < 7; i++) { const yy = Y - hs * 0.6 + i * hs * 0.2, px = X - hs * 0.6 + R() * 12; x.beginPath(); x.moveTo(px, yy); x.bezierCurveTo(px + 12, yy - 5, px + 22, yy + 5, px + 38, yy); x.stroke(); } }
      else if (t === 'shore' && naval) { scat(3, (px, py) => { x.fillStyle = `rgba(214,200,152,${0.16 + R() * 0.16})`; x.beginPath(); x.ellipse(px, py, 12 + R() * 14, 4 + R() * 5, 0, 0, TAU); x.fill(); }); if (R() < 0.6) scat(1 + R() * 2, (px, py) => rock(px, py, 3 + R() * 4)); }
      else if (t === 'road') { x.strokeStyle = 'rgba(92,68,36,.35)'; x.lineWidth = 1.2; for (const k of [-5, 5]) { x.beginPath(); x.moveTo(X - dx / 2, Y + k); x.quadraticCurveTo(X, Y + k + (R() - 0.5) * 4, X + dx / 2, Y + k); x.stroke(); } }
    }
    /* 4. 光と縁の沈み */
    const v = x.createRadialGradient(w * 0.46, h * 0.42, h * 0.3, w / 2, h / 2, w * 0.66); v.addColorStop(0, 'rgba(255,240,200,.07)'); v.addColorStop(1, 'rgba(6,8,14,.42)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
    return out;
  };

  /* ---------- 演出 ---------- */
  class Fx {
    constructor() { this.l = []; this.shake = 0; }
    get busy() { return this.l.some((e) => e.hold && e.t < e.d); }
    add(k, o) { this.l.push(Object.assign({ k, t: -(o.wait || 0), d: 0.6 }, o)); return this; }
    volley(a, b, o) { const n = REDUCED.matches ? 3 : 13, R = Math.random; for (let i = 0; i < n; i++) this.add('arrow', { x0: a.x + (R() - 0.5) * 30, y0: a.y - 12 + (R() - 0.5) * 22, x1: b.x + (R() - 0.5) * 36, y1: b.y + (R() - 0.5) * 28, h: 34 + R() * 26, wait: (o && o.wait || 0) + R() * 0.16, d: 0.42 + R() * 0.08, hold: true }); this.dust(b, 6, (o && o.wait || 0) + 0.46); return this; }
    slash(b, col, wait) { for (let i = 0; i < 3; i++) this.add('slash', { x: b.x + (i - 1) * 9, y: b.y - 6 + (i % 2) * 10, a: -0.7 + i * 0.7, col, wait: (wait || 0) + i * 0.09, d: 0.26, hold: true }); this.spark(b, 9, wait); return this.dust(b, 5, wait); }
    spark(b, n, wait) { if (!REDUCED.matches) for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 130; this.add('spark', { x: b.x, y: b.y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, wait: wait || 0, d: 0.3 + Math.random() * 0.3 }); } return this; }
    dust(b, n, wait) { if (!REDUCED.matches) for (let i = 0; i < n; i++) this.add('dust', { x: b.x + (Math.random() - 0.5) * 40, y: b.y + 14 + Math.random() * 10, r: 7 + Math.random() * 12, vx: (Math.random() - 0.5) * 26, wait: (wait || 0) + Math.random() * 0.12, d: 0.7 + Math.random() * 0.5, c: b.wet ? '214,238,244' : '196,172,128' }); return this; }
    num(b, s, col, wait) { return this.add('num', { x: b.x, y: b.y - 30, s: String(s), col: col || '#fff1cf', wait: wait || 0, d: 1.15 }); }
    word(s, sub, col) { return this.add('word', { s, sub, col: col || '#f6e2b4', d: 1.5 }); }
    update(dt) { for (const e of this.l) e.t += dt; this.l = this.l.filter((e) => e.t < e.d); this.shake = Math.max(0, this.shake - dt * 3); }
    draw(ctx, font) {
      for (const e of this.l) { if (e.t < 0) continue; const p = e.t / e.d; ctx.save();
        if (e.k === 'arrow') { const at = (u) => [lerp(e.x0, e.x1, u), lerp(e.y0, e.y1, u) - Math.sin(u * Math.PI) * e.h], a = at(p), z = at(Math.max(0, p - 0.09)), g = Math.atan2(a[1] - z[1], a[0] - z[0]); ctx.translate(a[0], a[1]); ctx.rotate(g); ctx.strokeStyle = 'rgba(20,12,4,.85)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(0, 0); ctx.stroke(); ctx.strokeStyle = '#efdcae'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#e9eef2'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-2, -2.2); ctx.lineTo(-2, 2.2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-18, -2.2, 5, 1.6); ctx.fillRect(-18, 0.6, 5, 1.6); }
        else if (e.k === 'slash') { ctx.translate(e.x, e.y); ctx.rotate(e.a); ctx.globalAlpha = 1 - p * p; const L = 58; ctx.fillStyle = '#fffdf2'; ctx.shadowColor = e.col || '#ffe2a0'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(-L * (1 - p * 0.3), 0); ctx.quadraticCurveTo(0, -9 * (1 - p), L * Math.min(1, p * 3), 0); ctx.quadraticCurveTo(0, 3 * (1 - p), -L * (1 - p * 0.3), 0); ctx.fill(); }
        else if (e.k === 'spark') { ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = 1.6; const X = e.x + e.vx * e.t, Y = e.y + e.vy * e.t + 160 * e.t * e.t; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X - e.vx * 0.03, Y - e.vy * 0.03); ctx.stroke(); }
        else if (e.k === 'dust') { ctx.globalAlpha = 0.42 * (1 - p); const X = e.x + e.vx * e.t, Y = e.y - 12 * p, r = e.r * (0.6 + p * 1.3), g = ctx.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(${e.c},.9)`); g.addColorStop(1, `rgba(${e.c},0)`); ctx.fillStyle = g; ctx.fillRect(X - r, Y - r, r * 2, r * 2); }
        else if (e.k === 'num') { const y = e.y - 24 * Math.sqrt(p), z = p < 0.12 ? 1.5 - p * 4 : 1; ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1; ctx.translate(e.x, y); ctx.scale(z, z); ctx.font = `700 19px ${font}`; ctx.textAlign = 'center'; ctx.lineWidth = 4.5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(24,8,4,.92)'; ctx.strokeText(e.s, 0, 0); ctx.fillStyle = e.col; ctx.fillText(e.s, 0, 0); }
        else if (e.k === 'word') { ctx.globalAlpha = p < 0.12 ? p / 0.12 : p > 0.75 ? (1 - p) / 0.25 : 1; const y = 372; const g = ctx.createLinearGradient(20, 0, 1000, 0); g.addColorStop(0, 'rgba(8,6,4,0)'); g.addColorStop(0.5, 'rgba(8,6,4,.82)'); g.addColorStop(1, 'rgba(8,6,4,0)'); ctx.fillStyle = g; ctx.fillRect(20, y - 52, 980, 96); ctx.textAlign = 'center'; ctx.font = `600 38px ${font}`; ctx.fillStyle = e.col; ctx.fillText(e.s, 510, y + 4); if (e.sub) { ctx.font = `15px ${font}`; ctx.fillStyle = '#d9c9a4'; ctx.fillText(e.sub, 510, y + 30); } }
        ctx.restore(); }
    }
  }
  G.Fx = Fx; G.rgba = rgba; G.cv = cv; G.rnd = rnd; G.load = load; G.clamp = clamp; G.lerp = lerp;
  root.GENPEI_GFX = G;
})(window);
