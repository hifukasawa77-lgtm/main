# Kage Shura Den GPT Image 2 Assets

Each stage uses ten distinct 1280x720 GPT Image 2 backgrounds from `stages/screens/`.
The screens use full-frame crossfades so transitions remain seamless over the continuous ground plane.

`kage_shura_den.html` 用に GPT Image 2 で描き直した画像アセットです。

ビジュアル方針は明るい和風伝奇・時代劇アクションです。ダークファンタジー、ホラー、ゴア、サイバーパンク表現は使用していません。

- `actors/`: 主人公、雑兵、提灯妖怪、大鬼
- `stages/`: 竹林と雪の神社
- `props/`: 足場5種とアイテム3種
- `source/`: 生成したアトラス原画とエフェクト/UIアトラス
- `kage-shura-title-art.png`: タイトル画面
- `kage-shura-thumb.png`: ポートフォリオカード

透明PNGの再生成:

```powershell
node scripts\process_kage_shura_gpt_assets.cjs
```

## v3（2026-12-25）

`v3/` はゲームが実際に読み込むコマ画像です。新しい絵は生成せず、上の原画（`source/`・`actors/v2/`）を
部位分割・骨格リグ・メッシュ変形で動かして焼き出しています（主人公35コマ、敵は6〜10コマ）。

```bash
pip install numpy scipy opencv-python-headless
python3 scripts/bake_kage_shura_v3.py      # ONLY=hero,enemies,props,screens で一部だけ
```

- コマの寸法・足元の基準点は `v3/sprites.json`。**焼き直して寸法が変わったら `kage_shura_den.html` 内の `META` へ写すこと**
- `v3/bg1-*.webp` は、横スクロールで月が二つ並ばないよう月を消した背景
