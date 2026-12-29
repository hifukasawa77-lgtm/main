#!/usr/bin/env node
/* 戦国風雲記: 平山城の絵の地面を、地図の地面になじませて焼く。
 *   node scripts/bake-sengoku-hill.mjs
 * もとの絵（castles/build-hirayamajiro{,-bare}.webp）は、茶色い小山を丸ごと切り抜いたもの＝緑の地図の上で「置物」に見える。
 * 石垣・塀・櫓はそのまま残し、外の土だけを地図の草の色へ寄せ、城から離れるほど透かして、下の本物の地面へ溶かす。もとの絵は書き換えない。
 * 出力: assets/sengoku/scenes/site-hiraya.webp（地図用。裾を PAD だけ広げた分は、sengoku.html の CASTLE_ASSET_SIZE_MULT で釣り合わせる）
 *       assets/sengoku/gpt/castles/build-hirayamajiro-soft{,-bare}.webp（普請の途中の絵。大きさはもとのまま） */
import { chromium } from 'playwright'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), C = path.join(ROOT, 'assets/sengoku/gpt/castles/'), PAD = 81;
const uri = f => 'data:image/webp;base64,' + fs.readFileSync(C + f).toString('base64');
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), p = await b.newPage();
const out = await p.evaluate(async ({ full, bare, PAD }) => {
  const load = async u => { const i = new Image(); i.src = u; await i.decode(); return i; }, A = await load(full), B = await load(bare), w = A.naturalWidth, h = A.naturalHeight, W = w + PAD * 2, H = h + PAD * 2, N = W * H;
  const cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, px = im => { const x = cv().getContext('2d'); x.drawImage(im, PAD, PAD); return x.getImageData(0, 0, W, H).data; };
  const F = px(A), G = px(B), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const blur = (a, r) => { for (let k = 0; k < 2; k++) for (const [n, m, sn, sm] of [[H, W, W, 1], [W, H, 1, W]]) { const o = new Float32Array(N); for (let i = 0; i < n; i++) { let t = 0; const at = j => a[i * sn + Math.min(m - 1, Math.max(0, j)) * sm]; for (let j = -r; j <= r; j++) t += at(j); for (let j = 0; j < m; j++) { o[i * sn + j * sm] = t / (2 * r + 1); t += at(j + r + 1) - at(j - r); } } a = o; } return a; };
  /* 城の本体: 完成の絵と、建つ前の地面の絵とで、違うところ。小さな違いは落とし、間（曲輪の地面）は埋める */
  let m = new Float32Array(N); for (let i = 0; i < N; i++) { const r = F[i * 4], g = F[i * 4 + 1], b = F[i * 4 + 2]; m[i] = F[i * 4 + 3] > 120 && (G[i * 4 + 3] < 120 || Math.abs(r - G[i * 4]) + Math.abs(g - G[i * 4 + 1]) + Math.abs(b - G[i * 4 + 2]) > 34) ? 1 : 0; }
  m = blur(m, 2); const on = new Uint8Array(N), id = new Int32Array(N); for (let i = 0; i < N; i++) on[i] = m[i] > .5 ? 1 : 0; let best = [];
  for (let s = 0, n = 0; s < N; s++) if (on[s] && !id[s]) { n++; const q = [s]; id[s] = n; for (let k = 0; k < q.length; k++) for (const d of [1, -1, W, -W]) { const j = q[k] + d; if (j >= 0 && j < N && on[j] && !id[j]) { id[j] = n; q.push(j); } } if (q.length > 260) best = best.concat(q); }
  const body = new Uint8Array(N); best.forEach(i => { body[i] = 1; });
  const dist = src => { const d = new Float32Array(N).fill(1e4); for (let i = 0; i < N; i++) if (src[i]) d[i] = 0; const S = Math.SQRT2; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; d[i] = Math.min(d[i], d[i - 1] + 1, d[i - W] + 1, d[i - W - 1] + S, d[i - W + 1] + S); } for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; d[i] = Math.min(d[i], d[i + 1] + 1, d[i + W] + 1, d[i + W + 1] + S, d[i + W - 1] + S); } return d; };
  const D0 = dist(body), far = new Uint8Array(N); for (let i = 0; i < N; i++) far[i] = D0[i] > 15 ? 1 : 0; const DF = dist(far), solid = new Uint8Array(N); for (let i = 0; i < N; i++) solid[i] = DF[i] > 13 ? 1 : 0; // 閉じる（15広げて、13縮める）
  const D = dist(solid), none = new Uint8Array(N);
  /* ゆらぎ（同じ絵が毎回できるよう、種は固定） */
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, field = r => { let a = new Float32Array(N).map(() => rnd()); a = blur(a, r); let lo = 1, hi = 0; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return a.map(v => (v - lo) / (hi - lo)); }, n1 = field(11), n2 = field(3);
  const TONE = [126, 137, 80], paint = (S, solid, body) => { let E = new Float32Array(N); for (let i = 0; i < N; i++) E[i] = S[i * 4 + 3] > 200 && !solid[i] ? 1 : 0; E = blur(E, 3).map(v => v > .55 ? 1 : 0); const DE = dist(E), rim = new Uint8Array(N); for (let i = 0; i < N; i++) rim[i] = solid[i] ? 0 : 1; const DI = dist(rim);
    /* 絵の外へ、裾の明暗をなだらかに続ける */
    const L = new Float32Array(N), K = new Float32Array(N); for (let i = 0; i < N; i++) { const a = S[i * 4 + 3] > 200 && !solid[i] ? 1 : 0; K[i] = a; L[i] = a * (S[i * 4] * .3 + S[i * 4 + 1] * .59 + S[i * 4 + 2] * .11); } const Lb = blur(L, 24), Kb = blur(K, 24); let T = 0, U = 0; for (let i = 0; i < N; i++) { T += L[i]; U += K[i]; } const mean = T / U;
    const c = cv(), x = c.getContext('2d'), I = x.createImageData(W, H), d = I.data;
    for (let i = 0; i < N; i++) { const j = i * 4, r = S[j], g = S[j + 1], b = S[j + 2], a0 = S[j + 3] / 255, y = r * .3 + g * .59 + b * .11, base = (Lb[i] + mean * .02) / (Kb[i] + .02);
      const inn = solid[i] ? 1 : 0, bush = a0 > .9 ? ss(-6, 14, g - r) * (1 - ss(70, 105, y)) : 0, l = a0 > .8 ? y : base * (.86 + .28 * n2[i]);
      const k0 = Math.pow(Math.max(.05, l / mean), .72), k = (k0 > 1 ? 1 + .34 * (1 - Math.exp(-(k0 - 1) / .34)) : k0) * (.93 + .14 * n1[i]), sat = (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b, 1), green = body[i] ? .85 * ss(.40, .52, sat) * (1 - ss(9, 15, DI[i])) * (1 - bush) : inn ? .5 * (1 - bush) : 1 - bush * .75, C2 = [r, g, b];
      for (let q = 0; q < 3; q++) d[j + q] = Math.min(255, (a0 > .8 ? C2[q] : TONE[q] * k) * (1 - green) + TONE[q] * k * green);
      const reach = 62 + 48 * n1[i], fade = (1 - ss(6, reach, D[i] + (n2[i] - .5) * 12)) * (1 - ss(1, 20, DE[i] + (n2[i] - .5) * 8)), al = inn ? a0 : Math.max(fade * .95, bush * a0 * (1 - ss(70, 120, D[i])));
      d[j + 3] = 255 * al * Math.min(1, Math.min(i % W, W - 1 - i % W, i / W | 0, H - 1 - (i / W | 0)) / 6); }
    x.putImageData(I, 0, 0); return c; };
  const cut = c => { const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.drawImage(c, -PAD, -PAD); const I = x.getImageData(0, 0, w, h); for (let i = 0; i < w * h; i++) if (I.data[i * 4 + 3] < 250) I.data[i * 4 + 3] *= Math.min(1, Math.min(i % w, w - 1 - i % w, h - 1 - (i / w | 0)) / 14); x.putImageData(I, 0, 0); return o; };
  const f = paint(F, solid, body), g = paint(G, none, none), url = c => c.toDataURL('image/webp', .92); return { map: url(f), full: url(cut(f)), bare: url(cut(g)), size: [W, H] };
}, { full: uri('build-hirayamajiro.webp'), bare: uri('build-hirayamajiro-bare.webp'), PAD });
await b.close(); const put = (f, u) => { fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(path.relative(ROOT, f), fs.statSync(f).size); };
put(path.join(ROOT, 'assets/sengoku/scenes/site-hiraya.webp'), out.map); put(C + 'build-hirayamajiro-soft.webp', out.full); put(C + 'build-hirayamajiro-soft-bare.webp', out.bare); console.log('大きさ', out.size.join('x'));
