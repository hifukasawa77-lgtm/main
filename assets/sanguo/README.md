# 三国志・天下三分 — 素材と作り直し方

| 場所 | 中身 | 出どころ |
|---|---|---|
| `audio/*.m4a` | 曲7本（主題・経略・合戦・攻城・挽歌・勝・敗）と効果音1本 | このサイトのために作曲・合成。楽器の音は VSCO 2 Community Edition（CC0-1.0）、足りない音は計算で合成 |
| `movies/*.mp4` | 歴史絵巻10本（各15秒・1280×720・日英字幕・音・日本語の語りつき） | 下の絵を動かし、`audio/` と同じ楽器で音を付けたもの。語りは **VOICEVOX:青山龍星**（画面と絵巻一覧に表記） |
| `art/map-hd` `provinces` | 高精細の全国地図と、州の塗り分け用データ画像（見た目の絵ではない） | `gpt/` の地図から `scripts/build-sanguo-art.py map` / `prov` |
| `art/terr-*` | 戦場の森・水・岩の布地 | `gpt/battles/` の戦場画から `scripts/build-sanguo-art.py terr` |
| `art/spear` `cav` `bow` `city-*` | 兵科・城の絵（背景を抜いたもの） | `gpt/` の既存画（GPT-image 生成）から切り出し |
| `art/key-*` | タイトル・一騎打ちの大きな絵 | Canva のAI画像生成によるオリジナル |
| `gpt/` | 従来からの絵（肖像・戦場・城郭・地図） | GPT-image 生成 |

- 曲と絵巻の作り方（譜面・場面割り）は `scripts/sanguo-media/`。録音に使う楽器音（VSCO 2 CE）は大きいので同梱していない。
- 語りの台本・読み・合成のしかたは `scripts/sanguo-media/narration/`。声を使うかぎり「VOICEVOX:青山龍星」の表記を消さない（利用規約の条件）。語りの間は曲と効果音を約0.27倍に下げ、語りが5dB以上上回るようにしてある。
- 実在の作品（ゲーム・映画・大河ドラマ）の曲・絵・題字は使っていない。
- `audio/` を作り直したら `assets/js/sanguo-audio.js` の `BGM`（ループの長さ）と `SFX`（切り出し位置）も合わせ、`V` を上げる（`sw.js` は cache-first）。
