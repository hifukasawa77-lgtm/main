/**
 * ダッシュボードの「電車遅延情報」「ガソリン相場」用の取得口。
 *
 *   GET /live/train?area=4      → https://transit.yahoo.co.jp/traininfo/area/4/
 *   GET /live/gas?muni=11237    → https://gogo.gs/11237?device=sp
 *   GET /live/stock?symbol=^GSPC&range=2d&interval=1d → Yahoo Finance の chart API（株価指数・個別株）
 *   GET /live/search?q=トヨタ   → Yahoo Finance の銘柄検索
 *
 * これまでページは公開CORSプロキシ（corsproxy.io / allorigins / codetabs / thingproxy）経由で
 * 取っていたが、どれも無料提供の終了・停止・上流からの遮断で全滅し、
 * 「自動取得できませんでした」「相場の取得に失敗しました」しか出なくなった（2026-12-07 深澤報告）。
 *
 * 守っていること:
 *  - 取得先はこの2つのURLの形だけ。利用者はURLを渡せない（番号だけ）＝開いたプロキシにしない
 *  - 番号は形を厳密に確かめる（area は 1〜8、muni は5桁）
 *  - 結果はエッジに10分キャッシュ＝上流へ何度も取りに行かない
 *  - 上流の失敗は理由つきの 502 で返す（ページ側は従来の公開プロキシへ落ちる）
 */

const TTL_SECONDS = 600;
const MAX_BYTES = 1_500_000;
const UPSTREAM_TIMEOUT_MS = 10_000;

export const LIVE_PATHS = ['/live/train', '/live/gas', '/live/stock', '/live/search'];

const STOCK_RANGES = new Set(['1d', '2d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'max']);
const STOCK_INTERVALS = new Set(['1d', '5d', '1wk', '1mo', '3mo']);
/** 銘柄コード（^GSPC・7203.T・AAPL・USDJPY=X など）。形だけ許可し、パス区切り等は通さない */
const SYMBOL_RE = /^[\^A-Za-z0-9][A-Za-z0-9.=\-]{0,19}$/;

/** 株価系は短く、電車・ガソリンは従来どおり */
export function ttlFor(url) {
  return url.pathname === '/live/stock' ? 60 : url.pathname === '/live/search' ? 3600 : TTL_SECONDS;
}

/** パスとクエリから上流URLを決める。形が合わなければ null（＝400）。 */
export function upstreamFor(url) {
  if (url.pathname === '/live/train') {
    const area = url.searchParams.get('area') || '';
    if (!/^[1-8]$/.test(area)) return null;
    return `https://transit.yahoo.co.jp/traininfo/area/${area}/`;
  }
  if (url.pathname === '/live/gas') {
    const muni = url.searchParams.get('muni') || '';
    if (!/^\d{5}$/.test(muni)) return null;
    return `https://gogo.gs/${muni}?device=sp`;
  }
  if (url.pathname === '/live/stock') {
    const symbol = url.searchParams.get('symbol') || '';
    const range = url.searchParams.get('range') || '2d';
    const interval = url.searchParams.get('interval') || '1d';
    if (!SYMBOL_RE.test(symbol) || !STOCK_RANGES.has(range) || !STOCK_INTERVALS.has(interval)) return null;
    return `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}`;
  }
  if (url.pathname === '/live/search') {
    const q = (url.searchParams.get('q') || '').trim();
    if (!q || q.length > 40) return null;
    return `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&lang=ja-JP&region=JP&quotesCount=10&newsCount=0`;
  }
  return null;
}

/**
 * @param {Request} request
 * @param {object} ctx  waitUntil を持つ実行コンテキスト
 * @param {Record<string,string>} cors  付けるCORSヘッダ
 * @param {{ fetchImpl?: typeof fetch, cache?: Cache|null }} [deps] 検査用の差し替え口
 */
export async function handleLiveInfo(request, ctx, cors, deps = {}) {
  const url = new URL(request.url);
  const target = upstreamFor(url);
  const headers = { ...cors, 'Content-Type': 'text/plain; charset=utf-8' };
  if (!target) return new Response('bad request', { status: 400, headers });

  const fetchImpl = deps.fetchImpl || fetch;
  const cache = deps.cache !== undefined ? deps.cache : (globalThis.caches?.default || null);
  const ttl = ttlFor(url);
  const isJson = url.pathname === '/live/stock' || url.pathname === '/live/search';
  const cacheKey = new Request('https://live-info.cache/' + encodeURIComponent(target));

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return new Response(hit.body, { status: 200, headers: { ...headers, 'Cache-Control': `public, max-age=${ttl}`, 'X-Live-Cache': 'HIT' } });
    } catch { /* キャッシュが使えなくても取得は続ける */ }
  }

  let text;
  try {
    const res = await fetchImpl(target, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
        'Accept': isJson ? 'application/json,text/plain,*/*' : 'text/html,application/xhtml+xml',
        'Accept-Language': 'ja,en;q=0.5',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!res.ok) return new Response(`upstream ${res.status}`, { status: 502, headers });
    text = await res.text();
  } catch (e) {
    return new Response(e?.name === 'TimeoutError' ? 'upstream timeout' : 'upstream unreachable', { status: 502, headers });
  }
  if (!text || text.length < (isJson ? 20 : 300)) return new Response('upstream empty', { status: 502, headers });
  if (text.length > MAX_BYTES) text = text.slice(0, MAX_BYTES);

  if (cache) {
    const stored = new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}` } });
    try { ctx?.waitUntil?.(cache.put(cacheKey, stored)); } catch { /* ignore */ }
  }
  return new Response(text, { status: 200, headers: { ...headers, 'Cache-Control': `public, max-age=${ttl}`, 'X-Live-Cache': 'MISS' } });
}
