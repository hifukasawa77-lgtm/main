#!/usr/bin/env node
/*
 * verify-bakumatsu-map.mjs — 幕末風雲記（藩主編）の拠点と街道が、日本地図の正しい場所に載っているか
 *
 * 拠点のずれは例外もエラーも出さない（海の上に城が浮くだけ）。地図は太平風雲記と同じ絵・同じ国境
 * （assets/taihei/map/）を使うので、向こうの地図を焼き直したときにも、ここが落ちて教えてくれる。
 *
 *   1. 拠点が、自分の治める国の中にあるか（箱館は国境の情報が無いので絵の画素で見る）
 *   2. 全拠点が、地図の絵の上で陸に載っているか（別の角度からの確かめ）
 *   3. 海へ出られる拠点（港）が海のそばにあるか／船路の両端が、どちらも海へ出られるか
 *   4. 街道が海をまたいでいないか・同じ道が二重に無いか・拠点どうしが近すぎないか
 *   5. 国の色分けに、持ち主のいない国・地図に無い国が無いか
 *   6. 実画面（390px と 1440px）: いちばん引いた地図で全拠点を枠に入れられ、寄せても入り、押すとその拠点が選ばれ、
 *      城の札どうしが重ならず、描画の例外が無いか
 *
 * 使い方: node scripts/verify-bakumatsu-map.mjs [--inject]
 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), DATA = 'assets/bakumatsu/js/data.js', MAP = 'assets/bakumatsu/js/map.js';
const FAULTS = [
  { name: '城が海の上', want: 1, file: DATA, from: "'津軽', 3405, 530,", to: "'津軽', 3205, 530," },
  { name: '城が隣の国', want: 1, file: DATA, from: "'南部', 3443, 810,", to: "'南部', 3242, 760," },
  { name: '箱館が津軽の海', want: 2, file: DATA, from: "'蝦夷地', 3586, 267,", to: "'蝦夷地', 3480, 385," },
  { name: '山の城に港', want: 3, file: DATA, from: "['nagoya', 'hikone'],", to: "['nagoya', 'hikone', 1]," },
  { name: '街道が海を渡る', want: 4, file: DATA, from: "['wakayama', 'tokushima', 1]", to: "['wakayama', 'tokushima']" },
  { name: '押した所と拠点がずれる', want: 6, file: MAP, from: 'const [x, y] = this.toMap(px, py); let best = null;', to: 'px += 60; const [x, y] = this.toMap(px, py); let best = null;' },
  { name: '端の拠点が、帳面や帯の下に隠れたまま出てこない', want: 6, file: MAP, from: 'const lo = half - p0 / v.s, hi = size - half + p1 / v.s;', to: 'const lo = half + 500, hi = size - half - 500;' },
];
const inside = (ring, x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
let browser = null, l0 = null;
async function open() { if (browser) return; let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch (e) { pw = createRequire('/opt/node-tools/x.js')('playwright'); } browser = await pw.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => pw.chromium.launch({ channel: 'chrome' })); }

async function check(fault) {
  const WHERE = fault ? fault.want : 6;
  const out = [], ok = (n, name, good, more = '') => out.push({ n, name, good: !!good, more: String(more).slice(0, 500) }), source = (f) => { const s = read(f); if (!fault || fault.file !== f) return s; if (!s.includes(fault.from)) throw Error('故障を仕込む場所が見つからない: ' + fault.name); return s.replace(fault.from, () => fault.to); };
  const c = vm.createContext({ console }); c.window = c; c.globalThis = c; for (const f of ['assets/taihei/map/geo.js', 'assets/bakumatsu/js/fields.js', DATA]) vm.runInContext(source(f), c); const B = c.BAKU, GEO = c.TAIHEI_GEO, S = B.SITES, at = Object.fromEntries(S.map((s) => [s.id, s]));
  const prov = Object.fromEntries(Object.entries(GEO.provinces).map(([k, v]) => [k, v.p.map((p) => { const r = []; let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; r.push([x, y]); } return r; })])), of = (x, y) => Object.keys(prov).filter((k) => prov[k].some((r) => inside(r, x, y)));
  /* 1. 国の中 */
  /* 国境の線は間引いてあり、国と国の間に 10 ほどの隙間がある（大坂がちょうど載る）。8 だけ緩める */
  const w1 = S.filter((s) => s.provs.length && ![[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]].some(([i, j]) => of(s.x + i, s.y + j).some((k) => s.provs.includes(k)))); ok(1, `拠点${S.length}件が、自分の国の中にある`, S.length >= 30 && !w1.length, w1.map((s) => `${s.name} は ${of(s.x, s.y).join('/') || '海'}（治める国 ${s.provs}）`).join('、')); ok(1, '国境の無い拠点は箱館だけ', S.filter((s) => !s.provs.length).map((s) => s.id).join() === 'ezo');
  /* 2. 絵の画素。幅1024に縮めて、まわり3×3の多数決で見る。海は青が緑に並ぶ（陸は緑が勝つ。箱館・新潟の砂地で差 12〜21、津軽海峡の浅瀬で −3） */
  await open(); if (!l0) { const p = await browser.newPage(), d = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'assets/taihei/map/l0.webp')).toString('base64'); l0 = await p.evaluate(async (d) => { const i = new Image(); i.src = d; await i.decode(); const c = document.createElement('canvas'), w = c.width = 1024, h = c.height = 576, g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); const D = g.getImageData(0, 0, w, h).data; let o = ''; for (let k = 0; k < D.length; k += 4) o += D[k + 2] > D[k + 1] - 10 ? '~' : '#'; return { w, h, o }; }, d); await p.close(); }
  const sea = (x, y) => { const k = l0.w / GEO.w, a = Math.round(x * k), b = Math.round(y * k); let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (l0.o[(b + j) * l0.w + a + i] !== '#') n++; return n > 4; };
  const w2 = S.filter((s) => sea(s.x, s.y)); ok(2, '全拠点が、地図の絵の陸に載っている', !w2.length, w2.map((s) => s.name).join('、')); ok(2, '海と陸を見分けられている（日本海・太平洋・瀬戸の沖は海）', [[2400, 700], [3700, 1500], [700, 500], [3500, 390], [2250, 1130]].every(([x, y]) => sea(x, y)));
  /* 3. 港 */
  const shore = (s) => { for (let r = 8; r <= 130; r += 8) for (let a = 0; a < 32; a++) { const x = s.x + Math.cos(a / 16 * Math.PI) * r, y = s.y + Math.sin(a / 16 * Math.PI) * r; if (s.provs.length ? !of(x, y).length && sea(x, y) : sea(x, y)) return r; } return 999; }, w3 = S.filter((s) => s.sea && shore(s) > 130); ok(3, '海へ出られる拠点は、海のそばにある', !w3.length, w3.map((s) => s.name).join('、')); const w3b = B.EDGES.filter(([a, b, z]) => z && !(at[a].sea && at[b].sea)); ok(3, '船路の両端は、どちらも海へ出られる', !w3b.length, w3b.map((e) => e.join('-')).join(' '));
  /* 4. 街道 */
  const bend = new Function('return function ' + source(MAP).match(/bend\(a, b, sea, by\) \{.*\}/)[0])(), wet = (a, b, by) => { let run = 0, best = 0; const n = 60, m = bend(a, b, 0, by), q = (t, i) => (1 - t) ** 2 * [a.x, a.y][i] + 2 * (1 - t) * t * m[i] + t * t * [b.x, b.y][i]; for (let i = 1; i < n; i++) { const x = q(i / n, 0), y = q(i / n, 1); if (of(x, y).length || !sea(x, y)) run = 0; else best = Math.max(best, run += Math.hypot(b.x - a.x, b.y - a.y) / n); } return best; }, key = B.EDGES.map(([a, b]) => [a, b].sort().join()), w4 = B.EDGES.filter(([a, b, z, by]) => !z && wet(at[a], at[b], by) > 60).map(([a, b, , by]) => `${at[a].name}-${at[b].name} ${Math.round(wet(at[a], at[b], by))}`); ok(4, '街道が（曲がりを含めて）海をまたがない', !w4.length, w4.join('、')); ok(4, '同じ道が二重に無い', new Set(key).size === key.length, key.filter((k, i) => key.indexOf(k) !== i).join()); const near = []; S.forEach((a, i) => S.slice(i + 1).forEach((b) => { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 60) near.push(`${a.name}-${b.name} ${Math.round(d)}`); })); ok(4, '拠点どうしが近すぎない', !near.length, near.join('、'));
  /* 5. 国の割り当て */
  const own = {}; S.forEach((s) => s.provs.forEach((k) => { (own[k] = own[k] || []).push(s.id); })); const none = Object.keys(prov).filter((k) => !own[k]), unk = Object.keys(own).filter((k) => !prov[k]); ok(5, `${Object.keys(prov).length}か国のどれにも治める拠点があり、知らない国が無い`, !none.length && !unk.length, `持ち主なし ${none} 知らない ${unk}`);
  if (WHERE < 6 || process.argv.includes('--quick')) return out;
  /* 6. 実画面 */
  const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.json': 'application/json', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' }, srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1), f = path.join(ROOT, u); if (u === 'favicon.ico') { r.writeHead(204); return r.end(); } if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(fault && fault.file === u ? source(u) : fs.readFileSync(f)); }); await new Promise((k) => srv.listen(0, k)); const base = `http://127.0.0.1:${srv.address().port}`;
  await Promise.all([[390, 844], [1440, 900]].map(async ([W, H]) => { const x = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' }), p = await x.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(base)) err.push(r.status() + r.url().slice(base.length)); }); await p.route('**/*', (r) => (r.request().url().startsWith(base) || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
    await p.goto(base + '/bakumatsu.html'); await p.waitForFunction(() => window.BAKU && BAKU.app && BAKU.app.view); const r = await p.evaluate(async () => { const R = BAKU.rules, S = R.newGame({ scenario: 'kyoto', faction: 'satsuma', seed: 5 }); S.queue = []; BAKU.app.play(S); document.getElementById('start-dialog').close(); await new Promise((k) => setTimeout(k, 500)); const v = BAKU.app.view, o = { cut: [], off: [], miss: [], lap: [], n: 0 }, P = v.pad, tick = () => new Promise((k) => requestAnimationFrame(k)), box = [P.l - 2, P.t - 2, v.w - P.r + 2, v.h - P.b + 2];
      v.goal = null; BAKU.SITES.forEach((s) => { Object.assign(v.view, { x: s.x, y: s.y, s: v.minS() }); v.clampView(v.view); const [x, y] = v.toScreen(s.x, s.y); if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) o.cut.push(s.name + Math.round(x) + ',' + Math.round(y)); });
      for (const s of BAKU.SITES) { v.goal = null; Object.assign(v.view, { x: s.x, y: s.y, s: 0.9 }); v.clampView(v.view); v.dirty = true; await tick(); const [x, y] = v.toScreen(s.x, s.y); if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) o.off.push(s.name); if (v.siteAt(x, y - 8) !== s.id) o.miss.push(s.name + '→' + v.siteAt(x, y - 8)); const T = v.tickets; o.n += T.length; T.forEach((a, i) => T.slice(i + 1).forEach((b) => { const w = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2), h = Math.min(a.y, b.y) + Math.min(a.h, b.h) - Math.max(a.y, b.y); if (w > 3 && h > 3 && Math.abs(a.y - b.y) < Math.min(a.h, b.h) - 3) o.lap.push(a.id + '/' + b.id); })); } o.ve = v.errors.map(String); return o; });
    ok(6, `${W}px: いちばん引いた地図で、どの拠点も枠に入れられる（帳面や帯に隠れない）`, !r.cut.length, r.cut.join(' ')); ok(6, `${W}px: 寄せた拠点が画面に入り、押すとその拠点が選ばれる`, !r.off.length && !r.miss.length, r.off.concat(r.miss).join(' ')); ok(6, `${W}px: 城の札どうしが重ならない（のべ${r.n}枚）`, r.n > 40 && !r.lap.length, [...new Set(r.lap)].join(' ')); ok(6, `${W}px: 例外・404が無い`, !err.length && !r.ve.length, err.concat(r.ve).join(' | ')); await x.close(); })); srv.close(); return out;
}
let bad = 0;
if (process.argv.includes('--inject')) { for (const f of FAULTS) { const r = await check(f).catch((e) => [{ n: 0, good: false, name: e.message }]), hit = r.find((x) => !x.good && x.n === f.want); if (!hit) bad++; console.log(hit ? `✓ 検出した: ${f.name} — ${hit.name}（${hit.more.slice(0, 90)}）` : `✗ すり抜けた: ${f.name} ${JSON.stringify(r.filter((x) => !x.good))}`); } console.log(`\n故障注入 ${FAULTS.length - bad}/${FAULTS.length} 検出`); }
else { const r = await check(null); r.sort((a, b) => a.n - b.n).forEach((x) => { if (!x.good) bad++; console.log(`${x.good ? '✓' : '✗'} ${x.n}. ${x.name}${x.good ? '' : ' — ' + x.more}`); }); console.log(`\n${bad ? '✗' : '✓'} 合格 ${r.length - bad}・不合格 ${bad}`); }
await browser.close(); process.exit(bad ? 1 : 0);
