#!/usr/bin/env node
/*
 * verify-sengoku-history.mjs — 戦国風雲記の史実モード（AI大名が史実の年月に史実の城を攻める）を機械検査する
 *
 * 年表の城IDの打ち間違い・興るはずの家が興らない・史実に無い侵攻は、どれも例外を出さず、
 * 遊んでも気付きにくい。年表と盤を突き合わせ、実際に月を進めて確かめる。
 *
 * 使い方: node scripts/verify-sengoku-history.mjs [--inject [故障名の一部]] [--shot 保存先.png]
 *   --inject … 故障を仕込み、狙った検査が ✗ になることを確認する
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = 'assets/js/sengoku-history.js', HTML = 'sengoku.html', TEXT = [JS, HTML];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
// [名前, ファイル, 置換元, 置換後, 落ちるべき検査番号]
const FAULTS = [
  ['選んでも史実モードにならない', HTML, 'if (this.historical) st.historical=true;', '', 1],
  ['年表の城IDの打ち間違い', JS, "'稲葉山城の戦い','mino ", "'稲葉山城の戦い','minoo ", 2],
  ['年表の家が別の家', JS, "'mori','w','月山富田城の戦い'", "'otomo','w','月山富田城の戦い'", 3],
  ['AIが年表に無い城も攻める', HTML, 'SengokuHistory.mayAttack(st,d.id,nb) && ', '', 4],
  ['年表の侵攻が起きない', HTML, 'SengokuHistory.month(st, aiLog);', '', 4],
  ['途中の家が興らない', JS, "|| !found(st,e.clan)) return;", '|| true) return;', 5],
  ['興った家に家臣が来ない', JS, 'risen.forEach((parents,did)=>gather(st,did,parents));', '', 5],
  ['プレイヤーの城を戦わずに奪う', JS, '      if (mine){\n        if (underSiege', '      if (false){\n        if (underSiege', 6],
  ['同盟していても攻めてくる', JS, 'if (treaty(st,e.clan)){', 'if (false){', 7],
  ['同じ城へ二軍が重なる', JS, 'if (underSiege(st,pid)) return false;', '', 10],
  ['年表の出陣をした城が続けて動く', JS, 'st.provinces[src].hasActed=true;', '', 10],
  ['当主の死が月末まで伝わらない', JS, ' && hit.out.every((d,i)=>alive(d.lord,d.id)===hit.ok[i])', '', 11],
  ['他家へ移った当主が戻らない', JS, 'const recall=gid===lord && ', 'const recall=false && ', 12],
  ['プレイヤーの家臣まで当主として連れ去る', JS, "const recall=gid===lord && g.daimyo!==st.playerDaimyo && ", 'if (gid===lord) g.daimyo=null; const recall=', 12],
  ['通常モードにも年表が効く', JS, 'const on=st=>!!(st && st.historical);', 'const on=st=>true;', 8],
];

function serve(patch) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
      if (rel === 'favicon.ico') { res.writeHead(204); res.end(); return; }
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      if (patch && TEXT.includes(rel)) { res.end(patch(rel, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'))); return; }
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

async function run(patch, quiet, shot) {
  const server = await serve(patch), browser = await launch(), failed = new Set(), pageErrors = [];
  const say = (n, ok, text, detail) => { if (!ok) failed.add(n); if (!quiet) console.log(`  ${ok ? '✓' : '✗'} ${n}. ${text}${!ok ? '\n      ' + JSON.stringify(detail) : ''}`); };
  try {
    const p = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    p.on('pageerror', e => pageErrors.push(String(e.message)));
    await p.goto(`http://127.0.0.1:${server.address().port}/sengoku.html`);
    await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 120000 });

    // 1. 実際の選択画面のボタンを順に押す
    const pick = await p.evaluate(() => {
      const go = mode => { game.changeScene(new ScenarioSelectScene(1)); const s = game.scene, tap = f => { const b = s.buttons.find(f); if (b) b.action(); return !!b; };
        tap(b => b.scn && b.scn.id === 1534); tap(b => /この時代で開始/.test(b.label || '')); if (mode) tap(b => b.mode === mode); tap(b => b.diff === 'normal'); tap(b => b.daimyo);
        return game.scene.constructor.name + ':' + !!(game.scene.state || {}).historical; };
      return [go(null), go('historical'), go('free')];
    });
    say(1, pick.join() === 'MapScene:false,MapScene:true,MapScene:false', '選択画面で史実モードを選べ、選ばなければ通常モードになる', pick);
    if (shot) {
      await p.evaluate(() => { game.changeScene(new ScenarioSelectScene(1)); const s = game.scene; s.scn = DATA.scenarios.find(x => x.id === 1560); s.step = 'difficulty'; s._rebuild(); s.buttons.find(b => b.mode === 'historical').action(); });
      await p.waitForTimeout(800); await p.screenshot({ path: shot });
    }

    const table = await p.evaluate(() => { const C = SengokuHistory.CHRONICLE, bad = [], clans = new Set(DATA.scenarios.flatMap(s => s.daimyo.map(d => d.id)));
      C.forEach((e, i) => { e.pids.forEach(x => { if (!DATA.provById[x]) bad.push(e.label + ':' + x); }); if (!clans.has(e.clan)) bad.push(e.label + ':' + e.clan); if (!'wrm'.includes(e.kind) || !(e.month >= 1 && e.month <= 12)) bad.push(e.label); if (new Set(e.pids).size !== e.pids.length) bad.push(e.label + ':重複'); });
      return { n: C.length, bad }; });
    say(2, table.n > 100 && !table.bad.length, `年表${table.n}件の城・大名・月がすべて実在する`, table);

    // 3. 各シナリオから次のシナリオの年頭まで年表をたどり、城CSV由来の城主と比べる
    const drift = await p.evaluate(PINS => { let n = 0; const miss = [], orphan = []; DATA.scenarios.forEach((s, i) => { const t = DATA.scenarios[i + 1]; if (!t) return;
      const at = (y, m) => ({ scenarioId: s.id, year: y, month: m }); Object.keys(t.own).forEach(pid => { if (!t.own[pid]) return; n++;
        const near = [at(t.year, 1), at(t.year + 1, 1)].map(x => SengokuHistory.claim(x, pid).clan); if (!near.includes(t.own[pid])) miss.push(t.year + ' ' + pid + ':' + near[0] + '≠' + t.own[pid]); }); });

      // 本能寺の後、どのシナリオから始めても織田の城が宙に浮かない
      DATA.scenarios.filter(s => s.id < 1583).forEach(s => DATA.provinces.forEach(q => { if (SengokuHistory.claim({ scenarioId: s.id, year: 1582, month: 12 }, q.id).clan === 'oda') orphan.push(s.id + ' ' + q.id); }));
      // 動かない史実。年表を直しても、ここは変わってはならない [開始, 年, 月, 城, 主]
      const pins = PINS.filter(([s, y, m, c, who]) => { const pid = Object.keys(CASTLE_NAMES).find(id => CASTLE_NAMES[id] === c && DATA.provById[id]); return SengokuHistory.claim({ scenarioId: s, year: y, month: m }, pid).clan !== who; });
      return { n, rate: 1 - miss.length / n, pins, orphan, miss }; }, PINS);
    say(3, drift.rate >= DRIFT_MIN && !drift.pins.length && !drift.orphan.length, `年表をたどると、各シナリオの城主と${(drift.rate * 100).toFixed(1)}%一致し、名高い攻略${PINS.length}件の前後も正しい`, drift);

    // 月を進める。演出と描画は待たず、出てくる画面は閉じ、防衛戦は自動で決着させる
    await p.evaluate(() => { window.go = (st, months) => { const grabs = [], end = st.turn + months, notes = []; let guard = 0;
      game.changeScene(new MapScene(st)); st.delegateInternal = true;
      const real = applyBattleResult; applyBattleResult = (s, c, r, g) => { if (r.attackerWins && c.attacker.daimyo !== s.playerDaimyo) grabs.push([s.year, s.month, c.attacker.daimyo, c.dstId, SengokuHistory.claim(s, c.dstId).clan]); return real(s, c, r, g); };
      try { while (st.turn < end && guard++ < months * 40) { const s = game.scene; if (s.constructor.name !== 'MapScene') { game.changeScene(new MapScene(st)); continue; }
        if (s.overlay) { if (s.overlay.type === 'defense') s._resolveDefense(game, false); else if (s.overlay.type === 'gameover') break; else s.overlay = null; continue; }
        s._endTurn(game); } } catch (e) { notes.push(String(e.stack).slice(0, 200)); } finally { applyBattleResult = real; }
      return { grabs, notes, year: st.year, turns: st.turn }; };
      window.begin = (y, me) => { const st = buildGameState(y, me, 'normal'); st.historical = true; return st; }; });
    const long = await p.evaluate(() => { const st = begin(1560, 'matsuura'), r = go(st, 12 * 10), a = SengokuHistory.accuracy(st); return { notes: r.notes, year: r.year, grabs: r.grabs.length, stray: r.grabs.filter(g => g[2] !== g[4]).slice(0, 5), hit: a.hit, total: a.total, miss: a.miss.slice(0, 8), errs: (game.errors || []).length }; });
    say(4, !long.notes.length && !long.errs && long.year === 1570 && long.grabs >= 20 && !long.stray.length && long.hit >= long.total * 0.98, `1560年から10年進めると、AIの攻略${long.grabs}城はすべて年表どおり・城主の一致 ${long.hit}/${long.total}`, long);

    const rise = await p.evaluate(() => { const st = begin(1582, 'matsuura'), r = go(st, 11), info = id => { const d = daimyoDef(st, id), g = d && st.generals[d.lord]; return { land: ownedProvinces(st, id).length, lord: !!(g && g.alive && g.daimyo === id), men: Object.values(st.generals).filter(x => x.alive && x.daimyo === id).length }; };
      // 興った家の当主が、その人本人であること（代わりの跡継ぎではない）
      const era = DATA.scenarios.find(s => s.id === 1583).daimyo, absent = ['hashiba', 'shibata', 'nobuo', 'nobutaka', 'niwa', 'takigawa', 'sassa', 'maeda', 'sanada'].filter(id => (daimyoDef(st, id) || {}).lord !== era.find(d => d.id === id).lord);
      const saved = normalizeGameState(JSON.parse(JSON.stringify(st))); return { notes: r.notes, absent, hashiba: info('hashiba'), shibata: info('shibata'), oda: ownedProvinces(st, 'oda'), name: (daimyoDef(saved, 'hashiba') || {}).nameJP, same: JSON.stringify(SengokuHistory.accuracy(saved)) === JSON.stringify(SengokuHistory.accuracy(st)) }; });
    say(5, !rise.notes.length && !rise.absent.length && rise.hashiba.land >= 20 && rise.hashiba.lord && rise.hashiba.men >= 15 && rise.shibata.land >= 3 && rise.shibata.lord && rise.shibata.men >= 3 && !rise.oda.length && rise.name === '羽柴' && rise.same, '本能寺の後に羽柴・柴田らが当主と家臣を連れて興り、保存しても残る', rise);

    const mine = await p.evaluate(() => { const at = (y, m, me, ally) => { const st = begin(y, me); st.month = m; if (ally) { const d = getDip(st, ally, me); d.ally = true; d.allianceUntil = st.turn + 24; } const log = []; st.pendingDefenses = []; SengokuHistory.month(st, log); return { q: st.pendingDefenses.map(c => c.attacker.daimyo + '>' + c.dstId + ':' + (c.attacker.soldiers >= 1000)), kept: st.provinces.siro_ichi_9cf4_6d77_57ce.owner, log }; };
      return { war: at(1560, 6, 'imagawa'), ally: at(1560, 6, 'imagawa', 'oda'), warn: at(1560, 3, 'imagawa'), own: at(1560, 6, 'oda') }; });
    say(6, mine.war.q.join() === 'oda>siro_ichi_9cf4_6d77_57ce:true' && mine.war.kept === 'imagawa' && mine.warn.log.some(l => /史実の兆し.*鳴海城/.test(l)) && mine.own.kept === 'imagawa' && !mine.own.q.length, 'プレイヤーの城は防衛戦になり、三か月前に知らせがあり、プレイヤーの家は勝手に攻めない', mine);
    say(7, !mine.ally.q.length && mine.ally.kept === 'imagawa' && mine.ally.log.some(l => /盟約/.test(l)), '同盟中の家は、年表の月でも攻めてこない', mine.ally);

    const free = await p.evaluate(() => { const st = buildGameState(1560, 'imagawa', 'normal'), before = JSON.stringify(st), log = []; st.month = 6; SengokuHistory.month(st, log); st.month = 1; return { same: before === JSON.stringify(st), log: log.length, list: daimyoOf(st) === DATA.scenarios.find(s => s.id === 1560).daimyo, may: SengokuHistory.mayAttack(st, 'hojo', 'kai') }; });
    say(8, free.same && !free.log && free.list && free.may, '通常モードには何の影響も無い', free);

    // 年表の侵攻に続けてAIの番を回す。尾張の城には十分な兵を置き、続けて攻められる状態にしておく
    const twice = await p.evaluate(() => { let most = 0, moved = 0; for (let i = 0; i < 30; i++) { const st = begin(1560, 'imagawa'); st.month = 6; st.pendingDefenses = []; ownedProvinces(st, 'oda').forEach(q => { st.provinces[q].soldiers = 20000; });
        SengokuHistory.month(st, []); const c = st.pendingDefenses[0]; if (!c || !st.provinces[c.srcId].hasActed) moved++; runStrategicAI(st, daimyoDef(st, 'oda'), []); most = Math.max(most, st.pendingDefenses.filter(c => c.dstId === 'siro_ichi_9cf4_6d77_57ce').length); } return { most, moved }; });
    say(10, twice.most === 1 && !twice.moved, '年表の侵攻を受けた城へ、同じ月に二軍目が来ない', twice);

    const heir = await p.evaluate(() => { const st = begin(1560, 'oda'), out = {}; for (const id of ['oda', 'takeda']) { const a = daimyoDef(st, id).lord, g = st.generals[a]; g.alive = false; g.daimyo = null; const b = daimyoDef(st, id).lord, h = st.generals[b]; out[id] = { a, b, ok: a !== b && h.alive && h.daimyo === id }; }
      const same = daimyoOf(st) === daimyoOf(st); return { ...out, guard: isPlayerLord(st, out.oda.b), same, reload: daimyoDef(JSON.parse(JSON.stringify(st)), 'oda').lord === out.oda.b }; });
    say(11, heir.oda.ok && heir.takeda.ok && heir.guard && heir.same && heir.reload, '月の途中で当主が没すると、すぐ跡継ぎが当主になり、読み直しても同じ人になる', heir);

    // 武田の滅亡で、真田昌幸が徳川へ移った／プレイヤーに仕えた、の二通りを作ってから、真田家が興る月を迎える
    const lords = await p.evaluate(() => { const at = (me, did, pid) => { const st = begin(1582, me), id = 'sanada_masayuki'; st.pendingDefenses = []; for (let m = 1; m <= 7; m++) { st.month = m; st.pendingDefenses = []; if (m === 7) { Object.values(st.provinces).forEach(q => { q.generals = q.generals.filter(x => x !== id); }); const g = st.generals[id]; g.alive = true; g.daimyo = did; g.location = pid(st); st.provinces[g.location].generals.push(id); } SengokuHistory.month(st, []); }
        const g = st.generals[id], d = daimyoDef(st, 'sanada'); return { lord: d && d.lord, serves: g.daimyo, seats: Object.keys(st.provinces).filter(q => st.provinces[q].generals.includes(id)).length, own: st.provinces[g.location] && st.provinces[g.location].owner }; };
      const home = did => st => ownedProvinces(st, did)[0]; return { back: at('matsuura', 'tokugawa', home('tokugawa')), stay: at('matsuura', 'matsuura', home('matsuura')) }; });
    say(12, lords.back.lord === 'sanada_masayuki' && lords.back.serves === 'sanada' && lords.back.own === 'sanada' && lords.back.seats === 1 && lords.stay.serves === 'matsuura' && lords.stay.seats === 1 && lords.stay.lord !== 'sanada_masayuki', '他家へ移っていた当主は家が興ると戻り、プレイヤーに仕えていれば残る', lords);

    const errs = await p.evaluate(() => (game.errors || []).map(e => e.key + ': ' + e.message));
    say(9, !errs.length && !pageErrors.length, '例外が出ていない', { errs, pageErrors });
  } finally { await browser.close(); server.close(); }
  return failed;
}

// CSVの城主には年代の粗い城があり、年表と完全には一致しない（年表側が通説どおり）
const DRIFT_MIN = 0.95;
const PINS = [[1560, 1560, 5, '鳴海城', 'imagawa'], [1560, 1560, 6, '鳴海城', 'oda'], [1560, 1566, 10, '月山富田城', 'amago'], [1560, 1566, 11, '月山富田城', 'mori'],
  [1560, 1567, 7, '稲葉山城', 'saito'], [1560, 1567, 8, '稲葉山城', 'oda'], [1568, 1573, 8, '一乗谷城', 'oda'], [1568, 1573, 9, '小谷城', 'oda'], [1574, 1575, 5, '長篠城', 'tokugawa'],
  [1534, 1557, 3, '山口館', 'mori'], [1582, 1582, 2, '躑躅ヶ崎館', 'takeda'], [1582, 1582, 3, '躑躅ヶ崎館', 'oda'], [1583, 1589, 6, '黒川城', 'date'], [1583, 1590, 6, '小田原城', 'hojo'], [1583, 1590, 7, '小田原城', 'hashiba']];
const shotAt = process.argv.indexOf('--shot');
if (process.argv.includes('--inject')) {
  console.log('=== 故障注入 ===');
  let bad = 0;
  const one = async ([name, file, from, to, want]) => {
    let hit = false;
    const failed = await run((rel, s) => { if (rel !== file) return s; if (s.split(from).length !== 2) return s; hit = true; return s.replace(from, () => to); }, true).catch(e => new Set(['例外: ' + String(e.message).slice(0, 120)]));
    const ok = hit && failed.has(want); if (!ok) bad++;
    console.log(`  ${ok ? '✓' : '✗'} ${name} → 検査${want}${ok ? 'で検出' : hit ? 'をすり抜けた（落ちた検査: ' + [...failed].join() + '）' : 'の置換元が見つからない'}`);
  };
  const only = process.argv[process.argv.indexOf('--inject') + 1], list = FAULTS.filter(f => !only || only.startsWith('--') || f[0].includes(only));
  for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(one));
  console.log(bad ? `\n✗ ${bad}件の故障を見逃した` : '\n✓ すべての故障を検出した');
  process.exit(bad ? 1 : 0);
}
console.log('=== 戦国風雲記 史実モードの検査 ===');
const failed = await run(null, false, shotAt > 0 ? process.argv[shotAt + 1] : null);
console.log(failed.size ? `\n✗ 失敗: 検査 ${[...failed].join(', ')}` : '\n✓ すべて合格');
process.exit(failed.size ? 1 : 0);
