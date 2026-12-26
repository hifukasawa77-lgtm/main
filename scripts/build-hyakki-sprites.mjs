#!/usr/bin/env node
// 百鬼演武録のスプライトを原画シートから切り出し直す。
//   node scripts/build-hyakki-sprites.mjs [--preview DIR]
// 旧処理（process_hyakki_gpt_assets.cjs）との違い:
//   ・ポーズごとに拡大率を変えない（変えると技を出すたびに体の大きさが変わる）
//   ・「しきい値で0/1」ではなく背景色との混合比を解いて半透明を作る（縁の緑・黒い四角を残さない）
//   ・連結成分で絵の持ち主を決める（隣のコマの切れ端を混ぜない）
// 出力: assets/hyakki/<id>.webp（1人1枚のアトラス）と hyakki.html 内の HYAKKI_ATLAS（座標表）
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POSES = ['idle', 'walk', 'jump', 'punch', 'kick', 'weapon', 'special', 'throw'];
const G = 'assets/hyakki-gpt/sheets/', D = 'assets/hyakki-animations/sheets/';
// fix: ポーズごとの手直し。ax=体の中心のずれ(px) fy=足元のずれ(px) flip=左右反転
const FIGHTERS = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/hyakki-sprites.json'), 'utf8'))
  .map(f => ({ ...f, src: (f.key === 'green' ? G : D) + f.sheet }));

const args = process.argv.slice(2);
const previewDir = args.includes('--preview') ? args[args.indexOf('--preview') + 1] : null;

async function launch() {
  const opts = [process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}, { channel: 'chrome' }, { channel: 'msedge' }];
  for (const o of opts) { try { return await chromium.launch(o); } catch { /* 次の候補へ */ } }
  throw new Error('ブラウザを起動できません（CHROMIUM_PATH を指定してください）');
}

const browser = await launch();
const page = await browser.newPage();
const atlas = {};
for (const f of FIGHTERS) {
  const src = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, f.src)).toString('base64');
  const out = await page.evaluate(async ({ src, f, POSES, preview }) => {
    const img = new Image(); img.src = src; await img.decode();
    const W = img.width, H = img.height;
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const sheet = mk(W, H), sx = sheet.getContext('2d', { willReadFrequently: true });
    sx.drawImage(img, 0, 0);
    const im = sx.getImageData(0, 0, W, H), d = im.data, N = W * H;
    const A = new Float32Array(N);

    if (f.key === 'green') {
      for (let i = 0, p = 0; i < N; i++, p += 4) {
        const r = d[p], g = d[p + 1], b = d[p + 2], m = Math.max(r, b);
        const k = g - m;                          // 緑の余り＝背景の混ざり具合
        let a = 1 - Math.max(0, k - 10) / 222;
        if (a < 0.10) a = 0;
        A[i] = a;
        if (a > 0 && a < 1) {                     // 背景の緑を差し引いて元の色を戻す
          d[p] = Math.min(255, r / a); d[p + 2] = Math.min(255, b / a);
          const lim = d[p] > d[p + 2] ? d[p] * 0.78 + d[p + 2] * 0.2 : d[p + 2];   // 暖色の縁が黄緑に転ぶのを防ぐ
          d[p + 1] = Math.max(0, Math.min((g - (1 - a) * 248) / a, lim));
        }
      }
    } else {
      // 紺がかった黒の背景。外周からつながった「背景らしい」画素だけを消す（体の中の黒は残す）
      const isBg = i => { const p = i * 4; return Math.max(d[p], d[p + 1]) < 13 && d[p + 2] < 34; };
      const bg = new Uint8Array(N), st = [];
      const push = i => { if (!bg[i] && isBg(i)) { bg[i] = 1; st.push(i); } };
      for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
      for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
      while (st.length) {
        const i = st.pop(), x = i % W;
        if (x > 0) push(i - 1); if (x < W - 1) push(i + 1);
        if (i >= W) push(i - W); if (i < N - W) push(i + W);
      }
      // 囲まれた背景（腕と体のすき間など）: 青みが残る大きな塊だけ背景とみなす
      const seen = new Uint8Array(N);
      for (let s = 0; s < N; s++) {
        if (bg[s] || seen[s]) continue;
        const nb = i => { const p = i * 4; return Math.max(d[p], d[p + 1]) < 9 && d[p + 2] >= 5 && d[p + 2] - Math.max(d[p], d[p + 1]) >= 4; };
        if (!nb(s)) continue;
        const comp = [s]; seen[s] = 1;
        for (let q = 0; q < comp.length; q++) {
          const i = comp[q];
          for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && !bg[j] && nb(j)) { seen[j] = 1; comp.push(j); }
        }
        if (comp.length > 60) for (const i of comp) bg[i] = 1;
      }
      // 黒い布は背景と同じ色なので穴が開く。輪郭を R 広げて R 戻す（閉処理）と、狭い穴だけが埋まる
      const dist = src => {                         // 2パスの近似距離変換
        const t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = src(i) ? 0 : 1e6;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = t[i];
          if (x) v = Math.min(v, t[i - 1] + 1); if (y) { v = Math.min(v, t[i - W] + 1); if (x) v = Math.min(v, t[i - W - 1] + 1.41); if (x < W - 1) v = Math.min(v, t[i - W + 1] + 1.41); } t[i] = v; }
        for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = t[i];
          if (x < W - 1) v = Math.min(v, t[i + 1] + 1); if (y < H - 1) { v = Math.min(v, t[i + W] + 1); if (x) v = Math.min(v, t[i + W - 1] + 1.41); if (x < W - 1) v = Math.min(v, t[i + W + 1] + 1.41); } t[i] = v; }
        return t;
      };
      const R = f.close || 8, dOut = dist(i => !bg[i]), dIn = dist(i => dOut[i] > R);
      for (let i = 0; i < N; i++) if (bg[i] && dIn[i] > R + 0.5) bg[i] = 0;
      // 塗り絵の縁に沿って1px広がりを戻し、縁をなめらかにする
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = y * W + x; let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += bg[i + dy * W + dx] ? 0 : 1;
        A[i] = bg[i] ? (s >= 5 ? s / 14 : 0) : (s <= 2 ? 0 : Math.min(1, 0.4 + s / 14));
      }
      // 足元に描き込まれた影（暗くて縦に薄い帯）だけを消す。影はゲーム側で付ける
      for (let x = 0; x < W; x++) for (const half of [0, H / 2]) {
        let run = 0, lit = 0;
        for (let y = Math.round(half + H / 2 * 0.78); y <= half + H / 2; y++) {
          const i = y * W + x, on = y < half + H / 2 && A[i] > 0;
          if (on) { run++; lit = Math.max(lit, d[i * 4], d[i * 4 + 1]); continue; }
          if (run && run < 12 && lit < 42) for (let k = 1; k <= run; k++) A[i - k * W] = 0;
          run = 0; lit = 0;
        }
      }
    }

    if (f.killCyan) for (let i = 0, p = 0; i < N; i++, p += 4) if (d[p + 1] > d[p] + 45 && d[p + 2] > d[p] + 45) A[i] = 0;

    // 連結成分 → 重心のあるコマの持ち物にする
    const CW = W / 4, CH = H / 2, lab = new Int32Array(N).fill(-1), comps = [];
    for (let s = 0; s < N; s++) {
      if (A[s] < 0.15 || lab[s] >= 0) continue;
      const id = comps.length, q = [s]; lab[s] = id; let X = 0, Y = 0;
      for (let k = 0; k < q.length; k++) {
        const i = q[k], x = i % W, y = (i / W) | 0; X += x; Y += y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx; if (A[j] >= 0.15 && lab[j] < 0) { lab[j] = id; q.push(j); }
        }
      }
      comps.push({ n: q.length, cell: Math.min(3, (X / q.length / CW) | 0) + 4 * Math.min(1, (Y / q.length / CH) | 0) });
    }
    const warn = [];
    const frames = POSES.map((pose, c) => {
      const mask = i => lab[i] >= 0 && comps[lab[i]].cell === c && comps[lab[i]].n >= 14;
      let x0 = W, x1 = -1, y0 = H, y1 = -1;
      for (let i = 0; i < N; i++) if (mask(i)) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 - x0 > CW * 1.35) warn.push(`${pose}: 幅 ${x1 - x0}px（隣のコマとつながっている疑い）`);
      const w = x1 - x0 + 1, h = y1 - y0 + 1, cv = mk(w, h), cx = cv.getContext('2d'), od = cx.createImageData(w, h);
      let mx = 0, mn = 0; const row = new Float32Array(h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y + y0) * W + x + x0; if (!mask(i)) continue;
        const p = i * 4, o = (y * w + x) * 4;
        od.data[o] = d[p]; od.data[o + 1] = d[p + 1]; od.data[o + 2] = d[p + 2]; od.data[o + 3] = Math.round(A[i] * 255);
        row[y] += A[i];
        if (y > h * 0.25 && y < h * 0.62) { mx += x * A[i]; mn += A[i]; }
      }
      cx.putImageData(od, 0, 0);
      let fy = h - 1; while (fy > 0 && row[fy] < 6) fy--;
      const fx = f.fix?.[pose] || {};
      let ax = mx / mn + (fx.ax || 0); const ay = fy + 1 + (fx.fy || 0);
      let c2 = cv;
      if (fx.flip) { c2 = mk(w, h); const g = c2.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(cv, 0, 0); ax = w - ax; }
      return { pose, w, h, ax: Math.round(ax), ay: Math.round(ay), cv: c2 };
    }).filter(r => r.pose !== 'throw' || f.useThrow);

    // 2段に詰める
    const half = Math.ceil(frames.length / 2), rows = [frames.slice(0, half), frames.slice(half)];
    const AW = Math.max(...rows.map(r => r.reduce((s, q) => s + q.w + 4, 0))), RH = rows.map(r => Math.max(...r.map(q => q.h)) + 4);
    const at = mk(AW, RH[0] + RH[1]), g = at.getContext('2d'), meta = {};
    let y = 0; rows.forEach((r, ri) => { let x = 0; for (const q of r) { g.drawImage(q.cv, x, y); meta[q.pose] = [x, y, q.w, q.h, q.ax, q.ay]; x += q.w + 4; } y += RH[ri]; });
    const url = c => new Promise(res => c.toBlob(b => { const fr = new FileReader(); fr.onload = () => res([fr.result, b.type]); fr.readAsDataURL(b); }, 'image/webp', 0.92));
    let pv = null;
    if (preview) {
      const p = mk(8 * 420, 440), q = p.getContext('2d'); q.fillStyle = '#7a8a78'; q.fillRect(0, 0, p.width, 440);
      frames.forEach((r, i) => { const x = i * 420 + 210; q.drawImage(r.cv, x - r.ax, 420 - r.ay); q.fillStyle = '#ff0'; q.fillRect(x, 0, 1, 440); q.fillRect(i * 420, 420, 420, 1); q.fillStyle = '#000'; q.fillText(r.pose + ' ' + r.w + 'x' + r.h, i * 420 + 6, 12); });
      pv = (await url(p))[0];
    }
    const [data, type] = await url(at);
    return { data, type, meta, warn, pv, size: [at.width, at.height] };
  }, { src, f, POSES, preview: !!previewDir });
  if (out.type !== 'image/webp') throw new Error('このブラウザは WebP を書き出せません');
  const buf = s => Buffer.from(s.split(',')[1], 'base64');
  fs.mkdirSync(path.join(ROOT, 'assets/hyakki'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `assets/hyakki/${f.id}.webp`), buf(out.data));
  if (previewDir) fs.writeFileSync(path.join(previewDir, `pv-${f.id}.webp`), buf(out.pv));
  atlas[f.id] = out.meta;
  console.log(`${f.id}: ${out.size.join('x')} ${(buf(out.data).length / 1024).toFixed(0)}KB`, out.warn.join(' / '));
}
await browser.close();

const html = path.join(ROOT, 'hyakki.html');
let t = fs.readFileSync(html, 'utf8');
const re = /(\/\* ATLAS:BEGIN[^\n]*\*\/\r?\n)[\s\S]*?(\r?\n\/\* ATLAS:END \*\/)/;
if (re.test(t)) {
  const body = 'const HYAKKI_ATLAS = {\n' + Object.entries(atlas).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`).join(',\n') + '\n};';
  fs.writeFileSync(html, t.replace(re, (_, a, b) => a + body + b));
  console.log('hyakki.html の HYAKKI_ATLAS を更新しました');
} else console.log('（hyakki.html に ATLAS の目印が無いため座標表は書き込んでいません）');
