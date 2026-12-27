#!/usr/bin/env node
/*
 * verify-sanguo-history.mjs — 三国志・天下三分の「8つの時代の勢力図」が史実と地図に合っているかを確かめる
 *
 * 都市や勢力を足すと、隣が片道になる・州の色が隣の州と入れ替わる・亡くなった武将が城にいる・
 * 古いセーブで城が消える、が例外もエラーも出さずに起きる。史実の要所は下の FACTS に別に持ち、
 * sanguo-scenarios.js の書き間違いを見つけられるようにしてある（同じ表を写して比べない）。
 *
 * 使い方: node scripts/verify-sanguo-history.mjs [--inject]    CHROMIUM_PATH でブラウザを指定できる
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4' };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

// 年: 「君主名 = その年に押さえていた都市」。勢力IDでなく君主名で書く（呼び名の差し替えも同時に確かめるため）
const FACTS = {
  184: '張角=ye,wan 董卓=an_ding 孫堅=xia_pi 劉備=ji 韓遂=wu_wei 張魯=han_zhong 霊帝=luo_yang,chang_an',
  190: '董卓=luo_yang,chang_an 袁紹=nan_pi 韓馥=ye 公孫瓚=bei_ping 劉虞=ji 公孫度=liao_dong 袁術=wan 孫堅=chang_sha 劉表=xiang_yang 陶謙=xia_pi 孔融=bei_hai 劉焉=cheng_du 曹操=chen_liu 張燕=shang_dang 士燮=jiao_zhi',
  198: '呂布=xia_pi 劉備=xiao_pei 曹操=xu_chang 袁術=shou_chun 張繡=wan 孫策=jian_ye,wu,kuai_ji 李傕=chang_an 公孫瓚=ji 袁紹=ye 劉璋=cheng_du 劉表=xiang_yang',
  200: '袁紹=ye,ji,jin_yang 曹操=xu_chang,wan,luo_yang 劉備=xia_pi 孫策=jian_ye,lu_jiang,poyang 劉表=xiang_yang,chang_sha 馬騰=wu_wei',
  207: '曹操=ye,ji,xia_pi 劉備=xin_ye 劉表=xiang_yang,jiang_ling,jiang_xia 孫権=jian_ye,wuchang 公孫康=liao_dong 張魯=han_zhong',
  208: '曹操=xiang_yang,jiang_ling 劉備=jiang_xia 孫権=wuchang,jian_ye 馬超=wu_wei 劉璋=cheng_du 各地の太守=chang_sha,ling_ling,gui_yang,wu_ling',
  214: '劉備=cheng_du,jiang_ling 曹操=xiang_yang,chang_an,he_fei 孫権=jian_ye,lu_jiang 張魯=han_zhong 韓遂=wu_wei',
  223: '劉禅=cheng_du,han_zhong,yong_an,yong_chang 曹丕=luo_yang,xiang_yang,shang_yong,chang_an 孫権=jiang_ling,chang_sha,wuchang 孟獲=jian_ning,zang_ke 公孫恭=liao_dong 士燮=jiao_zhi'
};
// その年にもう亡くなっている（いてはいけない）人と、まだ出てこない人
const ABSENT = { 190: 'zhuge_liang jiang_wei deng_ai sima_zhao', 198: 'sun_jian dong_zhuo tao_qian', 200: 'lu_bu chen_gong gongsun_zan', 207: 'guo_jia sun_ce yuan_shao', 208: 'liu_biao', 214: 'pang_tong zhou_yu xun_yu', 223: 'guan_yu zhang_fei cao_cao liu_bei lu_meng xiahou_dun huang_zhong' };

function serve(patch = {}) {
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
async function check(browser, patch) {
  const { s, base } = await serve(patch), errs = [], ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/error|warning/.test(m.type()) && /sanguo|Error/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  p.on('response', r => { if (r.status() >= 400) errs.push(`HTTP ${r.status()} ${r.url().slice(-60)}`); });
  await p.addInitScript(() => { window.__SANGUO_TEST = true; try { localStorage.setItem('sanguoTutorialSeen', '1'); } catch (e) {} });
  let out = [];
  try {
    await p.goto(base); await p.waitForFunction(() => !!window.SANGUO_DEBUG, null, { timeout: 30000 });
    out = await p.evaluate(async ([FACTS, ABSENT]) => {
      const D = SANGUO_DEBUG, S = D.state, C = D.CITIES, by = D.cityById, r = [], ok = (n, bad) => r.push([n, !bad.length, bad.slice(0, 6).join(' / ')]);
      const F = id => D.FACTIONS.find(f => f.id === id), SC = window.SANGUO_SCENARIOS || [], start = (s, f) => D.startScenario(D.SCENARIO_STORIES.find(x => x.id === s.id), f || s.playable[0], 'normal');
      ok('都市が49、時代が8つある', C.length === 49 && SC.length === 8 ? [] : [C.length + '都市 ' + SC.length + '時代']);
      ok('街道はどの都市からも往復でき、全土がつながっている', (() => {
        const b = []; C.forEach(c => c.neighbors.forEach(n => { if (!by[n]) b.push(`${c.id}→${n} が無い`); else if (!by[n].neighbors.includes(c.id)) b.push(`${c.id}→${n} が片道`); }));
        const seen = new Set([C[0].id]), q = [C[0]]; while (q.length) q.pop().neighbors.forEach(n => { if (by[n] && !seen.has(n)) { seen.add(n); q.push(by[n]); } }); if (seen.size !== C.length) b.push('届かない: ' + C.filter(c => !seen.has(c.id)).map(c => c.id)); return b;
      })());
      const im = new Image(); im.src = 'assets/sanguo/art/provinces.webp'; await im.decode(); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      ok('どの都市も陸の上にあり、自分の州の色の中にある', C.map((c, i) => { const v = Math.round(g.getImageData(Math.round(c.x * im.width), Math.round(c.y * im.height), 1, 1).data[0] / 5); return v === i + 1 ? '' : `${c.name}: 州番号 ${v}（正しくは ${i + 1}）`; }).filter(Boolean));
      ok('都市どうしが重ならない', (() => { const b = []; C.forEach((a, i) => C.slice(i + 1).forEach(c => { const d = Math.hypot((a.x - c.x) * 1774, (a.y - c.y) * 887); if (d < 68) b.push(`${a.name}と${c.name} ${d.toFixed(0)}px`); })); return b; })());
      const own = [], who = [], miss = [], dead = [], dup = [], wild = [], face = [];
      for (const s of SC) {
        const list = s.own.flatMap(o => o[2].split(/\s+/)); if (new Set(list).size !== list.length || C.some(c => !list.includes(c.id))) own.push(`${s.year}: 重複 ${list.filter((x, i) => list.indexOf(x) !== i)} 欠け ${C.filter(c => !list.includes(c.id)).map(c => c.id)}`);
        start(s);
        FACTS[s.year].split(' ').forEach(t => { const [lord, cs] = t.split('='); cs.split(',').forEach(c => { const f = F(by[c].owner); if (!f || f.leader !== lord) who.push(`${s.year} ${by[c].name}: ${f && f.leader}（史実は${lord}）`); }); });
        const seen = {}; C.forEach(c => { c.generals.forEach(x => { if (seen[x]) dup.push(`${s.year} ${x}`); seen[x] = 1; if (D.genName(x) === x) face.push(x); }); });
        const all = new Set(C.flatMap(c => [...c.generals, ...(c.wild || [])])); (ABSENT[s.year] || '').split(' ').filter(Boolean).forEach(x => { if (all.has(x)) dead.push(`${s.year} ${D.genName(x)}`); });
        s.playable.forEach(f => { if (!C.some(c => c.owner === f)) miss.push(`${s.year} ${f}`); const N = F(f); if (!N || !N.name || !N.en) miss.push(`${s.year} ${f} の名`); });
        const cols = [...new Set(C.map(c => c.owner))], fl = cols.map(f => F(f).flag || F(f).name[0]); fl.forEach((x, i) => { if (fl.indexOf(x) !== i) wild.push(`${s.year} 旗「${x}」が2つ`); });
      }
      ok('8つの時代すべてで、49都市の持ち主が1つずつ決まっている', own);
      ok('要所の持ち主が史実どおり（君主の名で照合）', who);
      ok('亡くなった人・まだ若い人が、その時代に出てこない', dead);
      ok('同じ武将が2か所にいない', dup);
      ok('選べる勢力には必ず領地と日英の名がある', miss);
      ok('同じ時代に、旗の字が重なる勢力がない', wild);
      ok('武将の名が英字のIDのまま出ない', [...new Set(face)]);
      ok('どの勢力を選んでも、始めた途端に勝ちも負けもしない', (() => { const b = []; for (const s of SC) for (const f of s.playable) { start(s, f); const n = C.filter(c => c.owner === f).length; if (S.victory.ratio * C.length < n + 7.99) b.push(`${s.year} ${f} ${n}都市で目標${(S.victory.ratio * C.length).toFixed(0)}`); } for (const f of SC[1].playable) { start(SC[1], f); for (let i = 0; i < 3; i++) { if (S.pending) S.pending = null; D.endTurn(); } if (S.over) b.push('190 ' + f + ' が3巡で終わる'); } return b; })());
      ok('諸郡太守は自分から攻めない', (() => { const b = []; for (const s of [SC[1], SC[2]]) { start(s); const n0 = C.filter(c => c.owner === 'han').map(c => c.id); S.turn = 11; for (let i = 0; i < 12 && !S.over; i++) { C.forEach(c => { c.food = 9000; c.garrison = c.owner === 'han' ? 180 : c.owner === S.faction ? 90 : 14; }); if (S.pending) S.pending = null; D.endTurn(); } C.forEach(c => { if (c.owner === 'han' && !n0.includes(c.id)) b.push(`${s.year} ${c.name}を取った`); }); } return b; })());
      ok('続きから始めても、その時代の呼び名に戻る', (() => { start(SC[1], 'wei'); D.saveGame(); const keep = localStorage.getItem('sanguo_save_v2'); start(SC[7]); localStorage.setItem('sanguo_save_v2', keep); const mid = F('wei').name; const k = D.loadGame(); return k && mid === '魏' && F('wei').name === '曹操軍' ? [] : [mid, F('wei').name]; })());
      ok('20都市だった頃の保存も開け、増えた都市は元の州の主が治める', (() => {
        const OLD = 'chang_an luo_yang ye xu_chang ping_yuan liao_dong wan xiang_yang jiang_ling he_fei jian_ye kuai_ji chang_sha cheng_du han_zhong zi_tong jiang_zhou jiang_xia wuchang poyang'.split(' ');
        start(SC[7], 'shu'); D.saveGame(); const d = JSON.parse(localStorage.getItem('sanguo_save_v2')); d.cities = d.cities.filter(c => OLD.includes(c.id)); d.cities.forEach(c => { if (c.id === 'liao_dong') c.owner = 'shu'; if (c.id === 'wan') c.owner = 'wu'; });
        start(SC[1], 'wei'); localStorage.setItem('sanguo_save_v2', JSON.stringify(d)); if (!D.loadGame()) return ['読めない'];
        const b = []; if (by.ji.owner !== 'shu') b.push('薊=' + by.ji.owner); if (by.xin_ye.owner !== 'wu') b.push('新野=' + by.xin_ye.owner); if (C.some(c => !(c.garrison >= 0) || !(c.prosperity > 0) || !Array.isArray(c.generals))) b.push('値の壊れた都市'); if (C.filter(c => !OLD.includes(c.id)).some(c => c.generals.length)) b.push('増えた都市に別の時代の武将'); D.endTurn(); return b;
      })());
      return r;
    }, [FACTS, ABSENT]);
  } catch (e) { out.push(['検査が最後まで走る', false, String(e.message || e).slice(0, 260)]); }
  await ctx.close(); s.close(); s.closeAllConnections && s.closeAllConnections();
  return out.concat([['例外・警告・404が出ない', !errs.length, [...new Set(errs)].slice(0, 3).join(' / ')]]);
}

const SCN = 'assets/js/sanguo-scenarios.js', FAULTS = [   // [名前, 落ちるべき検査, ファイル, 元, 壊した形]
  ['街道を片道にする', '往復', 'sanguo.html', "neighbors:['bei_ping']}", 'neighbors:[]}'],
  ['都市を海へ置く', '陸の上', 'sanguo.html', "name:'遼東',x:.832,y:.058", "name:'遼東',x:.80,y:.18"],
  ['208年の江陵を劉備に渡す', '史実どおり', SCN, 'xin_ye xiang_yang jiang_ling\'], [\'shu\',74,\'jiang_xia\'', 'xin_ye xiang_yang\'], [\'shu\',74,\'jiang_xia jiang_ling\''],
  ['都市を1つ書き忘れる', '1つずつ', SCN, "['nanman',72,'jian_ning zang_ke']", "['nanman',72,'jian_ning']"],
  ['没年を見ない', '亡くなった人', 'sanguo.html', '&&!gone.has(id)', ''],
  ['時代の呼び名を戻さない', '呼び名に戻る', 'sanguo.html', '    nameFactions(setupById(state.scenario));\n', ''],
  ['太守が攻める', '攻めない', 'sanguo.html', 'f.passive=P.indexOf(f.id)>=0;', 'f.passive=false;'],
  ['古い保存で増えた都市を埋めない', '20都市だった', 'sanguo.html', '    fillNewCities(d);\n', ''],
  ['開始時の領地を見ずに勝利を決める', '始めた途端', 'sanguo.html', 'su.victory.ratio),n+8)', 'su.victory.ratio),0)'],
  ['始めた巡からAIが攻め込む', '始めた途端', 'sanguo.html', 'if(vsPlayer&&state.turn<=GRACE_TURNS)return;', ''],
  ['旗の字を同じにする', '旗の字', SCN, "['劉璋軍','劉璋','璋','LIU ZHANG'] },\n    notes:'劉表が没し", "['劉璋軍','劉璋','備','LIU ZHANG'] },\n    notes:'劉表が没し"]
];
const tries = process.env.CHROMIUM_PATH ? [{ executablePath: process.env.CHROMIUM_PATH }] : [fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : { channel: 'chrome' }, {}];
let browser; for (const o of tries) try { browser = await chromium.launch(o); break; } catch (e) { if (o === tries.at(-1)) throw e; }
let fail = 0;
if (process.argv.includes('--inject')) {
  const one = async ([n, want, file, a, b]) => { const src = read(file); if (src.split(a).length !== 2) return [n, false, '置換箇所が見つからない']; const bad = (await check(browser, { [file]: src.replace(a, () => b) })).filter(x => !x[1]); return [n, bad.some(x => x[0].includes(want)), bad.map(x => x[0]).join(' | ') || '何も落ちなかった']; };
  for (let i = 0; i < FAULTS.length; i += 3) for (const [n, ok, d] of await Promise.all(FAULTS.slice(i, i + 3).map(one))) { console.log(`${ok ? '✅ 検出' : '❌ すり抜け'} ${n} — ${d}`); if (!ok) fail++; }
} else for (const [n, ok, d] of await check(browser, {})) { console.log(`${ok ? '✅' : '❌'} ${n}${ok ? '' : ` — ${d}`}`); if (!ok) fail++; }
await browser.close(); console.log(fail ? `\n❌ ${fail}件` : '\n✅ すべて合格'); process.exit(fail ? 1 : 0);
