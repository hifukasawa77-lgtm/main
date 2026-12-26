#!/usr/bin/env node
/*
 * verify-sanguo-plus.mjs — 三国志・天下三分の「音・絵巻・絵・追加の仕組み」を実ブラウザで確かめる
 *
 * どれも壊れても例外を出さない。曲は無音に、動画は黒い画面に、地形はただの塗りに、国策は「買えるが効かない」になる。
 * だから「呼べた」ではなく、鳴った大きさ・描かれた画素・増えた数字を見る。
 *
 * 使い方: node scripts/verify-sanguo-plus.mjs [--inject] [--part=1/3] [--only=sound,movie]
 *   CHROMIUM_PATH でブラウザを指定できる（無ければ同梱 Chromium → Chrome）。
 *   動画と音は H.264 / AAC なので、同梱 Chromium では再生できず「再生」の検査だけ △ で飛ばす。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4', '.mp4': 'video/mp4' };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function serve(patch = {}) {   // patch: { 'ファイル': 差し替え後の中身 }
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const rel = decodeURIComponent(q.url.split('?')[0]).slice(1), file = path.join(ROOT, rel);
      if (rel === 'favicon.ico') { r.writeHead(204); return r.end(); }
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      if (patch[rel] != null) return r.end(patch[rel]);
      fs.createReadStream(file).pipe(r);
    });
    s.listen(0, '127.0.0.1', () => res({ s, base: `http://127.0.0.1:${s.address().port}/sanguo.html` }));
  });
}
async function launch() {
  const tries = process.env.CHROMIUM_PATH ? [{ executablePath: process.env.CHROMIUM_PATH }] : [fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : { channel: 'chrome' }, {}];
  for (const o of tries) try { return await chromium.launch(o); } catch (e) { if (o === tries.at(-1)) throw e; }
}

// 各組は [名前, 合否(true/false/null=△), 詳細] の配列を返す。組ごとに別のページで走らせるので並べて流せる
const GROUPS = {
  async sound(open) {
    const p = await open(), out = [];
    await p.click('#titleSound');   // 最初の操作で音が解錠される
    const can = await p.evaluate(() => !!document.createElement('audio').canPlayType('audio/mp4; codecs="mp4a.40.2"'));
    if (!can) return [['曲と効果音が鳴る', null, 'このブラウザは AAC を再生できない']];
    await p.evaluate(() => { window.loud = async ms => { let m = 0; const t = performance.now(); while (performance.now() - t < ms) { m = Math.max(m, SanguoAudio.level()); await new Promise(r => setTimeout(r, 40)); } return m; }; SYSclose = () => SANGUO_DEBUG.SYS.closeModal(); });
    const lv = {};
    for (const n of ['theme', 'map', 'battle', 'duel', 'elegy']) {
      await p.evaluate(n => SanguoAudio.bgm(n, .05), n);
      await p.waitForFunction(n => SanguoAudio.debug().cur === n, n, { timeout: 15000 }).catch(() => {});
      lv[n] = await p.evaluate(async n => SanguoAudio.debug().cur === n ? +(await loud(2600)).toFixed(3) : 0, n);
    }
    out.push(['5つの場面の曲が、それぞれ実際に鳴る', Object.values(lv).every(v => v > .01), JSON.stringify(lv)]);
    const used = [...new Set([...(await p.evaluate(async () => (await Promise.all(['sanguo.html', 'assets/js/sanguo-systems.js'].map(f => fetch(f).then(r => r.text())))).join(''))).matchAll(/sfx\('([a-z_]+)'/g)].map(m => m[1])), 'move_spear', 'move_cav', 'move_bow', 'atk_spear', 'atk_cav', 'atk_bow', 'atk_near', 'skill_hit', 'big'].filter(n => n !== 'win' && n !== 'lose' && !n.endsWith('_'));
    const miss = await p.evaluate(u => u.filter(n => !SanguoAudio.CUE[n]), used);
    out.push([`呼び出している効果音${new Set(used).size}種がすべて登録済み`, !miss.length, miss.join()]);
    const quiet = await p.evaluate(async u => {
      SanguoAudio.bgm(null, .01); await SanguoAudio.loadSfx(); await new Promise(r => setTimeout(r, 900)); const bad = [];
      for (const n of u) { SanguoAudio.sfx(n); const v = await loud(420); if (v < .004) bad.push(n + '=' + v.toFixed(4)); }
      return bad;
    }, [...new Set(used)]);
    out.push(['効果音が1つ残らず音を出す', !quiet.length, quiet.join()]);
    const mute = await p.evaluate(async () => { SanguoAudio.setMuted(true); await new Promise(r => setTimeout(r, 1500)); SanguoAudio.sfx('big'); const v = await loud(500); SanguoAudio.setMuted(false); return v; });
    out.push(['消音にすると無音になる', mute < .0015, mute.toFixed(5)]);
    const e = await p.evaluate(() => SanguoAudio.errors); out.push(['音の読み込みに失敗がない', !e.length, e.join()]);
    return out;
  },
  async movie(open) {
    const p = await open(), out = [];
    const ls = await p.evaluate(async () => { const r = []; await Promise.all(SanguoMovies.LIST.map(m => new Promise(ok => { const v = document.createElement('video'); v.preload = 'metadata'; const end = x => { r.push([m.id, x]); v.removeAttribute('src'); v.load(); ok(); }; v.onloadedmetadata = () => end(v.duration); v.onerror = () => end(-1); v.src = SanguoMovies.DIR + m.id + '.mp4'; }))); return { r, h264: !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"'), ev: Object.values(SANGUO_DEBUG.SYS.EVENTS).filter(e => !SanguoMovies.byId[e.movie]).length, sc: SANGUO_DEBUG.SCENARIO_STORIES.filter(s => !SanguoMovies.byId[SanguoMovies.SCENARIO[s.id]]).map(s => s.id) }; });
    out.push(['決断と8つのシナリオの全部に絵巻が対応する', !ls.ev && !ls.sc.length, ls.sc.join()]);
    if (!ls.h264) return out.concat([['絵巻の再生', null, 'このブラウザは H.264 を再生できない']]);
    out.push(['絵巻10本がすべて15秒', ls.r.length === 10 && ls.r.every(x => Math.abs(x[1] - 15) < .1), JSON.stringify(ls.r.filter(x => Math.abs(x[1] - 15) >= .1))]);
    await p.click('#titleGallery');
    const cr = () => p.evaluate(() => [...document.querySelectorAll('.mvCredit')].some(e => e.offsetParent && /VOICEVOX:青山龍星/.test(e.textContent))), c0 = await cr();
    await p.click('[data-movie="redcliffs"]'); out.push(['語りの声の表記が、一覧と再生中に出ている（利用条件）', c0 && await p.evaluate(() => /VOICEVOX:青山龍星/.test(document.querySelector('.mvBox').textContent)), '']);
    await p.waitForFunction(() => SanguoMovies.video() && SanguoMovies.video().currentTime > 1.2, null, { timeout: 15000 });
    const px = await p.evaluate(() => { const v = SanguoMovies.video(), c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let a = 0, b = 255; for (let i = 0; i < d.length; i += 4) { a = Math.max(a, d[i + 2]); b = Math.min(b, d[i + 2]); } return { r: a - b, duck: SanguoAudio.debug().duck }; });
    out.push(['一覧から押すと絵が動き、曲は下がる', px.r > 20 && px.duck < .2, JSON.stringify(px)]);
    await p.click('.mvSkip'); const st = await p.evaluate(() => [SanguoMovies.isOpen(), SanguoAudio.debug().duck]);
    out.push(['飛ばすと閉じて、曲の大きさが戻る', !st[0] && st[1] === 1, st.join()]);
    await p.evaluate(() => { SanguoMovies.byId.nai = { id: 'nai', year: 1, jp: '無い絵巻', en: 'x', text: '説明' }; SanguoMovies.play('nai'); });
    const fb = await p.waitForSelector('.mvText h2', { timeout: 8000 }).then(() => true, () => false); await p.click('.mvSkip');
    out.push(['動画が読めなくても説明文を出して先へ進める', fb && !(await p.evaluate(() => SanguoMovies.isOpen())), '']);
    return out;
  },
  async drawing(open) {
    const p = await open(), out = [];
    await p.evaluate(() => { const D = SANGUO_DEBUG; D.startScenario(D.SCENARIO_STORIES[5], 'wei', 'normal'); });
    await p.waitForFunction(() => ['map-hd', 'provinces', 'city-l', 'city-m', 'city-g', 'spear', 'cav', 'bow'].every(n => SanguoGfx.ok(SanguoGfx.pic(n))), null, { timeout: 20000 });
    const m = await p.evaluate(() => {
      const D = SANGUO_DEBUG, c = document.getElementById('mapCanvas'), k = c.width / c.clientWidth, g = c.getContext('2d'); D.GFX.reduce;
      const v = D.view(), edge = v.x <= .5 && v.y <= .5 && v.x + D.GFX.MW * v.s >= v.w - 385 && v.y + D.GFX.MH * v.s >= v.h - .5;
      const ci = D.cityById.chang_an, [x, y] = D.point(ci), at = () => [...g.getImageData((x - 70) * k, (y - 50) * k, 1, 1).data].slice(0, 3);
      const a = at(); ci.owner = 'wu'; D.updateUI(); D.point; dispatchEvent(new Event('resize')); const b = at(); ci.owner = 'wei'; dispatchEvent(new Event('resize'));
      return { edge, diff: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]), prov: !!D.GFX.provinces(), a, b };
    });
    out.push(['全国地図が画面の端まで敷かれる', m.edge, '']);
    out.push(['城の持ち主が変わると、州の色が変わる', m.prov && m.diff > 12, JSON.stringify(m)]);
    const r = await p.evaluate(async () => {
      const D = SANGUO_DEBUG, bad = [], tex = []; let mn = 99;
      D.startBattle(D.cityById.xu_chang, D.CITIES.find(c => c.owner !== 'wei')); const B = D.state.battle; B.weather = 'clear';   // 霧の日は全体が白み、模様の測定値が下がる
      for (const k of ['grassland', 'riverbank', 'wetland', 'mountains', 'desert', 'guandu', 'red_cliffs', 'yiling', 'changban', 'wuzhang', 'tong_pass', 'jieting']) {
        const n0 = D.GFX.errors.length; B.bgKey = k; D.GFX.preload(k); const cs = 11, rs = 8, T = ['forest', 'river', 'mountain', 'plain'];
        for (let i = 0; i < cs * rs; i++) B.terrain[(i % cs) + ',' + (i / cs | 0)] = T[(i % cs) >> 1 & 3];
        for (let i = 0; i < 60; i++) { D.bDraw(); if (D.GFX.terrain().key.split('|').slice(-7).every(x => x === 'true')) break; await new Promise(q => setTimeout(q, 50)); }
        if (!D.GFX.terrain().key.split('|').slice(-7).every(x => x === 'true')) bad.push(k); if (D.GFX.errors.length > n0) bad.push(D.GFX.errors.at(-1));
        // 森・水・岩・平地が、それぞれ別の絵になっているか。布地が貼れていないと、のっぺり（分散がほぼ0）になる
        B.stacks.forEach(s => s.col = -1); B.fx = []; D.bDraw(); const cv = document.getElementById('battleCanvas'), q = cv.width / cv.clientWidth, g = cv.getContext('2d');
        const st = c => { const [x, y] = D.bCenter(c, 5), w = Math.round(B.size * q * .7), d = g.getImageData(x * q - w / 2, y * q - w / 2, w, w).data; let s = 0, s2 = 0; const n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const l = d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; s += l; s2 += l * l; } return Math.sqrt(Math.max(0, s2 / n - s * s / n / n)); };
        const f = [st(0), st(1), st(2), st(3)]; mn = Math.min(mn, Math.max(f[0], f[1])); if (Math.max(f[0], f[1]) < 6) tex.push(k + ':森' + f.map(x => x.toFixed(1)));
      }
      return { bad, tex, mn };
    });
    out.push(['12の戦場すべてで、地形の絵が読める', !r.bad.length, r.bad.join()]);
    out.push(['森に木の模様が見える（のっぺりしていない）', !r.tex.length, r.tex.join(' ') || `最小の粗さ ${r.mn.toFixed(1)}（6未満で不合格）`]);
    return out;
  },
  async rules(open) {
    const p = await open();
    return p.evaluate(() => {
      const D = SANGUO_DEBUG, S = D.state, Y = D.SYS, out = [], ok = (n, c, d) => out.push([n, !!c, d == null ? '' : typeof d === 'string' ? d : JSON.stringify(d)]);
      const fresh = () => { D.startScenario(D.SCENARIO_STORIES[3], 'wei', 'normal'); S.gold = 5000; S.food = 5000; };
      // 国策: 買うと威信が減り、数字が本当に増える
      fresh(); S.prestige.wei = 999; const f0 = D.foodIncome('wei'), g0 = D.goldIncome('wei'), c0 = D.scoutChance(D.myCities()[0]);
      const paid = Y.learn('farm') && Y.prestige('wei') === 999 - Y.TECH_COST[0]; Y.learn('trade'); Y.learn('talent');
      ok('国策は威信を払い、収穫・収入・探索率が実際に増える', paid && D.foodIncome('wei') > f0 * 1.05 && D.goldIncome('wei') > g0 * 1.05 && D.scoutChance(D.myCities()[0]) > c0, [f0, D.foodIncome('wei'), g0, D.goldIncome('wei')]);
      S.prestige.wei = 0; const t0 = Y.tech('wei', 'arms'); ok('威信が足りなければ買えない', !Y.learn('arms') && Y.tech('wei', 'arms') === t0 && !Y.learn('constructor'));
      // 決断: 全部の選択肢が例外なく走り、必ず何かが変わる
      const dull = [], ys = Object.keys(Y.EVENTS).map(Number);
      ys.forEach(y => Y.EVENTS[y].opts.forEach((o, i) => { fresh(); S.pending = y; if (Y.optWhy(o)) { if (o.gold !== 999) dull.push(y + '-' + i + ':' + Y.optWhy(o)); return; } const snap = () => JSON.stringify([D.CITIES, S.gen, S.gold, S.food, S.relations, S.dip, S.tech, S.prestige, S.mod]); const a = snap(); if (!Y.choose(y, i) || snap() === a || S.pending) dull.push(y + '-' + i); }));
      ok(`史実の決断 ${ys.length}件の全選択肢が効く`, !dull.length, dull.join());
      // 年が替わると1度だけ起き、選ぶまで巡が進まない
      fresh(); let fired = 0; S.seen = []; const play = SanguoMovies.play; SanguoMovies.play = (id, cb) => { fired++; cb && cb('skip'); };
      for (let i = 0; i < 40 && !S.over && fired < 1; i++) D.endTurn();
      const t1 = S.turn, open1 = Y.modalOpen(); D.endTurn(); const held = S.turn === t1, y1 = S.pending; Y.choose(y1, Y.EVENTS[y1] ? Y.EVENTS[y1].opts.length - 1 : 0); D.endTurn();
      ok('史実の年に決断が出て、選ぶまで巡が止まり、選ぶと進む', fired >= 1 && open1 && held && S.turn > t1, { fired, open1, held }); SanguoMovies.play = play;
      // AI も国策を進める
      fresh(); SanguoMovies.play = (id, cb) => { S.pending = 0; }; for (let i = 0; i < 24 && !S.over; i++) { D.endTurn(); S.pending = 0; Y.closeModal(); }
      const ai = Object.keys(S.tech).filter(f => f !== 'wei').length; ok('AI の勢力も国策を進める', ai > 0, ai); SanguoMovies.play = play;
      // 保存と復元・壊れた保存
      fresh(); S.prestige.wei = 77; S.tech = { wei: { arms: 3 } }; S.mod = { morale: 15 }; S.seen = [200]; S.gen.cao_cao = Object.assign(D.genOf('cao_cao'), { exp: 30 }); D.saveGame();
      const raw = localStorage.getItem('sanguo_save_v2'); S.prestige = {}; S.tech = {}; S.mod = {}; S.gen = {}; D.loadGame();
      ok('国策・威信・決断・経験が保存され、戻る', Y.prestige('wei') === 77 && Y.tech('wei', 'arms') === 3 && S.mod.morale === 15 && S.seen.includes(200) && Y.level('cao_cao') === 5, [Y.prestige('wei'), S.tech, S.mod, Y.level('cao_cao')]);
      const bad = JSON.parse(raw); bad.plus = { tech: { wei: { arms: 1e9, constructor: 4, farm: 'x' }, __proto__: 1 }, prestige: { wei: 'NaN' }, seen: 'a', pending: 'constructor', mod: 5, rank: {} }; localStorage.setItem('sanguo_save_v2', JSON.stringify(bad)); D.loadGame();
      const okBad = Y.tech('wei', 'arms') === 5 && Y.tech('wei', 'farm') === 0 && Y.prestige('wei') === 0 && S.pending === 0; delete bad.plus; localStorage.setItem('sanguo_save_v2', JSON.stringify(bad)); D.loadGame(); D.updateUI();
      ok('壊れた保存・旧版の保存でも既定値で開く', okBad && Y.tech('wei', 'arms') === 0 && Array.isArray(S.seen), '');
      // 成長
      fresh(); const b0 = D.effStat('zhang_liao').bu; Y.gainExp(['zhang_liao'], 20, 'wei'); ok('経験で位階が上がり、能力が伸びる', Y.level('zhang_liao') > 3 && D.effStat('zhang_liao').bu === b0 + Y.level('zhang_liao') - 1, [b0, D.effStat('zhang_liao').bu]);
      // 位
      ok('領地が増えると位が上がり、政務の手数が増える', (() => { const r0 = Y.rankOf('wei'), a0 = Y.apBonus(); D.CITIES.forEach((c, i) => { if (i < 27) c.owner = 'wei'; }); return Y.rankOf('wei') === 5 && Y.rankOf('wei') > r0 && Y.apBonus() === 3 && Y.apBonus() >= a0; })());

      // ---- 合戦 ----
      const war = gens => { fresh(); S.weather = 'clear'; const a = D.cityById.xu_chang, d = D.cityById.xiang_yang; if (d.owner === 'wei') d.owner = 'shu'; a.garrison = 140; d.garrison = 110; a.generals = gens; d.generals = ['zhang_fei', 'cao_ren', 'yan_liang', 'wen_chou']; D.startBattle(a, d); D.hideSiegeCut(); const B = S.battle; Object.keys(B.terrain).forEach(k => B.terrain[k] = 'plain'); B.weather = 'clear';
        const m = B.stacks.filter(s => s.side === 'atk'), f = B.stacks.filter(s => s.side !== 'atk'); [[4, 5], [5, 5], [3, 6], [6, 6]].forEach((q, i) => m[i] && ([m[i].col, m[i].row] = q)); [[4, 4], [5, 4], [7, 3], [8, 3]].forEach((q, i) => f[i] && ([f[i].col, f[i].row] = q)); return { B, m, f }; };
      const G4 = ['guan_yu', 'zhang_liao', 'huang_zhong', 'cao_cao'];
      let w = war(G4); w.B.forms.def = 'hoen'; Y.setForm('gyorin'); const A = Y.atkMod(w.m[0], w.f[0]); Y.setForm('ganko'); const okForm = Y.formEdge('atk') > 1 && Y.formEdge('def') < 1; Y.setForm('suiko'); const mv = Y.moveAdd(w.m[0]);
      D.bSelect(w.m[2]); D.bDoAttack(w.m[2], w.f[0]); const cur = Y.formOf('atk'); ok('陣形: 相性と移動が効き、部隊を動かすと固定される', A > 0 && okForm && mv === 1 && !Y.setForm('hoen') && Y.formOf('atk') === cur, { okForm, mv });
      w = war(G4); w.m.slice(1).forEach(s => s.col = -5); const one = Y.flankMul(w.m[0], w.f[1]); w = war(G4); const two = Y.flankMul(w.m[0], w.f[1]); ok('挟撃: 味方が隣り合うと威力が増す', one === 1 && two > 1, [one, two]);
      const avg = q => { let s = 0; for (let i = 0; i < 60; i++) { const x = war(G4); if (q) S.tech = { wei: { arms: 5 } }; const c = x.f[0].count; D.bResolveMelee(x.m[0], x.f[0]); s += c - x.f[0].count; } return s / 60; };
      const l0 = avg(0), l1 = avg(1); ok('国策「百錬の鋼」で、合戦の損害が実際に増える', l1 > l0 * 1.1, [l0, l1]);
      const who = { musou: 'guan_yu', charge: 'zhang_liao', volley: 'huang_zhong', inferno: 'zhou_yu', eight: 'zhuge_liang', jintoku: 'liu_bei', wall: 'hao_zhao', decree: 'cao_cao' }, no = [];
      Object.keys(Y.SKILL).forEach(k => { const x = war([who[k], 'xiahou_dun', 'yue_jin', 'li_dian']), u = x.B.stacks.find(s => s.gen === who[k]); if (!u || Y.skillOf(u) !== k) { no.push(k + ':割当'); return; } u.col = 4; u.row = 5; x.m.filter(s => s !== u).forEach((s, i) => { s.col = 5 + i; s.row = 6; s.count = Math.max(1, s.count - 8); s.morale = 50; }); u.gauge = 99; if (Y.useSkill(u)) no.push(k + ':戦意不足で撃てた'); u.gauge = 100;
        const snap = () => JSON.stringify([x.B.stacks.map(s => [s.count, s.morale, s.col, s.confusedUntil, s.buffAtk, s.buffDef]), x.B.fires]), a = snap(), n = u.count; if (!Y.useSkill(u) || snap() === a || u.gauge !== 0 || !u.hasActed || (k === 'musou' && u.count < n) || !x.B.cutin) no.push(k); });
      ok('固有戦法8種: 戦意100で撃て、盤が変わり、名乗りが出る', !no.length, no.join());
      const x = war(G4), e = x.f[0]; e.gauge = 100; const c1 = x.m.reduce((n, s) => n + s.count, 0); const used = Y.aiSkill(e); ok('AI も戦意が満ちたら戦法を使う', used && e.gauge === 0, [c1]);
      const z = war(G4), g1 = z.m[0].gauge; D.bResolveMelee(z.m[0], z.f[0]); ok('戦うと戦意がたまる', z.m[0].gauge > g1 && z.f[0].gauge > 0);
      const st = war(G4); st.B.over = false; D.bBackToMap && 0; return out;
    });
  },
  async play(open) {   // 合戦を実際の進行（AIの手番つき）で終わりまで回す
    const p = await open(), out = [];
    await p.evaluate(() => { const D = SANGUO_DEBUG; D.startScenario(D.SCENARIO_STORIES[3], 'wei', 'normal'); const T = window.setTimeout; window.setTimeout = (f, ms, ...a) => T(f, Math.min(ms, 12), ...a); });
    const r = await p.evaluate(async () => {
      const D = SANGUO_DEBUG, S = D.state, wait = ms => new Promise(q => { const c = new MessageChannel(), t = performance.now(); c.port1.onmessage = () => performance.now() - t >= ms ? q() : c.port2.postMessage(0); c.port2.postMessage(0); }), log = []; let sk = 0, fin = 0;
      for (let n = 0; n < 4; n++) {
        const a = D.cityById.xu_chang, d = D.cityById.xiang_yang; a.owner = 'wei'; d.owner = 'shu'; a.garrison = 140; d.garrison = 120; a.generals = ['guan_yu', 'zhang_liao', 'huang_zhong', 'cao_cao']; d.generals = ['zhang_fei', 'zhuge_liang', 'zhao_yun', 'yan_liang'];
        D.startBattle(a, d); D.hideSiegeCut(); const B = S.battle, t0 = performance.now(); const us = D.SYS.useSkill; D.SYS.useSkill = s => { const r = us(s); if (r) sk++; return r; };
        while (!B.over && performance.now() - t0 < 9000) {
          if (B.duel) { D.bDuelSkip(); await wait(8); continue; }
          if (B.phase === 'player' && !B.aiBusy) { for (const s of B.stacks.filter(s => s.side === B.playerSide && s.count > 0)) { if (B.over || B.duel) break; if (!D.SYS.aiSkill(s) && !s.hasActed) D.bAiActUnit(s, B.playerSide); } if (!B.over && !B.duel) { D.bCleanup(); D.bCheckEnd(); if (!B.over) D.bEndPlayerPhase(); } }
          await wait(8);
        }
        D.SYS.useSkill = us; if (B.over) fin++; log.push(B.round + '合'); D.bBackToMap(); S.pending = 0; D.SYS.closeModal();
      }
      return { fin, sk, log, scr: S.screen };
    });
    out.push(['合戦4回が最後まで進み、固有戦法も出る', r.fin === 4 && r.sk > 0 && r.scr === 'game', JSON.stringify(r)]);
    return out;
  },
  async duel(open) {   // 手を選ぶ一騎打ち
    const p = await open(), out = [];
    const start = side => p.evaluate(side => { const D = SANGUO_DEBUG, R = Math.random; if (D.state.screen === 'battle') D.bBackToMap(); D.startScenario(D.SCENARIO_STORIES[3], 'wei', 'normal'); const a = D.cityById.xu_chang, d = D.cityById.xiang_yang; d.owner = 'shu'; a.garrison = d.garrison = 120; a.generals = ['guan_yu', 'cao_cao']; d.generals = ['lu_bu', 'cao_ren']; D.startBattle(a, d); D.hideSiegeCut(); const B = D.state.battle, x = B.stacks.find(s => s.gen === 'guan_yu'), y = B.stacks.find(s => s.gen === 'lu_bu'); [x.col, x.row, y.col, y.row] = [4, 5, 4, 4]; Math.random = () => .95; const ok = side === 'me' ? D.bDuelStart(x, y, null) : D.bDuelStart(y, x, null); Math.random = R; return ok && !!B.duel.m && B.duel.m.me; }, side);
    const s1 = await start('me'), s2 = await start('foe'); out.push(['挑んでも挑まれても、自軍の将の手を選べる', s1 === 'a' && s2 === 'd', [s1, s2].join()]);
    await start('me'); await p.keyboard.press('x'); await p.waitForSelector('#duelPanel:not(.hidden)'); await p.mouse.click(720, 300); await p.keyboard.press('x');
    out.push(['手を選ぶ場面では、画面を叩いても勝負が飛ばない', await p.evaluate(() => SANGUO_DEBUG.state.battle.duel.phase === 'choose'), '']);
    const tri = await p.evaluate(() => { const D = SANGUO_DEBUG, Q = D.state.battle.duel, bad = []; for (const [me, foe, w] of [['atk', 'feint', 'a'], ['feint', 'parry', 'a'], ['parry', 'atk', 'a'], ['feint', 'atk', 'd'], ['parry', 'feint', 'd'], ['atk', 'parry', 'd']]) { D.DUELX.begin(Q, 'a'); Q.m.foeMove = foe; D.DUELX.fight(Q, me); const h = Q.res; if (Q.m.last.who !== w || (w === 'a' ? h.dHp : h.aHp) >= 100 || (w === 'a' ? h.aHp : h.dHp) !== 100) bad.push(me + '/' + foe); }
      D.DUELX.begin(Q, 'a'); Q.m.ki.a = 99; if (D.DUELX.fight(Q, 'burst')) bad.push('闘気不足の一閃'); Q.m.ki.a = 100; Q.m.foeMove = 'atk'; D.DUELX.fight(Q, 'burst'); const f = Q.m.last.dmg; if (Q.m.ki.a > 0) bad.push('闘気が減らない'); D.DUELX.begin(Q, 'a'); Q.m.foeMove = 'burst'; D.DUELX.fight(Q, 'parry'); if (!(f > 30)) bad.push('一閃が弱い' + f); D.DUELX.begin(Q, 'a'); D.DUELX.next(Q); return bad; });
    out.push(['三すくみと一閃が、書いてあるとおりに決まる', !tri.length, tri.join()]);
    let n = 0; while (n < 9 && await p.evaluate(() => { const d = SANGUO_DEBUG.state.battle.duel; return !!d && d.phase !== 'result'; })) { await p.waitForFunction(() => { const d = SANGUO_DEBUG.state.battle.duel; return !d || d.phase === 'result' || !document.getElementById('duelPanel').classList.contains('hidden'); }, null, { timeout: 6000 }); if (await p.evaluate(() => { const d = SANGUO_DEBUG.state.battle.duel; return !!d && d.phase === 'choose'; })) { n % 2 ? await p.keyboard.press('1') : await p.click('[data-mv="parry"]'); n++; } }
    const end = await p.waitForFunction(() => !SANGUO_DEBUG.state.battle.duel, null, { timeout: 8000 }).then(() => true, () => false);
    out.push(['ボタンとキーで打ち合い、決着して合戦へ戻る', n >= 2 && end && await p.evaluate(() => document.getElementById('duelPanel').classList.contains('hidden')), `${n}合`]);
    await start('me'); await p.keyboard.press('x'); await p.click('[data-mv="flee"]'); const fl = await p.evaluate(() => { const D = SANGUO_DEBUG.state.battle.duel; return D.res.winner === D.d && !D.res.death; }); out.push(['退けば負けになるが、討死はしない', fl, '']);
    // 同じ武力なら、気配どおりに読むだけで一方的に勝てないこと・武力の差が効くこと（多数回の勝率）
    const wr = await p.evaluate(() => { const X = SANGUO_DEBUG.DUELX, one = (a, b) => { let w = 0, l = 0; for (let i = 0; i < 1500; i++) { const D = { a: { st: { bu: a, chi: 60 }, morale: 60, gauge: 30 }, d: { st: { bu: b, chi: 60 }, morale: 60, gauge: 30 }, res: { accepted: true } }; X.begin(D, 'a'); X.auto(D); if (D.res.winner === D.a) w++; else if (D.res.winner) l++; } return [w / 1500, l / 1500]; }; return { even: one(85, 85), strong: one(98, 72), weak: one(72, 98) }; });
    out.push(['勝率が釣り合う（互角は勝ち越し程度・武力差が効く）', wr.even[0] > .4 && wr.even[0] < .85 && wr.strong[0] > wr.even[0] && wr.weak[0] < .45 && wr.weak[0] > .02, JSON.stringify(wr)]);
    return out;
  },
  async screen(open) {   // スマホ幅と、実クリックでの操作
    const p = await open({ width: 390, height: 844 }), out = [];
    await p.click('#startButton'); await p.click('[data-scenario="3"]'); await p.click('#storyStart'); await p.click('[data-fid="wei"]'); await p.click('#pickStart'); await p.waitForTimeout(500);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); out.push(['スマホ幅で横にはみ出さない（地図）', over <= 1, over]);
    await p.evaluate(() => SANGUO_DEBUG.state.prestige.wei = 50); await p.click('#techButton'); await p.click('[data-tech="farm"]');
    out.push(['国策の画面から実際に買える', await p.evaluate(() => SANGUO_DEBUG.SYS.tech('wei', 'farm') === 1 && document.querySelectorAll('[data-tech="farm"] .on').length === 1), '']);
    await p.keyboard.press('Escape'); out.push(['Escで閉じる', !(await p.evaluate(() => SANGUO_DEBUG.SYS.modalOpen())), '']);
    await p.evaluate(() => { const D = SANGUO_DEBUG, d = D.cityById.xiang_yang; d.owner = 'shu'; D.startBattle(D.cityById.xu_chang, d); D.hideSiegeCut(); }); await p.click('[data-form="ganko"]');
    const m = await p.evaluate(() => { const D = SANGUO_DEBUG, B = D.state.battle, dk = document.querySelector('.bDock').getBoundingClientRect(); const s = B.stacks.find(s => s.side === B.playerSide); D.bSelect(s); const d2 = document.querySelector('.bDock').getBoundingClientRect(); return { f: B.forms.atk, top: d2.top, low: D.bCenter(0, 7)[1], over: document.documentElement.scrollWidth - innerWidth }; });
    out.push(['スマホの合戦で、陣形を選べて、操作盤が盤面を隠さない', m.f === 'ganko' && m.top >= m.low && m.over <= 1, JSON.stringify(m)]);
    return out;
  }
};

// --part=1/3 … 通常の検査は組ごと、--inject は故障ごとに分けて流せる
const part = (process.argv.find(a => a.startsWith('--part=')) || '').slice(7).split('/').map(Number), PART = part[1] && !process.argv.includes('--inject') ? part : null;
async function check(browser, patch, only) {
  const { s, base } = await serve(patch), errs = [];
  const open = async (viewport = { width: 1440, height: 900 }) => {
    const p = await (await browser.newContext({ viewport })).newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/nai\.(mp4|webp)|404/.test(m.text())) errs.push(m.text()); });
    p.on('response', r => { if (r.status() >= 400 && !/movies\/nai\./.test(r.url())) errs.push(`HTTP ${r.status()} ${r.url().slice(-60)}`); });
    await p.addInitScript(() => { window.__SANGUO_TEST = true; try { localStorage.setItem('sanguoTutorialSeen', '1'); } catch (e) {} });
    await p.goto(base); await p.waitForFunction(() => !!window.SANGUO_DEBUG, null, { timeout: 30000 }); return p;
  };
  const res = (await Promise.all(Object.entries(GROUPS).filter(([k], i) => (!only || only.split(',').includes(k)) && (!PART || i % PART[1] === PART[0] - 1)).map(async ([k, f]) => { try { return await f(open); } catch (e) { return [[`${k} の検査が走る`, false, String(e.message || e).slice(0, 260)]]; } }))).flat();
  await Promise.all(browser.contexts().map(c => 0)); s.close(); s.closeAllConnections && s.closeAllConnections();
  return res.concat([['例外・404が出ない', !errs.length, [...new Set(errs)].slice(0, 3).join(' / ')]]);
}

const J = 'assets/js/sanguo-', FAULTS = [   // [名前, 組, 落ちるべき検査, ファイル, 元, 壊した形]
  ['曲を出力へつながない', 'sound', '曲が', J + 'audio.js', 'busB.connect(master);', ''],
  ['消音が効かない', 'sound', '消音', J + 'audio.js', 'muted=!!', 'muted=false&&!!'],
  ['効果音の名前を書き間違える', 'sound', '登録済み', 'sanguo.html', "sfx('ambush')", "sfx('ambsh')"],
  ['絵巻のあと曲が小さいまま', 'movie', '戻る', J + 'movies.js', "box.classList.add('hidden');box.replaceChildren();\n    if(A())A().duck(1);", "box.classList.add('hidden');box.replaceChildren();"],
  ['州の色を塗らない', 'drawing', '州の色', J + 'gfx.js', 'g.drawImage(T,v.x,v.y,W,H);', ''],
  ['布地を貼る順番を間違える', 'drawing', '木の模様', J + 'gfx.js', "paint(q);q.globalCompositeOperation='destination-in';q.drawImage(m,0,0,w,h);return l;", "q.drawImage(m,0,0,w,h);q.globalCompositeOperation='source-in';paint(q);return l;"],
  ['国策が収穫に効かない', 'rules', '収穫', J + 'systems.js', "S.tech(f,'farm')*.08", "S.tech(f,'farm')*0"],
  ['国策が合戦に効かない', 'rules', '百錬', J + 'systems.js', 'return S.atkMul(owner(a.side))*f.atk', 'return f.atk'],
  ['国策を保存しない', 'rules', '保存され', 'sanguo.html', 'plus:SYS?SYS.pack():undefined,', ''],
  ['決断を選ばずに巡が進む', 'rules', '巡が止まり', 'sanguo.html', 'if(SYS&&SYS.modalOpen()&&state.pending)return;', ''],
  ['挟撃が効かない', 'rules', '挟撃', J + 'systems.js', 'S.flankers(a,d)*.1', '0'],
  ['戦意がなくても戦法を撃てる', 'rules', '固有戦法8種', J + 'systems.js', "if((s.gauge||0)<100)return", 'if(0)return'],
  ['三すくみを取り違える', 'duel', '三すくみ', J + 'duel.js', "beats:'feint',d", "beats:'parry',d"],
  ['手を選ばず勝負が飛ぶ', 'duel', '飛ばない', 'sanguo.html', "if(D&&D.m&&(D.phase==='choose'||D.phase==='clash'))return;", ''],
  ['スマホで操作盤が盤を隠す', 'screen', '盤面を隠さない', 'assets/css/sanguo-plus.css', '.bDock{max-height:calc(100% - 96px - 76vw);bottom:8px}', '.bDock{max-height:none;bottom:200px}'],
];
const browser = await launch(); let fail = 0;
if (process.argv.includes('--inject')) {
  const one = async ([n, grp, want, file, a, b]) => { const src = read(file).replace(/\r\n/g, '\n'); if (src.split(a).length !== 2) return [n, false, '置換箇所が見つからない']; const bad = (await check(browser, { [file]: src.replace(a, () => b) }, grp)).filter(r => r[1] === false); return [n, bad.some(r => r[0].includes(want)), bad.map(r => r[0]).slice(0, 3).join('、')]; };
  const LIST = part[1] ? FAULTS.filter((_, i) => i % part[1] === part[0] - 1) : FAULTS;   // --part=1/2 で分けて流せる
  for (let i = 0; i < LIST.length; i += 5) for (const [n, ok, d] of await Promise.all(LIST.slice(i, i + 5).map(one))) { console.log(`${ok ? '✅ 検出' : '❌ すり抜け'} ${n} — ${d}`); if (!ok) fail++; }
} else {
  const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || null;
  for (const [n, ok, d] of await check(browser, {}, only)) { console.log(`${ok === null ? '△' : ok ? '✅' : '❌'} ${n}${d !== '' && (ok !== true || process.argv.includes('-v')) ? ` — ${d}` : ''}`); if (ok === false) fail++; }
}
await browser.close(); console.log(fail ? `\n❌ ${fail}件` : '\n✅ すべて合格'); process.exit(fail ? 1 : 0);
