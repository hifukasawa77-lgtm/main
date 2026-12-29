/* 志士編の斬り合いの絵。規則は bakumatsu-duel.js。
 * 背景・二人の型・火花・筆の太刀筋を Canvas に描く。血は描かない。
 * 「動きを減らす」の設定では、揺れ・舞うもの・止め絵の割り込みを出さない。描画の例外は errors に残し、進行は止めない。 */
(function (root) {
  'use strict';
  const DIR = 'assets/bakumatsu/duel/', V = '?v=1', CW = 1010, CH = 700, POSE = { ready: 0, slash: 1, thrust: 2, parry: 3, focus: 3, art: 1 }, BODY = 562, errors = [], cache = {};
  const load = (n) => cache[n] || (cache[n] = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { errors.push(n + ' が読めません'); ok(null); }; i.src = DIR + n + '.webp' + V; }));
  const ease = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  /* 着物の色だけを、人物ごとの色へ染めかえる。肌・髪・刀・袴はそのまま残す */
  function dye(img, who, robe) {
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); if (!robe) return c;
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, [H, S, L] = robe, h = H / 60;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 8) continue; const r = p[i], gr = p[i + 1], b = p[i + 2], mx = Math.max(r, gr, b), mn = Math.min(r, gr, b); if (mx < 14) continue;
      const w = who === 'me' ? clamp((gr / (r + 1) - 1.02) * 7, 0, 1) * clamp((gr / (b + 1) - 0.98) * 8, 0, 1) : clamp((r / (gr + 1) - (mx > 150 ? 1.5 : 1.36)) * 7, 0, 1) * clamp((mx - mn - 8) / 10, 0, 1); if (!w) continue;
      const l = clamp((mx + mn) / 510 * L * 1.1, 0, 1), s = clamp((mx - mn) / (mx + mn > 255 ? 510 - mx - mn : mx + mn + 1) * S, 0, 0.75), k = (1 - Math.abs(2 * l - 1)) * s, x = k * (1 - Math.abs(h % 2 - 1)), m = l - k / 2;
      const q = h < 1 ? [k, x, 0] : h < 2 ? [x, k, 0] : h < 3 ? [0, k, x] : h < 4 ? [0, x, k] : h < 5 ? [x, 0, k] : [k, 0, x]; p[i] = mix(r, (q[0] + m) * 255, w); p[i + 1] = mix(gr, (q[1] + m) * 255, w); p[i + 2] = mix(b, (q[2] + m) * 255, w);
    }
    g.putImageData(d, 0, 0); return c;
  }
  class DuelView {
    constructor(cv, o) {
      this.cv = cv; this.g = cv.getContext('2d'); this.o = o; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.t0 = performance.now(); this.seq = null; this.end = null; this.bits = []; this.dead = false; this.drawn = 0;
      const n = this.calm ? 0 : o.place === 'yoru' ? 46 : 20; for (let i = 0; i < n; i++) this.bits.push({ x: Math.random(), y: Math.random(), v: 0.5 + Math.random(), s: Math.random() * 6.28, r: 0.5 + Math.random() });
      this.ready = Promise.all([load(o.place), load('me'), load('foe')]).then(([bg, a, b]) => { if (this.dead) return; this.bg = bg; this.me = a && dye(a, 'me', o.meRobe); this.foe = b && dye(b, 'foe', o.foeRobe); });
      this.fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } }; this.ro = new ResizeObserver(this.fit); this.ro.observe(cv); this.fit();
      const loop = () => { if (this.dead) return; this.raf = requestAnimationFrame(loop); try { this.draw(performance.now()); this.drawn++; } catch (e) { if (errors.length < 20) errors.push(e.message); } }; loop();
    }
    destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); if (this.done) this.done(); }
    /* 1合を見せる。画面が隠れて描画が止まっても、時間が来れば必ず次へ進む */
    play(c, hit) {
      const art = !this.calm && (c.move === 'art' || c.foe === 'art') ? 0.85 : 0, k = this.calm ? 0.55 : 1, seq = { c, at: performance.now(), art, impact: art + 0.42 * k, len: art + 1.25 * k, sparks: [], hit };
      const n = this.calm ? 0 : 26; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 0.12 + Math.random() * 0.4; seq.sparks.push({ x: Math.cos(a) * v, y: Math.sin(a) * v - 0.12, l: 0.25 + Math.random() * 0.35 }); }
      this.seq = seq; return new Promise((ok) => { const fin = () => { clearTimeout(tm); this.done = null; if (this.seq === seq) this.seq = null; if (c.over) this.end = c.over; if (!seq.told) { seq.told = true; hit && hit(); } ok(); }, tm = setTimeout(fin, seq.len * 1000 + 30); this.done = fin; });
    }
    body(img, pose, x, y, h, o = {}) { const g = this.g, k = h / BODY; g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); g.scale(k * (o.sx || 1), k * (o.sy || 1)); g.globalAlpha = o.a === undefined ? 1 : o.a; const u = img.width / 4; g.drawImage(img, pose * u, 0, u, img.height, -CW / 2, -(CH - 8), CW, CH); g.restore(); }
    arc(x, y, r, dir, p, big, color) {   // 筆で払ったような太刀筋。p=0→1 で走って消える
      const g = this.g, a0 = dir > 0 ? -2.3 : -0.84, sweep = 2.5 * dir, e = ease(Math.min(1, p * 1.8)), n = 22; g.save(); g.translate(x, y); g.globalAlpha = clamp(1.7 - p * 1.7, 0, 1); g.fillStyle = color; g.shadowColor = color; g.shadowBlur = r * 0.08; g.beginPath();
      for (let i = 0; i <= n; i++) { const a = a0 + sweep * e * i / n; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.82); }
      for (let i = n; i >= 0; i--) { const q = i / n, a = a0 + sweep * e * q, w = Math.sin(q * Math.PI) * r * (big ? 0.2 : 0.11); g.lineTo(Math.cos(a) * (r - w), Math.sin(a) * (r - w) * 0.82); } g.fill(); g.restore();
    }
    dash(x, y, len, dir, p, color) { const g = this.g; g.save(); g.globalAlpha = clamp(1.6 - p * 1.6, 0, 1); g.fillStyle = color; g.shadowColor = color; g.shadowBlur = len * 0.05; const e = ease(Math.min(1, p * 2.2)); g.beginPath(); g.moveTo(x - dir * len * 0.5, y); g.lineTo(x + dir * len * (e - 0.5), y - len * 0.018); g.lineTo(x + dir * len * (e - 0.4), y); g.lineTo(x + dir * len * (e - 0.5), y + len * 0.018); g.fill(); g.restore(); }
    draw(now) {
      const g = this.g, W = this.cv.width, H = this.cv.height; if (!W || !H) return; const q = this.seq, t = q ? (now - q.at) / 1000 : 0, life = (now - this.t0) / 1000, after = q ? t - q.impact : -1, c = q && q.c; g.setTransform(1, 0, 0, 1, 0, 0);
      if (q && after >= 0 && !q.told) { q.told = true; q.hit && q.hit(); }
      const force = c ? (c.give + c.take > 0 ? 1 : c.out === 'draw' ? 0.5 : 0.2) : 0, amp = !this.calm && after >= 0 && after < 0.28 ? (1 - after / 0.28) * H * 0.014 * force * (q.art ? 1.8 : 1) : 0; g.translate(Math.sin(now * 0.09) * amp, Math.cos(now * 0.13) * amp);
      if (this.bg) { const b = this.bg, r = Math.max(W / b.naturalWidth, H / b.naturalHeight) * 1.04, w = b.naturalWidth * r, h = b.naturalHeight * r; g.drawImage(b, (W - w) / 2, H - h * 0.985, w, h); } else { g.fillStyle = '#1b2432'; g.fillRect(-9, -9, W + 18, H + 18); }
      const foot = H * 0.93, tall = Math.min(H * 0.7, W * 0.42), gap = Math.min(W * 0.21, tall * 0.62);
      if (this.me && this.foe) {
        /* 立ち位置：寄る → 当たる → 離れる */
        let pm = 0, pf = 0, dm = 0, df = 0; const back = tall * 0.12;
        if (q) {
          const u = t - q.art, go = ease(u / (q.impact - q.art)), re = ease((after - 0.3) / 0.5), step = gap * 0.5 * go * (1 - re), live = u >= 0 && after < 0.42; if (live) { pm = POSE[c.move]; pf = POSE[c.foe]; }
          dm = c.move === 'focus' ? -back * 1.6 * go * (1 - re) : step; df = c.foe === 'parry' ? step * 0.3 : step; const knock = after >= 0 ? Math.sin(clamp(after / 0.6, 0, 1) * Math.PI) * tall * 0.2 : 0; if (c.take > 0) dm -= knock; if (c.give > 0) df -= knock;
        }
        const end = this.end, br = this.calm ? 0 : Math.sin(life * 2.1) * 0.007, br2 = this.calm ? 0 : Math.sin(life * 1.9 + 1) * 0.007, xm = W / 2 - gap + dm, xf = W / 2 + gap - df;
        for (const x of [xm, xf]) { const s = g.createRadialGradient(x, foot, 0, x, foot, tall * 0.5); s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(0, foot * 0.88); g.scale(1, 0.12); g.fillStyle = s; g.fillRect(x - tall * 0.6, foot - tall * 0.6, tall * 1.2, tall * 1.2); g.restore(); }
        const flash = (hurt) => hurt && after >= 0 && after < 0.12 ? 0.75 : 1, down = (l) => l ? { rot: 0, sy: 0.86, a: 0.62 } : {};
        this.body(this.foe, end === 'win' ? POSE.parry : pf, xf + (end === 'win' ? tall * 0.18 : 0), foot, tall, { sy: 1 + br2, a: flash(c && c.give), ...down(end === 'win') }); this.body(this.me, end === 'lose' ? POSE.parry : pm, xm - (end === 'lose' ? tall * 0.18 : 0), foot, tall, { sy: 1 + br, a: flash(c && c.take), ...down(end === 'lose') });
        if (q && after > -0.08) {
          const p = clamp((after + 0.08) / 0.5, 0, 1), y = foot - tall * 0.55, mid = (xm + xf) / 2; const cut = (kind, dir, x, on) => { if (!on) return; if (kind === 'thrust') this.dash(x, y, tall * 0.95, dir, p, 'rgba(240,248,255,.95)'); else this.arc(x, y, tall * (kind === 'art' ? 0.72 : 0.46), dir, p, kind === 'art', kind === 'art' ? 'rgba(255,226,150,.96)' : 'rgba(240,248,255,.92)'); };
          cut(c.move, 1, mid + tall * 0.1, c.move !== 'focus' && (c.move !== 'parry' || c.give > 0)); cut(c.foe, -1, mid - tall * 0.1, c.foe !== 'parry');
          if (after >= 0) { g.save(); g.lineCap = 'round'; for (const s of q.sparks) { const a = 1 - after / s.l; if (a <= 0) continue; const x = mid + s.x * after * W * 0.9, yy = y + (s.y * after + 0.5 * after * after) * W * 0.9; g.strokeStyle = `rgba(255,${Math.round(190 + 60 * a)},130,${a})`; g.lineWidth = H * 0.006 * a; g.beginPath(); g.moveTo(x, yy); g.lineTo(x - s.x * W * 0.03, yy - s.y * W * 0.03); g.stroke(); } g.restore(); }
          const num = (v, x) => { if (!v || after < 0) return; const u = clamp(after / 0.8, 0, 1); g.save(); g.globalAlpha = clamp(2.4 - u * 2.4, 0, 1); g.font = `900 ${Math.round(H * 0.11)}px "Shippori Mincho","Yu Mincho",serif`; g.textAlign = 'center'; g.lineWidth = H * 0.018; g.strokeStyle = '#140d08'; g.fillStyle = '#ffe9b0'; const yy = foot - tall * 1.02 - u * H * 0.06; g.strokeText('−' + v, x, yy); g.fillText('−' + v, x, yy); g.restore(); }; num(c.take, xm); num(c.give, xf);
        }
      }
      /* 舞うもの：夜は小雨、竹林は笹の葉、夕暮れは花びら */
      g.save(); for (const b of this.bits) { if (this.o.place === 'yoru') { const y = (b.y + life * b.v * 1.1) % 1.1 * H, x = ((b.x - life * 0.05 * b.v) % 1 + 1) % 1 * W; g.strokeStyle = 'rgba(190,210,235,.22)'; g.lineWidth = Math.max(1, H * 0.0018); g.beginPath(); g.moveTo(x, y); g.lineTo(x - H * 0.006, y + H * 0.045 * b.r); g.stroke(); } else { const y = (b.y + life * 0.045 * b.v) % 1.1 * H, x = ((b.x - life * 0.03 * b.v + Math.sin(life + b.s) * 0.012) % 1 + 1) % 1 * W; g.save(); g.translate(x, y); g.rotate(b.s + life * b.v); g.fillStyle = this.o.place === 'chikurin' ? 'rgba(196,206,130,.75)' : 'rgba(255,205,190,.8)'; g.beginPath(); g.ellipse(0, 0, H * 0.012 * b.r, H * (this.o.place === 'chikurin' ? 0.0032 : 0.006) * b.r, 0, 0, 6.3); g.fill(); g.restore(); } } g.restore();
      const v = g.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.62); v.addColorStop(0, 'rgba(4,6,10,0)'); v.addColorStop(1, 'rgba(4,6,10,.55)'); g.fillStyle = v; g.fillRect(-9, -9, W + 18, H + 18);
      const word = (s, sub, a, y = H * 0.46) => { g.save(); g.globalAlpha = a; const b = g.createLinearGradient(0, 0, W, 0); b.addColorStop(0, 'rgba(8,10,16,0)'); b.addColorStop(0.5, 'rgba(8,10,16,.88)'); b.addColorStop(1, 'rgba(8,10,16,0)'); g.fillStyle = b; g.fillRect(0, y - H * 0.13, W, H * 0.23); let z = H * 0.13; g.textAlign = 'center'; g.font = `900 ${z}px "Shippori Mincho","Yu Mincho",serif`; const w = g.measureText(s).width; if (w > W * 0.86) { z *= W * 0.86 / w; g.font = `900 ${z}px "Shippori Mincho","Yu Mincho",serif`; } g.fillStyle = '#ffe7b0'; g.fillText(s, W / 2, y + z * 0.3); g.font = `700 ${Math.round(H * 0.042)}px sans-serif`; g.fillStyle = '#d9cdb2'; g.fillText(sub, W / 2, y - H * 0.075); g.restore(); };
      if (q && q.art && t < q.art) { g.fillStyle = `rgba(4,6,12,${0.55 * ease(t / 0.2)})`; g.fillRect(-9, -9, W + 18, H + 18); const mine = c.move === 'art'; word(mine ? this.o.meArt : this.o.foeArt, `${mine ? this.o.meName : this.o.foeName}の奥義`, ease(t / 0.18) * (1 - ease((t - q.art + 0.15) / 0.15))); }
      if (this.end) word('勝負あり', this.end === 'win' ? `${this.o.meName}の勝ち` : `${this.o.foeName}の勝ち`, 1, H * 0.3);
    }
  }
  root.BakumatsuDuelView = DuelView; DuelView.errors = errors; DuelView.preload = () => ['me', 'foe'].forEach(load);
})(window);
