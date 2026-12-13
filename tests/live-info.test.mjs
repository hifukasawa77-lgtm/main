import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare-worker/gemini-proxy.js';
import { handleLiveInfo, upstreamFor } from '../cloudflare-worker/live-info.js';
import { SITE_ORIGIN } from '../cloudflare-worker/request-security.js';

// ダッシュボードの電車遅延情報・ガソリン相場の取得口（/live/train・/live/gas）。
// 公開CORSプロキシが全滅して両カードが「取得できません」だけになったため自前で持つ（2026-12-07）。

const BIG = '<html>' + 'x'.repeat(500) + '</html>';
const u = s => new URL('https://worker.test' + s);

test('取得先は2つのURLの形に固定（番号だけ受け取る・開いたプロキシにしない）', () => {
  assert.equal(upstreamFor(u('/live/train?area=4')), 'https://transit.yahoo.co.jp/traininfo/area/4/');
  assert.equal(upstreamFor(u('/live/gas?muni=11237')), 'https://gogo.gs/11237?device=sp');
  for (const bad of ['/live/train?area=9', '/live/train?area=0', '/live/train?area=4/../x', '/live/train',
    '/live/gas?muni=1123', '/live/gas?muni=11237&x=1/../../evil', '/live/gas?muni=https://evil.example', '/live/gas?muni=1123a']) {
    const r = upstreamFor(u(bad));
    assert.ok(r === null || r.startsWith('https://gogo.gs/11237'), bad + ' → ' + r);
  }
  assert.equal(upstreamFor(u('/live/gas?muni=https://evil.example')), null);
  assert.equal(upstreamFor(u('/live/other?area=4')), null);
});

test('上流の本文をそのまま返し、2回目はキャッシュから返す', async () => {
  const store = new Map();
  const cache = { match: async k => { const v = store.get(k.url); return v ? new Response(v) : undefined; }, put: async (k, r) => { store.set(k.url, await r.text()); } };
  const waits = []; const ctx = { waitUntil: p => waits.push(p) };
  let calls = 0;
  const fetchImpl = async url => { calls++; assert.equal(url, 'https://gogo.gs/11237?device=sp'); return new Response(BIG); };
  const r1 = await handleLiveInfo(new Request('https://w/live/gas?muni=11237'), ctx, { 'Access-Control-Allow-Origin': SITE_ORIGIN }, { fetchImpl, cache });
  assert.equal(r1.status, 200); assert.equal(await r1.text(), BIG);
  assert.equal(r1.headers.get('Access-Control-Allow-Origin'), SITE_ORIGIN);
  await Promise.all(waits);
  const r2 = await handleLiveInfo(new Request('https://w/live/gas?muni=11237'), ctx, {}, { fetchImpl, cache });
  assert.equal(r2.headers.get('X-Live-Cache'), 'HIT'); assert.equal(await r2.text(), BIG);
  assert.equal(calls, 1);
});

test('上流の失敗は 502（理由つき）、形の合わない番号は 400 で上流へ行かない', async () => {
  let calls = 0;
  const mk = res => async () => { calls++; if (res instanceof Error) throw res; return res; };
  const run = (path, fetchImpl) => handleLiveInfo(new Request('https://w' + path), {}, {}, { fetchImpl, cache: null });
  assert.equal((await run('/live/train?area=4', mk(new Response('no', { status: 403 })))).status, 502);
  assert.equal((await run('/live/train?area=4', mk(new Response('short')))).status, 502);
  assert.equal((await run('/live/train?area=4', mk(new TypeError('net')))).status, 502);
  calls = 0;
  assert.equal((await run('/live/train?area=99', mk(new Response(BIG)))).status, 400);
  assert.equal(calls, 0);
});

test('Worker の入口: サイトからの GET は通し、他のオリジンは 403', async () => {
  const env = { RATE_LIMITER: { limit: async () => ({ success: true }) } };
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response(BIG);
  try {
    const call = origin => worker.fetch(new Request('https://worker.test/live/train?area=4', { headers: { Origin: origin } }), env, { waitUntil() {} });
    const ok = await call(SITE_ORIGIN);
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('Access-Control-Allow-Origin'), SITE_ORIGIN);
    assert.equal((await call('https://evil.example')).status, 403);
  } finally { globalThis.fetch = orig; }
});

test('株価・銘柄検索の取得先はYahoo Financeの2形に固定（銘柄・期間は許可リスト）', () => {
  assert.equal(upstreamFor(u('/live/stock?symbol=%5EGSPC')), 'https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=2d');
  assert.equal(upstreamFor(u('/live/stock?symbol=7203.T&range=1y&interval=1wk')), 'https://query1.finance.yahoo.com/v8/finance/chart/7203.T?interval=1wk&range=1y');
  for (const bad of ['/live/stock', '/live/stock?symbol=../x', '/live/stock?symbol=A/B', '/live/stock?symbol=AAPL&range=99y', '/live/stock?symbol=AAPL&interval=1d%26x=1']) {
    assert.equal(upstreamFor(u(bad)), null, bad);
  }
  assert.ok(upstreamFor(u('/live/search?q=%E3%83%88%E3%83%A8%E3%82%BF')).startsWith('https://query1.finance.yahoo.com/v1/finance/search?q='));
  assert.equal(upstreamFor(u('/live/search?q=')), null);
});
