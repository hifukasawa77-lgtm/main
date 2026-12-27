/* 戦国風雲記の「歴史絵巻」と語りの検査。
   使い方: node scripts/verify-sengoku-emaki.mjs  ／ 故障注入: --inject （わざと壊した版を検査が見つけられるか） */
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), EM = '/assets/js/sengoku-emaki.js', CI = '/assets/js/sengoku-cinema.js', HT = '/sengoku.html', NA = '/assets/js/sengoku-narration.js';
const INJECT = [
  ['題の画面にボタンを出さない', HT, "jp:'歴史絵巻', en:'Illustrated Chronicle (narrated)'", "jp:'', en:''", 2],
  ['最後の頁を開けない', EM, "Math.ceil(this.list.length/PER)", "Math.floor(this.list.length/PER)", 2],
  ['声の表記を消す', EM, "CREDIT='語り VOICEVOX:青山龍星'", "CREDIT=''", 2],
  ['戻るを右上の丸ボタンの下へ', EM, "{x:W-500,y:44", "{x:W-340,y:44", 2],
  ['声を絵の時刻に合わせない', EM, "A().speak(b,t-n.shift[i],", "A().speak(b,0,", 3],
  ['一覧へ戻っても声を止めない', CI, "hush(){ if (this.tale) window.SengokuNarration.stop(); }", "hush(){ }", 3],
  ['音なしでも声を出す', EM, "voice.mute(A().mode==='off')", "voice.mute(false)", 3],
  ['30秒より短く終える', EM, 'const LEN=30', 'const LEN=24', 1],
  ['続けて流さない', EM, "if (was&&!c.playing&&this.auto", "if (false&&this.auto", 3],
  ['合戦の途中の歴史イベントに語りを付けない', HT, "if (ov.type==='historicalEvent') c.narrate(ev.id);", "", 4],
  ['一話の文を消す', NA, '"okehazama": ["永禄三年', '"okehazamx": ["永禄三年', 1],
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.css': 'text/css', '.mp3': 'audio/mpeg' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function run(inj) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errs = [], res = []; p.on('pageerror', e => errs.push(e.message)); const want = n => !inj || inj[4] === n;
  if (inj) await p.route('**' + inj[1] + '*', async r => { const s = fs.readFileSync(path.join(ROOT, inj[1]), 'utf8').replace(/": \["/g, '": ["'); const a = s.includes(inj[2]) ? inj[2] : inj[2].replace('": [', '":['), b = a === inj[2] ? inj[3] : inj[3].replace('": [', '":['); if (s.split(a).length !== 2) throw new Error('注入の置換元が1つでない: ' + inj[0]); r.fulfill({ body: s.replace(a, () => b), contentType: MIME[path.extname(inj[1])] }); });
  await p.goto(base + '/sengoku.html'); await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 90000 });
  const say = (n, ok, t, d = '') => res.push({ n, ok: !!ok, t, d: typeof d === 'string' ? d : JSON.stringify(d) });
  const tap = async f => { const q = await p.evaluate(f); if (!q) return false; await p.mouse.click(q[0], q[1]); await p.waitForTimeout(250); return true; };
  await p.evaluate(() => { window.at = b => { if (!b) return null; const r = canvas.getBoundingClientRect(); return [r.x + (b.x + b.w / 2) * r.width / W, r.y + (b.y + b.h / 2) * r.height / H]; }; });
  try {
    if (want(1)) { // 1: 全話に文・秒・声がそろい、秒が実際の声と合う
      const lines = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/sengoku-narration/lines.json'), 'utf8'));
      const r = await p.evaluate(async ({ lines, quick }) => {
        const D = SengokuNarrationData, ids = ALL_GAME_EVENT_DEFS.map(e => e.id), o = { n: ids.length, none: [], text: [], order: [], file: [], quiet: [], long: 0 };
        for (const k of ids) { const n = SengokuNarration.get(k); if (!n || !n.text) { o.none.push(k); continue; } if (JSON.stringify(n.text) !== JSON.stringify(lines[k])) o.text.push(k); const T = n.times; if (T.length !== n.text.length || T.some((t, i) => t[1] - t[0] < .6 || t[0] < (i ? T[i - 1][1] : 0))) o.order.push(k); if (Math.abs(n.length - 30) > .01 || n.length - T[T.length - 1][1] < 4) o.long++; }
        if (quick) return o; const ac = new OfflineAudioContext(1, 8, 8000), todo = ids.filter(k => SengokuNarration.get(k) && SengokuNarration.get(k).text);
        const one = async k => { const r = await fetch('assets/sengoku/narration/' + k + '.mp3'); if (!r.ok) { o.file.push(k); return; } const b = await ac.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0), T = SengokuNarration.get(k).raw; if (b.duration < T[T.length - 1][1] - .15 || b.duration > T[T.length - 1][1] + 4) o.file.push(k + b.duration.toFixed(1));
          const rms = (a, z) => { let s = 0, n = 0; for (let i = Math.floor(a * 8000); i < Math.min(d.length, z * 8000); i++) { s += d[i] * d[i]; n++; } return Math.sqrt(s / Math.max(1, n)); }; T.forEach((t, i) => { const v = rms(t[0], t[1]); if (v < .02 || (i && t[0] - T[i - 1][1] > .3 && rms(T[i - 1][1] + .08, t[0] - .08) > v * .5)) o.quiet.push(k + i); }); };
        await Promise.all([0, 1, 2, 3].map(async w => { for (let i = w; i < todo.length; i += 4) await one(todo[i]); })); return o; }, { lines, quick: !!inj });
      say(1, r.n > 100 && !r.none.length && !r.text.length && !r.order.length && !r.long, '全' + r.n + '話に語りの文と秒があり、どれも30秒で終わる', r); say(1, !r.file.length && !r.quiet.length, '声のファイルがすべてあり、字幕の秒と声の出る所が合う', { file: r.file, quiet: r.quiet });
    }
    const open = async () => { await p.evaluate(() => game.changeScene(new TitleScene())); await p.waitForTimeout(300); return tap(() => at(game.scene.buttons.find(b => b.jp === '歴史絵巻'))); };
    if (want(2)) { // 2: 題の画面から開き、全話を選べる
      const ok = await open(); say(2, ok && await p.evaluate(() => !!game.scene.emaki), '題の画面の「歴史絵巻」で一覧が開く');
      if (ok) { const r = await p.evaluate(() => { const E = game.scene.emaki, seen = new Set(), o = { words: [] }; let n = 0; const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { o.words.push(String(t)); return ft.call(this, t, ...a); };
          for (;;) { E.buttons().forEach(b => { if (b._card !== undefined) seen.add(E.list[b._card].id); }); E.draw(document.querySelector('canvas').getContext('2d')); const nx = E.buttons().find(b => b.jp === '次の頁'); if (!nx || nx.on === false || ++n > 60) break; nx.action(); } CanvasRenderingContext2D.prototype.fillText = ft;
          o.miss = ALL_GAME_EVENT_DEFS.filter(e => !seen.has(e.id) || !o.words.some(w => w.includes(e.nameJP))).map(e => e.id); o.credit = o.words.some(w => w.includes('VOICEVOX:青山龍星')); o.order = E.list.every((e, i) => !i || (e.year || 0) >= (E.list[i - 1].year || 0)); delete o.words;
          const c = canvas.getBoundingClientRect(), hit = []; const dom = ['bgmToggle', 'helpToggle'].map(i => document.getElementById(i).getBoundingClientRect()).filter(q => q.width); const look = () => E.buttons().forEach(b => { const x = c.x + b.x * c.width / W, y = c.y + b.y * c.height / H, w = b.w * c.width / W, h = b.h * c.height / H; if (b.x < 0 || b.x + b.w > W || b.y + b.h > H || dom.some(q => x < q.right && x + w > q.left && y < q.bottom && y + h > q.top)) hit.push(b.jp || b.label || b._card); }); look(); o.hit = hit; o.dom = dom.length; return o; });
        say(2, !r.miss.length && r.order, 'すべての歴史イベントが年代順に並び、頁をめくれば全部選べる', r.miss.join()); say(2, r.credit, '声の表記（VOICEVOX:青山龍星）が出ている'); say(2, !r.hit.length, '一覧のボタンが右上の丸ボタンや画面の外に重ならない', r); }
    }
    if (want(3)) { // 3: 選ぶと語りが絵の時刻に合って流れ、離れると黙る
      await p.evaluate(() => { SengokuBGM.setMode('all'); }); await open(); const now = () => p.evaluate(() => ({ t: game.scene.emaki.cine && game.scene.emaki.cine.t, now: SengokuNarration.now, T: SengokuNarration.now && SengokuNarration.get(SengokuNarration.now.id).times, id: game.scene.emaki.cine && game.scene.emaki.list[game.scene.emaki.at].id }));
      await p.evaluate(() => { const E = game.scene.emaki; E.page = Math.floor(E.list.findIndex(e => e.id === 'okehazama') / 12); }); await tap(() => { const E = game.scene.emaki; return at(E.buttons().find(b => b._card !== undefined && E.list[b._card].id === 'okehazama')); });
      await p.waitForFunction(() => SengokuNarration.now && SengokuNarration.now.at !== null, null, { timeout: 20000 }).catch(() => {}); await p.evaluate(() => { game.scene.emaki.cine.t = 9; }); await p.waitForTimeout(1200); let peak = 0, off = 0, one, heard = 0; for (let i = 0; i < 40; i++) { one = await now(); if (one.now) { peak = Math.max(peak, one.now.peak); const T = one.T; if (T.some(q => one.t > q[0] + .4 && one.t < q[1] - .1)) { heard++; off = one.now.at === null ? 9 : Math.max(off, Math.abs(one.now.at - one.t)); } } else off = 9; await p.waitForTimeout(120); }
      say(3, one.id === 'okehazama' && peak > .02 && heard > 5 && off < 1, '選んだ話の語りが、途中へ飛ばしても絵の時刻に合って鳴る', { peak, off, heard });
      await p.evaluate(() => { const T = SengokuNarration.get('okehazama').times; game.scene.emaki.cine.t = T[2][0] + .2; SengokuBGM.setMode('off'); }); await p.waitForTimeout(700); const mute = await p.evaluate(async () => { let m = 0; for (let i = 0; i < 10; i++) { const n = SengokuNarration.now; m = Math.max(m, n ? n.peak : 0); await new Promise(r => setTimeout(r, 70)); } return m; }); say(3, mute < .005, '音を「なし」にすると語りも黙る', String(mute)); await p.evaluate(() => SengokuBGM.setMode('all'));
      await p.evaluate(() => { const c = game.scene.emaki.cine; c.t = c.length - .2; }); await p.waitForFunction(() => game.scene.emaki.cine && game.scene.emaki.list[game.scene.emaki.at].id !== 'okehazama', null, { timeout: 6000 }).catch(() => {}); const nx = await now(); say(3, nx.id && nx.id !== 'okehazama', '終わると次の話へ続く', String(nx.id));
      await tap(() => at(game.scene.emaki.buttons().find(b => b.jp === '一覧へ戻る'))); const hush = await p.evaluate(() => [game.scene.emaki.cine === null, SengokuNarration.now === null]); say(3, hush[0] && hush[1], '一覧へ戻るとすぐに声が止まる', hush);
      await tap(() => at(game.scene.emaki.buttons().find(b => b.jp === '戻る'))); say(3, await p.evaluate(() => !game.scene.emaki && game.scene.buttons.some(b => b.jp === '歴史絵巻')), '「戻る」で題の画面へ戻る');
    }
    if (want(4)) { // 4: 遊んでいる最中の歴史イベントにも語りが付く
      const r = await p.evaluate(() => { const s = new MapScene(buildGameState(1560, 'oda', 'normal')); game.changeScene(s); s._save = () => {}; const ev = ALL_GAME_EVENT_DEFS.find(e => e.id === 'okehazama'); s.overlay = { type: 'historicalEvent', ev, event: ev }; let c = null; try { c = s._cinema(s.overlay, ev, ev.id); } catch (e) { return String(e); } return c ? { tale: !!c.tale, len: c.length } : null; }); say(4, r && r.tale && r.len > 15, 'ゲーム中の歴史イベントの動画にも語りが付く', r);
    }
  } catch (e) { say(9, false, '検査が途中で止まった', String(e.message).slice(0, 300)); }
  say(9, !errs.length, '例外が出ない', errs.join(' / ')); await p.close(); return res;
}
let bad = 0;
if (process.argv.includes('--inject')) { const q = INJECT.slice(), work = async () => { for (let i; (i = q.shift());) { const r = await run(i), hit = r.some(v => v.n === i[4] && !v.ok); if (!hit) bad++; console.log(hit ? '検出' : '見逃し', i[0], hit ? '' : JSON.stringify(r.filter(v => !v.ok))); } }; await Promise.all([work(), work()]); }
else for (const r of await run()) { if (!r.ok) bad++; console.log((r.ok ? 'OK ' : 'NG ') + r.n + '. ' + r.t + (r.ok ? '' : '  ' + r.d)); }
await browser.close(); server.close(); console.log(bad ? '不合格 ' + bad + '件' : 'すべて合格'); process.exit(bad ? 1 : 0);
