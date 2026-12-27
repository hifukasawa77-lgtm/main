# go.html（囲碁・五目並べ）の絵

すべて `scripts/bake-go-art.mjs` が計算で焼いたもの（自作のパストレーサー）。外部素材・AI生成は使っていない。
手で直さず、スクリプトを直して焼き直す（全部で約5分。`node scripts/bake-go-art.mjs board` のように名前を指定すると一部だけ）。

- `board` / `face` … 盤の天面と手前の側面（線と星は画面側で描く）
- `stones` … 碁石 6列×2段（上が黒、下が白。1マス＝石の直径×1.015）
- `shadow` … 石1個の影（一辺＝石の半径×4）
- `lid` … 碁笥のふた ／ `bowl-black`・`bowl-white` … 先後選択の碁笥
- `tatami` … 背景 ／ `hero` … タイトル画面
