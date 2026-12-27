# assets/bakumatsu/ — 幕末風雲記（藩主編）

`bakumatsu.html` の藩主編の中身。志士編はリポジトリ直下の `bakumatsu-character-{data,engine,ui}.js`（人物・規則・画面）、`bakumatsu-battle.js`（合戦）、`bakumatsu-duel.js`・`bakumatsu-duel-view.js`（斬り合いの規則と絵）。外部通信・外部ライブラリなし。

## js/（読む順。どれも `window.BAKU` に載る）

| ファイル | 役目 |
|---|---|
| `fields.js` | 戦場21面と地形。**侵入の可否は `TERRAIN[記号].pass`（open / breakable / blocked）が唯一の正本** |
| `data.js` | 幕府と54藩・拠点62・街道と船路・銃8種・大砲・シナリオ・難しさ。藩を選ぶ画面の並べ方は `REGIONS`、年代ごとの持ち主の違いは `SCENARIOS` の `own` |
| `people.js` | 追加の志士352人（元からの64人は直下の `data.js`）。肖像がある id は `PORTRAITS` に足す |
| `events.js` `extra.js` | 史実の事件29件と決断／名のある隊17・軍艦5・諸藩の申し入れ9 |
| `rules.js` `rules-plus.js` | 規則と保存。状態 `S` は素のJSON、乱数は `S.seed`。**画面からは変えない** |
| `battle.js` | 合戦と海戦の規則・敵の考え（DOM に触らない。Node で模擬対戦できる） |
| `audio.js` `movies.js` | 曲・効果音／歴史絵巻。どちらも一覧（`READY`）に在るものだけ取りに行く |
| `map.js` `battleview.js` | 地図と合戦の絵（Canvas） |
| `ui.js` `desk.js` `fight.js` `app.js` | 画面の部品／上の帯・左の命令・右下の札・窓／合戦の操作／進行と記録 |

変えたら `bakumatsu.html` の `?v=` を上げる（sw.js は cache-first）。検査は `CLAUDE.md`「幕末風雲記の必須チェック」。

## 画面の決まり（戦国風雲記とそろえる。2026-12-27）

- 色は紺黒の地に金の細枠、題は金、英語名は紫、書体はゴシック。値は `bakumatsu.css` の先頭の変数だけに置く（志士編の `bakumatsu-character.css` も同じ系統）
- 地図: 上の帯＝年月・藩・数字と道具、左＝命令12個、右下＝選んだ拠点の札。命令は左の釦から窓（`BAKU.desk.win`）を開いて選ぶ。スマホは「≡ コマンド」で盤を開く
- 合戦: 左上＝題・両軍・凡例、右上＝天候と相性・道具、左下＝選んだ隊、右下＝その隊への命令、下＝軍ぜんたいの采配。盤は `fitPad`（盤を収める余白）、選んだ隊は `pad`（札に隠れる所）で位置を決める
- 支度: 時代 → 物語 → 手ごわさ → 藩。藩を押すとすぐ始まる。Esc で1つ前へ戻る

## 藩を足す

2026-12-27 に29→55家・37→62拠点へ増やし、どの藩でも遊べるようにした（深澤指示。「細かすぎない程度に」）。足すときは次の全部を直す。

1. `data.js`: `FACTIONS`（藩）、`SITES`（城。座標は経緯度から `scripts/build-taihei-map.py` の `to_px` で起こす。目分量で置かない）、`provs`（治める国。国が2つの城に分かれるときは近い方で割れる）、`EDGES`（街道）、`REGIONS`（選ぶ画面）
2. `people.js`: 人物と、最後の `B.HOME`（藩名→id）・`B.LORDS`（藩主）
3. `rules.js` の `PAIR`（藩どうしの好き嫌い）、`events.js` の `battle`／`take`（史実の戦の顔ぶれ）
4. `map.js` の `CREST`（家紋。無ければ `crest` の1字を丸の中に出す）

見送った藩: 新発田（新潟から27px）・久留米と柳川（佐賀から49px）・大村（長崎のすぐ隣）は、近すぎて札が重なる。拠点どうしは75px以上あける。
古い記録には、足した拠点が載っていない。`parse()` がはじめの持ち主のまま補う（宇都宮だけは、当時の「幕府の持ち物」から宇都宮藩へ直す）。

## 素材の出どころ

- **地図**: `assets/taihei/map/` を共用（標高 AWS Terrain Tiles、海岸線・県境 Natural Earth。題字の画面に出典を表示）
- **戦場の絵**: `assets/battlefields/`（画像生成。記録は同フォルダの README）。海戦の盤 `umi.webp` だけは `scripts/bake-bakumatsu-sea.py` で焼いた
- **斬り合いの絵** `duel/`: 背景3枚は手元の絵の色を直したもの（`scripts/bakumatsu-media/duel-backdrops.py`）、二人の型は `assets/battle/duel-*.webp` を型ごとに切り分けて並べ直したもの（`duel-fighters.py`）
- **命令の絵** `actions/`・**題字** `ui/title.webp`・**事件の絵** `assets/character-events/`・**肖像** `assets/portraits/`: 画像生成（作った道具・日付の記録は一部しか残っていない）
- **曲3本・効果音31種** `audio/`: `scripts/bakumatsu-media/audio.py` が numpy だけで合成。録音素材・既存曲の旋律は使っていない
- **歴史絵巻29本** `video/`: 上の絵を材料に `scripts/bakumatsu-media/` で描いた30秒の動画（1280×720・30fps）。書体は Yuji Syuku と Shippori Mincho（どちらも SIL OFL 1.1。画に焼き込むだけで、書体ファイルは入れていない）
- **絵巻の語り**: 音声合成ソフト VOICEVOX の「青山龍星」（低い男性の声）。**表記「VOICEVOX:青山龍星」は利用条件なので消さない**（再生中の画面と題字の画面に出る。動画の中にも印がある）
- 家紋・兵器の図は、コードで描いた SVG／Canvas

## 肖像を足す

いま肖像が無い人物は、藩の色＋影絵＋家紋の札で出る（351人）。依頼文は `scripts/bakumatsu-media/portrait-prompts.json`。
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

### 語りを直す

原稿は「画面の字幕＋ひと言」（`narration.mjs` の `ADD`）。漢字のまま渡すほうが抑揚が自然なので、読み違える語だけを `READ` で読みに替える。

```bash
node scripts/bakumatsu-media/narration.mjs W/movies.json       # 原稿 lines.json を作り直す
python3 scripts/bakumatsu-media/say.py <VOICEVOXの置き場所> W toba   # W/vv/ に声。行末の kana で読みを確かめる
python3 scripts/bakumatsu-media/mix.py W toba                  # 音を付け直す（映像は描き直さない）。times.json も更新される
```

- VOICEVOX の部品は、公式の Docker 画像 `voicevox/voicevox_engine:cpu-latest` に全部入っている（このリポジトリには入れない）
- 1場面6秒に入る長さは5.8秒まで（最後の場面は5秒まで）。超えると `mix.py` が止まる
- 動画を差し替えたら `movies.js` の `V` を上げる（上げないと、前に見た人には古い動画が出る）。語りの入った動画は `NARRATED` に載せる
- `W/film/`（音の無い映像）が無ければ、先に `film.mjs film` で描き直す
