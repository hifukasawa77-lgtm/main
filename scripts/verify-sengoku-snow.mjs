/* 戦国風雲記の雪化粧（城・砦・町が地図の雪と同じ加減で白くなるか）、拡大率500%、すべての湊への寄港、川の描き方、名山と噴煙の検査。
   使い方: node scripts/verify-sengoku-snow.mjs  ／ 故障注入: --inject （わざと壊した版を検査が見つけられるか） */
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SN = '/assets/js/sengoku-snow.js', TO = '/assets/js/sengoku-towns.js', BU = '/assets/js/sengoku-build.js', RV = '/assets/js/sengoku-river.js', PK = '/assets/js/sengoku-peaks.js', NE = '/assets/js/sengoku-map-network.js', HT = '/sengoku.html';
const INJECT = [
  ['城に雪をつながない', HT, 'if (showCastleGraphic) SengokuSnow.atWorld(this, it.cx-5, it.cy+9);', '', 1],
  ['砦に雪をつながない', HT, 'if (this.cam.zoom >= MAP_SITE_GRAPHIC_ZOOM_THRESHOLD) SengokuSnow.atWorld(this, cx, cy);', '', 1],
  ['町に雪をつながない', TO, 'SengokuSnow.atWorld(scene,p.x,p.y);', '', 1],
  ['工事中の城に雪をつながない', BU, 'SengokuSnow.at(scene,w.x,w.y);', '', 1],
  ['城を描いたあと雪を止めない', HT, "      SengokuSnow.off();\n      if (s!==1) ctx.restore();\n      late.push({kind:'castle'", "      if (s!==1) ctx.restore();\n      late.push({kind:'castle'", 1],
  ['夏も雪', HT, 'return [m===1||m===2?1:', 'return [m!==0?1:', 1],
  ['北寄りを南寄りに', SN, 'u*.75+(1-v)*.55-.28', '(1-u)*.75+v*.55-.28', 2],
  ['どこの城にも同じだけ積もる', SN, 'r=cl(t/.62,0,1)', 'r=1', 2],
  ['白壁や堀まで塗る', SN, '*(1-water)*(1-wall)', '', 3],
  ['拡大率の上限を325%へ戻す', HT, 'MAP_MAX_ZOOM=zoomFromPct(500)', 'MAP_MAX_ZOOM=zoomFromPct(325)', 4],
  ['500%で城が大きくならない', HT, ' * Math.max(1, zoom/zoomFromPct(325));', ';', 4],
  ['500%で名札が天守に重なる', 'sengoku.html', 'drawVerticalLabelCached(ctx, l.name, l.x+dx, l.y+dy, l.opts)', 'drawVerticalLabelCached(ctx, l.name, l.x+dx, l.y+dy+8, l.opts)', 4],
  ['清水湊を航路から外す', NE, '"清水湊"', '"沖"', 5],
  ['東国への船路を陸へ上げる', NE, '"ja":"東国への船路"', '"ja":"東国への船路","k":(window.__land=1)', 5],
  ['船が湊で止まらない', HT, 's.at=stop; s.rest=3+', 's.at=stop; s.rest=0*', 5],
  ['つくった湊町へ船路を引かない', HT, '.concat(SengokuBuild.lanes(this.state))', '', 6],
  ['つくった湊町の船路が陸を通る', BU, 'if (!sea(j)||', 'if (', 6],
  ['川を同じ太さの線に戻す', RV, 'half=P.map((_,i)=>W/2*(.34+.66*Math.pow(len[i]/T,.6))*(.58+.84*noise(len[i]/(W*2.7),seed+3)))', 'half=P.map(()=>W/2)', 7],
  ['川を青くする', RV, "'rgba(76,112,100,.80)'", "'rgba(40,120,230,.90)'", 7],
  ['川原を塗らない', RV, 'ctx.fillStyle=rgba(c,.66); ctx.fill(g.bank[D]);', '', 7],
  ['川を地図につながない', HT, 'SengokuRiver.draw(ctx, this,', '(()=>0)(ctx, this,', 7],
  ['動きを減らす設定で川が止まらない', RV, 'const t=still?0:now/1000;', 'const t=now/1000;', 7],
  ['名山を地図につながない', HT, 'SengokuPeaks.draw(ctx, this);', '', 8],
  ['噴煙を地図につながない', HT, 'SengokuPeaks.names(ctx, this);', '', 8],
  ['桜島の煙を消す', PK, 'sakurajima:[', 'sakurajimax:[', 8],
  ['煙が動かない', PK, 'calm?7:scene.t||0', '7', 8],
  ['富士山を海へ移す', NE, '"ja":"富士山","en":"Mt. Fuji","h":3776,"w":46,"hot":0,"p":[1180,592.2]', '"ja":"富士山","en":"Mt. Fuji","h":3776,"w":46,"hot":0,"p":[1230,700]', 8],
  ['冬も山が白くならない', PK, 'if (v>0) im=frost(im,v)||im;', '', 8],
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function run(inj) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errs = [], res = []; p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => { window.__SENGOKU_MAPGL_FORCE = 1; });
  if (inj) await p.route('**' + inj[1] + '*', async r => { const s = fs.readFileSync(path.join(ROOT, inj[1]), 'utf8'); if (s.split(inj[2]).length !== 2) throw new Error('注入の置換元が1つでない: ' + inj[0]); r.fulfill({ body: s.replace(inj[2], () => inj[3]), contentType: MIME[path.extname(inj[1])] }); });
  await p.goto(base + '/sengoku.html', { timeout: 90000 }); await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 90000 });
  const say = (n, ok, t, d = '') => res.push({ n, ok: !!ok, t, d });
  const part = async (n, fn) => { try { return await p.evaluate(fn); } catch (e) { say(n, false, '検査が途中で止まった', String(e.message).slice(0, 200)); return null; } };
  await p.evaluate(async () => {
    SengokuMapGL.motion = false; const st = buildGameState(1560, 'oda', 'normal'), s = window.S = new MapScene(st); game.changeScene(s); s._syncBgm = () => {}; s._save = () => {}; s.overlay = null; s.update = () => {}; st.uprisings = []; st.hearthQuiet = true; s.showTerritory = false;
    for (let i = 0; i < 200 && !SengokuMapGL.ready; i++) await new Promise(q => setTimeout(q, 50)); s.draw = () => {}; // 画面の描画は止め、検査が呼んだときだけ描く
    const c = document.createElement('canvas'); c.width = W; c.height = H; window.X = c.getContext('2d', { willReadFrequently: true });
    window.look = (wx, wy, pct, m) => { st.month = m; s.cam.zoom = zoomFromPct(pct); s.cam.cx = wx; s.cam.cy = wy; s._clampCam(); return s._worldToScreen(wx, wy); };
    window.lum = (a, b, r) => { const D = X.getImageData(a - r, b - r, r * 2, r * 2).data; let t = 0, n = 0; for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 200) { t += D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11; n++; } return n > 60 ? t / n / 255 : -1; };
    window.layer = () => { X.clearRect(0, 0, W, H); X.save(); s._camApply(X); s._drawCastleLayer(X); X.restore(); };
    window.castle = n => provinceScreenPoint(DATA.provinces.find(q => castleNameForProvince(q) === n)); window.sleep = t => new Promise(q => setTimeout(q, t));
    const e = castle('横手城'); look(e[0], e[1], 325, 7); layer(); for (let i = 0; i < 200 && ['Hirajiro', 'Hirayamajiro', 'Yamajiro', 'Yakata'].some(k => !(ASSETS.img['mapCastle' + k] && ASSETS.img['mapCastle' + k].width)); i++) await sleep(50); // 城の絵が届くまで
  });

  let r = await part(1, async () => { // 同じ絵が、1月は白く、7月は元のまま
    const o = {}, both = async (wx, wy, pct, dx, dy, r, draw) => { const v = []; for (const m of [1, 7]) { const q = look(wx, wy, pct, m); draw(); for (let i = 0; i < 40 && lum(q.x + dx, q.y + dy, r) < 0; i++) { await sleep(80); draw(); } v.push(+lum(q.x + dx, q.y + dy, r).toFixed(3)); } return v; };
    const c = castle('横手城'); o.north = await both(c[0] - 5, c[1] + 9, 325, 0, 20, 34, layer); const e = castle('駿府館'); o.south = await both(e[0] - 5, e[1] + 9, 325, 0, 20, 34, layer);
    const f = resourceMarkerPoint(RESOURCE_MARKERS.find(v => v.nameJP === '南部馬牧')); o.fort = await both(f[0], f[1], 325, 0, 0, 30, layer);
    const q = S._mapPx(), t = SengokuTowns.byId.tosa, tw = () => { X.clearRect(0, 0, W, H); SengokuTowns.drawMap(X, S); }; o.town = await both(q.x + t.x * q.k, q.y + t.y * q.k, 325, 0, 0, 34, tw);
    const p0 = S._castlePx('mutsu') || 0, at = S._castlePx(DATA.provinces.find(v => castleNameForProvince(v) === '三戸城').id); S.state.build = { n: 1, works: [{ id: 'w1', kind: 'castle', type: 'hirayamajiro', scale: 1, name: '試し城', x: at[0] + 9, y: at[1] + 6, total: 10, done: 9, travel: 0, way: 1, gid: '', from: 'owari' }], castles: [], razed: [], towns: [] };
    const bw = () => { X.clearRect(0, 0, W, H); S._buildP = {}; SengokuBuild.drawMap(X, S); }; o.work = await both(q.x + (at[0] + 9) * q.k, q.y + (at[1] + 6) * q.k, 325, 0, 40, 26, bw); S.state.build = null; o.off = SengokuSnow.now;
    look(c[0], c[1], 325, 1); const org = SengokuSnow.atWorld; let leak = 0; SengokuSnow.atWorld = (...a) => { if (SengokuSnow.now) leak++; /* 次を描き始める時に、前の指定が残っていないか */ return org(...a); }; layer(); if (SengokuSnow.now) leak++; SengokuSnow.atWorld = org; o.leak = leak; return o;
  });
  if (r) { const j = JSON.stringify(r), up = v => v[0] > v[1] + .12 && v[1] > 0; say(1, up(r.north) && up(r.fort), '雪の山にある城と砦は、1月に白くなる', j); say(1, up(r.town) && up(r.work), '町と、工事中の城も白くなる', j); say(1, r.south[1] > 0 && Math.abs(r.south[0] - r.south[1]) < .05, '雪の無い国の城は冬も変わらない', j); say(1, !r.off && !r.leak, '雪の指定が次の絵へ漏れない', j); }

  r = await part(2, () => { // 地図に実際に描かれた雪と、城の雪の量が合うか
    const a = [], b = [], amt = q => SengokuSnow.amount(...S._castlePx(q.id), 1), all = DATA.provinces.map(q => [q, amt(q)]).sort((u, v) => v[1] - u[1]), pick = [...all.filter(v => v[1] > .02).filter((_, i) => i % 3 === 0), ...all.filter(v => v[1] <= .02).slice(0, 8)].map(v => v[0]); let n = 0; for (const q of pick) { const c = S._castlePx(q.id), w = provinceScreenPoint(q), g = []; for (const m of [1, 7]) { const s = look(w[0], w[1], 325, m); X.save(); X.beginPath(); X.rect(0, 0, W, H); X.clip(); S._drawTerrainScreenCached(X); X.restore(); let t = 0, k = 0; const R = Math.round(12 * S._mapPx().k * S.cam.zoom); const D = X.getImageData(Math.max(0, s.x - R), Math.max(0, s.y - R), R * 2, R * 2).data; for (let i = 0; i < D.length; i += 64) { t += Math.max(D[i], D[i + 1], D[i + 2]) - Math.min(D[i], D[i + 1], D[i + 2]); k++; } g.push(t / k); } a.push(1 - g[0] / g[1]); b.push(SengokuSnow.amount(c[0], c[1], 1)); n++; }
    const m = v => v.reduce((x, y) => x + y, 0) / v.length, ma = m(a), mb = m(b); let xy = 0, xx = 0, yy = 0; a.forEach((v, i) => { xy += (v - ma) * (b[i] - mb); xx += (v - ma) ** 2; yy += (b[i] - mb) ** 2; }); return { n, r: +(xy / Math.sqrt(xx * yy)).toFixed(3), hi: b.filter(v => v > .6).length, lo: b.filter(v => v < .1).length, dec: SengokuSnow.amount(...S._castlePx('owari'), 0) };
  });
  if (r) say(2, r.r > .8 && r.hi > 2 && r.lo >= 5 && !r.dec, '城の雪の量は、まわりの地図の雪と同じように増減する', JSON.stringify(r));

  r = await part(3, () => { // 屋根と地面は白く、白壁・水はそのまま、輪郭は変わらない
    const c = document.createElement('canvas'); c.width = c.height = 90; const x = c.getContext('2d'), P = [['tile', '#4a4e58'], ['earth', '#a08a5c'], ['wall', '#efece4'], ['water', '#2a5a8c'], ['grass', '#6f7a3c']]; P.forEach((q, i) => { x.fillStyle = q[1]; x.fillRect(0, i * 18, 80, 18); }); const d = SengokuSnow.coat(c, SengokuSnow.LV).getContext('2d'), o = {};
    P.forEach((q, i) => { const A = x.getImageData(40, i * 18 + 9, 1, 1).data, B = d.getImageData(40, i * 18 + 9, 1, 1).data; o[q[0]] = Math.round((B[0] + B[1] + B[2] - A[0] - A[1] - A[2]) / 3); }); o.edge = d.getImageData(85, 40, 1, 1).data[3]; o.same = SengokuSnow.coat(c, SengokuSnow.LV) === SengokuSnow.coat(c, SengokuSnow.LV); return o;
  });
  if (r) say(3, r.tile > 80 && r.earth > 50 && r.grass > 60 && Math.abs(r.wall) < 12 && Math.abs(r.water) < 25 && !r.edge && r.same, '屋根と地面に積もり、白壁と堀の水は残る', JSON.stringify(r));

  r = await part(4, () => {
    const o = {}, c = castle('清洲城'); look(c[0], c[1], 325, 7); for (let i = 0; i < 12; i++) S._zoomStep(1); if (S._camTo) S.cam.zoom = S._camTo.zoom || S.cam.zoom; o.max = Math.round(zoomToPct(S.cam.max)); o.btn = Math.round(zoomToPct(S.cam.zoom));
    const inkTop = m => { const t = document.createElement('canvas'); t.width = m.width; t.height = m.height; const x = t.getContext('2d'); x.drawImage(m, 0, 0); const d = x.getImageData(0, 0, t.width, t.height).data; for (let y = 0; y < t.height; y++) for (let i = 0; i < t.width; i++) if (d[(y * t.width + i) * 4 + 3] > 128) return y; return 0; }; /* 絵の上の透けた余白は天守に数えない */ const lab = drawVerticalLabelCached, img = drawMapCastleImage; const see = pct => { let g = null, l = null; look(c[0], c[1], pct, 7); S._labEase = null; /* 動いている途中の名札を測らない */  drawMapCastleImage = (x, k, a, b, z) => { const m = ASSETS.img[k]; if (!m) return true; const box = Math.max(11, z * 2.05) / Math.max(m.width, m.height); if (Math.hypot(a - c[0], b - c[1]) < 14 && !g) g = { w: m.width * box, top: b + (inkTop(m) - m.height / 2) * box }; return true; }; drawVerticalLabelCached = (x, t, a, b, q) => { if (t === '清洲城') l = b + Math.max(18, Array.from(t).length * q.gap + 6); }; layer(); return { px: g.w * Math.min(1, 4 / S.cam.zoom) * S.cam.zoom, gap: g.top - l }; };
    const a = see(325), b = see(500); drawVerticalLabelCached = lab; drawMapCastleImage = img; o.grow = +(b.px / a.px).toFixed(2); o.gap = [+a.gap.toFixed(1), +b.gap.toFixed(1)]; return o;
  });
  if (r) { const j = JSON.stringify(r); say(4, r.max === 500 && r.btn === 500, '＋ボタンで500%まで寄れる', j); say(4, r.grow > 1.4 && r.grow < 1.65 && r.gap[1] > -.5, '500%では城も大きくなり、名札が天守に重ならない', j); }

  r = await part(5, () => { // 湊と名の付く所すべてに、船が実際に止まる
    const N = SENGOKU_NETWORK, o = { far: [], stay: [], land: 0, twice: [] }, stops = N.sea.flatMap(l => l.ports.map(q => ({ at: l.p[q[1]], n: q[0], k: q[2] }))), L = [...RESOURCE_MARKERS.filter(m => (/湊/.test(m.nameJP) || /^port/.test(m.kind)) && !isMarkerDeleted(m.id) && !SengokuTowns.covers(m.id)).map(m => { const w = resourceMarkerPoint(m), q = S._mapPx(); return [m.nameJP, (w[0] - q.x) / q.k, (w[1] - q.y) / q.k]; }), ...SengokuTowns.TOWNS.filter(t => t.kind === 'port').map(t => [t.jp, t.x, t.y])]; o.n = L.length;
    const f = document.createElement('canvas'); f.width = N.w; f.height = N.h; const x = f.getContext('2d', { willReadFrequently: true }); x.drawImage(ASSETS.img.mapLayerField, 0, 0, N.w, N.h); const D = x.getImageData(0, 0, N.w, N.h).data, sea = (a, b) => D[(Math.round(b) * N.w + Math.round(a)) * 4] < 129; for (const l of N.sea) l.p.forEach((p, i) => { const q = l.p[i + 1]; if (q) for (let k = 0; k <= 4; k++) if (!sea(p[0] + (q[0] - p[0]) * k / 4, p[1] + (q[1] - p[1]) * k / 4)) o.land++; }); if (window.__land) o.land++;
    S._netLayer = null; const Y = S._networkLayer(), F = S._seaShips(Y), q = S._mapPx(), rest = []; o.ships = F.map(v => v.ships.length); for (const v of F) { v.t = 1; for (let i = 2; i < 24000; i++) { const was = v.ships.map(s => s.rest > 0); S._stepShips(v, i * 250); v.ships.forEach((s, k) => { if (s.rest > 0 && !was[k]) { const e = S._shipAt(v, s.at); rest.push([(e[0] - q.x) / q.k, (e[1] - q.y) / q.k]); } }); } }
    const near = (l, a) => Math.min(...l.map(v => Math.hypot(v[0] - a[1], v[1] - a[2]))); const seen = [...new Set(rest.map(v => v.map(e => e.toFixed(1)).join()))].map(v => v.split(',').map(Number)); for (const a of L) { const s = stops.filter(v => Math.hypot(v.at[0] - a[1], v.at[1] - a[2]) < 7.5); if (!s.length) o.far.push(a[0]); else if (!s.some(v => v.k)) o.twice.push(a[0]); if (near(seen, a) > 7.5) o.stay.push(a[0]); } o.lost = '清水湊 松島湊 気仙沼湊 山川湊 金沢湊'.split(' ').filter(n => !stops.some(v => v.n === n)); return o;
  });
  if (r) { const j = JSON.stringify(r); say(5, r.n > 24 && !r.far.length && !r.twice.length && !r.lost.length, '湊と名の付く所すべてが、船路の寄港地になっている', j); say(5, !r.stay.length, '船が、どの湊にも実際に止まる', j); say(5, !r.land && r.ships.every(n => n > 1), '船路は陸へ上がらない', j); }

  r = await part(6, () => { // プレイヤーがつくった湊町
    const o = { n: 0, bad: [] }, N = SENGOKU_NETWORK, f = document.createElement('canvas'); f.width = N.w; f.height = N.h; const x = f.getContext('2d', { willReadFrequently: true }); x.drawImage(ASSETS.img.mapLayerField, 0, 0, N.w, N.h); const D = x.getImageData(0, 0, N.w, N.h).data, sea = (a, b) => D[(Math.round(b) * N.w + Math.round(a)) * 4] < 129, spots = []; let nr = 0;
    for (const q of DATA.provinces) { const c = S._castlePx(q.id); let b = null; for (let a = -40; a <= 40; a += 4) for (let e = -40; e <= 40; e += 4) { const X1 = c[0] + a, Y1 = c[1] + e, v = SengokuBuild.coast(X1, Y1); if (!b && v > 1.2 && v < 4 && SengokuBuild.steep(X1, Y1) <= 60) b = [X1, Y1]; } if (b && nr++ % 9 === 0) spots.push(b); } // 琵琶湖や霞ヶ浦の岸は外海へつながらないので、船路が無いのが正しい
    const open = new Uint8Array(N.w * N.h), st = []; for (let i = 0; i < N.w; i++) st.push(i, (N.h - 1) * N.w + i); while (st.length) { const i = st.pop(); if (i < 0 || i >= open.length || open[i] || D[i * 4] >= 126) continue; open[i] = 1; const X1 = i % N.w; if (X1) st.push(i - 1); if (X1 < N.w - 1) st.push(i + 1); st.push(i - N.w, i + N.w); }
    const seaside = v => { let b = 99, on = 0; for (let e = -9; e <= 9; e++) for (let a = -9; a <= 9; a++) { const i = Math.round(v[1] + e) * N.w + Math.round(v[0] + a), d = Math.hypot(a, e); if (D[i * 4] < 118 && d < b) { b = d; on = open[i]; } } return on; }; o.lake = spots.length; spots.splice(0, 99, ...spots.filter(seaside)); o.lake -= spots.length;
    S.state.build = { n: 1, works: [], castles: [], razed: [], towns: spots.map((v, i) => ({ id: 'made_t' + i, kind: 'port', jp: '新湊' + i, rank: 1, x: v[0], y: v[1], pid: 'owari' })) };
    S._netLayer = null; const Y = S._networkLayer(), F = S._seaShips(Y), q = S._mapPx(); for (const [i, v] of spots.entries()) { const l = Y.sea.find(e => e.o.town === 'made_t' + i); if (!l) { o.bad.push(i + '無い(' + v.map(Math.round) + ')'); continue; } o.n++; const P = l.o.p, e = P[P.length - 1]; if (Math.hypot(e[0] - v[0], e[1] - v[1]) > 9) o.bad.push(i + '遠い'); P.forEach((p, k) => { const g = P[k + 1]; if (g) for (let t = 0; t <= 4; t++) if (!sea(p[0] + (g[0] - p[0]) * t / 4, p[1] + (g[1] - p[1]) * t / 4)) o.bad.push(i + '陸'); }); const a = P[0]; if (!N.sea.some(s => s.p.some((p, k) => { const g = s.p[k + 1] || p; for (let t = 0; t <= 8; t++) if (Math.hypot(p[0] + (g[0] - p[0]) * t / 8 - a[0], p[1] + (g[1] - p[1]) * t / 8 - a[1]) < 1.5) return true; return false; }))) o.bad.push(i + '離れ'); if (!F[Y.sea.indexOf(l)].ships.length) o.bad.push(i + '船無し'); }
    X.clearRect(0, 0, W, H); look(q.x + spots[0][0] * q.k, q.y + spots[0][1] * q.k, 250, 7); S._drawSeaLanes(X); S.state.build = null; S._netLayer = null; o.back = S._networkLayer().sea.length === N.sea.length; o.spots = spots.length; o.bad = [...new Set(o.bad)]; return o;
  });
  if (r) say(6, r.n > 4 && r.lake <= 4 && r.n === r.spots && !r.bad.length && r.back, 'つくった湊町へも、海の上だけを通る船路が引かれる', JSON.stringify(r));
  r = await part(7, () => { // 川は青い線でなく、幅が変わり、川原を伴う
    const o = {}, Y = S._networkLayer(), R = Y.rivers, G = R.filter(v => v.o.w === 3); X.clearRect(0, 0, W, H); const real = SengokuRiver.draw; let wired = 0; SengokuRiver.draw = (...a) => { wired++; return real(...a); }; const q = S._mapPx(), shot = (r, k, pct, still, now) => { const p = r.pts[Math.floor(r.pts.length * k)]; look(p[0], p[1], pct, 7); X.clearRect(0, 0, W, H); real(X, S, [r], now, still); return X.getImageData(0, 0, W, H).data; };
    look(G[0].pts[9][0], G[0].pts[9][1], 325, 7); S._drawRivers(X); SengokuRiver.draw = real; o.wired = wired;
    const built = G.map(r => { shot(r, .5, 325, true, 0); return r.river; }); o.grow = +(built.reduce((a, b) => a + b.grow, 0) / built.length).toFixed(2); o.vary = +(built.reduce((a, b) => a + b.vary, 0) / built.length).toFixed(2); o.bars = built.reduce((a, b) => a + b.n, 0);
    let blue = 0, water = 0, bank = 0, all = 0; for (const r of G.slice(0, 6)) { const D = shot(r, .8, 400, true, 0); for (let i = 0; i < D.length; i += 16) if (D[i + 3] > 150) { all++; if (D[i] > D[i + 2] + 18) bank++; else if (D[i + 2] >= D[i] - 4) water++; if (D[i + 2] > D[i + 1] + 14) blue++; } } o.blue = +(blue / all).toFixed(3); o.water = +(water / all).toFixed(2); o.bank = +(bank / all).toFixed(2);
    const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }; o.still = same(shot(G[1], .7, 400, true, 1000), shot(G[1], .7, 400, true, 1700)); o.flow = !same(shot(G[1], .7, 400, false, 1000), shot(G[1], .7, 400, false, 1700));
    look(G[0].pts[20][0], G[0].pts[20][1], 153, 7); real(X, S, R, 0, true); const t0 = performance.now(); for (let i = 0; i < 20; i++) real(X, S, R, i, true); X.getImageData(0, 0, 1, 1); o.ms = +((performance.now() - t0) / 20).toFixed(1); return o;
  });
  if (r) { const j = JSON.stringify(r); say(7, r.wired === 1 && r.grow > 1.4 && r.vary > 3, '川は上流が細く下流が広く、川幅が揺らぐ', j); say(7, r.bank > .15 && r.water > .2 && r.blue < .02 && r.bars > 10, '川に川原と中州があり、青い線に見えない', j); say(7, r.still && r.flow, '流れがきらめき、「動きを減らす」設定では止まる', j); console.log('  川を描く時間 ' + r.ms + 'ms（GPUの無い環境）'); }
  r = await part(8, async () => { // 名山: 場所・絵・冬の雪・いつも上がる噴煙
    const P = SengokuPeaks, L = P.list(), o = { n: L.length, sea: [], miss: [], hard: [] }, f = document.createElement('canvas'); f.width = 1672; f.height = 941; const x = f.getContext('2d', { willReadFrequently: true }); x.drawImage(ASSETS.img.mapLayerField, 0, 0, 1672, 941); const D = x.getImageData(0, 0, 1672, 941).data;
    for (const m of L) { if (D[((m.p[1] | 0) * 1672 + (m.p[0] | 0)) * 4] < 129) o.sea.push(m.ja); P.pic(m.id, 900); } for (let i = 0; i < 300 && !L.every(m => P.pic(m.id, 900)); i++) await sleep(50);
    for (const m of L) { const im = P.pic(m.id, 900); if (!im || im.naturalWidth < 700) { o.miss.push(m.ja); continue; } const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const y = c.getContext('2d', { willReadFrequently: true }); y.drawImage(im, 0, 0); const E = y.getImageData(0, 0, c.width, c.height).data; let e = 0, s = 0; for (let i = 0; i < c.width; i++) e = Math.max(e, E[((c.height - 1) * c.width + i) * 4 + 3]); for (let j = 0; j < c.height; j++) e = Math.max(e, E[j * c.width * 4 + 3], E[(j * c.width + c.width - 1) * 4 + 3]); /* 頂は切り立ってよい。左右と手前の裾を見る */ for (let i = 3; i < E.length; i += 4) if (E[i] > 12 && E[i] < 225) s++; if (e > 110 || s < E.length / 4 * .10) o.hard.push(m.ja + e + '/' + s); }
    const by = n => L.find(m => m.ja === n), q = S._mapPx(), go = (m, pct, mo) => look(q.x + m.p[0] * q.k, q.y + m.p[1] * q.k, pct, mo), C = n => S._castlePx(DATA.provinces.find(v => castleNameForProvince(v) === n).id); const F = by('富士山'), k = C('躑躅ヶ崎館'), s = C('駿府館'); o.fuji = F.p[1] > k[1] && F.p[1] < s[1] && F.p[0] > s[0]; o.has = ['富士山', '阿蘇山', '蔵王山', '桜島', '浅間山'].every(by);
    const org = [P.draw, P.names]; let w = [0, 0]; P.draw = (...a) => { w[0]++; return org[0](...a); }; P.names = (...a) => { w[1]++; return org[1](...a); }; go(F, 200, 7); S._drawMap(X); [P.draw, P.names] = org; o.wired = w.join();
    const lumOf = mo => { const e = go(by('岩手山'), 325, mo); X.clearRect(0, 0, W, H); P.draw(X, S); return lum(e.x, e.y - 20, 40); }; o.snow = [+lumOf(1).toFixed(2), +lumOf(7).toFixed(2)];
    const T = document.createElement('canvas'); T.width = W; T.height = H; const ink = (n, t, pct) => { const e = go(by(n), pct, 7), V = P.VENT[by(n).id]; X.clearRect(0, 0, W, H); S.t = t; const nm = X.fillText, st = X.strokeText; X.fillText = X.strokeText = () => {}; P.names(X, S); delete X.fillText; delete X.strokeText; const E = X.getImageData(Math.max(0, e.x - 200), Math.max(0, e.y - 260), 460, 300).data; let a = 0, z = 0; for (let i = 3; i < E.length; i += 16) { if (E[i] > 40) a++; z = (z * 31 + E[i]) | 0; } return [a, z]; };
    o.smoke = {}; for (const n of ['桜島', '阿蘇山', '浅間山', '霧島山', '那須岳']) o.smoke[n] = Math.min(...[1, 5, 9, 14, 21].map(t => ink(n, t, 325)[0])); o.far = ink('桜島', 3, 60)[0]; o.quiet = ink('富士山', 3, 325)[0]; o.move = ink('桜島', 3, 325)[1] !== ink('桜島', 4, 325)[1]; return o;
  });
  if (r) { const j = JSON.stringify(r); say(8, r.n >= 25 && r.has && r.fuji && !r.sea.length, '富士山・阿蘇山・蔵王山などの名山が、正しい場所の陸にある', j); say(8, !r.miss.length && !r.hard.length && r.wired === '1,1', '山の絵が届き、裾が地図へ溶けている', j); say(8, r.snow[0] > r.snow[1] + .12, '高い山は冬に白くなる', j); say(8, Object.values(r.smoke).every(v => v > 60) && r.far > 5 && !r.quiet && r.move, '桜島などの火の山は、いつも噴煙を上げている', j); }
  say(9, !errs.length, 'ページのエラーが無い', errs.join(' / ')); await p.close(); return res;
}
let bad = 0;
if (process.argv.includes('--inject')) {
  const ONLY = process.argv.filter(v => v.startsWith('--only=')).map(v => v.slice(7))[0];
  const pt = (process.argv.find(v => v.startsWith('--part=')) || '--part=1/1').slice(7).split('/').map(Number), LIST = INJECT.filter(v => !ONLY || v[0].includes(ONLY)).filter((_, i) => i % pt[1] === pt[0] - 1);
  for (let i = 0; i < LIST.length; i += 2) await Promise.all(LIST.slice(i, i + 2).map(async v => { const r = await run(v), hit = r.filter(x => !x.ok).map(x => x.n), ok = hit.includes(v[4]); if (!ok) bad++; console.log((ok ? '✓ 検出 ' : '✗ 見逃し ') + v[0] + ' → ' + (hit.join(',') || 'なし')); }));
} else for (const r of await run(null)) { if (!r.ok) bad++; console.log(`${r.ok ? '✓' : '✗'} ${r.n} ${r.t}${r.ok ? '' : '  ' + r.d}`); }
await browser.close(); server.close(); console.log(bad ? `不合格 ${bad}件` : 'すべて合格'); process.exit(bad ? 1 : 0);
