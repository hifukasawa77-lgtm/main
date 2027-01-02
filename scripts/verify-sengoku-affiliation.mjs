#!/usr/bin/env node
/*
 * verify-sengoku-affiliation.mjs — 武将がどの家に仕えているか（所属）が、ずれていないかを機械検査する
 *
 * 背景（2026-12-26 深澤報告）: 「米沢城の伊達家の面々がなぜか最上家の家臣団になっている」。
 * 城編集の確定がプレイ中の城主を全シナリオの初期城主として保存していたのが主因。ほかにも
 * 落城・歴史イベント・捕虜の処理で、城に他家の家臣が残る・当主が敵に仕える、が起きていた。
 * どれも例外もエラーも出ず、絵にも異常が出ないので起動検査は素通りする。
 *
 * 検査:
 *   1. 全シナリオの開始時に、武将の家＝城主／居場所と在城リストが1対1／故人が居ない／同じ名前が2人いない
 *   2. 開始時、家が健在なのに他家に仕える者がいない（史実で離れた LEFT_CLAN_SINCE だけ例外）
 *   3. 米沢城は全シナリオで伊達家の城で、在城の全員が伊達家
 *   4. 旧版が保存した汚染データ（米沢城=最上）が端末に残っていても、起動で正しい城主に戻る
 *   5. 利用者が城主を変えたシナリオだけ変わり、他のシナリオへ波及しない
 *   6. 30か月進めても 1 の条件が保たれ、当主が他家の家臣になっていない・当主が故人のままの家が無い
 *   7. 歴史イベントの家督相続が、次に始める新しいゲームの当主を書き換えない
 *   9. 渡島の松前大館は蠣崎氏、対馬の金石城は宗氏（全シナリオ）。両家を知らない古い記録にも、城・当主・家臣つきで登場する
 *   8. 例外0件（pageerror＋engine.errors）
 *
 * 使い方: node scripts/verify-sengoku-affiliation.mjs [--inject]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };
const INJECT = process.argv.includes('--inject');
const SCENARIOS = [1534, 1550, 1560, 1568, 1574, 1578, 1582, 1583];

// 故障の注入: [名前, 置換元, 置換後, 落ちるべき検査番号]
const FAULTS = [
  ['開始時の所属合わせをしない', 'settleStartingAffiliations(state, scn);\n', '\n', [1, 2]],
  ['汚染した城主の修復をしない', "try { if (localStorage.getItem(CASTLE_OWNER_FIX_STORE)) return 0; } catch(_){ }\n  let fixed=0;", 'return 0; let fixed=0;', [4]],
  ['控えのCSVを直さずに修復済みにする', 'const keptRows=kept?(fromSeed?parseCastlePositionCsv(kept):rows):[];', 'const keptRows=fromSeed?[]:rows;', [4]],
  ['変えた城主が再読み込みで戻る', '      reapplyOwnerOverridesAfterCsv();\n', '', [5]],
  ['城主交代の後始末をしない', 'if (!state || !state.provinces || !state.generals) return 0;\n  const away', 'return 0; const away', [6]],
  ['歴史イベントが当主の定義を直接書き換える', 'function setClanLord(state, did, gid){', "function setClanLord(state, did, gid){ const _d=DATA.scenarios.find(s=>s.id===state.scenarioId).daimyo.find(d=>d.id===did); if(_d)_d.lord=gid;", [7]],
  ['後から加わった大名を古い記録で起こさない', 'alive:fresh', 'alive:false', [9]],
  ['家督相続をしない', 'const heir=clanHeirOf(state,d.id); if (!heir) return;', 'return; const heir=null;', [6]],
];

function serve(patch) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
      if (rel === 'favicon.ico') { res.writeHead(204); res.end(); return; }
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      if (patch && rel === 'sengoku.html') { res.end(patch(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'))); return; }
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function launch() {
  const cands = [process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }, {}, { channel: 'chrome' }, { channel: 'msedge' }].filter(Boolean);
  let err; for (const o of cands) { try { return await chromium.launch(o); } catch (e) { err = e; } }
  throw err;
}

// ページ内で使う共通の点検（城に居る者の家＝城主、1対1、故人なし）
const PROBE = `window.__aff = st => { const bad=[], seen={}, nm=g=>DATA.genById[g]?DATA.genById[g].nameJP:g, away=generalsInTransit(st);
  Object.entries(st.provinces).forEach(([pid,p])=>p.generals.forEach(g=>{ if(away.has(g))return; const x=st.generals[g]; const at=CASTLE_NAMES[pid]||pid;
    if(seen[g]) bad.push('二重 '+nm(g)+'@'+at); seen[g]=1;
    if(!x.alive) bad.push('故人 '+nm(g)+'@'+at); if(x.daimyo!==p.owner) bad.push(nm(g)+'('+x.daimyo+')@'+at+'('+p.owner+')'); if(x.location!==pid) bad.push('居場所違い '+nm(g)+'@'+at); }));
  Object.entries(st.generals).forEach(([g,x])=>{ if(x.alive&&x.location&&!seen[g]&&!away.has(g)) bad.push('在城リストに無い '+nm(g)); });
  return bad; };`;

async function run(patch, quiet) {
  const server = await serve(patch), browser = await launch(); const failed = new Set();
  const say = (n, ok, text, detail) => { if (!ok) failed.add(n); if (!quiet) console.log(`${ok ? '  ✓' : '  ✗'} ${n}. ${text}${!ok && detail ? '\n      ' + detail : ''}`); };
  const pageErrors = [];
  const open = async init => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage(); p.on('pageerror', e => pageErrors.push(String(e.message)));
    // 端末に保存された城CSVが使われるのは、同梱CSVを取りに行けないとき（圏外など）だけ。その経路を通す
    if (init) { await p.addInitScript(init.fn, init.arg); if (!init.online) await p.route(/siro_ichi\.csv/, r => r.abort()); }
    // 絵は所属に関係しない。読まないほうが速い
    await p.route(/\.(webp|png|jpg)(\?|$)/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') }));
    await p.goto(`http://127.0.0.1:${server.address().port}/sengoku.html`);
    await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 120000 });
    await p.evaluate(PROBE); return p;
  };
  try {
    const p = await open();
    const start = await p.evaluate(ids => ids.map(sid => {
      const scn = DATA.scenarios.find(s => s.id === sid), st = buildGameState(sid, scn.daimyo.find(d => Object.values(scn.own).includes(d.id)).id, 'normal');
      const bad = __aff(st), names = {}, cross = [];
      Object.entries(st.generals).forEach(([g, x]) => { if (!x.alive || !x.location) return; const n = DATA.genById[g].nameJP; names[n] = (names[n] || 0) + 1;
        const h = homeClanId(st, g); if (h && h !== x.daimyo && !(LEFT_CLAN_SINCE[g] !== undefined && scn.year >= LEFT_CLAN_SINCE[g])) cross.push(n + '→' + x.daimyo); });
      const yid = Object.keys(st.provinces).find(k => CASTLE_NAMES[k] === '米沢城'), y = st.provinces[yid];
      return { sid, bad, dup: Object.keys(names).filter(n => names[n] > 1), cross, yOwner: y.owner, yBad: y.generals.filter(g => st.generals[g].daimyo !== 'date'), yN: y.generals.length };
    }), SCENARIOS);
    const bad1 = start.flatMap(r => [...r.bad, ...r.dup.map(n => '同名 ' + n)].map(x => r.sid + ' ' + x));
    say(1, !bad1.length, `開始時の所属が城主と一致（全${SCENARIOS.length}シナリオ）`, `${bad1.length}件: ` + bad1.slice(0, 6).join(' / '));
    const bad2 = start.flatMap(r => r.cross.map(x => r.sid + ' ' + x));
    say(2, !bad2.length, '家が健在なのに他家へ仕える者がいない', `${bad2.length}件: ` + bad2.slice(0, 6).join(' / '));
    const bad3 = start.filter(r => r.yOwner !== 'date' || r.yBad.length || !r.yN);
    say(3, !bad3.length, '米沢城は全シナリオで伊達家・在城者も全員伊達家', JSON.stringify(bad3.map(r => [r.sid, r.yOwner, r.yBad])));

    // 9. 蠣崎氏（城ごと後から加わった大名）
    const kk = await p.evaluate(ids => ids.flatMap(sid => [['松前大館', 'kakizaki'], ['金石城', 'so_tsushima']].flatMap(([castle, house]) => { const cap = Object.keys(CASTLE_NAMES).find(k => CASTLE_NAMES[k] === castle), fam = g => DATA.genById[g].family === house, out = [];
      const ok = (st, tag) => { const q = st.provinces[cap], d = st.daimyo[house]; if (!(q && q.owner === house && d && d.alive && d.rice > 0 && q.soldiers > 0 && q.generals.length && q.generals.every(fam) && q.generals.includes(daimyoDef(st, house).lord)) || __aff(st).length) out.push(sid + castle + tag + ' ' + (q && q.owner) + ' ' + __aff(st).slice(0, 2)); };
      const st = buildGameState(sid, 'shimazu', 'normal'); ok(st, ''); const old = JSON.parse(JSON.stringify(st)); delete old.provinces[cap]; delete old.daimyo[house];
      for (const g in old.generals) if (fam(g)) delete old.generals[g]; for (const k in old.diplomacy || {}) if (k.includes(house)) delete old.diplomacy[k];
      ok(new MapScene(old).state, '古い記録'); return out; })), SCENARIOS);
    say(9, !kk.length, '松前大館は蠣崎氏、対馬の金石城は宗氏。古い記録にも当主・家臣つきで登場する', kk.join(' / '));

    // 5. シナリオ別の城主変更
    const edit = await p.evaluate(() => { const own = sid => { const st = buildGameState(sid, 'shimazu', 'normal'), y = Object.keys(st.provinces).find(k => CASTLE_NAMES[k] === '米沢城'); return [st.provinces[y].owner, __aff(st).length, y]; };
      const y = own(1568)[2]; setScenarioCastleOwner(1568, y, 'mogami'); const a = own(1568), b = own(1574); setScenarioCastleOwner(1568, y, 'date'); return { a, b }; });
    say(5, edit.a[0] === 'mogami' && edit.a[1] === 0 && edit.b[0] === 'date', '城主の変更はそのシナリオだけに効く', JSON.stringify(edit));

    // 6. 長期進行
    const long = await p.evaluate(([ids, T]) => ids.map(sid => {
      const scn = DATA.scenarios.find(s => s.id === sid), st = buildGameState(sid, 'shimazu', 'normal'); st.delegateInternal = true; const out = [];
      // 当主が亡くなる場面を必ず1度つくる（寿命の乱数任せにしない）
      const v = daimyoOf(st).find(d => d.id !== 'shimazu' && st.generals[d.lord] && st.generals[d.lord].alive && Object.values(st.generals).filter(g => g.daimyo === d.id && g.alive).length > 4);
      takeGeneralOffCastle(st, v.lord); st.generals[v.lord].alive = false; st.generals[v.lord].daimyo = null;
      game.changeScene(new MapScene(st));
      for (let t = 0; t < T; t++) { const turn = st.turn; let i = 0;
        while (st.turn === turn && i++ < 60) { const s = game.scene; if (s.constructor.name !== 'MapScene') { game.changeScene(new MapScene(st)); continue; }
          if (s.overlay) { if (s.overlay.type === 'defense') s._resolveDefense(game, false); else if (s.overlay.type === 'gameover') { t = T; break; } else s.overlay = null; continue; } s._endTurn(game); }
        const b = __aff(st); if (b.length) out.push(sid + ' ' + st.turn + '月目 ' + b.slice(0, 2).join(',')); }
      daimyoOf(st).forEach(d => { const g = st.generals[d.lord], has = Object.values(st.provinces).some(q => q.owner === d.id); if (!has || !g) return;
        const staff = Object.values(st.generals).some(x => x.alive && x.daimyo === d.id);
        if (!g.alive && staff) out.push(sid + ' ' + d.nameJP + 'の当主が故人のまま'); if (g.alive && g.daimyo && g.daimyo !== d.id) out.push(sid + ' ' + d.nameJP + 'の当主が' + g.daimyo + 'に仕えている'); });
      return out; }).flat(), [quiet ? [1582] : [1534, 1568, 1582], quiet ? 12 : 30]);
    say(6, !long.length, '進行しても所属が保たれ、当主が他家に仕えない・故人のままにならない', `${long.length}件: ` + long.slice(0, 5).join(' / '));

    // 7. 家督相続が次のゲームへ漏れない
    const leak = await p.evaluate(() => { const before = DATA.scenarios.map(s => s.daimyo.map(d => d.id + d.lord).join()).join('|'); const st = buildGameState(1534, 'shimazu', 'normal');
      const ev = EARLY_GAME_EVENT_DEFS.find(e => e.id === 'yoshimoto-succession'); ev.effect(st); setClanLord(st, 'date', 'date_masamune');
      return { same: before === DATA.scenarios.map(s => s.daimyo.map(d => d.id + d.lord).join()).join('|'), im: daimyoDef(st, 'imagawa').lord, fresh: buildGameState(1534, 'shimazu', 'normal').lordHeirs || null }; });
    say(7, leak.same && leak.im === 'imagawa_yoshimoto' && !leak.fresh, '家督相続が次の新しいゲームへ漏れない', JSON.stringify(leak));
    const errs = await p.evaluate(() => (game.errors || []).map(e => String(e.key).slice(0, 160)));

    // 4. 旧版の汚染データ
    const ids = await p.evaluate(() => { const y = Object.keys(CASTLE_NAMES).find(k => CASTLE_NAMES[k] === '米沢城'); return { y, meta: CASTLE_META_STORE, csvKey: CASTLE_POS_CSV_STORE, csv: CASTLE_POS_SEED_CSV }; });
    const csv = ids.csv.split('\n').map(l => l.startsWith('米沢城,') ? l.replace(/伊達/g, '最上') : l).join('\n');
    const seed = { fn: a => { if (sessionStorage.getItem('__seeded')) return; sessionStorage.setItem('__seeded', '1'); localStorage.setItem(a.meta, JSON.stringify({ [a.y]: { castleName: '米沢城', daimyoId: 'mogami', deleted: false } })); localStorage.setItem(a.csvKey, a.csv); }, arg: { ...ids, csv } };
    const q = await open(seed);
    const chk = (w = q) => w.evaluate(() => [1534, 1568, 1582].map(sid => { const st = buildGameState(sid, 'shimazu', 'normal'), y = Object.keys(st.provinces).find(k => CASTLE_NAMES[k] === '米沢城'); return st.provinces[y].owner + ':' + __aff(st).length; }));
    const again = async (w = q) => { await w.reload(); await w.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 120000 }); await w.evaluate(PROBE); };
    const first = await chk(); await again(); const second = await chk();
    // 同梱CSVを読めた起動が先にあっても、端末の控えが直っていること（その後に取れない起動が来ると控えが使われる）
    const w = await open({ ...seed, online: true });
    // 自分で変えた城主は、同梱CSVを読み直しても残る（そのシナリオだけ）
    await w.evaluate(y => { setScenarioCastleOwner(1568, y, 'mogami'); }, ids.y); await again(w);
    const kept = await w.evaluate(y => [1568, 1574].map(sid => { const st = buildGameState(sid, 'shimazu', 'normal'); return st.provinces[y].owner + ':' + __aff(st).length; }), ids.y);
    await w.evaluate(y => { setScenarioCastleOwner(1568, y, 'date'); }, ids.y); await w.route(/siro_ichi\.csv/, t => t.abort()); await again(w); const offline = await chk(w);
    say(5, kept[0] === 'mogami:0' && kept[1] === 'date:0', '自分で変えた城主が再読み込みのあとも残る', JSON.stringify(kept));
    say(4, [...first, ...second, ...offline].every(v => v === 'date:0'), '端末に残った汚染データが起動で直る（再読み込み後も・同梱CSVを取れない時も）', JSON.stringify({ first, second, offline }));
    say(8, !errs.length && !pageErrors.length, '例外0件', [...errs, ...pageErrors].slice(0, 3).join(' / '));
  } finally { await browser.close(); server.close(); }
  return failed;
}

if (!INJECT) {
  console.log('戦国風雲記: 武将の所属の検査');
  const f = await run(); console.log(f.size ? `\n✗ ${f.size}項目が不合格` : '\n✓ 全9項目合格'); process.exit(f.size ? 1 : 0);
}
console.log('故障注入'); let miss = 0;
await Promise.all(FAULTS.map(async ([name, a, b, want]) => {
  const src = fs.readFileSync(path.join(ROOT, 'sengoku.html'), 'utf8').replace(/\r\n/g, '\n');
  if (!src.includes(a)) { miss++; console.log(`  ✗ ${name}: 置換元が見つからない（注入が空振り）`); return; }
  const f = await run(t => t.replace(a, () => b), true), hit = want.every(n => f.has(n));
  if (!hit) miss++; console.log(`  ${hit ? '✓ 検出' : '✗ すり抜け'} ${name}（落ちた検査: ${[...f].join(',') || 'なし'}）`);
}));
process.exit(miss ? 1 : 0);
