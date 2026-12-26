# Hyakki GPT Image 2 Assets

`hyakki.html` 用に GPT Image 2 で描き直した画像アセットです。

- `sheets/`: 5キャラクターの4x2アクションシート原画（ゲーム本体は下記の切り出し結果を使う）
- `char-{0..4}/`: Canvasランタイム用の透明ポーズPNG
- `stages/`: 2ステージの背景画像
- `hyakki-title-key-art-gpt-image-2.png`: タイトル画面用キーアート
- `hyakki-thumb-gpt-image-2.png`: OGP / ポートフォリオカード用サムネイル

ゲームが読むのは `assets/hyakki/*.webp`（8人）です。原画から背景を抜いて並べ、`hyakki.html` の座標表も同時に更新します:

```powershell
node scripts/build-hyakki-sprites.mjs
```

旧版のキャラクター画像の再処理:

```powershell
node scripts\process_hyakki_gpt_assets.cjs
```
