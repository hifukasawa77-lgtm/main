/*
 * shots.mjs — コース選びの札・共有画像・トップのカード絵を、実際のゲーム画面から撮る（絵は1枚も描き足していない）。
 *   node scripts/kart/shots.mjs tokyo rome ...   → assets/kart/stage-<id>.webp（640×328）
 *   node scripts/kart/shots.mjs hero             → assets/og/kart-racer.jpg（1200×630）と assets/thumbs/kart-racer.webp（1200×480）
 *   --out=フォルダ  を付けると、上書きせずそこへ JPEG で出す（試し撮り）。GPU の使える Chrome が要る。
 * 見た目（render.js・stages.js・kart.js）を変えたら撮り直し、kart_racer.html などの ?v= を上げる。
 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), args = process.argv.slice(2), out = (args.find(a => a.startsWith('--out=')) || '').slice(6), list = args.filter(a => !a.startsWith('--'));
// s=撮る場所（コースの始まりからの m）、w=名所のほうへ向ける割合、look=向きのずらし、back=前から振り返って撮る
const CARD = { tokyo: { s: 1118, w: .35 }, beijing: { s: 1126, look: -.34, up: .5 }, moscow: { s: 650, w: .5 }, delhi: { s: 310, w: .45 }, cairo: { s: 160, w: .4 }, rome: { s: 768, w: .55, mark: 'arena' }, paris: { s: 1296, w: .45, mark: 'ironTower' }, 'new-york': { w: .45 }, eifel: { s: 1500, look: -.02 } };
const HERO = Object.fromEntries((process.env.HEROES || 'rome:740').split(',').map((x, i) => [i ? 'v' + i : 'a', { id: x.split(':')[0], s: +x.split(':')[1], back: 1 }]));
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp' }, srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(q.url.split('?')[0]).slice(1)] || 'application/octet-stream' }); r.end(d); })); await new Promise(r => srv.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ channel: process.env.CHROMIUM_PATH ? undefined : 'chrome', executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1600, height: 840 } });
await p.addInitScript(() => { window.__KART_TEST = window.__KART_FREEZE = true; window.__KART_TIER = 'high'; }); await p.goto(`http://127.0.0.1:${srv.address().port}/kart_racer.html`); await p.waitForFunction(() => window.KART && KART.App && KART.App.G.state === 'menu', null, { timeout: 60000 });
const save = (f, u) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(path.relative(ROOT, f), (fs.statSync(f).size / 1024).toFixed(0) + 'KB'); };
for (const id of list.flatMap(x => x === 'hero' ? [out ? Object.keys(HERO).map(k => 'hero:' + k) : 'hero:' + (process.env.HERO || 'a')].flat() : x)) {
  const hero = id.startsWith('hero:'), o = hero ? HERO[id.slice(5)] : CARD[id], st = hero ? o.id : id; if (!o) { console.log('知らないコース: ' + id); continue; }
  await p.evaluate(async id => { const A = KART.App; A.set.stage = id; A.set.mode = 'single'; await A.begin(); document.querySelector('#hud').style.display = 'none'; document.querySelector('#load').style.display = 'none'; }, st);
  const u = await p.evaluate(o => {
    const A = KART.App, V = KART.View, R = KART.R, T = A.G.T, race = A.G.race, L = V.sights(T, R.sc.B.marks), q = (o.mark ? L.find(z => z.m.id === o.mark) : L[0]) || { s: 0 }, S0 = o.s ?? q.s, B = o.back;
    race.karts.forEach((k, j) => { // 8台を接戦の形に並べる
      k.team = [2, 0, 3, 4, 1, 6, 7, 5][j]; const s = S0 + (B ? [-3.0, 0, -3.9, -8.2, -7.4, -12, -16, -20][j] : [4.6, 7.5, 10.6, 13.6, 17.1, 21.1, 25.6, 30.6][j]), u = (o.u || 0) + (B ? [2.9, .35, -2.1, 2.3, -.2, -2.6, 1.6, -.6] : [.9, -1.35, 1.9, -.5, 1.5, -1.7, .4, -1])[j], a = T.at(s, u);
      Object.assign(k, { x: a.x, z: a.z, y: a.y, pg: null, hint: a.i, s: (s + T.len) % T.len, u, yaw: Math.atan2(a.tz, a.tx) + (B ? [.04, .20, -.05, .02, .05, -.04, 0, 0] : [-.05, .07, -.04, .03, 0, 0, 0, 0])[j], v: 24, vx: a.tx * 24, vz: a.tz * 24, st: (B ? [.1, -.75, -.15, .1, 0, 0, 0, 0] : [-.3, .35, -.1, .1, 0, 0, 0, 0])[j] }); T.locate(k.x, k.z, k.hint, k.lo); V.snap(k);
    });
    race.t = 5; for (let i = 0; i < 40; i++) V.update(.016, 1, 3 + i * .016); let e, f, ph, fov = .92;
    if (B) { const a = T.at(S0 + 4.3, -1.9), c = T.at(S0 - 5, .9), d = Math.hypot(c.x - a.x, c.z - a.z); f = [(c.x - a.x) / d, (c.z - a.z) / d]; e = [a.x, a.y + .55, a.z]; ph = .10; fov = .84; }
    else { const a = T.at(S0 - 1, (o.u || 0) - 1.2), c = T.at(S0 + 30); f = [(c.x - a.x) / 30, (c.z - a.z) / 30]; ph = -.015 + (o.up || 0) * .05; e = [a.x, a.y + 1.45, a.z]; if (q.m && o.look === undefined) { const dx = q.m.x - a.x, dz = q.m.z - a.z, d = Math.hypot(dx, dz), w = o.w ?? .5; f = [f[0] * (1 - w) + dx / d * w, f[1] * (1 - w) + dz / d * w]; ph = Math.min(.14, q.m.h / d * .24) - .035; } else if (o.look) { const c = Math.cos(o.look), s = Math.sin(o.look); f = [f[0] * c - f[1] * s, f[0] * s + f[1] * c]; } }
    V.cam.eye = e; V.cam.at = [e[0] + f[0] * 10, e[1] + ph * 10, e[2] + f[1] * 10]; V.cam.up = [0, 1, 0]; V.cam.fov = fov; V.focus = [e[0] + f[0] * 8, e[1] - .6, e[2] + f[1] * 8]; R.size(); V.update(.016, 1, 4); for (let n = 0; n < 5; n++) V.draw(3 + n * .6, { still: true });
    const cv = document.getElementById('gl'), cut = (w, h, at, type, ql) => { const t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'), ch = Math.min(cv.height, cv.width * h / w), cw = ch * w / h; g.imageSmoothingQuality = 'high'; g.drawImage(cv, (cv.width - cw) / 2, (cv.height - ch) * at, cw, ch, 0, 0, w, h); return t.toDataURL(type, ql); };
    return { card: cut(640, 328, .45, 'image/webp', .84), og: cut(1200, 630, .5, 'image/jpeg', .88), thumb: cut(1200, 480, .62, 'image/webp', .84) };
  }, o);
  if (out) { save(path.resolve(out, id.replace(':', '-') + '.jpg'), u.og); continue; }
  if (hero) { save(path.join(ROOT, 'assets/og/kart-racer.jpg'), u.og); save(path.join(ROOT, 'assets/thumbs/kart-racer.webp'), u.thumb); } else save(path.join(ROOT, `assets/kart/stage-${id}.webp`), u.card);
}
await b.close(); srv.close();
