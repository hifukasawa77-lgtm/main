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
 *  10. 海: 波が動き続け、陸は動かない／「動きを減らす」では止まる。船路は北前船の湊（松前〜下関〜大坂）を順にたどり、海だけを通り、船がその上を進む
 *  11. 勝鬨: 合戦に勝つと「えい、えい、おー」が三度聞こえ、負けたときは鳴らない。場面を移ると止む
 *  12. 行軍: 駒が街道に沿って進む。敵城が打って出て、重なると野戦。城は取らず、兵の数が合い、保存した所から続く
 *  13. 一揆: 民忠が低い城に駒が現れ、窓で尋ね、「はい」で合戦。鎮める・敗れる・見送る、それぞれの成り行き
 *  14. 風聞・道普請・家臣の願い: 噂の広がりと使者、街道の効き目、約束の果たす／破る
 *  15. 囲炉裏ばなし: 月が替わると家臣が考えを出し、窓が一度だけ開く。札を取ると費用が減り、期限に当たり外れが決まって記録に残る
 *  16. 土地の恵み: 各地の特産品が陸の上に描かれ、城の札に隠れず、押すと開く。育てる・旬の恵み・持ち主が働く
 *  17. 合戦の計略: 十二の計がすべて働き、機・風・雨・川・見破りの決まりが守られる。敵も使い、委任でも最後まで進む
 *  18. 天の巡り: 豊作・豊漁・凶作・飢饉・地震・噴火・洪水が季節と土地で起き、裁きと備え（堤・義倉・根固め）が効き、絵と印が出る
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
const GL = 'assets/js/sengoku-map-gl.js', NET = 'assets/js/sengoku-map-network.js', AU = 'assets/js/sengoku-audio.js', FX = 'assets/js/sengoku-battle-fx.js', CI = 'assets/js/sengoku-cinema.js', MA = 'assets/js/sengoku-march.js', TA = 'assets/js/sengoku-tales.js', HE = 'assets/js/sengoku-hearth.js', BO = 'assets/js/sengoku-bounty.js', KE = 'assets/js/sengoku-keiryaku.js', OM = 'assets/js/sengoku-omen.js', HT = 'sengoku.html';

// 故障の注入: [名前, ファイル, 置換元, 置換後, 落ちるべき検査番号]
const FAULTS = [
  ['堤が効かない', OM, 'k=[1,.6,.3,.06][dikeOf(p)]', 'k=1', 18], ['冬に洪水が起きる', OM, '[6,7,8,9].includes(M)&&on(.42)', 'on(.42)', 18], ['山の城で豊漁になる', OM, "(kind!=='catch'||shore(p))", 'true', 18], ['凶作が飢饉につながらない', OM, "put('famine',lean);", '', 18], ['粥を配っても飢饉が続く', OM, "if (e.kind==='famine'||e.kind==='poor') (s.omens||[])", 'if (0) (s.omens||[])', 18], ['凶作の月に飢饉まで進む', OM, 'if (fresh) return;', '', 18], ['凶作の粥で飢饉が止まらない', OM, "if (e.kind==='famine'||e.kind==='poor') (s.omens", "if (e.kind==='famine') (s.omens", 18], ['飢饉の被害が知らせに載らない', OM, "L(pid,'men',p.soldiers-b[0]);", '', 18], ['裁きの窓が開かない', HT, 'SengokuOmen.ask(st)', 'null', 18], ['噴煙が地図に出ない', OM, "if (k==='erupt'){ if (inside", "if (k==='erupt'){ if (0&&inside", 18], ['出来事の絵が届かない', OM, "scene('omen-'+kind)", "scene('omen_'+kind)", 18], ['信玄堤の名が出ない', HE, "'の「'+title(st,j).jp", "'の「'+KIND[j.kind].jp", 18],
  ['産地が海の上', BO, 'y:a[7]', 'y:a[7]-(a[0]==="noto"?40:0)', 16], ['産地を押すと城が開く', 'sengoku.html', 'if (craft){ this.overlay', 'if (false){ this.overlay', 16], ['産地の絵が出ない', BO, 'n++; drawArt(', 'n++; if (0) drawArt(', 16], ['旬の恵みが入らない', BO, 'if (y.gold) d.gold+=y.gold;', '', 16], ['他家の産地を育てられる', BO, '||p.owner!==st.playerDaimyo||levelOf', '||levelOf', 16],
  ['横並びでも掎角になる', KE, '[1,0,5,4,3,2][w]', '[2,0,5,4,3,2][w]', 17], ['二隊で三方挟撃になる', KE, 'around(b,s,e,1).length>=3', 'around(b,s,e,1).length>=2', 17], ['十面埋伏が一隊にしか効かない', KE, "o.row,t.col,t.row)<=2), q=pos(t)", "o.row,t.col,t.row)<=0), q=pos(t)", 17],
  ['雨でも火がつく', KE, "WET.includes(b.weather)?'雨や雪で火", "false?'雨や雪で火", 17], ['火が広がらない', KE, "'forest'?.95:.5", "'forest'?0:0", 17], ['潜んだ隊が狙われる', 'sengoku.html', "&& !s._lurk).forEach(a=>{", ").forEach(a=>{", 17], ['伏兵が出ない', 'sengoku.html', 'SengokuKei.spring(this, game);', '0;', 17], ['見破られても機が増えない', KE, 'else { K.ki[foeSide(side)]=', 'else { K.ki.none=', 17], ['敵が計を使わない', KE, 'auto(b,game,b.aiSide,.4)', '0', 17], ['鎖の船が動く', 'sengoku.html', 'if (e._chainT>0) return;', '', 17], ['隙が効かない', 'sengoku.html', 'commandAtk*=1.35; // 偽退却', 'commandAtk*=1; // 偽退却', 17],
  ['地図の描き足しが動かない', GL, "cv.getContext('webgl',", "cv.getContext('webgl-x',", 1],
  ['川と街道のデータが届かない', NET, 'window.SENGOKU_NETWORK=', 'window.SENGOKU_NETWORK_X=', 2],
  ['川が水色に戻る', '/assets/js/sengoku-river.js', "'rgba(76,112,100,.80)'", "'rgba(56,189,248,.95)'", 2],
  ['川が海へ突き出す', HT, 'window.SengokuMapGL.drawSea(ctx);', ';', 2],
  ['湊が山奥にある', HT, /sakata_port:\[\d+,\d+\], hakata/, 'sakata_port:[1632,458], hakata', 9],
  ['拠点が海の上にある', HT, /chihaya_kouzan:\[915,914\],/, 'chihaya_kouzan:[1019,979],', 9],
  ['建物が川の中にある', HT, /yahiko_jinja:\[1444,562\]/, 'yahiko_jinja:[1420,560]', 9],
  ['街道が海をまたぐ', NET, '"roads":[', '"roads":[{"ja":"偽街道","en":"x","k":1,"p":[[1437,60],[1500,42]]},', 9],
  ['古い座標が端末に残り続ける', HT, 'dropStaleMarkerPositions();\nfunction', 'function', 9],
  ['1曲だけ無音', AU, '_play(s,t,e){', '_play(s,t,e){ if (this._playing===\'event\') return;', 3],
  ['波が止まったまま', GL, 'gl.uniform1f(U.uTime,now/1000%3600);', '', 10],
  ['動きを減らす設定でも波が動く', GL, 'api.motion && !waveOff && !still()', 'api.motion && !waveOff', 10],
  ['船が動かない', HT, 's.at+=s.dir*s.sp*dt;', '', 10],
  ['船路が大きく遠回りする', NET, /"sea":\[\{"ja":[^\[]*\[/, m => m + '[1385,38],[700,200],', 10],
  ['船路が下関を回らない', NET, '["下関",', '["萩の沖",', 10],
  ['航路が陸を通る', NET, /"sea":\[\{"ja":"[^"]*","en":"[^"]*","p":\[/, m => m + '[1300,420],', 10],
  ['勝鬨の声だけ無音', AU, 'g.gain.value=v; s.connect(g); g.connect(d); send(g,.75,true); s.start(t); }', 'g.gain.value=0; s.connect(g); }', 11],
  ['勝っても勝鬨が呼ばれない', HT, "SFX.play(playerWon?'victory':'defeat'", "SFX.play(playerWon?'paper':'defeat'", 11],
  ['出陣しても駒が進まない', MA, 'm.d=Math.min(T,m.d+v*dt);', '', 12],
  ['敵城が打って出ない', MA, '  return pick;', '  return [];', 12],
  ['駒が街道を無視する', MA, 'if (!sea[j]) cost[j]=', 'if (0) cost[j]=', 12],
  ['道中の野戦で兵が消える', HT, 'if (prov) prov.soldiers+=res.defSurvivors;', '', 12],
  ['道中の野戦に勝つと城まで取る', HT, 'if (ctx.intercept){ applyInterceptResult(st, ctx, res); return; }', '', 12],
  ['民忠が低くても一揆の駒が出ない', HT, 'st.uprisings.push({pid, n, months:0, asked:false});', '', 13],
  ['一揆の窓が出ない', HT, 'if (this._askUprising(dt)) return;', '', 13],
  ['一揆を鎮めても民忠が戻らない', HT, 'prov.minchu=clamp(Math.max((prov.minchu??60)+12,42),0,100);', '', 13],
  ['風聞が広がらない', TA, '34+(r.age||0)*36', '34', 14],
  ['使者を受け入れても城が替わらない', TA, 'p.owner=me; p.hasActed=true;', '', 14],
  ['約束を破っても忠誠が下がらない', TA, '(kept?14:-10)', '(kept?14:0)', 14],
  ['道普請が兵糧に効かない', HT, '(days/30)*1.2*road)', '(days/30)*1.2)', 14],
  ['家臣が考えを出しても窓が開かない', HT, 'if (this._askHearth(dt)) return;', '', 15],
  ['札を取っても金が減らない', HE, 'st.daimyo[st.playerDaimyo].gold-=K.cost; c.taken=true;', 'c.taken=true;', 15],
  ['任せた仕事に決着がつかない', HE, 'if (!early&&st.turn<j.until) return true;', 'if (!early) return true;', 15],
  ['当たり外れが記録に残らない', HE, "rec(st,j.gid)[ok?'hit':'miss']++;", '', 15],
  ['見立てに人柄が出ない', HE, '+TEMPER[temper(c.gid)].off>=x[0]', '>=x[0]', 15],
  ['囲炉裏の窓が何度も開く', HT, 'if (this.state.hearth) this.state.hearth.seen=true;', '', 15],
  ['冬の曲に替わらない', HT, "? 'mapWinter' : 'map'", "? 'map' : 'map'", 3],
  ['鉄砲の音だけ無音', AU, 'gun(t,v,d,n){', 'gun(t,v,d,n){ return;', 4],
  ['突撃の音が呼ばれない', FX, "'charge'", "'chargeX'", 5],
  ['絵巻が動かない', CI, 'this.t+=Math.min(dt,.1);', '', 6],
  ['絵巻を飛ばせない', CI, 'skip(){ this.playing=false; }', 'skip(){}', 6],
  ['動きを減らす設定を無視する', CI, 'this.playing=!calm()', 'this.playing=true', 6],
  ['割り振りで家臣が2つの城に載る', HT, 'if (i<0) return; a.splice(i,1); st.provinces[m.to]', 'if (i<0) return; st.provinces[m.to]', 7],
  ['忠誠の低い家臣に気づかない', HT, '(st.generals[g].loyalty??60)<50', '(st.generals[g].loyalty??60)<-1', 7],
];

/* 検査11: 音の側の糸で0.1秒ごとの大きさを録る部品（blob: では読み込めないので配る） */
const REC = "registerProcessor('rec',class extends AudioWorkletProcessor{constructor(){super();this.t0=currentTime;this.v=[];this.port.onmessage=()=>this.port.postMessage({t0:this.t0,v:this.v});}process(i){const c=i[0][0],k=Math.floor((currentTime-this.t0)*10);while(this.v.length<=k)this.v.push(0);if(c){let m=0;for(const q of c)m=Math.max(m,Math.abs(q));this.v[k]=Math.max(this.v[k],m);}return true;}})";
function serve(fault) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      if (req.url.endsWith('/__rec.js')) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(REC); }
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
      if (window.SengokuMapGL) SengokuMapGL.motion = false; // 絵の差を見る検査なので、動く波は止めておく（波は10で見る）
      const s = game.scene, wait = ms => new Promise(r => setTimeout(r, ms)), cv = document.querySelector('canvas'); s._drawSeaLanes = () => {}; await wait(300);
      const c = document.createElement('canvas'); c.width = 700; c.height = 420; const x = c.getContext('2d', { willReadFrequently: true });
      const grab = () => { x.drawImage(cv, cv.width * .30, cv.height * .25, 700, 420, 0, 0, 700, 420); return x.getImageData(0, 0, 700, 420).data; };
      const fine = d => { let t = 0; for (let i = 0; i < d.length - 8; i += 4) t += Math.abs(d[i + 1] - d[i + 5]); return t / (d.length / 4); };
      s._drawRivers = s._drawRivers.bind(s); s._drawRealRoads = s._drawRealRoads.bind(s);
      s._networkNames = () => {}; if (window.SengokuBounty) SengokuBounty.kites = () => 0; /* 空を動く鳶を、川のはみ出しと数えない */ await wait(250); const on = grab(), sharp = fine(on), river = s._drawRivers, road = s._drawRealRoads;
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
      return { spill, seen, sharp, road: diff(on, noRoad), river: diff(noRoad, none), rivers: N.rivers.map(v => v.ja), roads: N.roads.map(v => v.ja), daiya: (() => { const R = n => (N.rivers.find(v => v.ja === n) || { p: [[0, 0]] }).p, L = SengokuLakes.LIST.find(l => l.ja === '中禅寺湖'), D = R('大谷川'), far = (p, P) => Math.min(...P.map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))), w = L ? SengokuLakes.dist(D[0][0], D[0][1], [L]) : 99, t = far(D[D.length - 1], R('鬼怒川')), a = L ? far([L.x, L.y], R('渡良瀬川')) : 0; return { w: +w.toFixed(1), t: +t.toFixed(1), a: +a.toFixed(1), ok: w < 1.5 && t < 2 && a > 12 }; })() };
    });
    say(1, r.sharp > 5, '拡大した日本地図に細部が描かれている', '細かさ ' + r.sharp.toFixed(1));
    const miss = RIVERS.filter(n => !r.rivers.some(v => v.includes(n))).concat(ROADS.filter(n => !r.roads.some(v => v.includes(n))));
    say(2, !miss.length && r.river.n > 800 && r.road.n > 400, '実在の川と街道が引かれている', miss.length ? '無い: ' + miss.join('・') : `川${r.rivers.length}本・街道${r.roads.length}本`);
    say(2, r.daiya.ok, '大谷川は中禅寺湖から出て鬼怒川へ注ぎ、渡良瀬川は湖から離れている', JSON.stringify(r.daiya));
    say(2, r.river.n > 0 && r.river.b - r.river.r < 70 && r.river.b < 170, '川の色が水色に寄っていない', `平均 ${[r.river.r, r.river.g, r.river.b].map(v => Math.round(v)).join(',')}`);
    say(2, r.seen > 20000 && r.spill < r.seen * .0005, '川が海へ突き出していない', `海の画素 ${r.seen} のうち ${r.spill}`);
    await done(p);
  })());
  if (want(3)) jobs.push((async () => {
    const p = await open(); await p.evaluate(() => { __map(); });
    const r = await p.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)); BGM.setMode('all'); BGM.ensure(); BGM.start(); const out = {}, scene = game.scene; scene._syncBgm = () => {};
      for (const m of Object.keys(BGM.songs)) { BGM.setMood(m); for (let i = 0; i < 160 && !BGM.ready; i++) await wait(50); await wait(2400); /* 前の曲の残響が消えるまで待つ */ let k = 0; for (let i = 0; i < 45; i++) { k = Math.max(k, BGM.peak()); await wait(40); } out[m] = k; }
      delete scene._syncBgm; const mood = async (mo, ov) => { scene.state.month = mo; scene.overlay = ov; await wait(200); return BGM.mood; };
      const ev = { type: 'historicalEvent', event: ALL_GAME_EVENT_DEFS.find(e => e.id === 'honnoji') };
      return { out, moods: [await mood(5, null), await mood(1, null), await mood(5, ev)] };
    });
    const quietSongs = Object.entries(r.out).filter(([, v]) => !(v > .06 && v < 1)).map(([k, v]) => k + '=' + v.toFixed(3));
    say(3, Object.keys(r.out).length >= 8 && !quietSongs.length, '全曲が実際に鳴る', quietSongs.length ? quietSongs.join(' ') : Object.entries(r.out).map(([k, v]) => k + ' ' + v.toFixed(2)).join(' '));
    say(3, r.moods.join() === 'map,mapWinter,event', '季節と出来事で曲が替わる', r.moods.join('→'));
    await done(p);
  })());
  if (want(10)) for (const calm of [false, true]) jobs.push((async () => {
    const p = await open(calm ? { reducedMotion: 'reduce' } : {}); await p.evaluate(() => { __map(); }); await p.waitForTimeout(2500);
    const r = await p.evaluate(async () => {
      const s = game.scene, wait = ms => new Promise(r => setTimeout(r, ms)), G = window.SengokuMapGL, cv = document.querySelector('canvas'), L = s._networkLayer(), lane = L.sea[0]; if (!lane) return { none: 1 };
      const at = lane.pts[lane.o.ports.find(q => q[0] === '酒田湊')[1]]; s.cam.zoom = 5; s.cam.cx = at[0]; s.cam.cy = at[1]; s._clampCam(); s._networkNames = () => {}; const sl = s._drawSeaLanes; s._drawSeaLanes = () => {}; for (let i = 0; i < 100 && !Object.keys(SengokuBounty.ART).every(k => SengokuBounty.sprite(k)); i++) await wait(100); await wait(700);
      const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d', { willReadFrequently: true }), box = [cv.width * .15, cv.height * .15, cv.width * .7, cv.height * .7];
      const grab = src => { x.clearRect(0, 0, 640, 360); x.drawImage(src, ...box, 0, 0, 640, 360); return x.getImageData(0, 0, 640, 360).data; };
      const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height; G.drawSea(m.getContext('2d')); const mask = grab(m), a = grab(cv); await wait(900); const b = grab(cv); await wait(900); const d = grab(cv);
      let sea = 0, seaMove = 0, still2 = 0, land = 0, landMove = 0; for (let i = 0; i < a.length; i += 4) { const e = Math.abs(a[i + 1] - b[i + 1]), f = Math.abs(b[i + 1] - d[i + 1]); if (mask[i + 3] > 250) { sea++; seaMove += e; still2 += f; } else if (mask[i + 3] === 0) { land++; if (e > 12) landMove++; } }
      s._drawSeaLanes = sl; await wait(200); const F = L.fleet[0], p0 = F.ships.map(q => q.at); let moved = 0; for (let i = 0; i < (matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 10); i++) { await wait(1500); moved = F.ships.filter((q, i) => Math.abs(q.at - p0[i]) > .5).length; if (moved >= F.ships.length * .5) break; } // 画面が固まっているあいだは船も進まないので、動き出すまで待つ
      return { waving: G.ready && G.waving, sea, move: seaMove / sea, move2: still2 / sea, landMove: landMove / land, moved, ships: F.ships.length, p: lane.o.p, ports: lane.o.ports.length, legs: lane.o.ports.slice(1).map((q, i) => { const a = lane.o.ports[i][1], P = lane.o.p; let n = 0; for (let k = a + 1; k <= q[1]; k++) n += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return [q[0], n / (Math.hypot(P[q[1]][0] - P[a][0], P[q[1]][1] - P[a][1]) + 5)]; }), names: lane.o.ports.slice().sort((x, y) => x[1] - y[1]).map(q => q[0]) };
    });
    // 航路が陸に触れていないか（海陸の地図 terrain-field の R が 128 未満なら海）
    const wet = r.none ? 1e9 : await p.evaluate(async P => { const im = new Image(); im.src = 'assets/sengoku/map/terrain-field.webp'; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, c.width, c.height).data, k = c.width / 1672; let n = 0; for (let i = 1; i < P.length; i++) for (let j = 0; j <= 8; j++) { const X = Math.round((P[i - 1][0] + (P[i][0] - P[i - 1][0]) * j / 8) * k), Y = Math.round((P[i - 1][1] + (P[i][1] - P[i - 1][1]) * j / 8) * k); if (D[(Y * c.width + X) * 4] > 130) n++; } return n; }, r.p);
    if (calm) say(10, Math.min(r.move, r.move2) < .2 && r.moved === 0, '「動きを減らす」では波も船も止まる', `波の変化 ${(r.move ?? 0).toFixed(2)} 動いた船 ${r.moved}`);
    else { say(10, r.move > 1.2 && r.move2 > 1.2 && r.landMove < .05, '海の波が動き続け、陸は動かない', `海の変化 ${(r.move ?? 0).toFixed(1)}→${(r.move2 ?? 0).toFixed(1)} 陸 ${((r.landMove ?? 0) * 100).toFixed(1)}%`);
      const must = ['松前', '酒田湊', '小木', '福浦', '柴山', '温泉津', '下関', '兵庫津', '大坂', '堺'], at = must.map(n => r.names.indexOf(n)); say(10, at.every((v, i) => v >= 0 && (!i || v > at[i - 1])) && at[0] === 0 && at[9] === r.ports - 1 && r.legs.every(l => l[1] < 2.4), '船路が松前から下関を回って大坂・堺まで、北前船の湊を順にたどる', r.names.join('→') + ' 遠回り: ' + (r.legs.filter(l => l[1] >= 2.4).map(l => l[0]).join() || 'なし')); say(10, wet === 0 && r.ports >= 15 && r.moved >= r.ships * .5, '船路が海だけを通り、船が進む', `湊${r.ports} 陸に触れる点${wet} 動いた船${r.moved}/${r.ships}`); }
    await done(p);
  })());
  if (want(11)) jobs.push((async () => {
    const p = await open();
    const r = await p.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)); BGM.ensure(); BGM.setMode('sfx'); BGM.start(); __map()._syncBgm = () => {}; await wait(500); const calls = [], play = SFX.play.bind(SFX); SFX.play = (n, o) => { const ok = play(n, o); calls.push(n + (ok ? '' : '×')); return ok; };
      // 太鼓を除いた声だけの大きさを、時間を追って測る（声の高さの帯）
      const fin = async win => { calls.length = 0; const st = game.scene.state, fake = Object.create(BattleScene.prototype); fake.state = st; fake.ctx = {}; fake.playerSide = 'atk'; const keep = window.applyBattleResult; try { applyBattleResult = () => {}; fake._finishWithCounts(game, win, 100, 10, 'x'); } finally { applyBattleResult = keep; } return calls.slice(); };
      for (let i = 0; i < 200 && BGM.peak() > .003; i++) await wait(50);
      // 音の側の糸で0.1秒ごとの大きさを録る。画面の側が何秒も固まると（地図の初めての読み込みなど）、鳴り終わってから測り始めて「無音」と誤報していた
      const ac = BGM.context; await ac.audioWorklet.addModule('__rec.js');
      const rec = new AudioWorkletNode(ac, 'rec', { numberOfOutputs: 0 }), into = ac.createGain(), read = () => new Promise(r => { rec.port.onmessage = e => r(e.data); rec.port.postMessage(0); }); into.connect(rec); for (let i = 0; i < 200 && (await read()).v.length < 3; i++) await wait(50); // 録り始めてから勝たせる
      const won = await fin(true); BGM.voiceNode.connect(into); const a0 = ac.currentTime; while (ac.currentTime - a0 < 8.6) await wait(100); const got = await read(), k0 = Math.round((a0 - got.t0) * 10), v = got.v.slice(k0, k0 + 85); BGM.voiceNode.disconnect(into);
      const on = v.map(q => q > .008), loud = on.filter(Boolean).length; await wait(2500);
      await fin(true); await wait(1500); BGM.setMood('map'); await wait(2600); const after = BGM.voice(); const lost = await fin(false);
      return { won, lost, loud, after, max: Math.max(...v), thirds: [0, 1, 2].map(k => Math.max(...v.slice(5 + k * 27, 5 + k * 27 + 26))) };
    });
    say(11, r.won.join() === 'victory' && r.lost.join() === 'defeat', '勝てば勝鬨、負ければ別の音', `勝ち:${r.won} 負け:${r.lost}`);
    say(11, r.thirds.every(q => q > .02) && r.loud > 35, '「えい、えい、おー」が三度聞こえる', `三度の大きさ ${r.thirds.map(q => q.toFixed(3)).join(' ')} 鳴った時間 ${(r.loud / 10).toFixed(1)}秒`);
    say(11, r.after < .01, '途中で次の場面へ移ると止む', r.after.toFixed(3));
    await done(p);
  })());
  if (want(4)) jobs.push((async () => {
    const p = await open();
    const r = await p.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)); BGM.ensure(); BGM.setMode('sfx'); await wait(700); for (let i = 0; i < 200 && BGM.peak() > .003; i++) await wait(50); /* 題字の曲の余韻が消えるまで待つ */ const out = {}, floor = BGM.peak();
      const again = [...SFX.names], tries = {}; /* 端末が重いと鳴り出しが測る間に合わないので、三度まで聞き直す */ for (const n of again) { const ok = SFX.play(n); let k = 0; for (let i = 0; i < 14; i++) { await wait(40); k = Math.max(k, BGM.peak()); } out[n] = ok ? k : -1; if (!(out[n] > .015) && (tries[n] = (tries[n] || 0) + 1) < 3) again.push(n); for (let i = 0; i < 280 && BGM.peak() > .004; i++) await wait(50); /* 勝鬨は8秒ほど続く */ }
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
    const p = await open({}, () => localStorage.setItem('sengokuResourceMarkerPositions:v1', JSON.stringify({ tsuchizaki_minato: { x: 1693, y: 400 }, ashio_copper_mine: { x: 1530, y: 671 } })));
    const r = await p.evaluate(async () => {
      __map(); await new Promise(r => setTimeout(r, 1500)); const im = ASSETS.img.map, w = MAP.world, N = window.SENGOKU_NETWORK, k = N.w / w.w, y0 = w.y + (w.h - im.naturalHeight / (im.naturalWidth / w.w)) / 2;
      const f = new Image(); f.src = 'assets/sengoku/map/terrain-field.webp'; await f.decode();
      const c = document.createElement('canvas'); c.width = N.w; c.height = N.h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(f, 0, 0, N.w, N.h); const d = x.getImageData(0, 0, N.w, N.h).data;
      const sdf = (a, b) => (d[(Math.max(0, Math.min(N.h - 1, Math.round(b))) * N.w + Math.max(0, Math.min(N.w - 1, Math.round(a)))) * 4] - 128) / 8; // 海岸までの画素（+が陸）
      const px = a => [(a[0] - w.x) * k, (a[1] - y0) * k], sites = [], coast = [], sea = [], wet = [], hop = [];
      for (const m of RESOURCE_MARKERS.concat(RELIGIOUS_FORCES)) { if (isMarkerDeleted(m.id)) continue; const a = RELIGIOUS_FORCES.includes(m) ? religiousForcePoint(m) : resourceMarkerPoint(m), q = px(a), s = sdf(...q); sites.push([m.nameJP, q, 5.6 * k]);
        if (/port|fishing|pirate/.test(m.kind || '') && s > 5) coast.push(m.nameJP + ' ' + s.toFixed(1)); if (s < 0 && m.kind !== 'scenic' /* 天橋立と松島は、もともと海の上の景勝地（場所は landmarks の検査が見る） */) sea.push(m.nameJP + ' ' + s.toFixed(1)); }
      DATA.provinces.forEach(q => { const a = provinceScreenPoint(q), n = castleNameForProvince(q); if (sdf(...px([a[0] - 5, a[1] + 9])) < 0) sea.push(n); sites.push([n, px([a[0] - 5, a[1] + 9]), 8.6 * k]); });
      const dist = (q, a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * X + (q[1] - a[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(q[0] - a[0] - X * t, q[1] - a[1] - Y * t); };
      for (const [n, q, R] of sites) for (const v of N.rivers) if (v.p.some((b, i) => i && dist(q, v.p[i - 1], b) < R * .5)) wet.push(n + '×' + v.ja);
      for (const v of [...N.roads.filter(v => v.k !== 9), ...N.rivers]) for (let i = 1; i < v.p.length - (v.w ? 6 : 0); i++) { const a = v.p[i - 1], b = v.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); let q = 0; for (let j = 0; j <= n; j++) { const X = a[0] + (b[0] - a[0]) * j / n, Y = a[1] + (b[1] - a[1]) * j / n; if (sdf(X, Y) < -1 && !(v.w && SengokuLakes.dist(X, Y) < 1)) q++; } /* 川が湖へ注ぐのはよい（岩木川と十三湖） */ if (q) { hop.push(v.ja); break; } }
      const P = RESOURCE_MARKER_POSITIONS; return { n: sites.length, coast, sea, wet, hop, stale: !!P.tsuchizaki_minato, kept: !!P.ashio_copper_mine };
    });
    say(9, !r.coast.length && !r.sea.length, '湊・水軍は海沿い、ほかの拠点と城は陸の上', `${r.n}か所 ${[...r.coast, ...r.sea].join('、')}`);
    say(9, !r.wet.length, '建物に川が重ならない', r.wet.join('、') || '0件');
    say(9, !r.hop.length, '街道と川が海をまたがない', r.hop.join('、') || '0件');
    say(9, !r.stale && r.kept, '端末に残った古い座標だけを捨てる');
    await done(p);
  })());
  if (want(12)) jobs.push((async () => {
    const p = await open({});
    const r = await p.evaluate(async () => {
      for (let i = 0; i < 200 && !ASSETS.img.mapLayerField; i++) await new Promise(r => setTimeout(r, 50)); const M = SengokuMarch, plan = M.planSallies, o = {}; __map()._syncBgm = () => {};
      const setup = sally => { const st = buildGameState(1560, 'takeda', 'normal'), s = new MapScene(st); game.changeScene(s); s._syncBgm = () => {}; s.overlay = null; st.uprisings = []; st.provinces.kai.soldiers = 6000; st.daimyo.takeda.rice = 900; Object.values(st.provinces).forEach(q => { q.soldiers = Math.round(q.soldiers); });
        s._openMarch('kai', 'suruga'); s.march.troops = 2000; s.march.maxSend = 5000; M.planSallies = (a, b, c) => plan(a, b, c, () => sally ? .01 : .999); s._confirmMarch(game, false); M.planSallies = plan; return s; };
      const sum = st => Object.values(st.provinces).reduce((n, q) => n + q.soldiers, 0) + (st.marching ? st.marching.ctx.attacker.soldiers + st.marching.sallies.filter(x => x.state === 'out' || x.state === 'clash').reduce((n, x) => n + x.soldiers, 0) : 0);
      const go = (s, until) => { for (let i = 0; i < 4000 && !until(s); i++) s.update(.05, game); return !!until(s); };
      let s = setup(true), st = s.state, m = st.marching; const N0 = sum(st), P = m.path, len = M.total(P); o.start = m.phase === 'move' && !s.overlay && P.length > 10; o.ends = Math.hypot(P[0][0] - s._castlePx('kai')[0], P[0][1] - s._castlePx('kai')[1]) + Math.hypot(P.at(-1)[0] - s._castlePx('suruga')[0], P.at(-1)[1] - s._castlePx('suruga')[1]);
      // 街道の上を歩いているか（道のりのうち、街道から3画素以内の割合）と、海を渡っていないか
      const N = SENGOKU_NETWORK.roads.filter(q => q.k !== 9), seg = (q, a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * X + (q[1] - a[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(q[0] - a[0] - X * t, q[1] - a[1] - Y * t); }; let on = 0, wet = 0, n = 0;
      const TK = M.path(s._castlePx('mikawa'), s._castlePx('suruga'), ASSETS.img.mapLayerField); // 東海道でつながる岡崎〜駿府
      for (let d = 0; d < M.total(TK); d += 1.5, n++) { const q = M.pointAt(TK, d); if (M.isSea(q)) wet++; if (N.some(v => v.p.some((b, i) => i && seg(q, v.p[i - 1], b) < 3))) on++; } o.road = on / n; o.wet = wet;
      const d0 = m.d; for (let i = 0; i < 12; i++) s.update(.05, game); o.moved = m.d - d0; const x = document.createElement('canvas').getContext('2d'); let drawn = 0; const da = M.drawArmy; M.drawArmy = (...a) => { drawn++; return da(...a); };
      o.out = go(s, q => q.state.marching.sallies.some(x => x.state === 'out')); s.draw(document.querySelector('canvas').getContext('2d'), game); o.pieces = drawn; M.drawArmy = da; o.sum1 = sum(st) - N0;
      // 途中で閉じても、保存した所から続く
      const saved = JSON.parse(JSON.stringify(st)); s = new MapScene(saved); game.changeScene(s); s._syncBgm = () => {}; st = s.state; o.resume = !!st.marching && !s.overlay && Math.abs(st.marching.d - m.d) < 1;
      o.clash = go(s, q => q.overlay && q.overlay.type === 'marchClash'); const sl = s.overlay.s, a = M.pointAt(st.marching.path, st.marching.d), b = M.pointAt(sl.path, sl.d); o.gap = Math.hypot(a[0] - b[0], a[1] - b[1]); o.sum2 = sum(st) - N0;
      const save = JSON.stringify(st), arb = autoResolveBattle, owner = st.provinces[sl.pid].owner, res = w => () => ({ attackerWins: w, atkSurvivors: w ? 1500 : 400, defSurvivors: 300 });
      window.autoResolveBattle = res(true); const lost = 2000 - 1500 + sl.soldiers - 300; st.marching.ctx.attacker.soldiers = 2000; const N1 = sum(st), G0 = st.marching.ctx.attacker.generals.slice(); s._fightSally(game, sl, false); o.win = [st.provinces[sl.pid].owner === owner, !!st.marching, s.overlay.type, N1 - sum(st) - lost];
      s.overlay = null; st.pendingRewards = null; o.arrive = go(s, q => q.overlay && q.overlay.type === 'battleType'); o.troops = s.overlay && s.overlay.ctx && s.overlay.ctx.attacker.soldiers; o.gens0 = st.marching.ctx.attacker.generals.length + G0.filter(g => !st.generals[g].alive).length; /* 野戦で討ち死にすることもある */ const N2 = sum(st); s._returnMarch(game); o.back = [!st.marching, sum(st) - N2, st.provinces.kai.generals.every(g => st.generals[g].location === 'kai')];
      const L = JSON.parse(save); s = new MapScene(L); game.changeScene(s); s.state.marching.ctx.attacker.soldiers = 2000; const N3 = sum(L), q = L.marching.sallies.find(x => x.state === 'clash'), sent = L.marching.ctx.attacker.generals.slice(); window.autoResolveBattle = res(false); s._fightSally(game, q, false); window.autoResolveBattle = arb;
      o.lose = [!L.marching, L.provinces.kai.owner, N3 - sum(L) - (1600 + q.soldiers - 300), sent.every(g => !L.generals[g].alive || L.provinces.kai.generals.includes(g))];
      s = setup(false); o.quiet = !s.state.marching.sallies.length && go(s, q => q.overlay && q.overlay.type === 'battleType'); return o;
    });
    const j = JSON.stringify(r); say(12, r.start && r.ends < 1 && r.moved > 1 && r.pieces >= 2, '出陣すると駒が出陣元から出陣先へ進む', `${r.moved.toFixed(1)}画素 駒${r.pieces}`); say(12, r.road > .7 && r.wet === 0, '駒は街道に沿い、海を歩かない', `街道の上 ${Math.round(r.road * 100)}% 海 ${r.wet}`);
    say(12, r.out && r.clash && r.gap <= 8 && r.quiet, '敵城が打って出て、駒が重なると野戦になる（出ない時はそのまま着く）', j); say(12, r.sum1 === 0 && r.sum2 === 0 && r.resume, '兵が増えも消えもせず、途中で閉じても続きから進む', `${r.sum1} ${r.sum2}`);
    say(12, r.win[0] && r.win[1] && r.win[2] === 'battleResult' && r.win[3] === 0 && r.arrive && r.troops === 1500 && r.gens0 > 0, '野戦に勝っても城は取らず、残った兵で進む', j); say(12, r.back.every((v, i) => i === 1 ? v === 0 : v) && r.lose[0] && r.lose[1] === 'takeda' && r.lose[2] === 0 && r.lose[3], '引き返す・敗れると、兵と将が出陣元へ戻る', JSON.stringify([r.back, r.lose]));
    await done(p);
  })());
  if (want(13)) jobs.push((async () => {
    const p = await open({});
    const r = await p.evaluate(async () => {
      for (let i = 0; i < 200 && !ASSETS.img.mapLayerField; i++) await new Promise(r => setTimeout(r, 50)); const o = {}, s = __map(); s._syncBgm = () => {}; s.overlay = null; const st = s.state, me = st.playerDaimyo, pid = ownedProvinces(st, me)[0], q = st.provinces[pid]; st.uprisings = []; q.soldiers = 3000; q.development = 60;
      for (let i = 0; i < 200; i++) s._maybeUprise(st, pid, 60); o.calm = st.uprisings.length; let n = 0; q.minchu = 8; while (!st.uprisings.length && n++ < 200) s._maybeUprise(st, pid, 8); o.rise = st.uprisings.length; const u = st.uprisings[0], sc = s._uprisingScreen(u), a = s._uprisingAt(u), c = s._castlePx(pid); o.near = Math.hypot(a[0] - c[0], a[1] - c[1]); o.sea = SengokuMarch.isSea(a);
      let drawn = 0; const dm = SengokuMarch.drawMob; SengokuMarch.drawMob = (...x) => { drawn++; return dm(...x); }; for (let i = 0; i < 10; i++) s.update(.05, game); s.draw(document.querySelector('canvas').getContext('2d'), game); o.seen = drawn > 0 && !s.overlay; for (let i = 0; i < 80 && !s.overlay; i++) s.update(.05, game); SengokuMarch.drawMob = dm;
      o.ask = s.overlay && s.overlay.type; o.btn = s._overlayButtons().map(b => b.jp).join(); const no = s._overlayButtons().find(b => b.jp === 'いいえ'); no.action(game); o.no = !s.overlay && st.uprisings.length === 1; const d0 = q.development, n0 = u.n; s._processUprisings(st); o.grow = [d0 - q.development, u.n > n0, u.asked === false];
      s.overlay = { type: 'uprising', u }; s._overlayButtons().find(b => b.jp.startsWith('はい')).action(game); await new Promise(r => setTimeout(r, 300)); const B = game.scene; o.battle = B.constructor.name + '/' + B.battleType + '/' + B.stacks.filter(x => x.side === 'def').every(x => !x.gen && /百姓|地侍/.test(x.name)); const sent = B.ctx.attacker.soldiers, s0 = q.soldiers, gens = q.generals.length, mc = q.minchu;
      B._finishWithCounts(game, true, sent - 100, 0, ''); o.win = [st.uprisings.length === 0, s0 - q.soldiers === 100, q.minchu > mc, q.owner === me, st.pendingResult && st.pendingResult.uprising]; st.pendingResult = null;
      st.uprisings = [{ pid, n: 900, months: 0, asked: true }]; const s2 = new MapScene(st); game.changeScene(s2); s2.overlay = null; const s1 = q.soldiers, f = s2._uprisingForce(st.uprisings[0]); applyBattleResult(st, { uprising: true, srcId: pid, dstId: pid, attacker: { daimyo: me, soldiers: f.soldiers, generals: [] }, defender: { daimyo: null, soldiers: 900, generals: [] } }, { attackerWins: false, atkSurvivors: 200, defSurvivors: 500 }); o.lose = [st.uprisings[0].n === 500, s1 - q.soldiers === f.soldiers - 200, q.owner === me];
      for (let i = 0; i < 4; i++) s2._processUprisings(st); o.end = st.uprisings.length === 0; return o;
    });
    say(13, r.calm === 0 && r.rise === 1 && r.near < 30 && !r.sea && r.seen, '民忠が低い城のそばに一揆の駒が現れる（高ければ起きない）', JSON.stringify(r)); say(13, r.ask === 'uprising' && /はい/.test(r.btn) && r.no, '駒を見せてから「収めに出陣しますか」を尋ねる', r.btn);
    say(13, r.battle === 'BattleScene/field/true', '「はい」で一揆勢との合戦が始まる', r.battle); say(13, r.win.every(Boolean) && r.lose.every(Boolean), '鎮めれば民忠が戻り、敗れれば居座る（城は奪われず、兵の数も合う）', JSON.stringify([r.win, r.lose])); say(13, r.grow[0] > 0 && r.grow[1] && r.grow[2] && r.end, '見送ると荒れて増え、四月で散る', JSON.stringify(r.grow));
    await done(p);
  })());
  if (want(14)) jobs.push((async () => {
    const p = await open({});
    const r = await p.evaluate(() => {
      const T = SengokuTales, o = {}, mk = () => { const st = buildGameState(1560, 'oda', 'normal'), s = new MapScene(st); game.changeScene(s); s._syncBgm = () => {}; s.overlay = null; st.daimyo.oda.gold = 9000; return s; }; let s = mk(), st = s.state; const foe = q => s._isFoe(q), own = () => ownedProvinces(st, 'oda').length;
      st.provinces.owari.soldiers = 9000; o.none = T.shaken(st, foe).length; T.afterBattle(st, { won: false, pid: 'owari', foe: 'imagawa', gens: [], mine: 1, theirs: 1 }); o.lost = st.rumors.length; T.afterBattle(st, { won: true, pid: 'owari', foe: 'imagawa', gens: [], mine: 2000, theirs: 5000 }); const r0 = T.reach(st.rumors[0]), g0 = st.daimyo.oda.gold; T.monthly(st); o.spread = T.reach(st.rumors[0]) - r0; o.far = T.shaken(st, foe).length;
      let ev = null; for (let i = 0; i < 200 && !ev; i++) { st.lastEnvoy = -9; ev = T.envoy(st, foe); } o.envoy = !!ev; if (ev) { const n = own(), line = ev.choices[0].effect(st); o.join = own() - n; o.line = line; o.fix = reconcileAffiliations(st); } for (let i = 0; i < 4; i++) T.monthly(st); o.fade = st.rumors.length;
      const e0 = T.roadEffect(st, 'owari'), G = st.daimyo.oda.gold; T.buildRoad(st, 'owari'); const e1 = T.roadEffect(st, 'owari'); T.buildRoad(st, 'owari'); T.buildRoad(st, 'owari'); o.road = [e1.speed > e0.speed, e1.rice < e0.rice, e1.sally < e0.sally, st.daimyo.oda.gold < G, !T.buildRoad(st, 'owari')]; const m = { route: ['owari', 'mikawa'], srcId: 'owari', dstId: 'mikawa' }, rice = s._marchLogistics(m, 9000).rice; st.provinces.owari.road = 0; o.rice = s._marchLogistics(m, 9000).rice > rice;
      s = mk(); st = s.state; let w = null; for (let i = 0; i < 300 && !w; i++) { st.lastWish = -9; w = T.wish(st); } o.wish = !!w; const g = st.generals[w.gid]; w.choices[0].effect(st); o.promise = T.promises(st).length; o.counsel = (s._counselMemo = null, s._counsel().some(c => /との約束/.test(c.jp)));
      const set = k => { st.wishes = [{ gid: w.gid, kind: k, from: g.location, until: st.turn + 3 }]; g.loyalty = 60; }; const f = won => T.afterBattle(st, { won, pid: 'owari', foe: 'imagawa', gens: [w.gid], mine: 1, theirs: 1 }); set('valor'); f(true); o.kept = g.loyalty; set('rest'); f(true); o.broke = g.loyalty; set('rest'); st.turn += 3; T.monthly(st); o.rested = g.loyalty; set('valor'); st.turn += 3; T.monthly(st); o.late = g.loyalty;
      delete st.wishes; delete st.rumors; delete st.taleLog; T.monthly(st); return o;
    });
    say(14, r.none === 0 && r.lost === 0 && r.spread > 0 && r.far > 0 && r.fade === 0, '勝ち戦の風聞だけが広がり、やがて消える', JSON.stringify(r)); say(14, r.envoy && r.join === 1 && r.fix === 0, '使者を受け入れると城と武将が味方になる', r.line); say(14, r.road.every(Boolean) && r.rice, '道普請で行軍が速く、兵糧が軽く、迎撃が減る', JSON.stringify(r.road));
    say(14, r.wish && r.promise === 1 && r.counsel && r.kept === 74 && r.broke === 50 && r.rested === 74 && r.late === 50, '家臣との約束は、果たせば忠誠が上がり破れば下がる', JSON.stringify([r.kept, r.broke, r.rested, r.late]));
    await done(p);
  })());
  if (want(15)) jobs.push((async () => {
    const p = await open({});
    const r = await p.evaluate(async () => {
      const E = SengokuHearth, o = {}, wait = ms => new Promise(r => setTimeout(r, ms)), mk = () => { const st = buildGameState(1560, 'oda', 'normal'), s = new MapScene(st); game.changeScene(s); s._syncBgm = () => {}; s.overlay = null; st.uprisings = []; st.daimyo.oda.gold = 5000; return s; };
      let s = mk(), st = s.state; const foe = q => s._isFoe(q); s._endTurn(game); for (let i = 0; i < 200 && !(s.overlay && s.overlay.type === 'hearth'); i++) { if (s.overlay) { if (s.overlay.type === 'defense') s._resolveDefense(game, false); else s.overlay = null; } if (st.awaitingFinalize) s._finalizeTurn(game); st.uprisings = []; s.update(.1, game); }
      const C = (st.hearth && st.hearth.cards) || []; o.open = !!s.overlay && s.overlay.type === 'hearth' && C.length >= 1 && C.length <= 3; o.who = C.every(c => st.generals[c.gid].alive && st.generals[c.gid].daimyo === 'oda' && !isPlayerLord(st, c.gid) && st.provinces[c.pid].owner === 'oda') && new Set(C.map(c => c.gid)).size === C.length && new Set(C.map(c => c.kind)).size === C.length;
      s.draw(document.querySelector('canvas').getContext('2d'), game); s._overlayButtons().find(b => b.jp === '火を落とす').action(); for (let i = 0; i < 30; i++) s.update(.1, game); o.once = !s.overlay; const seen = JSON.parse(JSON.stringify(st)); o.save = JSON.stringify(seen.hearth) === JSON.stringify(st.hearth) && seen.hearth.seen;
      // 全種類: 出る状況があり、取ると費用が減り、当たり・外れの両方で決着がつく
      const roll = window.srand; o.kinds = {}; o.bad = [];
      for (const k of Object.keys(E.KIND)) for (const win of [true, false]) { s = mk(); st = s.state; const K = E.KIND[k], own = ownedProvinces(st, 'oda'), pid = own.find(q => neighborsOf(q).some(n => st.provinces[n] && s._isFoe(st.provinces[n].owner)) && st.provinces[q].generals.some(g => !isPlayerLord(st, g))) || own[0], p = st.provinces[pid]; p.minchu = 30; p.development = 50; p.soldiers = 3000; st.daimyo.oda.rice = 1;
        const men = p.generals.filter(g => !isPlayerLord(st, g)), gid = men[0], pal = men[1] || men[0], to = neighborsOf(pid).find(n => st.provinces[n] && s._isFoe(st.provinces[n].owner)); st.provinces[to].soldiers = 1500; st.generals[gid].loyalty = 60; if (k === 'go') st.generals[pal].loyalty = 40; const f = { pid: to, n: 1500 };
        o.kinds[k] = K.at(st, p, pid, f, { left: 1, sad: pal }) > 0; st.hearth = { turn: st.turn, seen: true, cards: [{ gid, kind: k, pid, to: K.far ? to : null, who: K.who ? pal : null }] }; const g0 = st.daimyo.oda.gold, t0 = E.take(st, 0), twice = E.take(st, 0), paid = g0 - st.daimyo.oda.gold === K.cost;
        st.turn += K.mo; if (K.won && win) st.provinces[to].owner = 'oda'; window.srand = () => win ? 0 : .999; const snap = () => JSON.stringify([st.daimyo.oda.gold, st.daimyo.oda.rice, st.provinces[pid], st.provinces[to].soldiers, st.generals[pal].loyalty]), b = snap(), log = E.monthly(st, foe); window.srand = roll; const rc = E.rec(st, gid), L = st.generals[gid].loyalty;
        if (!(t0 && !twice && paid && !E.jobs(st).length && log.length === 1 && log[0].includes(win ? '当たり' : '外れ') && rc.hit === +win && rc.miss === +!win && (k === 'go' && pal === gid ? true : win ? L > 60 : L < 60) && (!win || k === 'dare' || snap() !== b))) o.bad.push(k + (win ? '当' : '外')); }
      // 二件まで・金が足りない・城を失った
      s = mk(); st = s.state; const men = ownedProvinces(st, 'oda').flatMap(q => st.provinces[q].generals.filter(g => !isPlayerLord(st, g)).map(g => [g, q])).slice(0, 3); st.hearth = { turn: st.turn, seen: true, cards: men.map((m, i) => ({ gid: m[0], pid: m[1], kind: ['field', 'market', 'pot'][i], to: null, who: null })) }; st.daimyo.oda.gold = 10; o.poor = !E.take(st, 0); st.daimyo.oda.gold = 5000; o.max = E.take(st, 0) && E.take(st, 1) && !E.take(st, 2);
      st.provinces[men[0][1]].owner = 'imagawa'; st.provinces[men[1][1]].owner = 'imagawa'; st.turn += 5; o.lost = E.monthly(st, foe).length === 0 && !E.jobs(st).length;
      // 人柄の偏り: 同じ見込みでも豪胆な者ほど強気に言う
      const all = DATA.generals.map(g => g.id), odds = t => { const G = all.filter(g => E.temper(g) === t); return G.length > 20 ? E.TEMPER[t].off : null; }; o.bias = odds('bu') > odds('sei') && odds('sei') > odds('tou') && odds('chi') !== null; const by = {}; all.forEach(g => { const c = Math.round(E.chance(g, 'field') * 50); (by[c] = by[c] || {})[E.temper(g)] = E.claim({ gid: g, kind: 'field' })[0]; }); const pr = Object.values(by).filter(x => x.bu != null && x.tou != null); o.boast = pr.length > 3 && pr.every(x => x.bu >= x.tou) && pr.some(x => x.bu > x.tou);
      delete st.hearth; delete st.hearthJobs; delete st.hearthRec; E.monthly(st, foe); st.hearthQuiet = true; if (st.hearth) st.hearth.seen = false; s.overlay = null; for (let i = 0; i < 30; i++) s.update(.1, game); o.quiet = !s.overlay; return o;
    });
    const j = JSON.stringify(r); say(15, r.open && r.who, '月が替わると家臣が考えを出し、囲炉裏の窓が開く', j); say(15, r.once && r.save && r.quiet, '窓は一度だけ開き、「待たせる」にすれば自分からは開かない', j); say(15, Object.values(r.kinds).every(Boolean) && Object.keys(r.kinds).length >= 9 && !r.bad.length, '全種類の札が、費用・当たり・外れ・記録まで働く', r.bad.join() || Object.keys(r.kinds).length + '種');
    say(15, r.poor && r.max && r.lost, '金が足りない札と三件目は取れず、城を失えば仕事は流れる', j); say(15, r.bias && r.boast, '見立ては人柄で偏る（豪胆は強気、慎重は控えめ）', j);
    await done(p);
  })());
  if (want(16)) jobs.push((async () => {
    const p = await open({});
    const r = await p.evaluate(async () => {
      const Y = SengokuBounty, o = {}, G = Y.GOODS, s = __map(), st = s.state, N = SENGOKU_NETWORK, me = st.playerDaimyo, q = s._mapPx(); st.uprisings = []; st.hearthQuiet = true; s.update = () => {}; for (let i = 0; i < 300 && !Object.keys(Y.ART).every(k => Y.sprite(k)); i++) await new Promise(r => setTimeout(r, 100));
      const f = new Image(); f.src = 'assets/sengoku/map/terrain-field.webp'; await f.decode(); const c = document.createElement('canvas'); c.width = N.w; c.height = N.h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(f, 0, 0, N.w, N.h); const d = x.getImageData(0, 0, N.w, N.h).data, sdf = (a, b) => (d[(Math.round(b) * N.w + Math.round(a)) * 4] - 128) / 8;
      o.n = G.length; o.pid = G.filter(g => !DATA.provById[g.pid] || !st.provinces[g.pid] || !SPECIALTY_PRODUCTS[g.pid] || !Y.ART[g.art]).map(g => g.id); o.uniq = new Set(G.map(g => g.pid)).size === G.length && new Set(G.map(g => g.id)).size === G.length;
      o.karamushi = G.some(g => g.jp.includes('青苧') && g.art === 'ramie' && /越後/.test(DATA.provById[g.pid].nameJP)); o.sea = G.filter(g => sdf(g.x, g.y) < 2).map(g => g.jp); o.near = []; G.forEach((a, i) => G.slice(i + 1).forEach(b => { if (Math.abs(a.x - b.x) < 20 && Math.abs(a.y - b.y) < 13) o.near.push(a.jp + '×' + b.jp); }));
      const B = document.createElement('canvas'); B.width = W; B.height = H; const z = B.getContext('2d', { willReadFrequently: true }), look = (g, zoom) => { s.cam.zoom = zoom; s.cam.cx = q.x + g.x * q.k; s.cam.cy = q.y + g.y * q.k; s._clampCam(); return Y.where(s, g); }, fill = w => { const a = Math.round(w.w * .72), b = Math.round(w.w * .42), D = z.getImageData(Math.round(w.x - a / 2), Math.round(w.y - b / 2), a, b).data; let n = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 60) n++; return n / (a * b); };
      o.hidden = []; o.blank = []; o.tap = []; for (const g of G) { const w = look(g, zoomFromPct(250)); z.clearRect(0, 0, W, H); z.save(); s._camApply(z); s._drawCastleLayer(z); z.restore(); if (fill(w) > .1) o.hidden.push(g.jp); z.clearRect(0, 0, W, H); Y.drawMap(z, s); if (fill(w) < .3) o.blank.push(g.jp); s.overlay = null; s._activateMapPoint(game, w.x, w.y, []); if (!s.overlay || s.overlay.type !== 'bounty' || s.overlay.g !== g) o.tap.push(g.jp); else s.draw(document.querySelector('canvas').getContext('2d'), game); s.overlay = null; }
      look(G[0], zoomFromPct(249)); o.far = Y.drawMap(z, s) === 0 && !Y.pick(s, W / 2, H / 2); let calls = 0; const org = s._drawMap; s.cam.zoom = zoomFromPct(250); const dm = Y.drawMap; Y.drawMap = (...a) => { calls++; return dm(...a); }; s._drawMap(z); Y.drawMap = dm; o.wired = calls === 1;
      // 育てる・旬・持ち主
      const g = G.find(v => v.id === 'karamushi'), P = st.provinces[g.pid], D = st.daimyo[me], foe = Object.keys(st.daimyo).find(k => k !== me); P.owner = foe; D.gold = 9000; o.theirs = !Y.grow(st, g.pid); G.forEach(v => { if (st.provinces[v.pid].owner === me) st.provinces[v.pid].owner = foe; }); st.month = g.m; o.none = Y.monthly(st).length === 0 && D.gold === 9000;
      P.owner = me; const inc = () => s._tradeStats().goods.find(v => v.pid === g.pid).bonus, b0 = inc(), g0 = D.gold; Y.monthly(st); const y0 = D.gold - g0, g1 = D.gold, ok = Y.grow(st, g.pid); o.paid = ok && g1 - D.gold === 90 && P.craft === 1; Y.grow(st, g.pid); Y.grow(st, g.pid); o.top = P.craft === 3 && !Y.grow(st, g.pid); const g2 = D.gold; Y.monthly(st); o.more = y0 > 0 && D.gold - g2 > y0 * 3 && inc() === b0 + 60; st.month = g.m % 12 + 1; const g3 = D.gold; Y.monthly(st); o.off = D.gold - g3 === 60;
      o.kinds = {}; for (const k of ['cloth', 'food', 'war', 'craft']) { const v = G.find(u => Y.ART[u.art].g === k), Q = st.provinces[v.pid]; Q.owner = me; Q.craft = 0; Q.minchu = 50; st.month = v.m; const b = JSON.stringify([D.gold, D.rice, Q.soldiers, Q.minchu]); Y.monthly(st); o.kinds[k] = b !== JSON.stringify([D.gold, D.rice, Q.soldiers, Q.minchu]); }
      const back = JSON.parse(JSON.stringify(st)); o.save = back.provinces[g.pid].craft === 3; o.bad = [undefined, null, 'x', NaN, -4, 99, {}].map(v => Y.levelOf({ craft: v })).join() === '0,0,0,0,0,3,0'; D.gold = 0; P.craft = 0; o.poor = !Y.grow(st, g.pid); return o;
    });
    const j = JSON.stringify(r); say(16, r.n >= 45 && !r.pid.length && r.uniq && r.karamushi, '各地に特産品があり、越後に青苧がある', r.n + '品 ' + r.pid.join()); say(16, !r.sea.length && !r.near.length && !r.hidden.length, '産地は陸の上で、重ならず、城の札に隠れない', [...r.sea, ...r.near, ...r.hidden].join('、') || '0件');
    say(16, r.wired && r.far && !r.blank.length && !r.tap.length, '寄ると産地の絵が描かれ、押すと窓が開く', [...r.blank, '/', ...r.tap].join(' ')); say(16, r.theirs && r.none && r.paid && r.top && r.more && r.off && r.poor && Object.values(r.kinds).every(Boolean), '育てると稼ぎと旬の恵みが増え、他家の産地は育てられない', j); say(16, r.save && r.bad, '保存に残り、古い記録や壊れた値でも動く', j);
    await done(p);
  })());
  if (want(17)) jobs.push((async () => {
    const p = await open({});
    const r = await p.evaluate(async () => {
      const E = SengokuKei, o = {}, roll = Math.random, m = __map(), st = m.state; st.hearthQuiet = true;
      const fight = (opt = {}) => { const c = m._buildBattleContext('mutsu', 'dewa', 4000, st.provinces.mutsu.generals.slice(0, 5)); c.battleType = opt.type || 'field'; c.defender.soldiers = 4000; c.weather = opt.weather || 'clear'; st.pendingBattle = c; game.changeScene(new BattleScene(st)); const B = game.scene; B._live = B.update; B.update = () => {}; if (opt.raw) return B;
        for (const k in B.terrainMap) B.terrainMap[k] = c.battleType === 'naval' ? 'water' : 'plain'; B.kei.ki = { atk: 6, def: 3 }; B.stacks = ['atk', 'atk', 'def', 'def', 'def'].map((side, i) => { const S = B.stacks.find(s => s.side === side); return Object.assign({}, S, { id: 'x' + i, count: 1000, count0: 1000, stat: { tou: 60, bu: 60, chi: side === 'atk' ? 80 : 60, sei: 50 }, type: c.battleType === 'naval' ? 'koyabune' : 'spear', col: [8, 2, 8, 9, 14][i], row: [11, 13, 8, 8, 3][i] }); }); return B; };
      const cast = (B, id, t, luck = 0) => { Math.random = () => luck; const v = E.cast(B, game, id, B.stacks[0], t || B.stacks[0]); Math.random = roll; return v; }, sum = (B, side) => B.stacks.filter(s => s.side === side).reduce((n, s) => n + s.count, 0); let B, a, e, f;
      o.start = (() => { const Q = fight({ raw: 1 }); return Q.kei && Q.kei.ki.atk >= 2 && Q._buttons().some(b => (b.jp || '').startsWith('計略')); })();
      B = fight(); [a, , e, f] = B.stacks; let v = cast(B, 'fire', e); o.fire = v.ok && e.count < 1000 && B.kei.ki.atk === 4 && !!B.kei.fires['8,8'] && a.hasAttacked && !E.check(B, 'fire', a).ok; B.kei.wind = 0; f.col = 12; a.col = 9; a.row = 8; const own = a.count; Math.random = () => .4; const wasRound = B.round; B.round = 1; E.phase(B, game); const lit = !!B.kei.fires['9,8']; E.phase(B, game); Math.random = roll; o.spread = lit && a.count < own; B.round = wasRound;
      o.wet = ['rain', 'storm', 'snow'].every(w => { const Q = fight({ weather: w }); return !E.check(Q, 'fire', Q.stacks[0]).ok && !E.check(Q, 'ox', Q.stacks[0]).ok; });
      B = fight(); [a, , e, f] = B.stacks; e.col = 8; e.row = 9; f.col = 8; f.row = 7; v = cast(B, 'ox', e); o.ox = v.ok && e.count < 900 && f.count < 900 && e._confusedT > 0; a.hasAttacked = false; B.kei.ki.atk = 6; o.once = !E.check(B, 'ox', a).ok;
      B = fight(); o.dry = !E.check(B, 'flood', B.stacks[0]).ok; [a, , e, f] = B.stacks; const mate = B.stacks[1]; mate.col = 7; mate.row = 9; B.terrainMap['8,9'] = B.terrainMap['7,9'] = 'river'; v = cast(B, 'flood', e); o.flood = v.ok && e.count < 900 && e._stunT > 0 && mate.count < 1000 && B.stacks[4].count === 1000;
      B = fight(); [a, , e] = B.stacks; v = cast(B, 'feint', e); o.feint = v.ok && hexDist(a.col, a.row, e.col, e.row) === 1 && e._exposedT > 0; const hit = x => { let n = 0; Math.random = () => .5; for (let i = 0; i < 8; i++) { const A = Object.assign({}, a, { count: 1000 }), D = Object.assign({}, e, { count: 1000, _exposedT: x }); n += B._resolveMelee(A, D).defLoss; } Math.random = roll; return n; }; o.gap = hit(1) > hit(0) * 1.2;
      B = fight(); [a, , e] = B.stacks; o.forest = !E.check(B, 'lurk', a).ok; B.terrainMap[a.col + ',' + a.row] = 'forest'; v = cast(B, 'lurk'); B.stacks = [a, e, B.stacks[4], B.stacks[1]]; B.kei.ki.def = 0; e.col = a.col; e.row = a.row - 1; const h0 = a.count, e0 = e.count; B._endPlayerPhase(game); o.lurk = v.ok && a.count === h0 && e.count < e0 && !a._lurk && E.PLOYS.length === 12;
      B = fight(); [a, , e, f] = B.stacks; v = cast(B, 'discord', e); o.discord = v.ok && e.count < 1000 && f.count < 1000 && f._confusedT > 0;
      B = fight(); [a, , e, f] = B.stacks; o.full = !E.check(B, 'empty', a).ok; a.count = 500; v = cast(B, 'empty'); const at = [e.col, e.row]; B.kei.ki.def = 0; B._endPlayerPhase(game); o.empty = v.ok && a.count === 500 && e.col === at[0] && e.row === at[1];
      B = fight({ type: 'naval' }); [a, , e, f] = B.stacks; v = cast(B, 'chain', e); const ep = [e.col, e.row, f.col, f.row].join(); a.hasAttacked = false; const w2 = E.cast.length && cast(B, 'fire', e); const both = e.count < 1000 && f.count < 1000; a.col = 1; a.row = 14; B.stacks[1].row = 14; B.kei.ki.def = 0; B._endPlayerPhase(game); o.chain = v.ok && w2 && w2.ok && both && [e.col, e.row, f.col, f.row].join() === ep;
      B = fight(); [a, , e] = B.stacks; e.type = 'bow'; v = cast(B, 'straw'); const k0 = B.kei.ki.atk; Math.random = () => .5; const w1 = B._resolveMelee(Object.assign({}, e, { col: 8, row: 9, count: 1000 }), a).defLoss; a._decoyT = 0; a.count = 1000; const w0 = B._resolveMelee(Object.assign({}, e, { col: 8, row: 9, count: 1000 }), a).defLoss; Math.random = roll; o.straw = v.ok && B.kei.ki.atk === k0 + 1 && w1 < w0 * .6;
      // 挟み撃ち: 真向かいに味方がいるときだけ／三隊で囲んだときだけ／三隊が近くにいるときだけ
      B = fight(); [a, , e, f] = B.stacks; let k2 = B.stacks[1]; a.col = 7; a.row = 8; e.col = 8; e.row = 8; f.col = 8; f.row = 5; [k2.col, k2.row] = E.downwind(8, 8, 2); let side1 = !E.check(B, 'pincer', a).ok; for (let w = 0; w < 6; w++) for (let u = 0; u < 6; u++) if (u !== w) { [a.col, a.row] = E.downwind(8, 8, w); [k2.col, k2.row] = E.downwind(8, 8, u); if (E.check(B, 'pincer', a).ok !== (hexDist(a.col, a.row, k2.col, k2.row) === 2 && [[0, 1], [2, 5], [3, 4]].some(q => q.includes(w) && q.includes(u)))) side1 = false; } a.col = 7; a.row = 8; k2.col = 9; k2.row = 8; const two = !E.check(B, 'three', a).ok && !E.check(B, 'ten', a).ok; v = cast(B, 'pincer', e); const ec = e.count, ep2 = [e.col, e.row].join(), sm = sum(B, 'atk'); B.kei.ki.def = 0; f.col = 14; f.row = 2; B.stacks[4].row = 2; B._endPlayerPhase(game); o.pincer = v.ok && ec < 900 && [e.col, e.row].join() === ep2 && sum(B, 'atk') === sm;
      const trio = () => { const Q = fight(), [q, w, z] = Q.stacks; q.col = 7; q.row = 8; z.col = 8; z.row = 8; w.col = 9; w.row = 8; const x3 = Object.assign({}, w, { id: 'x9' }); [x3.col, x3.row] = E.downwind(8, 8, 4); Q.stacks.push(x3); Q.stacks[3].col = 8; Q.stacks[3].row = 7; return Q; };
      B = trio(); [a, , e, f] = B.stacks; v = cast(B, 'three', e); o.three = v.ok && e.count < 850 && e._exposedT > 0 && f.count === 1000; B = trio(); [a, , e, f] = B.stacks; v = cast(B, 'ten', e); a.hasAttacked = false; B.kei.ki.atk = 6; o.ten = v.ok && e.count < 900 && f.count < 950 && f._confusedT > 0 && B.stacks[4].count === 1000 && !E.check(B, 'ten', a).ok; o.shape = side1 && two;
      B = fight(); [a, , e] = B.stacks; const p1 = E.chance(B, 'fire', a, e); v = cast(B, 'fire', e, .99); a.hasAttacked = false; o.seen = !v.ok && e.count === 1000 && B.kei.ki.def === 4 && E.chance(B, 'fire', a, e) < p1 - .1; a.stat.chi = 20; o.wits = E.chance(B, 'discord', a, e) < .4; B.kei.ki.atk = 0; o.empty0 = !E.check(B, 'discord', a).ok;
      // 画面から: 計略→札→的
      B = fight(); [a, , e] = B.stacks; const cv = document.querySelector('canvas').getContext('2d'); B._buttons().find(b => (b.jp || '').startsWith('計略')).action(game); const cards = B._buttons().filter(b => b._ploy); B.draw(cv, game); cards.find(b => b._ploy === 'fire').action(game); B.draw(cv, game); const c = hexCenter(e.col, e.row), sc = { x: (c[0] - B.cam.cx) * B.cam.zoom + W / 2, y: (c[1] - B.cam.cy) * B.cam.zoom + H / 2 }; B._handleGridClick(game, sc); o.ui = cards.length === 12 && B.kei.log.length === 1 && !B.kei.aim; for (let i = 0; i < 30; i++) { B._live(.1, game); B.draw(cv, game); }
      // 通し: 委任で最後まで。敵も味方も使う
      let mine = 0, theirs = 0, end = 0, mob = 0; for (let n = 0; n < 14; n++) { B = fight({ raw: 1, type: n % 5 === 4 ? 'naval' : n % 5 === 3 ? 'siege' : 'field' }); if (n === 13) B.ctx.uprising = { pid: 'dewa', n: 100 }; B._toggleBattleDelegate(game); for (let i = 0; i < 900 && !B.over; i++) B._live(.5, game); end += B.over ? 1 : 0; const L = B.kei.log.filter(l => l.id !== 'spring'); mine += L.filter(l => l.side === 'atk').length; const t = L.filter(l => l.side === 'def').length; if (n === 13) mob = t; else theirs += t; } Object.assign(o, { mine, theirs, end, mob }); return o;
    });
    const j = JSON.stringify(r), all = (...k) => k.every(x => r[x]), bad = Object.keys(r).filter(k => r[k] === false).join(); say(17, all('start', 'ui'), '計略の札から選び、的を押すと計がかかる', bad); say(17, all('fire', 'ox', 'flood', 'feint', 'gap', 'lurk', 'discord', 'empty', 'chain', 'straw', 'pincer', 'three', 'ten'), '十二の計がどれも効く', bad); say(17, all('spread', 'wet', 'dry', 'forest', 'full', 'once', 'empty0', 'shape'), '火は風下へ広がり味方も焼く。雨・川・森・機の決まりを守る', bad); say(17, all('seen', 'wits'), '知恵の差と読みで見破られ、敵の機が増える', bad); say(17, r.end === 14 && r.mine > 3 && r.theirs > 3 && r.mob === 0, '委任でも最後まで進み、敵も計を使う', j);
    await done(p);
  })());
  if (want(18)) jobs.push((async () => {
    const p = await open({});
    const r = await p.evaluate(async () => {
      const E = SengokuOmen, VH = H, o = {}, roll = window.srand, wait = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 200 && !(ASSETS.img.mapLayerField && (ASSETS.img.mapLayerField.naturalWidth || ASSETS.img.mapLayerField.width)); i++) await wait(100);
      const mk = () => { const st = buildGameState(1560, 'takeda', 'normal'), s = new MapScene(st); st.hearthQuiet = true; game.changeScene(s); s._syncBgm = () => {}; s.overlay = null; st.daimyo.takeda.gold = 5000; st.daimyo.takeda.rice = 200; return s; }, mine = st => ownedProvinces(st, 'takeda'), sea = Object.keys(DATA.provById).filter(E.shore);
      const seedOf = (k, st) => k === 'erupt' ? '浅間山' : k === 'famine' ? ['kai'] : k === 'catch' ? sea.find(q => st.provinces[q] && st.provinces[q].owner) : k === 'typhoon' ? Object.keys(DATA.provById).find(E.south) : k === 'blizzard' ? Object.keys(DATA.provById).find(E.snowy) : 'kai';
      // 十の出来事: 起きると国の数字が動き、敵の国にも同じように降りかかる
      const val = st => Object.keys(st.provinces).map(q => { const x = st.provinces[q]; return [x.owner, x.development || 0, x.minchu ?? 60, x.soldiers]; }), okNum = st => Object.values(st.provinces).every(x => [x.development || 0, x.minchu ?? 60].every(v => v >= 0 && v <= 100) && x.soldiers >= 0) && Object.values(st.daimyo).every(d => Number.isFinite(d.gold) && Number.isFinite(d.rice || 0)); let s = mk(), st = s.state; o.bad = []; let foe = 0;
      for (const k in E.KINDS) { s = mk(); st = s.state; if (['catch', 'typhoon', 'blizzard'].includes(k)) { st.provinces[seedOf(k, st)].owner = 'takeda'; } const a = val(st), e = E.strike(st, k, seedOf(k, st)), b = val(st), G = E.KINDS[k].good; const dev = a.reduce((n, x, i) => n + b[i][1] - x[1], 0), mind = a.reduce((n, x, i) => n + b[i][2] - x[2], 0); a.forEach((x, i) => { if (x[0] !== 'takeda' && x.join() !== b[i].join()) foe++; }); if (!e || !E.mineOf(st, e).length || !(G ? mind > 0 : mind < 0) || (['quake', 'erupt', 'flood', 'typhoon', 'blizzard', 'drought'].includes(k) && dev >= 0) || !okNum(st) || !E.line(st, e).includes(E.KINDS[k].jp)) o.bad.push(k);
        const ev = E.ask(st), snap = () => JSON.stringify([st.daimyo.takeda.gold, st.daimyo.takeda.rice, st.provinces]); if (!ev || ev.choices.length !== 3 || E.ask(st)) o.bad.push(k + 'の裁き'); else { const full = JSON.stringify(st); for (let i = 0; i < 3; i++) { const S = JSON.parse(full); const q = JSON.stringify(S.provinces) + S.daimyo.takeda.rice + S.daimyo.takeda.gold, t = ev.choices[i].effect(S); if (!t.startsWith('【裁き】') || q === JSON.stringify(S.provinces) + S.daimyo.takeda.rice + S.daimyo.takeda.gold || !okNum(S)) o.bad.push(k + 'の裁き' + i); } if (k === 'famine') { ev.choices[0].effect(st); o.relief = !st.omens.some(x => x.kind === 'famine' && E.mineOf(st, x).length); } } } o.foe = foe > 6;
      s = mk(); st = s.state; E.strike(st, 'quake', 'kai'); st.daimyo.takeda.gold = 0; st.daimyo.takeda.rice = 0; const po = E.ask(st); o.poor = po.choices[0].on === false && po.choices[1].on === false && po.choices[2].on !== false; E.strike(st, 'quake', 'kai'); st.turn += 5; o.late = E.ask(st) === null;
      // 備え: 堤・義倉・根固めの有る無しで、同じ災いの傷が変わる
      const hurt = (k, key, n) => { const S = mk().state; window.srand = () => .5; const q = S.provinces.kai; q.development = 80; q.minchu = 80; q[key] = n; E.strike(S, k, k === 'famine' ? ['kai'] : 'kai'); window.srand = roll; return 160 - q.development - q.minchu; }, L = [0, 1, 2, 3].map(n => hurt('flood', 'dike', n)); o.dike = L[0] > L[1] && L[1] > L[2] && L[2] > L[3] && L[3] <= 3; o.gran = hurt('poor', 'granary', 2) < hurt('poor', 'granary', 0) && hurt('famine', 'granary', 2) < hurt('famine', 'granary', 0); o.brace = hurt('quake', 'brace', 1) < hurt('quake', 'brace', 0) * .6; o.L = L;
      // 長い年月: 季節と土地の決まり。凶作のあと蔵が細いと飢饉になる
      const seen = {}, own = {}; o.rule = true; for (let g = 0; g < 4; g++) { s = mk(); st = s.state; let old = []; for (let t = 0; t < 240; t++) { st.month = t % 12 + 1; st.turn++; mine(st).forEach(q => { st.provinces[q].development = 50; st.provinces[q].minchu = 60; }); const lg = E.monthly(st); for (const e of st.omens) { if (old.includes(e)) continue; seen[e.kind] = (seen[e.kind] || 0) + 1; if (E.mineOf(st, e).length) own[e.kind] = (own[e.kind] || 0) + 1; const M = st.month; if ((e.kind === 'flood' && (M < 6 || M > 9 || !e.pids.every(q => E.river(q) && E.river(q).i === e.river))) || (e.kind === 'harvest' && M !== 9) || (e.kind === 'typhoon' && (M < 8 || M > 10)) || (e.kind === 'blizzard' && (![12, 1, 2].includes(M) || !e.pids.every(E.snowy))) || (e.kind === 'drought' && (M < 6 || M > 8)) || (e.kind === 'catch' && !e.pids.every(E.shore)) || (e.kind === 'erupt' && !SENGOKU_NETWORK.peaks.some(v => v.ja === e.peak))) o.rule = false; } old = st.omens.slice(); st.omenAsk = null; if (!okNum(st) || !Array.isArray(lg)) o.rule = false; } } o.seen = seen; o.own = own; const yr = Object.values(own).reduce((a, b) => a + b, 0) / 80; o.often = Object.keys(E.KINDS).every(k => seen[k] > 0) && yr > .5 && yr < 4; o.yr = yr;
      const starve = rice => { let n = 0; for (let i = 0; i < 60; i++) { const S = st; S.omens = []; S.month = 1; mine(S).forEach(q => { S.provinces[q].lean = 1; }); S.daimyo.takeda.rice = rice; E.monthly(S); if (S.omens.some(e => e.kind === 'famine' && E.mineOf(S, e).length)) n++; } return n; }; const thin = starve(0), fat = starve(9999); o.starve = [thin, fat]; o.lean = thin > 50 && fat < 15;
      // 凶作の月には飢饉へ進まない。凶作の裁きで粥を配れば、始まっていた飢饉も収まる。飢饉の被害は知らせに載る
      o.defer = true; { const S = st; for (let i = 0; i < 40; i++) { S.omens = []; S.omenAsk = null; S.month = 1; Object.values(S.provinces).forEach(x => { delete x.lean; }); S.daimyo.takeda.rice = 0; E.strike(S, 'poor', 'kai'); E.monthly(S); if (S.omens.some(e => e.kind === 'famine')) o.defer = false; } }
      { const S = mk().state; E.strike(S, 'poor', 'kai'); const f = E.strike(S, 'famine', ['kai']), q = E.ask(S); o.relieve = q.omen === 'poor'; q.choices[0].effect(S); o.relieve = o.relieve && !S.omens.some(e => e.kind === 'famine' && e.pids.includes('kai')); f.pids = ['kai']; o.toll = f.sum.men < 0 && f.sum.mind < 0 && !E.line(S, f).includes('被害なし'); }
      // 古い記録・壊れた記録・保存
      s = mk(); st = s.state; st.omens = [null, { kind: 'x' }, { kind: 'flood', left: 3, pids: ['nowhere'], at: [1, 1] }]; st.provinces.kai.dike = 'x'; E.monthly(st); o.old = E.dikeOf(st.provinces.kai) === 0 && okNum(st) && JSON.stringify(JSON.parse(JSON.stringify(st)).omens) === JSON.stringify(st.omens);
      // 家臣が備えを言い出す。甲斐の武田なら「信玄堤」
      const HT = SengokuHearth; o.name = HT.title(st, { kind: 'dike', pid: 'kai' }).jp === '信玄堤' && HT.title(st, { kind: 'dike', pid: 'shinano' }).jp === '霞の堤'; s = mk(); st = s.state; const D = {}; for (let i = 0; i < 160; i++) { delete st.hearth; st.turn++; st.month = 4; HT.monthly(st, q => s._isFoe(q)); ((st.hearth && st.hearth.cards) || []).forEach(c => { D[c.kind] = (D[c.kind] || 0) + 1; }); } o.D = [D.dike, D.granary, D.brace]; o.offer = o.D.every(n => n > 0); st.hearth = { turn: st.turn, seen: true, cards: [{ gid: st.provinces.kai.generals.find(g => !isPlayerLord(st, g)), pid: 'kai', kind: 'dike', to: null, who: null }] }; HT.take(st, 0); st.turn += 2; window.srand = () => 0; const hl = HT.monthly(st, () => false); window.srand = roll; o.build = E.dikeOf(st.provinces.kai) === 1 && hl[0].includes('信玄堤');
      // 画面: 月が替わると窓が開き、絵巻が流れる。地図に印が出る。絵は全部届く
      s = mk(); st = s.state; const mon = E.monthly; let e; E.monthly = x => { e = E.strike(x, 'flood', 'kai'); return [E.line(x, e)]; }; s._endTurn(game); for (let i = 0; i < 200 && !(s.overlay && s.overlay.ev && s.overlay.ev.omen); i++) { if (s.overlay) { if (s.overlay.type === 'defense') s._resolveDefense(game, false); else if (s.overlay.type !== 'event') break; else s.overlay = null; } if (st.awaitingFinalize) s._finalizeTurn(game); s.update(.1, game); } E.monthly = mon; const ov = s.overlay; o.win = !!ov && ov.type === 'event' && ov.ev.omen === 'flood'; if (o.win) { const c = s._cinema(); o.win = !!c && c.kind === 'flood'; c.skip(); for (let i = 0; i < 20; i++) s.update(.1, game); const g0 = st.provinces.kai.minchu, b = s._overlayButtons().find(b => (b.jp || '').startsWith('蔵を開いて')); if (b) b.action(game); o.win = o.win && !!b && st.provinces.kai.minchu > g0; }
      const names = Object.keys(SengokuBounty.ART).map(k => 'goods-' + k).concat(Object.keys(E.KINDS).map(k => 'omen-' + k)), im = await Promise.all(names.map(n => { const i = new Image(); i.src = 'assets/sengoku/scenes/' + n + '.webp'; return i.decode().then(() => i.naturalWidth >= 900, () => false); })); const flat = []; for (const k in E.KINDS) { const t = document.createElement('canvas'); t.width = 320; t.height = 180; const y = t.getContext('2d'); E.drawArt(k, y, 0, 0, 320, 180); for (let i = 0; i < 40 && !SengokuBounty.scene('omen-' + k); i++) await wait(100); E.drawArt(k, y, 0, 0, 320, 180); const d = y.getImageData(0, 0, 320, 180).data, u = new Set(); for (let i = 0; i < d.length; i += 4) u.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); if (u.size < 900) flat.push(k + u.size); } o.flat = flat; o.art = names.length === 30 && im.every(Boolean) && !flat.length; o.lost = names.filter((n, i) => !im[i]).join();
      o.mark = []; const cv = document.querySelector('canvas'), cx = cv.getContext('2d', { willReadFrequently: true }); for (const k in E.KINDS) { s = mk(); st = s.state; const x = E.strike(st, k, seedOf(k, st)); const q = s._mapPx(); s.cam.zoom = 5; s.cam.cx = q.x + x.at[0] * q.k; s.cam.cy = q.y + x.at[1] * q.k; const t = document.createElement('canvas'); t.width = 640; t.height = 360; const y = t.getContext('2d'); y.scale(640 / W, 360 / VH); y.fillText = y.strokeText = () => {}; E.drawMap(y, s); const d = y.getImageData(0, 0, 640, 360).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; if (n < 25) o.mark.push(k + n); } return o;
    });
    const j = JSON.stringify(r); say(18, !r.bad.length && r.foe && r.relief, '十の出来事が、敵味方の別なく国を動かし、裁きの三択がどれも効く', r.bad.join() || j); say(18, r.poor && r.late && r.old, '金や米が足りない裁きは選べず、古い記録も壊れた記録も読める', j); say(18, r.dike && r.gran && r.brace, '堤・義倉・根固めがあると傷が浅い', j);
    say(18, r.rule && r.often && r.lean && r.defer && r.relieve && r.toll, '季節と土地の決まりどおりに起き、凶作のあと蔵が細いと飢饉になる', j); say(18, r.name && r.offer && r.build, '家臣が備えを言い出し、甲斐の武田なら「信玄堤」になる', j); say(18, r.win && r.art && !r.mark.length, '窓と絵巻が開き、地図に印が出て、27枚の絵がすべて届く', j); await done(p);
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
} else { console.log('戦国風雲記 見た目と音の検査'); ng = (await run(browser, null, false, +((process.argv.find(a => /^--only=/.test(a)) || '').slice(7)) || undefined)).size; } // --only=11 で1項目だけ
await browser.close();
console.log(ng ? `\n✗ 失敗 ${ng}` : '\n✅ すべて合格');
process.exit(ng || process.exitCode ? 1 : 0);
