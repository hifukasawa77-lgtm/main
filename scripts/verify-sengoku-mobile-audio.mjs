/* 戦国風雲記: スマホで音が途切れて割れて聞こえないか。
   実機の速さは測れないので、同じ計算機で PC 版とスマホ版の音の重さを比べる。使い方: node scripts/verify-sengoku-mobile-audio.mjs [--inject] */
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), AU = 'assets/js/sengoku-audio.js', GK = 'gamekit/gamekit.js';
const PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const FAULTS = [['残響を長いままにする', AU, 'room(LITE?1.2:3.1)', 'room(3.1)', 1], ['出口の余裕を付けない', GK, '(global.GAMEKIT_AUDIO_OPTIONS)', '()', 2], ['音量の止めを外す', AU, 'fin.gain.value=.80', 'fin.gain.value=2.4', 3]];
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><button id="bgmToggle"></button>'); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
async function open(phone, fault) {
  const ctx = await browser.newContext(phone ? { userAgent: PHONE } : {}), p = await ctx.newPage(); await p.goto(`http://127.0.0.1:${server.address().port}/`);
  const src = f => { let s = read(f); if (fault && fault[1] === f) { if (!s.includes(fault[2])) throw new Error('故障の入れ先が無い: ' + fault[0]); s = s.replace(fault[2], fault[3]); } return s; };
  await p.addScriptTag({ content: src(GK) });
  // 音の設定は、音を作る口より先に置かれていなければ効かない
  await p.addScriptTag({ content: src(AU).replace('window.SengokuBGM=BGM;', `window.SengokuBGM=BGM; window.__mix=async(name,fx)=>{ boot(); const keep=[ac,out,bus,sfxBus,wet,sfxWet,tap,noiseBuf], sr=ac.sampleRate, off=new OfflineAudioContext(2,sr*5,sr); graph(off);
    song(name).ev.filter(e=>e[0]>=8&&e[0]<13).forEach(e=>perform(e,e[0]-8+.02)); const g=ac.createGain(); g.connect(sfxBus); for (const n of fx) FX[n](.5,1,g); [ac,out,bus,sfxBus,wet,sfxWet,tap,noiseBuf]=keep;
    const t=performance.now(), b=await off.startRendering(), ms=performance.now()-t; let peak=0, sq=0; for (let c=0;c<2;c++) for (const v of b.getChannelData(c)){ peak=Math.max(peak,Math.abs(v)); sq+=v*v; } return {ms,peak,rms:Math.sqrt(sq/b.length/2)}; };`) });
  await p.evaluate(() => { window.game = { audio: new (Object.values(GameKit).find(v => typeof v === 'function' && v.prototype && v.prototype._ac))() }; });
  return p;
}
const CASES = [['field', []], ['naval', []], ['title', []], ['siege', ['charge', 'volley3', 'cannon', 'breach']]];
async function run(fault, quiet) {
  const bad = new Set(), say = (n, ok, t) => { if (!ok) bad.add(n); if (!quiet) console.log(`${ok ? '  ✓' : '  ✗'} ${n}. ${t}`); };
  const pc = await open(false, fault), ph = await open(true, fault), a = [], b = [];
  for (let k = 0; k < 3; k++) for (const [i, c] of CASES.entries()) for (const [p, o] of [[pc, a], [ph, b]]) { const v = await p.evaluate(c => __mix(...c), c); o[i] = o[i] ? { ...v, ms: Math.min(v.ms, o[i].ms), peak: Math.max(v.peak, o[i].peak) } : v; }
  const sum = o => o.reduce((t, v) => t + v.ms, 0), ratio = sum(b) / sum(a);
  say(1, ratio < .6, `スマホの音の重さは PC 版の6割未満（${Math.round(ratio * 100)}%。${CASES.map((c, i) => c[0] + ' ' + (a[i].ms / 50).toFixed(1) + '→' + (b[i].ms / 50).toFixed(1) + '%').join('、')}）`);
  const lat = await Promise.all([pc, ph].map(p => p.evaluate(() => game.audio._ac().baseLatency)));
  say(2, lat[1] > lat[0] * 1.5, `スマホは音の出口に余裕がある（${lat.map(v => Math.round(v * 1000)).join('→')}ミリ秒）`);
  const peak = Math.max(...a.concat(b).map(v => v.peak));
  say(3, peak < .95, `音量が上限を超えない（最大 ${peak.toFixed(2)}）`);
  const loud = CASES.map((c, i) => 20 * Math.log10(b[i].rms / a[i].rms));
  say(4, loud.every(v => Math.abs(v) < 3), `聞こえる大きさが PC 版から大きく変わらない（${loud.map(v => v.toFixed(1)).join('、')}dB）`);
  await pc.context().close(); await ph.context().close(); return bad;
}
let ng = 0;
if (process.argv.includes('--inject')) for (const f of FAULTS) { const hit = (await run(f, true)).has(f[4]); if (!hit) ng++; console.log(`${hit ? '  ✓ 検出' : '  ✗ 見逃し'}: ${f[0]}`); }
else ng = (await run(null, false)).size;
await browser.close(); server.close();
console.log(ng ? `\n✗ 失敗 ${ng}` : '\n✅ すべて合格'); process.exit(ng ? 1 : 0);
