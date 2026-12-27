---
type: moc
tags: [moc]
---

# 🧠 第二の脳 — Map of Content

hide_0001 Portfolio プロジェクトの記憶ハブ。Claude Codeはセッション開始時にこのファイル・知見クイックインデックス・直近のDaily Noteを自動で読み込む（`.claude/hooks/second-brain-recall.sh`）。

## ♻️ 再帰的自己改善ループ
蓄積（`/second-brain`）→ 想起（recall hook）→ **反映（`/self-improve`）** の閉ループで、学びをハーネス自身の指示に昇格させる。詳細: [[recursive-self-improvement]] / [[0003-recursive-self-improvement-loop]]

## 📁 構成
- `00-Inbox/` — 未整理の一時メモ
- `01-Daily/` — セッションごとの作業記録（`YYYY-MM-DD.md`）
- `02-Projects/` — プロジェクト/ゲーム単位のノート
- `03-Decisions/` — 意思決定ログ（ADR形式）
- `04-Knowledge/` — 再利用可能な知見・ハマりどころ・パターン集

## 👤 本人情報

## 📌 進行中プロジェクト
- [[second-brain-system]] — このセカンドブレイン基盤自体
- [[recursive-self-improvement]] — 学び→反映の閉ループ（自己改善基盤）
- [[guide-agent-evolution]] — 案内エージェントの週次自己進化＋週次サイト提案基盤
- [[幕末風雲記]] — 幕末戦略シミュレーション（スマホ対応・藩論/京都政局/外国勢力/人物/歴史分岐の5システム実装済み）

## 📚 意思決定ログ
- [[0001-second-brain-vault-structure]]
- [[0002-admin-client-auth-unpublish]] — admin画面を公開から除外（静的ホスティングの認証限界）
- [[0003-recursive-self-improvement-loop]] — 学び→反映の再帰的自己改善ループを追加
- [[0004-code-generator-color-scheme-align]] — code-generatorの色指定をCLAUDE.mdに整合（/self-improve初回）
- [[0005-billing-guard-matcher-sync]] — 課金ガードのsettings.json matcherをguard.shと同期
- [[0006-activate-orphaned-skills]] — 孤立5スキルをSKILL.md化して有効化（design整合含む）
- [[0007-harness-lint-automation]] — 手作業監査をharness-lint.shに機械化し/self-improve手順0に
- [[0008-value-drift-lint]] — 色以外の具体値（予算/閾値/ブランチ）ドリフトをharness-lint検査#5で機械検査
- [[0009-daily-hygiene-rule]] — Daily圧縮（recallコンテキスト節約）をsecond-brainスキルの書式ルールへ昇格
- [[0010-skills-expansion]] — スキル一括拡充（8本→23本、監査スクリプト同梱型）
- [[0011-mtime-free-file-selection]] — mtime依存のファイル選択を廃止（recall hook誤想起の修正）＋lint検査#7
- [[0012-canvas-perf-patterns-promotion]] — Canvasパフォーマンス実証知見（メモ化/オフスクリーン合成/attribution）とOG画像知見をスキルへ昇格
- [[0013-release-check-scripts-exclusion]] — release-check検査#2からscripts/を除外＋grep正規表現バグ2件（行頭直書き取りこぼし/BRE `\+` 量指定子）を修正
- [[0014-import-matching-and-grid-verification-promotion]] — CSV取込マッチング（claimedチェック/一括割当）をcodingへ、グリッド×背景整合・BFS到達性の機械検証をgame-devへ昇格
- [[0015-unpromoted-learning-lint]] — 未昇格の学びを含むDailyをharness-lint検査#8で機械検出（警告のみ・非ブロッキング）
- [[0016-daily-coverage-lint]] — Dailyなしの作業日をharness-lint検査#9で機械検出（直近14日・警告のみ）
- [[0017-legacy-agents-tree-removal]] — レガシー.agents/skills/を削除しvideo-editingを正式スキルへ救出
- [[0018-battle-verification-patterns-promotion]] — 合戦バグ群の学び（陣営の絶対基準/縦位置補正/reason別計測/シーン直起動検証）をgame-dev・dynamic-testerへ昇格＋lint検査#8の未昇格マーカー取りこぼし修正
- [[0019-fixed-canvas-mobile-ui-promotion]] — 固定CanvasのモバイルUI対策（パネル拡大＋入力逆変換/ラベル幅フィット）をgame-devへ昇格＋lint検査#8を位置ベース検査へ強化
- [[0020-perf-cost-placement-and-canvas-layout-promotion]] — 前処理コストの置き場所（静止時ベイクの罠/補償ハック撤去）をcodingへ、Canvas絶対座標レイアウトの整合（分岐の全要素更新/描画倍率とレイアウト予約の一致）をgame-devへ昇格＋7営業日分の遡及Daily整備
- [[0021-routine-schedule-single-source]] — Routineスケジュールの正をCLAUDE.md「定期実行（Routine）一覧」へ単一ソース化＋lint検査#11、/self-improveを週次Routine化（日曜21:00 JST）
- [[0022-asset-reencode-safety]] — アセット再エンコードの安全策（切り出し矩形の解像度非依存化・後読みの同時数/上限）＋マップ描画の機械検査を新設
- [[0023-verification-integrity-and-daily-backfill]] — 検査スクリプトの健全性を横断ルール化＋Daily骨組み生成を機械化（backfill-daily.sh）
- [[0024-encoding-and-required-check-guards]] — 文字化け・const二重定義・必須検査の未実行を release-check で機械検出＋検査#4の腐り修正
- [[0025-csv-sync-direction-and-newline-preservation]] — 正本CSVはゲームへ追随（同期は検査FAIL箇所だけ）＋改行/BOM保持・派生列の再生成スクリプト
- [[0026-vault-boundary-docs-and-known-bug-lint]] — claudechord-vault/obsidian-vaultの境界明文化＋肖像index/source-rect直書きを横断機械検査化
- [[0027-chatgpt-proposal-phased-implementation]] — 外部由来の大規模改善提案（ChatGPT）を5フェーズに分割して実装する進め方
- [[0028-agent-consolidation-and-pipeline-placement]] — 重複エージェント2体を統合し孤立7体をパイプラインへ配置＋harness-lint検査#13
- [[0029-dynamic-test-false-failures]] — 動的テストの偽のFAILを一掃（HTTP配信/外部エラー分離/全canvas走査）＋無効なX-Frame-Options metaをJSフレームバスターへ
- [[0030-marketer-social-automation]] — マーケターの成果をSNS投稿まで到達させる（X/Instagram自動投稿＋認証情報なしで走る検査）
- [[0031-verification-cost-and-fast-path-guards]] — 検査の反復コストを実測して速い経路を分離（44秒→1秒）＋抜け道が広がらない検査4件
- [[0032-marketer-data-driven-evolve-loop]] — マーケターを反応駆動の週次学習ループへ（個別ゲーム自動告知＋反応計測＋/marketer-evolve）
- [[0033-note-monetization-automation-boundary]] — noteの自動化境界を「書くまで」に置く（規約リスク＞収益）
- [[0034-agent-contract-and-least-privilege]] — 全エージェントに契約・最小権限・必須検査を導入し検査#14で強制（19体→22体）
- [[0035-self-improve-2026-09-27-promotions]] — Routine修正後初の/self-improve実行。検査#15の盲点修正（ブランチ側成果物を見ていなかった）＋学び5件をverifier/design/seo-audit/CLAUDE.mdへ昇格＋未マージPRバックログ発見
- [[0036-legal-corpus-and-legal-checker-upgrade]] — リーガルチェッカーを法令コーパス（e-Gov・30法令5,459条）＋検査可能な知識ベースで強化。「引いてから書く」・引用を実条文と機械照合・改正ダイジェスト
- [[0037-self-improve-2026-10-04-promotions]] — /self-improve 2回目。Routine全5本成果物確認（検査#15全✓）＋固定ブランチのunrelated histories新パターン発見・CLAUDE.md反映＋Canvas DPR複利膨張バグ昇格＋Vault破損修復＋PRバックログ再点検
- [[0038-self-improve-2026-10-11-promotions]] — /self-improve 3回目。Routine継続確認（3週連続で検査#15全✓）＋grep行アンカーの罠をharness-maintenance-patternsへ昇格＋PRバックログ報告（滞留変化なし・open PR計10本に増加）。**ADR番号は0036との衝突のため0037→0038へ繰り下げ済み**
- [[0039-self-improve-2026-10-18-promotions]] — /self-improve 4回目。予言していたADR番号衝突が別経路（legal-checker強化の0036）で実現し解消＋Vault多重コンフリクト（Daily5件・MOC.md）を統合解決＋WebP違反2回連続発見分は解消確認のみ
- [[0040-self-improve-2026-10-25-promotions]] — /self-improve 5回目。検査#15の「表の更新忘れ」3回目再発を`verify-routine-delivery.mjs`のブランチ自動発見機能で構造的に解消（負のテスト確認済み）＋故障注入の空振り学び（2回目）をverifier.md原則11へ昇格＋Dailyバックフィル5件
- [[0041-self-improve-2026-11-01-promotions]] — /self-improve 6回目。Dailyバックフィル中に**koma_ken.htmlの法務再評価漏れ（RED）を発見**——2026-10-26「音声なし」前提のYELLOW判定が10-30の原作楽曲追加で無効化されたまま公開継続。legal-checker.mdへ「評価の前提が後から崩れたら無効」原則を追加し深澤へ緊急再スクリーニングを推奨
- [[0042-self-improve-2026-11-08-promotions]] — /self-improve 7回目。前回報告したkoma_ken.htmlの法務リスク（RED）が報告から1〜2日で解消されたことを確認——「評価の前提が後から崩れたら無効」原則の実効性が実証された。新規昇格なし
- [[0043-self-improve-2026-11-15-promotions]] — /self-improve 8回目。配色全面変更が深澤に「AIが作った感じ」と拒否される再発（ヘルスログ11-08・トップ刷新11-14の2回目）を発見し、「実装前に1画面だけ確認を取る」をplanner.md停止条件へ昇格
- [[0044-self-improve-2026-11-22-promotions]] — /self-improve 9回目。git一時パックファイル肥大化の2回目再発（27GB→15.5GB）を検知し、harness-lint検査#16として機械検査化（文書化だけでは再発を防げなかったため）＋CLAUDE.mdの事実ドリフト2件修正（agent-evolve PR番号・訪問数カードの集計範囲）＋長期滞留PR 6本のマージを確認
- [[0045-self-improve-2026-11-29-promotions]] — /self-improve 10回目。second-brainの既存ルール（個人の機微情報は書かない）が機械検査なしで実際に違反され公開リポジトリに残っていた事例（fukazawa-profile.md等・PR #442）を発見し、release-check.sh検査#5をメールアドレス検知へ拡張＋自己マッチの不具合も修正。PR #442の早期マージを深澤へ推奨
- [[0046-self-improve-2026-12-06-promotions]] — /self-improve 11回目。前回推奨したPR #442が2日後にマージされたことを確認（loop closure）＋CLAUDE.mdのagent-evolve PR番号ドリフトを修正。新規昇格なし（marketer-evolveのSecrets未登録10週連続・エージェント数ドリフトは再発なしのため見送り）
- [[0047-self-improve-2026-12-13-promotions]] — /self-improve 12回目。自己改善ローリングPR #369がついにマージされた（loop closure）＋長期滞留PR 2本（#271・#345）が深澤判断でクローズされ解消。新規昇格なし
- [[0048-self-improve-2026-12-20-promotions]] — /self-improve 13回目。トップページUnsplash画像（2026-10-13監査Y17）の是正進捗を確認。台帳記録時に「未記録」と誤認しかけたが個別監査レポートに既記録と判明し訂正。新規昇格なし
- [[0049-self-improve-2026-12-27-promotions]] — /self-improve 14回目（149コミット・過去最大）。戦国風雲記の「城主修復が再読み込みで戻る」不具合（health-log/oshikatsu/AEGISでも独立発生）から「修復は控えへの書き戻しまでで一組」をcodingスキルへ一般則化。他2件（偽の赤パターン）は実装セッション側で解消済みのため見送り

## 🧩 知見
- [[claude-md-project-rules]] — `CLAUDE.md` プロジェクトルールの要約
- [[static-hosting-security-limits]] — GitHub Pagesのセキュリティ制約・XSS/escHtmlのハマりどころ
- [[harness-maintenance-patterns]] — ハーネス保守のパターン・ハマりどころ（色ドリフト/スキル/hook2段/bash罠）
- [[web-audio-singing-synthesis]] — Web Audioでの歌声合成（放射特性/音量正規化/広いCanvasのGrid突き抜け/WAV解析で検証）
- [[native-dialog-toplayer-pitfall]] — ネイティブ`<dialog>`のトップレイヤーがposition:fixed要素を隠す不具合と対処
- [[verification-counts-the-wrong-thing]] — 検査が数える対象を間違えると故障注入をすり抜ける
- [[false-red-checks-are-worse-than-none]] — 偽の赤は検査が無いより悪い（必須検査が常に赤いなら、まず検査を疑う）
- [[rokuho-overview]] — **六法（憲法・民法・刑法・商法・民訴・刑訴）の条文地図ハブ**。引いてから書く・改正の罠・弁護士へ回す線。個別: [[rokuho-kenpo]] / [[rokuho-minpo]] / [[rokuho-keiho]] / [[rokuho-shoho]] / [[rokuho-minso]] / [[rokuho-keiso]]
- [[claim-needs-evidence-before-reporting]] — 報告・コメントに書く「事実」は書く前に確かめる（PRの「入っていそう」・偽の根拠コメント・pkill -f の自爆）
- [[ui-path-hides-what-unit-tests-pass]] — 単体検査とサーバ直叩きが緑でも画面の経路で壊れる（答えの点検・熟考の口・声の振り分け・起動直後の露出）
- [[brute-force-finds-meaning-in-noise]] — 総当たりは、でたらめの中にも意味を見つける（解読・照合は「読めなかった」と言える関門と誤り率の測定が要る）
- [[repair-must-write-back]] — 直した値は、読んだ場所へ書き戻す（途中経過を初期設定として保存しない・検査は再読み込みをまたぐ）

## 🔗 関連
- リポジトリルートの `CLAUDE.md` — プロジェクト全体ルール
- `.claude/skills/second-brain/SKILL.md` — 運用ルール詳細
