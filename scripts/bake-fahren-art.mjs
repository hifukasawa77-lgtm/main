// ファーレンクエストの原画（assets/zelda-like/hd/*.svg）から、ゲームが読む WebP を焼く。
//   node scripts/bake-fahren-art.mjs            … 全部
//   node scripts/bake-fahren-art.mjs hero slime … 名前の一部で絞る
// 人物は「胴・脚・腕」に切り分けて関節で動かし、左右の足が入れ替わる歩行16コマを作る。
// 敵は原画4コマの間を画素の動き（オプティカルフロー）で補間して12コマにする。
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets/zelda-like/hd'), OUT = path.join(ROOT, 'assets/fahren/img');
const only = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const sheet = n => fs.readFileSync(path.join(SRC, n + '.svg'), 'utf8').match(/data:image\/webp;base64,[^"]+/)[0];

async function pageMain() {
  const W = window;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
  const imgs = {};
  W.addSheet = async (n, u) => { const i = new Image(); i.src = u; await i.decode(); imgs[n] = i; };
  const crop = (n, x, y, w, h) => { const [c, g] = mk(w, h); g.drawImage(imgs[n], x, y, w, h, 0, 0, w, h); return c; };
  const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const cut = (src, p, inside = true) => {
    const [c, g] = mk(src.width, src.height); g.drawImage(src, 0, 0);
    g.globalCompositeOperation = inside ? 'destination-in' : 'destination-out'; g.filter = 'blur(0.7px)'; g.fillStyle = '#000'; poly(g, p); g.fill(); return c;
  };
  const save = async (c, q = 0.9) => new Promise(r => c.toBlob(b => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }, 'image/webp', q));
  // 腕を抜いた穴を左右の画素でならして埋める
  const inpaint = (src, p, side) => {
    const [c, g] = mk(src.width, src.height); g.drawImage(src, 0, 0);
    const [, mg] = mk(src.width, src.height); poly(mg, p); mg.fill();
    const m = mg.getImageData(0, 0, c.width, c.height).data, im = g.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width;
    for (let y = 0; y < c.height; y++) {
      let a = -1, b = -1; for (let x = 0; x < w; x++) if (m[(y * w + x) * 4 + 3] > 20) { if (a < 0) a = x; b = x; }
      if (a < 0) continue;
      const L = (y * w + Math.max(0, a - 3)) * 4, R = (y * w + Math.min(w - 1, b + 3)) * 4;
      const l = d.slice(L, L + 4), r = d.slice(R, R + 4);
      for (let x = a - 1; x <= b + 1; x++) { const t = (x - a) / Math.max(1, b - a), o = (y * w + x) * 4; let wl = (1 - t) * l[3], wr = t * r[3]; if (side === 'l') { wl = l[3]; wr = 0; } const s = wl + wr || 1; for (let k = 0; k < 3; k++) d[o + k] = (l[k] * wl + r[k] * wr) / s * 0.86; d[o + 3] = Math.min(255, Math.max(l[3], r[3])); if (l[3] < 60 || r[3] < 60) d[o + 3] = l[3] * (1 - t) + r[3] * t; }
    }
    g.putImageData(im, 0, 0); return c;
  };
  // fn(x,y) -> [dx,dy] だけずらして読む（双線形）
  const warp = (src, fn) => {
    const w = src.width, h = src.height, [c, g] = mk(w, h);
    const s = src.getContext('2d').getImageData(0, 0, w, h).data, o = g.createImageData(w, h), d = o.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = fn(x, y), sx = x - v[0], sy = y - v[1], x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
      let r = 0, gg = 0, b = 0, a = 0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const xx = x0 + i, yy = y0 + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = (yy * w + xx) * 4, k = (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * s[q + 3]; r += s[q] * k; gg += s[q + 1] * k; b += s[q + 2] * k; a += k; }
      if (a > 0) { const q = (y * w + x) * 4; d[q] = r / a; d[q + 1] = gg / a; d[q + 2] = b / a; d[q + 3] = a; }
    }
    g.putImageData(o, 0, 0); return c;
  };
  const extend = (leg, fill, x, y, w, h) => { const [c, g] = mk(leg.width, leg.height); g.fillStyle = fill; g.fillRect(x, y, w, h); g.drawImage(leg, 0, 0); return c; };
  const gauss = (x, y, cx, cy, rx, ry) => Math.exp(-((x - cx) ** 2) / (rx * rx) - ((y - cy) ** 2) / (ry * ry));

  // ---- 人物の関節 ----
  const N = 16, TAU = Math.PI * 2;
  W.bakeRig = async spec => {
    const { cellW: CW, cellH: CH, scale: S, baseY } = spec, out = {};
    for (const [dir, r] of Object.entries(spec.dirs)) {
      const src = crop(r.sheet, ...r.rect);
      const body0 = r.arm ? inpaint(src, r.arm.poly) : src;
      const armless0 = r.armless ? (r.armless.fill === false ? cut(src, r.armless.poly, false) : inpaint(src, r.armless.poly, r.armless.side)) : body0;
      const upper = cut(body0, r.erase, false), upperNo = cut(armless0, r.erase, false);
      const arm = r.arm && cut(src, r.arm.poly);
      const thigh = r.thigh && cut(src, r.thigh), leg = r.fill ? extend(cut(src, r.leg), ...r.fill) : cut(src, r.leg);
      const poses = [...Array(N).keys()].map(i => ({ ph: i / N * TAU, walk: 1 })).concat([{ idle: 1 }, { atk: 1, no: 1 }, { roll: 1 }, { idle: 1, no: 1 }]);
      const [c, g] = mk(CW * 5, CH * 4);
      poses.forEach((P, n) => {
        const run = spec.run ? 1 : 0, ph = P.ph || 0, A = P.walk ? 1 : 0;
        const [cell, q] = mk(CW, CH);
        // 裾・腕・マントは位相遅れで揺らす
        const up = P.walk || P.atk ? warp(P.no ? upperNo : upper, (x, y) => {
          let dx = 0, dy = 0;
          for (const s of r.sway || []) { const k = Math.min(1, gauss(x, y, ...s.at)); const v = P.atk ? s.atk || [0, 0] : [Math.cos(ph * (s.f || 1) + (s.p || 0) + (x * (s.kx || 0) + y * (s.ky || 0))) * s.amp[0], Math.cos(ph * (s.f || 1) + (s.p || 0) + (x * (s.kx || 0) + y * (s.ky || 0))) * s.amp[1]]; dx += v[0] * k; dy += v[1] * k; }
          return [dx, dy];
        }) : (P.no ? upperNo : upper);
        const ground = r.ground, H = r.hip;
        q.save(); q.translate(CW / 2, baseY); q.scale(S, S);
        if (r.kind === 'side') {
          const max = (run ? 36 : 23) * Math.PI / 180;
          const pose = p => { // θ:腿の前振り  k:膝の曲げ
            if (P.atk) return p ? [-0.62, 0.12] : [0.62, 0.3]; if (P.idle) return p ? [-0.07, 0.02] : [0.06, 0.03]; if (P.roll) return p ? [0.9, 1.7] : [1.3, 2.0];
            const a = ph + p * Math.PI, sw = Math.max(0, Math.sin(a - Math.PI)); return [Math.cos(a) * max + (run ? 0.1 : 0.03), sw ** 1.3 * (run ? 1.45 : 0.85) + 0.1];
          };
          const L1 = Math.hypot(r.knee[0] - r.artHip[0], r.knee[1] - r.artHip[1]), L2 = r.shinLen, art = r.artAngle;
          const feet = [0, 1].map(p => { const [t, k] = pose(p); return Math.cos(t) * L1 + Math.cos(t - k) * L2; });
          const reach = Math.max(...feet), hop = run && A ? Math.abs(Math.sin(ph)) ** 2 * 5 : 0;
          const bodyDy = -(H[1] + reach) - hop, lean = P.atk ? 0.16 : A * (run ? 0.1 : 0.03);
          const drawLeg = p => {
            const [t, k] = pose(p), hx = H[0] + (p ? r.farDx : 0) - r.cx, hy = H[1] + bodyDy;
            q.save(); q.filter = p ? 'brightness(0.72)' : 'none'; q.translate(hx, hy);
            const seg = (im, piv, ang) => { q.save(); q.rotate(ang); q.translate(-piv[0], -piv[1]); q.drawImage(im, 0, 0); q.restore(); };
            if (thigh) { q.save(); q.rotate(t); q.translate(0, L1); q.rotate(-k); seg(leg, r.knee, -art); q.restore(); seg(thigh, r.artHip, t - art); }
            else seg(leg, r.artHip, t - art);
            q.restore();
          };
          const drawArm = p => { if (!arm || (P.no && !p)) return; const s = P.walk ? -Math.cos(ph + p * Math.PI) * (run ? 0.75 : 0.42) + 0.08 : p ? 0.1 : 0; q.save(); q.filter = p ? 'brightness(0.7)' : 'none'; q.translate(r.arm.at[0] - r.cx + (p ? -10 : 0), r.arm.at[1] + bodyDy); q.rotate(P.atk && p ? 0.9 : s); q.translate(-r.arm.piv[0], -r.arm.piv[1]); q.drawImage(arm, 0, 0); q.restore(); };
          const tilt = f => { q.save(); q.translate(H[0] - r.cx, H[1] + bodyDy); q.rotate(-lean); q.translate(-(H[0] - r.cx), -(H[1] + bodyDy)); f(); q.restore(); };
          tilt(() => drawArm(1)); drawLeg(1); drawLeg(0);
          tilt(() => { q.drawImage(up, -r.cx, bodyDy); if (arm && !P.no) { drawArm(0); if (r.arm.cap) q.drawImage(r._cap ||= cut(src, r.arm.cap), -r.cx, bodyDy); } });
        } else {
          const back = r.kind === 'up' ? -1 : 1, len = ground - r.legTop;
          const st = p => { const a = ph + p * Math.PI; if (P.idle) return { f: p ? 0.12 : -0.12, l: 0 }; if (P.atk) return { f: p ? 0.9 : -0.9, l: 0 }; if (P.roll) return { f: 0, l: 1 }; return { f: Math.cos(a), l: Math.max(0, Math.sin(a - Math.PI)) }; };
          const bob = P.walk ? -(Math.abs(Math.sin(ph)) ** 1.5) * (run ? 9 : 5) : P.roll ? 26 : P.atk ? 7 : 0;
          const roll = P.walk ? Math.sin(ph) * (run ? 0.025 : 0.018) : 0;
          const order = [0, 1].sort((a, b) => back * (st(a).f - st(b).f));
          for (const p of order) {
            const s = st(p), side = p ? 1 : -1, mir = (p ? 1 : -1) !== r.artSide;
            const stride = run ? 15 : 9, foot = s.f * back * stride * (s.f * back < 0 ? 1.1 : 0.55) - s.l * (run ? 30 : 17);
            const top = r.legTop + bob, bottom = ground + foot, sy = Math.max(0.35, (bottom - top) / len);
            q.save(); q.filter = `brightness(${(0.88 + 0.12 * s.f * back - s.l * 0.16).toFixed(2)})`;
            q.translate(r.hipX + side * r.hipDx * (P.atk ? 1.7 : 1) - r.cx, top - ground); q.scale(mir ? -1 : 1, sy); q.translate(-r.legCx, -r.legTop); q.drawImage(leg, 0, 0); q.restore();
          }
          q.save(); q.rotate(roll); q.drawImage(up, -r.cx, -ground + bob); q.restore();
        }
        q.restore();
        g.drawImage(cell, (n % 5) * CW, Math.floor(n / 5) * CH);
      });
      out[`${spec.name}_${dir}`] = await save(c, 0.9);
    }
    return out;
  };
  W.bakeArm = async (n, rect, p) => { const a = cut(crop(n, ...rect), p); return save(trim(a).c, 0.92); };

  const trim = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, w = c.width; let l = w, t = c.height, r = -1, b = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } const [o, g] = mk(r - l + 1, b - t + 1); g.drawImage(c, -l, -t); return { c: o, l, t, w: r - l + 1, h: b - t + 1 }; };
  // 隣のコマから数px はみ出した切れ端を捨てる（本体から離れ、縁に触れている小片）
  const deBleed = c => {
    const g = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, lab = new Int32Array(w * h), comps = [];
    for (let i = 0; i < w * h; i++) if (!lab[i] && d[i * 4 + 3] > 24) { const id = comps.length + 1, st = [i]; let n = 0, edge = false; lab[i] = id; while (st.length) { const p = st.pop(), x = p % w, y = (p / w) | 0; n++; if (!x || !y || x === w - 1 || y === h - 1) edge = true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !lab[k] && d[k * 4 + 3] > 24) { lab[k] = id; st.push(k); } } } comps.push({ n, edge }); }
    const big = Math.max(...comps.map(q => q.n)); for (let i = 0; i < w * h; i++) { const q = lab[i] && comps[lab[i] - 1]; if (!q ? d[i * 4 + 3] <= 24 && false : q.edge && q.n < big * 0.2) d[i * 4 + 3] = 0; }
    g.putImageData(im, 0, 0); return c;
  };

  // ---- 中間コマ ----
  const flow = (a, b, size) => {
    const lv = []; for (let s = size; s >= 12; s = Math.round(s / 1.7)) lv.push(s); lv.reverse();
    const chan = (c, s) => { const [t, g] = mk(s, s); g.drawImage(c, 0, 0, s, s); const d = g.getImageData(0, 0, s, s).data, o = [0, 1, 2, 3].map(() => new Float32Array(s * s)); for (let i = 0; i < s * s; i++) { const A = d[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) o[k][i] = d[i * 4 + k] / 255 * A; o[3][i] = A * 0.9; } return o; };
    const samp = (f, s, x, y) => { x = Math.min(s - 1.001, Math.max(0, x)); y = Math.min(s - 1.001, Math.max(0, y)); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * s + x0; return (f[i] * (1 - fx) + f[i + 1] * fx) * (1 - fy) + (f[i + s] * (1 - fx) + f[i + s + 1] * fx) * fy; };
    let u, v, ps;
    for (const s of lv) {
      const A = chan(a, s), B = chan(b, s), n = s * s, nu = new Float32Array(n), nv = new Float32Array(n);
      if (u) for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const k = ps / s; nu[y * s + x] = samp(u, ps, x * k, y * k) / k; nv[y * s + x] = samp(v, ps, x * k, y * k) / k; }
      u = nu; v = nv; ps = s;
      for (let wp = 0; wp < 3; wp++) {
        const J11 = new Float32Array(n), J12 = new Float32Array(n), J22 = new Float32Array(n), b1 = new Float32Array(n), b2 = new Float32Array(n), u0 = u.slice(), v0 = v.slice();
        for (let y = 1; y < s - 1; y++) for (let x = 1; x < s - 1; x++) { const i = y * s + x; for (let c = 0; c < 4; c++) { const X = x + u0[i], Y = y + v0[i], w = samp(B[c], s, X, Y), gx = ((samp(B[c], s, X + 1, Y) - samp(B[c], s, X - 1, Y)) + (A[c][i + 1] - A[c][i - 1])) / 4, gy = ((samp(B[c], s, X, Y + 1) - samp(B[c], s, X, Y - 1)) + (A[c][i + s] - A[c][i - s])) / 4, it = w - A[c][i]; J11[i] += gx * gx; J12[i] += gx * gy; J22[i] += gy * gy; b1[i] += gx * it; b2[i] += gy * it; } }
        const al = 0.012;
        for (let k = 0; k < 50; k++) for (let y = 1; y < s - 1; y++) for (let x = 1; x < s - 1; x++) { const i = y * s + x, mu = (u[i - 1] + u[i + 1] + u[i - s] + u[i + s]) / 4, mv = (v[i - 1] + v[i + 1] + v[i - s] + v[i + s]) / 4, a1 = J11[i] + al, a2 = J22[i] + al, r1 = al * mu - b1[i] + J11[i] * u0[i] + J12[i] * v0[i], r2 = al * mv - b2[i] + J12[i] * u0[i] + J22[i] * v0[i], det = a1 * a2 - J12[i] ** 2; u[i] = (r1 * a2 - J12[i] * r2) / det; v[i] = (a1 * r2 - J12[i] * r1) / det; }
      }
    }
    return { u, v, s: ps, samp };
  };
  const morph = (a, b, F, t) => {
    const n = a.width, k = F.s / n, at = (x, y) => [F.samp(F.u, F.s, x * k, y * k) / k, F.samp(F.v, F.s, x * k, y * k) / k];
    const A = warp(a, (x, y) => { const q = at(x, y); return [q[0] * t, q[1] * t]; }).getContext('2d').getImageData(0, 0, n, n).data, B = warp(b, (x, y) => { const q = at(x, y); return [-q[0] * (1 - t), -q[1] * (1 - t)]; }).getContext('2d').getImageData(0, 0, n, n).data;
    const [c, g] = mk(n, n), o = g.createImageData(n, n), d = o.data, z = Math.max(0, Math.min(1, (t - 0.28) / 0.44)), e = z * z * (3 - 2 * z);
    for (let i = 0; i < d.length; i += 4) { const wa = A[i + 3] * (1 - e), wb = B[i + 3] * e, s = wa + wb; if (s < 1) continue; for (let q = 0; q < 3; q++) d[i + q] = (A[i + q] * wa + B[i + q] * wb) / s; d[i + 3] = s; }
    g.putImageData(o, 0, 0); return c;
  };
  W.bakeMorph = async ({ sheet, row, cuts, size, use }) => {
    const im = imgs[sheet], cw = im.naturalWidth / 4, y0 = cuts[row] * im.naturalHeight, y1 = cuts[row + 1] * im.naturalHeight;
    const parts = use.map(c => trim(deBleed(crop(sheet, Math.round(c * cw), Math.round(y0), Math.floor(cw), Math.floor(y1 - y0)))));
    const s = (size - 6) / Math.max(...parts.map(p => Math.max(p.w, p.h)));
    const f = parts.map(p => { const [c, g] = mk(size, size); g.drawImage(p.c, (size - p.w * s) / 2, size - 4 - p.h * s, p.w * s, p.h * s); return c; });
    const per = 12 / f.length, [o, g] = mk(size * 4, size * 3); let n = 0;
    for (let i = 0; i < f.length; i++) { const b = f[(i + 1) % f.length], F = flow(f[i], b, 110); for (let k = 0; k < per; k++, n++) g.drawImage(k ? morph(f[i], b, F, k / per) : f[i], (n % 4) * size, Math.floor(n / 4) * size); }
    return { url: await save(o, 0.8), h: Math.max(...parts.map(p => p.h)) * s / size };
  };
  // ---- 地面（継ぎ目なし） ----
  W.bakeGround = async (rects, sheet) => {
    const T = 384, [o, g] = mk(T * 3, T * 3);
    rects.forEach((r, n) => {
      const [c, q] = mk(T, T); q.drawImage(imgs[sheet], r[0], r[1], r[2], r[3], 0, 0, T, T);
      const s = q.getImageData(0, 0, T, T).data, im = q.createImageData(T, T), d = im.data, M = T * 0.2;
      const lin = (x, y, k) => s[((y + T) % T * T + (x + T) % T) * 4 + k];
      const e = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const wx = e(Math.min(x, T - 1 - x) / M), wy = e(Math.min(y, T - 1 - y) / M), w = wx * wy, i = (y * T + x) * 4; for (let k = 0; k < 3; k++) { const far = lin(x + T / 2, y + T / 2, k), fx = lin(x + T / 2, y, k), fy = lin(x, y + T / 2, k); d[i + k] = lin(x, y, k) * w + fx * (1 - wx) * wy + fy * wx * (1 - wy) + far * (1 - wx) * (1 - wy); } d[i + 3] = 255; }
      q.putImageData(im, 0, 0); g.drawImage(c, (n % 3) * T, Math.floor(n / 3) * T);
    });
    return save(o, 0.86);
  };
  // ---- 静物を詰めたアトラス ----
  W.bakeAtlas = async (cells, maxH, width) => {
    const list = cells.map(c => { const t = trim(deBleed(crop(c.sheet, ...c.rect))), s = Math.min(1, maxH / Math.max(t.h, t.w)); return { n: c.name, c: t.c, w: Math.round(t.w * s), h: Math.round(t.h * s) }; }).sort((a, b) => b.h - a.h);
    let x = 2, y = 2, rh = 0; for (const i of list) { if (x + i.w + 2 > width) { x = 2; y += rh + 4; rh = 0; } i.x = x; i.y = y; x += i.w + 4; rh = Math.max(rh, i.h); }
    const [o, g] = mk(width, y + rh + 2), map = {}; for (const i of list) { g.drawImage(i.c, i.x, i.y, i.w, i.h); map[i.n] = [i.x, i.y, i.w, i.h]; }
    return { url: await save(o, 0.9), map };
  };
}

let browser; try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'chrome' }); }
const put = (n, url) => { const b = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, n + '.webp'), b); return b.length; };
const want = n => !only.length || only.some(o => n.includes(o));
const newPage = async sheets => { const p = await browser.newPage(); p.on('pageerror', e => { console.error(e); process.exitCode = 1; }); await p.evaluate(pageMain); for (const s of sheets) await p.evaluate(([n, u]) => addSheet(n, u), [s, sheet(s)]); return p; };
const jobs = [];

// 座標は各 rect 内の画素
const heroSide = { kind: 'side', sheet: 'hero-motion', rect: [370, 280, 250, 280], cx: 108, hip: [100, 166], farDx: 9, artHip: [88, 166], knee: [80, 207], shinLen: 54, artAngle: 0.2,
  erase: [[62, 170], [80, 174], [98, 176], [118, 177], [130, 171], [142, 162], [150, 172], [160, 180], [190, 215], [190, 270], [20, 270], [20, 230], [60, 225]],
  thigh: [[66, 160], [104, 160], [101, 184], [95, 214], [62, 214], [64, 190]], leg: [[60, 200], [97, 200], [93, 222], [82, 245], [82, 268], [22, 268], [22, 232], [58, 230]],
  arm: { poly: [[100, 112], [127, 112], [124, 140], [123, 191], [101, 191], [101, 145]], piv: [113, 112], at: [113, 112], cap: [[84, 66], [104, 64], [122, 72], [129, 98], [126, 113], [100, 115], [86, 104]] },
  sway: [{ at: [205, 150, 70, 80], amp: [4, 7], f: 2, kx: -0.02, atk: [9, -12] }, { at: [165, 160, 34, 40], amp: [2, 3], f: 2, p: 0.6 }] };
const HERO = { name: 'hero', run: true, cellW: 232, cellH: 284, scale: 0.8, baseY: 266, dirs: {
  left: heroSide,
  down: { kind: 'down', sheet: 'hero-motion', rect: [60, 0, 220, 286], cx: 103, ground: 274, legTop: 150, legCx: 92, hipX: 101, hipDx: 13, artSide: -1,
    erase: [[70, 155], [85, 161], [101, 166], [106, 154], [112, 146], [118, 161], [131, 158], [131, 180], [126, 215], [125, 290], [60, 290], [60, 205], [71, 185]],
    leg: [[72, 157], [86, 162], [101, 167], [107, 160], [107, 200], [110, 290], [76, 290], [74, 200]], fill: ['#3f3a33', 77, 146, 29, 22],
    armless: { poly: [[44, 100], [62, 100], [64, 130], [62, 158], [40, 158], [41, 126]], side: 'l' },
    sway: [{ at: [52, 145, 26, 42], amp: [0, 6] }, { at: [143, 165, 24, 44], amp: [0, -6] }, { at: [28, 160, 26, 50], amp: [5, 3], f: 2, p: 0.8, atk: [-8, -8] }, { at: [195, 165, 28, 50], amp: [-5, 3], f: 2, p: 0.8, atk: [8, -8] }] },
  up: { kind: 'up', sheet: 'hero-motion', rect: [340, 840, 250, 330], cx: 158, ground: 318, legTop: 196, legCx: 164, hipX: 158, hipDx: 13, artSide: 1,
    erase: [[119, 209], [140, 211], [160, 215], [183, 218], [195, 330], [100, 330], [100, 226]],
    leg: [[146, 213], [165, 216], [183, 219], [183, 250], [180, 328], [145, 328], [146, 250]], fill: ['#3a3630', 150, 190, 31, 30],
    armless: { poly: [[206, 116], [212, 108], [232, 108], [232, 168], [214, 168]], fill: false },
    sway: [{ at: [92, 150, 24, 44], amp: [0, 6] }, { at: [220, 145, 20, 40], amp: [0, -6] }, { at: [165, 215, 90, 60], amp: [7, 4], f: 1, ky: 0.02, atk: [10, -4] }] } } };
const MAN = { name: 'man', cellW: 200, cellH: 264, scale: 0.7, baseY: 250, dirs: {
  left: { kind: 'side', sheet: 'npc-man-walk', rect: [50, 350, 210, 330], cx: 108, hip: [106, 190], farDx: 10, artHip: [96, 185], knee: [78, 250], shinLen: 62, artAngle: 0.3,
    erase: [[77, 182], [96, 179], [102, 196], [114, 225], [130, 220], [143, 213], [155, 217], [168, 213], [174, 216], [206, 240], [206, 300], [100, 326], [5, 326], [5, 275], [55, 255], [62, 210]],
    thigh: [[78, 176], [97, 176], [103, 196], [116, 224], [103, 240], [100, 264], [56, 262], [60, 220]], leg: [[54, 246], [102, 254], [98, 268], [75, 326], [8, 326], [8, 278], [45, 272]],
    sway: [{ at: [160, 195, 32, 60], amp: [9, 2] }, { at: [52, 145, 26, 34], amp: [-7, 2] }, { at: [115, 215, 26, 26], amp: [2, 1], f: 2 }] },
  down: { kind: 'down', sheet: 'npc-man-walk', rect: [50, 10, 210, 345], cx: 102, ground: 332, legTop: 170, legCx: 108, hipX: 102, hipDx: 15, artSide: 1,
    erase: [[80, 181], [104, 185], [118, 179], [124, 181], [147, 219], [150, 345], [50, 345], [57, 217], [66, 200], [74, 179]],
    leg: [[88, 186], [104, 188], [118, 184], [126, 188], [137, 205], [133, 250], [130, 275], [120, 345], [74, 345], [84, 260], [88, 230]], fill: ['#54392c', 89, 168, 36, 26],
    sway: [{ at: [42, 180, 28, 46], amp: [0, 7] }, { at: [178, 165, 26, 46], amp: [0, -7] }] },
  up: { kind: 'up', sheet: 'npc-man-walk', rect: [50, 990, 210, 360], cx: 102, ground: 345, legTop: 185, legCx: 112, hipX: 103, hipDx: 14, artSide: 1,
    erase: [[62, 207], [95, 217], [108, 172], [116, 217], [142, 209], [150, 358], [55, 358]], leg: [[94, 214], [107, 180], [117, 216], [140, 209], [137, 250], [132, 280], [128, 356], [84, 356], [90, 262]], fill: ['#4c3226', 97, 182, 36, 34],
    sway: [{ at: [34, 180, 26, 46], amp: [0, 7] }, { at: [165, 145, 24, 40], amp: [0, -6] }] } } };
const WOMAN = { name: 'woman', cellW: 200, cellH: 264, scale: 0.7, baseY: 250, dirs: {
  left: { kind: 'side', sheet: 'npc-woman-walk', rect: [30, 340, 250, 330], cx: 130, hip: [126, 170], farDx: 8, artHip: [112, 170], knee: [112, 171], shinLen: 148, artAngle: 0.27,
    erase: [[62, 263], [85, 279], [110, 285], [135, 284], [160, 273], [180, 269], [200, 253], [228, 262], [228, 330], [25, 330], [25, 272]], leg: [[78, 268], [104, 280], [90, 328], [28, 328], [32, 283]],
    sway: [{ at: [168, 180, 26, 40], amp: [8, 2] }, { at: [78, 160, 24, 30], amp: [-6, 2] }, { at: [140, 270, 90, 36], amp: [4, 2], p: 0.7 }, { at: [185, 110, 26, 40], amp: [3, 1], f: 2 }] },
  down: { kind: 'down', sheet: 'npc-woman-walk', rect: [30, 0, 250, 345], cx: 140, ground: 332, legTop: 250, legCx: 134, hipX: 142, hipDx: 14, artSide: -1,
    erase: [[108, 262], [125, 272], [150, 274], [175, 269], [192, 262], [195, 345], [95, 345]], leg: [[120, 273], [150, 276], [150, 345], [104, 345], [112, 300]], fill: ['#b97f62', 124, 245, 24, 32],
    sway: [{ at: [72, 180, 26, 40], amp: [0, 6] }, { at: [205, 180, 26, 40], amp: [0, -6] }, { at: [150, 250, 80, 40], amp: [5, 1], p: 0.6 }] },
  up: { kind: 'up', sheet: 'npc-woman-walk', rect: [30, 1000, 250, 360], cx: 138, ground: 340, legTop: 256, legCx: 138, hipX: 138, hipDx: 14, artSide: 1,
    erase: [[92, 262], [120, 278], [150, 278], [172, 265], [185, 358], [90, 358]], leg: [[122, 279], [152, 279], [160, 356], [116, 356]], fill: ['#b97f62', 126, 250, 24, 32],
    sway: [{ at: [68, 150, 26, 40], amp: [0, 6] }, { at: [205, 170, 26, 40], amp: [0, -6] }, { at: [135, 255, 80, 40], amp: [5, 1], p: 0.6 }] } } };
const MERCHANT = { name: 'merchant', cellW: 200, cellH: 264, scale: 0.72, baseY: 250, dirs: { down: { kind: 'down', sheet: 'npc-motion', rect: [60, 680, 230, 306], cx: 102, ground: 298, legTop: 150, legCx: 96, hipX: 104, hipDx: 19, artSide: -1,
  erase: [[72, 175], [80, 150], [100, 148], [114, 156], [120, 180], [150, 192], [168, 190], [173, 250], [235, 250], [235, 310], [30, 310], [30, 255], [70, 230]], leg: [[80, 152], [100, 150], [114, 158], [121, 182], [128, 215], [112, 250], [96, 302], [38, 302], [38, 272], [72, 250], [70, 215]], sway: [] } } };
for (const spec of [HERO, MAN, WOMAN, MERCHANT]) if (want(spec.name)) jobs.push(async () => { const p = await newPage([...new Set(Object.values(spec.dirs).map(d => d.sheet))]); const o = await p.evaluate(s => bakeRig(s), spec); for (const [n, u] of Object.entries(o)) console.log(n, put(n, u)); await p.close(); });
if (want('arm')) jobs.push(async () => { const p = await newPage(['hero-motion']); console.log('arm', put('arm', await p.evaluate(a => bakeArm('hero-motion', a.rect, a.poly), { rect: heroSide.rect, poly: heroSide.arm.poly }))); await p.close(); });

const CUTS = { 'npc-motion': [0, .24536, .47932, .704, .84451, 1], 'enemy-motion-a': [0, .25599, .49724, .71547, 1], 'enemy-motion-b': [0, .28125, .50781, .72363, 1], 'enemy-motion-c': [0, .25879, .50195, .74414, 1], 'enemy-motion-d': [0, .2477, .48435, .73757, 1], 'enemy-motion-e': [0, .24599, .50267, .72193, 1], 'enemy-motion-f': [0, .30859, .51367, .79688, 1], 'boss-motion-a': [0, .24242, .49822, .72906, 1], 'boss-motion-b': [0, .24609, .47754, .71777, 1] };
const ROWS = { 'npc-motion': [null, null, null, 'dog', 'chicken'], 'enemy-motion-a': ['stone_shooter', 'goblin_warrior', 'bat', 'spider'], 'enemy-motion-b': ['worm', 'slime', 'boar', 'goblin_spear'], 'enemy-motion-c': ['forest_wisp', 'leaf_beetle', 'river_toad', 'desert_scarab'], 'enemy-motion-d': ['sand_bandit', 'cactus_mimic', 'scorpion', 'dust_skull'], 'enemy-motion-e': ['dune_serpent', 'lava_sprite', 'magma_hound', 'ash_gargoyle'], 'enemy-motion-f': ['crystal_golem', 'swamp_leech', 'bog_witch', 'worm_hidden'], 'boss-motion-a': ['boss_forest', 'boss_desert', 'boss_lake', 'boss_swamp'], 'boss-motion-b': ['boss_mountain', 'boss_volcano', 'boss_sanctuary', 'boss_gran'] };
const USE = { dog: [1, 2, 3], chicken: [1, 2, 3] };
for (const [s, names] of Object.entries(ROWS)) { const list = names.map((n, row) => ({ n, row })).filter(x => x.n && want(x.n)); if (list.length) jobs.push(async () => { const p = await newPage([s]); for (const { n, row } of list) { const r = await p.evaluate(a => bakeMorph(a), { sheet: s, row, cuts: CUTS[s], size: n.startsWith('boss') ? 280 : 176, use: USE[n] || [0, 1, 2, 3] }); console.log(n, put(n, r.url)); } await p.close(); }); }

CUTS['npc-motion'][3] = .686; // 犬の尾は上の段へ少しはみ出している
const maps = {};
if (want('ground')) jobs.push(async () => { const p = await newPage(['terrain']); const c = 418, at = (x, y, a = 6, b = 6, w = 406, h = 406) => [x * c + a, y * c + b, w, h];
  put('ground', await p.evaluate(r => bakeGround(r, 'terrain'), [at(0, 0), at(1, 0), at(2, 0), at(0, 1), at(1, 1), at(2, 1), [100, 836 + 20, 216, 376], at(1, 2), at(2, 2, 6, 6, 180, 180)])); await p.close(); });
const cutCells = (s, cols, rows, w, h, ry, names, cx) => names.map((name, i) => { const c = i % cols, r = Math.floor(i / cols), x0 = cx ? cx[r][c] : c * w / cols, x1 = cx ? cx[r][c + 1] : (c + 1) * w / cols, y0 = ry[r] * h, y1 = ry[r + 1] * h; return { sheet: s, name, rect: [Math.round(x0), Math.round(y0), Math.floor(x1 - x0), Math.floor(y1 - y0)] }; });
if (want('objects')) jobs.push(async () => { const p = await newPage(['objects', 'castle']);
  const r = await p.evaluate(c => bakeAtlas(c, 300, 1500), [...cutCells('objects', 5, 4, 1402, 1122, [0, .26381, .52228, .77094, 1], ['house', 'fence_h', 'fence_v', 'mailbox', 'bush', 'tree', 'rock_moss', 'cactus', 'rock_red', 'rock_lava', 'obsidian', 'pine', 'crystal', 'peak', 'boulder', 'deadtree', 'reeds', 'ruin', 'flowers', 'pebbles'], [[0, 330, 660, 860, 1120, 1402], [0, 318, 600, 810, 1125, 1402], [0, 312, 565, 838, 1133, 1402], [0, 310, 582, 863, 1137, 1402]]), ...cutCells('castle', 5, 3, 1536, 1024, [0, .38281, .62598, 1], ['gate_closed', 'gate_open', 'tower_l', 'tower_t', 'tower_s', 'wall_banner', 'wall', 'wall_broken', 'battlement', 'stairs', 'plaza', 'stonefloor', 'drawbridge', 'bridge_n', 'banner'], [[0, 414, 798, 1060, 1280, 1536], [0, 317, 715, 1005, 1300, 1536], [0, 365, 707, 1000, 1260, 1536]])]);
  console.log('objects', put('objects', r.url)); maps.objects = r.map; await p.close(); });
if (want('items')) jobs.push(async () => { const p = await newPage(['items']); const r = await p.evaluate(c => bakeAtlas(c, 128, 900), cutCells('items', 6, 4, 1536, 1024, [0, .25684, .5, .75, 1], ['heart', 'heart_half', 'heart_empty', 'coin', 'bomb', 'bow', 'arrow_up', 'arrow_down', 'arrow_left', 'arrow_right', 'potion', 'candle', 'shield', 'clothes', 'armor', 'key', 'sword', 'sword_down', 'sword_left', 'sword_right', 'fire', 'rock', 'fallrock', 'boom'])); put('items', r.url); maps.items = r.map; await p.close(); });
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
if (maps.objects && maps.items) { // 城と家具（bake-fahren-castle.mjs の分）は残す
  const f = path.join(ROOT, 'assets/fahren/js/atlas.js'), t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; if (t) for (const [k, v] of Object.entries(JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).objects)) if (v[4] === 'castle') maps.objects[k] = v;
  fs.writeFileSync(f, '// scripts/bake-fahren-art.mjs と bake-fahren-castle.mjs が生成。手で直さない\nwindow.FQ_ATLAS = ' + JSON.stringify(maps) + ';\n'); }
