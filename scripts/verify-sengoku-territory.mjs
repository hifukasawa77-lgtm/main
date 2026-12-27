/* 戦国風雲記の勢力図（家ごとの色分け）の検査。node scripts/verify-sengoku-territory.mjs ／ 故障注入: --inject */
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TE = '/assets/js/sengoku-territory.js', HT = '/sengoku.html';
const INJECT = [
  ['境をならさない', TE, 'coast?4:11', 'coast?4:0', 2], ['海まで塗る', TE, 'if (!land[i]) id[i]=0;\n  for (let i=0;i<W0', 'if (false) id[i]=0;\n  for (let i=0;i<W0', 1], ['持ち主が変わっても作り直さない', TE, "st.provinces[p.id].owner||'-').join()", "'-').join()", 3],
  ['城のそばでも境をずらす', TE, 'clamp((dist[i]-60)/260,0,1)', '(9)', 1], ['地図につながない', HT, 'if (this.showTerritory) SengokuTerritory.draw(ctx, this);', '', 4], ['中地図につながない', HT, 'SengokuTerritory.drawWorld(ctx, this, scale);', '', 4],
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();
async function run(inj) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
  if (inj) await p.route('**' + inj[1] + '*', r => { const s = fs.readFileSync(path.join(ROOT, inj[1]), 'utf8'); if (s.split(inj[2]).length !== 2) { console.log('注入の置換元が1つでない: ' + inj[0]); process.exit(1); } r.fulfill({ body: s.replace(inj[2], () => inj[3]), contentType: MIME[path.extname(inj[1])] }); });
  await p.goto(base + '/sengoku.html'); await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 90000 });
  let r; try { r = await p.evaluate(async () => {
    const st = buildGameState(1560, 'oda', 'normal'), s = new MapScene(st), o = {}, Y = SengokuTerritory; game.changeScene(s); s.overlay = null; s._syncBgm = () => {}; s.update = () => {}; for (let i = 0; i < 400 && !(ASSETS.img.mapLayerField && ASSETS.img.mapLayerField.naturalWidth); i++) await new Promise(r => setTimeout(r, 50)); Y.reset();
    const S = Y.shapesFor(s), G = 1672, own = {}; S.regions.forEach((v, i) => { own[v.owner] = i; }); o.regions = S.regions.length;
    // 塗った絵で確かめる: どの城の足もとも、その家の色
    const c = document.createElement('canvas'); c.width = G; c.height = S.F.GH; const x = c.getContext('2d', { willReadFrequently: true }); o.off = []; o.gap = 0;
    const inside = (v, X, Yy) => x.isPointInPath(v.path, X, Yy, 'evenodd'); for (const q of DATA.provinces) { const a = st.provinces[q.id]; if (!a || own[a.owner] === undefined) continue; const w = provinceScreenPoint(q), X = (w[0] - S.F.x) / S.F.k, Z = (w[1] - S.F.y) / S.F.k; const hit = S.regions.filter(v => inside(v, X, Z)).map(v => v.owner); if (hit.length !== 1 || hit[0] !== a.owner) o.off.push(castleNameForProvince(q)); }
    const D = (() => { const k = document.createElement('canvas'); k.width = G; k.height = S.F.GH; const y = k.getContext('2d'); y.drawImage(ASSETS.img.mapLayerField, 0, 0, G, S.F.GH); return y.getImageData(0, 0, G, S.F.GH).data; })(); let sea = 0, dbl = 0, none = 0, land = 0; for (let Z = 5; Z < S.F.GH; Z += 9) for (let X = 5; X < G; X += 9) { const R = D[(Z * G + X) * 4], n = S.regions.reduce((a, v) => a + (X >= v.box[0] && X <= v.box[2] && Z >= v.box[1] && Z <= v.box[3] && inside(v, X + .37, Z + .41) ? 1 : 0), 0); if (R < 116 && n) sea++; if (n > 1) dbl++; if (R > 145) { land++; if (!n) none++; } } Object.assign(o, { sea, dbl, none, land });
    // なめらかさ: 境の線の折れ角（続く三点）。階段なら90度の折れが並ぶ
    let sharp = 0, all = 0, len = 0, chord = 0; for (const A of S.arcs) { if (A.coast) continue; const P = A.p; let L = 0; for (let i = 2; i < P.length; i += 2) L += Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]); if (L > 40 && !A.loop) { len += L; chord += Math.hypot(P[0] - P[P.length - 2], P[1] - P[P.length - 1]); } for (let i = 2; i < P.length - 2; i += 2) { const a = Math.atan2(P[i + 1] - P[i - 1], P[i] - P[i - 2]), b = Math.atan2(P[i + 3] - P[i + 1], P[i + 2] - P[i]); let t = Math.abs(a - b); if (t > Math.PI) t = 2 * Math.PI - t; all++; if (t > .8) sharp++; } } o.sharp = sharp / all; o.wind = len / chord;
    // 城が落ちたら色が変わる
    const nb = Object.keys(st.provinces).find(k => st.provinces[k].owner && st.provinces[k].owner !== 'oda' && neighborsOf('owari').includes(k)); const w = provinceScreenPoint(DATA.provById[nb]), X = (w[0] - S.F.x) / S.F.k, Z = (w[1] - S.F.y) / S.F.k; st.provinces[nb].owner = 'oda'; const S2 = Y.shapesFor(s); o.turn = S2 !== S && inside(S2.regions.find(v => v.owner === 'oda'), X, Z); o.keep = Y.shapesFor(s) === S2;
    // 画面へのつながり
    let big = 0, mid = 0; const a = Y.draw, b = Y.drawWorld; Y.draw = (...v) => { big += a(...v); return big; }; Y.drawWorld = (...v) => { mid += b(...v); return mid; }; const ctx = document.querySelector('canvas').getContext('2d'); s.showTerritory = false; s._drawMap(ctx); o.offMode = big === 0; s.showTerritory = true; s._drawMap(ctx); s._drawMap(ctx); s._drawMiddleMap(ctx); o.big = big; o.mid = mid; Y.draw = a; Y.drawWorld = b;
    // 使い回しの絵と、描き直した絵が同じ
    const shot = () => { const k = document.createElement('canvas'); k.width = W; k.height = H; const y = k.getContext('2d', { willReadFrequently: true }); Y.draw(y, s); return y.getImageData(MAP.clip.x + 200, MAP.clip.y + 200, 400, 300).data; }; s.cam.cx += 3; const q1 = shot(), q2 = shot(); let df = 0; for (let i = 3; i < q1.length; i += 4) df += Math.abs(q1[i] - q2[i]) > 24 ? 1 : 0; o.same = df / (q1.length / 4); return o;
  }); } catch (e) { r = { error: String(e.message).slice(0, 300) }; }
  const j = JSON.stringify(r), res = []; const say = (n, ok, t) => res.push({ n, ok: !!ok, t, j });
  say(1, r.regions > 60 && !(r.off || [1]).length && r.sea <= 3, '城はその家の色の中にあり、海は塗らない'); say(1, r.dbl <= 3 && r.none <= r.land * .01, '色が重ならず、塗り残しも無い'); say(2, r.sharp < .01 && r.wind > 1.12, '境は角ばらず、自然に曲がる'); say(3, r.turn && r.keep, '城が落ちると色が変わり、変わらなければ使い回す'); say(4, r.offMode && r.big > 0 && r.mid > 0 && r.same < .01, '勢力図を入にしたときと中地図に描かれる'); say(5, !errs.length, 'ページのエラーが無い ' + errs.join()); await p.close(); return res;
}
let bad = 0;
if (process.argv.includes('--inject')) for (let i = 0; i < INJECT.length; i += 3) await Promise.all(INJECT.slice(i, i + 3).map(async v => { const hit = (await run(v)).filter(x => !x.ok).map(x => x.n), ok = hit.includes(v[4]); if (!ok) bad++; console.log((ok ? '✓ 検出 ' : '✗ 見逃し ') + v[0] + ' → ' + (hit.join() || 'なし')); }));
else for (const r of await run(null)) { if (!r.ok) bad++; console.log(`${r.ok ? '✓' : '✗'} ${r.n} ${r.t}${r.ok ? '' : '  ' + r.j}`); }
await browser.close(); server.close(); console.log(bad ? `不合格 ${bad}件` : 'すべて合格'); process.exit(bad ? 1 : 0);
