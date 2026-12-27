# AI麻雀の画像と声

| ファイル | 中身 | 出どころ |
|---|---|---|
| `tiles.webp` | 牌の面（10列×4段、1マス240×324。0〜33＝牌の種類、34〜36＝赤五萬・赤五筒・赤五索） | `scripts/bake-mahjong-art.mjs` がこのサイト用に描いたもの。字は PC に入っている HG行書体で焼いた画像（フォント自体は同梱していない） |
| `room.webp` | 夜の座敷の背景 | 同上 |
| `hayate.webp` | 颯 | Canva のAI画像生成（2026-12-27、架空の人物） |
| `gensai.webp` | 玄斎 | `assets/sengoku/gpt/kengo/yagyu-muneyoshi.webp` を256pxへ縮小（AI生成） |
| `go.webp` | 豪 | `assets/sengoku/gpt/kengo/miyamoto-musashi.webp` を256pxへ縮小（AI生成） |
| `voice/*.wav` | 掛け声（リーチ・ロン・ツモ・ポン・チー・カンの順に0.7秒ずつ） | 音声合成 **VOICEVOX**（2026-12-28、`scripts/mahjong-voice/say.py`）。`hayate`＝VOICEVOX:九州そら、`gensai`＝VOICEVOX:麒ヶ島宗麟、`go`＝VOICEVOX:青山龍星、`you`＝VOICEVOX:玄野武宏。**この表記は利用条件なので、画面（ページ下と設定）から消さない** |

焼き直しは `node scripts/bake-mahjong-art.mjs`（HG行書体が要る）。マスの大きさと並びは `assets/js/mahjong/view.js` が前提にしている。
