# ファーレンクエストの中身

| ファイル | 役割 |
| --- | --- |
| `js/atlas.js` | 画像の切り出し位置（`scripts/bake-fahren-art.mjs` が自動生成。手で直さない） |
| `js/world.js` | 世界400×275マス・迷宮8つ・村・道・宝箱の生成。描画を知らない |
| `js/data.js` | 魔物・ボス・店・成長・依頼の数値 |
| `js/art.js` | 地面の区画の焼き込み、人物・魔物・光・天気の描画 |
| `js/audio.js` | 合成のBGMと効果音 |
| `js/game.js` | 進行・戦闘・敵とボスの動き・セーブ |
| `js/ui.js` | 入力（キー・タッチ・ゲームパッド）、HUD、会話、店、地図、メニュー |

`img/*.webp` は `assets/zelda-like/hd/*.svg` の原画から焼いたもの。人物は胴・脚・腕に分けて関節で動かした歩行16コマ、魔物は原画4コマの間を補間した12コマ。

- 単位は「u」（1マス=16u）。体力は2でハート1つ。
- 検査用の窓口は `window.__FQ_TEST = true` のときだけ `window.FQ_DEBUG` に開く。
- セーブ: `fahren_kingdom_quest_save_{1,2,3,auto}`（v3）。
- 検査: `node scripts/verify-fahren-quest.mjs`
