/**
 * ダッシュボードの「電車遅延情報」「ガソリン相場」用の取得口。
 *
 *   GET /live/train?area=4      → https://transit.yahoo.co.jp/traininfo/area/4/
 *   GET /live/gas?muni=11237    → https://gogo.gs/11237?device=sp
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

export const LIVE_PATHS = ['/live/train', '/live/gas'];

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
  const cacheKey = new Request('https://live-info.cache/' + encodeURIComponent(target));

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return new Response(hit.body, { status: 200, headers: { ...headers, 'Cache-Control': `public, max-age=${TTL_SECONDS}`, 'X-Live-Cache': 'HIT' } });
    } catch { /* キャッシュが使えなくても取得は続ける */ }
  }

  let text;
  try {
    const res = await fetchImpl(target, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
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
  if (!text || text.length < 300) return new Response('upstream empty', { status: 502, headers });
  if (text.length > MAX_BYTES) text = text.slice(0, MAX_BYTES);

  if (cache) {
    const stored = new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': `public, max-age=${TTL_SECONDS}` } });
    try { ctx?.waitUntil?.(cache.put(cacheKey, stored)); } catch { /* ignore */ }
  }
  return new Response(text, { status: 200, headers: { ...headers, 'Cache-Control': `public, max-age=${TTL_SECONDS}`, 'X-Live-Cache': 'MISS' } });
}
