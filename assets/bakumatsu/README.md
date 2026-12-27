# assets/bakumatsu/ — 幕末風雲記（藩主編）

`bakumatsu.html` の藩主編の中身。志士編は `bakumatsu-character-*.js`（リポジトリ直下）のまま。外部通信・外部ライブラリなし。

## js/（読む順。どれも `window.BAKU` に載る）

| ファイル | 役目 |
|---|---|
| `fields.js` | 戦場21面と地形。**侵入の可否は `TERRAIN[記号].pass`（open / breakable / blocked）が唯一の正本** |
| `data.js` | 藩・拠点37・街道と船路・銃8種・大砲・シナリオ・難しさ |
| `people.js` | 追加の志士291人（元からの64人は直下の `data.js`）。肖像がある id は `PORTRAITS` に足す |
| `events.js` `extra.js` | 史実の事件29件と決断／名のある隊17・軍艦5・諸藩の申し入れ9 |
| `rules.js` `rules-plus.js` | 規則と保存。状態 `S` は素のJSON、乱数は `S.seed`。**画面からは変えない** |
| `battle.js` | 合戦と海戦の規則・敵の考え（DOM に触らない。Node で模擬対戦できる） |
| `audio.js` `movies.js` | 曲・効果音／歴史絵巻。どちらも一覧（`READY`）に在るものだけ取りに行く |
| `map.js` `battleview.js` | 地図と合戦の絵（Canvas） |
| `ui.js` `desk.js` `fight.js` `app.js` | 画面の部品／命令と帳面／合戦の操作／進行と記録 |

変えたら `bakumatsu.html` の `?v=` を上げる（sw.js は cache-first）。検査は `CLAUDE.md`「幕末風雲記の必須チェック」。

## 素材の出どころ

- **地図**: `assets/taihei/map/` を共用（標高 AWS Terrain Tiles、海岸線・県境 Natural Earth。題字の画面に出典を表示）
- **戦場の絵**: `assets/battlefields/`（画像生成。記録は同フォルダの README）。海戦の盤 `umi.webp` だけは `scripts/bake-bakumatsu-sea.py` で焼いた
- **命令の絵** `actions/`・**題字** `ui/title.webp`・**事件の絵** `assets/character-events/`・**肖像** `assets/portraits/`: 画像生成（作った道具・日付の記録は一部しか残っていない）
- **曲3本・効果音31種** `audio/`: `scripts/bakumatsu-media/audio.py` が numpy だけで合成。録音素材・既存曲の旋律は使っていない
- **歴史絵巻29本** `video/`: 上の絵を材料に `scripts/bakumatsu-media/` で描いた30秒の動画（1280×720・30fps）。書体は Yuji Syuku と Shippori Mincho（どちらも SIL OFL 1.1。画に焼き込むだけで、書体ファイルは入れていない）
- 家紋・兵器の図は、コードで描いた SVG／Canvas

## 肖像を足す

いま肖像が無い人物は、藩の色＋影絵＋家紋の札で出る（290人）。依頼文は `scripts/bakumatsu-media/portrait-prompts.json`。
1人ずつ「style ＋ 名と役 ＋ look」で作り、縦2:3の WebP を `assets/portraits/<id>.webp` に置いて、`people.js` の `PORTRAITS` に id を足す。

## 動画と音を作り直す

作業フォルダ（リポジトリの外）を `W` とする。書体は npm の `@fontsource/yuji-syuku`・`@fontsource/shippori-mincho`（6.0.0）を `W/fonts/<名>/` に展開する。

```bash
python3 scripts/bakumatsu-media/audio.py W/au sfx              # 効果音。曲は theme・map・battle
python3 scripts/bakumatsu-media/audio.py W/au pack             # 4つを m4a にして audio/ へ
python3 scripts/bakumatsu-media/audio.py W/au cue-tense        # 絵巻の曲。tense sorrow grand night war war2 の6本
node scripts/bakumatsu-media/narration.mjs W/movies.json       # 語りの原稿 narration/lines.json と、曲・効果音の割り当て
BAKU_WORK=W node scripts/bakumatsu-media/film.mjs film toba    # 映像（1本2分ほど）。still=確認用の静止画 poster=表紙
python3 scripts/bakumatsu-media/mix.py W toba                  # 曲・効果音・（あれば）語りを付けて video/ へ
```

### 語りを入れる（未収録）

原稿（29本×5場面）までできている。VOICEVOX のあるPCで `python3 scripts/bakumatsu-media/say.py <VOICEVOXの置き場所> W` を実行すると
`W/vv/` に声が並ぶ。`mix.py` を掛け直し、`js/movies.js` の `NARRATED` に id を足すと、利用条件の表記「VOICEVOX:青山龍星」が出る。
映像は描き直さなくてよい（`W/film/` が無ければ先に `film.mjs film`）。
