#!/usr/bin/env node
/* 源平争乱記の追加部分（絵巻・効果音・一騎打ち・高精細の地図と盤面）の検査。約40秒
 *   node scripts/verify-genpei-plus.mjs            全部
 *   node scripts/verify-genpei-plus.mjs --only=duel 組だけ（media map battle duel movie）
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
  /* 一騎打ち: 鍵盤だけで名乗りから決着まで */
  async duel(p, ok) {
    const start = (o) => p.evaluate((o) => { const G = GENPEI_DEBUG; G.gotoBattle('s1180', 'kamakura', 'kokufu_izu', 'kokufu_suruga'); const s = G.game.scene, a = G.Battle.alive(s.b, 'atk').find((u) => u.gen), d = G.Battle.alive(s.b, 'def').find((u) => u.gen); s.challenged = !o.ask; a.hx = d.hx - 1; a.hy = d.hy; s.b.terrain[a.hy][a.hx] = 'plain'; s.sel = a; if (o.accept) G.Battle.acceptChance = () => 1; window.__d = { a: a.gen, d: d.gen, m: G.Battle.alive(s.b, 'def').map((u) => u.morale) }; return window.__d; }, o);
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
  /* 絵巻: 出来事で流れ、飛ばせて、盤面へ戻る */
  async movie(p, ok) {
    await p.evaluate(() => { const G = GENPEI_DEBUG; G.gotoMap('s1180', 'kamakura'); window.__t = [G.game.scene.state.year, G.game.scene.state.month]; }); await p.waitForTimeout(500);
    const ev = await p.evaluate(() => { const G = GENPEI_DEBUG, s = G.game.scene, e = G.TIMELINE.filter((e) => e.y === s.state.year && e.m === s.state.month).length; s._endPlayerTurn(G.game); return e; }); await p.waitForTimeout(1500);
    const a = await p.evaluate(() => { const v = document.querySelector('dialog.gmv video'); return { open: GENPEI_MOVIES.isOpen(), paused: GENPEI_DEBUG.game.isPaused, t: v ? v.currentTime : -1, cred: /VOICEVOX:青山龍星/.test((document.querySelector('dialog.gmv') || {}).textContent || '') }; }); ok('史実の月を終えると、絵巻が流れる', ev > 0 && !!a.open && a.paused && a.t > 0.1 && a.cred, JSON.stringify(a));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); ok('Esc で飛ばすと、盤面が続く', await p.evaluate(() => !document.querySelector('dialog.gmv[open]') && !GENPEI_DEBUG.game.isPaused && GENPEI_DEBUG.game.scene.state.month !== window.__t[1]), '');
    await p.evaluate(() => GENPEI_DEBUG.gotoTitle()); await p.waitForTimeout(300); const c = await p.evaluate(() => { const b = GENPEI_DEBUG.game.scene.scrollBtn, r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (b.x + 30) / 1440 * r.width, r.top + (b.y + 20) / 810 * r.height]; }); await p.mouse.click(...c); await p.waitForTimeout(500); const g = await p.evaluate(() => { const d = document.querySelector('dialog.gmv[open]'); if (!d) return null; const r = d.getBoundingClientRect(); return { n: d.querySelectorAll('button img, button[data-id], li button, .gmv-card').length, mid: Math.abs(r.left + r.width / 2 - innerWidth / 2) }; }); ok('題字の釦から絵巻の一覧が開き、中央に出る', !!g && g.n >= 15 && g.mid < 12, JSON.stringify(g));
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
  { name: '出陣の名簿が、討たれた将を見ない', g: 'duel', want: '次の戦に出てこない', file: 'genpei.html', from: 'g.faction === fid && genAvailable(state, g)', to: 'g.faction === fid && g.born <= state.year && g.died >= state.year' },
  { name: '当主も討てる', g: 'duel', want: '当主は討ち取れない', file: 'genpei.html', from: 'canKill: !isLord(st, Battle.gen(foe))', to: 'canKill: true' },
  { name: '数字の鍵が効かない', g: 'duel', want: '決着まで進む', file: D + 'duel.js', from: "input.justPressed('Digit' + (i + 1))", to: "input.justPressed('Dgit' + (i + 1))" },
  { name: '三すくみが逆', g: 'duel', want: '読みを全部当てれば勝つ', file: D + 'duel.js', from: 'else if (me.beats === e) {', to: 'else if (fo.beats === k) {' },
  { name: '効果音の名前違い', g: 'media', want: '全部実在する', file: 'genpei.html', from: "this._se('clash', { vol: 0.9, wait: 0.1, pan })", to: "this._se('clush', { vol: 0.9, wait: 0.1, pan })" },
  { name: '絵巻が1本欠ける', g: 'media', want: 'どれも30秒', gone: 'assets/genpei/video/kurikara.mp4' },
  { name: '名乗りの声が欠ける', g: 'media', want: '名乗りの声', gone: 'assets/genpei/audio/nanori/minamoto_yoshitsune.m4a' },
  { name: '敵の番で合が2つ進む', g: 'battle', want: '1合だけ進む', file: 'genpei.html', from: '{ this.queue = null; this._endRound(g); return; }', to: '{ this.queue = null; this._endRound(g); this._endRound(g); return; }' },
  { name: '版図の色を塗り直さない', g: 'map', want: '地図の色も変わる', file: D + 'gfx.js', from: "!!o.fallback, own].join('|')", to: "!!o.fallback].join('|')" },
  { name: '画面の座標が画素の数で計算される', g: 'map', want: 'その国が選ばれる', file: D + 'gfx.js', from: 'canvas.dataset.logicalWidth = W;', to: '' },
  { name: '絵巻のあと盤面が止まったまま', g: 'movie', want: '盤面が続く', file: 'genpei.html', from: 'game.isPaused = false; return how;', to: 'return how;' },
];
let bad = 0;
if (process.argv.includes('--inject')) {
  const [a, n] = (arg('part') || '1/1').split('/').map(Number);
  for (const f of FAULTS.filter((x, i) => (arg('fault') ? x.name.includes(arg('fault')) : i % n === a - 1))) { fault = f; const r = await run([f.g]), hit = r.some((x) => !x.v && x.n.includes(f.want)); if (!hit) bad++; console.log(`${hit ? '✓ 検出' : '✗ 見逃し'}  ${f.name}${hit ? '' : ' → ' + r.filter((x) => !x.v).map((x) => x.n + ':' + x.d).join(' | ')}`); }
} else {
  const names = arg('only') ? arg('only').split(',') : Object.keys(GROUPS), r = [...await run(names.slice(0, 2)), ...await run(names.slice(2, 4)), ...await run(names.slice(4))];
  for (const x of r) { if (!x.v) bad++; console.log(`${x.v ? '✓' : '✗'} [${x.g}] ${x.n}${x.v ? '' : '  … ' + x.d}`); } console.log(`\n${r.length - bad} / ${r.length} 合格`);
}
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
