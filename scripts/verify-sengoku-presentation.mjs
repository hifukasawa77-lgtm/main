#!/usr/bin/env node
/*
 * verify-sengoku-presentation.mjs — 戦国風雲記の「見た目と音」が黙って壊れていないかを機械検査する
 *
 * 音が無音になる・地図が元のぼけた絵へ戻る・川や街道が引かれない・動く絵巻が止まったまま、は
 * どれも例外もエラーも出ない（GPUが使えない端末では旧来の絵へ静かに戻る設計のため、なおさら気づかない）。
 *
 * 検査:
 *   1. 日本地図: 拡大したとき、旧来の一枚絵の引き伸ばしより細部が描かれている
 *   2. 川と街道: 主な川・街道がデータにあり、実際に画面へ引かれ、川の色が水色に寄っていない
 *   3. 曲: 全曲が実際に鳴る（出力の波形を測る）。場面と季節で曲が替わる
 *   4. 効果音: 全種類が実際に鳴る
 *   5. 合戦: 突撃・鉄砲・弓・斬り合いで、それぞれの効果音が呼ばれ、画面に演出が出る
 *   6. 動く絵巻: 絵が動き続ける／押すと飛ばせる／もう一度見られる／「動きを減らす」では流さない／保存に混ざらない
 *   7. 献策: 兵糧・忠誠・守将の不在に気づく。在番の割り振りで人が消えたり増えたりしない
 *   9. 地理: 湊・水軍・漁村は海沿い、ほかの拠点と城は陸の上。建物に川が重ならない。街道と川が海をまたがない。
 *      端末に残った古い拠点の座標は捨て、自分で動かした座標は残す
 *   8. 例外0件（pageerror＋engine.errors）
 *
 * 使い方: node scripts/verify-sengoku-presentation.mjs [--inject [故障名の一部]]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };
const GL = 'assets/js/sengoku-map-gl.js', NET = 'assets/js/sengoku-map-network.js', AU = 'assets/js/sengoku-audio.js', FX = 'assets/js/sengoku-battle-fx.js', CI = 'assets/js/sengoku-cinema.js', HT = 'sengoku.html';

// 故障の注入: [名前, ファイル, 置換元, 置換後, 落ちるべき検査番号]
const FAULTS = [
  ['地図の描き足しが動かない', GL, "cv.getContext('webgl',", "cv.getContext('webgl-x',", 1],
  ['川と街道のデータが届かない', NET, 'window.SENGOKU_NETWORK=', 'window.SENGOKU_NETWORK_X=', 2],
  ['川が水色に戻る', HT, '#355a56', '#38bdf8', 2],
  ['川が海へ突き出す', HT, 'window.SengokuMapGL.drawSea(ctx);', ';', 2],
  ['湊が山奥にある', HT, /sakata_port:\[\d+,\d+\], hakata/, 'sakata_port:[1632,458], hakata', 9],
  ['拠点が海の上にある', HT, /chihaya_kouzan:\[915,914\],/, 'chihaya_kouzan:[1019,979],', 9],
  ['建物が川の中にある', HT, /yahiko_jinja:\[1434,568\]/, 'yahiko_jinja:[1420,560]', 9],
  ['街道が海をまたぐ', NET, '"roads":[', '"roads":[{"ja":"偽街道","en":"x","k":1,"p":[[1437,60],[1500,42]]},', 9],
  ['古い座標が端末に残り続ける', HT, 'dropStaleMarkerPositions();\nfunction', 'function', 9],
  ['1曲だけ無音', AU, '_play(s,t,sp){', '_play(s,t,sp){ if (this._playing===\'event\') return;', 3],
  ['冬の曲に替わらない', HT, "? 'mapWinter' : 'map'", "? 'map' : 'map'", 3],
  ['鉄砲の音だけ無音', AU, 'gun(t,v,d,n){', 'gun(t,v,d,n){ return;', 4],
  ['突撃の音が呼ばれない', FX, "'charge'", "'chargeX'", 5],
  ['絵巻が動かない', CI, 'this.t+=Math.min(dt,.1);', '', 6],
  ['絵巻を飛ばせない', CI, 'skip(){ this.playing=false; }', 'skip(){}', 6],
  ['動きを減らす設定を無視する', CI, 'this.playing=!calm()', 'this.playing=true', 6],
  ['割り振りで家臣が2つの城に載る', HT, 'if (i<0) return; a.splice(i,1); st.provinces[m.to]', 'if (i<0) return; st.provinces[m.to]', 7],
  ['忠誠の低い家臣に気づかない', HT, '(st.generals[g].loyalty??60)<50', '(st.generals[g].loyalty??60)<-1', 7],
];

function serve(fault) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
      if (rel === 'favicon.ico') { res.writeHead(204); res.end(); return; }
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      if (fault && rel === fault[1]) {
        const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), out = typeof fault[2] === 'string' ? src.split(fault[2]).join(fault[3]) : src.replace(fault[2], fault[3]);
        if (out === src) { console.log(`  ✗ 注入できない（置換元が見つからない）: ${fault[0]}`); process.exitCode = 1; }
        res.end(out); return;
      }
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}
async function launch() {
  const args = ['--autoplay-policy=no-user-gesture-required', '--mute-audio'];
  const cands = [process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }, {}, { channel: 'chrome' }, { channel: 'msedge' }].filter(Boolean);
  let err; for (const o of cands) { try { return await chromium.launch({ ...o, args }); } catch (e) { err = e; } }
  throw err;
}
const RIVERS = ['利根川', '信濃川', '北上川', '最上川', '木曽川', '淀川', '吉野川', '筑後川', '阿武隈川', '天竜川'];
const ROADS = ['東海道', '中山道', '奥州街道', '北国街道', '山陽道', '甲州街道'];

async function run(browser, fault, quiet, only) {
  const server = await serve(fault), failed = new Set(), errs = [], want = n => !only || only === n;
  const say = (n, ok, text, detail) => { if (!ok) { failed.add(n); if (quiet) console.log('      ' + n + '. ' + text + '（' + String(detail || '').slice(0, 160) + '）'); } if (!quiet) console.log(`${ok ? '  ✓' : '  ✗'} ${n}. ${text}${detail ? '（' + detail + '）' : ''}`); };
  const open = async (opt = {}, init) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opt }), p = await ctx.newPage(); if (init) await p.addInitScript(init);
    p.on('pageerror', e => errs.push(String(e.message)));
    await p.goto(`http://127.0.0.1:${server.address().port}/sengoku.html`);
    await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 120000 });
    await p.evaluate(() => { window.__map = (y = 1560, m = 5) => { const st = buildGameState(y, 'date', 'normal'); st.month = m; const s = new MapScene(st); game.changeScene(s); s.overlay = null; return s; }; });
    return p;
  };
  const done = async p => { errs.push(...await p.evaluate(() => (game.errors || (game.engine && game.engine.errors) || []).map(e => String(e.key || e)))); await p.context().close(); };

  const jobs = [];
  if (want(1) || want(2)) jobs.push((async () => {
    const p = await open();
    await p.evaluate(() => { const s = __map(), q = provinceScreenPoint(DATA.provById['dewa']); s.cam.cx = q[0]; s.cam.cy = q[1]; s.cam.zoom = 9; s._clampCam(); });
    await p.waitForFunction(() => game.scene.mapImageReady ? game.scene.mapImageReady() : true, null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2500);
    const r = await p.evaluate(async () => {
      const s = game.scene, wait = ms => new Promise(r => setTimeout(r, ms)), cv = document.querySelector('canvas');
      const c = document.createElement('canvas'); c.width = 700; c.height = 420; const x = c.getContext('2d', { willReadFrequently: true });
      const grab = () => { x.drawImage(cv, cv.width * .30, cv.height * .25, 700, 420, 0, 0, 700, 420); return x.getImageData(0, 0, 700, 420).data; };
      const fine = d => { let t = 0; for (let i = 0; i < d.length - 8; i += 4) t += Math.abs(d[i + 1] - d[i + 5]); return t / (d.length / 4); };
      s._drawRivers = s._drawRivers.bind(s); s._drawRealRoads = s._drawRealRoads.bind(s);
      s._networkNames = () => {}; await wait(250); const on = grab(), sharp = fine(on), river = s._drawRivers, road = s._drawRealRoads;
      s._drawRealRoads = () => {}; await wait(250); const noRoad = grab(); s._drawRivers = () => {}; await wait(250); const none = grab(); s._drawRivers = river; s._drawRealRoads = road;
      const diff = (a, b) => { let n = 0, R = 0, G = 0, B = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) { n++; R += a[i]; G += a[i + 1]; B += a[i + 2]; } return { n, r: R / n, g: G / n, b: B / n }; };
      const N = window.SENGOKU_NETWORK || { rivers: [], roads: [] };
      // 河口: 海の上に川の線が残っていないか（利根川・信濃川・木曽川など6か所の河口を大きく映す）
      let spill = 0, seen = 0; const G = window.SengokuMapGL, L = s._networkLayer();
      if (G && G.ready && G.sea) for (const name of ['利根川', '信濃川', '木曽川', '最上川', '吉野川', '筑後川']) {
        const v = L.rivers.find(q => q.o.ja === name); if (!v) continue; const end = v.pts[v.pts.length - 1]; s.cam.cx = end[0]; s.cam.cy = end[1]; s.cam.zoom = 12; s._clampCam(); await wait(450);
        const with1 = grab(); s._drawRivers = () => {}; await wait(120); const w0 = grab(); s._drawRivers = river;
        const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height; const mx = m.getContext('2d'); G.drawSea(mx); x.clearRect(0, 0, 700, 420); x.drawImage(m, cv.width * .30, cv.height * .25, 700, 420, 0, 0, 700, 420); const sea = x.getImageData(0, 0, 700, 420).data;
        for (let i = 0; i < sea.length; i += 4) if (sea[i + 3] > 250) { seen++; if (Math.abs(with1[i] - w0[i]) + Math.abs(with1[i + 1] - w0[i + 1]) + Math.abs(with1[i + 2] - w0[i + 2]) > 40) spill++; }
      }
      return { spill, seen, sharp, road: diff(on, noRoad), river: diff(noRoad, none), rivers: N.rivers.map(v => v.ja), roads: N.roads.map(v => v.ja) };
    });
    say(1, r.sharp > 5, '拡大した日本地図に細部が描かれている', '細かさ ' + r.sharp.toFixed(1));
    const miss = RIVERS.filter(n => !r.rivers.some(v => v.includes(n))).concat(ROADS.filter(n => !r.roads.some(v => v.includes(n))));
    say(2, !miss.length && r.river.n > 800 && r.road.n > 400, '実在の川と街道が引かれている', miss.length ? '無い: ' + miss.join('・') : `川${r.rivers.length}本・街道${r.roads.length}本`);
    say(2, r.river.n > 0 && r.river.b - r.river.r < 70 && r.river.b < 170, '川の色が水色に寄っていない', `平均 ${[r.river.r, r.river.g, r.river.b].map(v => Math.round(v)).join(',')}`);
    say(2, r.seen > 20000 && r.spill < r.seen * .0005, '川が海へ突き出していない', `海の画素 ${r.seen} のうち ${r.spill}`);
    await done(p);
  })());
  if (want(3)) jobs.push((async () => {
    const p = await open(); await p.evaluate(() => { __map(); });
    const r = await p.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)); BGM.setMode('all'); BGM.ensure(); BGM.start(); const out = {}, scene = game.scene; scene._syncBgm = () => {};
      for (const m of Object.keys(BGM.songs)) { BGM.setMood(m); await wait(2400); /* 前の曲の残響が消えるまで待つ */ let k = 0; for (let i = 0; i < 45; i++) { k = Math.max(k, BGM.peak()); await wait(40); } out[m] = k; }
      delete scene._syncBgm; const mood = async (mo, ov) => { scene.state.month = mo; scene.overlay = ov; await wait(200); return BGM.mood; };
      const ev = { type: 'historicalEvent', event: ALL_GAME_EVENT_DEFS.find(e => e.id === 'honnoji') };
      return { out, moods: [await mood(5, null), await mood(1, null), await mood(5, ev)] };
    });
    const quietSongs = Object.entries(r.out).filter(([, v]) => !(v > .06 && v < 1)).map(([k, v]) => k + '=' + v.toFixed(3));
    say(3, Object.keys(r.out).length >= 8 && !quietSongs.length, '全曲が実際に鳴る', quietSongs.length ? quietSongs.join(' ') : Object.entries(r.out).map(([k, v]) => k + ' ' + v.toFixed(2)).join(' '));
    say(3, r.moods.join() === 'map,mapWinter,event', '季節と出来事で曲が替わる', r.moods.join('→'));
    await done(p);
  })());
  if (want(4)) jobs.push((async () => {
    const p = await open();
    const r = await p.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)); BGM.ensure(); BGM.setMode('sfx'); await wait(700); const out = {}, floor = BGM.peak();
      for (const n of SFX.names) { const ok = SFX.play(n); let k = 0; for (let i = 0; i < 14; i++) { await wait(40); k = Math.max(k, BGM.peak()); } out[n] = ok ? k : -1; for (let i = 0; i < 60 && BGM.peak() > .004; i++) await wait(50); }
      return { out, floor };
    });
    const bad = Object.entries(r.out).filter(([, v]) => !(v > .015)).map(([k, v]) => k + '=' + v.toFixed(3));
    say(4, r.floor < .004 && Object.keys(r.out).length >= 25 && !bad.length, `効果音${Object.keys(r.out).length}種が実際に鳴る`, bad.length ? bad.join(' ') : '小さい順 ' + Object.entries(r.out).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([k, v]) => k + ' ' + v.toFixed(3)).join(' '));
    await done(p);
  })());
  if (want(5)) jobs.push((async () => {
    const p = await open();
    await p.evaluate(() => { const m = __map(), st = m.state, c = m._buildBattleContext('mutsu', 'dewa', 2500, st.provinces.mutsu.generals.slice(0, 5)); c.battleType = 'field'; st.pendingBattle = c; game.changeScene(new BattleScene(st)); });
    await p.waitForTimeout(2500);
    const r = await p.evaluate(async () => {
      const s = game.scene, wait = ms => new Promise(r => setTimeout(r, ms)), A = s.stacks.filter(x => x.side === 'atk'), D = s.stacks.filter(x => x.side === 'def'), out = {};
      A.forEach((a, i) => { a.col = 5 + i * 2; a.row = 9; }); D.forEach((b, i) => { b.col = 5 + i * 2; b.row = 8; b.soldiers = 3000; });
      for (const [type, flag] of [['cavalry', '_chargeReady'], ['gun', ''], ['bow', ''], ['spear', '']]) { const a = A[0]; a.type = type; a.soldiers = 2000; ['_chargeReady', '_fireArrowReady', '_threeVolleyReady'].forEach(k => a[k] = false); if (flag) a[flag] = true; a.row = type === 'bow' ? 10 : 9; /* 弓は離れて射る。隣なら斬り合いになる */ const n = SFX.log.length; s._resolveMelee(a, D[0]); out[type] = SFX.log.slice(n); out[type + 'Fx'] = (s._battleFx || {}).count || 0; await wait(700); }
      return out;
    });
    const has = (k, ...n) => r[k].some(v => n.includes(v));
    say(5, has('cavalry', 'charge') && has('gun', 'gun') && has('bow', 'bow') && has('spear', 'spear', 'melee') && r.spearFx > r.cavalryFx, '突撃・鉄砲・弓・斬り合いを鳴らし分ける', ['cavalry', 'gun', 'bow', 'spear'].map(k => k + ':' + r[k].join('+')).join(' '));
    await done(p);
  })());
  if (want(6)) jobs.push((async () => {
    const p = await open(); await p.evaluate(() => { __map(); });
    const show = id => p.evaluate(id => { game.scene.overlay = { type: 'historicalEvent', event: ALL_GAME_EVENT_DEFS.find(e => e.id === id) }; }, id);
    const frame = () => p.evaluate(() => { const c = document.createElement('canvas'); c.width = 160; c.height = 90; const x = c.getContext('2d'); x.drawImage(document.querySelector('canvas'), 0, 0, 160, 90); return Array.from(x.getImageData(0, 12, 160, 66).data); });
    const gap = (a, b) => a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0) / a.length;
    await show('honnoji'); await p.waitForTimeout(1500); const f1 = await frame(); await p.waitForTimeout(900); const f2 = await frame();
    const live = await p.evaluate(() => game.scene._cinema().playing);
    say(6, live && gap(f1, f2) > 2, '出来事の絵が動く', '変化量 ' + gap(f1, f2).toFixed(1));
    await p.mouse.click(400, 300); await p.waitForTimeout(400);
    const after = await p.evaluate(() => ({ playing: game.scene._cinema().playing, type: game.scene.overlay && game.scene.overlay.type, labels: game.scene._overlayButtons().map(b => b.en || '').join('|') }));
    say(6, !after.playing && after.type === 'historicalEvent' && /Replay/.test(after.labels), '押すと飛ばして解説へ移り、もう一度見られる', JSON.stringify(after));
    const save = await p.evaluate(() => { const o = JSON.stringify(game.scene.overlay); return o.length < 9000 && !o.includes('drawArt'); });
    say(6, save, '絵巻が保存データへ混ざらない');
    const kinds = await p.evaluate(() => { const n = {}; ALL_GAME_EVENT_DEFS.forEach(e => { const k = SengokuCinema.themeOf(e.id, e.nameJP); n[k] = (n[k] || 0) + (SengokuCinema.themes[k] ? 1 : 1e6); }); return n; });
    say(6, Object.keys(kinds).length >= 8 && Object.values(kinds).every(v => v < 1e6), '出来事ごとに演出を選び分ける', Object.entries(kinds).map(v => v.join(' ')).join('・'));
    await done(p);
    const q = await open({ reducedMotion: 'reduce' }); await q.evaluate(() => { __map().overlay = { type: 'historicalEvent', event: ALL_GAME_EVENT_DEFS.find(e => e.id === 'honnoji') }; }); await q.waitForTimeout(400);
    say(6, !(await q.evaluate(() => game.scene._cinema().playing)), '「動きを減らす」設定の人には流さない'); await done(q);
  })());
  if (want(7)) jobs.push((async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const s = __map(), st = s.state, me = st.playerDaimyo, own = ownedProvinces(st, me), gs = () => own.flatMap(q => st.provinces[q].generals).sort().join();
      const home = own.find(q => st.provinces[q].generals.length >= 4), empty = own.find(q => q !== home && neighborsOf(home).includes(q)) || own.find(q => q !== home);
      st.provinces[empty].generals.splice(0).forEach(g => { st.provinces[home].generals.push(g); st.generals[g].location = home; });
      const low = s._playerRetainers().find(g => !isPlayerLord(st, g)); st.generals[low].loyalty = 20; st.daimyo[me].rice = 0; s._counselMemo = null;
      const list = s._counsel().map(c => c.jp + '|' + c.act), before = gs(), lord = own.map(q => st.provinces[q].generals.filter(g => isPlayerLord(st, g)).map(g => g + q)).join(); s._autoAssign();
      const bad = own.flatMap(q => st.provinces[q].generals.filter(g => st.generals[g].location !== q));
      return { list, same: gs() === before, filled: st.provinces[empty].generals.length, bad, lordStay: lord === own.map(q => st.provinces[q].generals.filter(g => isPlayerLord(st, g)).map(g => g + q)).join() };
    });
    const j = r.list.join(' / '); say(7, /兵糧/.test(j) && /忠誠/.test(j) && /守将/.test(j), '兵糧・忠誠・守将の不在に気づく', j);
    say(7, r.same && r.filled >= 1 && !r.bad.length && r.lordStay, '割り振りで人が消えも増えもせず、当主は動かない', JSON.stringify({ same: r.same, filled: r.filled, bad: r.bad.length, lord: r.lordStay }));
    await done(p);
  })());
  if (want(9)) jobs.push((async () => {
    const p = await open({}, () => localStorage.setItem('sengokuResourceMarkerPositions:v1', JSON.stringify({ tsuchizaki_minato: { x: 1693, y: 400 }, ashio_copper_mine: { x: 1520, y: 676 } })));
    const r = await p.evaluate(async () => {
      __map(); await new Promise(r => setTimeout(r, 1500)); const im = ASSETS.img.map, w = MAP.world, N = window.SENGOKU_NETWORK, k = N.w / w.w, y0 = w.y + (w.h - im.naturalHeight / (im.naturalWidth / w.w)) / 2;
      const f = new Image(); f.src = 'assets/sengoku/map/terrain-field.webp'; await f.decode();
      const c = document.createElement('canvas'); c.width = N.w; c.height = N.h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(f, 0, 0, N.w, N.h); const d = x.getImageData(0, 0, N.w, N.h).data;
      const sdf = (a, b) => (d[(Math.max(0, Math.min(N.h - 1, Math.round(b))) * N.w + Math.max(0, Math.min(N.w - 1, Math.round(a)))) * 4] - 128) / 8; // 海岸までの画素（+が陸）
      const px = a => [(a[0] - w.x) * k, (a[1] - y0) * k], sites = [], coast = [], sea = [], wet = [], hop = [];
      for (const m of RESOURCE_MARKERS.concat(RELIGIOUS_FORCES)) { if (isMarkerDeleted(m.id)) continue; const a = RELIGIOUS_FORCES.includes(m) ? religiousForcePoint(m) : resourceMarkerPoint(m), q = px(a), s = sdf(...q); sites.push([m.nameJP, q, 5.6 * k]);
        if (/port|fishing|pirate/.test(m.kind || '') && s > 5) coast.push(m.nameJP + ' ' + s.toFixed(1)); if (s < 0) sea.push(m.nameJP + ' ' + s.toFixed(1)); }
      DATA.provinces.forEach(q => { const a = provinceScreenPoint(q), n = castleNameForProvince(q); if (sdf(...px(a)) < 0) sea.push(n); sites.push([n, px([a[0] - 5, a[1] + 9]), 8.6 * k]); });
      const dist = (q, a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * X + (q[1] - a[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(q[0] - a[0] - X * t, q[1] - a[1] - Y * t); };
      for (const [n, q, R] of sites) for (const v of N.rivers) if (v.p.some((b, i) => i && dist(q, v.p[i - 1], b) < R * .5)) wet.push(n + '×' + v.ja);
      for (const v of [...N.roads.filter(v => v.k !== 9), ...N.rivers]) for (let i = 1; i < v.p.length - (v.w ? 6 : 0); i++) { const a = v.p[i - 1], b = v.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); let q = 0; for (let j = 0; j <= n; j++) if (sdf(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n) < -1) q++; if (q) { hop.push(v.ja); break; } }
      const P = RESOURCE_MARKER_POSITIONS; return { n: sites.length, coast, sea, wet, hop, stale: !!P.tsuchizaki_minato, kept: !!P.ashio_copper_mine };
    });
    say(9, !r.coast.length && !r.sea.length, '湊・水軍は海沿い、ほかの拠点と城は陸の上', `${r.n}か所 ${[...r.coast, ...r.sea].join('、')}`);
    say(9, !r.wet.length, '建物に川が重ならない', r.wet.join('、') || '0件');
    say(9, !r.hop.length, '街道と川が海をまたがない', r.hop.join('、') || '0件');
    say(9, !r.stale && r.kept, '端末に残った古い座標だけを捨てる');
    await done(p);
  })());
  // 1つが止まっても、ほかの検査は最後まで行う
  for (const j of await Promise.allSettled(jobs)) if (j.status === 'rejected') { say(8, false, '検査の途中で止まった', String(j.reason && j.reason.message).slice(0, 200)); if (only) failed.add(only); }
  if (!only) say(8, !errs.length, '例外0件', errs.slice(0, 3).join(' / '));
  server.close(); return failed;
}

const browser = await launch(); let ng = 0;
if (process.argv.includes('--inject')) {
  console.log('故障注入（すべて検出されれば合格）');
  // 音の検査は実時間で測るので、同時に動かすのは3つまで
  const pick = process.argv[process.argv.indexOf('--inject') + 1], q = FAULTS.filter(f => !pick || f[0].includes(pick)), work = async () => { for (let f; (f = q.shift());) { const hit = (await run(browser, f, true, f[4])).has(f[4]); if (!hit) ng++; console.log(`${hit ? '  ✓ 検出' : '  ✗ すり抜け'}: ${f[0]}（検査${f[4]}）`); } };
  await Promise.all([work(), work(), work()]);
} else { console.log('戦国風雲記 見た目と音の検査'); ng = (await run(browser, null, false)).size; }
await browser.close();
console.log(ng ? `\n✗ 失敗 ${ng}` : '\n✅ すべて合格');
process.exit(ng || process.exitCode ? 1 : 0);
