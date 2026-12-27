# フロントライン・ゼロ（Three.js 版）

`frontline-zero/index.html` から読み込む。国・人物・部隊・武器の名前はすべて架空。既存作品の名称・ロゴ・素材は使っていない。

## 中身（js/）
| ファイル | 役割 |
|---|---|
| core / tex / gfx / geo | 共通処理・保存、テクスチャ読込、描画（影・空・後処理）、形の部品 |
| arms / body / machines / props / world / maps | 銃、兵士の体、車両、小物、地形と当たり、6つの戦場 |
| fx / audio | 火花・煙・爆発、効果音と音楽の切替（静 `_a` と戦 `_b` を重ねる） |
| combat / actors / vehicles / player | 弾と損傷、AI兵士、戦車・護衛車・ヘリ・ボス、主人公 |
| game / missions / story | 進行と自由戦3種、作戦6章の段階、台詞・手記・結末 |
| ui / main / state | 画面、起動と操作（キー・タッチ）、共有の状態 |

## 素材の出どころ
- `tex/`: `scripts/frontline/bake-textures.py` で焼く。元は旧版の生成画像15種（`unity-frontline/Assets/Resources/FrontlineTextures/`。画像生成AI製）と、その場で計算する模様
- `audio/` の曲: `scripts/frontline/bake-music.py`。楽器は VSCO 2 Community Edition（Versilian Studios・CC0 1.0）、曲は自作
- `audio/sfx.mp3`: `scripts/frontline/bake-sfx.py` で合成した音に、VSCO 2 CE（CC0）の打楽器の実音を重ねたもの
- three.js 0.180.0（MIT）: CDN から版固定＋integrity で読む

## 検査
`node scripts/verify-frontline.mjs`（`--only=boot,ui,mode,ch` / `--inject`）

## 難しさ
- 4段階（新兵・正規兵・精鋭・極限）。値は `actors.js` の `DK` と `vehicles.js` の `[G.diff]` の並び
- 作戦では、同じ段階で倒れるたびに受ける痛みが少し下がる（`G.mercy`。次の段階で元に戻る。極限は下がらない）
