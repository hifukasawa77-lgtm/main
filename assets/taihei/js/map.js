/* 太平風雲記 — 日本地図（標高データから起こした高精細地図をタイルで表示）と家紋。
 * 座標はすべて地図座標（4096×2304）。画面へは view.s（1単位あたりのCSSピクセル）で写す。 */
'use strict';

const GEO = window.TAIHEI_GEO;
const MAP_DIR = 'assets/taihei/map/';
const REDUCED = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const IMG = new Map();
/* 画像は1か所で持つ。読めなかったら null のまま＝描く側は必ず代わりの絵を用意する */
function getImage(src, onload) {
  let e = IMG.get(src);
  if (!e) {
    e = { img: new Image(), ok: false, failed: false, wait: [] }; IMG.set(src, e);
    e.img.onload = () => { e.ok = true; e.wait.splice(0).forEach((f) => f()); };
    e.img.onerror = () => { e.failed = true; e.wait.splice(0); };
    e.img.src = src;
  }
  if (!e.ok && !e.failed && onload && !e.wait.includes(onload)) e.wait.push(onload);
  return e.ok ? e.img : null;
}
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function rgba(h, a) { const c = hexRgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function shade(h, k) { const c = hexRgb(h).map((v) => Math.round(clamp(k > 0 ? v + (255 - v) * k : v * (1 + k), 0, 255))); return `rgb(${c.join(',')})`; }

/* ---- 家紋 ---- */
const KAMON_STYLE = {
  ashikaga: 'futatsuhiki', nancho: 'kiku', hojo: 'mitsuuroko', ouchi: 'hanabishi', shimazu: 'jumonji', date: 'tatemitsu', soma: 'kuyo', ogasawara: 'sangai', hatakeyama: 'futatsuhiki', kyogoku: 'yotsume',
  momonoi: 'futatsuhiki', shiba: 'futatsuhiki', hosokawa: 'kuyo', yamana: 'nanatsuhoshi', akamatsu: 'tomoe', toki: 'kikyo', imagawa: 'futatsuhiki', kanto: 'futatsuhiki', otomo: 'tomoe',
};
function drawKamonShape(ctx, kind, u) {
  // u = 紋の半径。塗り色・線色は呼ぶ側で決めておく
  const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }, ring = (r, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); };
  const rhomb = (x, y, a, b) => { ctx.beginPath(); ctx.moveTo(x, y - b); ctx.lineTo(x + a, y); ctx.lineTo(x, y + b); ctx.lineTo(x - a, y); ctx.closePath(); ctx.fill(); };
  switch (kind) {
    case 'futatsuhiki': ring(u * 0.88, u * 0.13); for (const y of [-0.26, 0.26]) { const w = Math.sqrt(1 - y * y) * 0.82; ctx.fillRect(-u * w, u * (y - 0.13), u * w * 2, u * 0.26); } break;
    case 'kiku': for (let i = 0; i < 16; i++) { ctx.save(); ctx.rotate(i / 16 * Math.PI * 2); ctx.beginPath(); ctx.moveTo(0, -u * 0.2); ctx.lineTo(-u * 0.155, -u * 0.8); ctx.arc(0, -u * 0.8, u * 0.155, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.restore(); } dot(0, 0, u * 0.17); break;
    case 'jumonji': ring(u * 0.86, u * 0.14); ctx.fillRect(-u * 0.12, -u * 0.82, u * 0.24, u * 1.64); ctx.fillRect(-u * 0.82, -u * 0.12, u * 1.64, u * 0.24); break;
    case 'tatemitsu': ring(u * 0.88, u * 0.13); for (const x of [-0.42, 0, 0.42]) { const h = Math.sqrt(1 - x * x) * 0.8; ctx.fillRect(u * (x - 0.11), -u * h, u * 0.22, u * h * 2); } break;
    case 'kuyo': dot(0, 0, u * 0.32); for (let i = 0; i < 8; i++) dot(Math.cos(i * Math.PI / 4) * u * 0.7, Math.sin(i * Math.PI / 4) * u * 0.7, u * 0.19); break;
    case 'nanatsuhoshi': dot(0, 0, u * 0.29); for (let i = 0; i < 6; i++) dot(Math.sin(i * Math.PI / 3) * u * 0.66, Math.cos(i * Math.PI / 3) * u * 0.66, u * 0.26); break;
    case 'sangai': rhomb(0, -u * 0.52, u * 0.4, u * 0.24); rhomb(0, -u * 0.08, u * 0.66, u * 0.27); rhomb(0, u * 0.46, u * 0.92, u * 0.32); break;
    case 'yotsume': ctx.save(); ctx.rotate(Math.PI / 4); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); const p = u * 0.33 * x, q = u * 0.33 * y, a = u * 0.27, b = u * 0.1; ctx.rect(p - a, q - a, a * 2, a * 2); ctx.rect(p + b, q - b, -b * 2, b * 2); ctx.fill('evenodd'); } ctx.restore(); break;
    case 'hanabishi': for (let i = 0; i < 4; i++) { ctx.save(); ctx.scale(1, 0.78); ctx.rotate(i * Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -u * 0.12); ctx.bezierCurveTo(-u * 0.55, -u * 0.35, -u * 0.36, -u * 0.8, 0, -u); ctx.bezierCurveTo(u * 0.36, -u * 0.8, u * 0.55, -u * 0.35, 0, -u * 0.12); ctx.fill(); ctx.restore(); } dot(0, 0, u * 0.13); break;
    case 'tomoe': for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i / 3 * Math.PI * 2); dot(0, -u * 0.45, u * 0.31); ctx.beginPath(); ctx.moveTo(-u * 0.3, -u * 0.5); ctx.bezierCurveTo(-u * 0.2, -u * 0.98, u * 0.62, -u, u * 0.88, -u * 0.18); ctx.bezierCurveTo(u * 0.58, -u * 0.62, u * 0.35, -u * 0.6, u * 0.26, -u * 0.36); ctx.closePath(); ctx.fill(); ctx.restore(); } break;
    case 'kikyo': for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate(i / 5 * Math.PI * 2); ctx.beginPath(); ctx.moveTo(0, -u * 0.14); ctx.quadraticCurveTo(-u * 0.5, -u * 0.42, -u * 0.32, -u * 0.66); ctx.lineTo(0, -u * 0.98); ctx.lineTo(u * 0.32, -u * 0.66); ctx.quadraticCurveTo(u * 0.5, -u * 0.42, 0, -u * 0.14); ctx.fill(); ctx.restore(); } dot(0, 0, u * 0.12); break;
    default: for (const [x, y] of [[0, -0.46], [-0.46, 0.36], [0.46, 0.36]]) { ctx.beginPath(); ctx.moveTo(x * u, (y - 0.42) * u); ctx.lineTo((x - 0.45) * u, (y + 0.38) * u); ctx.lineTo((x + 0.45) * u, (y + 0.38) * u); ctx.closePath(); ctx.fill(); }
  }
}
function drawKamon(ctx, camp, x, y, r) {
  const color = (camp && camp.color) || '#94a3b8';
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = shade(color, -0.45); ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.09); ctx.strokeStyle = shade(color, 0.45); ctx.stroke();
  ctx.fillStyle = '#f6efe0'; ctx.strokeStyle = '#f6efe0';
  if (camp) drawKamonShape(ctx, KAMON_STYLE[camp.id] || KAMON_STYLE[camp.parentGroup] || 'mitsuuroko', r * 0.68);
  ctx.restore();
}

/* ---- 国の形と街道（起動時に一度だけ作る） ---- */
const PROV_GEO = (() => {
  const out = {};
  for (const [id, g] of Object.entries(GEO.provinces)) {
    const path = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const a of g.p) { let x = a[0], y = a[1]; path.moveTo(x, y); for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; path.lineTo(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } path.closePath(); }
    out[id] = { id, path, c: g.c, l: g.l, r: g.r, box: [x0, y0, x1, y1] };
  }
  return out;
})();
function buildRoads() {
  const cv = document.createElement('canvas').getContext('2d'), roads = [], seen = new Set();
  const land = (x, y) => Object.values(PROV_GEO).some((g) => x > g.box[0] && x < g.box[2] && y > g.box[1] && y < g.box[3] && cv.isPointInPath(g.path, x, y));
  for (const p of DATA.provinces) for (const n of p.adjacency) {
    const k = [p.id, n].sort().join('|'); if (seen.has(k) || !PROV_GEO[n]) continue; seen.add(k);
    const [ids0, ids1] = k.split('|'), a = PROV_GEO[ids0].c, b = PROV_GEO[ids1].c; let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) | 0;
    const bend = ((h % 100) / 100) * 0.12, mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend;
    let sea = 0; for (let t = 0.1; t < 0.95; t += 0.08) { const u = 1 - t; if (!land(u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1])) sea++; }
    roads.push({ a: ids0, b: ids1, p: [a, [mx, my], b], sea: sea >= 3 });
  }
  return roads;
}

class MapView {
  constructor(canvas, hooks) {
    this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.hooks = hooks || {};
    this.view = { x: GEO.w / 2, y: GEO.h / 2, s: 0.5 }; this.goal = null; this.pad = { l: 0, r: 0, t: 0, b: 0 };
    this.state = null; this.selected = null; this.hover = null; this.marks = {}; this.effects = []; this.dirty = true; this.running = true; this.roads = null; this.ownerKey = ''; this.errors = [];
    this.pointers = new Map(); this.redraw = () => { this.dirty = true; };
    this.bind(); this.resize(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = dpr;
    const W = Math.round(this.w * dpr), H = Math.round(this.h * dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.view.s = clamp(this.view.s, this.minS(), this.maxS()); this.clampView(this.view); this.dirty = true;
  }
  minS() { return Math.min(Math.max(this.w / GEO.w, this.h / GEO.h), Math.min(this.w / GEO.w, this.h / GEO.h) * 1.18); }
  maxS() { return 2.6; }
  clampView(v) { const hw = this.w / 2 / v.s, hh = this.h / 2 / v.s; v.x = hw * 2 > GEO.w ? GEO.w / 2 : clamp(v.x, hw - this.pad.l / v.s, GEO.w - hw + this.pad.r / v.s); v.y = hh * 2 > GEO.h ? GEO.h / 2 : clamp(v.y, hh - this.pad.t / v.s, GEO.h - hh + this.pad.b / v.s); }
  toScreen(x, y) { return [(x - this.view.x) * this.view.s + this.w / 2, (y - this.view.y) * this.view.s + this.h / 2]; }
  toMap(px, py) { return [(px - this.w / 2) / this.view.s + this.view.x, (py - this.h / 2) / this.view.s + this.view.y]; }
  /* 国を、パネルに隠れない範囲の真ん中へ寄せる */
  focus(id, s) { const g = PROV_GEO[id]; if (!g) return; this.flyTo(g.c[0], g.c[1], s || Math.max(this.view.s, 0.85)); }
  flyTo(x, y, s) { s = clamp(s, this.minS(), this.maxS()); const v = { x: x + (this.pad.r - this.pad.l) / 2 / s, y: y + (this.pad.b - this.pad.t) / 2 / s, s }; this.clampView(v); if (REDUCED.matches) { this.view = v; this.goal = null; } else this.goal = v; this.dirty = true; }
  showAll() { this.flyTo(2060, 1180, this.minS()); }
  zoomAt(px, py, k) { const [mx, my] = this.toMap(px, py), s = clamp(this.view.s * k, this.minS(), this.maxS()); this.goal = null; this.view = { s, x: mx - (px - this.w / 2) / s, y: my - (py - this.h / 2) / s }; this.clampView(this.view); this.dirty = true; }
  setState(st) { this.state = st; this.dirty = true; }
  select(id) { this.selected = id; this.dirty = true; }
  /* 出来事の印。攻めの矢印・陥落の光は数秒で消える */
  addEffect(e) { this.effects.push(Object.assign({ start: performance.now(), dur: 2600 }, e)); this.dirty = true; }
  provinceAt(px, py) {
    const [x, y] = this.toMap(px, py); let near = null;
    for (const g of Object.values(PROV_GEO)) { const [sx, sy] = this.toScreen(g.c[0], g.c[1]), d = Math.hypot(sx - px, sy - py); if (d < 20 && (!near || d < near.d)) near = { d, id: g.id }; }
    if (near) return near.id;
    this.ctx.save(); this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    const hit = Object.values(PROV_GEO).find((g) => x >= g.box[0] && x <= g.box[2] && y >= g.box[1] && y <= g.box[3] && this.ctx.isPointInPath(g.path, x, y)); this.ctx.restore();
    return hit ? hit.id : null;
  }
  bind() {
    const c = this.cv, pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', (e) => { const p = pos(e); try { c.setPointerCapture(e.pointerId); } catch (_) { /* 合成イベントでは掴めない */ } this.pointers.set(e.pointerId, p); if (this.pointers.size === 1) { this.down = p; this.moved = false; } else this.moved = true; this.goal = null; });
    c.addEventListener('pointermove', (e) => {
      const p = pos(e), old = this.pointers.get(e.pointerId);
      if (!old) { const id = this.provinceAt(p[0], p[1]); if (id !== this.hover) { this.hover = id; this.dirty = true; } c.style.cursor = id ? 'pointer' : 'grab'; if (this.hooks.hover) this.hooks.hover(id, p); return; }
      if (this.pointers.size === 1) { if (this.down && Math.hypot(p[0] - this.down[0], p[1] - this.down[1]) > 6) this.moved = true; if (this.moved) { this.view.x -= (p[0] - old[0]) / this.view.s; this.view.y -= (p[1] - old[1]) / this.view.s; this.clampView(this.view); this.dirty = true; } this.pointers.set(e.pointerId, p); } else {
        const other = [...this.pointers].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(old[0] - other[0], old[1] - other[1]), d1 = Math.hypot(p[0] - other[0], p[1] - other[1]); this.pointers.set(e.pointerId, p); if (d0 > 8) this.zoomAt((p[0] + other[0]) / 2, (p[1] + other[1]) / 2, d1 / d0);
      }
    });
    const up = (e) => { const had = this.pointers.delete(e.pointerId); if (had && e.type === 'pointerup' && !this.moved && !this.pointers.size) { const p = pos(e); if (this.hooks.pick) this.hooks.pick(this.provinceAt(p[0], p[1])); } if (!this.pointers.size) this.down = null; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (this.hover && !this.pointers.size) { this.hover = null; this.dirty = true; if (this.hooks.hover) this.hooks.hover(null); } });
    c.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); this.zoomAt(p[0], p[1], Math.exp(-clamp(e.deltaY, -240, 240) * 0.0016)); }, { passive: false });
    c.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { e.preventDefault(); const from = this.selected && PROV_GEO[this.selected]; if (!from) return this.hooks.pick && this.hooks.pick(this.hooks.home ? this.hooks.home() : 'yamashiro'); let best = null; for (const g of Object.values(PROV_GEO)) { const x = g.c[0] - from.c[0], y = g.c[1] - from.c[1], a = x * d[0] + y * d[1], b = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (a > 4 && b < a * 1.6) { const v = a + b * 1.4; if (!best || v < best.v) best = { v, id: g.id }; } } if (best && this.hooks.pick) this.hooks.pick(best.id); } else if (e.key === '+' || e.key === '=' || e.key === ';') this.zoomAt(this.w / 2, this.h / 2, 1.25); else if (e.key === '-') this.zoomAt(this.w / 2, this.h / 2, 0.8);
    });
    window.addEventListener('resize', () => this.resize()); if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(c);
  }
  loop(now) {
    if (this.goal) { const v = this.view, g = this.goal, k = 0.16; v.x += (g.x - v.x) * k; v.y += (g.y - v.y) * k; v.s += (g.s - v.s) * k; if (Math.abs(g.s - v.s) < 0.002 && Math.hypot(g.x - v.x, g.y - v.y) < 0.6) { this.view = g; this.goal = null; } this.dirty = true; }
    this.effects = this.effects.filter((e) => now - e.start < e.dur);
    if (this.running && (this.dirty || this.effects.length || (this.selected && !REDUCED.matches && now - (this.last || 0) > 60))) { this.dirty = this.effects.length > 0; this.last = now; try { this.draw(now); } catch (e) { if (this.errors.length < 20) { this.errors.push(String(e && e.stack || e)); console.error('[Taihei map]', e); } } }
    requestAnimationFrame(this.loop);
  }
  /* 領国の色は、持ち主が変わったときだけ塗り直す */
  territory() {
    const st = this.state, key = Object.values(st.provinces).map((p) => p.owner || '-').join(); if (key === this.ownerKey && this.terr) return this.terr;
    this.ownerKey = key; const K = 0.5, cv = this.terr || document.createElement('canvas'); cv.width = GEO.w * K; cv.height = GEO.h * K; const g = cv.getContext('2d'); g.scale(K, K); g.lineJoin = 'round';
    for (const p of Object.values(st.provinces)) {
      const geo = PROV_GEO[p.id], camp = st.camps[p.owner]; if (!geo) continue; g.save(); g.clip(geo.path);
      if (camp) { g.fillStyle = rgba(camp.color, 0.13); g.fill(geo.path); g.strokeStyle = rgba(camp.color, 0.2); g.lineWidth = 34; g.stroke(geo.path); g.strokeStyle = rgba(camp.color, 0.5); g.lineWidth = 11; g.stroke(geo.path); } else { g.fillStyle = 'rgba(225,220,200,0.1)'; g.fill(geo.path); }
      g.restore();
    }
    this.terr = cv; return cv;
  }
  draw(now) {
    const { ctx, view: v, dpr, state: st } = this, px = v.s * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#041a3c'; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    ctx.setTransform(px, 0, 0, px, (this.w / 2 - v.x * v.s) * dpr, (this.h / 2 - v.y * v.s) * dpr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const l0 = getImage(MAP_DIR + 'l0.webp', this.redraw); if (l0) ctx.drawImage(l0, 0, 0, GEO.w, GEO.h);
    const [x0, y0] = this.toMap(0, 0), [x1, y1] = this.toMap(this.w, this.h);
    if (px > 0.55) this.tiles(1, 1024, 4, 3, x0, y0, x1, y1);
    if (px > 1.15) this.tiles(2, 512, 8, 5, x0, y0, x1, y1);
    const m = st ? st.month : 5, season = [12, 1, 2].includes(m) ? ['snow', 1] : m === 3 ? ['snow', 0.45] : m === 10 || m === 11 ? ['autumn', 0.9] : null;
    if (season) { const im = getImage(MAP_DIR + season[0] + '.webp', this.redraw); if (im) { ctx.globalAlpha = season[1]; ctx.drawImage(im, 0, 0, GEO.w, GEO.h); ctx.globalAlpha = 1; } }
    if (!st) { this.vignette(); return; }
    ctx.drawImage(this.territory(), 0, 0, GEO.w, GEO.h);
    const vis = Object.values(PROV_GEO).filter((g) => g.box[2] > x0 && g.box[0] < x1 && g.box[3] > y0 && g.box[1] < y1);
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(28,20,12,0.62)'; ctx.lineWidth = 1.3 / v.s; for (const g of vis) ctx.stroke(g.path);
    ctx.strokeStyle = 'rgba(255,244,214,0.2)'; ctx.lineWidth = 0.6 / v.s; for (const g of vis) ctx.stroke(g.path);
    if (v.s > 0.42) this.drawRoads(x0, y0, x1, y1);
    this.highlight(now);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawEffects(now); this.drawSites(vis); this.drawNames(vis); this.vignette(); this.compass();
  }
  tiles(level, unit, nx, ny, x0, y0, x1, y1) {
    for (let j = Math.max(0, Math.floor(y0 / unit)); j < ny && j * unit < y1; j++) for (let i = Math.max(0, Math.floor(x0 / unit)); i < nx && i * unit < x1; i++) {
      const im = getImage(`${MAP_DIR}l${level}-${i}-${j}.webp`, this.redraw); if (im) this.ctx.drawImage(im, i * unit, j * unit, im.naturalWidth * unit / 1024 + 0.4, im.naturalHeight * unit / 1024 + 0.4);
    }
  }
  drawRoads(x0, y0, x1, y1) {
    const { ctx, view: v } = this; this.roads = this.roads || buildRoads(); ctx.lineCap = 'round';
    for (const pass of [0, 1]) for (const r of this.roads) {
      const [a, m, b] = r.p; if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1 || Math.max(a[1], b[1]) < y0 || Math.min(a[1], b[1]) > y1) continue;
      if (r.sea && !pass) continue; ctx.setLineDash(r.sea ? [5 / v.s, 6 / v.s] : []); ctx.strokeStyle = r.sea ? 'rgba(225,240,245,0.5)' : (pass ? 'rgba(214,184,128,0.7)' : 'rgba(40,28,16,0.4)'); ctx.lineWidth = (r.sea ? 1.4 : pass ? 1.2 : 2.6) / v.s;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  highlight(now) {
    const { ctx, view: v } = this, line = (id, c, w, dash) => { const g = PROV_GEO[id]; if (!g) return; ctx.setLineDash(dash ? [9 / v.s, 6 / v.s] : []); ctx.lineDashOffset = REDUCED.matches ? 0 : -now / 45 / v.s; ctx.strokeStyle = c; ctx.lineWidth = w / v.s; ctx.stroke(g.path); };
    for (const [id, c] of Object.entries(this.marks)) { line(id, c, 2.4); ctx.fillStyle = c.replace(/[\d.]+\)$/, '0.16)'); ctx.fill(PROV_GEO[id].path); }
    if (this.hover && this.hover !== this.selected) { ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fill(PROV_GEO[this.hover].path); line(this.hover, 'rgba(255,255,255,0.6)', 1.6); }
    if (this.selected) { line(this.selected, 'rgba(8,12,20,0.8)', 5); line(this.selected, '#a5f3fc', 2.6, true); }
    ctx.setLineDash([]);
  }
  drawEffects(now) {
    const { ctx } = this;
    for (const e of this.effects) {
      const k = clamp((now - e.start) / e.dur, 0, 1), b = PROV_GEO[e.to], a = PROV_GEO[e.from]; if (!b) continue; const [bx, by] = this.toScreen(b.c[0], b.c[1]);
      if (a) {
        const [ax, ay] = this.toScreen(a.c[0], a.c[1]), t = Math.min(1, k * 2.2), mx = (ax + bx) / 2 - (by - ay) * 0.16, my = (ay + by) / 2 + (bx - ax) * 0.16, q = (s) => [(1 - s) ** 2 * ax + 2 * (1 - s) * s * mx + s * s * bx, (1 - s) ** 2 * ay + 2 * (1 - s) * s * my + s * s * by];
        const pts = []; for (let i = 0; i <= 18; i++) pts.push(q(t * i / 18)); ctx.globalAlpha = 1 - Math.max(0, k - 0.7) / 0.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [w, c] of [[9, 'rgba(20,12,8,0.75)'], [5.5, e.color || '#e2574c']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }
        const z = pts[18], y = pts[15], an = Math.atan2(z[1] - y[1], z[0] - y[0]); ctx.save(); ctx.translate(z[0], z[1]); ctx.rotate(an); ctx.fillStyle = e.color || '#e2574c'; ctx.strokeStyle = 'rgba(20,12,8,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-5, -9); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.globalAlpha = (1 - k) * 0.85; ctx.strokeStyle = e.color || '#ffe1a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, 16 + k * 34, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  drawSites(vis) {
    const { ctx, view: v, state: st } = this, big = clamp((v.s - 0.5) / 0.7, 0, 1), size = 15 + big * 19, order = vis.slice().sort((a, b) => a.c[1] - b.c[1]);
    for (const g of order) {
      const p = st.provinces[g.id], camp = st.camps[p.owner], [x, y] = this.toScreen(g.c[0], g.c[1]), sel = g.id === this.selected;
      if (v.s < 0.42) { ctx.fillStyle = camp ? shade(camp.color, 0.25) : '#cfc8b4'; ctx.strokeStyle = 'rgba(15,10,6,0.85)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, sel ? 5.5 : 3.8, 0, 7); ctx.fill(); ctx.stroke(); if (sel || (camp && v.s > 0.3 && this.isSeat(p))) drawKamon(ctx, camp, x, y - 10, 9); continue; }
      // 城札: 縦書きの国名と、家の色で縁取った家紋（戦国風雲記の全国地図と同じ作法）
      const R = 11 + big * 8, color = camp ? camp.color : '#8b8573', name = provJp(g.id), fs = 13 + big * 6, pw = fs + 8, ph = name.length * fs * 1.02 + 9, top = y - R - 4 - ph;
      if (v.s > 0.95) { const fort = facEffect(p, 'defBonus'), z = 20 + big * 10; [fort >= 0.45 ? 'kisaku' : fort > 0 ? 'toride' : 'mura'].concat(p.facilities.filter((f) => !FACILITIES[f].effect.defBonus).map((f) => FACILITIES[f].icon)).forEach((n, i) => { const im = getImage(`assets/taihei/icons/${n}.webp`, this.redraw); if (im) ctx.drawImage(im, x + pw / 2 + 5, y - R - z * (i + 1) * 0.92, z, z); }); }
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x + 1.5, y + R * 0.9, R * 0.95, R * 0.35, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(12,14,18,0.9)'; ctx.strokeStyle = sel ? '#a5f3fc' : shade(color, 0.12); ctx.lineWidth = sel ? 2.4 : 1.7; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - pw / 2, top, pw, ph, 5); else ctx.rect(x - pw / 2, top, pw, ph); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbf5e6'; ctx.font = `700 ${fs}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; [...name].forEach((ch, i) => ctx.fillText(ch, x, top + 5 + fs * 1.02 * (i + 0.5)));
      ctx.beginPath(); ctx.arc(x, y, R + 2.4, 0, 7); ctx.fillStyle = shade(color, -0.05); ctx.fill(); ctx.strokeStyle = 'rgba(8,10,14,0.9)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, R - 0.6, 0, 7); ctx.fillStyle = camp ? '#f7f1e2' : '#cfc8b4'; ctx.fill(); if (!camp) { ctx.fillStyle = '#5a5342'; ctx.font = `700 ${Math.round(R * 1.05)}px serif`; ctx.fillText('国', x, y + 0.5); }
      if (camp) { ctx.save(); ctx.translate(x, y); ctx.fillStyle = shade(color, -0.55); ctx.strokeStyle = ctx.fillStyle; drawKamonShape(ctx, KAMON_STYLE[camp.id] || KAMON_STYLE[camp.parentGroup] || 'mitsuuroko', R * 0.72); ctx.restore(); }
      const txt = String(Math.round(p.garrison)); ctx.font = `700 ${Math.round(10 + big * 2)}px system-ui,sans-serif`; const w = ctx.measureText(txt).width + 9, h = 13 + big * 3, ty = y + R + 4;
      ctx.fillStyle = 'rgba(9,12,18,0.88)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, ty, w, h, 4); else ctx.rect(x - w / 2, ty, w, h); ctx.fill(); ctx.fillStyle = '#f4d992'; ctx.fillText(txt, x, ty + h / 2 + 0.5);
      if (p.owner && p.order < 30) { ctx.fillStyle = '#ff9b6a'; ctx.font = '800 13px system-ui'; ctx.fillText('乱', x + w / 2 + 9, ty + h / 2); }
    }
  }
  isSeat(p) { const st = this.state, l = leaderOf(st, p.owner); return l && l.province === p.id; }
  brush(text, x, y, px, fill, alpha) { const { ctx } = this; ctx.font = `${px}px "Yuji Boku","Hiragino Mincho ProN","Yu Mincho",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.strokeStyle = 'rgba(14,10,6,0.82)'; ctx.lineWidth = Math.max(2.5, px * 0.2); ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y); ctx.globalAlpha = 1; }
  drawNames(vis) {
    const { view: v, state: st } = this, used = [], free = (x, y, w, h) => { const b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (used.some((u) => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1])) return false; used.push(b); return true; };
    if (v.s < 0.42) {
      // 引いた図では、勢力名を領国の重心に大書する
      const by = {}; for (const p of Object.values(st.provinces)) if (p.owner) (by[p.owner] = by[p.owner] || []).push(PROV_GEO[p.id]);
      for (const [cid, list] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
        const cx = list.reduce((s, g) => s + g.l[0], 0) / list.length, cy = list.reduce((s, g) => s + g.l[1], 0) / list.length, g = list.slice().sort((a, b) => Math.hypot(a.l[0] - cx, a.l[1] - cy) - Math.hypot(b.l[0] - cx, b.l[1] - cy))[0];
        const name = st.camps[cid].jp.replace(/（.*$/, '').replace(/^鎌倉幕府・/, ''), px = clamp((11 + Math.sqrt(list.length) * 5.2) * Math.sqrt(v.s / 0.36), 12, 40), [x, y] = this.toScreen(g.l[0], g.l[1]); let yy = null; for (const d of [0, -16, 18, -32, 34]) if (free(x, y + d, name.length * px * 0.98, px)) { yy = y + d; break; }
        if (yy != null) this.brush(name, x, yy, px, shade(st.camps[cid].color, 0.66));
      }
      return;
    }
  }
  vignette() { const { ctx, w, h, dpr } = this; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.58); g.addColorStop(0, 'rgba(5,7,13,0)'); g.addColorStop(1, 'rgba(5,7,13,0.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  /* 地図は日本列島を横長に収めるため回してある。北の向きを羅針盤で示す */
  compass() {
    const { ctx } = this, x = this.pad.l + 44, y = this.h - this.pad.b - 46, r = 22; if (this.w < 700) return;
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(8,12,20,0.6)'; ctx.strokeStyle = 'rgba(236,220,180,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.rotate(GEO.north * Math.PI / 180);
    ctx.fillStyle = '#e2574c'; ctx.beginPath(); ctx.moveTo(0, -r * 0.82); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.fill(); ctx.fillStyle = '#ece4d0'; ctx.beginPath(); ctx.moveTo(0, r * 0.82); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.fill(); ctx.fillStyle = '#fdf6e4'; ctx.font = '700 12px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('北', 0, -r - 9); ctx.restore();
  }
}
