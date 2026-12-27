#!/usr/bin/env node
/* 源平争乱記の追加部分（絵巻・効果音・一騎打ち・高精細の地図と盤面）の検査。約60秒
 *   node scripts/verify-genpei-plus.mjs            全部
 *   node scripts/verify-genpei-plus.mjs --only=duel 組だけ（media map battle field duel movie saga guide）
 *   node scripts/verify-genpei-plus.mjs --inject   故障を仕込み、狙った検査が ✗ になるか（--part=1/3 で分割、--fault=名前の一部）
 * 例外が出ないまま壊れるものを見る: 音が無音／動画が欠けている／釦が押せない／討った将がまた出る／敵の番で合が2つ進む */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.csv': 'text/csv' };
let fault = null;
const server = http.createServer((q, r) => {
  const rel = decodeURIComponent(q.url.split('?')[0]).slice(1), f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory() || (fault && fault.gone === rel)) { r.writeHead(rel === 'favicon.ico' ? 204 : 404); return r.end(); }
  let b = fs.readFileSync(f); if (fault && fault.file === rel) { const s = b.toString('utf8'); if (!s.includes(fault.from)) throw new Error('故障を仕込む場所が無い: ' + fault.name); b = Buffer.from(s.replace(fault.from, fault.to)); }
  const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), h = { 'content-type': MIME[path.extname(f)] || 'text/plain', 'accept-ranges': 'bytes' };
  if (m) { const a = +m[1], e = m[2] ? +m[2] : b.length - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${e}/${b.length}` }); return r.end(b.subarray(a, e + 1)); }
  r.writeHead(200, h); r.end(b);
});
await new Promise((o) => server.listen(0, '127.0.0.1', o)); const URL0 = `http://127.0.0.1:${server.address().port}/genpei.html`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });

const GROUPS = {
  /* 音と動画が、在って・鳴って・30秒あるか */
  async media(p, ok) {
    const r = await p.evaluate(async () => {
      const G = GENPEI_DEBUG, ac = new OfflineAudioContext(1, 48000, 48000), rms = (b, a, n) => { const d = b.getChannelData(0), i = Math.floor(a * b.sampleRate), e = Math.min(d.length, i + Math.floor(n * b.sampleRate)); let s = 0; for (let k = i; k < e; k++) s += d[k] * d[k]; return Math.sqrt(s / Math.max(1, e - i)); }, get = async (u) => { const q = await fetch(u); if (!q.ok) throw new Error(u); return ac.decodeAudioData(await q.arrayBuffer()); };
      const j = await (await fetch('assets/genpei/audio/sfx.json')).json(), b = await get('assets/genpei/audio/sfx.m4a'), off = await (async () => { const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 0.05) return i / b.sampleRate; return 0; })(), quiet = Object.entries(j.s).filter(([, [a, n]]) => rms(b, a, n + off) < 0.004).map((e) => e[0]);
      const lines = GENPEI_NANORI.lines, silent = GENPEI_NANORI.silent, miss = []; await Promise.all(Object.keys(lines).filter((id) => !silent.has(id)).map(async (id) => { try { const v = await get(`assets/genpei/audio/nanori/${id}.m4a`); if (v.duration < 1 || rms(v, 0, v.duration) < 0.01) miss.push(id); } catch (_) { miss.push(id); } }));
      const film = await Promise.all(GENPEI_MOVIES.LIST.map((m) => new Promise((o) => { const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => o([m.id, v.duration]); v.onerror = () => o([m.id, 0]); v.src = `assets/genpei/video/${m.id}.mp4`; })));
      const used = [...new Set([...document.querySelectorAll('script')].map((x) => x.textContent).join('').matchAll(/_se\('([a-z_]+)'/g))].map((m) => m[1]);
      return { n: Object.keys(j.s).length, quiet, miss, lines: Object.keys(lines).length, noline: G.GENERALS.filter((g) => !lines[g.id]).map((g) => g.id), film, unknown: used.filter((n) => !j.s[n]), used: used.length, evs: G.TIMELINE.length };
    });
    ok('効果音が全部、無音でない', r.n >= 40 && !r.quiet.length, `${r.n}種 無音=${r.quiet}`);
    ok('合戦で呼ぶ効果音の名前が、全部実在する', r.used >= 12 && !r.unknown.length, `${r.used}種 不明=${r.unknown}`);
    ok('全武将に名乗りの文がある', !r.noline.length, String(r.noline)); ok('名乗りの声が全部鳴る', !r.miss.length, String(r.miss));
    ok('絵巻が15本、どれも30秒', r.film.length === 15 && r.film.every((f) => Math.abs(f[1] - 30) < 0.3), r.film.filter((f) => Math.abs(f[1] - 30) >= 0.3).join(' '));
    const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/genpei-media/narration/times.json'), 'utf8')), nn = r.film.map((f) => f[0]).filter((id) => !(T[id] && T[id].length === 5 && T[id][4][1] < 30)); ok('どの絵巻にも語りが5つ入る', !nn.length, String(nn));
    const cred = r.film.map((f) => f[0]).filter((id) => !fs.readFileSync(path.join(ROOT, `assets/genpei/video/${id}.mp4`)).includes('VOICEVOX:青山龍星')); ok('動画に声の表記が埋めてある', !cred.length, String(cred));
  },
  /* 国の形と、押した所の国 */
  async map(p, ok) {
    await p.evaluate(() => GENPEI_DEBUG.gotoMap('s1180', 'kamakura')); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => { const G = GENPEI_DEBUG, bad = [], sh = GENPEI_PROVINCE_SHAPES; for (const k of G.DATA.kyoten) { if (!k.mx) continue; const at = GENPEI_GFX.provinceAt(k.mx, k.my); if (at && at !== k.province) bad.push(`${k.jp}:${at}`); } const none = G.DATA.kyoten.filter((k) => { if (!k.mx || GENPEI_GFX.provinceAt(k.mx, k.my)) return false; for (let a = 0; a < 32; a++) for (let r = 1; r < 15; r++) if (GENPEI_GFX.provinceAt(k.mx + Math.cos(a / 5.1) * r / 1672, k.my + Math.sin(a / 5.1) * r / 941) === k.province) return false; return true; }).length; return { bad, none, n: Object.keys(sh.p).length, box: Object.keys(G.DATA.provBox).filter((x) => !sh.p[x]), total: G.DATA.kyoten.length }; });
    ok('国の形が全部ある', r.n >= 66 && !r.box.length, `${r.n} 欠け=${r.box}`); ok('拠点が、自分の国の形の中か、その岸辺にある', r.total > 200 && r.bad.length === 0 && r.none === 0, `別の国=${r.bad.slice(0, 6)} 外=${r.none}/${r.total}`);
    const c = await p.evaluate(async () => { const c = document.getElementById('game') || document.querySelector('canvas'), g = c.getContext('2d'), sc = GENPEI_DEBUG.game.scene, k = c.width / 1440, k2 = GENPEI_DEBUG.DATA.kyotenById.tachi_kamakura, s = sc._m2n(k2.mx - 0.006, k2.my - 0.008), pick = () => { const d = g.getImageData(Math.round(s.x * k) - 5, Math.round(s.y * k) - 5, 10, 10).data; let a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) a[j] += d[i + j] / 100; return a; }, wait = (t) => new Promise((o) => setTimeout(o, t)); GENPEI_GFX.driftFor = () => null; sc.drift = null; sc.driftKind = ''; await wait(700); const a = pick(); for (const q of GENPEI_DEBUG.DATA.kyoten) if (q.province === k2.province) sc.state.kyoten[q.id].owner = 'taira'; await wait(900); const b = pick(); return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }); ok('国の持ち主が変わると、地図の色も変わる', c > 6, `差 ${c.toFixed(1)}`);
    const q = await p.evaluate(() => { const sc = GENPEI_DEBUG.game.scene, k = GENPEI_DEBUG.DATA.kyotenById.kokufu_suruga, s = sc._m2n(k.mx, k.my), cv = document.querySelector('canvas'), r = cv.getBoundingClientRect(); return [r.left + s.x / 1440 * r.width, r.top + s.y / 810 * r.height]; }); await p.mouse.click(q[0], q[1]); await p.waitForTimeout(250); ok('細かい画面では、画素を増やして描く', await p.evaluate(() => GENPEI_GFX.scale > 1.2 && document.querySelector('canvas').width > 1700), ''); ok('地図の国を押すと、その国が選ばれる', await p.evaluate(() => GENPEI_DEBUG.game.scene.province) === 'suruga', await p.evaluate(() => GENPEI_DEBUG.game.scene.province));
  },
  /* 合戦: 敵の番を見せる進行・音・見込みの損害 */
  async battle(p, ok) {
    await p.evaluate(async () => { await GENPEI_SFX.load(); GENPEI_DEBUG.gotoBattle('s1180', 'kamakura', 'kokufu_izu', 'kokufu_suruga'); GENPEI_DEBUG.game.scene.challenged = true; }); await p.waitForTimeout(500);
    const pre = await p.evaluate(() => { const s = GENPEI_DEBUG.game.scene; window.__n = 0; const f = s._endRound; s._endRound = function (g) { window.__n++; return f.call(this, g); }; const a = GENPEI_DEBUG.Battle.alive(s.b, 'atk')[0], d = GENPEI_DEBUG.Battle.alive(s.b, 'def')[0]; a.hx = d.hx - 2; a.hy = d.hy; GENPEI_SFX.played.length = 0; const c = document.querySelector('canvas').getBoundingClientRect(), at = (u) => { const v = s._pos(u); return [c.left + v.x / 1440 * c.width, c.top + v.y / 810 * c.height]; }; return { round: s.b.round, a: at(a), d: at(d), hp: d.troops, id: d.id, can: GENPEI_DEBUG.Battle.canShoot(s.b, a, d) }; });
    await p.mouse.click(...pre.a); await p.waitForTimeout(150); const sel = await p.evaluate(() => !!GENPEI_DEBUG.game.scene.sel); await p.mouse.click(...pre.d); await p.waitForTimeout(700);
    const hit = await p.evaluate((id) => { const s = GENPEI_DEBUG.game.scene; return { hp: s.b.units.find((u) => u.id === id).troops, played: [...GENPEI_SFX.played] }; }, pre.id);
    ok('隊を押し、敵を押すと攻められる', sel && (!pre.can || hit.hp < pre.hp), `${pre.hp}→${hit.hp}`); ok('攻めると音が鳴る', hit.played.some((n) => /bow|clash|arrow/.test(n)), hit.played.join());
    await p.keyboard.press('e'); await p.waitForTimeout(150); const q = await p.evaluate(() => !!GENPEI_DEBUG.game.scene.queue); await p.keyboard.press('e'); await p.waitForFunction(() => !GENPEI_DEBUG.game.scene.queue, null, { timeout: 15000 }).catch(() => {});
    const aft = await p.evaluate(() => { const s = GENPEI_DEBUG.game.scene; return { round: s.b.round, n: window.__n, over: !!s.result }; }); ok('敵の番は、ひと隊ずつ動いて1合だけ進む', q && aft.round === pre.round + 1 && aft.n === 1, JSON.stringify([pre.round, aft]));
    const tr = await p.evaluate(() => { const G = GENPEI_DEBUG, bad = Object.keys(G.TERRAIN).filter((t) => !GENPEI_GFX.LOOK[t]); const s = G.game.scene, t = s._terrainCache; return { bad, ok: !!t && t.width >= 900 }; }); ok('全部の地形に描き方がある', tr.ok && !tr.bad.length, String(tr.bad));
    const mute = await p.evaluate(() => { GENPEI_SFX.setEnabled(false); const r = GENPEI_SFX.played.length; GENPEI_DEBUG.game.scene._se('clash'); const a = GENPEI_SFX.played.length; GENPEI_SFX.setEnabled(true); GENPEI_DEBUG.game.scene._se('clash'); return [a - r, GENPEI_SFX.played.length - a]; }); ok('音を切ると鳴らず、戻すと鳴る', mute[0] === 0 && mute[1] === 1, mute.join());
  },
  /* 盤面の絵: 素材がそろい、規則の地形と合い、読めないときは元の描き方に代わるか */
  async field(p, ok) {
    const r = await p.evaluate(async () => {
      const G = GENPEI_DEBUG, F = GENPEI_FIELD, on = await F.load(), o = { x: 20, y: 64, w: 980, h: 620 }; G.gotoBattle('s1180', 'kamakura', 'kokufu_izu', 'kokufu_suruga'); const s = G.game.scene, b = s.b, T = b.terrain, keep = JSON.stringify(T), names = Object.keys(G.TERRAIN), WATER = new Set(['river', 'ford', 'bridge', 'deep_river', 'wet_moat', 'garden_pond', 'irrigation_channel', 'sea', 'deep_sea', 'fast_current', 'shore']), out = { on, fail: F.failed, noKind: names.filter((t) => !F.KIND[t]), wrong: [], n: 0 };
      const bake = (m) => { s.state.month = m; s._terrainCache = null; s._bakeTerrain(); return s._terrainCache; }, fill = (f) => { for (let y = 0; y < T.length; y++) for (let x = 0; x < T[0].length; x++) T[y][x] = f(x, y); };
      for (const m of [1, 4, 7, 10]) { fill((x, y) => names[(x * 5 + y * 3 + m) % names.length]); bake(m); } out.miss = [...F.miss];
      const probe = (tag) => { bake(7); if (!F.wet) { out.wrong.push(tag + ':水なし'); return; } const c = document.createElement('canvas'); c.width = 490; c.height = 310; const g = c.getContext('2d'); g.drawImage(F.wet, 0, 0, 490, 310); for (let y = 0; y < T.length; y++) for (let x = 0; x < T[0].length; x++) { const q = s._pos({ hx: x, hy: y }), a = g.getImageData(Math.round((q.x - o.x) / 2), Math.round((q.y - o.y) / 2), 1, 1).data[3], w = WATER.has(T[y][x]); out.n++; if (w ? a < 90 : a > 20) out.wrong.push(`${tag}:${T[y][x]}@${x},${y}=${a}`); } };
      for (const [art, mode] of [['uji_byodoin', 'field'], ['fujigawa', 'field'], ['kokufu', 'siege'], ['josaku_siege', 'siege'], ['gosho', 'siege'], ['dannoura', 'naval']]) { fill((x, y) => (mode === 'naval' ? 'sea' : (x * 7 + y * 3) % 11 === 0 ? 'river' : 'plain')); b.mode = mode; b.artId = art; G.applyBattleTerrainProfile(T, art, mode); probe(art); }
      const fine = (c) => { const k = document.createElement('canvas'); k.width = 980; k.height = 620; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 980, 620); const d = g.getImageData(0, 0, 980, 620).data; let e = 0; for (let i = 0; i < d.length - 4; i += 4) e += Math.abs(d[i + 1] - d[i + 5]); return e / (980 * 620); };
      JSON.parse(keep).forEach((row, y) => row.forEach((t, x) => { T[y][x] = t; })); b.mode = 'field'; b.artId = 'kokufu'; const hi = fine(bake(7)); F.ready = false; const c = bake(7); out.back = !!c && c.width >= 900 && !F.wet && !s._fine; const lo = fine(c); F.ready = true; await new Promise((q) => setTimeout(q, 700)); out.again = s._fine && s._terrainCache !== c; out.hi = hi; out.lo = lo; return out;
    });
    ok('盤面の素材が読める', r.on && !r.fail, r.fail); ok('全部の地形に、高精細の描き方がある', !r.noKind.length, String(r.noKind)); ok('四季と全地形で、欠けた素材が無い', !r.miss.length, String(r.miss.slice(0, 8)));
    ok('水のマスは水に、陸のマスは陸に見える', r.n > 600 && !r.wrong.length, `${r.wrong.length}/${r.n} ${r.wrong.slice(0, 5)}`); ok('元の描き方より、ずっと細かい', r.hi > r.lo * 1.6, `${r.hi.toFixed(2)} / ${r.lo.toFixed(2)}`); ok('素材が読めなければ元の描き方になり、読めたら描き直す', r.back && r.again, JSON.stringify([r.back, r.again]));
  },
  /* 一騎打ち: 鍵盤だけで名乗りから決着まで */
  async duel(p, ok) {
    const start = (o) => p.evaluate((o) => { const G = GENPEI_DEBUG; G.gotoBattle('s1180', 'kamakura', 'kokufu_izu', 'kokufu_suruga'); const s = G.game.scene, a = G.Battle.alive(s.b, 'atk').find((u) => u.gen), d = G.Battle.alive(s.b, 'def').find((u) => u.gen); a.gen = 'minamoto_yoshitsune'; d.gen = 'taira_koremori'; s.challenged = !o.ask; a.hx = d.hx - 1; a.hy = d.hy; s.b.terrain[a.hy][a.hx] = 'plain'; s.sel = a; if (o.accept) G.Battle.acceptChance = () => 1; window.__d = { a: a.gen, d: d.gen, m: G.Battle.alive(s.b, 'def').map((u) => u.morale) }; return window.__d; }, o);
    const st = () => p.evaluate(() => { const d = GENPEI_DEBUG.game.scene.duel; return d ? { ph: d.phase, wait: d.wait, next: d.next, ki: d.ki.me, win: d.win, hp: { ...d.hp } } : null; });
    await start({ accept: true }); await p.waitForTimeout(150); await p.keyboard.press('d'); await p.waitForTimeout(200); const seen = new Set(); let s = await st(); ok('D で名乗ると一騎打ちが始まる', !!s && s.ph === 'call', JSON.stringify(s));
    const beat = { kiri: '2', nagashi: '3', sasoi: '1', ougi: '2' };
    const until = Date.now() + 28000; while (s && s.ph !== 'end' && Date.now() < until) { seen.add(s.ph); if (s.ph === 'sword') { if (s.wait <= 0) await p.keyboard.press(s.ki >= 100 ? '4' : beat[s.next]); } else if (s.wait <= 0) await p.keyboard.press('Space'); await p.waitForTimeout(s.wait > 0 ? 120 : 60); s = await st(); }
    ok('鍵盤だけで、矢合わせ・太刀打ち・決着まで進む', !!s && s.ph === 'end' && seen.has('bow') && seen.has('sword'), [...seen].join('→')); ok('読みを全部当てれば勝つ', !!s && s.win === 'me', JSON.stringify(s));
    await p.evaluate(() => { const d = GENPEI_DEBUG.game.scene.duel; d.win = 'me'; }); await p.waitForTimeout(100); await p.keyboard.press('1'); await p.waitForTimeout(300);
    const k = await p.evaluate(() => { const G = GENPEI_DEBUG, sc = G.game.scene, st = sc.state, id = window.__d.d, b2 = G.initBattle(st, { fid: 'kamakura', from: 'kokufu_izu', to: 'kokufu_suruga', troops: 3000 }), rt = G.migrateState(JSON.parse(JSON.stringify(st))) || st; return { over: !sc.duel, fallen: !!st.fallen[id], again: b2.units.some((u) => u.gen === id), rec: st.duelRecord[window.__d.a], keep: !!(rt.fallen && rt.fallen[id]), morale: G.Battle.alive(sc.b, 'def').map((u) => u.morale) }; });
    ok('討ち取った将は、次の戦に出てこない', k.over && k.fallen && !k.again && k.keep, JSON.stringify(k)); ok('討つと敵の士気が落ち、戦績が残る', k.morale.every((m) => m < 100) && k.rec && k.rec.wins === 1, JSON.stringify(k.rec));
    const F = await p.evaluate(async () => { const G = GENPEI_DEBUG, out = {}; for (const f of ['capture', 'spare']) { G.gotoBattle('s1180', 'kamakura', 'kokufu_izu', 'kokufu_suruga'); const s = G.game.scene, a = G.Battle.alive(s.b, 'atk').find((u) => u.gen), d = G.Battle.alive(s.b, 'def').find((u) => u.gen), id = d.gen, me = s.state.factions.kamakura, g0 = me.gold, r0 = me.reputation; s._startDuel(a, d); s.duel.hp.foe = 0; s.duel.go('end'); s.duel.choose(f); const av = G.genAvailable(s.state, G.GENERALS.find((g) => g.id === id)); s.state.turn += 6; out[f] = { gold: me.gold - g0, rep: me.reputation - r0, av, later: G.genAvailable(s.state, G.GENERALS.find((g) => g.id === id)) }; }
      const lord = G.GENERALS.find((g) => g.jp === '平清盛'); out.lord = null; G.gotoBattle('s1180', 'kamakura', 'kokufu_izu', 'kokufu_suruga'); const s = G.game.scene, a = G.Battle.alive(s.b, 'atk').find((u) => u.gen), d = G.Battle.alive(s.b, 'def').find((u) => u.gen); d.gen = lord.id; s._startDuel(a, d); s.duel.hp.foe = 0; s.duel.go('end'); out.lord = s.duel.fates(); s.duel.choose('spare'); out.lordAlive = !s.state.fallen[lord.id]; return out; });
    ok('生け捕ると金を得て、半年は戻らない', F.capture.gold === 60 && !F.capture.av && F.capture.later, JSON.stringify(F.capture)); ok('見逃すと評判が上がる', F.spare.rep === 15 && F.spare.av, JSON.stringify(F.spare)); ok('当主は討ち取れない', F.lord.join() === 'spare' && F.lordAlive, String(F.lord));
    await start({ accept: true }); await p.waitForTimeout(100); await p.keyboard.press('d'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok('Esc でおまかせにできる', await p.evaluate(() => !GENPEI_DEBUG.game.scene.duel && Object.keys(GENPEI_DEBUG.game.scene.state.duelRecord).length === 2), '');
    await start({ ask: true }); await p.evaluate(() => { const s = GENPEI_DEBUG.game.scene, G = GENPEI_DEBUG; s.b.rng = () => 0; s._maybeChallenge(G.Battle.alive(s.b, 'def').find((u) => u.gen)); }); await p.waitForTimeout(120); const A = await p.evaluate(() => !!GENPEI_DEBUG.game.scene.ask); await p.keyboard.press('2'); await p.waitForTimeout(150); ok('敵からの挑戦を、断れる', A && await p.evaluate(() => !GENPEI_DEBUG.game.scene.ask && !GENPEI_DEBUG.game.scene.duel), '');
    // 釣り合い: 画面を使わず、決まった乱数で多数回
    const W = await p.evaluate(() => { const G = GENPEI_DEBUG, gen = (tachi, chi) => ({ id: 'x', jp: 'x', faction: 'taira', tachi, kisha: 70, chiryaku: chi, kakaku: 60 }), run = (me, foe, how, seed) => { let x = seed * 7919 + 13; const rng = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; let res = null; const d = new GENPEI_DUEL.Duel({ me, foe, rng, canKill: true, stat: (s, k) => (s === 'me' ? me : foe)[k], kit: {}, onEnd: (o) => { res = o; } }), I = { pointer: {}, justPressed: () => false }; d.fx.add = () => {}; d.go('bow'); for (let i = 0; i < 6000 && d.phase !== 'end'; i++) { d.update(0.03, I); if (d.wait > 0) continue; if (d.phase === 'bow' && d.t > 0.3 + rng()) d.loose(); else if (d.phase === 'grapple' && d.t > 0.3 + rng()) d.shove(); else if (d.phase === 'sword') { const c = { kiri: 'nagashi', nagashi: 'sasoi', sasoi: 'kiri', ougi: 'nagashi' }; d.pick(d.ki.me >= 100 ? 'ougi' : how === 'read' ? c[d.seen] : how === 'mash' ? 'kiri' : ['kiri', 'nagashi', 'sasoi'][rng() * 3 | 0]); } } return d.phase === 'end' ? (d.win === 'me' ? 1 : 0) : NaN; }, rate = (a, b, h) => { let n = 0; for (let i = 1; i <= 160; i++) n += run(a, b, h, i); return Math.round(n / 160 * 100); }; const E = gen(75, 70); return { 読む: rate(gen(75, 70), E, 'read'), 乱: rate(gen(75, 70), E, 'rand'), 連打: rate(gen(75, 70), E, 'mash'), 格下: rate(gen(50, 50), gen(95, 80), 'read'), 格上: rate(gen(95, 80), gen(50, 50), 'rand') }; });
    ok('読む手が、でたらめや同じ手の連打より強い', W.読む > W.乱 + 8 && W.読む > W.連打 + 8 && W.読む < 97, JSON.stringify(W)); ok('腕の差が効くが、覆せないほどではない', W.格上 > W.乱 + 10 && W.格下 >= 5 && W.格下 < W.読む, JSON.stringify(W));
  },
  /* 恩賞と所領・因縁と成長 */
  async saga(p, ok) {
    const A = await p.evaluate(() => {
      const G = GENPEI_DEBUG, O = G.ONSHOU, S = G.SAGA, R = G.Rule, me = 'kamakura', mk = () => G.buildState('s1180', me), duel = (st, w, l, f) => G.applyDuelCampaign(st, { accepted: true, win: 'atk', winGenId: w, loseGenId: l, fate: f, death: f === 'kill' }, 'atk'), out = {};
      { const st = mk(), b = R.bandsOf(st, me)[0], inc = R.income(st, me).gold, k = O.sites(st, me).find((x) => x.type === 'kokufu'), h = b.hoko, g = G.grantShinon(st, me, b.id, k.id); out.give = g.ok && b.hoko > h && R.income(st, me).gold < inc && !G.grantShinon(st, me, R.bandsOf(st, me)[1].id, k.id).ok;
        const gar = st.kyoten[k.id].garrison = 10, d0 = R.hokoDecay(st, b.id).parts.some((x) => x[0] === '所領' && x[1] < 0); O.tick(st); out.guard = st.kyoten[k.id].garrison > gar && d0;
        st.kyoten[k.id].owner = 'taira'; const h2 = b.hoko; O.tick(st); out.lost = b.fiefs.length === 0 && b.hoko < h2; }
      { const st = mk(), b = R.bandsOf(st, me)[0], k = O.sites(st, me)[0]; G.grantShinon(st, me, b.id, k.id); b.hoko = 0; const r = Math.random; Math.random = () => 0; try { G.endTurn(st, null); } finally { Math.random = r; } out.leave = b.faction !== me && st.kyoten[k.id].owner !== me; }
      { const st = mk(), bs = R.bandsOf(st, me).slice(0, 3), cl = bs.map((b, i) => ({ band: b.id, merit: [100, 60, 20][i], m: [1, .6, .2][i], gold: [160, 110, 60][i], say: [] })); st.factions[me].gold = 1000; const J = (c) => O.judge(st, cl, c).map((x) => x.d), none = J([0, 0, 0].map(() => ({ kind: 'none' }))), auto = O.auto(st, me, cl), fair = J(auto), rev = O.judge(st, cl, [{ kind: 'none' }, { kind: 'none' }, { kind: 'land', site: O.sites(st, me)[0].id }]);
        out.judge = none.every((d) => d < 0) && none[0] < none[2] && fair[0] > 0 && rev[0].envy && rev[0].d < none[0] && !rev[2].envy; const h = bs.map((b) => b.hoko), a = O.apply(st, me, cl, auto); out.same = a.ok && bs.every((b, i) => Math.round(b.hoko - h[i]) === fair[i]) && st.factions[me].gold < 1000 && bs[0].fiefs.length === 1; out.detail = JSON.stringify([none, fair, rev.map((x) => x.d)]);
        st.factions[me].gold = 0; out.poor = !O.apply(st, me, cl, cl.map(() => ({ kind: 'gold' }))).ok; }
      { const st = mk(), H = G.GEN_BY_ID; out.hidden = !G.genAvailable(st, H.ito_kagekiyo); duel(st, 'kumagai_naozane', 'ito_tadakiyo', 'kill'); const early = G.genAvailable(st, H.ito_kagekiyo); st.turn += 3; S.tick(st); out.heir = !early && G.genAvailable(st, H.ito_kagekiyo) && st.tales.some((t) => t.type === 'heir') && S.edge(st, H.kumagai_naozane, H.ito_kagekiyo).b === 8;
        const f = G.DATA.kyoten.find((k) => st.kyoten[k.id].owner === 'taira' && k.type === 'kokufu').id, us = G.initBattle(st, { fid: me, from: 'kokufu_izu', to: f, troops: 3500 }).units, ids = us.map((u) => u.gen).filter(Boolean); out.meet = ids.includes('ito_kagekiyo') && ids.includes('kumagai_naozane') && new Set(ids).size === ids.length;
        duel(st, 'ito_kagekiyo', 'kumagai_naozane', 'kill'); out.done = st.tales.some((t) => t.type === 'done') && !S.vows(st, 'ito_kagekiyo').length && !!S.vows(st, 'kumagai_naoie').length; }
      { const st = mk(); duel(st, 'kumagai_naozane', 'taira_shigehira', 'spare'); st.turn += 3; const r = Math.random; Math.random = () => 0; try { S.tick(st); } finally { Math.random = r; } out.debt = st.tales.some((t) => t.type === 'join' && t.gen === 'taira_shigehira'); S.join(st, 'taira_shigehira', me); st.favor[me] = ['taira_shigehira'];
        const us = G.initBattle(st, { fid: me, from: 'kokufu_izu', to: 'kokufu_suruga', troops: 3000 }).units; out.join = us[0].side === 'atk' && us[0].gen === 'taira_shigehira' && !us.some((u) => u.side === 'def' && u.gen === 'taira_shigehira'); }
      { const st = mk(); let n = 0; for (; n < 12; n++) { const b = G.initBattle(st, { fid: me, from: 'kokufu_izu', to: 'kokufu_suruga', troops: 3000 }), u = b.units[0]; u.gen = 'kumagai_naozane'; S.feat(u).far = 900; S.afterBattle(st, b, { winner: 'atk' }); } const g = st.growth.kumagai_naozane; out.grow = g.lv === 5 && Object.values(g.add).every((v) => v <= 9) && !!S.title(st, 'kumagai_naozane'); st.favor[me] = ['kumagai_naozane']; const b = G.initBattle(st, { fid: me, from: 'kokufu_izu', to: 'kokufu_suruga', troops: 3000 }); out.stat = G.Battle.stat(b.units[0], 'kisha') > 78; }
      { const st = mk(), b = G.initBattle(st, { fid: me, from: 'kokufu_izu', to: 'kokufu_suruga', troops: 3000 }), [x, y] = b.units; b.rng = () => .5; x.gen = 'minamoto_yoshitsune'; y.gen = 'musashibo_benkei'; x.hx = 4; x.hy = 4; y.hx = 5; y.hy = 4; const t = b.units.find((u) => u.side === 'def'), d1 = G.Battle.damage(b, x, t); y.hx = 9; out.tie = d1 > G.Battle.damage(b, x, t); }
      { const st = JSON.parse(JSON.stringify(mk())), b = Object.values(st.bands)[0]; for (const k of ['bonds', 'tales', 'growth', 'favor', 'sworn', 'heirs']) delete st[k]; for (const x of Object.values(st.bands)) { delete x.fiefs; delete x.letters; } b.shinon = b.home; G.migrateState(st); G.endTurn(st, null); out.old = Array.isArray(st.bonds) && Object.values(st.bands).every((x) => Array.isArray(x.fiefs)); }
      return out;
    });
    ok('所領を与えると奉公が上がり、収入が減り、二重には与えられない', A.give); ok('所領の兵が増え、奉公が落ちにくい', A.guard); ok('奪われた所領は恨みになる', A.lost); ok('背いた団は所領ごと去る', A.leave);
    ok('手柄に見合う賞は喜ばれ、逆の裁きは恨まれる', A.judge, A.detail); ok('見込みと実際の増減が同じ', A.same, A.detail); ok('金が足りなければ裁きは通らない', A.poor);
    ok('遺児は父が討たれるまで出ない', A.hidden); ok('喪が明けると遺児が仇を狙う', A.heir); ok('仇どうしが同じ戦場に出る。同じ将は二隊を率いない', A.meet); ok('仇を討てば果たされ、次の恨みが生まれる', A.done);
    ok('見逃した将が恩を返しに来る', A.debt); ok('迎えた将は味方として出陣する', A.join); ok('武功で腕が伸び、上限を超えない', A.grow); ok('伸びた腕が合戦に効く', A.stat); ok('絆のある将と隣り合うと攻めが強い', A.tie); ok('前の版の保存が、そのまま続けられる', A.old);
    /* 画面: 出兵 → 勝ち → 評定 → 盤面、までを釦だけで */
    const at = (f) => p.evaluate(f).then(async (b) => { const c = await p.evaluate((b) => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (b.x + b.w / 2) / 1440 * r.width, r.top + (b.y + b.h / 2) / 810 * r.height]; }, b); await p.mouse.click(...c); await p.waitForTimeout(350); }), until = (f) => p.waitForFunction(f, null, { timeout: 6000 }).then(() => true, () => false);
    await p.evaluate(() => { const G = GENPEI_DEBUG; G.gotoMap('s1180', 'kamakura'); }); await p.waitForTimeout(300);
    await p.evaluate(() => { const G = GENPEI_DEBUG, s = G.game.scene, st = s.state; st.factions.kamakura.gold = 999; for (const k of G.Rule.ownedKyoten(st, 'kamakura')) st.kyoten[k.id].garrison = 4000; s._launchAttack(G.DATA.kyoten.find((k) => st.kyoten[k.id].owner !== 'kamakura' && s._attackSource(k) && !G.Rule.canCrossSea(st, 'kamakura', s._attackSource(k).id, k.id).sea), G.game); }); await p.waitForTimeout(300);
    await p.evaluate(() => { const s = GENPEI_DEBUG.game.scene; for (const u of s.b.units) if (u.side === 'def') u.troops = 0; s._endRound(GENPEI_DEBUG.game); }); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const c = await p.evaluate(() => { const s = GENPEI_DEBUG.game.scene; return { n: s.constructor.name, k: s.claims && s.claims.length }; }); ok('勝ち戦のあと、恩賞の沙汰が開く', c.n === 'Court' && c.k > 0, JSON.stringify(c));
    if (c.n === 'Court') { await at(() => GENPEI_DEBUG.game.scene.buttons().find((b) => b.k === 'land')); ok('所領の釦で土地が決まる', await p.evaluate(() => { const s = GENPEI_DEBUG.game.scene; window.__site = s.choices[0].site; window.__band = s.claims[0].band; return !!window.__site; })); await at(() => GENPEI_DEBUG.game.scene.buttons().find((b) => b.id === 'go')); await until(() => GENPEI_DEBUG.scene() === 'MapScene'); ok('沙汰を下すと盤面へ戻り、土地が渡っている', await p.evaluate(() => GENPEI_DEBUG.scene() === 'MapScene' && GENPEI_DEBUG.state().bands[window.__band].fiefs.includes(window.__site))); }
    await p.evaluate(() => { const st = GENPEI_DEBUG.state(); st.tales = []; GENPEI_DEBUG.game.scene.tale = null; GENPEI_DEBUG.SAGA.tell(st, 'kamakura', { type: 'join', gen: 'taira_shigehira', foe: 'kumagai_naozane' }); }); await p.waitForTimeout(500);
    await at(() => GENPEI_DEBUG.game.scene.tale.buttons()[0]); ok('恩返しの場面で迎えると、陣に加わって場面が閉じる', await p.evaluate(() => GENPEI_DEBUG.state().sworn.taira_shigehira === 'kamakura' && !GENPEI_DEBUG.game.scene.tale));
  },
  /* 絵巻: 出来事で流れ、飛ばせて、盤面へ戻る */
  async movie(p, ok) {
    await p.evaluate(() => { const G = GENPEI_DEBUG; G.gotoMap('s1180', 'kamakura'); window.__t = [G.game.scene.state.year, G.game.scene.state.month]; }); await p.waitForTimeout(500);
    const ev = await p.evaluate(() => { const G = GENPEI_DEBUG, s = G.game.scene, e = G.TIMELINE.filter((e) => e.y === s.state.year && e.m === s.state.month).length; s._endPlayerTurn(G.game); return e; }); await p.waitForTimeout(1500);
    const a = await p.evaluate(() => { const v = document.querySelector('dialog.gmv video'); return { open: GENPEI_MOVIES.isOpen(), paused: GENPEI_DEBUG.game.isPaused, t: v ? v.currentTime : -1, cred: /VOICEVOX:青山龍星/.test((document.querySelector('dialog.gmv') || {}).textContent || '') }; }); ok('史実の月を終えると、絵巻が流れる', ev > 0 && !!a.open && a.paused && a.t > 0.1 && a.cred, JSON.stringify(a));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); ok('Esc で飛ばすと、盤面が続く', await p.evaluate(() => !document.querySelector('dialog.gmv[open]') && !GENPEI_DEBUG.game.isPaused && GENPEI_DEBUG.game.scene.state.month !== window.__t[1]), '');
    await p.evaluate(() => GENPEI_DEBUG.gotoTitle()); await p.waitForTimeout(300); const c = await p.evaluate(() => { const b = GENPEI_DEBUG.game.scene.scrollBtn, r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (b.x + 30) / 1440 * r.width, r.top + (b.y + 20) / 810 * r.height]; }); await p.mouse.click(...c); await p.waitForTimeout(500); const g = await p.evaluate(() => { const d = document.querySelector('dialog.gmv[open]'); if (!d) return null; const r = d.getBoundingClientRect(); return { n: d.querySelectorAll('button img, button[data-id], li button, .gmv-card').length, mid: Math.abs(r.left + r.width / 2 - innerWidth / 2) }; }); ok('題字の釦から絵巻の一覧が開き、中央に出る', !!g && g.n >= 15 && g.mid < 12, JSON.stringify(g));
  },
  /* 手引き: 光る場所を押していくだけで、出兵から月送りまで進める。字と釦の大きさもここで見る */
  async guide(p, ok) {
    const st = () => p.evaluate(() => { const G = GENPEI_DEBUG, r = document.querySelector('.gd-ring'), b = r && !r.hidden && r.getBoundingClientRect(), x = document.querySelector('.gd-box'), q = x && !x.hidden && x.getBoundingClientRect(), d = G.game.scene.duel; return { i: G.GUIDE.step(), n: G.scene(), on: !!q, inside: !!q && q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, over: b && q ? Math.max(0, Math.min(b.right, q.right) - Math.max(b.left, q.left)) * Math.max(0, Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top)) / (b.width * b.height) : 0, ring: b ? [b.left + b.width / 2, b.top + b.height / 2] : null, main: !!(x && x.querySelector('.gd-main')), d: d && { ph: d.phase, wait: d.wait, next: d.next, ki: d.ki.me } }; });
    const at = async (f) => { const c = await p.evaluate(f); if (!c) return; const q = await p.evaluate((b) => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (b.x + b.w / 2) / 1440 * r.width, r.top + (b.y + b.h / 2) / 810 * r.height]; }, c); await p.mouse.click(...q); };
    await p.evaluate(() => { const G = GENPEI_DEBUG; G.gotoMap('s1180', 'kamakura'); G.save && G.save.set('autosave', { mark: 7 }); G.gotoTitle(); }); await p.waitForTimeout(300); await at(() => GENPEI_DEBUG.game.scene.buttons.find((b) => b.id === 'guide')); await p.waitForTimeout(400);
    let s = await st(), duel = 0; const seen = [], hidden = [], out = [], beat = { kiri: '2', nagashi: '3', sasoi: '1', ougi: '2' }, until = Date.now() + 70000; ok('題字の釦から手引きが始まる', s.i === 0 && s.on && s.main, JSON.stringify(s));
    while (s.i >= 0 && s.i < 15 && Date.now() < until) {
      if (!seen.includes(s.i)) seen.push(s.i); if (s.on && !s.inside) out.push(s.i); if (s.over > 0.35) hidden.push(s.i);
      if (s.d) { duel++; if (s.d.ph === 'sword') { if (s.d.wait <= 0) await p.keyboard.press(s.d.ki >= 100 ? '4' : beat[s.d.next]); } else if (s.d.ph === 'end') await p.keyboard.press('1'); else if (s.d.wait <= 0) await p.keyboard.press('Space'); await p.waitForTimeout(80); }
      else if (s.i === 12) { await at(() => { const c = GENPEI_DEBUG.game.scene; return c.buttons && c.buttons().find((b) => b.id === 'auto'); }); await p.waitForTimeout(200); await at(() => { const c = GENPEI_DEBUG.game.scene; return c.buttons && c.buttons().find((b) => b.id === 'go'); }); await p.waitForTimeout(400); }
      else if (s.i === 11) { await p.evaluate(() => { const c = GENPEI_DEBUG.game.scene; if (c.b && !c.result) { for (const u of c.b.units) if (u.side === 'def') u.troops = 0; c._endRound(GENPEI_DEBUG.game); } }); await p.waitForTimeout(200); await p.mouse.click(300, 300); await p.waitForTimeout(400); }
      else if (await p.evaluate(() => !!GENPEI_DEBUG.game.scene.tale)) { await at(() => GENPEI_DEBUG.game.scene.tale.buttons()[0]); await p.waitForTimeout(300); }
      else if (s.i === 9 && !s.ring) { await p.keyboard.press('e'); await p.waitForTimeout(500); }
      else if (s.on && s.main) { await p.click('.gd-main'); await p.waitForTimeout(200); }
      else if (s.on && s.ring) { await p.mouse.click(...s.ring); await p.waitForTimeout(350); }
      else await p.waitForTimeout(200);
      if (await p.evaluate(() => GENPEI_MOVIES.isOpen())) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
      s = await st();
    }
    ok('光る場所を押すだけで、終わりまで進む', s.i === 15 && duel > 0 && [2, 3, 4, 5, 6, 7, 8, 12, 13].every((i) => seen.includes(i)), JSON.stringify([s, seen])); ok('案内の札が画面に収まり、光る場所を隠さない', !out.length && !hidden.length, JSON.stringify([out, hidden]));
    ok('手引きのあいだ、前の保存を上書きしない', await p.evaluate(() => { const G = GENPEI_DEBUG; return !G.save || G.save.get('autosave', {}).mark === 7; })); await p.waitForTimeout(200); await p.click('.gd-main'); await p.waitForTimeout(200); ok('終えると札が消え、そのまま遊べる', await p.evaluate(() => !GENPEI_DEBUG.GUIDE.active() && document.querySelector('.gd-box').hidden && GENPEI_DEBUG.scene() === 'MapScene' && !GENPEI_DEBUG.state().tutorial));
    /* おすすめを押した先で、そのことができる */
    const A = await p.evaluate(() => { const G = GENPEI_DEBUG; G.gotoMap('s1180', 'kamakura'); const s = G.game.scene, a = s._advice(); s._takeAdvice(G.game); const o = { a, sel: s.sel }; s._adKey = null; const f = s.state.factions.kamakura; f.food = 0; for (const k of G.Rule.ownedKyoten(s.state, 'kamakura')) s.state.kyoten[k.id].garrison = 9000; o.food = s._advice().id; return o; }); await p.waitForTimeout(200);
    ok('おすすめを押すと、攻めどきの地が選ばれ、出兵の釦がある', A.a.id === 'attack' && A.sel === A.a.site && await p.evaluate(() => GENPEI_DEBUG.game.scene.actionButtons.some((b) => b.id === 'attack')), JSON.stringify(A)); ok('兵糧が危ないときは、まずそれを知らせる', A.food === 'food', A.food);
    /* 字は13px以上、押す場所は高さ34以上 */
    const Z = await p.evaluate(async () => { const G = GENPEI_DEBUG, P = CanvasRenderingContext2D.prototype, f0 = P.fillText, small = new Set(), low = new Set(), rest = () => new Promise((o) => setTimeout(o, 160)); let where = ''; P.fillText = function (t, ...a) { const m = /([\d.]+)px/.exec(this.font); if (m && +m[1] < 12.9 && String(t).trim() && this.canvas.id === 'game') small.add(`${where}:${t}:${m[1]}`); return f0.call(this, t, ...a); };
      const look = async (n, bs) => { where = n; await rest(); for (const b of bs()) if (b && b.h < 34) low.add(`${n}:${b.id || b.act}:${b.h}`); };
      G.gotoTitle(); await look('題字', () => G.game.scene.buttons); G.gotoMap('s1180', 'kamakura'); const s = G.game.scene; await look('地図', () => [...s.cmdButtons, ...s.actionButtons, s.adviceBtn, s.helpBtn, s.bgmBtn, s.seBtn]); for (const id of ['gunji', 'naisei', 'jinji', 'gaiko', 'keiryaku', 'joho']) { s.panel = id; await look(id, () => s.panelButtons); }
      G.gotoBattle('s1180', 'kamakura', 'kokufu_izu', 'kokufu_suruga'); const b = G.game.scene; await look('合戦', () => b.buttons); b.sel = b.b.units[0]; await look('合戦2', () => b.buttons); P.fillText = f0; return { small: [...small], low: [...low] }; });
    ok('字が13px以上', !Z.small.length, Z.small.slice(0, 6).join(' ')); ok('釦の高さが34以上', !Z.low.length, Z.low.slice(0, 6).join(' '));
  },
};
async function run(names) {
  const res = [];
  await Promise.all(names.map(async (name) => {
    const cx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: name === 'map' ? 2 : 1 }), p = await cx.newPage(), err = []; p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => err.push(e.message)); p.on('response', (r) => { if (r.status() >= 400) err.push(`${r.status()} ${r.url().split('/').slice(3).join('/')}`); });
    await p.addInitScript(() => { window.__GENPEI_TEST = true; localStorage.setItem('genpeiHelpSeen', '1'); });
    const ok = (n, v, d) => res.push({ g: name, n, v: !!v, d });
    try { await p.goto(URL0); await p.waitForFunction(() => window.GENPEI_DEBUG && GENPEI_DEBUG.scene() === 'TitleScene', null, { timeout: 25000 }); await GROUPS[name](p, ok); err.push(...await p.evaluate(() => GENPEI_DEBUG.errors().map((e) => String((e && (e.stack || e.message || e.error)) || e)))); } catch (e) { ok('最後まで動く', false, String(e.message).split('\n')[0]); }
    ok(`例外・404が無い（${name}）`, !err.length, err.slice(0, 3).join(' / ')); await cx.close();
  })); return res;
}
const D = 'assets/genpei/js/', FAULTS = [
  { name: '討った将を記録しない', g: 'duel', want: '次の戦に出てこない', file: 'genpei.html', from: "state.fallen[lose.id] = {", to: "({})[lose.id] = {" },
  { name: '出陣の名簿が、討たれた将を見ない', g: 'duel', want: '次の戦に出てこない', file: 'genpei.html', from: 'SAGA.side(state, g) === fid && genAvailable(state, g)', to: 'SAGA.side(state, g) === fid && g.born <= state.year && g.died >= state.year' },
  { name: '当主も討てる', g: 'duel', want: '当主は討ち取れない', file: 'genpei.html', from: 'canKill: !isLord(st, Battle.gen(foe))', to: 'canKill: true' },
  { name: '数字の鍵が効かない', g: 'duel', want: '決着まで進む', file: D + 'duel.js', from: "input.justPressed('Digit' + (i + 1))", to: "input.justPressed('Dgit' + (i + 1))" },
  { name: '三すくみが逆', g: 'duel', want: '読みを全部当てれば勝つ', file: D + 'duel.js', from: 'else if (me.beats === e) {', to: 'else if (fo.beats === k) {' },
  { name: '効果音の名前違い', g: 'media', want: '全部実在する', file: 'genpei.html', from: "this._se('clash', { vol: 0.9, wait: 0.1, pan })", to: "this._se('clush', { vol: 0.9, wait: 0.1, pan })" },
  { name: '絵巻が1本欠ける', g: 'media', want: 'どれも30秒', gone: 'assets/genpei/video/kurikara.mp4' },
  { name: '名乗りの声が欠ける', g: 'media', want: '名乗りの声', gone: 'assets/genpei/audio/nanori/minamoto_yoshitsune.m4a' },
  { name: '敵の番で合が2つ進む', g: 'battle', want: '1合だけ進む', file: 'genpei.html', from: '{ this.queue = null; this._endRound(g); return; }', to: '{ this.queue = null; this._endRound(g); this._endRound(g); return; }' },
  { name: '版図の色を塗り直さない', g: 'map', want: '地図の色も変わる', file: D + 'gfx.js', from: "!!o.fallback, own].join('|')", to: "!!o.fallback].join('|')" },
  { name: '画面の座標が画素の数で計算される', g: 'map', want: 'その国が選ばれる', file: D + 'gfx.js', from: 'canvas.dataset.logicalWidth = W;', to: '' },
  { name: '背いた団が土地を置いていく', g: 'saga', want: '所領ごと去る', file: 'genpei.html', from: 'ONSHOU.leave(state, b, was, to);', to: '' },
  { name: '所領の取り分を引かない', g: 'saga', want: '収入が減り', file: 'genpei.html', from: 'fief ? 1 - RULE.hoko.shinonShare : 1', to: '1' },
  { name: '不公平でも恨まれない', g: 'saga', want: '逆の裁きは恨まれる', file: D + 'onshou.js', from: '(envy[i] ? R.envy : 0)', to: '0' },
  { name: '伸びた腕を合戦が見ない', g: 'saga', want: '合戦に効く', file: 'genpei.html', from: '(u.grow && u.grow[key]) || 0', to: '0' },
  { name: '一騎打ちが因縁を残さない', g: 'saga', want: '遺児が仇を狙う', file: 'genpei.html', from: '  settle();', to: '' },
  { name: '実績の札がクリックを奪う', g: 'saga', want: '沙汰を下すと盤面へ戻り', file: 'achievements/genpei.js', from: "'top:76px', 'right:20px', 'pointer-events:none',", to: "'bottom:20px', 'right:20px'," },
  { name: '勝っても評定が開かない', g: 'saga', want: '恩賞の沙汰が開く', file: 'genpei.html', from: 'if (claims.length) game.changeScene', to: 'if (false) game.changeScene' },
  { name: '手引きが敵のとなりへ導かない', g: 'guide', want: '終わりまで進む', file: D + 'guide.js', from: 'p = s._pos({ hx: 4, hy: 4 })', to: 'p = s._pos({ hx: 11, hy: 8 })' },
  { name: '手引きが前の保存を消す', g: 'guide', want: '前の保存', file: 'genpei.html', from: "if (!state.tutorial) save.set('autosave', state);", to: "save.set('autosave', state);" },
  { name: '小さい字に戻る', g: 'guide', want: '字が13px以上', file: 'genpei.html', from: 'const MIN_FONT = 13;', to: 'const MIN_FONT = 8;' },
  { name: 'おすすめが場所を選ばない', g: 'guide', want: '攻めどきの地', file: 'genpei.html', from: 'this.provCam = null; this.sel = a.site;', to: '' },
  { name: '絵巻のあと盤面が止まったまま', g: 'movie', want: '盤面が続く', file: 'genpei.html', from: 'game.isPaused = false; return how;', to: 'return how;' },
  { name: '盤面の素材が1つ欠ける', g: 'field', want: '欠けた素材が無い', file: 'assets/genpei/field/props.json', from: '"bridge":', to: '"bridgx":' },
  { name: '堀が陸に見える', g: 'field', want: '水のマスは水に', file: D + 'field.js', from: 'wet_moat: [-0.40, 0.03, 0.92', to: 'wet_moat: [-0.40, 0.03, 0' },
  { name: '川の幅が広すぎて岸のマスを飲む', g: 'field', want: '水のマスは水に', file: D + 'field.js', from: 'water = wd / hs - 0.76', to: 'water = wd / hs - 1.9' },
  { name: '地面の質感が乗らない', g: 'field', want: 'ずっと細かい', file: D + 'field.js', from: 'return mix(a,b,m);}', to: 'return vec3(.3,.35,.2);}' },
  { name: '素材が無いと盤面も出ない', g: 'field', want: '元の描き方になり', file: 'genpei.html', from: '|| GFX.field(...arg)', to: "|| document.createElement('canvas')" },
  { name: '素材が読めても描き直さない', g: 'field', want: '元の描き方になり', file: 'genpei.html', from: ' || (FIELD.ready && !this._fine)', to: '' },
];
let bad = 0;
if (process.argv.includes('--inject')) {
  const [a, n] = (arg('part') || '1/1').split('/').map(Number);
  for (const f of FAULTS.filter((x, i) => (arg('fault') ? x.name.includes(arg('fault')) : i % n === a - 1))) { fault = f; const r = await run([f.g]), hit = r.some((x) => !x.v && x.n.includes(f.want)); if (!hit) bad++; console.log(`${hit ? '✓ 検出' : '✗ 見逃し'}  ${f.name}${hit ? '' : ' → ' + r.filter((x) => !x.v).map((x) => x.n + ':' + x.d).join(' | ')}`); }
} else {
  const names = arg('only') ? arg('only').split(',') : Object.keys(GROUPS), r = [...await run(names.slice(0, 2)), ...await run(names.slice(2, 4)), ...await run(names.slice(4, 6)), ...await run(names.slice(6))];
  for (const x of r) { if (!x.v) bad++; console.log(`${x.v ? '✓' : '✗'} [${x.g}] ${x.n}${x.v ? '' : '  … ' + x.d}`); } console.log(`\n${r.length - bad} / ${r.length} 合格`);
}
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
