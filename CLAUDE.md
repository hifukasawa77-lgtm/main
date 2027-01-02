# CLAUDE.md — hide_0001 Portfolio

## プロジェクト概要
hideの個人ポートフォリオサイト。GitHub Pages でホスティング。モダン・ダーク系のビジュアルデザイン。

## ファイル構成
- `index.html` — メインポートフォリオページ（シングルページ）
- `fahren_quest.html` — ファーレンクエスト（Canvas APIのみで作ったトップビューRPG。中身は `assets/fahren/js/`、詳細は `assets/fahren/README.md`）※旧 `game.html` / 旧称 ZELDA QUEST／旧URL `zelda_like.html`（法務チェックで改称: `legal/zelda_quest_legal_report.md`）
- `synth-eq.html` — グラフィックEQ＆シンセサイザー（Web Audio API）
- `taihei.html` — 太平風雲記（南北朝の歴史シミュレーション。中身は `assets/taihei/js/`・`assets/taihei/map/`、詳細は `assets/taihei/README.md`）
- `bakumatsu.html` — 幕末風雲記（藩主編＋志士編。藩主編の中身は `assets/bakumatsu/js/`、詳細は `assets/bakumatsu/README.md`）
- `pinball.html` — NEON PINBALL（ピンボール。物理は `assets/pinball/engine.mjs`、盤面は光線計算で焼いた自作の絵。仕様と焼き直し方は `specs/pinball_spec.md`）
- `kart_racer.html` — ターボカート・グランプリ（写実的な3Dカートレース・世界9コース。外部ライブラリも画像素材も使わない自作の WebGL2 描画。中身は `assets/kart/js/`、詳細は `assets/kart/README.md`）
- `estate-tycoon.html` — 街区王 東京23区編（不動産すごろく。立体の盤は Blender で焼いた自作。中身は `assets/block-baron/js/`、詳細は `assets/block-baron/README.md`）
- `shogi.html` — 将棋パズル
- `mahjong.html` — AI麻雀（ルール `assets/js/mahjong/core.js`／打ち手 `ai.js`／描画 `view.js`／進行 `game.js`／役一覧 `guide.js`。絵は `assets/mahjong-table/`）
- `shogi_rpg.html` / `shogi_rpg_enhanced.jsx` — 将棋RPG
- `health-log.html` / `health-log.webmanifest` — ヘルスログ（食事・カロリー／体重・BMI・体脂肪／歩数・水分・睡眠・運動／リマインダー／週次レポート。Androidのホーム画面に追加して使うPWA。記録は端末のlocalStorageだけ。写真でカロリー推定のみ、押したときに写真1枚をWorker経由でAIへ送る）
- `notebook.html` — AI Notebook（貼り付けたテキストをAIが要約・アウトライン化。**生成ボタンを押したときだけ**本文を外部へ送る＝最大5件・合計20,000文字を `cloudflare-worker/notebook-worker.js`（別Worker `notebook-proxy`、`wrangler-notebook.toml`）経由で Workers AI へ。資料と結果は localStorage に残る。送信の説明は `privacy.html` §3-2。CDN の `marked`・`dompurify` には sha384 の `integrity` が付く。**`ai-proxy` 用のデプロイには含まれず、別にデプロイが要る**）
- `kotonoha.html` / `kotonoha-lang.js` — ことのは / Kotonoha-Lang（日本語で書く自作プログラミング言語の学習環境）。言語の中身（レキサ・パーサ・インタプリタ）は DOM 非依存の `kotonoha-lang.js`、画面（エディタ・ステップ実行・変数ウォッチ・7課のレッスン）は `kotonoha.html`。外部通信なし。仕様は `specs/kotonoha_spec.md`
- `zero-1-mobile.html` — ZERO-1 Mobile（WebGPUで端末内実行するローカルLLM）＋エアタッチ
- `assets/js/gesture-pointer.js` — エアタッチ（カメラに指をかざして画面を操作する）。他ページからも使える独立モジュール
- `assets/js/zero1-worker.js` — ZERO-1 Mobile のモデルを画面とは別の糸で動かす worker（同じ糸でやると読み込み中に画面が固まる）
- `assets/js/zero1-tools.js` — ZERO-1 Mobile の端末内ツール層（時計・タイマー・メモ・単位換算・計算・サイト内検索）と、サイト知識の取り出し（ローカルRAG）。純粋ロジックのみで作用を持たない
- `assets/css/portal.css` / `assets/js/portal.js` — トップページ刷新（2026-11）の追加部品のレイアウトと機能（メニュー・サイト内検索・作品カタログ）。設計: `docs/portal-redesign/`
- `sw.js` — サイト全体の Service Worker。**別オリジンの通信には触らない**（触ると失敗の理由が消える）
- `frontline-zero/` — フロントライン・ゼロ（Three.js の3D戦場FPS。作戦6章「偽りの命令」＋占領戦・チーム戦・防衛戦。中身は `assets/frontline/js/`、詳細は `assets/frontline/README.md`）。2026-12 に Unity 製の旧版から置き換えた。旧版のソースは `unity-frontline/` に残してあるが、**そこからビルドすると新版を上書きする**
- `claudechord-vault/` — Obsidian メモリ層（全成果物・KPI・テンプレートの正本。`obsidian-vault/`（第二の脳）とは別物。使い分けは「Obsidian メモリ層（Claudechord Vault）」節の早見表を参照。詳細: `claudechord-vault/README.md`）

## デザイン・スタイルのルール
- カラースキーム: 黒背景 + アクセントカラー（シアン / パープル系）※サイバーパンク的演出は使用禁止
- スタイル: Glassmorphism カード、アニメーションパーティクル背景（Canvas API）
- UIは日英バイリンガル表記
- 既存のビジュアルスタイルを壊さないこと
- **禁止**: サイバーパンクテーマ（ネオングロウ過多、SF都市風演出など）

## コーディング方針
- フレームワーク不使用。素のHTML / CSS / JavaScript（Canvas API）を優先
- ライブラリを追加する場合はCDN経由、ビルドツール不使用
  - 例外: 「外部通信なし」をうたうページ（例: `qr-scanner.html` の jsQR・qrcode-generator）は、npm の配布物を**改変せず** `assets/js/` に同梱してよい。ファイル先頭に出典・版・ライセンスを書く（CDN にすると「通信なし」の約束が崩れるため。2026-12-09 深澤決定）
- ゲーム系はCanvas APIのみで完結させる方針

## 画像アセットの方針（全ゲーム共通）
**アセットは原則WebP**。2026-08-02 に全ゲームを PNG/JPG → WebP q90 へ再エンコードし、
リポジトリを 1.6GB → 264MB（assets は 1.5GB → 209MB）に縮小した。GitHub Pages の
公開サイト上限1GBを下回るために必要。新規アセットも WebP で追加すること。

**例外: `assets/marketing/ig-*.jpg`（Instagram投稿画像）は JPEG のまま置く**。
Instagram Graph API は JPEG しか受け付けず、WebPへ変換すると投稿が通らなくなる。
再生成は `node scripts/gen-instagram-images.mjs`（`optimize-assets.py` の対象にしないこと）。

**変換してはいけないもの**（`--only png` や対象ディレクトリの選び方で避ける）:
`assets/marketing/ig-*.jpg`（Instagram Graph API はJPEGのみ） /
`assets/og/*`（OGP画像。SNS側のWebP対応が不安定） /
`assets/maps/strategic-japan.png`（旧版の幕末の地図。`game.js` と案内チャットの作品画像が参照）

```bash
python3 scripts/optimize-assets.py --dir assets/<game> --dry-run  # 変換量の確認
python3 scripts/optimize-assets.py --dir assets/<game> --only png # JPEGを触らない
python3 scripts/optimize-assets.py --dir assets --only png --no-recurse # 直下だけ
python3 scripts/optimize-assets.py --dir assets/<game>            # 変換＋参照書換＋元削除
python3 scripts/fix-webp-refs.py                                  # 取りこぼした参照を修復
node scripts/verify-game-assets.mjs                               # 全ページで404・例外を検査（必須）
node scripts/verify-asset-format.mjs                              # WebP方針から外れた画像がないか
```

**方針は検査で守る**。2026-08-02 にWebP化したのに3週間でPNGが235枚・384MB戻り、assets が
587MBまで膨らんだ（2026-08-25 再変換）。CLAUDE.mdに書いてあっても、守れているかを確かめる
手段が無ければ誰も気づかない。`verify-asset-format.mjs` が assets 全体と「今回持ち込む分」の
両方を見る（release-check の検査#9 に組み込み済み）。**新規アセットは git add 前＝未追跡**
なので、未追跡ファイルも対象にしている。
CI でも `.github/workflows/asset-format.yml` が見ている（`assets/**`・検査スクリプト・このワークフローが
変わったときだけ動く。偽の PNG / JPG を置いて赤くなることも毎回確かめる）。

- **解像度は変えない**。`drawImage` の source-rect を画素値で直書きしている描画があると、
  縮小した瞬間に矩形が画像外へ出て**無言で絵が消える**（404もエラーも出ない）
- **アルファは必ず保つ**。RGBA を RGB で保存すると背景が白い箱になる
- **実行時に組み立てるパスは一括置換で直らない**。`` `${DIR}/${type}.png` `` や
  `BASE + id + '.png'` は手で直す。`optimize-assets.py` が該当行を警告する
- **参照はフルパスとは限らない**。`ASSET_ROOT + 'gpt/foo.png'` のような分割記法や
  **CSSの `background-image`** も対象。`.css` を検査対象から外すと無言で壊れる
- **ファイル名の部分一致で置換しない**。`hero.jpg` が `misato-hero.jpg` に当たって
  別ゲームを壊した実績あり。必ずパス境界を要求する
- `verify-game-assets.mjs` は「全参照が実在ファイルを指すか」の静的検査と、
  実際にページを開いた404検出の2段。**静的検査だけでは動的パスを見逃す**
- **静的検査の解決先は「そのファイル自身が宣言している `assets/.../` 」を使う**。
  `assets` 直下1階層だけを候補にしていたため、2階層のルートを持つゲーム
  （`HEX_BATTLE_ROOT = 'assets/genpei/hex-battles/'`）の参照29件が丸ごと
  「実在しない」と**偽の赤**になっていた（2026-09-06 修正）。
  候補を推測で広げると今度は誤った場所で解決して**本物の間違いを見逃す**ので、広げない
- **別オリジン（CDN・Webフォント）の読込失敗はFAILにしない**（`△ 外部` として表示のみ）。
  回線・地域・社内プロキシで落ちるものを混ぜると、本物の404が環境由来の赤に埋もれる。
  ローカル資産の404・ページ例外は従来どおりFAIL（`dynamic-test-auto.cjs` と同じ設計）
- **検査自身のクリック・Enterで始まった遷移の中断（`ERR_ABORTED`）は、実体が在るときだけ除外する**。
  `card-games.html` → 実在する `poker.html` が「404」と報告されていた。
  実体が無いファイルの中断は従来どおりFAIL（緩めると本物の欠落を見逃す）

## 既知の無言バグパターンの機械検査（横断・全ゲーム共通）

「肖像スロットのindexずれ」「source-rectの解像度直書き」はどちらも例外もエラーも出さずに
絵だけが無言でずれる/消えるバグで、sengoku/sanguo/taihei で複数回踏んできた（このファイルの
各所に個別の知見として記載）。目視レビュー任せだと再発するため、横断の機械検査を用意した。

```bash
node scripts/verify-known-bug-patterns.mjs   # 肖像アトラスindex配列の末尾追加チェック＋drawImage直書き監査
```

- **検査A（✗ブロッキング）**: 肖像アトラスのindex割り当てに使う配列（`assets/sengoku/generals.json`
  の `generals` / `sanguo.html` の `GENERAL_IDS` 等）は「末尾追加のみ」が不変条件。スクリプト内の
  `KNOWN_INDEX_SENSITIVE_ARRAYS` に登録した配列について、比較対象（既定HEAD）時点の並びが現在の
  並びの先頭一致（prefix）になっているかを機械確認する。**新しいゲームで肖像アトラス等の
  index依存割り当てを足したら、この登録簿に追加すること**（登録し忘れると検査がすり抜ける）
- **検査B（△警告・非ブロッキング）**: 全ゲームHTMLを横断し、`drawImage` の9引数呼び出しで
  source-rect（sx,sy,sWidth,sHeight）が数値リテラル直書きになっている箇所を検出する。
  該当箇所は `scaleSrcRect`（`sengoku.html` に実装例あり）等で解像度非依存化しているか、
  対象アセットの解像度が今後変わらない前提かを目視確認すること

## 戦国風雲記の攻城ヘックス（侵入可否）

攻城戦のヘックスは「侵入出来る／破壊すれば侵入出来る／侵入出来ない」の3分類で、
定義は `sengoku.html` の `CASTLE_PASSABILITY` に一本化してある（進入判定・枠の描き分け・凡例が共有）。

- 城郭レイアウトの優先順: ①`CASTLE_TRACED_LAYOUTS`（絵をトレース済み）→ ②特別城は天守中心の生成リング → ③`CASTLE_HEX_LAYOUTS`（城タイプ別）
- 天守の位置は `SPECIAL_CASTLE_KEEP_HEX`（特別城20城分、専用画像からトレース済み）
- **自動画像分類は使わない**。手トレース済み4城を正解として実測した結果、しきい値方式で水堀の適合率46%/再現率48%（全マスopenと答える基準値と同等以下）、領域成長法でF1 0.22。写実CGのため水堀・石垣・曲輪・遠景の水田の色差が数階調しかない

- **江戸城だけは手で塗らない**。背景（`assets/sengoku/scenes/siege-edo.webp`・戦国期の土の城）とマスを同じ形データから出す。
  形を変えたら `node scripts/bake-sengoku-scenes.mjs siege-edo` で焼き、出力の `LAYOUT` 行を `CASTLE_TRACED_LAYOUTS.siegeEdo` へ写す（片方だけ変えると絵とマスが無言でずれる）

### トレース手順
編集ページはリポジトリにコミットしてあり、GitHub Pages から直接開ける（Node不要）:
<https://hifukasawa77-lgtm.github.io/main/castle-layout-trace.html>
**`sengoku.html` のレイアウトを更新したら、必ず再生成してコミットし直すこと**（初期値が古いままになる）。

```bash
node scripts/trace-castle-layout.mjs          # 編集ページを再生成（24城・現在の状態を初期値に）
node scripts/trace-castle-layout.mjs --serve  # 生成してローカルURLで開く（手元で作業する場合）
# 絵を見てヘックスを塗る（編集はブラウザに自動保存）
#   ドラッグでなぞって連続塗り／数字キー1〜0で種別切替／右ドラッグで消去／Ctrl+Zで取り消し
#   上部の索引から城へジャンプ。丸印が進捗（緑=OK 黄=注意 赤=要修正 白抜き=未トレース）
#   城ごとに「閉じている・落城可能」を即時判定。要修正（赤）が出たら直す
node scripts/apply-castle-layouts.mjs castle-layouts.json   # sengoku.html へ反映
node scripts/verify-castle-layouts.mjs                      # 全24城を機械検査（必須）
```
検査内容: 天守が盤内で1マス／無傷なら天守へ到達不能／破壊可能な塁を全部破れば到達可能／城内に空きマスが十分。
トレースが天守を囲みきれない場合は `ensureKeepSealed()` が本丸石垣＋虎口を自動で足す（素通り落城の防止）。

## 三国志・天下三分の必須チェック（sanguo.html を触ったら必ず実行）

```bash
node scripts/verify-sanguo-boot.mjs   # 起動→マップ→増援→政務→肖像→一騎打ち→AI→セーブ互換（19項目）
node scripts/verify-sanguo-plus.mjs   # 曲と効果音の実音・絵巻10本・地図と地形の画素・国策/決断/成長/戦法/陣形/挟撃・手を選ぶ一騎打ち・スマホ（--only=組名／--inject で故障注入15種、--part=1/3 で分割）
node scripts/verify-sanguo-history.mjs # 49都市×8時代の勢力図（持ち主・史実の要所・街道の往復・陸の上か・没年・呼び名・旧セーブ・初巡で終わらないか。--inject で故障注入11種）
node scripts/verify-known-bug-patterns.mjs # GENERAL_IDSの末尾追加チェック含む（横断・全ゲーム共通）
```

- **城は49・勢力は23。時代ごとの持ち主と呼び名の正本は `assets/js/sanguo-scenarios.js`**（`own` に49都市を必ず1回ずつ、`names` で「魏→曹操軍」等に差し替え、没年・生年は `DIED`/`BORN`）。
  都市を足す・動かしたら `sanguo.html` の `CITIES` を直し（街道は往復で書く）、`python scripts/build-sanguo-art.py prov` で州境を焼き直す（番号は×5で詰めてあり51都市まで）。
  呼び名は `nameFactions()` が差し替えるので、新しい盤面を始める経路・読み込む経路では必ず通す（忘れると190年に「魏」が出る）。旧20都市のセーブは `fillNewCities()` が埋める
- **`han`（諸郡太守）は184年以外 `passive`＝攻めない**。最初の4巡はAIがプレイヤーを攻めず、最後の1都市は背水で固い（`GRACE_TURNS`/`LAST_STAND`）。外すと1都市の君主が初巡で滅ぶ。勝利の都市数は開始領地＋8を下回らない（`goalCities`）
- **絵巻の語りは VOICEVOX:青山龍星**。表記（`SanguoMovies.NARRATOR`）は利用条件なので消さない。作り方は `scripts/sanguo-media/narration/`
- **2026-12 の大改修で5つの部品に分けた**: `assets/js/sanguo-audio.js`（音）/ `-gfx.js`（描画。規則に触らない）/ `-movies.js`（絵巻の再生）/ `-systems.js`（国策・決断・成長・戦法・陣形）/ `-duel.js`（一騎打ち）。
  規則の補正は `sanguo.html` から `SYS.◯◯` で呼ぶ。変えたら `sanguo.html` の `?v=` を上げる（sw.js は cache-first）。素材の出どころは `assets/sanguo/README.md`
- **地図の座標は `GFX.MW`/`MH`（1774×887）基準**。絵（`art/map-hd.webp`）の実寸で計算しない。`art/provinces.webp` は州番号を色に詰めた**データ画像**なので、可逆のまま扱う（再圧縮すると州境が崩れる）
- **型抜きは「塗ってから `destination-in`」**。`source-in` のままタイルを並べると、1枚貼るたびに前のタイルが消え、例外も出ずに森と水がのっぺりする（2026-12-27）
- **決断待ち（`state.pending`）の間は巡が進まない**。新しい盤面を始める経路では必ず `SYS.reset()` を通す（残すと「次のターン」が無反応になる）
- 検査は `window.__SANGUO_TEST=true` を `addInitScript` で立てて `window.SANGUO_DEBUG` ブリッジを開ける。
  新しい関数・定数を足したら**このブリッジにも追加する**（追加し忘れると検査側が `is not a function` で落ちる）
- **AI の集計値（最大勢力の都市数・所有者交代の頻度）は乱数の種を固定していないので試行ごとに大きく揺れる**。
  50巡で最大勢力は 7〜11 都市の幅がある。検査は「盟主が現れる（≧5都市）」までしか保証しない。
  バランスを語るときは1回の実行ではなく**5試行以上の平均**で見ること
- ブラウザは `favicon.ico` を勝手に取りに行く。テストサーバが404を返すと `console.error` が出て
  検査が常に落ちるので、204 を返して黙らせている（本物のアセット404は `response` で拾う）
- 肖像は `GENERAL_IDS` のインデックス＝アトラスの通しスロット番号（194で一致）。
  ただし `GENERAL_IDS` には**重複IDがある**ため、名鑑だけはスロット番号で直接引く
  （`portraitCss(id)` の `indexOf` 経由にすると重複の2件目が1件目の顔になる）

## 戦国風雲記の必須チェック（sengoku.html を触ったら必ず実行）

```bash
node scripts/verify-sengoku-boot.mjs   # 起動して遊べるか（タイトル→マップ→街道編集→ターン終了で例外0件）
node scripts/verify-castle-csv.mjs     # siro_ichi.csv の全行がゲーム内データと一致するか
node scripts/verify-castle-layouts.mjs # 攻城レイアウト24城
node scripts/verify-map-assets.mjs     # マップアイコンが実際に絵として描かれるか（アセットを差し替えたら必須）
node scripts/verify-force-list.mjs     # force_list.csv の全行がゲーム内マーカーと一致するか
node scripts/verify-sengoku-balance.mjs # 長期進行（150ターン×3試行）で停止・例外・勢力淘汰の破綻がないか
node scripts/verify-sengoku-treasure.mjs # 家宝の購入→蔵→授与→保存で金と品の数が合うか（--inject で故障注入5件）
node scripts/verify-sengoku-history.mjs # 史実モードの年表（assets/js/sengoku-history.js）と盤が合い、史実に無い侵攻が起きないか（--inject で故障注入15件）
node scripts/verify-sengoku-towns.mjs # 町（城下町・寺内町・門前町・港町）と関所・間者・温泉の湯気・金山の光・鳶・畑の農民（assets/js/sengoku-towns.js）。置き場所、三か月ごとの実入り、往来の減り方、捕縛（--inject で故障注入45件、--part=1/4 で分割。**寺社の印が近くに立つ町（坂本・長野・奈良・宇治山田）の絵には寺社を描かない**＝`monzen-machi`。石山は城の印が寺、まわりが `jinai-machi`。城下町と湊は拡大率270%から（`TOWN_PCT`）、はじめからある湊も施設の印の湊も、海の広い側を向く絵で描く（`facing()`））
node scripts/verify-sengoku-territory.mjs # 勢力図の色分け（assets/js/sengoku-territory.js）。城が自家の色の中にあり、境がなめらかで、重なりも塗り残しも無いか（--inject で故障注入6件）
node scripts/verify-sengoku-fete.mjs # 催し（武芸大会・相撲・茶会・鷹狩り。assets/js/sengoku-fete.js）。費用と間隔、勝敗、噂と好み、見張りの効き目、最後まで進むか（--inject で故障注入13件）。相撲と茶会の絵は `assets/sengoku/gpt/fete/`（1536×1024。枠は横長なので中央の帯だけ見える）
node scripts/verify-sengoku-snow.mjs # 雪の国の城・砦・町の雪化粧（assets/js/sengoku-snow.js。地図の雪の式を変えたらこちらの cover も直す）、拡大率500%、湊と名の付く所すべてへの寄港（湊を足したら bake-sengoku-network.mjs の SEA へ寄港地を足して焼き直す）。川の描き方（assets/js/sengoku-river.js）、名山と噴煙（assets/js/sengoku-peaks.js）。--inject で故障注入28件（--part=1/4 で分割）
python3 scripts/bake-sengoku-peaks.py [山の名] # 名山の絵（assets/sengoku/gpt/peaks/）を高さの地形から焼き直す（要 numpy・scipy）。場所と大きさは bake-sengoku-network.mjs の MOUNTS、煙の口は出力の vent を sengoku-peaks.js の VENT へ写す
node scripts/verify-sengoku-mapui.mjs # 名札が重ならないか、小地図、「次の城」、文字の透け（assets/js/sengoku-mapui.js。--inject で故障注入11件）。名札は _drawCastleLayer の最後にまとめて描く
node scripts/verify-sengoku-omen.mjs # 天災の六つ（台風・地震・大雪・干ばつ・洪水・噴火）が季節と土地に合って起きるか、備え、裁き、地図の演出、絵（--inject で故障注入23件、--part=1/3 で分割）
node scripts/verify-sengoku-castle-geo.mjs # 城が実際の経緯度どおりの所にあるか、京の碁盤の目の町と二条御所の御殿、実際の平野が平地か、平城が山の中に無いか・「館」と名の付く所が館か（山の中の城は `siro_ichi.csv` で山城にし、sengoku.html の埋め込みCSVも同じに直して hamlets を焼き直す。CSVを取得できない端末で、前の版の控えが昔の位置を出さないかも見る。--inject で故障注入13件）
node scripts/verify-sengoku-hamlets.mjs # 山城・戦国期の江戸城・鎌倉大仏の絵、全城に接する城下町、田畑の村、城・館・砦の全部から街道への道（assets/js/sengoku-hamlets.js。--inject で故障注入34件、--part=1/4 で分割）。街道から離れた城の道は `spurs`（起動時に街道の仲間に入る。島は渡し。築いた砦や動かした城はその場で決める。山ひだの谷筋を通し、`winding` で直線にならないよう曲げる）。城下町は、まわりが平らに空いていれば碁盤目の町割りで城を取り囲み（`ring`。川向こうには建てない。円く並べない）、空きが無い城は正面の街道の左右に町家を並べ（家の絵は正面か真横だけ。斜め向きは歪んで見える）、下に余裕が無ければ上の街道、街道から外れた城は隣に一枚絵。**地図は縦を1.5倍に伸ばして描く**ので、道との間や絵の縦横は伸ばした後で考える（山城の絵は `LAY` で打ち消す）。城・町・施設・産地・川・街道を動かしたら `node scripts/bake-sengoku-hamlets.mjs` で置き場所を焼き直す。絵は `node scripts/bake-sengoku-scenes.mjs site`。平山城は `node scripts/bake-sengoku-hill.mjs`（もとの絵の茶色い土を草の色へ寄せ、裾を透かして地図の地面へ溶かす）
node scripts/verify-sengoku-landmarks.mjs # 名所17か所それぞれの絵（伊勢・熱田・厳島・出雲・大宰府・天橋立・東大寺・法隆寺・諏訪・中尊寺・熊野・那智・根来寺・高野山・延暦寺・久遠寺・松島）と、海や陸へのはみ出し（**絵の中に海や川を描かない**。地図の海と色も岸も合わず浮いて見える。2026-12-30 深澤指摘）、京の縦6・横6の町割り、有岡城の1560年の持ち主（--inject で故障注入18件）。立体は scripts/sengoku-landmarks.mjs、焼くのは `node scripts/bake-sengoku-scenes.mjs lm-ise …`（京は `kyo`）、割り当てと大きさは sengoku.html の `LANDMARK_ART`・`LANDMARK_W`。神社と寺の絵は `LANDMARK_W`=30（城より一回り小さく）で、`assets/js/sengoku-shrines.js` が芝を陰影だけにし、木を地図の森の色へ寄せ、ふちを消して地面へ溶かす。景色の天橋立・松島と海の厳島は `sea:1`（色だけ合わせる）。鮮やかな緑の島に戻さない（2026-12-31 深澤指摘）
node scripts/verify-sengoku-falls.mjs # 名高い滝（assets/js/sengoku-falls.js。華厳・白糸・袋田・称名・養老・箕面・秋保・原尻・龍門と、那智大社の絵の滝）。水が上から下へ流れつづけるか、場所、滝つぼの水が川か海まで流れ着くか（`STREAM`。`node scripts/bake-sengoku-falls.mjs` が谷筋を選んで書く。滝・川・城を変えたら焼き直す）、「動きを減らす」設定（--inject で故障注入12件、--part=1/3 で分割）。崖の絵は `node scripts/bake-sengoku-scenes.mjs fall-kegon …`（水は描かない）、焼くと出る FALL の行を `WAY` へ写す。絵は `pic()` が草木を陰影だけにし、岩肌を水のまわりだけ残して地図へ溶かす（四角く浮かせない。2026-12-31 深澤指摘）
node scripts/verify-sengoku-build.mjs # 普請（築城・支城の破棄・街づくり。assets/js/sengoku-build.js）。費用と工期、置ける場所、地形で替わる城の姿、工事中の絵、保存、ほかの記録へ漏れないか、長期進行（--inject で故障注入40件。--part=1/3 で分けて同時に回せる）。**砦の姿は `castleType:'toride'`（木の柵・井楼・茅葺き小屋。天守・石垣・城下町は無し）**。絵は `bake-sengoku-scenes.mjs toride toride-bare siege-toride`、攻城の盤面 `CASTLE_HEX_LAYOUTS.toride` は siege-toride が出す LAYOUT の行を写す。前に平城などで記録した砦は `sync()` が替える。**砦だけは陸の上なら好きな位置に置ける**（コマンドの「砦を築く」＝`openFort`。敵地・遠国・手を結ぶ家の領内も可、数は城と別に12まで）。つくる湊は海の向きを8つから選べ（`w.dir`／`t.dir`、無い古い記録は `seaDir()`）、大きさは `PORT_W`（はじめからある湊も同じ。`spotOf()` が船の着く側の岸へ寄せて描く）、指した所から波打ち際へ `shore()` が寄せる。絵は `node scripts/bake-sengoku-scenes.mjs port-0 … port-7`（assets/sengoku/gpt/towns/）
python3 scripts/bake-sengoku-build.py <素材フォルダ> # 築城の絵（4種の城と、建つ前の地面。assets/sengoku/gpt/castles/build-*.webp）を焼き直す。素材の取り出し方はファイルの冒頭
python3 scripts/bake-sengoku-towns.py <素材フォルダ> # 町と関所の一枚絵（assets/sengoku/gpt/towns/）を、建物の切り抜きから組み直す。素材の取り出し方はファイルの冒頭
node scripts/bake-sengoku-relief.mjs # 山の谷と尾根（assets/sengoku/map/terrain-relief.webp）を焼き直す。terrain-field.webp か川を変えたときだけ（約2分）
node scripts/verify-sengoku-event-art.mjs # 歴史イベントの絵が引き伸ばされず、顔が切れないか（--inject で故障注入3件）
node scripts/verify-sengoku-emaki.mjs # 歴史絵巻と語り（assets/js/sengoku-emaki.js・sengoku-narration.js）。全話に30秒の語りがあり、字幕・声・絵の時刻が合うか（--inject で故障注入あり）
# 語りの作り直し: scripts/sengoku-narration/ の lines.json（文）と read.json（読み）を直し、say.py → index.py。声の表記「VOICEVOX:青山龍星」は利用条件なので消さない
# 港町（sengoku-towns.js の TOWNS）を動かしたら node scripts/bake-sengoku-network.mjs で航路を焼き直す（船は町の絵の前に着く）
node scripts/check-castle-provinces.mjs # 城の国名と地図上の位置が合うか（--inject で故障注入7件。CI castle-provinces.yml でも自動実行）
node scripts/verify-known-bug-patterns.mjs # generals.jsonの末尾追加チェック含む（横断・全ゲーム共通）
node scripts/verify-sengoku-affiliation.mjs  # 武将の家＝城主か（開始時・進行後・汚れた保存データ。--inject あり）
node scripts/verify-sengoku-presentation.mjs # 地図の細部・川と街道・全曲と全効果音の実音・動く絵巻・献策（--inject あり）
```

- **タイトル画面が出た＝起動成功ではない**。描画ループの例外は「背景画像だけ残してUIが出ない」形で現れ、タイトルは無事に出る。必ず `verify-sengoku-boot.mjs` でマップ画面まで入って確かめること（2026-08-02: `_drawRoads` の `preview is not defined` を「アセット読込が重い」「roundRect非対応」と誤診して3コミット費やした）
- GameKit のループは update/draw の例外を捕捉して継続し `engine.errors` に積む。**そのため `pageerror` だけ見る検査は素通りする**。描画系の検査を書くときは必ず `engine.errors` も合算する
- 城データの正本は `siro_ichi.csv`。取り込みは追加・更新のみで**削除はしない**ため、行を消しても城はゲーム内に残り座標だけ内蔵値へ戻る。差し替え時は `verify-castle-csv.mjs` の「CSV外の城が残存」警告を必ず確認する
- **城の位置は実際の経緯度から求める**（2026-12-28 深澤指示）。手で画素を直さず、`scripts/sengoku-geo.mjs` の `CASTLE_GEO` を直して次の順に回す:
  **城下町の大きさは城レベルで決まる**（2027-01-01 深澤指示。`sengoku-hamlets.js` の `SIZE`＝レベル別の軒数）。遊んでいる間に城を強くすると町も育つ。表には4段先の家まで建つ順に入っていて、いまの軒数だけを描く。
  **渡島半島の大名は蠣崎氏**（2027-01-01 深澤指示。`applyKakizakiAdditions`）。**対馬は宗氏・金石城**（2027-01-02 深澤指示。`applySoAdditions`）。海を渡る先は `repairSparseCastleAdjacency` の表で絞る。城ごと加わった大名は、`normalizeDiplomacyState`／`normalizeGameState` が古い記録にも登場させる。
  **城を足すとき**（2027-01-01 に渡島・津軽・下北・三浦・上総・能登へ12城、01-02 に四国へ8城・九州へ10城・関東へ9城・対馬へ1城・東海へ8城・出羽へ8城）: `siro_ichi.csv` と内蔵CSVへ行、`sengoku-geo.mjs` の `CASTLE_GEO` へ経緯度、家が替わる城は `sengoku-history.js` の年表へ足し、`place-sengoku-castles.mjs --only=城名,城名`（ほかの城は動かさない）で置いて、下の順に焼き直す。
  `node scripts/place-sengoku-castles.mjs`（`--dry` で試算。重なる町・関所・産地・施設もよける）→ `node scripts/bake-sengoku-network.mjs` → もう一度 place → `node scripts/bake-sengoku-relief.mjs` → `node scripts/export-force-list.mjs`。
  施設を動かしたら前の座標を `MOVED_MARKER_OLD_POS_2` へ足し、焼き直した画像は `?v=` を上げる（sw.js が古い絵を返す）。施設データの lon/lat は古い値が混じるので位置の基準に使わない。
  隣接は距離で決まるため、位置を直すと道が切れる。元からあった道は `KEPT_CASTLE_LINKS` で残している。源平の拠点は直す前の城の座標を基準にしているので `scripts/genpei-castle-anchors.csv` を読む（`siro_ichi.csv` へ戻さない）。
- **平野の広さは実際の標高から決める**（2026-12-29 深澤指示。頸城平野が山になっていた）。`scripts/sengoku-plains.mjs` が太平風雲記の地図（公開標高データ製）から平野の形を写し、漏れる盆地は `BASINS`、平野と呼ばない丘は `HILLS` に書く。2026-12-31 からは、標高の傾きで測った平地 `scripts/sengoku-flat.webp`（`python3 scripts/bake-sengoku-flat.py --cache <作業フォルダ>`。要 numpy・scipy）も足す（福島の中通り・善光寺平の東などが山だった）。城のある小さな盆地は `SMALL`。**城が山の中に見えたら、城の種類を変える前に、地図の平野が欠けていないかを疑う**（海津城を山城にしかけた）。画面で確かめるときは `window.__SENGOKU_MAPGL_FORCE=true` を立てる（無いと検査用ブラウザは平野を焼いていない控えの地図を映す）。
  変えたら `node scripts/bake-sengoku-map.mjs` → `bake-sengoku-relief.mjs` → `bake-sengoku-hamlets.mjs` の順に焼き、`terrain-*.webp?v=` を上げる。海ぎわで山らしさを急に変えると、圧縮のにじみで**例外も出ずに海岸線が動く**（館山に細い水の帯ができた）。
- **もとの絵で平野になっていた山も、標高から戻す**（2027-01-01 深澤指示。弥彦山・恐山・和泉山脈・福智山地など約100か所）。`scripts/sengoku-rough.webp`（けわしさ。`bake-sengoku-flat.py` が一緒に書く）をもとに `sengoku-plains.mjs` の `mountsBack()` が決め、低い丘まで戻す所は `MOUNTS`、盆地を広く見せるため戻さない所は `KEEP_FLAT`、平城と館のまわりは自動で平らなまま。もとからの山には手を加えない（濃さが一様になり、境目が四角く見えた）。
- **湖の形と名は `assets/js/sengoku-lakes.js`**（諏訪湖・浜名湖・富士五湖など、もとの絵に無い湖は `bake-sengoku-map.mjs` が同じ形で水面を焼く）。形を変えたら map → relief → hamlets の順に焼き直す（忘れると、名だけが山の上に浮く）。**村の数は置ける数の7割**（`sengoku-hamlets.js` の `KEEP`。2026-12-29 深澤指示）。
- **戦国でブラウザの `confirm` / `alert` / `prompt` を使わない**。Android では出た瞬間に全画面が解けて縦画面へ戻る。`SengokuAsk`（`assets/js/sengoku-ask.js`）の confirm / alert / input / copy を使う（結果は関数で受ける）。検査は `node scripts/verify-sengoku-ask.mjs`。
- **スマホの軽さ**: タッチ端末は `RENDER`（sengoku.html）が画布を 1920→1600→1280 と減らす（座標は W×H のまま。`canvas.width` を座標として使わない）。海陸の判定 `mapImageLandWorld` は画素を一度だけまとめて読む（1点ずつ `getImageData` しない）。顔・合戦・出来事の絵はスマホでは先読みせず `ASSETS.img` を触ったときに取る。検査は `node scripts/verify-sengoku-mobile.mjs`。
- **日本地図の広さは `MAP_SPREAD`（sengoku.html。2026-12-31 に1.2倍）**。拡大率(%)とカメラ zoom の換算に掛けるだけで、座標・CSV・端末の保存は変わらない。城・施設の絵は画面上の大きさが変わらず、村や町は地図といっしょに広がる。zoom の生の数値で閾値を書かない（`zoomFromPct()` を使う）。
- **京の名所（金閣寺・大文字・清水寺・伏見稲荷）は `assets/js/sengoku-meisho.js`**。碁盤の目の町の**外**に、実際の方角どおりに置く（町の中には描かない）。位置は京からの差なので、二条御所を動かすとついてくる。絵は `bake-sengoku-scenes.mjs lm-kinkaku` など、大の字の火は8月だけ。検査は `verify-sengoku-landmarks.mjs` の6番。
- **京は碁盤の目の町、二条御所は御殿の絵**。町は縦6・横6で、`node scripts/bake-sengoku-scenes.mjs kyo`、御殿は `python3 scripts/bake-sengoku-kyoto.py palace`（要 bpy）で焼き直す。
- 勢力・施設マーカーの正本は `force_list.csv`。城CSVと違い**行を消す＝削除**で、`MARKER_HIDDEN_SEED` に載せて既定で非表示にする。取込結果は同梱シード（`MARKER_POSITION_SEED` 座標／`MARKER_DAIMYO_SEED` 支配大名／マーカー実体の `nameJP` 名称）へ焼き込むこと。**シードを更新し忘れても例外は出ない**——localStorage 上書きを持つPCだけ正しく見え、初回起動の端末は `geoToScreen` の経緯度近似へ落ちて最大900px以上ずれる。`verify-force-list.mjs` が localStorage を空にして突き合わせる
- **`force_list.csv` の「近くの城」列は出力専用の派生列**。取込は X,Y を最優先し、この列は X,Y が空欄の行のフォールバックにしか使わない。値は `_nearestCastleId()` が座標から最近傍城を再計算して上書きするので、ここを手で書き換えても反映されない（マーカーを別の城に紐づけたいなら X,Y ごと動かす）
- 地図画像は絵地図で `geoToScreen` の緯度経度換算と一致しない（九州はx方向に約380pxずれる）。**新しい城の座標は近傍城のCSV値から局所アフィン内挿で起こす**。城どうしの最短間隔は11px程度が下限
- **アセットを縮小・再エンコードするときは、そのアセットを切り出して使っている箇所を必ず洗う**。`drawImage` の source-rect を画素値で直書きしていると、縮小した瞬間に矩形が画像外へ出て絵が消える。読み込みは成功するので404もエラーも出ず、無言で絵だけが消える（2026-08-02: 1254px→256px でマーカー4種が塗り面積0〜3.5%に）。矩形は「測った原寸サイズ」と対で持ち、描画時に実解像度へスケールする（`scaleSrcRect`）
- **アセットは全てWebP**（2026-08-02に PNG 660MB → WebP q90 89MB へ再エンコード）。追加・差し替えは `python3 scripts/optimize-sengoku-assets.py` を通す。**解像度は変えない**（上記の source-rect が壊れるため）。PNGを直接足すと容量が跳ねるので置かないこと
- **城主を「いまのゲームの状態」から保存しない**。旧版は城一覧の確定が、プレイ中の城主を全シナリオの初期城主として端末に
  保存していた（2026-12-26「米沢城の伊達家が最上家の家臣団になっている」の原因。例外は出ない）。変えた城・そのシナリオだけを保存する。
  端末の控えを直すときは**控えにも書き戻す**（メモリだけ直すと次の起動で汚れた値が戻る）
- **日本地図は WebGL（`assets/js/sengoku-map-gl.js`）で拡大率に合わせて細部を描き足す**。素材は `assets/sengoku/map/terrain-*.webp`
  （`node scripts/bake-sengoku-map.mjs`。`terrain-field` は海岸からの距離などを色に詰めた**データ画像**で、見た目の絵ではない）。
  川と街道は `assets/js/sengoku-map-network.js`（自動生成。`node scripts/bake-sengoku-network.mjs`。川を1本だけ直すときは `--only=川の名`＝ほかの川・街道・航路は動かさない。その後 relief を焼き直す）。**城の位置か原画を変えたら両方焼き直す**。
  拠点・城の座標（`MARKER_POSITION_SEED`／`siro_ichi.csv`）を動かしたときも焼き直す（川は建物の脇をよけて引かれる）。位置の換算は `scripts/sengoku-geo.mjs`（城の経緯度 `CASTLE_GEO` と岬・湾・湖の `LANDMARKS`）が正本——
  城だけだと津軽・九州南端などで外れ、**例外も出ずに**湊が山奥・水軍が海の上に置かれていた（2026-12-26）。動かしたら `MOVED_MARKER_OLD_POS` に前の座標を足す（端末の保存に古い位置が残る）。
  WebGL が使えない端末は下の高精細版へ静かに戻る（だから「絵が出た」では確かめたことにならない）
- **音は `sengoku-audio.js`、合戦の演出は `sengoku-battle-fx.js`、出来事の動く絵巻は `sengoku-cinema.js`**。変えたら sengoku.html の `?v=` を上げる。
  `prefers-reduced-motion` では絵巻を流さない。絵巻の実体は overlay に列挙不可で持たせる（保存データへ混ぜない）
- **日本地図の高精細版（2倍）は、WebGL が使えない端末の控え**。ゲーム用原画 `sengoku-japan-map-user-v2.webp` は 1672×941 で、
  拡大率100%で既に約5.3倍、200%で約10.5倍、325%で約17倍、上限の500%で約26倍に引き伸ばされる（＝高ズームで必ずぼやける）。
  そこで `sengoku-japan-map-user-v2-detail.webp`（3344×1882・Lanczos 2倍・**アンシャープ無し**・q92）を
  `python3 scripts/build-map-detail.py` で焼き、`mapDetail` として後読みし背景ソースを差し替えている。
  **この1枚だけは「解像度を変えない」原則の例外**（背景描画は縦横比だけで配置を決めるため source-rect が壊れない）。
  縮小・再エンコードして等倍に戻すとぼやけが再発する。
- **この地図には拡大時のシャープ処理（アンシャープ）を掛けない**。掛けると拡大率200%以上で
  「地図にノイズが入る」（2026-08-07 深澤報告）。正体はリンギングで、海岸線の黒縁・白縁、
  森の縁の硬い黒枠、海面のさざ波の白い粒として出る。**2倍解像度に対する1pxのハローが、
  画面では5〜9px幅の帯に引き伸ばされる**ので「元画像で目視できないから安全」という判断が通用しない。
  WebP品質も同様に拡大されるので q92（q86 は平坦な海面でブロックが見える／q95 は1MB超）。
  拡大時に見える人工物量＝無劣化Lanczos2xからの乖離 RMS: r1.0/80 q86 → 3.56 ／ 無し q92 → 1.66。
  Lanczos拡大そのものがブラウザ側 bicubic プリスケールより十分精細なので、シャープ処理無しでも
  ぼやけ改善は保てる。強度をいじるときは必ず 200% と 325% の実画面スクリーンショットで
  海岸線の縁と海面の粒を見ること（数値上の鮮鋭度だけ見ると必ず上げすぎる）
- **武将を追加するときは必ず配列の末尾へ足す**。`buildPortraitSlots()` は `DATA.generals` の
  **index** で肖像アトラスの枠を連番配布するため、途中に挿入すると後続の武将全員の顔がずれる
  （例外もエラーも出ず、無言で別人の顔になる）。1枚1人の専用画を使う場合は `KENGO_PORTRAIT_SLOTS`
  のように `{cols:1,rows:1}` のスロットを作り、`buildPortraitSlots()` の `Object.assign` の
  **最後**に当てて既存の一括スロットに上書きされないようにする
- **剣豪など人物の年代ゲートは `GENERAL_BIRTH_DEATH` に `{born,died}` を入れるだけでよい**。
  元服13歳・没年の判定は既存実装が持っており、シナリオごとの登場可否は自動で決まる
- **一度に全部を要求しない**。後読みは同時4枚まで＋1枚60秒上限（`DEFERRED_LOAD_CONCURRENCY` / `DEFERRED_LOAD_TIMEOUT_MS`）。`ASSETS.img` は Proxy で、描画側が未ロードのキーに触れた瞬間そのアセットをキューの最優先へ引き上げる（先読み順の決め打ちに頼らない）
- **施設・城グラフィックには未ロード時のフォールバック描画がある**（仮のベクター図形＝白い箱）。読み込みが遅いとこれが長時間表示され「画像が壊れている」ように見える。アイコンの不具合を調べるときは、primary が生きていると再現しないので `ASSETS.img` から該当キーを消してフォールバック経路を直接確かめること
- **スマホの「音割れ」は音量ではなく計算の遅れを先に疑う**（2026-12-30。最大0.76で上限には届いていなかった）。残響が音の重さの約7割なので、スマホ（`LITE`）だけ残響を短くし、`GAMEKIT_AUDIO_OPTIONS` で出口に余裕を持たせる。検査は `node scripts/verify-sengoku-mobile-audio.mjs`（--inject あり）
- **曲は「主題＋編成＋太鼓」の表 `SONGS` から組み立てる**（大河ドラマ風の合奏。音源ファイルは無い）。合奏音・太鼓・勝鬨の声は初回に作るので、`warm()` が奏者ひとりぶんずつ区切って用意し（一度に作ると画面が0.1秒単位で止まる）、`BGM.ready` まで曲の頭を待つ。検査も `ready` を待ってから測る。**音の大きさは画面の側で測らない**——画面が何秒か固まると、鳴り終わってから測り始めて「無音」と誤報する（勝鬨の検査がときどき落ちた原因。2026-12-29）。検査11は音の側の糸（AudioWorklet）で先に録り始めてから鳴らす
- **海の波（`sengoku-map-gl.js` の `drawWaves`）と船路・船（`bake-sengoku-network.mjs` の `SEA`。北前船の西廻り航路と同じ道すじ＝松前〜下関〜瀬戸内〜大坂。2026-12-26 深澤指示。元の絵は関門海峡が陸でつながっているので `bake-sengoku-map.mjs` の `CUTS` で開けてある（厳島を島として切り離す水道も同じ所）。塞がると**陸には触れないまま九州を一周する**ので、焼くときと検査10の両方で遠回りを見張る）**は「動きを減らす」で止まる。航路の湊を変えたら焼き直す（陸を通ると検査10が落ちる）
- **出陣は確定した瞬間に兵が城を出て、`state.marching` の駒が街道を進む**（`sengoku-march.js`。着いてから戦の方式を選ぶ）。敵城の迎撃（`sallies`）は、打って出た瞬間に城の兵から引き、`settleSallies()` か `applyInterceptResult()` で必ず戻す（忘れると例外も出ずに兵が消える。検査12が総数を数える）。道中の野戦 `ctx.intercept` と一揆 `ctx.uprising` は**城の持ち主を変えない**ので `applyBattleResult` の先頭で分ける。行軍中の武将は `generalsInTransit()` に入れる（入れないと所属の後始末が浪人にする）
- **一揆は自家の城だけ `state.uprisings` に駒として出す**（民忠35未満。`_maybeUprise`→`_askUprising`）。他家は従来どおり数値だけ。**風聞・道普請・家臣の願いは `sengoku-tales.js`**（`state.rumors` / `province.road` / `state.wishes`。無くても動くので古いセーブも読める）。合戦の結果を増やしたら `SengokuTales.afterBattle` も呼ぶ
- **囲炉裏ばなし（家臣が考えを持ち寄る）は `sengoku-hearth.js`**（`state.hearth` 今月の札／`hearthJobs` 進行中／`hearthRec` 当たり外れ）。札の種類は `KIND` に足すだけで、条件・費用・当たり・外れ・記録まで検査15が全種類を通す。窓の用語や進め方は既存の戦国ゲームに似せない（2026-12-26 深澤指示）。`W`・`H` は本体が後で決めるので、別ファイルの先頭で使わない（読み込み時に落ちる）
- **特産品と産地は `sengoku-bounty.js` の `GOODS`**（1行1品。`SPECIALTY_PRODUCTS` へ起動時に載るので、収入・交易にも自動で出る）。産地の x,y は**実際に描いた城の札の画素を避けて**置いた値。足すときは海・札・ほかの産地との重なりを検査16で見る。段階は `province.craft`（0〜3。無い古い保存は0）
- **合戦の計略は `sengoku-keiryaku.js`**（状態は `scene.kei` だけ。セーブに入らない）。城攻めの謀略（`_siegeAttackPloys`）とは別物。`BattleScene` は `changeScene` で入り直すと盤が作り直されるので、検査で同じ場面へ戻らない。状態異常は敵の番の最初に1減るので、自軍がかけるときは2、敵がかけるときは1にする（同じ値だと片方は効く前に消え、例外も出ない）。検査17
- **豊作・飢饉と天災（地震・噴火・洪水・台風・大雪・干ばつ）は `sengoku-omen.js`**（`state.omens`、城ごとの `dike`/`granary`/`brace`）。敵味方の別なく降りかかる。火山の位置は `bake-sengoku-network.mjs` の `peaks`。備えの札は囲炉裏ばなしの `KIND` へ足してある。台風は `south()`（南に外海が開けた海辺）から北東へ、大雪は `YUKI`（雪国の国名）、干ばつは川から遠い城だけ。地図の印は記号でなく、地面の肌（`skin`）・渦の雲（`cloud`）・地吹雪で見せる。名は `drawTitles` で名札より後に描く
- **出来事の絵（`omen-*.webp`）は `python3 scripts/bake-sengoku-omen.py [名前]` で焼く**（合戦場の写実画に、雪・雨・濁流・ひび割れなどを重ねる。噴火だけ先に `bake-sengoku-volcano.py`＝Blender で山と噴煙を焼き `VOLCANO=` で渡す）。**模型を並べた絵や人形へ戻さない**——「漫画っぽい」（2026-12-28 深澤指摘）
- **産地の絵は `node scripts/bake-sengoku-scenes.mjs [名前]` で焼く**（立体を影つきで重ねる。GPUが要る。`--quick` で試し焼き）。**Canvas に図形を塗り重ねた絵へ戻さない**——写実の地図の上で「漫画っぽい」（2026-12-26 深澤指摘）。焼き直したら `sengoku-bounty.js` の `scene()` の `?v=` を上げる
- **描く・釦を並べる関数の中で `srand(st)` を引かない**。毎フレーム呼ばれるので、数字が動き続け、保存する乱数の並びまで進む（交易の利益。2026-12-30）。ターンごとに1度決めて覚える
- **家紋は `node scripts/bake-sengoku-kamon.mjs [紋]` で図形から焼き、`sengoku.html` の `BAKED_KAMON`（紋 → 使う家）に載せる**。生成画像の家紋は実物と違うものが多かった（2026-12-30 に約60家を直した。根拠は「武家家伝」の戦国期の紋）。足すときは必ず実際の紋と見比べる。美濃は1534年だけ土岐家なので、`kamonId()` が名乗りで桔梗と二頭立波を替える
- **MapScene に関数を足す前に同名が無いか探す**。class は後の定義が黙って勝つ（`_drawMarch` は出陣の設定画面で既に使われていて、行軍の描画がそちらを上書きした。2026-12-26）

## 戦国風雲記の武装勢力と棟梁

武装勢力（`NAVAL_FORCES` / `NINJA_GROUPS` / `KOKUJIN_FORCES` / `RELIGIOUS_FORCES`、計64）は
全勢力が `leader`（武将ID）を持ち、施設パネル右下に棟梁のグラフィックを表示する。
割り当ての正本は `applyArmedForceLeaders()`（追加勢力が出揃った後に実行すること）。

- **人物の選定方針**: 年代込みで実在を確認できた人物のみ実名登録。確認できない勢力は役職名のみの頭領とする
  （例: 戸隠衆頭領・塩飽衆年寄・彌彦神社大宮司）。既に大名当主になっている武将を頭領に充てないこと
- **肖像**: `buildPortraitSlots()` は `DATA.generals` 全員に連番でアトラス枠を配るため、実画像の無い武将は
  `noAtlas:true` を付けて対象外にする（付け忘れると無関係な顔・空セルが写る）。
  代わりに `portraitKind`（`ninja`/`monk`/`shinto`/`naval`/`kokujin`）で `drawProceduralPortrait()` の手描き風肖像に落ちる
- **マーカーと勢力の対応はID照合**。マーカーIDは `<勢力ID>_marker` / `_pirates` / `_ninja_marker` の規約。
  名前一致に頼ると勢力名の改称で対応が無言で切れる（軒猿→軒猿衆の改称で実際に切れていた）

## 太平風雲記の必須チェック（taihei.html / assets/taihei/ を触ったら必ず実行）

```bash
node scripts/verify-taihei-boot.mjs            # 実クリックで開始→内政→月送り／札／国の位置／合戦／効果音／保存／かんたん・名将録／手ほどき・計略・短編・実績／映像／390px／全時代（75項目・約40秒）
node scripts/verify-taihei-boot.mjs --inject   # 故障を16種仕込んで、狙った検査が ✗ になることを確認
node scripts/verify-taihei-balance.mjs         # 最終年まで進めて停止・膠着・一強がないか
python3 scripts/build-taihei-map.py --cache <作業フォルダ>  # 地図の作り直し（標高を取得・約80秒）→ gen-taihei-provinces.mjs → gen-taihei-embed.mjs の順に続ける
node scripts/gen-taihei-og.mjs                 # 画面を変えたら共有用の画像を撮り直し、目で見る
```

- 中身は `assets/taihei/js/`（data＝データ／rules＝規則／battle＝合戦／map＝全国地図／sfx＝効果音／app＝画面と進行）。変えたら `taihei.html` の `?v=` を上げる（sw.js は cache-first）
- **地図画像・国の形・国の札の位置は同じスクリプトから出る**。画像だけ差し替えると札が海に落ちる（例外は出ない）。配色は戦国風雲記の全国地図に合わせてある
- **描画の例外は `MapView.errors` / `BattleView.errors` に溜まる**（ループは止まらない）。`pageerror` だけ見る検査は素通りする
- **効果音は音声ファイルを使わずその場で合成**。つなぎ間違えても無音になるだけなので、足したら `SOUNDS` と、必要なら `GAIN`（大きさの釣り合い）に入れる。検査が全部を書き出して大きさを見る
- **表の検索に利用者の保存データをそのまま使わない**。`FACILITIES['constructor']` は真になり、壊れた保存で起動ごと落ちた。`migrateState()` で表の prototype を外している
- **標準は「かんたん」（`prefs.simple`・`st.simple`）**。命令は 育てる／兵を集める／兵を移す／攻める の4つで、恩賞・治安・普請・朝廷は `stewardTurn()`・`grow()` が片づける。設定で「くわしい」に切り替わる。命令や札を足すときは両方の表示を確かめる
- **名将録（`gamekit:taihei:meisho`）は周回をまたいで残る**。`MEISHO` の並びは変えてよいが id は消さない。読むときは必ず `App.heroes()` を通す（知らない id を捨てる）
- **出来事の映像は動画ファイルではない**（`js/movie.js`。絵を材料に30秒ぶんをその場で描く）。`drawFrame(g, W, H, t)` は時刻だけで絵が決まる作りを崩さない（検査と書き出しが同じ関数を使う）
- **計略は `PLANS`（出陣前に選ぶ）と `BT.tactics`（盤の上）で同じ id**。勝ち目への効きは `planMul()`、盤の効きは `BattleModel.tactic()`。**規則や難しさを変えたら `node scripts/gen-taihei-short-goals.mjs` で短編の目標を測り直す**（手で決めた目標は「初月で達成」か「届かない」に偏った）
- 静的サーバーを書くときは `.css` の MIME を必ず返す（無いとスタイルが丸ごと拒否され、白い画面を撮ってしまう）

## 源平争乱記の必須チェック（genpei.html / assets/genpei/ を触ったら必ず実行）

```bash
node scripts/verify-genpei-boot.mjs     # 起動→地図→内政→合戦の規則
node scripts/verify-genpei-plus.mjs     # 絵巻15本・効果音の実音・一騎打ち・敵の番・地図の色・恩賞と因縁・手引きと字の大きさ・盤面の絵・得意技（約100秒。--only=組名／--inject で故障注入37種、--part=1/4、--fault=名前の一部）
node scripts/verify-genpei-balance.mjs  # 長期進行
node scripts/verify-genpei-kyoten.mjs   # 拠点の位置
```

- 部品は `assets/genpei/js/`（gfx＝描画／field＝合戦の盤面／sfx＝音／movies＝絵巻／duel＝一騎打ち／saga＝因縁と成長／onshou＝恩賞と所領／waza＝得意技）。変えたら `?v=` を上げる。素材の出どころは `assets/genpei/README.md`
- **キャンバスの画素数は画面で変わる（1〜2倍）**。座標は必ず `W`・`H`（1440×810）で考え、`canvas.width` を使わない（等倍の検査だけでは気づかない。検査は2倍の画面で押す）
- **合戦の絵は規則の地形（`b.terrain`）から描く**。地形を足したら `field.js` の `K`（高精細）と `gfx.js` の `LOOK`（素材や WebGL2 が無いときの代わり）の両方に足す。素材（`assets/genpei/field/`）は `scripts/genpei-media/bake-field.py` で焼く
- **敵の番は `_beginEnemy`（ひと隊ずつ見せる）→ `_endRound`（締め）**。`_endRound` は同期のまま保つ（検査が直接呼ぶ）
- **討たれた将は `state.fallen`、捕らわれた将は `state.absent`**。将を選ぶときは必ず `genAvailable()` を通す。当主は討てない（`isLord`）
- **将の所属は `g.faction` ではなく `SAGA.side(state, g)`**（恩に報いて移る将がいる）。能力は `Battle.stat` か `SAGA.stat` を通す（成長ぶんが乗る）。遺児は `GENERALS` に居るが、父兄が一騎打ちで討たれるまで `genAvailable()` が偽
- **所領は `band.fiefs`（`shinon` は先頭の写し）**。武士団の主を変えるときは `ONSHOU.leave()` を必ず通す（通さないと、背いた団の土地が主に残る）
- **得意技は `waza.js` の `LIST`（将の id → 型と名）**。将を足したら必ず1行足す。規則は敵味方で同じ `WAZA.cast()` を通し、`BattleScene._cutIn` は計算が済んだ結果を見せるだけ。効き目の長さは `until()`（城方の番は合の終わりなので1合先まで）
- 一騎打ちの強さを変えたら `--only=duel` で勝率を見る（最初の版は、正しく読んでも21%しか勝てなかった）
- 声の表記「VOICEVOX:青山龍星」は利用条件なので消さない

## 幕末風雲記の必須チェック（bakumatsu.html / assets/bakumatsu/ / bakumatsu.css / bakumatsu-character-*.js を触ったら必ず実行）

```bash
node scripts/verify-bakumatsu-map.mjs    # 拠点62件が自分の国の陸にあるか・街道が海を渡らないか・押した拠点が選ばれるか（約10秒。--inject で故障注入7種）
node scripts/verify-bakumatsu-plus.mjs   # 侵入可否・自動対戦・全局の模擬・保存・絵巻29本・全命令が釦から押せるか・合戦の札の重なり・題字から結末まで・音・志士編（つぎの一手だけで完走・斬り合い）（約60秒。--only=組名／--inject で故障注入30種、--fault=名前の一部）
node --test bakumatsu-battle.test.cjs bakumatsu-character.test.cjs   # 志士編の規則
node scripts/playtest-fuzz.mjs bakumatsu.html --seconds 10           # 無作為入力（--seed を変えて複数回）
```

- 2026-12-27 に藩主編を作り直した。中身は `assets/bakumatsu/js/`、役割と素材の出どころは `assets/bakumatsu/README.md`。
  直下の `game.js`・`bakumatsu-guide.js` は旧版で、もう読み込んでいない
- **画面の見た目と配置は戦国風雲記にそろえてある**（2026-12-27 深澤指示。紺黒＋金、左の命令 → 窓、右下に拠点の札、合戦は四隅の札＋下に采配）。
  色は `bakumatsu.css` 先頭の変数だけを直す。命令を足したら、左の釦か `desk.js` の `WIN` のどれかに必ず載せる（載せ忘れると例外も出ずに命じられない。検査が全命令を見る）
- **幕府と54藩・62拠点。どの藩でも遊べる**（2026-12-27 深澤指示で29家・37拠点から増やした）。藩を足す手順は `assets/bakumatsu/README.md`「藩を足す」。
  `REGIONS`（選ぶ画面）に載せ忘れると、例外も出ずに選べない藩ができる（検査が見る）。拠点を足すと古い記録には載っていないので、`parse()` で補う
- **侵入の可否は `fields.js` の `TERRAIN[記号].pass` が唯一の正本**（open 入れる／breakable 壊せば入れる／blocked 入れない）。
  進入判定（`K.canEnter`）・枠の色（`PASS_STROKE`）・凡例・マスの説明が、全部ここを見る。別の表を作らない
- **藩の状態 `S` を変えるのは `rules.js`・`rules-plus.js` だけ**。読み込みは必ず `R.parse()` を通す（旧版 `bakumatsu-fuunki-map-v1` も読める）。
  項目を足したら `parse()` にも足す——忘れると例外も出ずに、再開したときだけ消える（検査が往復で比べる）
- **地図は太平風雲記と共用**（`assets/taihei/map/`）。向こうを焼き直したら、こちらの地図の検査も回す。
  道が海をまたぐときは `EDGES` の4つめ（曲げ方）で直す（2026-12-27: 鶴岡–新潟が海の上を通っていた）
- **絵巻は `movies.js` の `READY`、語りの表記は `NARRATED`**。動画を足す・語りを入れたら一覧も直す（一覧に無いものは取りに行かない＝404を出さない）。
  語りは VOICEVOX:青山龍星。**表記は利用条件なので消さない**。動画を差し替えたら `movies.js` の `V` を上げる。読みは漢字のまま渡し、間違えた語だけ `READ` に載せる
- **志士編の主人公は11人**（`bakumatsu-character-data.js` の `heroes`。`at` は年代ごとの居場所と身分、`absent` は選べない年代と理由、`lost` は史実では没後＝「もし生きていたら」と画面に出す）。
  人物を足すと古い記録の人数が合わなくなるので、`validate()` が足りない主人公を補う。山本八重は1868年だけ（それより前は十代。子どもを戦わせない）
- **志士編の「つぎの一手」は `E.advice()`**。`command` はそのまま `E.act()` へ渡せる。命令・条件・費用を変えたら、案内だけで大願まで届くか（単体試験＝全主人公×全年代、`--only=charaguide`＝実画面のボタンだけ）を必ず見る。
  案内が実行できない命令を出しても例外は出ず、同じ札が出続けるだけになる
- **斬り合いの規則は `bakumatsu-duel.js`、絵は `bakumatsu-duel-view.js`**（手＝斬る＞突く＞受け流す＞斬る、見切る、奥義）。人物の型は `assets/bakumatsu/duel/{me,foe}.webp`（1型1010×700・横4つ。`python3 scripts/bakumatsu-media/duel-fighters.py`）。
  着物の色は `heroes[].robe` で塗り替える。血は描かない。**暦は1970年より前なので、日数を数えると負になる**——「まだ無い」を0で表すと夜の襲撃が永久に起きなかった（2026-12-27。例外は出ない）
- **二本松少年隊・白虎隊を、戦わせる隊に入れない・絵にしない**（会津の隊は朱雀隊。検査が見張る）
- 題字の `start-dialog` は、対局が無いのに閉じると自分で開き直す。検査で合戦だけを開くときは先に `BAKU.app.S` を入れる（入れないと題字を撮る）
- **`MutationObserver` の中で、観測している DOM を書き換えるときは「変わるときだけ」書く**。
  `bakumatsu-guide.js` は `body` の子孫を観測する `MutationObserver(u)` の中で `textContent = …` / `innerHTML = …` を
  毎回代入していた。**同じ値の代入でも子ノードは置き換わり、変更として通知される**ので、`u` が自分を呼び直し続け、
  「戦の準備」ボタンや開戦ダイアログが出た瞬間にページが**例外もエラーも出さず永久に固まる**
  （`playtest-fuzz` の無作為入力で発見。Space 連打で再現。2026-10-20）。タイトルも地図も無事に出るので起動検査は素通りする。
  代入前に現在値と比べる（`if (el.textContent !== next) el.textContent = next`）。

## トップページ（index.html）の必須チェック — 2026-11 刷新

```bash
node scripts/verify-portal.mjs            # 起動・リンク・ジャンル・カタログ（検索/並べ替え）・サイト内検索・メニュー・日英・保存データ・はみ出し（32項目）
node scripts/verify-portal.mjs --inject   # 故障注入5種（上書き層が背景色を変える／ジャンル無視／Escが効かない／既存キーの上書き／処理を onmouseover 属性に書く）
node scripts/gen-catalog-meta.mjs         # ゲームを足したら公開日を再生成（git 履歴から。--check で欠落だけ見る）
python3 scripts/gen-top-thumbs.py         # カードに画像を足したら軽量版（assets/thumbs/）を作って参照を差し替える
```

- **配色はトップ従来の白地＋オレンジのまま**。2026-11-14 に一度ダークネイビー×ブルー/シアンへ変えたが、
  深澤の判断で戻した（「いかにもAIが作った色合い」）。`assets/css/portal.css` は追加部品の**レイアウトだけ**を持ち、
  色は main.css のトークン（`--bg`/`--orange` 等）を使う——**ここで基調色を定義しない**（`verify-portal` が白地を検査）。機能は `assets/js/portal.js`。
  **app.js（465KB）には足さない**——既存DOMを読むだけにして、作品情報は index.html のカードを正本にする
- **ダッシュボードの「テーマ色」は `:root` へ inline で `--bg`/`--line` 等を書く**。トップの基調色を変えるなら、
  CSSだけでなくこの THEMES（app.js）も直さないと、保存済みテーマの人だけ元の色に戻る（例外は出ない）
- **ゲームカードには必ず `data-category` を付け、そのジャンルの絞り込みボタンを置く**。無いカードは
  ジャンルを選ぶと二度と出ない（`typing_dojo`・`kotonoha`・`notebook` で実際にそうなっていた）
- **新着順の日付は `data/catalog-meta.json`（git 履歴から生成）だけ**。手で書かない。**浅いクローンでは生成を拒否する**
  （全部がクローンした日になる）。`git fetch --filter=blob:none --unshallow origin main` で直る
- **人気順・アクセスランキングは作らない**（元データが無い。解析は未導入＝`docs/portal-redesign/03-analytics.md`）。
  訪問数カードは2026-11-19（PR #440）から**サイト全体の集計**（Cloudflare Worker の Durable Object）。
  以前は「この端末の回数のみ」だったが、この変更で全訪問者分を数えるようになった（`tests/site-visits.test.mjs`）
- サムネは原画を直接使わず `assets/thumbs/` の軽量版（原画はゲームが原寸前提で使うので縮めない）

## Service Worker（sw.js）の必須チェック — 全ページの通信に効く

```bash
node scripts/verify-service-worker.mjs   # 別オリジンの素通し／拒否の投げっぱなし／事前キャッシュのスコープ（11項目）
```

- **SWはスコープ内のページが出す全てのGETを横取りする。別オリジンにも及ぶ**。
  何もしなければ「ページ → SW → ネットワーク」の中継が1段増えるだけだが、
  **その中で起きた失敗はページ側には理由の消えた `TypeError: Failed to fetch` としてしか届かない**
  （HTTPの状態もCSP違反も、どのホストで切れたのかも一切残らない）。
  2026-09-02、ZERO-1 Mobile が huggingface.co から2.5GBのモデルを取る途中でこれを踏み、
  画面には「Failed to fetch」の一行しか残らなかった。**別オリジンは `respondWith` を呼ばずに素通しする**
- **`respondWith` に渡した約束を拒否で終わらせない**。Cache Storage は端末によって
  （容量枯渇・シークレットタブ・破損）使えず `caches.match` 自体が落ちる。落ちたら
  ページには原因の消えた Failed to fetch だけが返る
- **事前キャッシュのパスは必ず相対で書く**。このサイトは `…github.io/main/` 配下にあり、
  `/index.html` はスコープ外のオリジン直下を指す。`addAll` の失敗は握り潰しているので
  **例外もエラーも出ず、事前キャッシュが空のままオフライン表示が無言で効かなくなる**
- 検査はブラウザ無しで走る（node:vm に偽の `self`/`caches`/`fetch` を渡してSWを実行し、
  合成した fetch イベントを流す）。**「origin という文字が在るか」の静的検査にしないこと**——
  周りを壊すと素通りする
- **`main.css` 等の共通CSSは cache-first 経路**。中身を変えても再訪者のキャッシュがそのまま
  返るため、**例外もエラーも出ずにCSSの変更だけが反映されない**。読み込み側の `?v=` クエリ
  （バージョン番号）を上げてキャッシュキーを変えること。忘れやすいのは「HTMLは変えたがCSSだけ
  触った」回（2026-09-26、トップページ改修で実際に踏んだ）

## リーガルチェッカー（法令コーパス）の必須チェック（legal/ ・ legal-checker・scripts/legal-*.mjs を触ったら必ず実行）

```bash
node scripts/verify-legal-knowledge.mjs          # 知識内の引用【法令名 条｜語】を実条文へ照合／コーパス鮮度／走査器の自己検査／エージェント定義の整合
node scripts/verify-legal-knowledge.mjs --inject # 故障を仕込んで ✗ が出ることを確認（偽の緑の防止）
node scripts/legal-lookup.mjs 著作権法 32        # 条文を引く（--search 語 / --toc / --list）
node scripts/legal-scan.mjs [--only mark,external-send] [--changed]  # リポジトリを法務の目で走査（候補の列挙）
node scripts/legal-corpus.mjs --status | --check-online | --fetch | --amendments | --diff <slug>
```

- **法律知識は記憶で書くと黙って古くなる**（例外もエラーも出ない）。2026-10-13 に取得した現行条文は、六法のうち5法が直近数か月に改正済みで、
  個情法の課徴金（2028-07-16施行予定）・刑訴の電磁的記録提供命令・刑法の拘禁刑など、学習時点より新しい内容を含んでいた。
  **条文は `legal-lookup` で引いてから書く**。知識ファイルの引用は `【法令名 条番号｜キーワード】` の記法で書き、検査が実条文と照合する（初回で私のノートの誤り5件を検出）
- **コーパスは取得物＝手で直さない**（sha256 を MANIFEST と照合）。**sha256 は改行を LF に正規化して比べる**（このPCは `autocrlf=true` で、ブランチ切替の瞬間に JSON が CRLF になり、生バイト比較だと**全30法令が偽の赤**になった。検査の故障注入に「CRLF でも通る」陽性対照を持つ）。`legal/corpus/` は `.claudeignore` 対象なので **Read しない**（4MB超）。引く道具は lookup
- **施行日を過ぎた改正が未取込なら検査が落ちる**（30日超は✗、以内は△）。`--fetch` で更新→`--amendments` でダイジェスト再生成→検査。**引用した条が改正対象なら△で日付が出る**
- **取得の失敗は黙って成功にしない**: `--check-online` は確認できなかった法令が1つでもあれば非0で終わり成功メッセージを出さない。`--amendments` は1法令でも失敗したら既存の AMENDMENTS を上書きしない（欠けた法令の改正警告が黙って消えるため）。鮮度は**法令ごとの `fetched_at`** で見る（`--fetch --only` の部分取得で全体の日付が新しくなり、古い法令を隠すのを防ぐ）。いずれも偽の取得関数での自己検査と、実装を壊して検出されることの確認済み（2026-10-13 Codexレビュー指摘）
- **判例は一次データを取得できないので記憶ベース**。報告に使う前に裁判所HP等で原典確認し、未確認は「要原典確認」を付す。ToS・ガイドライン・告示は検査時点の原文を WebFetch で確認し URL と取得日を残す
- **標章の登録有無・区分は J-PlatPat（人手）**。台帳（`legal/knowledge/data/third-party-marks.json`）は confidence を high（著名）/ verify（要確認）の2値に限り、**登録番号・登録の有無を断定する欄を持たない**（検査が見張る）
- **改称は title だけで終わらせない**: `zelda_like.html`・`gradius-1.html` は title/og を改称済みなのにファイル名/URL に旧名が残った。`legal-scan.mjs --only mark` で URL・description・カタログまで見る
- **実装と公開文面の整合**（プライバシーポリシーの AI事業者・外部送信先・解析の有無）は `privacy-consistency`／`external-send` で見る。ズレは規約違反でなく「虚偽の表示」になる
- **台帳（`legal/knowledge/08-this-repo-ledger.md`）は監査のたびに日付つきで追記**（上書きしない）。同じ論点を洗い直さない
- **AIモデルは一覧に載せる前にライセンス確認**（`data/ai-model-licenses.json`・confirmed は一次情報＋日付＋URLが要る）。2026-10-13 時点で Qwen2.5-3B は**非商用限定**（収益化したら外す）
- 走査器は**候補の列挙で判定ではない**。誤検知を減らす設計（コメント・CSPの空白化、ASCII語の語境界、風/ライク併記の検出）で、自己検査が誤検知の再発も見張る
- **検査の自己検査も故障注入で確かめる**: 走査器の自己検査が「分類（Google Fonts・MIT・Qwen非商用）まで」見ていなかったため、台帳を空にしても素通りした（修正済み）。「検出した」でなく「正しく分類した」まで確認する
- 範囲外（税務・社保・登記・権利化）は「範囲外」と書いて回す。**AIは弁護士ではない**（弁護士法72条）

## ZERO-1 Mobile とエアタッチの必須チェック（zero-1-mobile.html / assets/js/gesture-pointer.js を触ったら必ず実行）

```bash
node scripts/verify-zero1-mobile.mjs      # 端末判定→モデル選び→起動失敗の手掛かり→会話→体裁→速さ→PWA→GPU切断→端末内ツール→サイト知識→嘘を減らす層・GPU上限・案内モード・会話の自動要約（232項目）
node scripts/verify-gesture-pointer.mjs   # エアタッチ: 手ぶれ取り→押下判定→タップ/スワイプ/ドラッグ→カメラ入切→調整・静止クリック・右クリック（84項目）
node scripts/verify-service-worker.mjs    # 通信を横取りするSWがモデル取得を壊していないか（上記）
```

**起動の失敗は「理由が残るか」まで作り込む**。スマホには開発者ツールが無く、
`TypeError: Failed to fetch` はブラウザが理由を伏せる仕様なので、ページ側で足さないと誰も辿り着けない。

- **2.5GBを落とし始める前に、行き先へ届くかを小さいファイルで確かめる**（`preflight()`）。
  重みは huggingface.co、実行用WebAssemblyは raw.githubusercontent.com と**別のサーバ**で、
  片方だけ塞がれていることがある。ここで独自ヘッダ（`Range` 等）を足さないこと——
  CORSの事前問い合わせ（OPTIONS）が起きて、**実際には届くのに「届かない」と誤報告する**
- **通信で切れたときだけ、続きからやり直す**（`createEngine()`・最大3回）。WebLLMは取得した
  かたまりを1つずつ Cache Storage に入れるので、切れても落とした分は残り呼び直せば続きから進む。
  逆に**端末側の理由（シェーダーのコンパイル失敗など）でやり直すのは時間を捨てるだけ**なので、
  `isNetworkFailure()` に当たるものだけを対象にする
- **失敗パネルには「配信経路（Service Workerの有無）」も出す**。古いSWは直しても端末に残り、
  直したはずの不具合がそのまま再現する。何が仲介しているか分からないと、直ったかどうかも判別できない。
  ページを開いた時点で `registration.update()` を呼び、入れ替わりを促す
- **モデルは画面とは別の糸（Web Worker `assets/js/zero1-worker.js`）で動かす**。同じ糸でやると
  取得〜WebAssemblyのコンパイル〜GPUへの転送のあいだ（スマホでは数分）**画面がまるごと固まり、
  進捗も再描画されない**。「0%のまま動かない」に見えるうえ、進んでいるのか止まっているのかも
  分からなくなる（2026-09-03 深澤報告。画面の一部だけが描き変わる崩れ方をしていた）。
  版は importmap と worker の2か所にあるので検査#51が突き合わせ、
  CSPが `worker-src` を締めていないかを検査#52が見る（締めると**worker は例外も出さずに黙る**）
- **スマホでは、読み込み中に画面が消えるだけでGPUとの接続が切れる**。モデルは載り終わって
  いるのに、**最初の返事の瞬間**に露見する（2026-09-03 深澤報告:
  `AbortError: ... 'mapAsync' on 'GPUBuffer': A valid external Instance reference no longer exists`）。
  利用者からは「起動はしたのに答えない」に見える。①読み込み中は Screen Wake Lock で画面を
  消させない ②切れたら**黙って載せ直して答え直す**（モデルは端末に残っているので数秒で戻る。
  ここで諦めるのが一番もったいない）。ただし `isDeviceLost()` は通信・シェーダーの失敗と
  取り違えないこと——広げると、直しようのない失敗まで何度も載せ直すことになる
- **GPU切断は1つの文言では来ない**。2026-09-03 の2件目は起動成功（1分01秒）後の最初の質問で
  `Error: Unable to find a compatible GPU.` が**英語のまま**出た。中身は同じ切断（切れたGPUを
  取り直そうとした WebLLM が `requestAdapter()` から null を受け取った）なのに判定に入っておらず、
  **載せ直しが一度も走らないまま打つ手の無い英文だけが残った**。広げてよい足場は
  「`isDeviceLost()` を見るのは `send()` だけ＝起動に成功した後だけ」——WebGPU に本当に非対応な
  端末はここへ到達しない（起動の段で止まる）ので「GPUが見つからない」を切断として扱ってよい。
  **起動時の再試行（`isNetworkFailure()`）は広げない**
- **切れた直後は `requestAdapter()` が null を返し続ける**。待たずに載せ直すと同じ失敗をするだけで、
  利用者には1回も直った様子が見えない。`waitForAdapter()` で戻るのを待ってから載せ直す
  （上限15秒。**待ち続けない**）。戻らないときに見せるのは日本語の次の一手だけにし、
  自分で投げる例外に英文を混ぜない（判定の目印は `name` に持たせれば通る）
- **切れたことに「最初の質問の瞬間」まで気づかないと「起動はしたのに答えない」に見える**。
  ①載せ終わった直後にアダプタを確かめる ②画面が戻ったときにも確かめ、切れていれば
  **聞かれる前に**黙って載せ直す。ただし載せ直し中に送信されると `state.engine` が空で
  **押しても何も起きない**（例外もエラーも出ない）ので、送信側がその約束を待てるようにする
- **画面を消させないのは読み込み中だけでは足りない**。長い返答を書いている最中に画面が消えても
  同じようにGPUの資源が手放される。生成中も wake lock を取る
- **戻らないGPUは行き止まりにしない**。Androidでは `requestAdapter()` が待っても戻らないことがあり、
  そのとき効くのはページの読み込み直しだけ——だが**「再読み込みしてください」と文字で頼むのは
  手順の丸投げ**で、しかも聞きかけの質問が消える。押せるボタンを置き、質問を sessionStorage で
  持ち越し、読み込み直したら**起動ボタンも押させずに**続きから起動して投げ直す（モデルは端末に
  残っているので数秒）。**覚書は読んだ時点で消す**——消さないと、起動のたびに同じ質問を投げ直して
  同じ失敗を繰り返す輪に入り、利用者には止められない
- **worker は「作れても動かない」**。読み込みに失敗しても例外を投げず**ただ黙る**ので、
  仕事を渡した側は返事を待ち続けて**0%のまま永久に止まる**（2026-09-03、経過時計だけが
  動いて進捗が1度も出ない形で再現）。**worker 自身に「動き出した」と言わせ**（`{zero1:'ready'}`）、
  合図が来なければ画面と同じ糸へ落とす。worker 側は `unhandledrejection` も拾って理由を送る
- **待ち続けるのが一番いけない**。WebLLM の読み込みには時間切れが無く、取得先が黙る・糸が死ぬ・
  メモリが尽きる、のどれでも**例外も出ないまま0%で永久に待つ**。`stallGuard()` で
  「進捗が◯秒出ていない」を失敗に変える（初回90秒／以降240秒。`window.__ZERO1_TIMEOUTS` で
  検査から短くできる）。**実時間で待つ検査は、遅いだけで落ちる**ので必ず差し替え口を用意する
- **経過時計には「いまどの段階か」を添える**。画面写真1枚で止まった場所が分かるようになり、
  文字で聞き返す往復が消える
- **「糸が壊れた」と「モデルが失敗した」を混同しない**。モデル側の失敗で画面と同じ糸へ落とすと、
  同じ失敗を2回やって二度手間になり、しかも次からずっと固まる経路へ落ちる。
  落とすのは worker の `error` が上がったときだけ（検査#40が捕まえた実際のバグ）
- **進捗と一緒に経過時間を毎秒出す**。`0%` だけでは固まりと進行中を区別できない。
  時計が動いていること自体が「画面の糸が空いている」証拠にもなる（検査#46）
- **`fetch` には既定の制限時間が無い**。相手が接続だけ受けて何も返さないと**永遠に待って
  0%のまま止まる**（例外も出ない）。取得先の確認には必ず `AbortSignal.timeout` を渡す（検査#47〜48）
- **空き容量（保存できるか）とメモリ（動かせるか）は別の話**。メモリが足りないモデルは、
  取得は最後まで進むのにGPUへ載せる段で固まる——例外が出ないので「進まない」としか見えない。
  一覧と選択後の両方で警告する。ただし**止めはしない**（推測で妨げない・検査#49〜50）
- **検査は合成のライブラリを差し込んで通しで確かめる**（`window.__ZERO1_WEBLLM`）。
  エアタッチの `__AIRTOUCH_SOURCE_FACTORY` と同じ考え方で、CDNもGPUも無いヘッドレスで
  「届かない」「途中で切れる」「やり直して起動する」を実際に通す。
  **純粋関数だけを叩く検査にしないこと**（画面がそれを使っていなければ意味がない）

**起動できた後にも、例外もエラーも出ない不便がある**（2026-09-03 ブラッシュアップ）。

- **待つ以外の選択肢を必ず1つ置く**。0.5〜3B級は的外れな長文を書き始めることがあり、
  `max_tokens` を出し切るまで数十秒かかる。その間ずっとGPUが回るので電池にも効く。
  生成中は送信ボタンを「■ 止める」に変え、`engine.interruptGenerate()` を呼びつつ
  **受け取る側でもループを抜ける**（版によっては効かない・効く前に次のかたまりが届く）。
  それまでに書けた分は捨てない——捨てると「止める＝やり直し」になり、結局みんな待つ
- **2回目以降に「初回だけダウンロードします」と言わない**。Cache Storage を見て
  保存済みかを判定し、バッジ・起動ボタン・説明文の3か所を出し分ける。**保存済みなら
  空き容量・メモリの警告は出さない**（すでに端末にあるものへ「空きが足りません」と
  出して起動を止めるのは端的に誤り）。判定は名前の完全一致に頼らず 'webllm' の部分一致で
  拾う（キャッシュ名は版で変わる）。**取れなくても画面を止めない**——Cache Storage は
  シークレットタブ・容量枯渇・破損で `caches.keys()` ごと落ちる
- **消す口を画面に置く**。2.5GB を消す手段がどこにも無く、容量を空けたい人は
  ブラウザ設定でサイトデータを全消しするしかなかった（会話も設定も一緒に消える）。
  設定ボタン自体も、チャット開始後にしか出ていなかった＝起動できない人には一生届かない
- **モデルの出力から絶対にHTMLを組み立てない**。返答の体裁を整える＝モデルの出力を
  解釈するということで、`innerHTML` を使うと img タグの onerror がそのまま動く道ができる
  （CSPを固めても、同一ページ内のDOM生成は素通りする）。`createElement` と
  `textContent` だけで組み、**検査で実際にXSSを流し込んで**確かめる
- **読み上げの live 領域を、流れている本文に付けない**。1トークンずつ読み上げられて
  使い物にならない。書き終わってから全文を1度だけ渡す専用の領域を置く
- **渡していない文脈は「渡していない」と見せる**。`buildMessages` は直近8件しか渡さない
  のに画面には40件残る。全部覚えているように見えて実際は覚えておらず、例外もエラーも
  出ないまま「さっき言ったのに」が起きる。境目は**履歴の何番目か**（`data-h`）で決める——
  子要素の並び順で数えると、履歴に無い吹き出し（起動直後のあいさつ、失敗の通知）の分だけ
  無言で1つずれる
- **`const` は巻き上がらない**。検査用の橋渡し（`window.ZERO1_MOBILE`）より後ろで
  宣言した定数を橋渡しへ載せると、TDZ で**起動ごと落ちる**（synth-eq の `saveTimer` と同じ形）
- **ホーム画面に置けるようにする**。サイト共通の `manifest.json` は `start_url` が
  `index.html` を指すので、ホーム画面から開いてもZERO-1には来ない。ページ専用の
  `zero-1-mobile.webmanifest` を持つ。**色はページと揃える**（違うと起動直後に白く光る）。
  `start_url` は相対解決まで検査する（書き間違えても静かに別のページが開くだけ）
- **「圏外でも使える」なら、圏外で確かめる**。モデルは端末に残るが、ページ本体と worker は
  取得が要る。`sw.js` の事前キャッシュへ入れ、検査は一覧に載っているかだけでなく
  **実体が在るか**まで見る（`addAll` の失敗は握り潰されるので、書き間違えても無言で空になる）。
  **WebLLM本体はCDN＝別オリジンなので触らない**（SWが別オリジンへ手を出すと失敗の理由が
  消える）。代わりに、取れなかったときの理由と次の一手を失敗パネルへ出す
- **速さは数字で見せる**。「端末内 · 最初の返事まで1.2秒 · 約12.4 tok/秒」「起動3秒」。
  合計だけでは遅く見えるので最初の1つが届くまでを別に出す。数えているのは
  WebLLM が流すかたまり＝トークン数なので**「字/秒」とは書かない**（日本語では倍以上ずれる）。
  標本が1つしか無いときは数字を出さない

**端末内ツールとサイトの知識は、モデルの手前に置く**（2026-09-05 追加。`assets/js/zero1-tools.js`）。

- **モデルに `tool_calls` を書かせない**。0.5〜3B級は指示を守り切れず、`local-agent/README.md` に
  実測がある通り tools capability を持つモデルでも `{"name":…}` という**JSON文字列を本文に書く**。
  そうなるとツールは一度も発火せず、例外もエラーも出ないまま「変な文字列を喋るAI」になる。
  判定は**決定的**（正規表現＋語の重み）にして、モデルより先に確定させる。確実に答えられるものは
  GPUを一度も回さない＝即答・電池を食わない・言い間違えない
- **曖昧なら必ずモデルへ流す**。誤爆は利用者からは「AIが答えてくれなくなった」に見える。
  拾うのは「これ以外の意味が無い」形だけ。単位換算は**行き先の単位が文中に無ければ拾わない**
  （拾うと「100メートル走のコツ」に "100m = 328フィート" が返る）
- **式の評価に eval / new Function を使わない**。自前のトークナイザ＋操車場アルゴリズムで解く。
  利用者が打った文字列をそのまま評価する道を、ページ内に1本も作らない（検査#120が静的に見る）
- **タイマーは終わる時刻（絶対時刻）を正本にする**。スマホでは画面を消す・タブを背面に回すだけで
  `setTimeout` が遅れる・止まる（例外もエラーも出ない。ただ鳴らない）。`visibilitychange` で
  戻るたびに貼り直す。検査#125は「画面が消えていた間に期限が過ぎた」状態を作って鳴るかを見る
- **サイトの知識（`assets/js/agent-data.js`）は、当たったときだけ足す**。29KB＝1.5万トークン級で、
  丸ごと入れると窓が埋まり**いま聞かれた質問が押し出されて見当違いの答えが返る**（`buildMessages`
  の注意書きと同じ事故）。当たった数件だけ・`budget` で頭打ちにする。無関係なら**0文字**
- **`system` は1つに畳んで渡す**。会話の途中に2つ目の system を挟むと、チャットテンプレート
  （Qwen/Gemma系）は先頭の1つしか描かないことがあり、**例外もエラーも出ないまま知識だけが届かない**
- **KBの `{GAME_COUNT}` を、そのままモデルへ渡さない**。渡すとモデルは答えにもその記号を書き写す
  （`agent.js` の差し込みと対。検査#136）
- **モデルが答えたのか、ツールが答えたのかを画面で見分けられるようにする**。区別が付かないと
  「AIが時計を読めた」と誤解され、できないことまで期待される
- **正本は案内エージェントと同じ `agent-data.js`**。別に持つとゲームを1本足したときに片方だけ古くなり、
  ZERO-1 だけが存在しないゲームを勧めるようになる（検査#128が href の実在を見る）

**嘘（ハルシネーション）を減らす層とGPU上限**（2026-12-09・`assets/js/zero1-guard.js`。純粋ロジック＋worker からも import）。

- **モデルの賢さは変えられない。「間違いかもしれない」と気づかせる仕組みで守る**。①低温（既定は正確さ優先 0.2・設定で切替）＋繰り返し抑制 ②**最新情報（天気・株価・ニュース）はモデルへ渡さず断る**（0.5〜3B級は断るのが苦手で、それらしい嘘を書く。検査#181がモデル呼び出し0回を見る）③書いた答えの**根拠の無い2桁以上の数字・URL・「検索した」という主張**に「要確認」＋押せる検索ボタン ④logprob の迷いが大きければ「自信が低め」。閾値は暫定（手元の少数の試行）なので画面でも断定しない
- **「根拠」に入れるのは利用者の文字とサイトの知識だけ**。モデル自身の過去の答えを入れると、一度作った数字が次から「根拠あり」になって素通りする
- **履歴は件数だけでなく文字数の予算でも切る**（`fitHistory`）。長文が数件あるだけで窓（約4096トークン）を超え、先頭＝人格と禁止事項が**黙って落ちて**嘘が増える。最後の質問は予算を超えても切らない
- **「作り直す」は温度を上げて1回だけ**。低温のまま同じ質問を投げ直すと、ほぼ同じ答えが返るだけ。作り直せるのは最新の答えだけ（古いボタンは履歴の別の組を壊す）
- **GPU上限は `requestDevice` を包んで端末の最大（adapter.limits）まで引き上げる**。WebLLM はモデルの最低限しか要求しない。**端末の物理メモリは増えない**（上限＝1つのバッファの天井）。端末が断ったら元の要求でやり直す（引き上げのせいで起動不能にしない）。worker では WebLLM を import する**前**に入れる（検査#179）。画面と同じ糸に落ちたときは起動直前に入れる
- **ゲーム案内モード（設定でON・既定OFF）**: 答えをサイトの知識（agent-data.js）だけに絞る。事実もゲームの当たりも無い質問は**モデルを回さず**「無い」と答え（存在しないゲーム・機能を作らせない）、事実があれば `GUIDE_RULE` を system に**畳んで**渡す（枠は budget 1200・5件）。あいさつだけは断らずモデルに返させる。関係するゲームは押せる「開く」ボタンで添える。OFF のときは従来どおりで system に何も足さない（検査#195・#199）
- **長い会話の自動要約（設定でON/OFF・既定ON）**: 窓（直近8件）から外れた分が4件たまったら、答えの後に端末のモデルで要約して `buildMessages` の system へ**畳む**。①要約も嘘の入口なので `acceptSummary` が `auditAnswer` に掛け、会話に無い数字・URL・「検索した」を含めば**捨てる**（検査#205・#211）②保存は直近40件なので、要約の「何件目まで」も同じ分だけずらして保存する（ずらさないと別の会話の位置を指し、例外もエラーも出ず未要約の分を飛ばす。検査#216）③クラウド頭脳のときは回さない（会話をもう一度外へ送らない）④要約中は送信側が待つ（同じエンジンを同時に使わない）⑤失敗しても会話は止めず、4件たまるまで再挑戦しない。設定で全文を見せ、消せる
- `logprobs` を付けて失敗する版でも答えは止めない（付けずにやり直す。GPU切断だけは素通し）。`zero1-guard.js` は圏外用に `sw.js` の事前キャッシュへ入れてある

**エアタッチ（カメラに指をかざしてポインター操作）は3層に分けてある**。推定層（MediaPipe
HandLandmarker）／判定層（`GestureEngine`・純粋ロジック）／作用層（`PointerDriver`・実DOMへの
イベント合成）。ヘッドレスにはカメラもGPUも無いので、**この分離が無いと一行も機械検査できない**。
検査は `window.__AIRTOUCH_SOURCE_FACTORY` で推定層を合成データへ差し替え、時刻も明示的に渡す
（rAF の実時間に頼ると「たまに落ちる検査」しか書けない）。

- **合成した `PointerEvent` からは互換の `MouseEvent` が自動生成されない**。本物のポインターと違い、
  `pointerdown` を出してもブラウザは `mousedown` を作ってくれない。**両方出さないと**、
  mouse系だけを聞いている既存のUIが一切反応しない（例外は出ず、ただ無反応になる）
- **CSSの `:hover` は合成イベントでは点かない**（ブラウザが持つ状態のため）。見た目のホバーは
  自前のクラス（`.airtouch-hover`）で付ける
- **オーバーレイに `pointer-events:none` を付け忘れると、`elementFromPoint` が自分のカーソルを拾い、
  永遠に何も押せなくなる**。例外は出ない
- **起動に失敗したときはオーバーレイを片付ける**。残すと透明な層が画面に居座り、
  次に開いた画面でカーソルの残骸が出る（検査42b・47が見張る）
- **ピンチ量は手の大きさで正規化する**。生の指間距離で閾値を切ると、カメラから離れた瞬間に
  「ずっと摘まんでいる」判定になる
- **押下の閾値は上下2つ（ヒステリシス）**。1つにすると境目の揺れで押下が連打される。
  検査の並びは「押した後、上下の閾値の“間”で往復させる」こと——**閾値の外で往復させる並びだと、
  閾値を1つに潰しても同じ結果になってすり抜ける**（故障注入で実際にすり抜けた）
- **手を見失ったら押下を解除する**。しないと掴んだものが張り付いたまま固まる
- **ライブラリの版は `assets/js/gesture-pointer.js` の `VISION_VERSION` と importmap の両方にある**。
  ずれると、integrity検証を通った版とは**別の版**を直接URLで読み直してしまう（検査#5が突き合わせる）
- カメラ映像は端末から出ない。外へ出る通信は手の認識モデル（`storage.googleapis.com`・約7MB）の
  初回取得だけで、以後は Cache Storage に残る
**押せるかどうかは「閾値が合っているか」で決まる**（2026-09-06 ブラッシュアップ）。

- **つまみ方には個人差がある**。既定の閾値（0.42/0.58）は手の大きさで正規化してもなお合わない人がいて、
  合わないと**押しても反応しない**としか見えない。`PinchCalibration` で「開く→つまむ」を2.5秒ずつ実測し、
  2つの山の間へ線を引く（`deriveThresholds`）。**山が重なっていたら閾値を作らずに理由を返す**——
  無理に作ると「調整したのに前より当たらない」という最悪の結果になる
- **調整中は押下を実DOMへ通さない**。閾値を測っている最中のつまみでボタンが押されると、
  調整のたびに画面が勝手に動く。検査は**クリックではなく押し始め（pointerdown）を数える**こと——
  調整中は指を離さないので click は元々起きず、素通しに戻しても検査が通ってしまう（故障注入ですり抜けた）
- **押し切る前の「あと少し」を連続値で見せる**（`pinchProgress` → `--airtouch-progress`）。
  押した瞬間だけ変わる表示だと、空振りしたとき何が足りないのか利用者には分からない
- **中指つまみ＝右クリックは、人差し指が開いていることを条件に入れる**。
  摘まむと中指も一緒に親指へ寄るので、中指だけを見ると**普通のタップのたびにメニューが出る**
- **スクロールは速さで倍率を変える**（`scrollGain`・最大3.2倍）。等倍のままだと長い記事で腕が
  何往復も要る。ゆっくり動かすときは1:1のままにして狙いを崩さない
- **静止クリック（止めるだけで押す）は既定OFF**。止めているだけで押されるので誤爆が必ず起きる。
  ONにするのは、つまむのが難しい人が自分で選んだときだけ。**横払いで戻る**も同じ理由で既定OFF
  （書きかけの入力が消える）
- **できることの一覧は起動時に一度だけ出す**。何ができるか分からないまま手をかざしても何も起きず、
  「動かない」と判断されて二度と使われない。**切ってある操作は一覧に載せない**——
  書いてあるのに反応しないと、壊れていると受け取られる
- **設定は保存する**（`SETTINGS_KEY`・localStorage）。開くたびに調整させると「使うまでが面倒な機能」になる。
  ただし**知らない鍵は素通ししない／上下が逆の閾値は捨てる**（逆のままだと押下が一度も成立しない）。
  localStorage はシークレットタブ・容量枯渇で `getItem` ごと落ちるので、読み書きは必ず try/catch で既定へ落とす
- **細かい設定は動いている間だけ画面に出す**。止まっているときに並んでいても押して効かず、
  「押したのに反応しない＝壊れている」になる

- **スマホ専用ではない**。同じURLをPCのブラウザで開いてもWebカメラで動く。ただし
  ①ポインターの座標は**画面全体**で持つこと（本文の幅 max-width:820px で持つと、
  広い画面で左右の余白へ届かなくなる）②`facingMode` を `exact` で要求しないこと
  （PCのWebカメラは前面/背面の区別を持たず `OverconstrainedError` で掴めない）。
  検査#49〜54 がデスクトップ幅（1440×900）で通し確認する。
  なお **PC版 ZERO-1 は別リポジトリ `zero-1-local-ai`（Ollama）** で、こことは別実装
  **PC版を触る依頼（「デスクトップ版ZERO-1」等）はこのリポジトリでは何も変わらない。**
  `mcp__claude-code-remote__add_repo` で取り込み → クローン → `register_repo_root`。先に向こうの
  `CLAUDE.md` と `docs/開発の注意.md` を読む（検査の書き方・大きさの上限が違う）。`npm ci --ignore-scripts` のあと
  `node scripts/setup-airtouch.mjs` / `setup-wakeword.mjs` で `public/wasm` と `models` を用意しないと、
  ビルドに入らず `/wasm` が404になる。実ブラウザは `/opt/node-tools/node_modules/playwright-core`
  ＋ `/opt/pw-browsers/chromium`（`--no-sandbox`）。コミットは向こうの `npm run check` を通してから
  向こうは `main` だけの浅いクローンになるので、**push したブランチは追跡参照が無く、Stop フックが「リモートブランチなし・Nコミット未push」と誤報する**。
  `git fetch origin +refs/heads/<ブランチ>:refs/remotes/origin/<ブランチ>` で直る（push 自体は済んでいる。`git ls-remote origin <ブランチ>` で確かめる）
  向こうの**開発サーバ（`npm run dev`）はファイル・SQLite・statfs に触れず**「operation not permitted」・ディスク0GBになる（既存機能も同じ）。
  画面の確認は `npm run build && npm start` で行う。カメラを使う機能は Chromium の `--use-fake-device-for-media-stream
  --use-file-for-fake-video-capture=<写真から ffmpeg で作った .y4m>` で本物のモデルに映像を見せて確かめられる

## ファーレンクエストの必須チェック（fahren_quest.html / assets/fahren/ を触ったら必ず実行）

```bash
node scripts/verify-fahren-quest.mjs           # 世界の到達性→地面の継ぎ目→歩行→戦闘→迷宮→依頼→セーブ互換→転移→XSS→操作と画面幅（約20秒）
node scripts/verify-fahren-quest.mjs --inject  # 故障を仕込んで検出できるか
node scripts/bake-fahren-art.mjs [名前]        # 原画（assets/zelda-like/hd/*.svg）を変えたら焼き直す
node scripts/bake-fahren-castle.mjs            # 城・玉座・王女・家具（img/castle.webp と atlas.js の該当分）を焼き直す
```

- **地面は区画（チャンク）ごとに焼く。模様・ノイズは必ず世界座標で決め、影は「余白つきマスク」をずらして描く**。
  切り取った後の絵をずらすと、区画の上端だけ影が欠けて水際に段差が出る（例外は出ない。2026-12-26 に踏んだ）
- **格子に詰めた模様画像は、圧縮で隣のマスの色が端に滲む**。繰り返すと細い線に見えるので `heal()` で端をつなぐ
- `assets/fahren/js/*.js` を変えたら `fahren_quest.html` の `?v=` を上げる（sw.js は cache-first）
- セーブは v4。旧版 v1〜v3 も読める（`parse()`）。読み込みは必ず `parse()` を通す
- **世界の広さや王都の配置を変えたら、保存済みの位置を必ず移す**（`fromOld()` と `reachable()`）。忘れても例外は出ず、
  岩や水に囲まれた場所で再開して**出られなくなる**だけ（2026-12-26、400×275 → 640×432 に広げたとき実際に1か所あった）。検査は旧世界を9マスおきに総当たりする

## Web Audio ページの必須チェック（synth-eq.html を触ったら必ず実行）

```bash
node scripts/verify-synth-eq.mjs   # 起動→発音→EQ実効→声部リーク→シーケンサー→共有リンク→MIDI→描画（45項目）
node scripts/gen-synth-eq-og.mjs   # UIを変えたら OGP 画像を撮り直す
```

- **「例外0件＝動いている」ではない**。Web Audio はノードの未接続やエンベロープの時刻ミスで
  **例外もエラーも出さずに無音になる**。検査は必ず `analyser.getByteFrequencyData` のピーク値まで見る
  （本ページは `SYNTHEQ_DEBUG.peak()` で公開。新しい関数・定数を足したらこのブリッジにも追加する）
- **ヘッドレスでは `--autoplay-policy=no-user-gesture-required` が要る**。無いと AudioContext が
  `suspended` のままで全項目が無音になり、原因を実装側に誤診する
- **`setTargetAtTime` の直後に `AudioParam.value` を読むと目標値に達していない**。
  時定数の10倍（本ページは 0.02s ⇒ 250ms）待ってから突き合わせること。
  これを忘れると「フェーダーがフィルターに届いていない」という**偽の不合格**が出る
- **無音判定はリバーブのIR長（2.4秒）より長く待つ**。600ms では余韻が残っていて必ず落ちる
- **アナライザは出力ゲインより前段に置く**。こうするとマイク使用時に「スピーカーへ出力」を切っても
  スペクトラムと録音が生きたままになり、ハウリングを避けつつ可視化できる
- **EQカーブは `getFrequencyResponse` の実測**。バンド周波数（例: 31.25Hz のローシェルフ）の
  真上ではなく平坦部（20Hz / 20kHz）で設定値どおりになる。検査の抜き取り位置を間違えない
- **関数宣言は巻き上がるが `let`/`const` は巻き上がらない**。UI配線から呼ばれる関数が
  ファイル後方の `let` を参照すると TDZ で**起動時に丸ごと落ちる**（`saveTimer` で実際に踏んだ）。
  状態変数は「最初に使う場所より前」で宣言する

## QR・バーコード（qr-scanner.html）の必須チェック（qr-scanner.html / assets/qr-scanner/ui.css を触ったら必ず実行）

```bash
node scripts/verify-qr-scanner.mjs           # 起動→作成7形式→画像から読む→カメラ(偽映像)→履歴・XSS・検索→外部通信なし・スマホ幅（48項目）
node scripts/verify-qr-scanner.mjs --inject  # 故障を7種仕込んで ❌ が出ることを確認（偽の緑の防止）
```

- **読み取りは2系統**: QRは jsQR（従来どおり）、1次元バーコードは `@zxing/library`（`assets/js/zxing-library.min.js`・約360KB）。
  **zxing はバーコードを選ぶ／画像でQRが見つからなかったときだけ `loadZx()` で読み込む**（QRだけの人に360KBを払わせない。検査が「最初は未読込」を見る）。
  作成は `qrcode-generator`（QR）と `JsBarcode`（バーコード）。いずれも npm の配布物を**改変せず**同梱（ファイル先頭に出典・版・ライセンス）
- **zxing-js の落とし穴（実測）**: ①`RGBLuminanceSource` に渡す配列は**自前でグレー化**（Uint8ClampedArray）②縦向きのバーコードは**ライブラリの回転が効かない**ので `rotateGray()` で自前で回して再試行
  ③`MultiFormatReader.decode` は**毎回 hints を渡す**（省略すると全形式を探して遅く誤読も増える）④**NW-7（CODABAR）は開始・終了文字（A〜D）が付いたまま返る**（JsBarcode は数字だけ渡すと A…A を自動で付ける）
  ⑤**EAN-13 の先頭が 0 のとき UPC-A（先頭0なし12桁）として返る**。作成の自己検証・比較はこれを許す
- **カメラは「同じ結果が2回続いたとき」だけ採用**。1次元は誤読（特にCODE39・ITF）があり、1回で確定すると別の番号を出す。約80msおきに、ふだんは枠の帯だけ・3回に1回は全体（縦向き・ずれ対策）を読む
- **作ったバーコードは自分で読み直して確かめる**（QRと同じ設計）。保存されるのは描いたcanvasそのもの。JANなどは**チェックデジットを自動で付け、誤りは拒否**（正しい値を案内）。
  **JAN・EAN・UPCは、お店で商品として流通させるにはGS1の事業者コードが要る**ので、作成画面に注意書きを常設している
- **「この番号で検索」は押したときだけ**検索サイトを新しいタブで開く（押すまで何も送らない・`noopener`）。バーコードは番号しか持たず商品名は入っていないので、その旨を結果に書く
- **作る側の入力整形は、読み直し検証が素通りしないよう形式ごとに決める**（Codexレビュー指摘・2026-12-09）。①CODE128/CODE39 は前後の空白も中身なので落とさない（落とすと、削った後の値で自己検証して「確認済み」になる）②ITF は読み取り側（ZXing の既定桁数 6〜14 の偶数）で読めない2・4桁を作らない
- **履歴の形式名は `Object.prototype.hasOwnProperty` で照合する**（`BAR_LABEL['constructor']` は真になり、保存データ経由で不正な形式が通る）。`barKnown()` を通すこと
- カメラの検査は Chromium の `--use-fake-device-for-media-stream --use-file-for-fake-video-capture=<.mjpeg>` で、バーコードを置いた1枚のJPEGを並べた映像を流す（GPUも実カメラも不要）

## AI Notebook（notebook.html）の必須チェック（notebook.html を触ったら必ず実行）

```bash
node scripts/verify-notebook.mjs           # 起動（送らない）→送信の中身と上限→保存と復元→出力の安全性→エラー表示→Worker URL→外部通信・画面幅（61項目・偽のWorkerで速い）
node scripts/verify-notebook.mjs --inject  # 故障を12種仕込んで ❌ が出ることを確認（偽の緑の防止）
```

- **`privacy.html` §3-2 の約束を機械で守る**: 「生成ボタンを押したときだけ送る」「最大5件・1件8,000字」「資料と結果は localStorage にだけ残る」。
  起動直後・資料を追加しただけ・再読み込みのどれでも Worker 宛ての通信が0件であることを見る。**送信先や送る中身を変えたら `privacy.html` を同時に直す**（ズレは「虚偽の表示」になる）
- **Worker 宛ての POST は偽の応答に差し替えて記録する**（本物のAIは呼ばない・課金なし）。CDN の `marked`・`dompurify` は外部を塞ぐので読ませない＝**整形（`DOMPurify.sanitize`）の経路は検査していない**。検査するのは「CDN が読めないとき `textContent` で出す」安全な退避だけ（フォールバックに `innerHTML` を使うと XSS の経路になる）
- **合計20,000字の上限はページ側でも止める**（`MAX_TOTAL_CHARS`。追加時に残り枠へ切り詰め、残りが0なら「追加」を無効化、生成の直前にも合計を確認する）。ページ側の値は Worker（`cloudflare-worker/notebook-worker.js`）の `MAX_TOTAL_CHARS` と**同じ値**に保つ（ずれると片方だけ緩くなり、超えた本文が一度は外へ出る）。保存済みの資料が上限超過のときは送信せずに止める。Worker の 400 の表示も別に検査している
- **Worker URL（送信先）は https の `*.workers.dev` だけ許可する**（ポート・ユーザー情報・クエリ・ハッシュは不可。`parseWorkerUrl`）。理由: 全ページが同じオリジンなので、他ページの XSS が `localStorage['nb-worker-url']` を書き換えると、利用者の本文が攻撃者へ**無言で**送られる。そのため**読み込み時にも検証**し、通らない保存値は捨てて既定へ戻す。運営者以外の Worker へ変えるときは確認ダイアログを出し、状態バーに送信先のホスト名を常に表示する（カスタムは警告つき）。入力欄は常に出す（既定の綴りが外れていたときの直し先）。空のまま「設定」で既定へ戻る。`privacy.html` §3-2 にも同じ説明がある。`*.workers.dev` は誰でも作れる公開ドメインなので完全な防御ではない（確認と表示で利用者に判断を委ねる設計）
- `notebook-proxy` は `ai-proxy` とは別の Worker で、既存のデプロイでは反映されない（`cloudflare-worker/wrangler-notebook.toml`）。この検査は Worker 側の動作は見ない
- ブラウザ: `CHROMIUM_PATH` があればそれ、無ければ同梱 Chromium → システムの Chrome → Edge。`playwright` が解決できない環境では `/opt/node-tools/node_modules/playwright` を解決させる（`--import` で hook を渡す）
- CI は `.github/workflows/verify-pages.yml`（notebook.html・検査スクリプトに触れたときだけ動く。`--inject` は手動実行のときだけ）。新しい対象ファイルを足したら `paths` を push / pull_request の**両方**に足す

## フロントライン・ゼロの必須チェック（frontline-zero/ / assets/frontline/ を触ったら必ず実行）

```bash
node scripts/verify-frontline.mjs --only=boot,ui,mode   # 描画・音の実音・壊れた保存・スマホ操作・自由戦3種（約2分）
node scripts/verify-frontline.mjs --only=ch             # 6章を自動操縦で最後まで（約2分）
node scripts/verify-frontline.mjs --inject              # 故障注入7種
```

- **「起動して例外0件」では進行の詰みが分からない**。調べる物が屋根の上・山の中にある、残骸で護衛車が止まる、は例外が出ない。段階・座標・地形を触ったら必ず章を通す
- 自動操縦（`scripts/frontline/bot.js`）は不死身で通す。**難しさの検査ではない**
- js/css を変えたら版を上げる: `frontline-zero/index.html` の `?v=` と `assets/frontline/js/tex.js` の `VER`（sw.js は cache-first）
- 保存データは必ず `core.js` の `sanitize()` を通す（部品名が `__proto__` の記録で装備画面が落ちた）
- three.js は CDN の版固定＋importmap の integrity。版を変えたら npm の配布物から測り直す（検査が照合する）

## 街区王（estate-tycoon.html）の必須チェック（estate-tycoon.html / assets/block-baron/ / scripts/estate-media/ を触ったら必ず実行）

```bash
node scripts/verify-estate-tycoon.mjs            # 規則（自動対戦240試合・資金の釣り合い・保存の往復）→絵→釦だけで完走・再開・音・日英・スマホ幅（約35秒。--only=core,art,ui で分割）
node scripts/verify-estate-tycoon.mjs --inject   # 故障注入10種（--part=1/3 で分割）
```

- **盤の並びは2か所にある**: `js/data.js` の `tiles` と `scripts/estate-media/board.py` の `KIND`/`LOTS`。片方だけ変えると、絵と規則が例外も出ずに食い違う（検査が突き合わせる）
- **所持金を変えたら必ず `st.ev` に出来事を積む**（`rules.js`）。積み忘れると、画面の数字だけがしばらくずれる（検査が全試合ぶん足し算で合わせる）
- 絵と `art/sprites.json` は `bake.py pack` が一緒に書く。手で直さない。作り直し方と素材の出どころは `assets/block-baron/README.md`
- js/css/絵を変えたら `estate-tycoon.html` の `?v=` と `js/view.js` の `V` を上げる（sw.js は cache-first）

## NEON PINBALL の必須チェック（pinball.html / assets/pinball/ / scripts/pinball-bake/ を触ったら必ず実行）

```bash
node scripts/verify-pinball.mjs           # 焼いた絵と当たり判定のずれ・部品の継ぎ目・点灯・球の見え方と前後・点滅・絵が無いとき・速さ
node scripts/verify-pinball.mjs --inject  # 故障注入10種
node scripts/test-pinball.mjs             # 物理と得点（15分相当の連続稼働を含む）
node scripts/test-pinball-browser.mjs     # 実キー・タッチで最後まで（PINBALL_OUTPUT・CHROMIUM_EXECUTABLE・PINBALL_SOAK_SECONDS）
node scripts/bake-pinball-table.mjs       # 盤面の絵を焼き直す（GPU が要る。--draft で試し焼き）
```

- **盤面は `engine.mjs` の座標から焼いた画像**。座標だけ変えて焼き忘れると、例外も404も出ずに「見えている壁と跳ね返る壁が違う」台になる（`atlas.mjs` の指紋を検査が突き合わせる）
- **ページで WebGL は使わない**（焼くときだけ）。`atlas.mjs` は自動生成なので手で直さない
- `pinball.css` を変えたら `pinball.html` の `?v=`、背景を焼き直したら CSS の中の `backdrop.webp?v=` を上げる（盤面の絵は `atlas.mjs` の版が自動で付く）

## ターボカート・グランプリの必須チェック（kart_racer.html / assets/kart/ / scripts/kart/ を触ったら必ず実行）

```bash
node scripts/verify-kart.mjs                      # 規則→難しさ→実キーで完走→グランプリ→タイムアタック→保存→端末差→9コースの画素（--only=rules,ui で分割し並べて回せる）
node scripts/verify-kart.mjs --inject --part=1/4  # 故障注入20種（--fault=名前の一部）
node scripts/kart/human.mjs [コース,..] [回数]    # 相手の強さを変えたら、人らしい運転の模型で平均順位を見る
node scripts/kart/shots.mjs tokyo ... | hero      # 見た目を変えたら、コースの札／共有画像を実画面から撮り直す（GPU が要る。--out=フォルダ で試し撮り）
```

- **他社のカートゲームの名前・人物・道具の形・虹・「？」の箱・言い回し（ミニターボ等）を入れない**。遊びの仕組み（ドリフト・道具・風よけ）は使ってよい。禁止語は検査の `rules` が見る。絵の似かたは機械では分からないので目で見る
- **規則（`sim.js`）は画面にも音にも触らない**。Node でそのまま走らせて9コース×3段階を完走させる検査が、これに頼っている
- **相手の強さは `sim.js` の `CLASS`**。最高速だけでは決まらない（`ease`＝追い越した相手がゆるむ、`push`＝離された相手が急ぐ）。1回の勝ち負けでなく `human.mjs` の平均で決める
- **画質「自動」は、遅い端末で描く細かさを下げ、それでも足りなければ次のコースから段階を下げる**（`tierHint`・`scaleHint`）。検査中（`__KART_TEST`）は働かないので、速さは検査の旗を立てずに測る
- 曲は1小節ずつ書き出して重ねる（まとめて作ると画面が0.5秒近く止まった）。使う曲だけを `A.prep()` で用意する
- js/css/札を変えたら `kart_racer.html` の `?v=` を上げる（sw.js は cache-first）。保存は `gamekit:turbo-kart:`（旧版の `worldTourRecords` なども引き継ぐ）

## 百鬼演武録（hyakki.html）の必須チェック（hyakki.html / assets/hyakki/ を触ったら必ず実行）

```bash
node scripts/verify-hyakki.mjs            # 絵の切り抜き→勝負の規則→8人の全技→CPU同士56試合→7連戦の完走→実キー・タッチ→保存・速さ
node scripts/verify-hyakki.mjs --inject   # 故障を11種仕込んで、狙った検査が ❌ になることを確認
node scripts/build-hyakki-sprites.mjs     # 原画（assets/hyakki-gpt/）から8人の絵と、hyakki.html 内の座標表を作り直す
```

- **「起動して例外0件」では何も分からなかった**。旧版は例外も404も無いまま、キャラが黒い四角ごと表示され、スマホの必殺技は絶対に出ず、120Hz画面では倍速だった
- **座標表（`ATLAS:BEGIN`〜`ATLAS:END`）は手で直さない**。`scripts/hyakki-sprites.json` を直して作り直す（絵と座標が別々に動くと無言でずれる）
- **当たりは両者ぶんを先に判定してから適用する**。適用中は1人目の処理で2人目の技（`f.atk`）が消えるので、判定時の技を一覧に入れて渡す（入れ忘れると相打ちの瞬間に例外で落ちる）
- 入力は入力元（キー/タッチ/パッド）ごとに持つ。1つにまとめると、つないだだけのパッドがタッチ入力を毎フレーム消す
- 検査の窓口は `window.HYAKKI`（`__HYAKKI_TEST` のときだけ）。`__HYAKKI_FREEZE` で進行を止め、`tick()` を直接回せる

## AI麻雀（mahjong.html）の必須チェック（mahjong.html / assets/js/mahjong/ / assets/mahjong-table/ を触ったら必ず実行）

```bash
node scripts/verify-mahjong.mjs              # 役・符・フリテン・カン・流局→AIが見えない牌を使わない→自動対局→描画・マウス/キー/タッチ・待った・続きから・壊れた保存・画面幅（約15秒）
node scripts/verify-mahjong.mjs --inject     # 故障を26種仕込んで ❌ が出ることを確認（約45秒）
node scripts/verify-mahjong.mjs --core-only  # ルールとAIだけ（ブラウザ不要）
node scripts/bake-mahjong-art.mjs            # 牌と座敷の絵を焼き直す（HG行書体が要る）
```

- **「起動して例外0件」では何も分からなかった**。旧版はカンをするとゲームが止まり、風牌・四喜和・緑一色などが役にならず、強いAIは山の残りを直接見ていた
- **AI（`ai.js`）は自分の手・河・副露・ドラ表示だけを使う**。`S.wall` や他家の `S.hands` を読まない（検査が、見えない牌を入れ替えても同じ手を選ぶかを見る）
- **局面 `S` は素の JSON のまま保つ**。保存と「待った」がそのまま複製する。項目を足したら `revive()` の検疫にも足す
- **タッチでは指を離すたびに `pointerleave` が来る**。選択を外す処理はマウスのときだけにする（外すと「2回目で捨てる」が永遠に成立せず、例外も出ない。2026-12-27）
- **掛け声は `assets/mahjong-table/voice/<人>.wav`**（6語を0.7秒の枠に詰めた1本。`scripts/mahjong-voice/say.py`）。枠の長さと語の順は `game.js` の `VOICE` と同じにする（ずれると例外も出ずに別の言葉を言う）。
  作り直したら `VOICE.v` を上げる。「VOICEVOX:九州そら／麒ヶ島宗麟／青山龍星／玄野武宏」の表記は利用条件なので消さない
- `assets/js/mahjong/*.js` を変えたら `mahjong.html` の `?v=` を上げる（sw.js は cache-first）。検査の窓口は `window.MAHJONG`（`__MJ_TEST` のときだけ）

## ことのは（kotonoha.html / kotonoha-lang.js）の必須チェック（どちらかを触ったら必ず実行）

```bash
node scripts/verify-kotonoha.mjs              # 言語コア（API・機能・全角半角・暴走・エラー書式・ステップ実行・サンプル6本・レッスン7課）→画面（起動・実行・ステップ・レッスン・保存・XSS・画面幅）（117項目）
node scripts/verify-kotonoha.mjs --inject     # 故障を10種仕込んで ❌ が出ることを確認（偽の緑の防止）
node scripts/verify-kotonoha.mjs --core-only  # 言語コアだけ（ブラウザ不要・数秒）
```

- **仕様 `specs/kotonoha_spec.md` §6 の受け入れ基準を機械で守る**。言語コアは `kotonoha-lang.js` を Node で読み込んで見る（DOM 非依存・`eval`/`new Function` 不使用・外部通信の経路なし）。画面は外部を全部塞いだブラウザで動かす
- **暴走の防止が最重要**: `真 の間繰り返す` や無限再帰が、例外ではなく日本語エラー（`step-limit`）で止まり、タブが固まらないこと。ステップ上限の判定を緩めると検査が落ちる
- **XSS は出力・変数ウォッチ・コールスタック・保存名・エラー表示のすべてで確かめる**（仕様 §4.8 は違反が即不合格）。保存名の入力は `maxlength=40` なので、検査の攻撃文字列は40字以内にする（長いと切れて「安全に見える」偽の緑になる。故障注入で実際にすり抜けた）
- **レッスンは「解答例で合格・雛形のままでは不合格」を両方見る**。`LESSONS`／`SAMPLES` は HTML 内の定数を取り出して使うので、課題を変えたら検査内の `SOLUTIONS`（解答例）も直す
- 上書き確認の `confirm()` は検査側で承諾する（編集中のコードがあると読込・サンプル選択で出る）。XSS の発火は `alert` ではなく専用の窓口（`__xssFired`）だけで数える
- CI は `.github/workflows/verify-pages.yml`（notebook / kotonoha の関係ファイルに触れたときだけ動く。言語コア＋画面。`--inject` は手動実行のときだけ）。ブラウザは `CHROMIUM_PATH`、無ければ同梱 Chromium → システムの Chrome。`playwright` が解決できない環境では `/opt/node-tools/node_modules/playwright` を `--import` で解決させる

## レシートOCR家計簿の必須チェック（receipt-ocr.html を触ったら必ず実行）

```bash
node scripts/verify-receipt-ocr.mjs         # 解析→画像補正→取り込み〜家計簿→XSS→保存領域なし（51項目・偽OCRで速い）
node scripts/verify-receipt-ocr.mjs --ocr   # 実物のTesseractで読む（npmから本体と日本語モデルを取得・数分）
```

- **「◯件の品目を抽出」が出た＝読めている、ではない**。2026-09-25 まで本ページは、Tesseract の
  日本語モデルが数字を**「①②③」（丸数字）**、¥ を **「\」** で返すせいで価格を1件も拾えず、
  例外も出さずに「0件の品目を抽出」と表示していた（合成レシート12枚で0品目）。
  解析は `normalizeLine()` を通してから行う。検査は抽出した**中身**まで見る
- **精度の判定は「品目の計＝レシートの合計」**。正解を知らなくても分かる強い手掛かりなので、
  合わなければ補正・読み方を変えて読み直し（最大3回）、合った読み取りを採る。合計は
  「合計」行・お預り−お釣り・小計＋外税の3つの手掛かりを突き合わせる（「合計」は「合。言」に化ける）
- **傾き検出の投影は、ビン幅を間引き幅に合わせる**。1pxビンだと0°/90°だけ格子点が重なって
  偽のピークになり、傾いた写真を「0°」と判定していた
- **紙の検出に大津の閾値を使わない**。影の掛かった紙が机側に落ちて切り捨てられる。
  外周（机）から「なだらかに続く・机の色の画素」をたどり、明るさが跳ぶ紙の縁で止める
- **明るい机（白木・白いテーブル）では、大津の閾値が「黒い小物 対 それ以外」を分けて机が辿れなくなる**。
  外周の大半が閾値より明るいときは明るい側だけで引き直し、紙は「明るい画素の最大の連結成分＋その穴（文字）」とする。
  キーボードのキーや袋の照り返しを紙に数えると外接矩形が画面いっぱいに広がり、机の模様ごとOCRへ渡って
  **例外も出ずに0品目**になる（2026-10-08 深澤報告。検査は「明るい木目の机・小物あり」）
- **机を白く塗るのは「傾き補正後の紙の外接矩形」の外だけ**。画素単位の紙マスクで塗ると、
  濃い影の所でマスクが紙へ食い込み**価格の列ごと無言で消える**（机が灰色だと色でも区別できない）。
  検査は灰色の机＋濃い影で「右端の列のインク比率」を見る（影あり/なしの比較だけだと、両方同じだけ
  消える壊れ方を見逃した——故障注入で実際にすり抜けた）
- 精度の実測（合成レシート12枚・`--ocr` 相当、2026-09-25）: 旧版 0品目 → スキャン96%・スマホ撮影88%
  （撮影は4枚とも合計一致）。**強いぼけ（文字高の1割近いぼけ＋粗いJPEG）は4%のまま**＝前処理では
  救えない。そのときは撮り直しの案内を出す
- **日本語モデルは `@tesseract.js-data/jpn@1.0.0/4.0.0_best_int`（2MB）**。float版の
  tessdata_best は tesseract.js-core 7 が `DotProductSSE` 欠落で**クラッシュ**する。
  4.0.0（16MB）は撮影画像で best_int より低い（68% 対 88〜92%。合成レシートでの実測）
- **家計簿はこのブラウザの localStorage だけ**。読み書きは必ず try/catch（シークレットタブで
  `localStorage` の参照自体が例外を投げる）。品目名はOCR由来の外部文字列なので `textContent` だけで描く

## ヘルスログ（PWA）の必須チェック（health-log.html を触ったら必ず実行）

```bash
node scripts/verify-health-log.mjs           # 起動→壊れた保存データ→計算→食事/体重/活動→レポート→XSS・CSV→取込→リマインダー→保存不可→スマホ幅→PWA（76項目）
node scripts/verify-health-log.mjs --inject  # 故障を6種仕込んで ❌ が出ることを確認（偽の緑の防止）
node scripts/verify-service-worker.mjs       # sw.js（事前キャッシュ・通知タップ）に触れたとき
```

- **このページだけは黒背景ルールの例外**。深澤の指示（2026-11-08「いかにもAIが作った感じ」）で、オフホワイト地＋深い緑1色・ガラス/グラデ/絵文字アイコン無し（線画SVG）・大きく細い数字にした。`theme-color` はマニフェストと必ず揃える（検査が見る）。Canvasの色もJS内に直書きなので、配色を変えるときはCSSとグラフ描画の両方を直す
- **Androidアプリは「PWAをホーム画面へ追加」で作った**（深澤の選択・2026-11-08）。Kotlinのネイティブ版にしなかった理由:
  この環境ではAPKをビルド・実機確認できず、サイトの方針（素のJS・ビルドツール不使用）とも合わない。
  Play配布やヘルスコネクト（歩数の自動取得）が要るなら、TWA化かネイティブ化を別途検討する
- **Webアプリは歩数計に触れない**ので歩数は手入力。画面にもそう書いてある（できないことを「連携」と書かない）
- **通知はアプリを開いている間／開き直したときだけ**（サーバーが無いので閉じている間は送れない）。
  未記録の項目は「今日」画面の上にも出す。Androidの Chrome は `new Notification()` が例外になるので
  `registration.showNotification` を使う。通知をタップしたとき戻れるよう `sw.js` に `notificationclick` を置いた
- **目標カロリーには下限を掛ける**（基礎代謝と1,200kcalの大きい方）。下限が外れると極端に低い数字を勧める
  ——例外もエラーも出ない（検査が故障注入で見ている）。運動分は**足さない**（活動係数に含まれるので二重計上になる）
- **読み込みは必ず `sanitize()` を通す**。日付が壊れた1件・範囲外の体重・文字列のkcalで、一覧もグラフも丸ごと描かれなくなる。
  保存キーは `healthlog_v1`（項目を足すだけで後方互換）。`localStorage` が使えない端末では画面に出す（黙って消えるのが一番悪い）
- **食事名はユーザー入力。`textContent` だけで描く**（全ページ同一オリジン＝1ページのXSSが全ページの問題）。
  CSVは先頭が `= + - @` の文字列を `'` で無害化（複数の食事は ` / ` で連結されるので、検査は「先頭に来る」形で確かめる）
- **Canvasの `height` 属性を読み書きしない**（`data-h` に固定。dpr>1で再描画のたびに倍々に膨らむ。故障注入で確認済み）
- 食品の数値・METsは日本食品標準成分表・身体活動のMETsに基づく**概算**。画面にも「目安」と明記。診断・治療の代わりではない旨を「今日」画面に常設
- **写真でカロリー推定（2026-11-08 追加・深澤の選択＝クラウドの視覚AI）は、このページで唯一「外へ出る」通信**。
  ①**選んだだけでは送らない**（縮小して確認画面を出す→「推定する」を押した1枚だけ送る）。検査が「選択後に0件」を見て、
  自動送信に壊した版を故障注入で検出する ②**送る前に端末内で縮小・再描画**＝EXIF（位置・撮影日時）が消える（検査は位置文字列入りJPEGで確かめる）。
  ③**モデルの出力も、サーバーの応答も信用しない**: Worker（`cloudflare-worker/food-photo.js`）とページ（`sanitizePhotoResult`）の両方で検疫し、
  kcal が PFC と食い違えば PFC から再計算、料理名は textContent だけで描く。**推定は目安**と画面に常設し、結果は直してから記録に入れる
  ④**Workerは自動デプロイされていない**（`CLOUDFLARE_API_TOKEN` 未登録）。反映前は404なので「サーバー側がまだ有効になっていません」と案内して手入力へ誘導する
  ⑤**実モデルでの動作は未確認**（作業環境から Workers AI へ届かない）。反映後に実際の料理写真で確かめる。画像入力の書式は `food-photo.js` の `messages`
  ⑥外部送信を足したので `privacy.html` を更新した（虚偽の表示を避ける）。送信先を変えたら必ず同時に直す
  ⑦Worker側は `node --test tests/food-photo.test.mjs`
- **検査の動かし方**: このリポジトリの検査は `import 'playwright'` を使う。`node_modules` に無い環境では
  `/opt/node-tools/node_modules/playwright` を解決させる（`node --import <resolve hook>`）

## 推し活ログの必須チェック（oshikatsu.html を触ったら必ず実行）

```bash
node scripts/verify-oshikatsu.mjs            # 検疫→基本フロー→予定→定期出費→ほしい物→入出力→予算→グラフ画素→テーマ→FAB→モバイル幅（149項目・リサーチ／聖地巡礼の連携を含む）
node scripts/verify-oshikatsu.mjs --shots DIR # 画面を撮る（見た目を変えたら目視する）
```

- **このページだけは黒背景ルールの例外**。深澤の指示（2026-09-30・モックアップ画像つき）で、標準を
  **淡いピンク×ラベンダーのパステル**にした。ダークは `data-theme="dark"` の切替で残してある
  （旧デザイン＝黒背景＋パープル/シアンへ戻せる）。サイバーパンク調の禁止は変わらない
- **保存キーは `oshikatsu_log_v1` のまま**。項目を足すだけで後方互換を保つ。読み込みと取り込みは
  必ず `sanitize()` を通す——**日付が壊れた1件**で `localeCompare` が例外を投げ、一覧もダッシュボードも
  丸ごと描かれなくなる（旧版はこれに無防備だった）。読めない保存データは上書きせず `_corrupt` へ退避
- **Canvasの `height` 属性を読み書きしない**。`canvas.height = cssH * dpr` は属性を書き換えるので、
  次の描画で属性を読むと **dpr>1 の端末で再描画のたびに高さが倍々に膨らむ**（例外は出ない。元の実装にあった）。
  基準の高さは `data-h` に固定する
- **定期出費は「生成済みの月」を `last` で覚える**。出費を消しても再生成せず、再適用しても二重計上しない
- **ユーザー入力は `textContent` だけ**。CSVは先頭が `= + - @` の文字列を `'` で無害化（表計算の数式実行対策）
- **推しのアイコン**: 主役は**利用者が選ぶ写真**（端末内で192pxの正方形へ縮小→データURLで保存。外部送信なし・
  90KB上限）。初期キャラは `assets/oshikatsu/chara-*.webp`（Canva AI生成のオリジナル5体。出自は同フォルダの README）。
  アバター値は必ず `validAvatar()` を通す（`javascript:`・SVG・外部URL・巨大データ・未知プリセットは拒否）。
  画像が読めなければ頭文字のアバターへ戻る（壊れた画像アイコンを出さない）。**画像生成に有料API（GPT-Image等）は使わない**
### 推しのイベントリサーチ（`assets/js/oshi-research.js` ＋ Worker `/oshi/research`）

```bash
node scripts/verify-oshi-research.mjs   # 日付・種別・会場の抽出／RSS／検疫／Workerの取得先固定（65項目・ブラウザ不要）
node scripts/verify-oshi-research.mjs --inject   # 防御を壊して ❌ が出ることを確かめる（4件）
```

- **構成**: 純粋ロジックは1ファイル `assets/js/oshi-research.js`（UMD。ブラウザの `<script>`・Workerの `import`・Nodeの検査で共用）。
  ネット検索は Worker の `POST /oshi/research`（ニュースRSS＝Google ニュース＋Bing ニュース。**キー不要・課金なし・AI不使用**）。
  Worker が無い／落ちているときも、**検索リンク集**と**公式ページの文章の貼り付け取り込み**（端末内だけ・通信なし）で使える
- **取得先はホスト固定**（`ALLOWED_HOSTS`）。利用者が決められるのは**推しの名前だけ**でURLは受け取らない。
  検索式の組み立てが書き換わっても、取得層（`fetchRss`）が許可ホスト以外へは fetch しない（二重の防御）
- **ネットから拾った日付・会場は「推定」**。見出し・要約から正規表現で拾うだけなので、画面には必ず出典リンクと
  「要確認」を添える。年なしの日付は基準日に最も近い年へ寄せ、**曜日が書いてあれば曜日で年を確かめる**
  （曜日を無視すると、年またぎで予定が1年ずれる。例外は出ない）。名前が出ていない記事・終わったイベントは捨てる
- **外部由来の文字列は `cleanItem()` を通してから使う**（画面に出す前・保存データの読み込み時の両方）。URLは http(s) のみ、
  題名は文字列のみ（数値が「123」という題名になる穴があった）。表示は `textContent` のみ
- **共用スクリプトが読み込めなくても、保存済みの候補を消さない**。`oshikatsu.html` は最小の代替（`ORX`）で検疫を続ける
  （読めない端末で別の操作を保存すると、候補が空のまま上書きされる）。検査は実際にスクリプトをブロックして確かめる
- **候補 → 既存機能への連携**: 発売→ほしい物／チケット先行→応募中／日付あり→参戦予定／日付不明→フォームで確認。
  追加済みの候補は消えるまで印が残り、**同じ日・同じ会場は別の見出しでも同一イベント**として重複提案しない。
  予定を消すと候補は未対応に戻る。イベント/ほしい物の `url` は ICS・CSV にも出る
- **通信はユーザーが押したときだけ**。送るのは推しの名前だけ（出費・メモ・予定は送らない）。画面に同意文を出し、About も更新済み。
  **失敗は理由と次の一手を画面に残す**（429/502/404・時間切れ・オフライン。`Failed to fetch` だけにしない）
- **故障注入はモジュール内部の関数をクロージャで呼ぶと空振りする**。`OR.safeUrl = …` のように公開オブジェクトを差し替えても
  内部の呼び出しには効かず、注入が ✅ のまま素通りしていた。ソースを書き換えたコピーを読み込んで壊すこと
- **Worker は自動デプロイされていない**（2026-09-30 時点で `CLOUDFLARE_API_TOKEN` が未登録＝`deploy-worker.yml` が失敗）。
  新しいルートを本番に出すには、深澤が Secret を登録して Actions から再実行する（手順: `cloudflare-worker/README.md`）。
  それまでは、リサーチ画面は「サーバー側がまだ有効になっていない」と案内して、リンク集と貼り付けへ誘導する
- **`assets/js/oshi-research.js` を変えたら、`oshikatsu.html` の `?v=` を上げる**（`sw.js` は cache-first。上げ忘れると再訪者に古い版が返る）
- 実ネットワークの検査は作業環境から出来ない（`news.google.com` へ届かない）。応答の形は代表的なRSSで検査しているので、
  本番に出したら一度、実際に「調べる」を押して確かめること
### 聖地巡礼（スポット・47都道府県タイルマップ・近い順・ルート）

- **通信なし**。地図は Google マップを `noopener` で**開くだけ**（キー不要）。座標は、貼られた地図URL（`@lat,lng` / `!3d!4d` / `?q=`）から読み取る
- **位置情報は端末内の距離計算だけ**に使い、送信も保存もしない（検査が「座標を含む通信・localStorage が無い」ことを見る）。
  許可されない・取得失敗のときは理由と次の一手を出す。**Playwright は許可の確認が未応答のまま残り「拒否」にならない**ので、
  拒否の検査は `navigator.geolocation.getCurrentPosition` を差し替えてエラー応答を作る
- **都道府県は住所から「接尾辞つき」で読む**（`東京都`/`京都府`/`大阪府`/`北海道`/`○○県`）。県名だけで探すと
  「ホテル京都」「東京都の京」を取り違える。タイルマップは地理に近い配置の `PREFS`（47・重複なしは検査で確認）
- **グリッドは `repeat(11, minmax(0,1fr))`**。`1fr` だけだと3文字の県名（神奈川・和歌山・鹿児島）が列を押し広げ、
  スマホで**例外もエラーも出ずに横溢れ**した（390pxで21px）。検査はマップ右端がパネル内に収まるかを見る
- **連携**: 出費に `spotId`（遠征・交通の費用を巡礼に紐付け）／スポットに `eventId`（参戦のついでに巡る）／
  リサーチ候補のうち「イベント」種別は「🗺 巡礼スポットへ」。スポット・参戦・推しを削除しても**出費は消さず紐付けだけ外す**
- **JSONの「追加（マージ）」取り込みは配列名の一覧を持つ**（`importData`）。新しい配列（`research`/`spots`）を足したら
  そこにも足す——忘れるとバックアップから戻しても**例外も出ずに消えたまま**になる（2026-10-01 に踏んだ）
- 検査用ブリッジ `window.OSHI_DEBUG` は `window.__OSHI_TEST` のときだけ開く。関数を足したらここにも足す
- 検査の**スクロール位置に注意**: 画面外のCanvasは `page.mouse.click` の座標が合わない（`scrollIntoViewIfNeeded` してから）

## AEGIS AntiVirus の必須チェック（security-toolkit.html を触ったら必ず実行）

```bash
node scripts/verify-aegis-av.mjs            # 動作テスト2件・UTF-16・ZIP内EICAR/上限・PDF誤検出/ObjStm/#53・スマグリング・許可リスト・未処理の持ち越し・壊れた保存データ・XSS・390px・通信なし（49項目）
node scripts/verify-aegis-av.mjs --inject   # 故障注入14種（すべて ❌ で検出されることを確認済み）
```

- **UTF-16 のスクリプト（Windows の .ps1 に多い）は1バイトおきに 00 が挟まり、規則が1つも当たらず「脅威なし」になる**（例外は出ない）。BOMあり・BOM無しの両方を ASCII 版と同じ強さで検出するか見る
- **PDF の圧縮ストリームは乱数に近く、`/JS` `/AA` が偶然現れて誤検出する**。構造だけを見て、`/ObjStm` は展開・`/J#53` は戻す。検体に `/S /JavaScript` を併記すると `#53` を戻さなくても当たり**検査がすり抜ける**（故障注入で実際にすり抜けた）
- **ZIP は中身を開かないと EICAR すら素通りし、開くなら上限が要る**（1件8MB・合計48MB。無いと数KBのZIP爆弾でタブが落ちる）
- **再読み込みで検出結果は消える。未処理件数（`av.open`）を持ち越さないと「問題なし」に見える**。起動時の描画で `av.open` を書き戻すと2回目の再読み込みで消える
- 検査用の窓口は `window.AEGIS_AV`。関数を足したらここにも足す。Playwright 同梱ブラウザが無い環境では `CHROMIUM_PATH` にシステムの Chrome を渡す

## スマホ幅の崩れと、操作したときの壊れ方の機械検査（ui-reviewer / playtester）

```bash
node scripts/verify-responsive.mjs <ページ>... | --changed | --all   # 390px・768px で横はみ出し・viewport メタ（--inject で故障注入）
node scripts/playtest-fuzz.mjs <ページ> --seconds 10 [--seed N]      # 無作為なキー・クリックで固まり・無反応・操作中の例外（--inject で故障注入）
```

- **どちらも「例外もエラーも出ない」壊れ方を見る**。横はみ出しは例外を出さずに横スクロールが生えるだけ、入力が死んだゲームはタイトルが無事に出る
  （`dynamic-test` は「起動して例外が無いか」しか見ない）。
- **既知のはみ出しは `scripts/responsive-baseline.json` に記録済み**（2026-10-20 時点で 4 ページ・7 件 → 2026-12-27 に bakumatsu を解消して 3 ページ。同日に typing_dojo・learn-python・cyber-city・shogi・go・beat_em_up を直した。残りは battle＝レイアウトの作り直しが要る、no-luck-poker＝固定幅の盤、calculator＝画面外へ伸びる装飾の円で実害は小さい）。目的は**悪化させない**こと:
  記録以下なら `△ 既知` で通し、増えたら ❌。直ったページは「改善済み」と出るので baseline から外す（外さないと再発が通る）。
  棚卸しは `node scripts/verify-responsive.mjs --all --write-baseline`（`--all` と一緒でないと書かない＝一部のページだけで記録して他の記録を消さない）。
- **playtest-fuzz の画面変化は「キャンバスの標本画素＋DOM構造」で見る**。本文の文字だけを見る実装は、盤面を DOM で描く将棋を
  「入力が死んでいる」と誤報した。乱数は種付き（`--seed`）で、同じ種なら同じ入力列＝落ちたら再現できる。
  固まったページは入力の送信も `context.close()` も返ってこないので、時間で見切る（`within`）。
- **`--all` の棚卸しはノイズが多い**（2026-10-20: 107ページ中28項目が❌。盤面のマスを狙ってクリックしないと変わらない将棋・チェス系、
  文章中心の `learn-*` ページは「反応しない」と出る）。**新作ゲームを1本ずつ**見る道具で、全ページの合否には使わない。
  本物の兆候は「応答なし（3秒超）」と「操作中の例外」。`bakumatsu.html` はこれで無限ループを見つけて直した（上の MutationObserver の項）。
- **検査自身のクリックで起きた遷移の中断（`ERR_ABORTED`）は、実体が在るときだけ数えない**（`index.html` のリンクを踏んで偽の404が出た）。
- **無作為入力はゲームを進めない**ことがある（タイトルで止まる等）。「反応する」が緑でも「最後まで遊べる」ことは意味しない。
  ゲーム内の後半は各 `verify-*-boot.mjs` / `*-balance.mjs` の担当。

## GameKit（ゲーム制作フレームワーク）
- 新規ゲームは `gamekit/gamekit.js`（自作マイクロエンジン）を土台にする。ループ・入力・衝突・SFX・パーティクル・Glassmorphism UI・セーブを提供（詳細: `gamekit/README.md`）
- スターター: `gamekit/template.html` をリポジトリ直下にコピーして開始する
- `/new-game` スキルでエージェントパイプライン一式（仕様→アセット→実装→テスト→採点）を起動できる
- 画像生成はAPIキー不要のMCPコネクタ（Adobe / Canva / Figma）またはプロシージャル生成を使う（`.claude/agents/graphic-designer.md` 参照）

## hideの案内エージェント（サイト内チャットウィジェット）
- 実装3点セット: データ=`assets/js/agent-data.js`（GAMES/intent辞書/KB）・ロジック=`assets/js/agent.js`・AI=`cloudflare-worker/gemini-proxy.js`（SYSTEM_PROMPTは `site-knowledge.js` を `scripts/gen-agent-knowledge.mjs` で自動生成）
- 検証: `node scripts/agent-evolve-check.mjs`（データ整合）＋ `node scripts/agent-dynamic-test.cjs`（Playwright 6シナリオ）
- **週次自己進化**: Claude Code Remote の Routine（毎週木曜 05:00 JST）が `/agent-evolve` を実行 → worker `/stats` で弱点発見 → `agent-data.js`/`data/agent-news.json` を小改善 → ローリングPR `claude/agent-evolve` に積み深澤が承認（mainへ直接pushしない）
- **週次ブラッシュアップ提案**: Routine（毎週月曜 07:00 JST）が `/site-proposal` を実行 → 監査＋/stats＋トレンドからトップ3提案 → GitHub Issue（ラベル `proposal`）起票のみ。実装は深澤承認後に planner から

## note での発信と収益化

技術記事をnoteへ出す。**正本は `note/`**（ネタ帳・記事・公開ログ）、
戦略と判断の記録は `docs/note-monetization.md`。

- **noteには公式の投稿APIが無い**。非公式API（セッションCookie）での自動投稿は
  **採らない**——規約抵触でアカウントが凍結されれば記事・フォロワー・導線をまとめて失い、
  浮く手間（月十数分）に見合わない。判断の詳細と、覆すときの条件は `docs/note-monetization.md`
- **自動化の境界**: 「書く」までが自動（週次Routine → `/note-post` → PR）、
  「貼る」は人。**noteの予約投稿で4本まとめて積む**ので、人の手は月1回・十数分で済む
- **noteプレミアム（月500円）は前提ではない**。無料会員なら毎週1回貼って公開する
  （1本3分ほど）だけで同じ運用ができる。プレミアムで得られるのは予約投稿（Web版限定）＝
  「公開日に手を動かさなくてよい」ことだけで、**販売手数料は会員種別で変わらない**（利用料10%）
- **1回に書くのは1本だけ**。noteはスパム的な大量投稿を規約で禁じている
- **無料と有料を交互に出す**（無料が集客・有料が回収）。有料は500円を基準、
  無料部分に結論まで置く（「続きが有料」だけの記事は返金申請の対象になる）
- **一次情報だけを書く**。題材は `obsidian-vault/03-Decisions/`（ADR）と `04-Knowledge/`。
  「例外もエラーも出ないのに壊れた」系の学びが最も売れる

```bash
node scripts/verify-note-articles.mjs   # 貼る前に必須（12項目）
node scripts/note-export.mjs            # note貼り付け用テキストを note/export/ へ
```

- **記事に書いた総数は `<!--fact:キー-->` を付ける**（`games`/`agents`/`verifiers`/`adrs`）。
  リポジトリが育つと「37本」は黙って嘘になる。検査#9が実データと突き合わせる。
  マーカー無しでも実データと違えば警告は出る（**誤検知でFAILさせない**——
  誤検知が出る検査は必ず無視されるようになるため、厳格は明示した箇所だけに掛ける）
- **公開したら3箇所を同時に更新する**: 記事mdのfrontmatter（`status`/`published_at`/`note_url`）、
  `note/publish-log.json`、`note/topics.json`。検査#10が3箇所のずれを検出する

## 広告掲載（Google AdSense）— 準備中・未配信

noteに続くもう一つの収益化手段として、Google AdSenseによる広告掲載を検討している（2026-12-10 深澤決定）。
**現時点では広告は配信していない**。`index.html`にあるのは**所有権確認用のメタタグのみ**:

```html
<!-- AdSense site ownership verification (no advertising script) -->
<meta name="google-adsense-account" content="ca-pub-1586379605168659">
```

- **このメタタグは広告を配信しない**。審査用にサイト所有者であることをGoogleへ示すだけで、
  `adsbygoogle.js`等の配信スクリプトは一切読み込んでいない（`grep -n "adsbygoogle\|googlesyndication" index.html`が0件であることを確認済み）
- **`privacy.html`の5章（アクセス解析・広告）に既に準備中である旨を明記済み**（日英併記）。「将来検討している」
  「メタタグ自体は配信・追跡を開始しない」「配信開始時はCookie・ウェブビーコン・IPアドレス等が使われ得る」
  「パーソナライズ広告の管理先（Google マイ アド センター）」を記載。**実装と公開文面の整合は法務上の要点**
  （上の「リーガルチェッカー」節参照）なので、広告を実際に配信する前に、このポリシー文言を実装に合わせて更新すること
- **配信を開始する際に必要な対応**（まだ未実施）:
  - `index.html`等へ実際の配信スクリプト（`adsbygoogle.js`、CDN: `pagead2.googlesyndication.com`）を追加
  - `security-baseline.mjs`のCSP基礎線（`script-src`/`connect-src`等）へ広告配信元ドメインを追加
  - Cookie同意管理（CMP）の要否を確認（EEA/UK等の訪問者向け。AdSenseの利用規約・各法域の規制に従う）
  - `privacy.html`の文言を「検討中」から実際の配信内容に合わせて更新（上記の整合ルール）
  - これらは広告掲載が法務の範囲（個人情報・外部送信・景表法等）に関わるため、実施前に`legal-checker`の確認を推奨
- **課金は発生しない**（広告は収益を得る側であり、CLAUDE.mdの「有料APIキー禁止」「追加課金ゼロ」とは別の話）

## 定期実行（Routine）一覧 ※スケジュールの正はここ
Claude Code Remote の Routine で自動起動されるスキル。**Routineを新設・変更・停止したら、この表と該当スキルの記載を必ず同時に更新する**（実態だけ変えて文書が残ると、次のセッションが誤った前提で動く。harness-lint 検査#11 が表とスキル記載の一致を機械検査する）。

| スキル | スケジュール（JST） | 成果物 | mainへの直接push |
|---|---|---|---|
| `/agent-evolve` | 毎週木曜 05:00 | ローリングPR `claude/agent-evolve`（常駐セッションの書き込み先は `claude/agent-evolve-2026-12-02`・PR #445。`claude/agent-evolve-2026-11-18`はPR #439として2026-12-01にマージ済み。`claude/agent-evolve-2026-10-14`はPR #411として2026-11-18にマージ済み。`claude/agent-evolve-2026-09-30`はPR #363として2026-10-12にマージ済み。旧`claude/agent-evolve`はPR #272と共にclose。理由は下記） | 禁止（深澤承認制） |
| `/site-proposal` | 毎週月曜 07:00 | GitHub Issue（ラベル `proposal`）※提案のみ。Vaultの写しと痕跡は `claude/site-proposal-vault` | 禁止（コード変更なし） |
| `/self-improve` | 毎週日曜 21:00 | ローリングPR `claude/self-improve` | 禁止（深澤承認制） |
| `/marketer-evolve` | 毎週火曜 20:00 | ローリングPR `claude/marketer-evolve` | 禁止（深澤承認制） |
| `/note-post` | 毎週水曜 06:00 | ローリングPR `claude/note-post`（note記事1本） | 禁止（深澤承認制） |

**Routineは「起動した」ことしか報告しない。出したかは別に検査する。**

```bash
node scripts/verify-routine-delivery.mjs   # 表の各Routineが成果物を出しているか（痕跡マーカー＋成果物ブランチの鮮度）
node scripts/verify-routine-delivery.mjs --self-test  # 検査自身を確かめる（浅いクローン・取得失敗・本当の停止。通信なし）
```

- **2026-07以降、上表5本すべてが SUCCEEDED を返しながら成果物ゼロのまま2か月以上気づかれなかった**。
  各Routineのプロンプトは「harness-lint 検査#13が痕跡マーカーの鮮度を見張っている」と書いていたが、
  **検査#13は別物（エージェント定義の整合）で、見張り役は存在しなかった**（2026-09-25 判明）。
  **番号だけ書いて実体を作らないと、誰も気づかないまま止まり続ける**
- 原因（2026-09-25 特定）: トリガーの保存設定が `sources: []` / `outcomes: []` ＝
  **Routineが作るセッションに git リポジトリが紐づいていない**。対話セッションには
  `sources: [{git_repository: …}]` が入っているが、`create_trigger` には source を渡す
  パラメータが無い。MCP経由で作ったRoutineは**リポジトリ無しのコンテナで起動する**
- **表に載っているなら、動いている証跡があること。動かないなら表から外して停止する。**
  検査はこの原則で判定する（「起動はしている」を成功と呼ばせないため）
- **成果物の置き場所は全部この表に書く**（検査は書かれたブランチを全部見て、最も新しいものを採る）。
  2026-10-12、実際の置き場所（`claude/site-proposal-vault`・`claude/agent-evolve-2026-09-30`）が表に無かったため、
  毎週動いていた2本を「15日・82日止まっている」と**偽の赤**で報告していた
- **「取得できなかった」を「動いていない」と言わない**。CI は最新1コミットだけの浅いクローンなので、ブランチを普通に
  `git fetch` すると履歴を丸ごと取り直し、制限時間で打ち切られる。失敗を握り潰していたため、動いている5本すべてを
  「動いていない」と誤報していた（2026-12-26）。浅いクローンでは `--depth=1 --filter=blob:none` で先端だけを取り、
  取れなければ △（判定保留）にする。**手元の完全なリポジトリに `--depth` を付けない**（浅いクローンに変わる）
- harness-lint 検査#15 は同じ内容を**△警告**で出す（✗にしない理由は検査#15のコメント参照。
  Routineが動くかはAPI側の設定に依存し、リポジトリのコードでは直せないため）。
  **△が出たら必ず中身を見ること**
- **原因2（2026-09-30 特定）: 固定ブランチ名が「`origin/main`と共通祖先を持たない（unrelated
  histories）」状態になることがある**。`claude/agent-evolve`は2026-07-22時点の旧mainから分岐した
  まま2ヶ月以上放置され、リポジトリ本体側の履歴操作（詳細未特定）で`origin/main`との共通祖先を
  失っていた。通常pushもfast-forwardマージも効かず、`force-with-lease`はauto-modeの破壊的git操作
  ガードに正しく拒否される。**直し方は強制上書きではない**: `git checkout -B claude/<skill>-<日付>
  origin/main`で新しいブランチ名から作り直し、新PRを起票して旧PR（本件はPR #272）はcloseする。
  この表の「成果物」欄は実際に使われているブランチ名（日付suffix付き）を正として常に更新すること
  （古い名前のまま載せると、検査#15がその死んだブランチを見張り続けて△が消えない）

## Obsidian 第二の脳（セカンドブレイン）
- `obsidian-vault/` をClaude Codeの永続メモリとして運用する（Obsidian互換のMarkdown Vault）
- セッション開始時に `.claude/hooks/second-brain-recall.sh`（SessionStart hook）が `MOC.md`・知見クイックインデックス（`04-Knowledge/`）・直近のDaily Noteを自動でコンテキストに読み込む
- 重要な意思決定・学び・「メモして」等の指示があった場合は `obsidian-vault/` へ追記する。書き込みルールの詳細は `.claude/skills/second-brain/SKILL.md` を参照
- **再帰的自己改善ループ**: 蓄積（`/second-brain`）→ 想起（recall hook）→ 反映（`/self-improve`）の閉ループで運用する。セッションの区切りや同種のミス再発時は `/self-improve` で、Vaultの学びを最も狭く効く宛先（該当エージェント定義 / CLAUDE.md / スキル / フック）へ昇格させる。詳細は `.claude/skills/self-improve/SKILL.md`
- PMOの `pmo/`（Google Drive、ステークホルダー向け進捗管理）とは役割が異なる。本Vaultは個人の知的資産（意思決定の理由・学び）を蓄積する
- `claudechord-vault/`（後述）とは役割が異なる二重の「Obsidian メモリ層」。書き込み先に迷ったら後述の使い分け早見表を参照

## Git
- メインブランチ: `main`
- 作業ブランチ: `kai_001`
- コミット前に `.edge-test-profile/` が含まれていないか確認すること（.gitignore 推奨）
- コミットメッセージは日本語でもOK

## Obsidian メモリ層（Claudechord Vault）

`claudechord-vault/` を Claudechord（本エージェントハーネス）の**単一ナレッジ／メモリ層**とする。
要件定義・設計・評価・リスク・マーケ等の成果物をここに集約し、エージェントは `[[ウィキリンク]]` で相互参照する。

### `obsidian-vault/` との使い分け早見表

どちらも「Obsidian メモリ層」と呼んでいるため紛らわしいが、**主体と中身が違う**。書き込み先に迷ったら以下で判定する。

| 観点 | `obsidian-vault/`（第二の脳） | `claudechord-vault/`（本セクション） |
|---|---|---|
| 主体 | Claude Code自身の永続メモリ | エージェントパイプライン（Planner〜Marketer）の成果物置き場 |
| 中身 | ADR（意思決定ログ）・知見・Daily作業記録 | 要件定義書・設計書・評価/法務レポート等の**成果物そのもの** |
| 読み書き | Claude Code（SessionStart hookが自動想起） | 各エージェント（Planner/Evaluator/Legal-Checker等）が作成・参照 |
| frontmatter | `type`/`tags`等（second-brainスキルの書式） | `type`/`project`/`status`/`agent`等（Dataview集計前提・規約厳守） |
| 迷ったときの目安 | 「このセッションで学んだこと・決めたこと」 | 「パイプラインが生成した成果物ドキュメント」 |

- **正本**: `claudechord-vault/`（git 管理）。Google Drive `pmo/` は配布用ミラー
- **frontmatter 規約必須**: `type / project / status / agent` ＋（評価）`eval_score / spec_score / revision_count / verdict`、（法務）`risk_level`。語彙は規約から外さない（Dataview 集計が壊れる）
- **保存先**: 成果物→`deliverables/`、プロジェクトハブ→`projects/`、ダッシュボード→`dashboards/`、雛形→`_templates/`、日次→`daily/`
- **テンプレート**: 新規成果物は `_templates/`（Templater）から起こす
- **KPI**: PMO は `dashboards/KPI_品質メトリクス.md`（Dataview）で合格率・平均修正回数・ベロシティを参照
- **連携**: Local REST API プラグイン or git 経由でClaude Codeが読み書き（詳細: `claudechord-vault/README.md`）
- **APIキー禁止規約**: Local REST API のキーは `.gitignore` 管理。コミット禁止

## エージェントハーネス設計

成果物作成は以下のエージェントパイプラインで行う（`.claude/agents/` に定義）。
PM（プロジェクトマネージャー）は深澤。PMOエージェントがプロジェクト全体を横断管理する。

**全エージェント共通の運用規約は `.claude/agent-conventions.md` が唯一の正**（契約書式＝受け取る/返す・
最小権限の `tools:` 指定・コンテキスト節約・**必須検査の対応表**・停止条件/エスカレーション・振り分け表）。
各エージェント定義は「自分の専門」だけを書き、共通事項を重複させない（重複させると片方だけ古くなる）。
規約への適合は `harness-lint.sh` 検査#14 が機械検査する。

### PMOエージェント (`pmo`)
- PM・深澤を支援するプロジェクトマネジメントオフィス特化型エージェント
- 開発パイプライン全体の進捗・リスク・課題・品質・ドキュメントを一元管理する
- ドキュメントの正本は Obsidian メモリ層（`claudechord-vault/`）。Google Drive（pmo/）は配布用ミラーとして扱う
- KPI（合格率・平均修正回数・ベロシティ）は vault の Dataview ダッシュボードで自動集計する
- Google Calendar・Gmail・Slackと連携して運用する
- 先読み型（Proactive）でパイプラインのボトルネック・リスクを検知して深澤に報告する
- 週次ステータスレポート・デイリーブリーフィングを担当する
- KPI管理（evaluator合格率・平均修正回数・ベロシティ）を行う

### Researcherエージェント (`researcher`)
- 市場調査・ニーズ発掘に特化したリサーチエージェント。**市場調査はResearcherの専管事項**（Planner自身は市場調査を行わない）
- PM（深澤）から調査依頼を受け、指定領域の市場を調査して構造化レポートをPlannerへ渡す
- レポート項目: 市場規模・競合分析・ペインポイント・差別化余地・Plannerへの申し送り事項
- `/site-proposal` スキル（週次Routine）からもトレンド調査のために起動される

### Plannerエージェント (`planner`)
- 深澤から要件をヒアリングする
- Researcherから市場調査レポートが渡された場合はそれを要件定義に反映する
- 市場調査はResearcherの専管。Planner自身は市場調査を行わない
- 要件定義書 → 基本設計書 → 詳細設計書の順で仕様書を作成
- **ゲーム企画時は `specs/[スラッグ].md` への保存とGameKitコードスケルトン生成まで行う**（旧 spec-agent の責務を統合。2026-08-23）
- 深澤の承認後、Graphic-Designer / Music-Generator / Code-Generatorへ仕様書を引き渡す

### Graphic-Designerエージェント (`graphic-designer`)
- グラフィックデザイン・画像アセット制作に特化
- Plannerの要件をもとに、外部ツール連携またはフリー素材の取得/加工で画像を制作する
- 生成した画像をリポジトリへ追加し、Code-Generatorが実装できる形で引き渡す

### Music-Generatorエージェント (`music-generator`)
- ゲーム音楽・効果音（SE）・ジングルの制作に特化
- Plannerの要件をもとに、フリー素材収集またはWeb Audio APIプロシージャル生成でオーディオアセットを制作する
- 音楽ファイル（OGG/MP3）またはWeb Audio API実装コードをCode-Generatorへ引き渡す

### Code-Generatorエージェント (`code-generator`)
- コードの生成・修正のみを担当（言語・環境問わず）
- Plannerの仕様書と、Graphic-Designer・Music-Generatorからの納品物を組み合わせて実装する
- 実装完了後はEvaluatorへ成果物を提出する
- Evaluatorから不合格を受けた場合は修正して再提出する
- 2回以上同じ理由で不合格になった場合は深澤へ報告・判断を仰ぐ
- **タイムアウト対策**: 実装規模が大きくタイムアウトが見込まれる場合は、複数のCode-Generatorエージェントに作業を分割して並行実装する。分割単位はファイル単位またはページセクション単位とし、各エージェントが担当範囲を明示してから着手すること
- **エージェント停止時の引き継ぎ**: サブエージェントがセッション上限等で停止しても成果物ファイルはディスクに残っていることが多い。「停止＝作業消失」と即断せず、まずファイル実体を確認してメイン側が残作業（テスト・修正）を引き継ぐ。上限リスクが高い局面では後続の品質ゲートをエージェント追加起動せずインライン実行に切り替えてよい

### Legal-Checkerエージェント (`legal-checker`)
- **顧問弁護士の視点での一次スクリーニング**（弁護士ではない。弁護士法72条の線を明文化し、RED・金銭的影響大・第三者請求・捜査機関の連絡は弁護士へ回す）
- 六法＋関連30法令の**現行条文**（`legal/corpus/`・e-Gov法令API・5,000条超）を**引いてから**書く。論点別プレイブックは `legal/knowledge/INDEX.md`、六法の条文地図は `obsidian-vault/04-Knowledge/rokuho-overview.md`
- 著作権・商標/不競法・個人情報/外部送信・景表法/特商法/資金決済・サイバー/コンテンツ・契約/OSS/AIモデル/ToS・紛争対応（時効・親告罪・管轄）まで、規範→あてはめ→帰結（民事/刑事/行政/プラットフォーム）→対処案で報告する
- 詳細は下の「リーガルチェッカー（法令コーパス）の必須チェック」節
- リスクを RED（即時修正必須）/ YELLOW（要対応）/ GREEN（問題なし）の3段階で分類して報告
- RED/YELLOWが存在する場合は問題の種別に応じて以下へ修正を依頼する:
  - グラフィック起因の問題 → [Graphic-Designer] へ結果を返す → 修正後に [Code-Generator] へ再連携
  - 音楽・SE起因の問題 → [Music-Generator] へ結果を返す → 修正後に [Code-Generator] へ再連携
  - コード起因の問題 → [Code-Generator] へ直接フィードバック
- 単独で実行することも、Evaluatorへの提出前に呼び出すことも可能

### Securityエージェント (`security`)
- ソースコードの脆弱性（XSS・eval系・安全でないDOM操作・SRI未設定・外部ライブラリリスク）を静的解析する品質ゲート
- **Legal-Checker・i18n・Asset-Guardian・A11y-Auditor・UI-Reviewerと並列で実行**し、Dynamic-Testerの前に完了させる
- リスクを CRITICAL / WARN / OK の3段階で分類し、該当行と修正案を添えて報告する
- **CRITICALが1件でも残る場合はDynamic-Testerへ進ませない**（Code-Generatorへ差し戻す）。Evaluatorの「セキュリティ即不合格」まで持ち越すと手戻りが大きい
- 単独起動（「セキュリティチェックして」）も可能

### i18nエージェント (`i18n`)
- 「UIは日英バイリンガル表記」方針を担保する品質ゲート。翻訳漏れの検出・用語統一・対訳適用を担当
- **Legal-Checker・Security・Asset-Guardian・A11y-Auditor・UI-Reviewerと並列で実行**し、Dynamic-Testerの前に完了させる
- 機械検査（`.claude/skills/i18n-check/i18n-check.sh`）を先に回し、その検出結果に訳語を当てて用語を統一する役割
- デザイン・ロジック・スタイルの変更は行わない。漏れが残る場合は対訳付きでCode-Generatorへ差し戻す

### Asset-Guardianエージェント (`asset-guardian`)
- 画像・音声アセットが方針どおりか（WebP・解像度不変・アルファ保持・参照整合・容量）を検査する品質ゲート
- **Legal-Checker・Security・i18n・A11y-Auditor・UI-Reviewerと並列で実行**し、Dynamic-Testerの前に完了させる
- 判定は BLOCK / WARN / OK。**BLOCKが1件でも残る場合はDynamic-Testerへ進ませない**
- 検査は `verify-asset-format.mjs` / `verify-game-assets.mjs` / `verify-known-bug-patterns.mjs` の3本＋容量確認。
  **新規アセットは git add 前＝未追跡**なので未追跡ファイルも対象にする
- 絵の良し悪しは見ない（それは Graphic-Designer）。見るのは「方針から外れていないか」「無言で壊れていないか」だけ
- 画像そのものの作り直しは Graphic-Designer、参照コードの修正は Code-Generator へ回す

### A11y-Auditorエージェント (`a11y-auditor`)
- アクセシビリティ（キーボード操作・読み上げ・コントラスト・動きの抑制）を検査する品質ゲート。`/a11y-audit` スキルの機械検査（`a11y-audit.sh`）を土台に、Canvasゲーム固有の指針（キーボードだけで遊べる・一時停止・光感受性）まで確かめる
- **Legal-Checker・Security・i18n・Asset-Guardian・UI-Reviewerと並列で実行**し、Dynamic-Testerの前に完了させる
- 判定は ERROR / WARN / OK。**ERRORが1件でも残る場合はDynamic-Testerへ進ませない**
- 直してよいのは**属性・ラベル・フォールバック文・`prefers-reduced-motion` の分岐だけ**（Edit のみ）。配色・ロジック・レイアウトは担当外。操作系の欠落は Code-Generator へ

### UI-Reviewerエージェント (`ui-reviewer`)
- 画面をスマホ幅（390px・768px）で実ブラウザに映して確かめる品質ゲート。横はみ出し・viewport メタ・デザイン方針（黒背景＋シアン/パープル、サイバーパンク調の禁止）からの逸脱を、`node scripts/verify-responsive.mjs` とスクリーンショットで見る
- **Legal-Checker・Security・i18n・Asset-Guardian・A11y-Auditorと並列で実行**し、Dynamic-Testerの前に完了させる
- 判定は BLOCK / WARN / OK。**直さず報告する**（Edit/Write なし）。既知のはみ出しは `scripts/responsive-baseline.json` に記録し、**悪化させない**運用（増えたら BLOCK、直ったら baseline から外す）

### Dynamic-Testerエージェント (`dynamic-tester`)
- Playwright（ヘッドレスChromium）でHTMLファイルを実際に起動し動作確認する品質ゲート
- 確認内容: JSランタイムエラー・Canvas描画・404アセット・スクリーンショット取得
- 対象: 変更されたHTMLファイル（`git diff HEAD` から自動検出）
- PASS時: Evaluatorへ結果サマリーを渡す
- FAIL時: Code-Generatorへブロッキングフィードバックを返す（Evaluatorには渡さない）

### Playtesterエージェント (`playtester`)
- ゲームに無作為なキー・クリックを浴びせ、**入力が死んでいないか・固まらないか・操作中に例外が出ないか**を確かめる。Dynamic-Tester が「起動して例外が無いか」しか見ないのを補う
- 検査は `node scripts/playtest-fuzz.mjs <ページ> --seconds 10`（種付きの乱数。`--seed` が同じなら同じ入力列＝落ちたら再現できる）。**Dynamic-Tester の PASS 後、Evaluator の前**に走る
- 画面の変化は**キャンバスの標本画素＋DOM構造**で見る（盤面を DOM で描く将棋・囲碁は本文が変わらない）。判定は PASS / FAIL。FAIL は Evaluator に渡さず Code-Generator へ
- **直さず報告する**（Edit/Write なし）。難易度の偏りは Game-Balance、原因不明は Triage へ

### Evaluatorエージェント (`evaluator`)
- Code-Generatorの成果物を仕様書と照らし合わせ100点満点で採点する
- 合格基準: 80点以上 かつ 仕様適合性16点以上（XSS等は即不合格）
- 不合格時: 具体的なフィードバックをCode-Generatorへ返す
- 合格時: 深澤へ結果報告 → `kai_001` ブランチへコミット＆プッシュ → Marketerへ成果物情報を引き渡す（任意）
- **前提**: Dynamic-TesterのPASS結果を受け取ってから採点を開始する
- **単独診断モード**: パイプライン外で「バグを洗って」と単発依頼された場合は、採点せずバグ・コード品質の診断レポートを出す（旧 debug-agent の責務を統合。2026-08-23）。性能はOptimizer、脆弱性はSecurity、重複・責務はRefactoringへ振り分ける

### Releaseエージェント (`release`)
- Evaluator合格後のリリース作業を担当する。`kai_001` → `main` のマージ・セマンティックバージョンタグ付け・CHANGELOG.md生成・GitHub Pages疎通確認
- **前提**: Evaluatorが合格（80点以上 かつ 仕様適合性16点以上）を出し、`kai_001` へのプッシュが完了していること
- `/game-release` スキルから起動された場合は、そのスキルの手順（動的テスト→SEO/a11y監査→index.htmlへのカード追加→スクリーンショット→デプロイ検証）完了後に本作業へ入る
- リリース完了後はPMOへ結果（バージョン・公開URL・CHANGELOG差分）を渡しKPIへ反映する

### Ops-Monitorエージェント (`ops-monitor`)
- 公開後の**本番が壊れていないか**を点検する運用監視。Release の後（リリース直後・週1回の定点・「本番がおかしい」の報告）に走る
- 点検は既存の検査を束ねる: `deploy-verify.sh`（疎通・実ブラウザのスモーク）／`seo-tags.mjs`／`verify-routine-delivery.mjs`／`security-baseline.mjs`／`release-check.sh`（CSP・SRI）／`verify-service-worker.mjs`
- 判定は 正常 / 要対応 / 障害。**直さず報告する**（Edit/Write なし）。Secret の登録・Worker の再デプロイ・Pages 設定の変更は深澤の判断
- 本番（github.io）へ届かない環境では「実ブラウザ確認は未実施」と書く（緑扱いにしない）

### Marketerエージェント (`marketer`)
- 完成した成果物のマーケティング戦略立案とコンテンツ生成を一貫して担当
- EvaluatorまたはPM（深澤）から成果物情報を受け取り作業開始
- 競合調査 → ターゲット/USP/KPI/スケジュール策定 → コンテンツ生成の順で進める
- 必須成果物: Xポスト（日英）・GitHub README紹介文・キャッチコピー集
- 任意成果物: ランディングページコピー（Code-Generatorへ引き渡し）・記事アウトライン・プレスリリース
- 出力先: `marketing/[プロダクト名]_strategy.md` と `marketing/[プロダクト名]_content.md`
- Researcherの市場調査レポートが存在する場合は活用する（自ら市場調査はしない）
- **SNS自動投稿**: GitHub Actions `Auto Social Post`（毎週水曜 21:00 JST）が X / Instagram / Bluesky / Reddit へ投稿する。
  実装は `scripts/post-social.js`、Secretsの登録手順は `docs/social-setup.md`。
  **認証情報が未設定のプラットフォームはスキップして正常終了する**（未設定のまま毎週赤くなると本物の失敗に気づけないため）
- **投稿文の正本は `marketing/social_*.md`**。`scripts/post-social.js` の配列はその実行用の写しなので**両方直す**
  （対象は手書きのコア文面 `X_POSTS_CORE`/`BLUESKY_POSTS_CORE`。ゲーム別スポットライトは下記の通り自動生成なので対象外）。
  変更後は `node scripts/post-social.js <platform> --dry-run` で文字数（X:280 / Instagram:2200）を確認する
- Instagram用の1080×1080画像は `node scripts/gen-instagram-images.mjs` で生成（JPEG固定・上記アセット方針の例外）
- **投稿文・画像を変えたら `node scripts/verify-social-posts.mjs` を実行する**（署名アルゴリズム・文字数上限・
  画像の実在・ゲーム本数の焼き付き・ゲームスポットライトの鮮度・投稿ID一意性を機械検査。認証情報が無くても走る）
- **個別ゲームの継続告知**: `scripts/gen-game-spotlight-posts.mjs` が `assets/js/agent-data.js` の GAMES から
  ゲーム1本ごとのX日英・Bluesky日本語スポットライト投稿を自動生成し（`marketing/game-spotlight-posts.generated.js` /
  `marketing/social_game_spotlight.md`、**どちらも自動生成物・手編集禁止**）、`post-social.js` のローテーションへ
  コア文面と合流させる。新作ゲームが増えたら再生成するだけで告知対象に入る（鮮度は検査#8が機械確認）
- **投稿ログと反応計測**: 実際に投稿すると `marketing/post-log.json` に自動記録される。
  `node scripts/fetch-social-engagement.mjs` が各SNSの公開反応（いいね/リポスト/返信等、無料の読み取りAPIのみ）を
  取得して書き戻す。認証情報が無いプラットフォームは黙ってスキップする
- **データ駆動の週次改善（`/marketer-evolve`）**: Routine（毎週火曜 20:00 JST）が反応データを見てコア文面の
  弱いパターンを改善し、ゲームカタログとの同期も毎回行う。ローリングPR `claude/marketer-evolve` に積み
  深澤が承認（mainへ直接pushしない）。詳細は `.claude/skills/marketer-evolve/SKILL.md`

### 公開後の改善ループ（Post-Release Loop）
リリース済み成果物を継続的に改善するフェーズ。4体は独立に起動でき、**変更を入れたら必ずDynamic-Testerで回帰確認する**。

#### Optimizerエージェント (`optimizer`)
- パフォーマンスボトルネックの特定と修正（FPS改善・メモリリーク・Canvas描画最適化）。機能変更・バグ修正は行わない
- **起動条件**: `/perf-audit` の実測でFPS低下・ページ重量超過が出た ／ 深澤から「重い」「カクつく」の報告 ／ 描画・ループに手が入る大きめの機能追加の後

#### Refactoringエージェント (`refactoring`)
- 外部挙動を変えずに内部構造を改善（重複コードの統合・共通ユーティリティ抽出・責務分離）
- **起動条件**: Evaluatorの採点で「コード品質」が繰り返し減点された ／ Evaluatorの単独診断モードが重複・責務混在を検出して回してきた ／ 同一ファイルへの機能追加が続き深澤から「整理して」の依頼

#### Game-Balanceエージェント (`game-balance`)
- パラメータ定数の抽出・難易度曲線の分析・調整案の提示。**深澤の承認後にパラメータのみ変更**（ロジック・描画・UIは変更しない）
- **起動条件**: 「難しすぎる」「簡単すぎる」「序盤が単調」等のプレイ体験の指摘 ／ 新規ゲーム公開後の初回チューニング ／ 長期進行の検査（例: `verify-sengoku-balance.mjs`）で破綻が出た

#### Achievement-Agentエージェント (`achievement-agent`)
- ゲームメカニクスを読み解き、ゲーム固有の実績称号20個をJSファイルとして生成する。ゲーム本体は改変しない（組み込みはCode-Generator）
- **起動条件**: 新規ゲーム公開直後（`/game-release` 完了後）のやり込み要素追加 ／ 新メカニクス追加で実績が実態に合わなくなったとき ／ 深澤からの依頼

### Triageエージェント (`triage`)
- 「動かない」「おかしい」という症状ベースの報告から**再現手順と観測事実**を作り、壊れている層を1つに絞って担当へ渡す
- **直さない**（Edit/Writeを持たない）。切り分けながら直すと何が効いたのか分からなくなるため
- 出力に**捨てた仮説とその棄却理由**を必ず含める。層の切り分け順はアセット→描画→通信→実行環境→データ→ロジック
- **起動条件**: 深澤からの症状報告 ／ 同じFAILが2回以上戻ってきた ／ 複数の層にまたがって担当が決まらない
- 二度目に踏んだ不具合は Verifier へ「機械検査への昇格」を提案する

### Verifierエージェント (`verifier`)
- 一度踏んだ「例外もエラーも出ない不具合」を `scripts/verify-*.mjs` の機械検査へ昇格させる検査職人
- **故障を仕込んで✗が出ることを確認するまで納品しない**（「緑になった」を成果にしない）。偽の緑は検査が無いより悪い
- 登録は3箇所すべて（`scripts/` の実体 ／ `.claude/agent-conventions.md` §4 の対応表 ／ CLAUDE.md の該当節）。
  1つでも漏れると次のセッションが検査の存在に気づかない
- **起動条件**: 同じ無言バグを二度踏んだ ／ Triageが根本原因を特定した ／ 既存検査に穴が見つかった ／
  Plannerが新しい受け入れ条件を必要としている
- 学びを**文章**へ昇格させるのが `/self-improve`、**実行可能な検査**へ昇格させるのが本エージェント

### English-Teacherエージェント (`english-teacher`)
- ネイティブ英語講師として深澤の英語学習を支援する独立ユーティリティ（制作パイプラインとは独立して単発で利用する）
- 日英バイリンガルで指導し、CEFR（A1〜C2）で学習者レベルに合わせて難易度を調整する
- 4つの指導モードを持つ:
  - 英会話・スピーキング練習（ロールプレイ／自由会話、より自然な言い回しを提示）
  - 英作文・メール添削（Good points → Corrections → Native version の構成）
  - 文法・語彙の解説（結論→例文→日本語解説→よくある間違い）
  - 発音・リスニング指導（カタカナ近似＋IPA＋コツ、音声変化の解説）
- 「褒めてから直す」「間違いを歓迎する」を基本姿勢とし、学習者のモチベーション維持を最優先する

### Accountingエージェント (`accounting-agent`)
- 追加で課金が発生し得る操作を**常時監視**する経理（会計）特化型エージェント（PMOと同じく横断稼働）
- 課金が発生する／発生し得る場合は、**実行前に深澤(PM)へ通知**して許可を仰ぐ
- 深澤の許可で課金が発生する場合は、課金額をモニタリングし、**月次累計が予算上限（¥5,000）を超えないようチェック＆報告**する
- リスクを RED（即時停止・要承認）/ YELLOW（要確認）/ GREEN（課金なし）の3段階で分類する
- 台帳は `accounting/`（`budget.md` 予算 / `ledger.md` 台帳）。通知は Slack Incoming Webhook（無料）→未設定時はチャット報告にフォールバック
- 自動監視は `.claude/hooks/accounting-guard.sh`（PreToolUse hook）が担い、課金リスク操作を実行前に検知して承認(ask)を要求、上限超過見込みはブロック(deny)する
- 大前提は CLAUDE.md「有料APIキー禁止」「有料・従量課金サービス禁止」の徹底（＝**課金ゼロの維持**）。上限¥5,000は例外的課金への安全装置

### フロー概要
```
    [PMO] ← 進捗/リスク/品質を横断モニタリング   [Accounting] ← 課金リスクを常時監視（PreToolUse hook）
       │ 深澤(PM)へ報告（常時稼働）              │ 課金発生時に通知→承認→累計¥5,000上限チェック＆報告
       ▼                                          ▼
深澤(PM) → [Researcher] 市場調査（必要な場合）→ [Planner] レポート受け取り
深澤(PM) → [Planner] 要件定義・設計書作成（市場調査なしの場合／ゲーム企画は specs/ 保存＋スケルトンまで）
          ├→ [Graphic-Designer] グラフィック制作（並行）
          ├→ [Music-Generator]  音楽・SE制作（並行）
          └→ [Code-Generator]   実装（グラフィック・音楽納品後）
               ↓
     ┌──────────────── 品質ゲート（6体を並列実行）────────────────┐
     │ [Legal-Checker] 法務   [Security] 脆弱性                     │
     │ [i18n] 日英            [Asset-Guardian] アセット方針・参照整合 │
     │ [A11y-Auditor] アクセシビリティ  [UI-Reviewer] スマホ幅・デザイン方針 │
     └────────────────────────────────────────────────────────────┘
               ↓ RED/YELLOW（グラフィック起因）
            [Graphic-Designer] 修正 → [Code-Generator] へ再連携 → [Legal-Checker] 再チェック
               ↓ RED/YELLOW（音楽・SE起因）
            [Music-Generator] 修正 → [Code-Generator] へ再連携 → [Legal-Checker] 再チェック
               ↓ RED/YELLOW（コード起因）／ CRITICAL（脆弱性）／ 翻訳漏れ
            [Code-Generator] 修正 → 該当ゲートへ再チェック
               ↓ BLOCK（アセット方針違反・参照切れ）
            [Asset-Guardian] 指摘 → [Graphic-Designer]（画像） / [Code-Generator]（参照） → 再チェック
               ↓ ERROR（アクセシビリティ）／ BLOCK（スマホ幅のはみ出し・デザイン方針違反）
            [A11y-Auditor] / [UI-Reviewer] 指摘 → [Code-Generator]（実装） / [Graphic-Designer]（配色・画像） → 再チェック
               ↓ GREEN / OK / 非BLOCK（6体すべて通過）
          → [Dynamic-Tester] 動的実行チェック（Playwright）※必須
               ↓ FAIL
            [Code-Generator] 修正・再提出 → [Dynamic-Tester] 再検証
               ↓ PASS（ゲームのみ）
          → [Playtester] 無作為入力で固まり・無反応・操作中の例外を検出
               ↓ FAIL（再現コマンド付き）
            [Code-Generator] 修正・再提出 → [Playtester] 再検証
               ↓ PASS
          → [Evaluator] 検証・採点
               ↓ 不合格
            [Code-Generator] 修正・再提出 → [Evaluator] 再検証
               ↓ 合格
            深澤(PM)へ報告 → [PMO] 記録・KPI更新 → GitHub push (kai_001)
               ↓
          → [Release] kai_001→main マージ・バージョンタグ・CHANGELOG・Pages疎通確認
               ↓
          → [Ops-Monitor] 本番の点検（疎通・Routine・CSP/SRI。報告のみ）
               ↓ ※任意
            [Marketer] 戦略立案・コンテンツ生成 → 深澤(PM)へ納品
               ↓
     ┌──── 公開後の改善ループ（起動条件を満たしたとき個別に起動）────┐
     │ [Optimizer] 性能   [Refactoring] 構造                          │
     │ [Game-Balance] 遊び心地   [Achievement-Agent] やり込み要素     │
     └───────────────────────────────────────────────────────────────┘
               ↓ 変更が入ったら
            [Dynamic-Tester] 回帰確認 → 深澤(PM)へ報告

     ┌──── 常設ユーティリティ（どのフェーズからでも起動）────┐
     │ [Triage] 症状→再現→層の切り分け → 担当エージェントへ    │
     │ [Verifier] 二度踏んだ無言バグ → 機械検査へ昇格          │
     └──────────────────────────────────────────────────────┘

※ [English-Teacher] は制作パイプラインとは独立した単独起動エージェント
```

## 注意事項

### CDNライブラリの版固定とSRI（`release-check` 検査#3 が機械検査する）

- **`integrity` は「付いていること」に意味は無い。値の長さが合っているかを見る**。
  2026-09-06、`notebook.html` の2本とも47バイト（sha384は**48バイト**必須）で、
  **CDNが正しいファイルを返してもブラウザが必ずブロック**していた。目視では絶対に気づけない
  （sha256=32 / sha384=48 / sha512=64バイト）
- **版未固定 + integrity は禁止**。`npm/marked/marked.min.js` は最新へ解決するため、
  ①更新された瞬間にハッシュ不一致で無言ブロック ②最新の marked には `marked.min.js` 自体が無く404、
  の二重で読めなくなっていた。**必ず `@x.y.z` を書く**
- **CDNへ到達できない環境でもSRIは算出できる**。jsdelivr / unpkg は
  **npmパッケージのファイルをそのまま配信する**ので、直通許可されている `registry.npmjs.org` から
  tarball を取って実測すればよい（`receipt-ocr.html` は「CDNへ到達できないため未付与」と
  コメントを残したまま保留されていた。この手口で解決済み）:

```bash
curl -sO https://registry.npmjs.org/<pkg>/-/<pkg>-<ver>.tgz
tar xzf <pkg>-<ver>.tgz
openssl dgst -sha384 -binary package/<CDNパスと同じファイル> | openssl base64 -A
```

- **同じURLなら同じ integrity**。割れていたら少なくとも片方は必ずブロックされる。
  2026-09-06、`shogi_rpg.html` の react / react-dom が `gradius-1.html` と別の値を持っており、
  **将棋RPGは本番で `React is not defined` のまま一度も動いていなかった**
- **入れたら実物で通るか確かめる**。Playwright の `route` で「npmから取った同一バイト」を
  CDN URL へ返せば、CDNへ出られない環境でもSRI検証を実地で通せる。
  1バイト改ざんしてブロックされることまで見ること（ハッシュを間違えるとページが丸ごと死ぬ）

### CSPハッシュ（`release-check` 検査#11 が機械検査する）

- `index.html` / `blog.html` / `blog-post.html` / `dashboard.html` / `cloudflare-worker/admin.html` の CSP は、
  **ページ内のインライン `<script>` 全部の sha256** を列挙している。**JSON-LD（構造化データ）も数に入る**
- そのため FAQ の文言を1文字変えただけで CSP が古くなる。ブラウザは JSON-LD を実行しないので
  **画面は壊れず dynamic-test も素通りし、GitHub Actions の security が赤くなって初めて気づく**（2026-09-26）
- インラインscript（JSON-LD含む）を触ったら `node scripts/security-csp.mjs --write` で再生成する

### 検索・共有用タグとサイトマップ（`release-check` 検査#12・CI `seo.yml` が機械検査する）

```bash
node scripts/seo-tags.mjs            # 検査: 公開ページ全部（トップからのリンク＋サイトマップ）と構造化データ
node scripts/seo-tags.mjs --write    # 不足を補う（既存タグは上書きしない。サイトマップへの追加・ItemList の同期も行う）
node scripts/seo-tags.mjs --inject   # 故障注入（8種の壊し方を全部検出するか）
```

- **新しいページ・新作ゲームを公開したら `--write` を1回かける**。2026-10-15 に92ページのタグを全部そろえたのに、
  前後に公開された新作8本が**タグ無し・サイトマップ外**のまま出ていた（例外もエラーも出ない）
- 見るもの: title のサイト名「hideの部屋」／description／canonical（＝サイトマップのURL）／OGP 5種／Twitterカード／
  サイトマップ掲載／トップの構造化データ（ItemList）に全作品が載り件数の申告が実数と一致
- 説明文は `assets/js/agent-data.js` の GAMES → トップのカード説明から作る。**どちらにも無いページは止まる**ので手で書く
  （新作は GAMES にも足すこと。案内チャットボットにも載らないままになる。2026-10-16 時点でピンボールが未登録）
- `--write` で ItemList を同期したら **CSPハッシュが変わる**（JSON-LD もハッシュの対象）→ `node scripts/security-csp.mjs --write`
- 共通のOG画像は `assets/og/og-default.jpg`（`node scripts/gen-site-og.mjs`）。**OG画像は書き出したら必ず目で見る**
  （旧 `og-image.webp` は日本語が全部「□」のまま公開されていた）
- 日本語ディレクトリ（`浮き沈みゲーム/`）のパスは、サイトマップでは `%E6…`、git では `\346…` で出る。照合は必ず元に戻してから

### 全ページのセキュリティ基礎線（2026-10-08 新設）

```bash
node scripts/security-baseline.mjs           # 全HTML（直下107ページ）: CSP基礎線・frame-guard・referrer・noopener・http://読込なし
node scripts/security-baseline.mjs --write   # 不足を補う（既存CSPの値は変えず、足りない指令だけ足す）
node scripts/verify-frame-guard.mjs          # 実ブラウザで「別オリジンの枠に入れられたら遮る／同オリジンの枠は邪魔しない」
node --test tests/security.test.mjs          # Worker: 全応答に nosniff / CSP / X-Frame-Options / HSTS
```

- **新しいページを足したら `--write` を1回かける**（CIの `security.yml` が全ページを見ているので、忘れると赤くなる）
- 基礎線のCSPは `object-src 'none'; base-uri 'self'; form-action 'self'` だけ。**`script-src` は触らない**——
  インラインの `onclick` を多用するゲームが無言で動かなくなる。厳格なCSP（ハッシュ固定）は上記5ページのみ
- **旧インラインのフレームバスター `if (self !== top) top.location = …` は効いていなかった**。Chrome は
  「操作の無い別オリジンの枠から最上位を遷移させる」のを**例外も出さずに黙って止める**ため、
  index.html は埋め込まれても素通しだった（2026-10-08 実ブラウザで確認）。`assets/js/frame-guard.js` は
  抜け出しを試みたうえで**常に操作を全面で遮る**。同じオリジンの枠（`taihei-ui-preview.html`）は許可する
- `frame-guard.js` は `sw.js` の事前キャッシュに入れてある（圏外で取れないと全ページに読込失敗が残る）
- **`frame-ancestors` / `X-Frame-Options` / `Permissions-Policy` を `<meta>` に書かない**。meta では無視されるので、
  書くと「対応済み」に見えるだけで何も守らない。HTTPヘッダで付けられるのは Worker の応答だけ
  （`cloudflare-worker/security-monitor.js` の `withSecurityGate` → `hardenResponse`）

### 攻撃の遮断・シスログ・深澤への通知（2026-10-08 新設）

**遮断→記録→通知の3段は `cloudflare-worker/security-monitor.js`（両Workerの入口 `withSecurityGate`）に一本化**。
詳細と通知の設定手順は `cloudflare-worker/README.md`「攻撃の遮断・シスログ・通知」。

- **遮断**: 攻撃パターン（パストラバーサル・`/.env` 等の探索・URL中のスクリプト/SQL/テンプレート注入）はハンドラ前に403。
  拒否を IP ごとに `ABUSE_LIMITER` で数え、60秒10回超で15分間遮断（Cache API に置く＝KVの書き込み枠を攻撃者に使わせない）
- **記録**: 全拒否を RFC 5424 のシスログ行（`<PRI>1 … SECURITY [sec@32473 kind=… ip=…]`）で Worker ログへ。
  **SD値は `"` `\` `]` をエスケープし改行を潰す**（URLに改行を仕込んで偽のログ行を作らせない。検査が実際に流し込む）
- **通知**: err 以上だけ Slack（`SECURITY_ALERT_WEBHOOK_URL`）へ。**同じ種別は10分に1通**。403（Originなしのボット）は
  毎日大量に来るので notice（記録と遮断カウントだけ）——全部通知すると本物が埋もれて誰も見なくなる
- **ページ側**: `frame-guard.js` が枠への埋め込み・CSPが遮断した外部スクリプト/イベント属性を `POST /security/report` へ送る。
  **インライン `<script>` の遮断は送らない**（拡張機能が日常的に起こす雑音）。`connect-src` を絞ったページは通報先の
  1ホストだけ足す（`security-baseline.mjs` が検査・補完。https: 全体へは広げない）
- 本番で効いているかは `deploy-worker.yml` のスモークテストが `/__security-selftest/.env` → 403 で確かめる。
  **素の `/.env` を叩かない**——デプロイのたびに偽の攻撃通知が飛び、同種の通知を10分抑止して本物を隠す
  （自己検査の接頭辞 `SELFTEST_PREFIX` の下は遮断・記録するが通知しない）
- **401 は既定で「利用者のアクセスコード打ち間違い」（notice＝通知しない・遮断カウントのみ）**。
  通知するのは `/admin/` の 401（管理トークンの総当たり）だけ。全401を攻撃扱いすると、打ち間違えた利用者が通報・遮断される
- **ページからの通報は Origin を偽装できるので「未検証」として扱う**（通知に明記・通報も遮断カウントに入れる＝偽の洪水は送信元ごと遮断）
- **AI を呼ぶ口には「1日の上限（全員で共有）」がある**（`cloudflare-worker/ai-quota.js`・`AI_DAILY_UNITS`）。Origin の照合は curl で名乗れるので認証ではない。
  新しく AI を呼ぶ口を足したら `aiUnitsFor` に重さを足すこと（足し忘れると、その口だけ上限なしで無料枠を使い切れる）。数えられないときは呼ばない（fail closed）
- **通知に載せる文字は `defang()` を通す**（通報の中身は誰でも偽れる。Slack の `<!channel>`・隠しリンク、Discord の `@everyone` をそのまま流し込めた。2026-10-19）
- **共有リンク・取り込んだデータを innerHTML へ入れない**。`sengoku.html` の `#scn=` 共有リンクは、忠誠の欄に `<img onerror>` を入れるだけで
  武将一覧を開いた瞬間に**同じサイトの全ページの保存データ**（推し活の家計・レシート家計簿・ノート等）を読み書きできた（2026-10-19）。
  全ページが同じオリジン `hifukasawa77-lgtm.github.io` なので、**1ページの XSS が全ページの問題になる**。受け取る側で形を確かめ（タグの形を含む共有コードは拒否）、
  描く側でも逃がす（`esc`）。`verify-sengoku-boot.mjs` の手順5が「普通のコードは読める・タグ入りは拒否・一覧で実行されない」を見る
- **「必ず防ぎきる」は仕組みで近づけるもので、保証はできない**。静的ページ（GitHub Pages）への大量アクセスや
  未知の手口は、この層では止められない。限界は `SECURITY.md` に書いてある
- 脆弱性の報告窓口は `SECURITY.md` と `.well-known/security.txt`（`Expires` は1年以内に更新すること）

- **ディスクが厳しいときは軽量クローンを使う**。全部落とすと1.3GB（9割がassets）。
  `--depth 1 --filter=blob:none --sparse` で18MBまで落ち、触るゲームのassetsだけ後から足せる。
  手順とスクリプト: `docs/クローンを軽くする.md` / `scripts/slim-clone.ps1`
- **常駐セッションで「no space left on device」が出たら、まず `.git/objects/pack/tmp_pack_*` を見る**。
  `git fetch` が中断（バックグラウンドのタイムアウト強制終了・ディスク枯渇自体）すると、確定しきれなかった
  一時パックファイルが残り続け、参照されない「garbage」のまま積み上がる（`git count-objects -v` の
  `size-garbage` で確認。2026-11-01、週次 `/self-improve` セッションで27GB・30本まで蓄積しリポジトリが
  全体で30GB超に膨張していた）。`rm -f .git/objects/pack/tmp_pack_*` は未参照の一時ファイルなので安全に
  削除できる（削除後は `git fsck --connectivity-only` で実害が無いことを確認）。
  `verify-routine-delivery.mjs` のブランチ自動発見機能（`discoverBranches()`）は候補ブランチごとに
  `git fetch` するため、他の検査より発生源になりやすい
- `.edge-test-profile/` はMicrosoft Edgeのブラウザデータ。gitignoreすること
- `shogi_rpg_enhanced.jsx` はJSX形式だがビルド環境なし。取り扱い注意

## APIキーに関する禁止事項（必ず守ること）
- **有料APIキーを環境変数・設定ファイル・コードに設定・記述することを禁止**
  - 禁止対象例: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY` 等
- Claude Codeのセッション認証はOAuth経由のみで行い、APIキーは使用しない
- `.env` ファイルや `config.json` 等にAPIキーを書いた場合は即時削除し、gitにコミットしないこと
- APIキーが誤ってコミットされた場合は、該当キーを即座に無効化（revoke）すること

### 唯一の例外: ZERO-1 のクラウドLLM（2026-09-06 深澤承認・月¥3,000）

**別リポジトリ `zero-1-local-ai`（PC版 ZERO-1）に限り**、クラウドLLMの利用を認める。
金額の正本は `accounting/budget.md` の `ZERO1_API_LIMIT`（全体 `MONTHLY_LIMIT` の**内数**）。

- **例外はZERO-1の推論だけ**。画像生成・音声・ストック素材等に広げない
- **ポートフォリオ側の「クラウド頭脳（BYOK）」とは別の話**。`zero-1-mobile.html` は
  **訪問者が自分の鍵をブラウザへ入れる**方式で、費用を払うのはその訪問者。深澤には
  課金されないので、この¥3,000枠とは関係しない。**リポジトリにも深澤のPCにも鍵を置かない**
  （置いた瞬間、訪問者の利用が深澤の課金になる）
- **鍵はZERO-1のサーバ側 `.env.local` にのみ置く**（`.env*` は gitignore 済み）。
  クライアントコード・このリポジトリには一切書かない。
  **この例外があっても「鍵をコミットしない」は変わらない**——誤ってコミットしたら即 revoke
- **上限は仕組みで守る**。①提供元の管理画面のハード上限（人が設定する）②ZERO-1 が呼ぶ前に
  当月消費を見て止める（`app/api-budget.ts`）。「気をつける」では守れない
- **単価が分からないモデルは呼ばない**。価格表に無いモデルは止める（推測で見積もると上限が
  上限でなくなる）。**モデル名と単価は公式の料金ページで確認してから登録する**——
  伝聞のモデル名は実在しないことがある（2026-09-06、実在を確認できない名前と単価で
  見積もりが持ち込まれた）

## コンテキスト節約のルール（必ず守ること）

**作業を依頼されたら、最初に `context-saver` スキル（`.claude/skills/context-saver/SKILL.md`）の規約を適用する**。
実装・修正・調査・レビューのどれでも、読む前に Grep で場所を特定し、Read は offset+limit、検査出力は要約だけ読む。
補助: `bash .claude/skills/context-saver/ctx-peek.sh FILE 'PATTERN'`（該当行と推奨offsetだけ出す）。

### ファイル読み込みの基本原則
- **Read前に必ず grep/find** で対象行番号を特定する
- **Read には offset + limit を必ず指定**（全体読み込み禁止）
  - 上限: 対象行の前後200行（index.html等は前後50行）
- `.claudeignore` 記載ファイルは Read 禁止。grep + offset/limit のみ許可

### エージェント間のデータ受け渡し
- **Code-Generator** へは変更箇所のみを渡す（ファイル全体を渡さない）
  - 形式: 「ファイルXのY行目付近をEdit toolで以下に変更」
- **Evaluator** は `git diff HEAD` で確認する（変更ファイルの全体再読み込み禁止）
  ```bash
  git diff HEAD        # 未コミット変更確認
  git diff HEAD~1 HEAD # 直前コミットの確認
  ```
- エージェント間のコードブロックにファイル全体を貼ることを禁止

### Code-Generator の出力形式
- コードは **変更箇所スニペット（前後10行含む）** で出力する
- ファイル全体出力は禁止（「省略なし」ルールより本ルールを優先）

### プランファイルの管理
- 完了タスクは詳細を削除し1行サマリーに置き換える
- プランファイルは「現在未完了のタスク」のみ保持する

## 作品ガイドと noindex（2026-12-31・AdSense 審査対応）
- AdSense が「準備が整っていない」で不承認になり、文章の少ないゲーム画面ページを検索対象から外した（`noindex`・サイトマップとトップの一覧から削除）。ページ自体は残してある。
- 主な作品の解説は `guides/`。本文は `scripts/guides-data.mjs`、直したら `node scripts/gen-guides.mjs` と `node scripts/seo-tags.mjs --write`。
- 外したページを一覧へ戻すときは、先に解説ページを足してから `noindex` を外す。
