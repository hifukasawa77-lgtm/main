# 街区王 — Block Baron（estate-tycoon.html の中身）

| ファイル | 役割 |
|---|---|
| `js/data.js` | 盤32マス・区・建物・カード・目標・ニュース（日英） |
| `js/rules.js` | 規則。画面に触らない。`st` を変えるのはここだけで、起きたことを `st.ev` に積む |
| `js/ai.js` | 相手の手（1回で1手） |
| `js/view.js` | 盤の描画・視点・駒の動き・演出（Canvas 2D） |
| `js/sfx.js` | 効果音と曲（その場で合成。音声ファイルなし） |
| `js/app.js` | 画面・進行・保存。`st.ev` を順に見せる |
| `art/` | 絵。`board-{day,night,small}.webp`、`sprites-{day,night}.webp` と座標表 `sprites.json` |

## 絵の出どころ

すべて `scripts/estate-media/` の Python から Blender（Cycles）で焼いた自作の立体です。外部の素材・生成AIの絵は使っていません。昼と夜は同じ形で、光だけを変えて2回焼いています。

```bash
uv venv -p 3.13 bl && uv pip install -p bl/bin/python bpy numpy pillow     # GPU不要
bl/bin/python scripts/estate-media/bake.py sprites <作業フォルダ>             # 建物・駒・車・サイコロ
bl/bin/python scripts/estate-media/bake.py sprites <作業フォルダ> --only=tok  # 一部だけ
bl/bin/python scripts/estate-media/bake.py board   <作業フォルダ>             # 盤（昼・夜）
bl/bin/python scripts/estate-media/bake.py pack    <作業フォルダ>             # art/ へまとめる
```

- `sprites.json` は手で直さない（`pack` が書く）。`s[名前] = [x, y, 幅, 高さ, 足元x, 足元y, 1マスの画素数, 影を除いた枠]`
- `board.py` の `KIND` / `LOTS` は `data.js` の並びと必ずそろえる。ずれると、例外も出ずに絵と規則が食い違う
- `assets/estate-tycoon-gpt/` はトップページのカードなどが使う旧版の絵（このゲームは読まない）
