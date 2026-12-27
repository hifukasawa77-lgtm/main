/* 幕末風雲記 — 家紋・画像の一元管理・動かせる画面（PanView）・日本地図（MapView）。
 * 地図は太平風雲記の高精細タイル（assets/taihei/map/）を共用する。座標は 4096×2304 */
(function (root) {
  'use strict';
  const B = root.BAKU, GEO = root.TAIHEI_GEO, DIR = 'assets/taihei/map/', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const REDUCED = B.REDUCED = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const IMG = new Map();
  /* 画像は1か所で持つ。読めなければ null のまま＝描く側は代わりの絵を用意する */
  const getImage = B.getImage = (src, onload) => { let e = IMG.get(src); if (!e) { e = { img: new Image(), ok: false, bad: false, wait: [] }; IMG.set(src, e); e.img.onload = () => { e.ok = true; e.wait.splice(0).forEach((f) => f()); }; e.img.onerror = () => { e.bad = true; e.wait.splice(0); }; e.img.src = src; } if (!e.ok && !e.bad && onload && !e.wait.includes(onload)) e.wait.push(onload); return e.ok ? e.img : null; };
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const rgba = B.rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
  const shade = B.shade = (h, k) => `rgb(${rgb(h).map((v) => Math.round(clamp(k > 0 ? v + (255 - v) * k : v * (1 + k), 0, 255))).join(',')})`;

  /* ---- 家紋（SVG。地図では画像にして使い回す） ---- */
  const three = (d) => [0, 120, 240].map((a) => `<path d="${d}" transform="rotate(${a} 24 24)"/>`).join(''), dots = (n, R, r) => Array.from({ length: n }, (_, i) => `<circle cx="${(24 + Math.sin(i / n * 6.2832) * R).toFixed(2)}" cy="${(24 - Math.cos(i / n * 6.2832) * R).toFixed(2)}" r="${r}"/>`).join(''), ring = '<circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="2.2"/>', g = (s) => `<g fill="currentColor">${s}</g>`;
  const CREST = {
    aoi: ring + g(three('M24 23C18 21 13 17 14 10c7-2 12 4 10 13Z') + '<circle cx="24" cy="24" r="3"/>'), shimazu: '<circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="3"/><path d="M8 24h32M24 8v32" fill="none" stroke="currentColor" stroke-width="5"/>',
    mori: ring + g('<circle cx="14" cy="18" r="4.6"/><circle cx="34" cy="18" r="4.6"/><circle cx="24" cy="12" r="4.6"/><path d="M10 29h28v5H10z"/>'), kashiwa: ring + g(three('M24 24C13 23 9 17 12 10c9-1 14 6 12 14Z') + '<circle cx="24" cy="24" r="3"/>'),
    nabeshima: ring + g('<path d="M24 8c-5 5-8 10-8 16s3 11 8 16c5-5 8-10 8-16S29 13 24 8Zm0 8c2 4 3 7 3 10s-1 6-3 9c-2-3-3-6-3-9s1-6 3-10Z" fill-rule="evenodd"/><path d="M9 24c5-5 10-8 15-8v7c-3 0-6 1-9 3 3 2 6 3 9 3v7c-5 0-10-3-15-8l4-2-4-2Zm30 0c-5-5-10-8-15-8v7c3 0 6 1 9 3-3 2-6 3-9 3v7c5 0 10-3 15-8l-4-2 4-2Z"/>'),
    katabami: ring + g(three('M24 23C17 18 16 13 20 10c2-1 3 1 4 3 1-2 2-4 4-3 4 3 3 8-4 13Z') + '<circle cx="24" cy="24" r="3"/>'), kiku: g(Array.from({ length: 16 }, (_, i) => `<path d="M24 20 21.4 7a2.6 2.6 0 0 1 5.2 0Z" transform="rotate(${i * 22.5} 24 24)"/>`).join('') + '<circle cx="24" cy="24" r="4"/>'),
    mitsubiki: ring + g('<path d="M12.5 11h5v26h-5zM21.5 7h5v34h-5zM30.5 11h5v26h-5z"/>'), umebachi: g(dots(5, 13, 6.4) + '<circle cx="24" cy="24" r="4.6"/>'), igeta: '<path d="M16 6v36M32 6v36M6 16h36M6 32h36" fill="none" stroke="currentColor" stroke-width="5"/>', sangai: g('<path d="M24 5l8 6-8 6-8-6zM24 16l12 7-12 7-12-7zM24 28l17 7.5L24 43 7 35.5z"/>'),
    /* 諸藩の紋。割菱・直違・六曜・六文銭・源氏車・四つ目結 */
    hishi: ring + g('<path d="M24 8l7 6.6-7 6.6-7-6.6zM24 26.8l7 6.6-7 6.6-7-6.6zM14 17.4l7 6.6-7 6.6L7 24zM34 17.4l7 6.6-7 6.6-7-6.6z"/>'), sujikai: '<path d="M8 8l32 32M40 8L8 40" fill="none" stroke="currentColor" stroke-width="7"/>', rokuyo: g(dots(5, 14.5, 5.6) + '<circle cx="24" cy="24" r="5.6"/>'),
    rokumon: g([[10, 16], [24, 16], [38, 16], [10, 32], [24, 32], [38, 32]].map(([x, y]) => `<path fill-rule="evenodd" d="M${x - 6.4} ${y}a6.4 6.4 0 1 0 12.8 0a6.4 6.4 0 1 0-12.8 0ZM${x - 2.1} ${y - 2.1}h4.2v4.2h-4.2z"/>`).join('')),
    kuruma: '<circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="4.4"/>' + g(Array.from({ length: 12 }, (_, i) => `<path d="M23 20V6h2v14z" transform="rotate(${i * 30} 24 24)"/>`).join('') + '<circle cx="24" cy="24" r="5.4"/>'),
    yotsume: g([[24, 12.4], [24, 35.6], [12.4, 24], [35.6, 24]].map(([x, y]) => `<path fill-rule="evenodd" d="M${x} ${y - 10}l10 10-10 10-10-10zM${x} ${y - 3.6}l-3.6 3.6 3.6 3.6 3.6-3.6z"/>`).join('')),
    tomoe: ring + g(three('M24 10a6 6 0 1 1-6 6c0-7 7-11 15-7 5 3 7 8 6 14-2-7-6-11-15-13Z')), kuyo: g(dots(8, 15, 4.2) + '<circle cx="24" cy="24" r="7"/>'),
  };
  B.crestSvg = (t) => `<svg viewBox="0 0 48 48" aria-hidden="true">${CREST[t] || ring + `<text x="24" y="32" text-anchor="middle" font-size="24" font-weight="700" font-family="serif" fill="currentColor">${String(t || '藩').slice(0, 1).replace(/[<>&]/g, '')}</text>`}</svg>`;
  const crestImage = B.crestImage = (t, color, onload) => getImage('data:image/svg+xml,' + encodeURIComponent(B.crestSvg(t).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" color="${color}" `)), onload);

  /* ---- ドラッグ・ピンチ・ホイールで動く canvas。地図と合戦が共用する ---- */
  class PanView {
    constructor(canvas, W, H) { this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.W = W; this.H = H; this.view = { x: W / 2, y: H / 2, s: 0.5 }; this.goal = null; this.pad = { l: 0, r: 0, t: 0, b: 0 }; this.dirty = true; this.errors = []; this.pointers = new Map(); this.redraw = () => { this.dirty = true; }; this.alive = true; this.w = this.h = 1; this.dpr = 1; this._bind(); this.resize(); this._loop = this._loop.bind(this); requestAnimationFrame(this._loop); }
    resize() { const r = this.cv.getBoundingClientRect(); if (!r.width) return; const old = this.w; this.w = r.width; this.h = r.height; this.dpr = Math.min(2.5, root.devicePixelRatio || 1); const W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } if (old <= 1) this.view.s = this.minS(); this.view.s = clamp(this.view.s, this.minS(), this.maxS()); this.clampView(this.view); if (this.goal) this.clampView(this.goal); this.dirty = true; }
    /* 使える広さ（パネルに隠れない部分）に収まる倍率 */
    minS() { const w = Math.max(80, this.w - this.pad.l - this.pad.r), h = Math.max(80, this.h - this.pad.t - this.pad.b); return Math.min(w / this.W, h / this.H); }
    maxS() { return 2.4; }
    clampView(v) { const { l, r, t, b } = this.pad, fit = (c, half, size, p0, p1) => { const lo = half - p0 / v.s, hi = size - half + p1 / v.s; return lo > hi ? (lo + hi) / 2 : clamp(c, lo, hi); }; v.x = fit(v.x, this.w / 2 / v.s, this.W, l, r); v.y = fit(v.y, this.h / 2 / v.s, this.H, t, b); }
    toScreen(x, y) { return [(x - this.view.x) * this.view.s + this.w / 2, (y - this.view.y) * this.view.s + this.h / 2]; }
    toMap(px, py) { return [(px - this.w / 2) / this.view.s + this.view.x, (py - this.h / 2) / this.view.s + this.view.y]; }
    flyTo(x, y, s, now) { s = clamp(s || this.view.s, this.minS(), this.maxS()); const v = { x: x + (this.pad.r - this.pad.l) / 2 / s, y: y + (this.pad.b - this.pad.t) / 2 / s, s }; this.clampView(v); if (REDUCED.matches || now) { this.view = v; this.goal = null; } else this.goal = v; this.dirty = true; }
    zoomAt(px, py, k) { const [mx, my] = this.toMap(px, py), s = clamp(this.view.s * k, this.minS(), this.maxS()); this.goal = null; this.view = { s, x: mx - (px - this.w / 2) / s, y: my - (py - this.h / 2) / s }; this.clampView(this.view); this.dirty = true; }
    zoomStep(k) { this.zoomAt(this.pad.l + (this.w - this.pad.l - this.pad.r) / 2, this.pad.t + (this.h - this.pad.t - this.pad.b) / 2, k); }
    onPick() {} onHover() {} onKey() {} draw() {} busy() { return false; }
    _bind() {
      const c = this.cv, pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      c.addEventListener('pointerdown', (e) => { const p = pos(e); try { c.setPointerCapture(e.pointerId); } catch (_) { /* 合成イベントでは掴めない */ } this.pointers.set(e.pointerId, p); if (this.pointers.size === 1) { this.down = p; this.moved = false; } else this.moved = true; this.goal = null; });
      c.addEventListener('pointermove', (e) => { const p = pos(e), old = this.pointers.get(e.pointerId); if (!old) { if (e.pointerType !== 'touch') this.onHover(p); return; } if (this.pointers.size === 1) { if (this.down && Math.hypot(p[0] - this.down[0], p[1] - this.down[1]) > 7) this.moved = true; if (this.moved) { this.view.x -= (p[0] - old[0]) / this.view.s; this.view.y -= (p[1] - old[1]) / this.view.s; this.clampView(this.view); this.dirty = true; } this.pointers.set(e.pointerId, p); } else { const o = [...this.pointers].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(old[0] - o[0], old[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]); this.pointers.set(e.pointerId, p); if (d0 > 8) this.zoomAt((p[0] + o[0]) / 2, (p[1] + o[1]) / 2, d1 / d0); } });
      const up = (e) => { const had = this.pointers.delete(e.pointerId); if (had && e.type === 'pointerup' && !this.moved && !this.pointers.size) this.onPick(pos(e)); if (!this.pointers.size) this.down = null; };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (!this.pointers.size) this.onHover(null); });
      c.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); this.zoomAt(p[0], p[1], Math.exp(-clamp(e.deltaY, -240, 240) * 0.0016)); }, { passive: false }); c.addEventListener('keydown', (e) => this.onKey(e));
      this._rs = () => this.resize(); root.addEventListener('resize', this._rs); if (root.ResizeObserver) { this._ro = new ResizeObserver(this._rs); this._ro.observe(c); }
    }
    destroy() { this.alive = false; root.removeEventListener('resize', this._rs); if (this._ro) this._ro.disconnect(); }
    _loop(now) {
      if (!this.alive) return;
      if (this.goal) { const v = this.view, o = this.goal, k = 0.17; v.x += (o.x - v.x) * k; v.y += (o.y - v.y) * k; v.s += (o.s - v.s) * k; if (Math.abs(o.s - v.s) < 0.002 && Math.hypot(o.x - v.x, o.y - v.y) < 0.6) { this.view = o; this.goal = null; } this.dirty = true; }
      if (this.w > 1 && !document.hidden && (this.dirty || this.busy(now))) { this.dirty = false; try { this.draw(now); } catch (e) { if (this.errors.length < 20) { this.errors.push(String((e && e.stack) || e)); console.error('[bakumatsu draw]', e); } } }
      requestAnimationFrame(this._loop);
    }
  }
  B.PanView = PanView;

  /* ---- 国の形。同じ国に拠点が複数あるときは、近い方の拠点で割る ---- */
  const PROV = {}; for (const [id, o] of Object.entries(GEO.provinces)) { const path = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const a of o.p) { let x = a[0], y = a[1]; path.moveTo(x, y); for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; path.lineTo(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } path.closePath(); } PROV[id] = { id, path, box: [x0, y0, x1, y1] }; }
  const HOLD = {}; B.SITES.forEach((s) => s.provs.forEach((p) => (HOLD[p] = HOLD[p] || []).push(s)));
  /* 国 p のうち拠点 s に近い側だけの多角形（同じ国の他の拠点との垂直二等分線で切る） */
  const cell = (s, list) => { let poly = [[0, 0], [GEO.w, 0], [GEO.w, GEO.h], [0, GEO.h]]; list.forEach((o) => { if (o === s) return; const nx = o.x - s.x, ny = o.y - s.y, c = (o.x * o.x + o.y * o.y - s.x * s.x - s.y * s.y) / 2, d = (p) => c - (p[0] * nx + p[1] * ny), out = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], da = d(a), db = d(b); if (da >= 0) out.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); poly = out; }); const path = new Path2D(); poly.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); path.closePath(); return path; };
  const AREA = {}; B.SITES.forEach((s) => { AREA[s.id] = s.provs.map((p) => ({ g: PROV[p], cut: HOLD[p].length > 1 ? cell(s, HOLD[p]) : null })); });
  B.PROV = PROV;

  class MapView extends PanView {
    constructor(canvas, hooks) { super(canvas, GEO.w, GEO.h); this.hooks = hooks || {}; this.S = null; this.selected = null; this.hover = null; this.marks = {}; this.effects = []; this.key = ''; this.tickets = []; this.terrOn = true; this.pct = 0; }
    /* 広い画面では、地図の端より外（何もない海）を見せない。札や命令の下にも地図を敷く。縦長の画面では、列島がまるごと入るまで引ける */
    cover() { return this.w >= 900 && this.w > this.h; }
    minS() { if (this.cover()) return Math.max(this.w / GEO.w, this.h / GEO.h); const w = Math.max(80, this.w - this.pad.l - this.pad.r), h = Math.max(80, this.h - this.pad.t - this.pad.b); return Math.max(w / 3500, h / 2050) * 0.82; }
    maxS() { return 2.6; }
    clampView(v) { const p = this.pad; if (this.cover()) this.pad = { l: 0, r: 0, t: 0, b: 0 }; super.clampView(v); this.pad = p; }
    setState(S) { this.S = S; this.dirty = true; }
    busy(now) { this.effects = (this.effects || []).filter((e) => now - e.start < e.dur); return this.effects.length || (this.S && this.S.pending && !REDUCED.matches && now - (this.last || 0) > 50) || (this.selected && !REDUCED.matches && now - (this.last || 0) > 70); }
    addEffect(e) { this.effects.push(Object.assign({ start: performance.now(), dur: 2400 }, e)); this.dirty = true; }
    focus(id, s) { const t = B.rules.SITE[id]; if (t) this.flyTo(t.x, t.y, s || Math.max(this.view.s, 0.7)); }
    showAll(now) { this.flyTo(2060, 1120, this.minS(), now); }
    siteAt(px, py) {
      const [x, y] = this.toMap(px, py); let best = null; B.SITES.forEach((s) => { const [a, b] = this.toScreen(s.x, s.y), d = Math.hypot(a - px, (b - 8) - py); if (d < 26 && (!best || d < best.d)) best = { d, id: s.id }; }); if (best) return best.id;
      this.ctx.save(); this.ctx.setTransform(1, 0, 0, 1, 0, 0); const hit = B.SITES.find((s) => AREA[s.id].some((a) => x >= a.g.box[0] && x <= a.g.box[2] && y >= a.g.box[1] && y <= a.g.box[3] && this.ctx.isPointInPath(a.g.path, x, y) && (!a.cut || this.ctx.isPointInPath(a.cut, x, y)))); this.ctx.restore(); return hit ? hit.id : null;
    }
    onPick(p) { const id = this.siteAt(p[0], p[1]); if (this.hooks.pick) this.hooks.pick(id); }
    onHover(p) { const id = p ? this.siteAt(p[0], p[1]) : null; this.cv.style.cursor = id ? 'pointer' : 'grab'; if (id !== this.hover) { this.hover = id; this.dirty = true; } }
    onKey(e) { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); const f = B.rules.SITE[this.selected] || B.SITES[14]; let best = null; B.SITES.forEach((s) => { const x = s.x - f.x, y = s.y - f.y, a = x * d[0] + y * d[1], b = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (a > 4 && b < a * 1.6) { const v = a + b * 0.7; if (!best || v < best.v) best = { v, id: s.id }; } }); if (best && this.hooks.pick) this.hooks.pick(best.id); } else if (e.key === '+' || e.key === '=') this.zoomStep(1.3); else if (e.key === '-') this.zoomStep(1 / 1.3); }
    /* 領国の色は、持ち主が変わったときだけ塗り直す */
    territory() {
      const S = this.S, key = B.SITES.map((s) => S.control[s.id]).join(); if (key === this.key && this.terr) return this.terr; this.key = key;
      const K = 0.5, cv = this.terr || document.createElement('canvas'); cv.width = GEO.w * K; cv.height = GEO.h * K; const c = cv.getContext('2d'); c.scale(K, K); c.lineJoin = 'round';
      B.SITES.forEach((s) => { const f = B.rules.F[S.control[s.id]]; if (!AREA[s.id].length) { const r = c.createRadialGradient(s.x, s.y, 8, s.x, s.y, 130); r.addColorStop(0, rgba(f.color, 0.5)); r.addColorStop(1, rgba(f.color, 0)); c.fillStyle = r; c.fillRect(s.x - 130, s.y - 130, 260, 260); } AREA[s.id].forEach((a) => { c.save(); if (a.cut) c.clip(a.cut); c.clip(a.g.path); c.fillStyle = rgba(f.color, 0.2); c.fill(a.g.path); c.strokeStyle = rgba(f.color, 0.22); c.lineWidth = 36; c.stroke(a.g.path); c.strokeStyle = rgba(f.color, 0.55); c.lineWidth = 12; c.stroke(a.g.path); if (a.cut) { c.lineWidth = 16; c.strokeStyle = rgba(f.color, 0.42); c.stroke(a.cut); } c.restore(); }); });
      this.terr = cv; return cv;
    }
    draw(now) {
      this.last = now; const { ctx, view: v, dpr, S } = this, px = v.s * dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#071a33'; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
      ctx.setTransform(px, 0, 0, px, (this.w / 2 - v.x * v.s) * dpr, (this.h / 2 - v.y * v.s) * dpr); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      const l0 = getImage(DIR + 'l0.webp', this.redraw); if (l0) ctx.drawImage(l0, 0, 0, GEO.w, GEO.h); const [x0, y0] = this.toMap(0, 0), [x1, y1] = this.toMap(this.w, this.h);
      if (px > 0.55) this.tiles(1, 1024, 4, 3, x0, y0, x1, y1); if (px > 1.15) this.tiles(2, 512, 8, 5, x0, y0, x1, y1);
      const m = S ? S.month : 7, se = [12, 1, 2].includes(m) ? ['snow', 1] : m === 3 ? ['snow', 0.4] : m === 10 || m === 11 ? ['autumn', 0.9] : null; if (se) { const im = getImage(DIR + se[0] + '.webp', this.redraw); if (im) { ctx.globalAlpha = se[1]; ctx.drawImage(im, 0, 0, GEO.w, GEO.h); ctx.globalAlpha = 1; } }
      if (!S) return this.vignette();
      if (this.terrOn) ctx.drawImage(this.territory(), 0, 0, GEO.w, GEO.h); const n = Math.round(v.s / this.minS() * 100); if (n !== this.pct) { this.pct = n; if (this.hooks.zoom) this.hooks.zoom(n); } const vis = Object.values(PROV).filter((p) => p.box[2] > x0 && p.box[0] < x1 && p.box[3] > y0 && p.box[1] < y1); ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(28,20,12,0.5)'; ctx.lineWidth = 1.1 / v.s; vis.forEach((p) => ctx.stroke(p.path));
      this.roads(); this.highlight(now); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.arrows(now); this.sites(now); this.vignette(); this.compass();
    }
    tiles(level, unit, nx, ny, x0, y0, x1, y1) { for (let j = Math.max(0, Math.floor(y0 / unit)); j < ny && j * unit < y1; j++) for (let i = Math.max(0, Math.floor(x0 / unit)); i < nx && i * unit < x1; i++) { const im = getImage(`${DIR}l${level}-${i}-${j}.webp`, this.redraw); if (im) this.ctx.drawImage(im, i * unit, j * unit, im.naturalWidth * unit / 1024 + 0.4, im.naturalHeight * unit / 1024 + 0.4); } }
    bend(a, b, sea, by) { let h = 0; for (const ch of a.id + b.id) h = (h * 31 + ch.charCodeAt(0)) | 0; const k = by || ((h % 100) / 100) * (sea ? 0.2 : 0.1); return [(a.x + b.x) / 2 - (b.y - a.y) * k, (a.y + b.y) / 2 + (b.x - a.x) * k]; }
    roads() { const { ctx, view: v } = this, T = B.rules.SITE; ctx.lineCap = 'round'; for (const pass of [0, 1]) B.EDGES.forEach(([p, q, sea, by]) => { if (sea && !pass) return; const a = T[p], b = T[q], m = this.bend(a, b, sea, by); ctx.setLineDash(sea ? [6 / v.s, 6 / v.s] : []); ctx.strokeStyle = sea ? 'rgba(232,244,250,0.62)' : pass ? 'rgba(236,206,150,0.86)' : 'rgba(40,28,16,0.5)'; ctx.lineWidth = (sea ? 1.5 : pass ? 1.6 : 3.4) / v.s; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(m[0], m[1], b.x, b.y); ctx.stroke(); }); ctx.setLineDash([]); }
    outline(id, c, w, dash, now, fill) { const { ctx, view: v } = this; AREA[id].forEach((a) => { ctx.save(); if (a.cut) ctx.clip(a.cut); if (fill) { ctx.fillStyle = fill; ctx.fill(a.g.path); } ctx.setLineDash(dash ? [10 / v.s, 6 / v.s] : []); ctx.lineDashOffset = REDUCED.matches ? 0 : -now / 45 / v.s; ctx.strokeStyle = c; ctx.lineWidth = w / v.s; ctx.stroke(a.g.path); ctx.restore(); }); }
    highlight(now) { Object.entries(this.marks).forEach(([id, c]) => this.outline(id, c, 3, false, now, c.replace(/[\d.]+\)$/, '0.2)'))); if (this.hover && this.hover !== this.selected) this.outline(this.hover, 'rgba(255,255,255,0.7)', 1.8, false, now, 'rgba(255,255,255,0.1)'); if (this.selected) { this.outline(this.selected, 'rgba(50,20,10,0.75)', 6); this.outline(this.selected, '#ffe9a8', 3, true, now); } }
    arrow(a, b, t, color, alpha) { const { ctx } = this, [ax, ay] = this.toScreen(a.x, a.y), [bx, by] = this.toScreen(b.x, b.y), mx = (ax + bx) / 2 - (by - ay) * 0.16, my = (ay + by) / 2 + (bx - ax) * 0.16, q = (s) => [(1 - s) ** 2 * ax + 2 * (1 - s) * s * mx + s * s * bx, (1 - s) ** 2 * ay + 2 * (1 - s) * s * my + s * s * by], pts = []; for (let i = 0; i <= 18; i++) pts.push(q(t * i / 18 * 0.93)); ctx.globalAlpha = alpha; ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, c] of [[10, 'rgba(255,246,226,0.9)'], [6, color]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); } const z = pts[18], y = pts[15]; ctx.save(); ctx.translate(z[0], z[1]); ctx.rotate(Math.atan2(z[1] - y[1], z[0] - y[0])); ctx.fillStyle = color; ctx.strokeStyle = 'rgba(255,246,226,0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-5, -10); ctx.lineTo(-5, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1; }
    arrows(now) {
      const T = B.rules.SITE, { ctx } = this; if (this.S.pending) { const p = this.S.pending; this.arrow(T[p.from], T[p.to], REDUCED.matches ? 1 : 0.7 + 0.3 * Math.sin(now / 260), '#b5362b', 1); }
      this.effects.forEach((e) => { const k = clamp((now - e.start) / e.dur, 0, 1), b = T[e.to]; if (e.from) this.arrow(T[e.from], b, Math.min(1, k * 2.2), e.color || '#b5362b', 1 - Math.max(0, k - 0.7) / 0.3); const [x, y] = this.toScreen(b.x, b.y); ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = e.color || '#ffe1a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 16 + k * 34, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; });
    }
    /* 拠点の印（家の色の輪に家紋）と、縦書きの札。戦国風雲記の地図と同じ形。
     * 重なる札は大きな拠点を優先し、置き場所が無ければ印だけにする */
    sites(now) {
      const { ctx, view: v, S } = this, big = clamp((v.s - 0.34) / 0.6, 0, 1), used = [], me = S.faction, lite = B.ui ? B.ui.lite : (c) => c, FONT = '"Hiragino Sans","Yu Gothic","Noto Sans JP","Noto Sans CJK JP","Segoe UI",sans-serif'; this.tickets = [];
      const free = (x, y, w, h) => !used.some((u) => u[0] < x + w / 2 && u[2] > x - w / 2 && u[1] < y + h / 2 && u[3] > y - h / 2), take = (x, y, w, h) => { if (!free(x, y, w, h)) return false; used.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); return true; };
      const R = 9 + big * 8, pts = B.SITES.map((s) => { const [x, y] = this.toScreen(s.x, s.y); return { s, x, y, o: B.rules.F[S.control[s.id]], pr: (s.id === this.selected ? 1e6 : 0) + (S.control[s.id] === me ? 1e5 : 0) + (this.marks[s.id] ? 5e4 : 0) + s.income }; }).filter((p) => p.x > -60 && p.y > -120 && p.x < this.w + 60 && p.y < this.h + 120);
      pts.forEach((p) => used.push([p.x - R, p.y - R, p.x + R, p.y + R]));
      if (v.s > 0.62) pts.slice().sort((a, b) => a.y - b.y).forEach(({ x, y, s }) => { const im = getImage(`assets/sengoku/gpt/map-sites/${s.kind === '港' ? 'port-town' : 'castle'}.webp`, this.redraw); if (im) { const z = 40 + big * 42; ctx.drawImage(im, x + R * 0.6, y - z * 0.5, z, z * im.naturalHeight / im.naturalWidth); } });
      pts.forEach(({ s, x, y, o }) => {
        const sel = s.id === this.selected, mine = o.id === me, disc = (r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); };
        if (sel) disc(R + 5.5, '#ffe9a8'); disc(R + 3.5, 'rgba(5,7,13,0.85)'); disc(R + 2, lite(o.color)); disc(R - 1.2, mine ? '#1c1408' : '#0b0f19'); const im = crestImage(o.crest, mine ? '#ffd977' : '#fdf8ea', this.redraw), q = (R - 2) * 0.86; if (im) ctx.drawImage(im, x - q, y - q, q * 2, q * 2);
        if (S.unrest[s.id]) { ctx.fillStyle = '#c23b33'; ctx.beginPath(); ctx.arc(x + R, y - R, 7.5, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `700 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('乱', x + R, y - R + 0.5); }
      });
      const fs = 12.5 + big * 6, lh = fs * 1.12, w = fs + 9, gap = R + 6, pills = []; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      pts.sort((a, b) => b.pr - a.pr).forEach(({ s, x, y, o }) => {
        const mine = o.id === me, sel = s.id === this.selected, ch = Array.from(s.name), h = ch.length * lh + 9; let at = [[0, -gap - h / 2], [0, gap + h / 2], [gap + w / 2, 0], [-gap - w / 2, 0], [gap + w / 2, -h / 2], [-gap - w / 2, -h / 2], [gap + w / 2, h / 2], [-gap - w / 2, h / 2]].map(([dx, dy]) => [x + dx, y + dy]).find((q) => take(q[0], q[1], w, h)); if (!at) { if (!sel) return; at = [x, y - gap - h / 2]; }
        this.tickets.push({ id: s.id, x: at[0], y: at[1], w, h }); ctx.beginPath(); ctx.roundRect(at[0] - w / 2, at[1] - h / 2, w, h, 5); ctx.fillStyle = mine ? 'rgba(8,12,18,0.93)' : 'rgba(8,12,18,0.76)'; ctx.fill(); ctx.strokeStyle = sel ? '#ffe9a8' : lite(o.color); ctx.lineWidth = sel ? 2.4 : 1.6; ctx.stroke();
        ctx.font = `700 ${fs}px ${FONT}`; ch.forEach((c, i) => { const ty = at[1] - h / 2 + 4.5 + lh * (i + 0.5) + 0.5; ctx.fillStyle = 'rgba(2,6,23,0.9)'; ctx.fillText(c, at[0] + 1.2, ty + 1.2); ctx.fillStyle = '#fff'; ctx.fillText(c, at[0], ty); }); if (mine || v.s > 0.5 || sel) pills.push([s.id, x, y, mine]);
      });
      /* 兵の数。札の置き場所が決まってから、空いている所にだけ添える */
      ctx.font = `700 ${11 + big * 2}px ${FONT}`; pills.forEach(([id, x, y, mine]) => { const t = S.garrison[id].toLocaleString(), pw = ctx.measureText(t).width + 10, ph = 15 + big * 3, q = [[0, R + 5 + ph / 2], [0, -R - 5 - ph / 2], [R + 6 + pw / 2, 0], [-R - 6 - pw / 2, 0]].map(([dx, dy]) => [x + dx, y + dy]).find((a) => take(a[0], a[1], pw, ph)); if (!q) return; ctx.beginPath(); ctx.roundRect(q[0] - pw / 2, q[1] - ph / 2, pw, ph, 4); ctx.fillStyle = 'rgba(8,12,18,0.72)'; ctx.fill(); ctx.fillStyle = mine ? '#ffe2ab' : '#e2e8f0'; ctx.fillText(t, q[0], q[1] + 0.5); });
    }
    vignette() { const { ctx, w, h, dpr } = this; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const o = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.5, w / 2, h / 2, Math.hypot(w, h) * 0.6); o.addColorStop(0, 'rgba(5,7,13,0)'); o.addColorStop(1, 'rgba(5,7,13,0.4)'); ctx.fillStyle = o; ctx.fillRect(0, 0, w, h); }
    compass() { const { ctx } = this, r = 18, x = this.pad.l + 34, y = this.h - this.pad.b - 34; if (this.w < 900) return; ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(8,12,18,0.72)'; ctx.strokeStyle = 'rgba(190,146,65,0.8)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.rotate(GEO.north * Math.PI / 180); ctx.fillStyle = '#e0685c'; ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(4.5, 0); ctx.lineTo(-4.5, 0); ctx.fill(); ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(0, r * 0.8); ctx.lineTo(4.5, 0); ctx.lineTo(-4.5, 0); ctx.fill(); ctx.fillStyle = '#f8f0dc'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('北', 0, -r - 8); ctx.restore(); }
  }
  B.MapView = MapView; B.AREA = AREA;
})(window);
