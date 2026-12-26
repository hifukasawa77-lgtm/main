# assets/taihei/

太平風雲記（`taihei.html`）専用のアセット置き場。他ゲームのフォルダを跨いで参照しない
（`taihei.html` は `assets/taihei/` 配下だけで自ゲーム完結させる方針。CLAUDE.md準拠）。

## map/（全国地図・2026-12）

- `scripts/build-taihei-map.py` が、公開の標高データと海岸線・県境から描き起こした自作の絵地図。配色は戦国風雲記の全国地図に合わせた
  - 標高: [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（SRTM・GMTED2010・ETOPO1 ほか。表題画面に出典を表示）
  - 海岸線・県境: Natural Earth（パブリックドメイン）
- `l0.webp`（全体）→ `l1-*`・`l2-*`（拡大したときだけ読む細かい絵）、`snow.webp`・`autumn.webp`（季節）、`geo.js`（66国の形と札の位置）
- 国境は、県境・標高・川から推定した**ゲーム用の近似**で、史料の国境線そのものではない

## js/ ・ taihei.css

- `data.js` データ／`rules.js` 規則と保存／`battle.js` 合戦／`map.js` 全国地図／`sfx.js` 効果音／`movie.js` 出来事の映像（30秒）／`more.js` 手ほどき・計略の札・実績・戦果の絵／`app.js` 画面と進行
- 効果音35種は Web Audio でその場で合成する。音声ファイル・外部素材は使っていない

## tokens/ ・ icons/

- `assets/genpei/` の兵の駒と施設の絵を縮小して複製したもの（出所の記録は genpei 側が正本）

## provinces.json

- 出典: `assets/genpei/provinces.json`（源平争乱記・12世紀令制国66）を
  `scripts/gen-taihei-provinces.mjs` でフィールド名だけ変換して複製したもの。
  南北朝時代(1331-1392)の国境は源平期と同一のため地理データそのものは流用可能。
- フィールド対応: `nameJP→jp` / `nameEN→en` / `neighbors→adjacency` / `tasu→koku`
- `owner` / `facility` / `garrison` はランタイム状態のため静的JSONには含めない
  （`js/rules.js` の `buildState()` が実行時に初期化する）
- 更新するときは `assets/genpei/provinces.json` を直接編集せず、
  `scripts/gen-taihei-provinces.mjs` を再実行して再生成すること
  （genpei側を汚さないため、genpeiは読むだけで書き戻さない設計）

## taihei-japan-map.webp（旧地図。2026-12 からゲームでは使っていない）

- 出典: `assets/sengoku/gpt/sengoku-japan-map-user-v1.webp`（1672×941）をそのままコピー
  （spec 4.1節。解像度・再エンコードなし、CLAUDE.md「アセットは全てWebP・解像度を変えない」準拠）。
- v1を選んだ理由: `assets/taihei/provinces.json`（`assets/genpei/provinces.json`複製）の
  x/y座標は genpei.html が `MAP_ASSET = 'assets/sengoku/gpt/sengoku-japan-map-user-v1.webp'`
  で校正した座標系のため、v1でなければ国ノードの位置が地図と合わない。
- 新規生成ではなく既存アセットのコピーのため、Graphic-Designerへの発注はせず
  Code-Generator（MapScene実装）が直接コピーした。
- **生成元・権利者**: このコピー元 `sengoku-japan-map-user-v1.webp` は
  ChatGPT/DALL-E系のAI画像生成ツールで深澤本人が生成したもの。記録は
  `assets/sengoku/README.md`（「旧日本地図」節）が正本（`[[genpei_法務チェック]]` で確認済み）。

## assets/og/taihei.jpg / taihei-thumb.webp

- 2026-12 に新しい地図の画面で撮り直した（旧地図は写っていない）。以下は旧画像のときの記録。

- `scripts/gen-taihei-og.mjs` が MapScene を実描画→スクリーンショットして生成する
  （2026-08-21、legal-checkerによる法務チェック時点で既に生成済み）。
  すなわち `taihei-japan-map.webp`（上記・AI生成物のコピー）を**含む画面をそのまま焼き込んで配布**している。
- 出所は上記「taihei-japan-map.webp」節の記録（`assets/sengoku/README.md`）に一本化されており、
  `assets/og/sengoku.jpg` 等の先例と同じ扱い。追跡可能なため権利者上の懸念なし（GREEN）。
