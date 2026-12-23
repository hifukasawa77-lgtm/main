// ステージング用: GitHub Pages の https://…github.io/main/ と同じ URL 構造を保つ。
//  - /main/<path> を <path> として静的アセットから返す（HTML 側の /main/ 前提を書き換えない）
//  - / は /main/ へ移す
//  - 全応答に X-Robots-Tag: noindex（検索に載せない。canonical は本番のまま）
const PREFIX = '/main';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p === '/' || p === '') {
      return withNoIndex(Response.redirect(`${url.origin}${PREFIX}/`, 302));
    }
    if (p === PREFIX) {
      return withNoIndex(Response.redirect(`${url.origin}${PREFIX}/${url.search}`, 301));
    }
    if (!p.startsWith(`${PREFIX}/`)) {
      return withNoIndex(new Response('Not found', { status: 404 }));
    }

    // GitHub Pages と同じ解決: 末尾 / は index.html、拡張子なしは .html を試す
    const rest = p.slice(PREFIX.length);
    const candidates = rest.endsWith('/')
      ? [`${rest}index.html`]
      : /\.[A-Za-z0-9]+$/.test(rest) ? [rest] : [rest, `${rest}.html`, `${rest}/index.html`];
    let res = null;
    for (const c of candidates) {
      const u = new URL(url);
      u.pathname = c;
      const r = await env.ASSETS.fetch(new Request(u, request));
      if (r.status !== 404) { res = r; break; }
    }
    return withNoIndex(res || new Response('Not found', { status: 404 }));
  },
};

function withNoIndex(res) {
  const r = new Response(res.body, res);
  r.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return r;
}
