# 幕末風雲記 大改修 — 引き継ぎ（作業用。main へ入れる前にこのフォルダごと消す）

対象は `bakumatsu.html`。ブランチ `feat/bakumatsu-overhaul`。返答・報告は日本語。UIは日英併記。

## 依頼されたこと（全部やる）
1. グラフィックを大幅に向上、高詳細に
2. ゲームシステムの大幅な作り直し（採用済み8案）: 戦を自分で指揮する／月の行動力と藩づくり／諸藩との関係と盟約／人材に役目と史実の決断／名のある隊／諸藩からの申し入れ／忠誠と暗殺・脱藩／軍艦と海戦
3. 歴史イベント動画を全29イベントで30秒ずつ。低い男性の声の語りを入れる
4. 戦闘の効果音。銃声と大砲の爆撃音も
5. 侵入できないエリア（崖・水堀・海・空中）: 入れる／壊せば入れる／入れない の3分類を、枠・凡例・進入判定・検査まで
6. 銃（火縄・ゲベール・ミニエー・エンフィールド・スナイドル・スペンサー・シャープス等）、大砲（カノン・ホウイッツル・アームストロング等）、ガトリング砲の性能差を、購入画面と合戦に
7. 維新の志士をできるだけ全員。薩摩・佐賀・長州・土佐・福井・桑名・長岡・幕府・水戸・庄内・仙台・米沢・会津・二本松・新発田ほか、抜けている藩も
8. 志士の肖像が作れないときは ChatGPT に頼む（下の「肖像」）
9. 朝、スマホで確認したい

## 守ること
- 有料APIキー・課金は使わない。追加課金になり得る操作をしない
- 画像はWebP。外部ライブラリは足さない。サイバーパンク調は禁止
- 保存データや入力を innerHTML に入れない（文字は `U.h` / textContent）。読み込んだセーブは `R.parse` で検疫
- `MutationObserver` の中で観測中のDOMを書くのは「変わるときだけ」
- main へはマージしない。PRを出して、マージは本人が決める
- 残虐表現なし。二本松少年隊・白虎隊は子どもを戦わせない・直接描かない（会津の隊は朱雀隊にした）

## いまの状態
`assets/bakumatsu/js/`（どれも `window.BAKU` に載る即時関数。Nodeでは globalThis.BAKU）
読込順: geo → fields → data → events → extra → rules → rules-plus → battle → audio → movies → map → battleview → ui → fight → app
- geo は既存の `assets/taihei/map/geo.js` を共用（bakumatsu の js フォルダには無い）
- できている: geo, fields（20戦場・`B.TERRAIN[記号].pass` が侵入可否の唯一の正本）, data, events（29件）, rules（`BAKU.rules`）, battle（`BAKU.battle`）, map（地図 `B.MapView`）, battleview（合戦の絵 `B.BattleView`）, audio（`B.audio`・素材はまだ無い）, movies（`B.movies`・動画はまだ無い）, ui（`B.ui`）, fight（`B.fight(spec)`＝合戦画面）, extra（隊17・軍艦5・申し入れ9）, rules-plus（そのルール）
- 上のどれも構文検査だけ。**ブラウザで一度も開いていない**。extra/rules-plus と、それに伴う rules・data・battle への差し込みは、模擬対戦もまだ
- `bakumatsu.html` の body は新しい画面用に差し替え済み。まだ extra / rules-plus / ui / fight / people / app の読込が無い。`bakumatsu.css` は旧版のまま（全面書き直しが要る）

## 残りの作業（この順）
1. **海戦の盤**: `fields.js` に `umi`（全マス水・右上と中央と右下に岩礁 `x`・上2段は空 `-`・sea:true・a/dの布陣中心）。背景 `assets/battlefields/umi.webp` は仮。海面が大きなまだらで不自然なので `work/sea.py` を直して作り直す（原因は波の高さで色を塗り分けて飽和していること。長い波の振幅を下げ、色は斜面の傾きだけでごく弱く付ける）
2. **ルールの確認**: `work/sim.cjs`（全シナリオ×11藩の通し）と `work/bt.cjs`（20戦場の対戦と違法マス検出）に extra と rules-plus の読込を足して実行。海戦も通す。例外0・侵入違反0・1対1の兵力なら守り手やや有利・全結末が出ること
3. **志士の名簿**: `work/people.mjs`（91人）`people2.mjs`（140人）`people3.mjs`（60人）を `people.js` にまとめる（既存64人は `data.js` の GAME_DATA.people）。`look` は肖像の依頼文なのでゲームへは入れない。`from`→B.BIRTH、`died`→B.DEATH。B.HOME に新しい藩、藩主・皇族・公卿は B.LORDS。rules.js の S.gone の上限64を400へ。先に直すこと:
   - id: fukuoka-sozaemon→fuwa-tomitaro, mutsu-date→date-chihiro, shibue-atsuyoshi→shibue-naizen, uchinaka-nakaba→mikami-zean, nagatani-koiji→hasegawa-soemon, koiemiya-minbu→komiya-minbu, kogushi-gorou→agata-nobutsugu, shimizu-kyosuke→shimokuni-toshichiro
   - 稲田邦植（当時は子ども）→兄の稲田植誠（尊攘・1861年から・1865年没）
   - 登場年: 徳川茂承1862、井伊直憲1864、堀田正倫1866、酒井忠篤1867、服部正義1864。本多政均は1869没
   - 登用できない藩主なども見られるよう「人物名鑑」（藩で絞り込み・全員）を作り、諸藩の画面にもその藩の人物を出す
4. **app.js**: タイトル（title→setup。シナリオ6・藩11・難易度3）、HUD、命令、右のタブ（拠点／諸藩／人材／軍備／瓦版）、スマホは #tabs で下からのシート。月の流れは 事件の動画→（当事者なら 指揮／おまかせ／加わらない）→決断→結果、S.pending の防衛（海から来たら「沖で迎え撃つ」も）、S.offer の申し入れ、月報、結末。新しい命令 corps / ship / reward と、隊の出陣選び（R.deploy）、京都詰めの護衛（S.guard）。保存は `bakumatsu-fuunki-v2:auto|1|2|3`、無ければ旧 `bakumatsu-fuunki-map-v1:1..3`・`bakumatsu-fuunki-map-v1`・`:last` を `R.parse` で移行（旧データは消さない）。設定 `bakumatsu-fuunki-prefs`、音 `bakumatsu-fuunki-audio`
5. **bakumatsu.css** 全面: 全画面の地図＋和紙調の浮かぶパネル、藍と朱（--paper:#f6edd9 --paper2:#efe2c6 --ink:#2a1d12 --ai:#1f3a5f --shu:#b5362b --gold:#b58b45 --line:#c9b48a）、見出しは明朝。100dvw×100dvh、900px未満は下からのシート＋下タブ。使われているクラスは ui.js / fight.js / movies.js を見て全部に当てる。志士編（`bakumatsu-character-*.js/css`）が頼る dialog・ボタン・`.step`・`.end-turn`・`#step-title`・`#title-start`・`#start-dialog`・`#command-dialog`・`#reset-button`・`body.character-active`・`window.bakumatsuCharacterActive` を壊さない。`game.js` と `bakumatsu-guide.js` は読込を外してある
6. **実画面で確認**して見た目を直す（1440×900 と 390×844）。`work/shot.mjs` `shot0.mjs` が撮影の例
7. **効果音と曲**: `media/sfx.py`（三国志版の改良版）の関数を流用し、銃砲を種類別に作る（matchlock, musket, rifle, breech, repeat, cannon, howitzer, armstrong, gatling, broadside）＋ bugle, horagai, hoof, splash, march, charge_yell, sword_draw, clash, wallhit, explode, collapse, rout, drum_rally, win, lose, rain, wind, crickets, ui_ok, ui_click, ui_open。曲は theme / map / battle のループ。書式は `audio.js` の先頭。志士編の合戦と剣戟にも効果音を掛ける。効果音は numpy の合成だけで作れる。曲の音源（VSCO 2 Community Edition・CC0）は手元のPCにある
8. **動画29本**: `scripts/sanguo-media/` を `scripts/bakumatsu-media/` へ写して使う。30秒＝6秒×5場面・1280×720・24fps・H.264＋AAC・日英字幕・曲・効果音・語り5本。film.html は語り3本/15秒固定なので 5本/30秒に広げ、印章「漢」を替える。出力は `assets/bakumatsu/video/<事件id>.mp4` と `.webp`。1本4〜5MB。H.264の書き出しはブラウザの WebCodecs（正規のChromeが要る。Chromium だと非対応のことがある）
   語りは VOICEVOX:青山龍星（style 13）。`media/say.py`。voicevox_core 0.17.2・onnxruntime 1.23.2・open_jtalk 辞書・声モデル15.vvm が手元のPCにある。クラウドで用意できないときは、**語り以外を仕上げ、語りの文（lines.json）まで書いて**、収録は手元のPCに回す
9. **検査**: `scripts/verify-bakumatsu-map.mjs`（旧 game.js を読むので新しい地図用に作り直す）、新 `scripts/verify-bakumatsu-plus.mjs`（侵入可否・地形・兵器・隊・艦隊・保存互換・事件と動画の実在。故障注入つき）、`node --test bakumatsu-battle.test.cjs bakumatsu-character.test.cjs`、verify-game-assets / verify-asset-format / verify-known-bug-patterns / verify-responsive bakumatsu.html / playtest-fuzz bakumatsu.html --seconds 10 / security-baseline / seo-tags / release-check / dynamic-test。CLAUDE.md の幕末の節・`.claude/agent-conventions.md` §4・`assets/js/agent-data.js` の説明・`index.html` のカード・`assets/bakumatsu/README.md`（素材の出自）を更新

## 肖像
手元のPCにサインイン済みの ChatGPT（Codex）でしか作れないので、**クラウドでは作らない**。1枚目の `assets/portraits/nakaoka-shintaro.webp` は作成済み。それまでは肖像の無い人物を、藩の家紋と影絵の仮の札で出す（404を出さない）。依頼文は各 mjs の look 列。画風は既存64枚と同じ、やわらかな油彩の半身像 1024×1536

## 音・動画が無くても遊べること
素材が無い音・動画は黙って飛ばし、404を出さない作りにする（一覧に在るものだけ取りに行く）。出来た分から足す

## 進め方
途中で利用枠が切れることがある。**1段落つくごとにコミットして push** し、下に進み具合を書き足す。最初に「スマホで遊べるところまで」（1〜6）を仕上げる。

## 進み具合
- 12/27 04時: 引き継ぎ
- クラウド 1: 海戦の盤（umi）・背景（scripts/bake-bakumatsu-sea.py）・風上の規則、志士291人の people.js を追加（肖像の依頼文は scripts/bakumatsu-media/portrait-prompts.json へ移した）
- クラウド2: `desk.js`（命令・帳面・小窓・名鑑）と `app.js`（進行）を新規に書き、`bakumatsu.css` を書き直した。画面のボタンだけで3局（390px・1440px）を結末まで通し、例外0・横はみ出し0。動画は `movies.js` の `READY`、音は `audio.js` の `READY` に名前を足したものだけ取りに行く。残り: 見た目の仕上げ → 音 → 動画 → 検査
- クラウド3: 効果音31種と曲3本（numpy の合成）、歴史絵巻29本（30秒・語りは未収録）、規則の微調整、検査2本（verify-bakumatsu-map の作り直し・verify-bakumatsu-plus 新規、どちらも --inject つき）、文書の更新まで完了。残りは手元のPCでしか作れないもの: 肖像290人（scripts/bakumatsu-media/portrait-prompts.json）と語りの収録（scripts/bakumatsu-media/say.py）
