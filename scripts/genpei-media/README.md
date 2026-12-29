# 源平争乱記の動画と音の作り方

動画づくりの道具は幕末風雲記と共用（`scripts/bakumatsu-media/`）。題材だけをこのフォルダに置く。

1. `movies.js` … 15本の場面・字幕（絵は `assets/genpei/events-gpt-image-2/`）
2. `narration.mjs` → `narration/lines.json`、`nanori.mjs` → `assets/genpei/js/nanori.js` … 語りと名乗りの文
3. `MEDIA_DIR=scripts/genpei-media python3 scripts/bakumatsu-media/say.py …` … VOICEVOX:青山龍星 で読ませる
4. `audio.py` … 効果音（`assets/genpei/audio/sfx.*`）と絵巻の曲を合成
5. `MEDIA_DIR=scripts/genpei-media node scripts/bakumatsu-media/film.mjs …` … 映像を書き出す
6. `MEDIA_DIR=scripts/genpei-media MEDIA_OUT=assets/genpei/video python3 scripts/bakumatsu-media/mix.py <作業フォルダ> <id…>` … 声・曲を合わせる
7. `node scripts/verify-genpei-plus.mjs --only=media` … 欠け・無音・長さ・表記を見る

`bake-provinces.py` は国の形（`assets/genpei/js/province-shapes.js`）を焼く。約5秒。
