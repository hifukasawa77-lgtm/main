/* 戦国風雲記の町（城下町・寺内町・門前町・港町）、関所、間者、温泉の湯気の検査。
   使い方: node scripts/verify-sengoku-towns.mjs  ／ 故障注入: --inject （わざと壊した版を検査が見つけられるか） */
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TO = '/assets/js/sengoku-towns.js', BO = '/assets/js/sengoku-bounty.js', HT = '/sengoku.html';
const INJECT = [
  ['湊が海を向かない', TO, 'return turnedTo[k]=best; }', 'return turnedTo[k]=(best+4)%8; }', 1], ['城下町と湊を150%から出す', TO, 'TOWN_PCT=270', 'TOWN_PCT=150', 1], ['印の湊の名札だけ先に出る', '/assets/js/sengoku-mapui.js', '||SengokuTowns.hides(scene,m)', '', 1],
  ['城下の町家だけ先に出る', '/assets/js/sengoku-hamlets.js', 'if (window.SengokuTowns.near(scene.cam.zoom)) for', 'for', 1], ['諏訪湖の形だけ動かして焼き忘れる', '/assets/js/sengoku-lakes.js', "'Lake Suwa',1110.7,499.2", "'Lake Suwa',1100.7,480.2", 1], ['湖の名を出さない', '/assets/js/sengoku-lakes.js', "ctx.fillText(o.ja,s.x,Y); n++;", '', 1],
  ['はじめからある湊だけ大きい', TO, "t.kind==='port'?SengokuBuild.PORT_W", "t.kind==='port'?(made(t)?7:15)", 1], ['湊が岸から離れる', TO, 'return made(t)?t:quayOf(t);', 'return t;', 1], ['敦賀が湖へ寄る', TO, 't.x,t.y,ship);', 't.x,t.y,[861,492]);', 1],
  ['三か月ごとの判定を外す', TO, "if (pay(st)) for", "if (true) for", 2],
  ['持ち主でなくプレイヤーへ払う', TO, "d=p.owner&&st.daimyo[p.owner]; if (!d||!d.alive)", "d=st.daimyo[me]; if (!d||!d.alive)", 2],
  ['関所があっても町の実入りが減らない', TO, "FLOW_TOWN=.6", "FLOW_TOWN=1", 3],
  ['関所があっても間者が捕まらない', TO, "gateAt(st,pid)?.75:besideGate", "gateAt(st,pid)?.15:besideGate", 4],
  ['関所の忍び避けを調略につながない', HT, "0.05, 0.82)*SengokuTowns.sneak(st,tid)", "0.05, 0.82)", 5],
  ['城の収入に往来を掛けない', HT, "*SengokuTowns.flow(st,pid))", ")", 3],
  ['城下町を城から離す', TO, 'return {x:h.x,y:h.y', 'return {x:h.x+30,y:h.y', 1],
  ['鍛冶町を描かない', TO, "drawArt(ctx,'smith',s.x,s.y,s.w);", '', 1],
  ['小田原城を山へ戻す', '/siro_ichi.csv', '北条,10,957,563', '北条,10,946,543', 1],
  ['湊の印を二重に描く', HT, "if (isMarkerDeleted(marker.id) || SengokuTowns.covers(marker.id) || SengokuTowns.hides(this,marker)) continue; // 町", "if (isMarkerDeleted(marker.id)) continue; // 町", 1],
  ['三国湊を船着きから離す', TO, "'Mikuni',2,886.5,440.5", "'Mikuni',2,876.7,447.1", 1],
  ['港町を山の中へ', TO, "'Kuwana',2,905,590", "'Kuwana',2,1006,500", 1],
  ['関所の絵の名を間違える', TO, "gate:'gate'", "gate:'gates'", 1],
  ['月の締めにつながない', HT, ", SengokuTowns.monthly(st,o=>this._isFoe(o))", "", 2],
  ['関所の代金を取らない', TO, "d.gold-=GATE_COST; p.gate=1", "p.gate=1", 3],
  ['葡萄を山へ戻す', BO, '9,1181.9,561.5,"kai"', '9,1234.6,556.2,"kai"', 6],
  ['特産品を150%から出す', BO, "FROM_PCT=250", "FROM_PCT=150", 6],
  ['湯気を描かない', HT, "SengokuBounty.steam(ctx, cx, cy, 17, this.t||0)", "0", 6],
  ['金山を光らせない', HT, "kind==='gold' && window.SengokuBounty", "kind==='x' && window.SengokuBounty", 6],
  ['鳶を地図につながない', HT, "SengokuBounty.kites(ctx, this)", "0", 6],
  ['農民を描かない', BO, "for (const m of CREW) worker", "for (const m of []) worker", 6],
  ['湯気を止める設定を無視', BO, "(prefers-reduced-motion: reduce)').matches) t=0", "(prefers-reduced-motion: reduce)').matches) t=t", 6],
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();

async function run(inj, reduce) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: reduce ? 'reduce' : 'no-preference' }), errs = [], res = []; p.on('pageerror', e => errs.push(e.message));
  if (inj) await p.route('**' + inj[1] + '*', async r => { const s = fs.readFileSync(path.join(ROOT, inj[1]), 'utf8'); if (s.split(inj[2]).length !== 2) throw new Error('注入の置換元が1つでない: ' + inj[0]); r.fulfill({ body: s.replace(inj[2], () => inj[3]), contentType: MIME[path.extname(inj[1])] }); });
  await p.goto(base + '/sengoku.html'); await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 90000 });
  const say = (n, ok, t, d = '') => res.push({ n, ok: !!ok, t, d });
  const part = async (n, fn) => { try { return await p.evaluate(fn); } catch (e) { say(n, false, '検査が途中で止まった', String(e.message).slice(0, 200)); return null; } };
  await p.evaluate(() => { window.fresh = () => { const st = buildGameState(1560, 'oda', 'normal'), s = new MapScene(st); game.changeScene(s); s._syncBgm = () => {}; s._save = () => {}; s.overlay = null; s.update = () => {}; st.uprisings = []; st.hearthQuiet = true; return s; }; });
  if (reduce) { const r = await part(6, () => { const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'), f = t => { x.clearRect(0, 0, 200, 200); SengokuBounty.steam(x, 100, 150, 40, t); return c.toDataURL(); }; return f(1) === f(2.3); }); say(6, r, '「動きを減らす」設定では湯気が止まる'); await p.close(); return res; }

  let r = await part(1, async () => {
    const Y = SengokuTowns, s = fresh(), st = s.state, o = {}, N = SENGOKU_NETWORK; const f = new Image(); f.src = 'assets/sengoku/map/terrain-field.webp'; await f.decode(); const c = document.createElement('canvas'); c.width = N.w; c.height = N.h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(f, 0, 0, N.w, N.h); const d = x.getImageData(0, 0, N.w, N.h).data, sdf = (a, b) => (d[(Math.round(b) * N.w + Math.round(a)) * 4] - 128) / 8;
    const want = { castle: '京 小田原 駿府 清洲 一乗谷 春日山 山口 府内 鹿児島', jinai: '石山本願寺 今井 富田林', monzen: '宇治・山田 坂本 長野', port: '堺 博多 桑名 大湊 小浜 敦賀 兵庫 尾道 鞆の浦 平戸 新潟湊 十三湊 三国湊 美保関湊' };
    o.miss = Object.entries(want).flatMap(([k, v]) => v.split(' ').filter(n => !Y.TOWNS.some(t => t.jp === n && t.kind === k))); o.pid = Y.TOWNS.filter(t => !st.provinces[t.pid] || !DATA.provById[t.pid]).map(t => t.jp).concat(Object.keys(Y.SITES).filter(k => !st.provinces[k])); o.uniq = new Set(Y.TOWNS.map(t => t.id)).size === Y.TOWNS.length;
    o.sea = Y.TOWNS.filter(t => sdf(t.x, t.y) < 1).concat(Object.values(Y.SITES).filter(t => sdf(t.x, t.y) < 1)).map(t => t.jp); o.dry = Y.TOWNS.filter(t => t.kind === 'port' && sdf(t.x, t.y) > 5.5).map(t => t.jp + sdf(t.x, t.y).toFixed(1));
    const all = Y.TOWNS.concat(SengokuBounty.GOODS); o.near = []; Y.TOWNS.forEach(a => all.forEach(b => { if (a !== b && Math.abs(a.x - b.x) < 9 && Math.abs(a.y - b.y) < 6) o.near.push(a.jp + '×' + b.jp); }));
    const q = s._mapPx(), look = (t, pct) => { s.cam.zoom = zoomFromPct(pct); s.cam.cx = q.x + t.x * q.k; s.cam.cy = q.y + t.y * q.k; s._clampCam(); return Y.whereTown(s, t); }, B = document.createElement('canvas'); B.width = W; B.height = H; const z = B.getContext('2d', { willReadFrequently: true });
    for (const k of Object.keys(Y.FILE)) for (let i = 0; i < 100 && !Y.photo(k, 100); i++) await new Promise(q => setTimeout(q, 50)); o.blank = []; o.tap = []; o.keep = []; o.apart = []; const paint = w => { const a = Math.round(w.w * .6), b = Math.round(w.w * .34), D = z.getImageData(Math.round(w.x - a / 2), Math.round(w.y - b / 2), a, b).data; let n = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 60) n++; return n / (a * b); };
    const screen = document.querySelector('canvas').getContext('2d'); for (const t of Y.TOWNS) { if (Y.rows(s, t)) { const h = SengokuHamlets.townOf(s, t.pid); look(h, 270); await new Promise(q => setTimeout(q, 0)); const at = v => s._worldToScreen(q.x + v[0] * q.k, q.y + v[1] * q.k); for (let i = 0; i < 100 && !SengokuHamlets.photo('machi', 400); i++) await new Promise(q => setTimeout(q, 50)); z.clearRect(0, 0, W, H); SengokuHamlets.drawMap(z, s); const no = h.h.filter(v => { const p = at(v); return z.getImageData(Math.round(p.x), Math.round(p.y - 3), 1, 1).data[3] < 200; }); if (h.h.length < 20 || no.length > 2) o.blank.push(t.jp + no.length); const e = Y.spotOf(s, t), c = s._castlePx(t.pid); if (Math.hypot(e.x - h.x, e.y - h.y) > .1 || Math.hypot(e.x - c[0], e.y - c[1]) > 16) o.apart.push(t.jp); let n = 0; for (const v of h.h) { const p = at(v); s.overlay = null; s._activateMapPoint(game, p.x, p.y, []); if (s.overlay && s.overlay.type === 'town' && s.overlay.o.town === t) n++; } if (n < h.h.length * .6) o.tap.push(t.jp + n + '/' + h.h.length); s.overlay = null; continue; } const w = look(t, 270); z.clearRect(0, 0, W, H); Y.drawMap(z, s); const ring = t.kind === 'castle'; if (ring ? paint({ x: w.x, y: w.y, w: w.w * 1.5 }) < .2 : paint(w) < .4) o.blank.push(t.jp); if (ring) { const d = (dx, dy) => { const D = z.getImageData(Math.round(w.x + dx * w.w - 4), Math.round(w.y + dy * w.w - 4), 8, 8).data; let n = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 200) n++; return n; }; if (d(0, -.02) > 8) o.keep.push(t.jp); const q = s._castlePx(t.pid); if (Math.hypot(q[0] - t.x, q[1] - t.y) > 8) o.apart.push(t.jp); } s.overlay = null; const P = !ring ? [[0, 0]] : [[-.3, .12], [.3, .12], [-.3, -.05], [.3, -.05], [.12, .24], [-.12, .24]]; for (const [a, b] of P) { s._activateMapPoint(game, w.x + a * w.w, w.y + b * w.w, []); if (s.overlay && s.overlay.type === 'town') break; s.overlay = null; } if (!s.overlay || s.overlay.type !== 'town' || s.overlay.o.town !== t) o.tap.push(t.jp); else s.draw(screen, game); s.overlay = null; }
    look(Y.TOWNS[0], 149); o.far = Y.drawMap(z, s) === 0; look(Y.byId.sakai, 270); let calls = 0; const od = Y.drawMap; Y.drawMap = (...a) => { calls++; return od(...a); }; s._drawMap(z); Y.drawMap = od; o.wired = calls === 1;
    const seen = []; const org = drawResourceMarker; drawResourceMarker = (c2, m) => { seen.push(m.id); }; for (const t of Y.TOWNS.filter(t => t.covers)) { look(t, 270); z.save(); s._camApply(z); s._drawCastleLayer(z); z.restore(); } drawResourceMarker = org; o.twice = Y.TOWNS.filter(t => t.covers && seen.includes(t.covers)).map(t => t.jp); o.others = seen.length > 0; o.n = Y.TOWNS.length; return o;
  });
  if (r) { const j = JSON.stringify(r); say(1, !r.miss.length && !r.pid.length && r.uniq, '頼まれた町がすべてあり、治める城が実在する', r.n + '町 ' + [...r.miss, ...r.pid].join()); say(1, !r.sea.length && !r.dry.length && !r.near.length, '町と関所は陸の上、港町は海沿いで、重ならない', [...r.sea, ...r.dry, ...r.near].join()); say(1, !r.apart.length && !r.blank.length && !r.tap.length && r.far && r.wired, '寄ると絵が出て、押すと窓が開く', j); say(1, !r.twice.length && r.others, '同じ湊を二重に描かない', r.twice.join()); }

  r = await part(1, async () => {
    const Y = SengokuTowns, s = fresh(), o = { off: [], art: [] }, q = s._mapPx(), N = SENGOKU_NETWORK, f = new Image(); f.src = 'assets/sengoku/map/terrain-field.webp'; await f.decode(); const c = document.createElement('canvas'); c.width = N.w; c.height = N.h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(f, 0, 0, N.w, N.h); const d = x.getImageData(0, 0, N.w, N.h).data, land = (a, b) => d[(Math.round(b) * N.w + Math.round(a)) * 4] >= 129;
    // 小田原城は海のそば、稲葉山城は木曽川の北
    const at = id => { const c = s._castlePx(Y.byId[id].pid); return { x: c[0], y: c[1] }; }, od = at('odawara'); o.shore = land(od.x, od.y); let sea = 99; for (let a = -14; a <= 14; a++) for (let b = -14; b <= 14; b++) if (!land(od.x + a, od.y + b)) sea = Math.min(sea, Math.hypot(a, b)); o.sea = sea;
    const g = at('inokuchi'), kiso = N.rivers.find(v => v.ja === '木曽川').p.reduce((m, v) => Math.abs(v[0] - g.x) < Math.abs(m[0] - g.x) ? v : m); o.north = kiso[1] - g.y;
    for (const t of Y.TOWNS) if (t.kind === 'castle') { const c = at(t.id), w = t.id === 'kyo' ? Y.spotOf(s, t) : { x: c.x + 2.85, y: c.y - 2.56 }; if (Math.hypot(w.x - t.x, w.y - t.y) > 1) o.off.push(t.jp); }
    // 鍛冶町: 国友と雑賀に写実の絵が出て、仮の線画は出ない
    for (let i = 0; i < 100 && !Y.artReady('smith'); i++) await new Promise(v => setTimeout(v, 50)); o.smiths = Y.smiths().length; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const z = cv.getContext('2d', { willReadFrequently: true });
    let line = 0; const di = drawResourceIcon; drawResourceIcon = (a, k, ...v) => { if (k === 'gunsmith') line++; return di(a, k, ...v); }; for (const m of Y.smiths()) { const p = Y.smithSpot(s, m); s.cam.zoom = zoomFromPct(300); s.cam.cx = q.x + p.x * q.k; s.cam.cy = q.y + p.y * q.k; s._clampCam(); z.clearRect(0, 0, W, H); Y.drawMap(z, s); const w = Y.where(s, p, 15), D = z.getImageData(Math.round(w.x - 80), Math.round(w.y - 40), 160, 80).data; let n = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 60) n++; if (n / (D.length / 4) < .3) o.art.push(m.nameJP); z.save(); s._camApply(z); s._drawCastleLayer(z); z.restore(); } drawResourceIcon = di; o.line = line; return o;
  });
  if (r) { const j = JSON.stringify(r); say(1, r.shore && r.sea < 9 && r.north > 2, '小田原城は海辺、稲葉山城は木曽川の北にある', j); say(1, !r.off.length, '城下町の控えの座標が、いまの城の位置と合う', j); say(1, r.smiths === 2 && !r.art.length && !r.line, '国友と雑賀は鍛冶町の絵で描かれる', j); }

  r = await part(1, async () => { // 湊の大きさは、施設の印の湊とそろえる。絵は船の着く側の波打ち際に置く
    const s = fresh(), Y = SengokuTowns, Q = SengokuBuild, o = { big: [], off: [], lake: [] }, k = s._mapPx(); s.cam.zoom = zoomFromPct(400); for (let i = 0; i < 100 && !ASSETS.img.mapLayerField; i++) await new Promise(q => setTimeout(q, 50));
    for (const t of Y.TOWNS.filter(v => v.kind === 'port')) { const w = Y.whereTown(s, t).w / (k.k * s.cam.zoom); if (Math.abs(w - 7) > .5) o.big.push(t.jp + w.toFixed(1)); const p = Y.spotOf(s, t), c = Q.coast(p.x, p.y); if (!(c >= 0 && c <= 1) || Math.hypot(p.x - t.x, p.y - t.y) > 8.1) o.off.push(t.jp + c.toFixed(1)); }
    { const p = Y.spotOf(s, Y.byId.tsuruga); if (p.y >= Y.byId.tsuruga.y) o.lake.push('敦賀' + p.y); /* 海は北、湖は南東 */ } return o;
  });
  if (r) say(1, !r.big.length && !r.off.length && !r.lake.length, 'どの湊も同じくらいの大きさで、海の側の岸に建つ', JSON.stringify(r));

  r = await part(1, async () => { // 湊は海の側を向き、城下町と湊は270%から出る。湖は焼いた水面と同じ所にある
    const s = fresh(), Y = SengokuTowns, Q = SengokuBuild, L = SengokuLakes.LIST, o = { back: [], n: 0, dry: [], road: [], names: 0 }, wait = f => new Promise(q => { let i = 0; const t = () => f() || i++ > 100 ? q() : setTimeout(t, 50); t(); }); await wait(() => ASSETS.img.mapLayerField);
    const H = [...Y.TOWNS.filter(t => t.kind === 'port'), ...RESOURCE_MARKERS.filter(m => Y.harbor(m) && !isMarkerDeleted(m.id) && !Y.covers(m.id)).map(m => ({ ...Y.harborTown(s, m), jp: m.nameJP }))]; o.n = H.length;
    const wet = (p, a) => { let n = 0; for (let r = 2; r <= 7; r++) if (Q.coast(p.x + Math.sin(a) * r, p.y + Math.cos(a) * r / 1.5) < 0) n++; return n; };
    for (const t of H) { const p = Y.spotOf(s, t), a = +Y.artOf(t).split('-')[1] * Math.PI / 4; if (!(wet(p, a) >= 3 && wet(p, a) >= wet(p, a + Math.PI))) o.back.push(t.jp + wet(p, a)); }
    const c = document.createElement('canvas'); c.width = W; c.height = H.length && 1080; const x = c.getContext('2d'), see = pct => { s.cam.zoom = zoomFromPct(pct); s._labels = null; const q = s._mapPx(), at = [1237.5, 334.4]; s.cam.cx = q.x + at[0] * q.k; s.cam.cy = q.y + at[1] * q.k; s._clampCam(); const hit = { port: 0, home: 0, label: 0 }, d = x.drawImage; const P = new Set(), M = new Set(); for (let i = 0; i < 8; i++) for (const w of [40, 80, 160, 300]) P.add(Y.photo('port-' + i, w)); for (const w of [20, 200, 600, 2000]) M.add(SengokuHamlets.photo('machi', w));
      x.drawImage = function (im, ...a) { if (P.has(im)) hit.port++; if (M.has(im)) hit.home++; return d.call(this, im, ...a); }; Y.drawMap(x, s); SengokuHamlets.drawMap(x, s); delete x.drawImage; x.save(); s._camApply(x); s._drawCastleLayer(x); x.restore(); hit.label = s._labels.labs.filter(l => l.kind === 'resource' && H.some(t => t.id === l.id)).length; hit.pick = !!Y.pick(s, ...(() => { const v = Y.whereTown(s, Y.byId.niigata); return [v.x, v.y]; })()); return hit; };
    await wait(() => SengokuHamlets.photo('machi', 900) && Y.photo('port-4', 100) && Y.photo('port-5', 100)); o.at150 = see(150); o.at269 = see(269); o.at270 = see(270);
    for (const l of L) { if (l.p ? !(Q.coast(l.x, l.y) < 0) || !l.p.every(p => Q.coast(p[0], p[1]) < 1.3) || l.p.filter(p => Q.coast(p[0], p[1]) > -1.3).length < l.p.length / 2 : !(Q.coast(l.x, l.y) < 0)) o.dry.push(l.ja); for (const r of SENGOKU_NETWORK.roads) if (r.p.some(p => SengokuLakes.dist(p[0], p[1], [l]) < .3)) o.road.push(l.ja + r.ja); }
    s.cam.zoom = zoomFromPct(400); const q = s._mapPx(); s.cam.cx = q.x + 1110 * q.k; s.cam.cy = q.y + 499 * q.k; s._clampCam(); o.names = SengokuLakes.names(x, s); return o;
  });
  if (r) { const j = JSON.stringify(r), none = v => !v.port && !v.home && !v.label && !v.pick; say(1, r.n >= 25 && !r.back.length, 'すべての湊が海の側を向く', j); say(1, none(r.at150) && none(r.at269) && r.at270.port && r.at270.home && r.at270.label && r.at270.pick, '城下町と湊は、名札も押せる所も拡大率270%から出る', j); say(1, !r.dry.length && !r.road.length && r.names >= 1, '湖は焼いた水面と同じ所にあり、街道に掛からず、名が出る', j); }

  r = await part(1, () => { // 港町の絵と、船の止まる所
    const L = SENGOKU_NETWORK.sea[0], want = '十三湊 新潟湊 三国湊 敦賀 小浜 美保関湊 博多 平戸 鞆の浦 兵庫'.split(' '), o = { far: [], twice: [] }; for (const n of want) { const t = SengokuTowns.TOWNS.find(v => v.jp === n && v.kind === 'port'); let m = [99]; for (const q of L.ports) { const c = L.p[q[1]], d = Math.hypot(c[0] - t.x, c[1] - t.y); if (d < m[0]) m = [d, q]; } if (m[0] > 7) o.far.push(n + m[0].toFixed(1)); else if (!m[1][2]) o.twice.push(n); } return o;
  });
  if (r) say(1, !r.far.length && !r.twice.length, '船は港町の絵の目の前に止まり、湊の印と名が二重に出ない', JSON.stringify(r));

  r = await part(1, async () => {
    const Y = SengokuTowns, o = { miss: [], flat: [] }, c = document.createElement('canvas'); c.width = 600; c.height = 440; const x = c.getContext('2d', { willReadFrequently: true });
    for (const k of Object.keys(Y.FILE)) { for (let i = 0; i < 100 && !Y.photo(k, 300); i++) await new Promise(q => setTimeout(q, 50)); if (!Y.photo(k, 300)) { o.miss.push(k); continue; } const used = []; const f = x.drawImage; x.drawImage = function (im, ...a) { used.push(im); return f.call(this, im, ...a); }; x.clearRect(0, 0, 600, 440); Y.drawArt(x, k, 300, 220, 560); delete x.drawImage; if (!used.includes(Y.photo(k, 560))) o.miss.push(k + '(別の絵)');
      const D = x.getImageData(0, 0, 600, 440).data; let soft = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 12 && D[i] < 200) soft++; if (soft < 9000) o.flat.push(k + soft); }
    o.kinds = Y.TOWNS.every(t => Y.FILE[Y.artOf(t)]); const im = new Image(); im.src = 'assets/sengoku/map/terrain-relief.webp'; await im.decode(); o.relief = im.naturalWidth === 3344; return o;
  });
  if (r) { const j = JSON.stringify(r); say(1, !r.miss.length && !r.flat.length && r.kinds, '町と関所は切り抜きの写実画で描かれ、縁が地表へ溶けている', j); say(1, r.relief, '山の起伏の素材が届く', j); }

  r = await part(2, () => {
    const Y = SengokuTowns, s = fresh(), st = s.state, o = {}, me = st.playerDaimyo, foe = Object.keys(st.daimyo).find(k => k !== me && st.daimyo[k].alive), quiet = () => false; Object.values(st.provinces).forEach(p => { p.owner = null; });
    o.kinds = {}; for (const t of [Y.byId.kiyosu, Y.byId.ishiyama, Y.byId.nagano, Y.byId.sakai]) for (const who of [me, foe]) { const P = st.provinces[t.pid]; P.owner = who; P.minchu = 50; P.development = 50; st.daimyo[who].gold = 100; st.daimyo[who].rice = 10; const snap = () => [st.daimyo[who].gold, st.daimyo[who].rice, P.soldiers, P.minchu, P.development], b = snap(); st.month = 4; Y.monthly(st, quiet); const idle = snap().join() === b.join(); st.month = 6; const log = Y.monthly(st, quiet), a = snap().map((v, i) => +(v - b[i]).toFixed(1)); const k = { castle: 4, jinai: 2, monzen: 3, port: 1 }[t.kind]; o.kinds[t.kind + (who === me ? '自' : '他')] = idle && a[0] > 0 && a[k] > 0 && (who === me) === log.some(l => l.includes(t.jp)); P.owner = null; }
    Y.TOWNS.forEach(t => { st.provinces[t.pid].owner = me; }); st.month = 3; o.many = Y.monthly(st, quiet).filter(l => l.startsWith('【町】')).length === 1; o.next = [1, 3, 11, 12].map(m => Y.nextPay({ month: m })).join() === '3,6,12,3';
    let n = 0; const om = Y.monthly; const s2 = fresh(); Y.monthly = (...a) => { n++; return om(...a); }; try { const f = Object.getOwnPropertyNames(MapScene.prototype).find(k => k !== 'constructor' && /SengokuBounty\.monthly/.test(MapScene.prototype[k])); o.fn = f; s2[f](game); } catch (e) { o.err = e.message; } Y.monthly = om; o.wired = n === 1; return o;
  });
  if (r) { const j = JSON.stringify(r); say(2, Object.values(r.kinds).every(Boolean), '三か月ごとに、治める城の主へ種類に合った実入りが入る（他家も同じ）', j); say(2, r.many && r.next, '町が多いときは知らせを一行にまとめる', j); say(2, r.wired, '月の締めにつながっている', j); }

  r = await part(3, () => {
    const Y = SengokuTowns, s = fresh(), st = s.state, o = {}, me = st.playerDaimyo, D = st.daimyo[me], t = Y.byId.kiyosu, P = st.provinces.owari; P.owner = me; D.gold = 1000; const y0 = Y.yieldOf(st, t).gold;
    o.site = Y.gateAt(st, 'sagami') && !Y.gateAt(st, 'owari'); o.built = Y.setGate(st, 'owari') === 'built' && D.gold === 850 && Y.gateAt(st, 'owari'); o.lock = Y.setGate(st, 'owari') === null; o.cut = Y.yieldOf(st, t).gold < y0 * .7; P.gateUntil = 0; o.close = Y.setGate(st, 'owari') === 'closed' && Y.yieldOf(st, t).gold === y0 && D.gold === 850; st.turn += 9; o.open = Y.setGate(st, 'owari') === 'opened' && D.gold === 850;
    P.minchu = 50; st.month = 4; Y.monthly(st, () => false); o.minchu = P.minchu === 49; const foe = Object.keys(st.provinces).find(k => st.provinces[k].owner && st.provinces[k].owner !== me); o.theirs = Y.setGate(st, foe) === null; const far = Object.keys(st.provinces).find(k => !Y.built(st, k)); st.provinces[far].owner = me; D.gold = 10; o.poor = Y.setGate(st, far) === null;
    const nb = neighborsOf('owari').find(n => st.provinces[n]); st.provinces[nb].owner = me; delete st.provinces[nb].gate; o.near = Y.besideGate(st, nb);
    const f = Object.getOwnPropertyNames(MapScene.prototype).find(k => k !== 'constructor' && /SengokuBounty\.monthly/.test(MapScene.prototype[k])), of = Y.flow, gain = v => { const q = fresh(); q.state.month = 4; q.state.turn = 1; Object.values(q.state.provinces).forEach(p => { p.gate = 0; }); if (v) q.state.provinces.owari.gate = 1; srand = () => .999; const g = q.state.daimyo[me].gold; q._runTurn(game); return q.state.daimyo[me].gold - g; }, keep = srand; const g0 = gain(false); Y.flow = (z, id) => z.provinces[id].owner === me ? 0 : 1; const g1 = gain(false); Y.flow = of; srand = keep; const fz = fresh(); fz.state.provinces.owari.gate = 1; o.g = [g0, g1, of(fz.state, 'owari')]; o.income = g1 < g0 * .9 - 1 && of(fz.state, 'owari') < 1; // 往来が0なら月の実入りも大きく落ちる＝収入の式につながっている
    const bon = v => { st.provinces.owari.gate = v; return diplomaticAttackBonus(st, foe && st.provinces[foe].owner, 'owari'); }; o.guard = bon(0) - bon(1) > .05; const old = JSON.parse(JSON.stringify(st)); Object.values(old.provinces).forEach(p => { delete p.gate; delete p.gateUntil; }); o.old = Array.isArray(Y.monthly(old, () => false)); return o;
  });
  if (r) { const j = JSON.stringify(r); say(3, r.site && r.built && r.lock && r.close && r.open && r.theirs && r.poor, '関所は自家の城に築け、開け閉めは三か月おき', j); say(3, r.cut && r.minchu && r.near && r.income, '人の往来が減り、町の実入り・城の収入・民忠が下がる', j); say(3, r.guard && r.old, '攻め手の勢いをそぎ、古い記録でも動く', j); }

  r = await part(4, () => {
    const Y = SengokuTowns, o = {}, keep = srand, go = (gate, n) => { let got = 0, bad = 0, cost = 0; for (let i = 0; i < n; i++) { const s = window.__s || (window.__s = fresh()), st = s.state, me = st.playerDaimyo, D = st.daimyo[me]; Object.values(st.provinces).forEach(p => { p.gate = 0; if (p.owner === me) p.gate = gate ? 1 : 0; }); st.turn = 10; D.gold = 1000; D.rice = 100; D.prestige = 5; let first = true, k = i; srand = () => { if (first) { first = false; return 0; } k = (k * 16807 + 11) % 2147483647; return (k % 9973) / 9973; }; const l = Y.spies(st, () => true); if (l.some(v => v.startsWith('【関所】'))) got++; if (l.some(v => v.startsWith('【間者】'))) { bad++; if (D.gold < 840 || D.rice < 69) cost++; } } srand = keep; return { got, bad, cost }; };
    o.on = go(true, 400); o.off = go(false, 400); const s = window.__s, st = s.state; srand = () => 0; st.turn = 2; o.early = !Y.spies(st, () => true).length; st.turn = 10; o.peace = !Y.spies(st, () => false).length; srand = () => .5; o.rare = !Y.spies(st, () => true).length; srand = keep; return o;
  });
  if (r) { const j = JSON.stringify(r); say(4, r.on.got > 260 && r.off.got < 110 && r.off.bad > 250, '関所があれば間者を取り押さえやすい', j); say(4, !r.on.cost && !r.off.cost && r.early && r.peace && r.rare, '間者は開始直後と味方からは来ず、被害に上限がある', j); }

  r = await part(5, () => {
    const Y = SengokuTowns, s = fresh(), st = s.state, o = {}, keep = srand, me = st.playerDaimyo, tid = neighborsOf('owari').find(n => st.provinces[n] && st.provinces[n].owner && st.provinces[n].owner !== me && st.provinces[n].generals.some(g => st.generals[g].alive)); o.tid = tid;
    const ploy = (gate, roll) => { const q = fresh(), z = q.state; Object.values(z.provinces).forEach(p => { p.gate = 0; }); z.provinces[tid].gate = gate; z.daimyo[me].gold = 5000; z.provinces[tid].generals.forEach(g => { z.generals[g].loyalty = 60; }); q.ploy = { srcId: 'owari', targetId: tid, targets: [tid] }; const n = z.provinces[tid].generals.length; srand = () => roll; q._execPloy(game, 'defect'); srand = keep; return z.provinces[tid].generals.length < n; };
    const edge = g => { let hi = 0; for (let i = 1; i < 100; i++) if (ploy(g, i / 100)) hi = i; return hi; }; o.free = edge(0); o.shut = edge(1); st.provinces[tid].gate = 0; o.a = Y.sneak(st, tid); st.provinces[tid].gate = 1; o.b = Y.sneak(st, tid); return o;
  });
  if (r) say(5, r.free > 0 && r.shut < r.free * .7 && r.b < r.a, '関所のある城へは、こちらの忍びや調略も通りにくい', JSON.stringify(r));

  r = await part(6, async () => {
    const Y = SengokuBounty, s = fresh(), o = {}, g = Y.GOODS.find(v => v.id === 'budo'), k = s._castlePx('kai'), q = s._mapPx(); o.basin = g.pid === 'kai' && Math.hypot(g.x - k[0], g.y - k[1]) < 26; const m = document.createElement('canvas'); m.width = 1672; m.height = 941; const x = m.getContext('2d', { willReadFrequently: true }); x.drawImage(ASSETS.img.map, 0, 0, 1672, 941); const L = (a, b) => { const D = x.getImageData(Math.round(a) - 4, Math.round(b) - 2, 9, 5).data; let n = 0; for (let i = 0; i < D.length; i += 4) n += D[i] * .4 + D[i + 1] * .6; return n / D.length * 4; }; o.lum = Math.round(L(g.x, g.y)); o.flat = o.lum > 110;
    s.cam.cx = q.x + g.x * q.k; s.cam.cy = q.y + g.y * q.k; const n = pct => { s.cam.zoom = zoomFromPct(pct); return Y.drawMap(x, s); }; o.zoom = [n(200), n(249), n(250)]; o.size = Y.SIZE;
    const org = Y.steam, hits = []; Y.steam = (c, a, b, w, t) => { hits.push(t); return org(c, a, b, w, t); }; const on = RESOURCE_MARKERS.find(v => v.id === 'kusatsu_onsen'), pt = resourceMarkerPoint(on); s.cam.zoom = zoomFromPct(250); s.cam.cx = pt[0]; s.cam.cy = pt[1]; s._clampCam(); s.t = 3; x.save(); s._camApply(x); s._drawCastleLayer(x); x.restore(); Y.steam = org; o.hits = hits.length;
    const c = document.createElement('canvas'); c.width = c.height = 200; const z = c.getContext('2d'), f = t => { z.clearRect(0, 0, 200, 200); org(z, 100, 150, 40, t); return c.toDataURL(); }; o.moves = f(1) !== f(1.4);
    // 金山の光（銀山・銅山は光らない）、空の鳶、畑で働く人
    const lit = []; const og = Y.gleam; Y.gleam = (...a) => { lit.push(1); return og(...a); }; const at = id => { const v = resourceMarkerPoint(RESOURCE_MARKERS.find(w => w.id === id)), n0 = lit.length; s.cam.zoom = zoomFromPct(300); s.cam.cx = v[0]; s.cam.cy = v[1]; s._clampCam(); x.save(); s._camApply(x); s._drawCastleLayer(x); x.restore(); return lit.length - n0; }; o.gold = at('kurokawa_gold_mine'); o.silver = at('ikuno_silver_mine'); Y.gleam = og;
    const yellow = t => { z.clearRect(0, 0, 200, 200); og(z, 100, 100, 40, t); const D = z.getImageData(100, 100, 1, 1).data; return D[0] > D[2] + 60 && D[3] > 100; }; o.yellow = yellow(1);
    o.kites = []; o.fly = []; const B = document.createElement('canvas'); B.width = W; B.height = H; const b = B.getContext('2d', { willReadFrequently: true }); for (const pct of [100, 150, 250, 325]) { let n = 0; for (const [a, c2] of [[900, 560], [1160, 500], [300, 640], [1400, 300]]) { s.cam.zoom = zoomFromPct(pct); s.cam.cx = q.x + a * q.k; s.cam.cy = q.y + c2 * q.k; s._clampCam(); b.clearRect(0, 0, W, H); s.t = 5; const k2 = Y.kites(b, s); n += k2; if (k2 && !o.fly.length) { const p1 = B.toDataURL(); s.t = 6; b.clearRect(0, 0, W, H); Y.kites(b, s); o.fly.push(p1 !== B.toDataURL()); } } o.kites.push(n); }
    let kc = 0; const ok2 = Y.kites; Y.kites = (...a) => { kc++; return ok2(...a); }; s._drawMap(b); Y.kites = ok2; o.kiteWired = kc === 1;
    for (let i = 0; i < 100 && !Y.sprite('grape'); i++) await new Promise(q => setTimeout(q, 50)); o.crew = Y.CREW.length >= 3 ? [] : ['人が少ない']; const fa = t => { b.clearRect(0, 0, W, H); Y.drawArt(b, 'grape', 300, 300, 400, t, false); return B.toDataURL(); }; o.work = fa(1) !== fa(1.5); return o;
  });
  if (r) { const j = JSON.stringify(r); say(6, r.basin && r.flat, '甲州葡萄は甲府盆地の平地にある', j); say(6, r.zoom[0] === 0 && r.zoom[1] === 0 && r.zoom[2] > 0 && r.size <= 16, '特産品の畑は小さく、拡大率250%から見える', j); say(6, r.gold > 0 && !r.silver && r.yellow, '金山だけが金色に光る', j); say(6, r.kites.every(n => n > 0) && r.fly[0] && r.kiteWired, '空を鳶が飛ぶ', j); say(6, !r.crew.length && r.work, '特産物の畑で農民が働いている', j); say(6, r.hits > 0 && r.moves, '温泉地から湯気が立ち、ゆらぐ', j); }
  say(9, !errs.length, 'ページのエラーが無い', errs.join(' / ')); await p.close(); return res;
}
let bad = 0;
const only = process.argv[process.argv.indexOf('--inject') + 1], LIST = INJECT.filter(v => !only || !process.argv.includes('--inject') || v[0].includes(only));
if (process.argv.includes('--inject')) {
  for (let i = 0; i < LIST.length; i += 3) await Promise.all(LIST.slice(i, i + 3).map(async v => { const r = await run(v, v[0].includes('止める設定')), hit = r.filter(x => !x.ok).map(x => x.n); const ok = hit.includes(v[5 - 1]); if (!ok) bad++; console.log((ok ? '✓ 検出 ' : '✗ 見逃し ') + v[0] + ' → ' + (hit.join(',') || 'なし')); }));
} else for (const r of [...await run(null), ...await run(null, true)]) { if (!r.ok) bad++; console.log(`${r.ok ? '✓' : '✗'} ${r.n} ${r.t}${r.ok ? '' : '  ' + r.d}`); }
await browser.close(); server.close(); console.log(bad ? `不合格 ${bad}件` : 'すべて合格'); process.exit(bad ? 1 : 0);
