# Cloudflare ステージング（workers.dev）

GitHub Pages（本番）はそのまま。**検索に載せないコピー**を `*.workers.dev` に置いて比べるための設定。

- 構成: Workers 静的アセット＋小さな Worker（`worker.js`）。`/main/` を外してアセットを引くので、HTML の `/main/` 前提を書き換えない
- 除外: 直下の `.assetsignore`（`local_llm/chat.pt` は 25MiB 超のため必須）
- 全応答に `X-Robots-Tag: noindex`。canonical・sitemap は本番のまま

## 未実施（承認が要る）
デプロイ・アカウント連携・Secret 登録は**まだ行っていない**。手元で確かめるだけなら:

```bash
npx wrangler@latest dev -c cloudflare-staging/wrangler.jsonc   # ローカル起動（デプロイしない）
npx wrangler@latest deploy -c cloudflare-staging/wrangler.jsonc --dry-run --outdir /tmp/out
```

## 既知の注意
- AI 系 Worker（ai-proxy 等）は許可オリジンが `hifukasawa77-lgtm.github.io` 固定。workers.dev からは AI 機能が拒否される想定（ステージングでは未対応）
- `frame-guard.js`・CSP も本番オリジン前提。埋め込み判定が workers.dev でどう働くかは未検証
