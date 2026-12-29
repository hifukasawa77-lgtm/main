/*
 * human.mjs — 人らしい運転の模型で、難しさ（やさしい／ふつう／むずかしい）を測る。
 *   node scripts/kart/human.mjs [コース,コース...] [回数]     例: node scripts/kart/human.mjs tokyo,rome 4
 *   反応の遅れ・入切だけのハンドル・少しのふらつきを持つ3人（初心者・ふつうの人・上手い人）が8台中6番手から3周する。
 *   相手の強さは sim.js の CLASS（cpu=速さ、skill=うまさ、ease=追い越した相手がゆるむ量、push=離された相手が急ぐ量）。
 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const FILES = ['core', 'tex', 'sky', 'render', 'track', 'flora', 'scenery', 'stages', 'kart', 'sim'];
// 規則の部品は普通の <script> なので、window を用意して順に評価する（vm の別世界は数倍遅い）
export function loadRules(read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')) { globalThis.window = globalThis; delete globalThis.KART; for (const f of FILES) (0, eval)(read(`assets/kart/js/${f}.js`) + `\n//# sourceURL=${f}.js`); return globalThis.KART; }
export const PEOPLE = {
  初心者: { lag: 14, brake: 7, drift: false, pred: .75, dead: .10, wander: 3.2, line: 0 },
  ふつうの人: { lag: 11, brake: 4, drift: true, pred: .95, dead: .07, wander: 2.2, line: .35, dp: .02 },
  上手い人: { lag: 8, brake: 2, drift: true, pred: 1, dead: .05, wander: 1.0, line: .8, dp: .06 },
};
// lag コマ遅れて手が動き、いまの曲がり方（k.w）から少し先の向きを読んで舵を入れ切りする
export function driver(K, o) {
  const q = []; let dh = 0, ds = 0, held = 0, last = 0, wan = 0;
  return (R, k) => {
    if (R.n % 50 === 0) wan = (R.r() - .5) * 2 * o.wander;
    const T = R.T, v = Math.max(4, k.v), L = 5 + v * .42, p = T.at(k.s + L, 0), a = T.at(k.s + L, (o.line ? p.line * o.line : 0) + wan);
    const err = K.wrapPi(Math.atan2(a.z - k.z, a.x - k.x) - k.yaw - (k.v > 5 ? K.wrapPi(Math.atan2(k.vz, k.vx) - k.yaw) * .4 : 0));
    let kd = 0, vs = 99; for (let d = 0; d < 8 + v * 1.4; d += 4) { const c = Math.abs(T.lk[T.at(k.s + d).i]); if (d < v * .5) kd = Math.max(kd, c); if (c > .006) { const w = 1.75 / c; vs = Math.min(vs, Math.sqrt(w * w + 30 * d)); } }
    const pe = err - k.w * (o.lag / 60 + .10) * o.pred, I = { st: 0, th: 1, br: 0, dr: false, it: false };
    held--; if (held <= 0) { const n = Math.abs(pe) < o.dead ? 0 : Math.sign(pe); if (n !== last) { last = n; held = 4; } } I.st = last;
    if (k.v > vs + o.brake) { I.th = 0; I.br = k.v > vs + o.brake + 3 ? 1 : 0; }
    if (o.drift) { if (dh > 0) { dh--; const kn = Math.abs(T.lk[T.at(k.s + 3).i]); I.dr = true; if (I.st === -ds && err * ds < -.30) dh = 0; else if (kn < .012 && dh > 20) dh = 20; } else if (kd > .026 && Math.abs(err) > .03 && k.v > 13 && R.r() < o.dp) { dh = 170; ds = Math.sign(T.lk[T.at(k.s + k.v * .4).i]) || 1; I.dr = true; I.st = ds; } }
    if (k.item && R.r() < .012) I.it = true; q.push(I); return q.length > o.lag ? q.shift() : { st: 0, th: 1 };
  };
}
export function race(K, w, level, who, seed) { // w = { st, T, F }
  const riv = [1, 2, 3, 4, 5, 6, 7].map((t, i) => ({ team: t, cpu: true, order: (i * 3 + seed) % 7 })).sort((a, b) => a.order - b.order); if (who) riv.splice(5, 0, { team: 0, cpu: false });
  const R = new K.Race(w.T, w.st, { features: w.F, level, seed, karts: riv }), d = who && driver(K, PEOPLE[who]), n = { reset: 0, mini: 0, spin: 0, wall: 0, nan: 0 }, seen = {}; let i = 0;
  while (!R.over && i++ < 60 * 300) { R.step(d ? k => d(R, k) : undefined); for (const e of R.ev) { seen[e.t] = (seen[e.t] || 0) + 1; if (e.t === 'use') seen['use:' + e.id] = (seen['use:' + e.id] || 0) + 1; if (e.t === 'reset') n.reset++; if (e.k === R.me && e.t in n && e.t !== 'reset') n[e.t]++; } R.ev.length = 0; if (i % 300 === 0) for (const k of R.karts) if (![k.x, k.y, k.z, k.yaw, k.v, k.prog].every(Number.isFinite)) n.nan++; }
  return { over: R.over, place: R.me ? (R.over ? R.me.place : 9) : 0, time: R.time, fins: R.karts.map(k => k.fin), n, seen, R };
}
export const world = (K, st) => { const T = K.buildTrack(st); return { st, T, F: K.placeFeatures(T, st) }; };
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ed = JSON.parse(process.env.KART_EDITS || '{}'), K = loadRules(f => (ed[f] || []).reduce((s, [a, b]) => s.replace(a, () => b), fs.readFileSync(path.join(ROOT, f), 'utf8'))), json = process.argv.includes('--json'), sum = {}, only = (process.argv[2] || '').split(',').filter(Boolean), N = +(process.argv[3] || 2);
  for (const st of K.stages) { if (only.length && !only.includes(st.id)) continue; const w = world(K, st); let row = st.id.padEnd(9); for (const lv of ['easy', 'normal', 'hard']) for (const who in PEOPLE) { let p = 0, t = 0; for (let s = 1; s <= N; s++) { const r = race(K, w, lv, who, s); p += r.place; t += r.time; } sum[lv + who] = (sum[lv + who] || 0) + p; row += `  ${K.CLASS[lv].ja}/${who} ${(p / N).toFixed(1)}位 ${(t / N).toFixed(0)}秒`; } if (!json) console.log(row); } if (json) console.log(JSON.stringify(sum));
}
