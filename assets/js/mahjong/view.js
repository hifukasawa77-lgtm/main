/*
 * AI麻雀 卓の描画（Canvas 2D だけの立体描画）
 * 世界座標: 牌の幅=1。x右・y奥・z上。席0（自分）が手前で、席は反時計回りに 1=右 2=向かい 3=左。
 * カメラは首振りなし（上下の傾きだけ）なので、水平面は「画面の1行＝同じ奥行き」になり、行ごとの拡大で正確に貼れる。
 */
(function (root) {
  'use strict';
  const MJ = root.MJ, { ty } = MJ, TAU = Math.PI * 2;
  const TW = 1, TH = 1.35, TD = .8, CW = 240, CH = 324, DIR = 'assets/mahjong-table/';
  const FELT = { green: ['#1d6b50', '#0b3a2c', '#05211a'], navy: ['#24507c', '#102c4c', '#07172a'], plum: ['#5b3a6e', '#321d42', '#180d22'] };
  const BACK = { gold: ['#e8b04a', '#b87920', '#6d4410'], green: ['#3fa071', '#1b6b46', '#0b3a26'], blue: ['#4f86c6', '#275290', '#122a52'] };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ease = t => 1 - (1 - t) ** 3, lerp = (a, b, t) => a + (b - a) * t;
  const load = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(new Error('画像を読み込めません: ' + src)); i.src = src; });
  const faceIndex = (id, red) => red && MJ.RED.includes(id) ? 34 + MJ.RED.indexOf(id) : ty(id);

  class View {
    constructor(canvas) {
      this.cv = canvas; this.g = canvas.getContext('2d'); this.S = null; this.ui = { sel: -1, dim: null, marks: {}, show: [], turnGlow: true };
      this.felt = 'green'; this.back = 'gold'; this.anims = []; this.fx = []; this.dirty = true; this.raf = 0; this.calm = false; this.frames = 0; this.ready = false; this.handBox = []; this.time = 0;
    }
    async init() {
      const [atlas, room] = await Promise.all([load(DIR + 'tiles.webp'), load(DIR + 'room.webp')]);
      this.room = room;
      // 牌面は縮小版も持つ（小さく描くときに文字がちらつかない）
      this.faces = Array.from({ length: 37 }, (_, i) => {
        const a = mk(CW, CH); a.getContext('2d').drawImage(atlas, i % 10 * CW, (i / 10 | 0) * CH, CW, CH, 0, 0, CW, CH); const m = [a];
        for (let k = 0; k < 3; k++) { const p = m[k], b = mk(p.width / 2, p.height / 2), g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, b.width, b.height); m.push(b); } return m;
      });
      const s = mk(96, 118), g = s.getContext('2d'); g.shadowColor = '#000'; g.shadowBlur = 15; g.shadowOffsetX = 400; g.fillRect(20 - 400, 20, 56, 78); this.shadow = s;
      this.ready = true; this.theme(); this.resize();
    }
    theme(felt = this.felt, back = this.back) {
      this.felt = FELT[felt] ? felt : 'green'; this.back = BACK[back] ? back : 'gold'; if (!this.ready) return;
      const [hi, mid, lo] = BACK[this.back];
      const b = mk(120, 162), g = b.getContext('2d'); let q = g.createLinearGradient(0, 0, 120, 162); q.addColorStop(0, hi); q.addColorStop(.45, mid); q.addColorStop(1, lo); g.fillStyle = q; g.fillRect(0, 0, 120, 162);
      q = g.createLinearGradient(0, 0, 70, 120); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(.5, 'rgba(255,255,255,.05)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 120, 162);
      g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 117, 159); this.backTex = b;
      const side = (w) => { const c = mk(w, 60), x = c.getContext('2d'); let l = x.createLinearGradient(0, 0, 0, 60); l.addColorStop(0, '#fffdf4'); l.addColorStop(.1, '#f5eddb'); l.addColorStop(.6, '#dfd2b6'); l.addColorStop(.61, hi); l.addColorStop(.75, mid); l.addColorStop(1, lo); x.fillStyle = l; x.fillRect(0, 0, w, 60); l = x.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(255,255,255,.4)'); l.addColorStop(.1, 'rgba(255,255,255,0)'); l.addColorStop(.92, 'rgba(60,40,10,0)'); l.addColorStop(1, 'rgba(60,40,10,.4)'); x.fillStyle = l; x.fillRect(0, 0, w, 60); return c; };
      this.sideL = side(162); this.sideS = side(120); this.tableTex = null; this.bg = null; this.sprites = null; this.touch();
    }
    resize() {
      const r = this.cv.getBoundingClientRect(); if (!r.width || !r.height || !this.ready) return;
      this.dpr = Math.min(2, window.devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr);
      this.compact = r.width < 760 && r.height > r.width * .95;
      const L = this.L = this.compact ? { half: 9.9, frame: .75, river: 3.35, hand: 8.55, wall: 0, u0: -6.1, um: 9.3 } : { half: 12, frame: 1.15, river: 3.35, hand: 10.75, wall: 8.95, u0: -7.6, um: 11.4 };
      // 自分の手牌の大きさを先に決め、残りに卓を収める
      this.tw = Math.min(this.W / 15.4, this.H * (this.compact ? .115 : .135) / TH * 1.02, 84); this.handY = this.H - this.tw * TH - Math.max(8, this.tw * .16);
      this.cv.parentElement.style.setProperty('--hy', Math.round(this.H - this.handY + this.tw * .3) + 'px'); // ボタンや札を手牌の上に置くための高さ
      const e = L.half + L.frame, top = this.compact ? this.H * .035 : this.H * .055, bot = this.handY - this.tw * .24;
      this.th = this.compact ? 1.13 : .95; this.eye = [0, -Math.cos(this.th) * 40, Math.sin(this.th) * 40]; this.F = 1; this.cx = 0; this.cy = 0;
      const far = this.p3(e, e, 0), near = this.p3(e, -e * (this.compact ? 1 : .9), 0);
      this.F = Math.min((bot - top) / (near[1] - far[1]), (this.W * (this.compact ? 1.035 : .97)) / (near[0] * 2)); this.cx = this.W / 2; this.cy = 0; this.cy = bot - this.p3(0, -e * (this.compact ? 1 : .9), 0)[1];
      if (this.compact) { const slack = this.p3(0, e, 0)[1] - top; if (slack > 0) this.cy -= slack * .45; }
      this.bg = null; this.sprites = null; this.conKey = ''; this.touch();
    }
    p3(x, y, z) { const dy = y - this.eye[1], dz = z - this.eye[2], c = Math.cos(this.th), s = Math.sin(this.th), d = dy * c - dz * s; return [this.cx + this.F * x / d, this.cy - this.F * (dy * s + dz * c) / d, d]; }
    /** 画面の行 → 高さ z の面の奥行き y */
    rowY(sy, z) { const k = (this.cy - sy) / this.F, c = Math.cos(this.th), s = Math.sin(this.th), dz = z - this.eye[2]; return this.eye[1] + dz * (-c - k * s) / (s - k * c); }
    plane(g, tex, x0, x1, y0, y1, z) {
      const a = Math.max(0, Math.floor(this.p3(0, y1, z)[1] * this.dpr)), b = Math.min(g.canvas.height, Math.ceil(this.p3(0, y0, z)[1] * this.dpr)); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high';
      for (let r = a; r < b; r++) {
        const wy = this.rowY((r + .5) / this.dpr, z), v = (y1 - wy) / (y1 - y0) * tex.height, wy2 = this.rowY((r + 1.5) / this.dpr, z), dv = Math.max(1, (wy - wy2) / (y1 - y0) * tex.height); if (v < 0 || v > tex.height) continue;
        const p = this.p3(x0, wy, z), q = this.p3(x1, wy, z); g.drawImage(tex, 0, Math.min(v, tex.height - dv), tex.width, dv, p[0] * this.dpr, r, (q[0] - p[0]) * this.dpr, 1.5);
      } g.restore();
    }

    /* ── 卓 ── */
    makeTable() {
      const N = 1500, L = this.L, e = L.half + L.frame, k = N / (2 * e), c = mk(N, N), g = c.getContext('2d'), [hi, mid, lo] = FELT[this.felt]; let sd = 11; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
      // 黒漆に木目を透かした枠
      let q = g.createLinearGradient(0, 0, N, N); q.addColorStop(0, '#5a3218'); q.addColorStop(.5, '#3a1d0d'); q.addColorStop(1, '#241007'); g.fillStyle = q; g.fillRect(0, 0, N, N);
      const f = L.frame * k; for (let s = 0; s < 4; s++) { g.save(); g.translate(N / 2, N / 2); g.rotate(s * Math.PI / 2); g.translate(-N / 2, -N / 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(N, 0); g.lineTo(N - f, f); g.lineTo(f, f); g.clip(); q = g.createLinearGradient(0, 0, 0, f); q.addColorStop(0, '#7b4722'); q.addColorStop(.25, '#5b3016'); q.addColorStop(1, '#2a1409'); g.fillStyle = q; g.fillRect(0, 0, N, f);
        for (let i = 0; i < 80; i++) { g.strokeStyle = `rgba(${R() < .5 ? '20,8,2' : '190,120,60'},${.05 + R() * .13})`; g.lineWidth = .6 + R() * 1.8; const y = R() * f; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= N; x += 60) g.lineTo(x, y + Math.sin(x / 170 + i) * 3 + Math.sin(x / 47 + i * 2) * 1.2); g.stroke(); }
        g.fillStyle = 'rgba(255,220,170,.28)'; g.fillRect(0, f * .1, N, 2); g.restore(); }
      // 羅紗
      const F = N - 2 * f; g.save(); g.beginPath(); g.rect(f, f, F, F); g.clip(); q = g.createRadialGradient(N * .46, N * .42, N * .04, N / 2, N / 2, N * .68); q.addColorStop(0, hi); q.addColorStop(.52, mid); q.addColorStop(1, lo); g.fillStyle = q; g.fillRect(f, f, F, F);
      const n = mk(256, 256), ng = n.getContext('2d'), im = ng.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = R() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 22; } ng.putImageData(im, 0, 0); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(f, f, F, F); g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 9000; i++) { g.strokeStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${.02 + R() * .035})`; g.lineWidth = 1; const x = f + R() * F, y = f + R() * F, a = R() * TAU, l = 3 + R() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      // 青海波の型押し（ごく薄く、外周だけ）
      g.save(); g.beginPath(); g.rect(f, f, F, F); const inn = 7.7 * k; g.rect(N / 2 + inn, N / 2 - inn, -2 * inn, 2 * inn); g.clip('evenodd'); const w = 46; for (let y = 0, r = 0; y < N + w; y += w / 4, r++) for (let x = r % 2 ? w / 2 : 0; x < N + w; x += w) for (const s of [.5, .36, .2]) { g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y + 1, w * s, Math.PI, TAU); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.arc(x, y - .4, w * s, Math.PI, TAU); g.stroke(); } g.restore();
      const line = (d, wd, a) => { g.strokeStyle = `rgba(222,184,104,${a})`; g.lineWidth = wd; g.strokeRect(N / 2 - d * k, N / 2 - d * k, 2 * d * k, 2 * d * k); }; line(7.75, 3, .5); line(7.6, 1.2, .35);
      // 枠が落とす影
      for (const [x0, y0, x1, y1, a] of [[f, 0, f + 34, 0, .6], [0, f, 0, f + 44, .65], [N - f, 0, N - f - 22, 0, .42], [0, N - f, 0, N - f - 18, .35]]) { q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(f, f, F, F); }
      g.restore(); g.strokeStyle = '#d9b064'; g.lineWidth = 3; g.strokeRect(f - 1, f - 1, F + 2, F + 2); return c;
    }
    makeBg() {
      const c = mk(this.cv.width, this.cv.height), g = c.getContext('2d'), W = this.W, H = this.H; g.scale(this.dpr, this.dpr); g.fillStyle = '#0a0706'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
      const far = this.p3(0, this.L.half + this.L.frame, 0)[1], rh = Math.max(H * .5, far * 1.9), rw = Math.max(W, rh * 1600 / 700), h2 = rw * 700 / 1600; g.drawImage(this.room, (W - rw) / 2, Math.min(0, far - h2 * .62), rw, h2);
      let q = g.createLinearGradient(0, far * .5, 0, H); q.addColorStop(0, 'rgba(6,4,3,0)'); q.addColorStop(.3, 'rgba(6,4,3,.72)'); q.addColorStop(1, 'rgba(6,4,3,.96)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
      const e = this.L.half + this.L.frame, a = this.p3(-e, -e, 0), b = this.p3(e, -e, 0), t0 = this.p3(-e, e, 0), t1 = this.p3(e, e, 0);
      g.save(); g.filter = 'blur(26px)'; g.fillStyle = 'rgba(0,0,0,.85)'; g.beginPath(); g.moveTo(t0[0] - 14, t0[1] + 10); g.lineTo(t1[0] + 14, t1[1] + 10); g.lineTo(b[0] + 30, b[1] + 60); g.lineTo(a[0] - 30, a[1] + 60); g.fill(); g.restore();
      const a2 = this.p3(-e, -e, -1.3), b2 = this.p3(e, -e, -1.3); q = g.createLinearGradient(0, a[1], 0, a2[1]); q.addColorStop(0, '#6a3b1c'); q.addColorStop(.12, '#3c1e0e'); q.addColorStop(1, '#120804'); g.fillStyle = q; g.beginPath(); g.moveTo(a[0], a[1] - 1); g.lineTo(b[0], b[1] - 1); g.lineTo(b2[0], b2[1]); g.lineTo(a2[0], a2[1]); g.fill();
      this.tableTex = this.makeTable(); this.plane(g, this.tableTex, -e, e, -e, e, 0);
      // 灯りの当たり方と周辺の落ち込み
      const m = this.p3(-2, 3, 0); g.globalCompositeOperation = 'soft-light'; q = g.createRadialGradient(m[0], m[1], 10, m[0], m[1], W * .5); q.addColorStop(0, 'rgba(255,226,170,.6)'); q.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = q; g.fillRect(0, far, W, H - far); g.globalCompositeOperation = 'source-over';
      q = g.createLinearGradient(0, this.handY - this.tw * .9, 0, H); q.addColorStop(0, 'rgba(8,5,4,0)'); q.addColorStop(.45, 'rgba(8,5,4,.62)'); q.addColorStop(1, 'rgba(8,5,4,.9)'); g.fillStyle = q; g.fillRect(0, this.handY - this.tw * .9, W, H); this.bg = c;
    }

    /* ── 立体の牌 ── */
    quad(tex, A, B, D, shade, C) {
      const g = this.g, k = this.dpr, w = tex.width, h = tex.height; g.setTransform((B[0] - A[0]) / w * k, (B[1] - A[1]) / w * k, (D[0] - A[0]) / h * k, (D[1] - A[1]) / h * k, A[0] * k, A[1] * k); g.drawImage(tex, 0, 0);
      g.setTransform(k, 0, 0, k, 0, 0); if (shade) { g.fillStyle = `rgba(20,10,4,${shade})`; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.lineTo(D[0], D[1]); g.fill(); }
    }
    /** 席の向き。pos: 0手前 1右 2向かい 3左 → [自分の右, 中央へ向かう方向] */
    axes(pos) { return [[[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]]][pos]; }
    at(pos, u, v) { const [r, f] = this.axes(pos); return [r[0] * u - f[0] * v, r[1] * u - f[1] * v]; }
    /** pose: up=表向きに寝かす down=伏せる stand=立てる。turn=横向き */
    tile(pos, u, v, z, pose, id, o = {}) {
      const [r, f] = this.axes(pos), [x, y] = this.at(pos, u, v); let a = [r[0], r[1], 0], b = [f[0], f[1], 0], n = [0, 0, 1];
      if (o.turn) { const t = a; a = [b[0], b[1], 0]; b = [-t[0], -t[1], 0]; } if (pose === 'down') { n = [0, 0, -1]; a = a.map(q => -q); } if (pose === 'stand') { b = [0, 0, 1]; n = [-f[0], -f[1], 0]; }
      const h = pose === 'stand' ? TH / 2 : TD / 2; return { c: [x, y, z + h], a, b, n, id, o, flat: pose !== 'stand', turn: o.turn };
    }
    drawTile(t) {
      const { c, a, b, n } = t, P = (i, j, k) => this.p3(c[0] + a[0] * i * TW / 2 + b[0] * j * TH / 2 + n[0] * k * TD / 2, c[1] + a[1] * i * TW / 2 + b[1] * j * TH / 2 + n[1] * k * TD / 2, c[2] + a[2] * i * TW / 2 + b[2] * j * TH / 2 + n[2] * k * TD / 2);
      const g = this.g, e = this.eye, see = (d, s, h) => s * (d[0] * (e[0] - c[0]) + d[1] * (e[1] - c[1]) + d[2] * (e[2] - c[2])) > h;
      const v = [P(-1, 1, 1), P(1, 1, 1), P(1, -1, 1), P(-1, -1, 1), P(-1, 1, -1), P(1, 1, -1), P(1, -1, -1), P(-1, -1, -1)]; if (t.alpha !== undefined) g.globalAlpha = t.alpha;
      const lit = (d, s) => { const l = s * (d[0] * -.45 + d[1] * -.3 + d[2] * .85); return l > .6 ? 0 : l > .2 ? .13 : l > -.2 ? .3 : .42; };
      // 角を丸く見せるための下地
      const hull = (q, col) => { g.strokeStyle = g.fillStyle = col; g.lineJoin = 'round'; g.lineWidth = Math.max(.8, this.F / v[0][2] * .07); g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke(); }, bk = BACK[this.back];
      if (see(a, 1, TW / 2)) { hull([v[1], v[2], v[6], v[5]], bk[2]); this.quad(this.sideL, v[1], v[2], v[5], lit(a, 1), v[6]); }
      if (see(a, -1, TW / 2)) { hull([v[3], v[0], v[4], v[7]], bk[2]); this.quad(this.sideL, v[3], v[0], v[7], lit(a, -1), v[4]); }
      if (see(b, 1, TH / 2)) { hull([v[0], v[1], v[5], v[4]], bk[2]); this.quad(this.sideS, v[0], v[1], v[4], lit(b, 1), v[5]); }
      if (see(b, -1, TH / 2)) { hull([v[2], v[3], v[7], v[6]], bk[2]); this.quad(this.sideS, v[2], v[3], v[6], lit(b, -1), v[7]); }
      if (see(n, 1, TD / 2)) { hull([v[0], v[1], v[2], v[3]], '#efe6d0'); const px = Math.hypot(v[1][0] - v[0][0], v[1][1] - v[0][1]) * this.dpr, m = px > 120 ? 0 : px > 60 ? 1 : px > 28 ? 2 : 3; this.quad(this.faces[faceIndex(t.id, true)][m], v[0], v[1], v[3], (lit(n, 1) || 0) + (t.o.dark ? .34 : 0), v[2]); if (t.o.glow) { g.strokeStyle = `rgba(120,225,240,${t.o.glow})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(v[0][0], v[0][1]); for (const q of [v[1], v[2], v[3]]) g.lineTo(q[0], q[1]); g.closePath(); g.stroke(); } }
      if (see(n, -1, TD / 2)) { hull([v[5], v[4], v[7], v[6]], bk[1]); this.quad(this.backTex, v[5], v[4], v[6], lit(n, -1), v[7]); }
      g.globalAlpha = 1;
    }
    drawShadow(t) {
      const c = t.c, low = c[2] - (t.flat ? TD / 2 : TH / 2), ax = t.a, by = t.flat ? t.b : t.n, h2 = t.flat ? TH : TD, sp = 1 + low * .25, dx = .17 + low * .35 + (t.flat ? 0 : .16), dy = -.14 - low * .2;
      const Q = (i, j) => this.p3(c[0] + dx + ax[0] * i * .86 * sp + by[0] * j * (h2 * .5 + .34) * sp, c[1] + dy + ax[1] * i * .86 * sp + by[1] * j * (h2 * .5 + .34) * sp, 0); this.g.globalAlpha = Math.max(.16, .8 - low * .22) * (t.alpha ?? 1); this.quad(this.shadow, Q(-1, 1), Q(1, 1), Q(-1, -1), 0); this.g.globalAlpha = 1;
    }
    pos(seat) { return this.S.n === 2 ? seat * 2 : seat; }
    riverSlot(seat, i) {
      const r = this.S.rivers[seat].filter(x => !x.called), row = Math.min(2, i / 6 | 0), from = row * 6; let u = -3; for (let k = from; k < i; k++) u += r[k]?.ri ? TH + .03 : TW + .03;
      const ri = !!r[i]?.ri; return { u: u + (ri ? TH : TW) / 2, v: this.L.river + TH * .5 + row * (TH + .05) + (ri ? .16 : 0), turn: ri };
    }
    meldTiles(seat) {
      const out = [], S = this.S; let u = this.L.um; const v = this.L.hand - .1, pos = this.pos(seat);
      for (const m of S.melds[seat]) {
        const own = m.ids.filter(i => i !== m.called && i !== m.added), rel = m.from === null ? 0 : (m.from - seat + S.n) % S.n, row = [];
        if (m.type === 'ankan') m.ids.forEach((id, i) => row.push({ id, back: i === 0 || i === 3 })); else { own.forEach(id => row.push({ id })); const c = { id: m.called, turn: true, add: m.added }; if (rel === S.n - 1 || S.n === 2) row.unshift(c); else if (rel === 1) row.push(c); else row.splice(1, 0, c); }
        for (let i = row.length - 1; i >= 0; i--) { const x = row[i], w = x.turn ? TH : TW; u -= w / 2; out.push(this.tile(pos, u, v + (x.turn ? .17 : 0), 0, x.back ? 'down' : 'up', x.id, { turn: x.turn })); if (x.add !== undefined) out.push(this.tile(pos, u, v - .86, 0, 'up', x.add, { turn: true })); u -= w / 2 + .02; } u -= .28;
      } return out;
    }
    scene() {
      const S = this.S, L = this.L, out = [], last = S.last, hot = S.phase !== 'end' ? last : null, open = this.ui.show;
      for (let s = 0; s < S.n; s++) {
        const pos = this.pos(s), r = S.rivers[s].filter(x => !x.called);
        r.forEach((x, i) => { if (this.anims.some(a => a.hide === x.id)) return; const q = this.riverSlot(s, i), isLast = hot && !hot.kakan && hot.p === s && i === r.length - 1 && x.id === hot.id; out.push(this.tile(pos, q.u, q.v, 0, 'up', x.id, { turn: q.turn, dark: x.tg && !x.ri && this.ui.tg, glow: isLast ? .95 : 0 })); });
        if (s) {
          const h = S.hands[s], shown = open.includes(s), own = h.filter(i => i !== S.drawn || S.turn !== s); let u = L.u0;
          for (const id of own) { out.push(shown ? this.tile(pos, u, L.hand - .1, 0, 'up', id) : this.tile(pos, u, L.hand, 0, 'stand', id)); u += TW + .015; }
          if (own.length < h.length) out.push(shown ? this.tile(pos, u + .4, L.hand - .1, 0, 'up', S.drawn) : this.tile(pos, u + .4, L.hand, 0, 'stand', S.drawn)); out.push(...this.meldTiles(s));
        }
      }
      if (L.wall) {
        // 山: 残り枚数だけ積む。王牌14枚は末尾に置き、ドラ表示牌だけ表にする
        const at = i => { const st = i >> 1, seat = [0, 3, 2, 1][(st / 17 | 0) % 4], k = st % 17; return [seat, 8 - k, i % 2 ? 0 : TD]; };
        const put = (i, pose, id) => { const [p, u, z] = at(i); out.push(this.tile(p, u * 1.01 * (p % 2 ? .98 : 1), L.wall, z, pose, id)); };
        for (let i = S.pos; i < 122 - S.kans; i++) put(i, 'down', 0); for (let i = 122; i < 136; i++) { if (i >= 136 - S.kans) continue; const d = (130 - i) / 2, up = i <= 130 && i % 2 === 0 && d < S.doras; put(i, up ? 'up' : 'down', S.wall[i]); }
      } return out;
    }
    console() {
      const S = this.S, N = 420, L = 2.95, key = JSON.stringify([S.scores, S.round, S.honba, S.sticks, MJ.left(S), S.turn, S.phase, S.riichi, S.dealer, this.F, this.felt]);
      if (key !== this.conKey) {
        const c = mk(N, N), g = c.getContext('2d'); let q = g.createLinearGradient(0, 0, N, N); q.addColorStop(0, '#2b2f36'); q.addColorStop(.4, '#14171c'); q.addColorStop(1, '#08090c'); g.fillStyle = q; g.fillRect(0, 0, N, N); g.strokeStyle = '#c79a4c'; g.lineWidth = 4; g.strokeRect(5, 5, N - 10, N - 10); g.lineWidth = 1; g.strokeRect(13, 13, N - 26, N - 26);
        q = g.createLinearGradient(0, 0, N * .7, N); q.addColorStop(0, 'rgba(255,255,255,.15)'); q.addColorStop(.35, 'rgba(255,255,255,.02)'); q.addColorStop(.36, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, N, N);
        g.fillStyle = '#0a1013'; g.strokeStyle = 'rgba(199,154,76,.75)'; g.lineWidth = 2; g.beginPath(); g.roundRect(112, 116, 196, 188, 12); g.fill(); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3e3ba'; g.font = "700 60px 'Yu Mincho','Hiragino Mincho ProN',serif"; g.fillText(MJ.roundName(S), 210, 162); g.font = "600 25px 'Yu Gothic UI',system-ui,sans-serif"; g.fillStyle = '#a9bcc0'; g.fillText(`${S.honba}本場  供託${S.sticks}`, 210, 211); g.fillText('残り', 172, 262); g.fillStyle = '#7fdbe6'; g.font = "700 42px 'Yu Gothic UI',system-ui,sans-serif"; g.fillText(MJ.left(S), 233, 261);
        for (let s = 0; s < S.n; s++) { g.save(); g.translate(N / 2, N / 2); g.rotate(-this.pos(s) * Math.PI / 2); const on = S.turn === s && S.phase !== 'end'; if (on) { q = g.createLinearGradient(0, 98, 0, N / 2); q.addColorStop(0, 'rgba(110,220,235,0)'); q.addColorStop(1, 'rgba(110,220,235,.55)'); g.fillStyle = q; g.beginPath(); g.moveTo(-102, 100); g.lineTo(102, 100); g.lineTo(N / 2 - 8, N / 2 - 8); g.lineTo(-N / 2 + 8, N / 2 - 8); g.fill(); }
          g.font = "700 43px 'Yu Mincho','Hiragino Mincho ProN',serif"; g.fillStyle = S.dealer === s ? '#f0705c' : '#d9c79a'; g.fillText(MJ.WINDS[MJ.seatWind(S, s) - 27], -82, 153); g.font = "700 43px 'Yu Gothic UI',system-ui,sans-serif"; g.fillStyle = on ? '#fff' : '#e8e2d2'; g.fillText(S.scores[s], 32, 154); g.restore(); }
        this.conTex = c; this.conKey = key; const z = .32, a = this.p3(-L, L, z), b = this.p3(L, -L, z), w = this.p3(-L, -L, z), sc = mk(this.cv.width, Math.ceil(b[1] * this.dpr) + 2); this.plane(sc.getContext('2d'), c, -L, L, -L, L, z); this.conLayer = sc; this.conBox = [w[0], a[1], b[0], b[1]];
      }
      const g = this.g, z = .32, A = this.p3(-L, -L, z), B = this.p3(L, -L, z), C = this.p3(L, -L, 0), D = this.p3(-L, -L, 0); g.globalAlpha = .7; const S0 = (x, y) => this.p3(x + .25, y - .3, 0); this.quad(this.shadow, S0(-4, 4.2), S0(4, 4.2), S0(-4, -4.2), 0); g.globalAlpha = 1;
      const [x0, y0, x1, y1] = this.conBox.map((v, i) => i < 2 ? Math.floor(v * this.dpr) : Math.ceil(v * this.dpr)); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.conLayer, x0, y0, x1 - x0, y1 - y0 + 1, x0, y0, x1 - x0, y1 - y0 + 1); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const q = g.createLinearGradient(0, A[1], 0, D[1]); q.addColorStop(0, '#5a4526'); q.addColorStop(.2, '#1c1f24'); q.addColorStop(1, '#050608'); g.fillStyle = q; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.lineTo(D[0], D[1]); g.fill();
      for (let s = 0; s < S.n; s++) if (S.riichi[s]) { const p = this.pos(s), P = (u, v) => { const [x, y] = this.at(p, u, v); return this.p3(x, y, .12); }, q4 = [P(-1.9, 3.05), P(1.9, 3.05), P(1.9, 3.27), P(-1.9, 3.27)]; g.fillStyle = '#fbf6e8'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.beginPath(); q4.forEach((v, i) => i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.stroke(); const m = P(0, 3.16); g.fillStyle = '#c8242b'; g.beginPath(); g.arc(m[0], m[1], Math.max(1.6, this.F / m[2] * .085), 0, TAU); g.fill(); }
    }

    /* ── 自分の手牌（正面から大きく） ── */
    sprite(i) {
      if (!this.sprites) this.sprites = new Map(); const hit = this.sprites.get(i); if (hit) return hit;
      const k = this.dpr, w = this.tw * k, h = w * TH, top = w * .2, r = w * .09, c = mk(w + 2, h + top + 2), g = c.getContext('2d'), [hi, mid, lo] = BACK[this.back]; g.translate(1, 1); g.imageSmoothingQuality = 'high';
      let q = g.createLinearGradient(0, 0, 0, top + r); q.addColorStop(0, lo); q.addColorStop(.12, hi); q.addColorStop(.4, mid); q.addColorStop(.43, '#d8caa9'); q.addColorStop(.8, '#fbf5e5'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.beginPath(); g.roundRect(w * .025, 0, w * .95, top + r * 3, r); g.fill();
      g.save(); g.beginPath(); g.roundRect(0, top, w - 1, h - 1, r); g.clip(); const m = w > 130 ? 0 : w > 62 ? 1 : 2; if (i >= 0) g.drawImage(this.faces[i][m], 0, top, w, h); g.restore(); g.strokeStyle = 'rgba(74,48,16,.55)'; g.lineWidth = Math.max(1, k * .8); g.beginPath(); g.roundRect(.5, top + .5, w - 2, h - 2, r); g.stroke();
      q = g.createLinearGradient(0, top, w * .6, top + h * .5); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.roundRect(0, top, w, h, r); g.fill(); this.sprites.set(i, c); return c;
    }
    layoutHand() {
      const S = this.S, h = S.hands[0], tw = this.tw, mine = S.turn === 0 && S.drawn !== null, own = h.filter(i => !mine || i !== S.drawn), ms = S.melds[0], mt = tw * .72; let mw = 0;
      const rows = ms.map(m => { const own = m.ids.filter(i => i !== m.called && i !== m.added), rel = m.from === null ? 0 : (m.from + S.n) % S.n; let row; if (m.type === 'ankan') row = m.ids.map((id, i) => ({ id, back: i === 0 || i === 3 })); else { row = own.map(id => ({ id })); const c = { id: m.called, turn: true, add: m.added }; if (rel === S.n - 1 || S.n === 2) row.unshift(c); else if (rel === 1) row.push(c); else row.splice(1, 0, c); } const w = row.reduce((s, x) => s + (x.turn ? mt * TH : mt), 0); mw += w + mt * .25; return row; });
      const total = own.length * tw + tw * 1.3 + mw + (mw ? tw * .3 : 0); let x = Math.max(4, (this.W - total) / 2); const y = this.handY; this.handBox = [];
      for (const id of own) { this.handBox.push({ id, x, y, w: tw, h: tw * TH }); x += tw; } x += tw * .26; if (mine) this.handBox.push({ id: S.drawn, x, y, w: tw, h: tw * TH, drawn: true }); this.meldRows = { rows, mt, right: Math.min(this.W - 4, x + tw + (mw ? tw * .3 : 0) + mw) };
    }
    drawHand() {
      const g = this.g, k = this.dpr, ui = this.ui, S = this.S; this.layoutHand(); const doras = MJ.doraTiles(S).map(d => MJ.doraOf(ty(d)));
      for (const b of this.handBox) {
        const i = this.handBox.indexOf(b); b.lift = ui.sel === i ? b.h * .13 : 0; let y = b.y - b.lift, al = 1; const an = this.anims.find(a => a.draw === b.id); if (an) { const t = ease(an.t); y -= (1 - t) * b.h * .55; al = t; }
        const sp = this.sprite(faceIndex(b.id, true)), top = b.w * .2; g.globalAlpha = al; g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 9 * k; g.shadowOffsetY = 4 * k; g.drawImage(sp, b.x, y - top, sp.width / k, sp.height / k); g.restore();
        if (ui.dim && ui.dim.has(b.id)) { g.fillStyle = 'rgba(8,6,5,.55)'; g.beginPath(); g.roundRect(b.x, y - top, b.w, b.h + top, b.w * .09); g.fill(); }
        else { if (doras.includes(ty(b.id)) || MJ.RED.includes(b.id)) { const q = g.createLinearGradient(b.x, y, b.x + b.w, y + b.h); q.addColorStop(0, 'rgba(255,214,110,.95)'); q.addColorStop(.5, 'rgba(255,244,200,.35)'); q.addColorStop(1, 'rgba(230,160,40,.9)'); g.strokeStyle = q; g.lineWidth = Math.max(1.5, b.w * .045); g.beginPath(); g.roundRect(b.x + 1.5, y + 1.5, b.w - 3, b.h - 3, b.w * .08); g.stroke(); }
          const mark = ui.marks[ty(b.id)]; if (mark) { if (mark.best) { g.fillStyle = '#7fe3ee'; g.strokeStyle = '#07222a'; g.lineWidth = 2; const mx = b.x + b.w / 2, my = y - top - b.w * .13, r = b.w * .11; g.beginPath(); g.moveTo(mx - r, my - r); g.lineTo(mx + r, my - r); g.lineTo(mx, my + r); g.closePath(); g.stroke(); g.fill(); } if (mark.risk > 0) { const r = Math.min(1, mark.risk / 13); g.fillStyle = `hsl(${lerp(95, 2, r)},78%,${lerp(42, 52, r)}%)`; g.beginPath(); g.roundRect(b.x + b.w * .12, y + b.h + 2, b.w * .76 * Math.max(.18, r), Math.max(3, b.w * .06), 3); g.fill(); } } }
        if (ui.sel === i) { g.strokeStyle = '#8be9f3'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(b.x - 1, y - 1, b.w + 2, b.h + 2, b.w * .1); g.stroke(); } g.globalAlpha = 1;
      }
      const M = this.meldRows; let x = M.right; const base = this.handY + this.tw * TH, put = (id, x, y, w, turn, back) => { const h = w * TH, f = back ? this.backTex : this.faces[faceIndex(id, true)][w * k > 60 ? 1 : 2]; g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 6 * k; g.shadowOffsetY = 3 * k; if (turn) { g.translate(x + h / 2, y + w / 2); g.rotate(-Math.PI / 2); g.translate(-w / 2, -h / 2); } else g.translate(x, y); g.fillStyle = BACK[this.back][2]; g.beginPath(); g.roundRect(0, 0, w, h + (turn ? 0 : w * .1), w * .08); g.fill(); g.shadowColor = 'transparent'; g.beginPath(); g.roundRect(0, 0, w - .5, h, w * .08); g.clip(); g.drawImage(f, 0, 0, w, h); g.restore(); };
      for (const row of M.rows) { for (let i = row.length - 1; i >= 0; i--) { const t = row[i], w = t.turn ? M.mt * TH : M.mt; x -= w; if (t.turn) { put(t.id, x, base - M.mt, M.mt, true); if (t.add !== undefined) put(t.add, x, base - M.mt * 2, M.mt, true); } else put(t.id, x, base - M.mt * TH, M.mt, false, t.back); } x -= M.mt * .25; }
    }
    hit(x, y) { for (let i = this.handBox.length - 1; i >= 0; i--) { const b = this.handBox[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y - b.w * .35 - (b.lift || 0) && y <= this.H) return i; } return -1; }

    /* ── 動き ── */
    animate(o, ms) { if (this.calm) ms = Math.min(ms, 1); return new Promise(done => { this.anims.push({ ...o, t: 0, ms: Math.max(1, ms), at: performance.now(), done }); this.touch(); }); }
    /** 捨て牌が手元から河へ飛ぶ。局面を進めた後に呼ぶ */
    discard(seat, id, ms, from) {
      const pos = this.pos(seat), r = this.S.rivers[seat].filter(x => !x.called), i = r.findIndex(x => x.id === id); if (i < 0) return Promise.resolve(); const q = this.riverSlot(seat, i), f = seat ? { u: from ?? 0, v: this.L.hand } : { u: from ?? 0, v: this.L.half - .4 };
      return this.animate({ hide: id, fly: (t) => { const e = ease(t), x = this.tile(pos, lerp(f.u, q.u, e), lerp(f.v, q.v, e), Math.sin(Math.PI * t) * 1.1 + (1 - e) * .5, 'up', id, { turn: q.turn, glow: .6 }); return x; } }, ms);
    }
    drawn(id, ms) { return this.animate({ draw: id }, ms); }
    burst(seat, text, tone = 'call') { const p = this.pos(seat), [x, y] = this.at(p, 0, 6.4), s = this.p3(x, y, 0); this.fx.push({ kind: 'text', text, tone, x: s[0], y: s[1], at: performance.now(), ms: this.calm ? 600 : 900 }); this.touch(); }
    petals(n = 90) { if (this.calm) return; for (let i = 0; i < n; i++) this.fx.push({ kind: 'petal', x: Math.random() * this.W, y: -20 - Math.random() * this.H * .5, vx: -18 + Math.random() * 50, vy: 60 + Math.random() * 110, r: 3 + Math.random() * 6, a: Math.random() * TAU, w: 1 + Math.random() * 3, gold: Math.random() < .45, at: performance.now(), ms: 4200 }); this.touch(); }
    touch() { this.dirty = true; if (!this.raf && this.ready) this.raf = requestAnimationFrame(t => this.frame(t)); }
    finish() { for (const a of this.anims.splice(0)) a.done(); this.touch(); }
    frame() {
      this.raf = 0; const now = performance.now(); for (const a of this.anims) a.t = Math.min(1, (now - a.at) / a.ms); const end = this.anims.filter(a => a.t >= 1); this.anims = this.anims.filter(a => a.t < 1); this.fx = this.fx.filter(f => now - f.at < f.ms);
      if (this.S && this.W) this.paint(now); this.dirty = false; for (const a of end) a.done(); if (this.anims.length || this.fx.length || this.dirty) this.touch();
    }
    paint(now) {
      this.frames++; const g = this.g, k = this.dpr; if (!this.bg) this.makeBg(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(this.bg, 0, 0); g.setTransform(k, 0, 0, k, 0, 0); this.console();
      const list = this.scene(); for (const a of this.anims) if (a.fly) list.push(a.fly(a.t)); for (const t of list) t.d = this.p3(...t.c)[2]; list.sort((a, b) => b.d - a.d); for (const t of list) this.drawShadow(t); for (const t of list) this.drawTile(t); this.count = list.length; this.drawHand();
      for (const f of this.fx) {
        const t = (now - f.at) / f.ms; if (f.kind === 'petal') { const s = (now - f.at) / 1000, x = f.x + f.vx * s + Math.sin(s * f.w + f.a) * 22, y = f.y + f.vy * s; g.save(); g.globalAlpha = Math.min(1, (1 - t) * 3) * .9; g.translate(x, y); g.rotate(f.a + s * f.w); g.scale(1, .35 + Math.abs(Math.cos(s * f.w * 1.4)) * .65); g.fillStyle = f.gold ? '#f0c767' : '#f3b9c2'; g.beginPath(); g.moveTo(0, -f.r); g.bezierCurveTo(f.r, -f.r, f.r, f.r * .6, 0, f.r); g.bezierCurveTo(-f.r, f.r * .6, -f.r, -f.r, 0, -f.r); g.fill(); g.restore(); continue; }
        const p = this.calm ? 1 : Math.min(1, t / .16), sc = lerp(1.9, 1, ease(p)), al = t > .72 ? (1 - t) / .28 : p, sz = Math.min(92, Math.max(44, this.W * .072)), col = f.tone === 'win' ? '#e5b04a' : f.tone === 'riichi' ? '#e0483f' : '#f4ead2'; g.save(); g.globalAlpha = Math.max(0, al); g.translate(Math.min(this.W - sz * 1.3, Math.max(sz * 1.3, f.x)), Math.max(sz, f.y)); g.scale(sc, sc);
        g.fillStyle = 'rgba(8,6,6,.74)'; g.beginPath(); const w = sz * (.62 + f.text.length * .52); for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, r = 1 + .07 * Math.sin(i * 2.7) + .05 * Math.sin(i * 5.1); g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w * r, Math.sin(a) * sz * .74 * r); } g.fill(); g.rotate(-.06); g.font = `900 ${sz}px 'HGGyoshotai','HG行書体','Yu Mincho','Hiragino Mincho ProN',serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = sz * .1; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(f.text, 0, 0); g.fillStyle = col; g.fillText(f.text, 0, 0); g.restore();
      }
    }
    /** 画面の部品（役の一覧・結果など）で使う牌 */
    chip(id, w = 34, o = {}) { const c = mk(w * 2, w * TH * 2 + w * .2), g = c.getContext('2d'); g.fillStyle = BACK[this.back][1]; g.beginPath(); g.roundRect(0, 0, w * 2, c.height, w * .16); g.fill(); g.beginPath(); g.roundRect(0, 0, w * 2, w * TH * 2, w * .16); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(o.back ? this.backTex : this.faces[faceIndex(id, !o.plain)][1], 0, 0, w * 2, w * TH * 2); c.style.width = w + 'px'; c.style.height = c.height / 2 + 'px'; c.className = 'chip'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', o.back ? '伏せ牌' : (MJ.RED.includes(id) && !o.plain ? '赤' : '') + MJ.NAMES[ty(id)]); return c; }
  }
  root.MJView = View;
})(window);
