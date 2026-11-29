---
name: second-brain
description: Obsidian Vault（obsidian-vault/）をClaude Codeの第二の脳として運用するスキル。SessionStart hookでMOCと直近のDaily Noteを自動読み込みし、重要な意思決定・学び・進行中プロジェクトの状態をMarkdownノートとして書き戻す。「メモして」「覚えておいて」「記録して」等の指示、セッションの区切り、重要な意思決定・学びが生じた際に使用する。
---

# /second-brain — Obsidianセカンドブレイン運用

`obsidian-vault/` をClaude Codeの永続メモリとして使う。会話が終わってもこのVaultに書いたことは次回セッションのSessionStart hookで自動的に読み込まれる。

## 自動読み込み（Recall）
- `.claude/hooks/second-brain-recall.sh` がセッション開始時に `obsidian-vault/MOC.md` と直近のDaily Noteをstdoutへ出力し、コンテキストに自動追加される
- 設定は `.claude/settings.json` の `hooks.SessionStart`

## Vault構成
```
obsidian-vault/
  MOC.md          # 目次（Map of Content）。プロジェクト一覧・各フォルダへのリンクのハブ
  00-Inbox/       # 未整理の一時メモ・思いつき
  01-Daily/       # YYYY-MM-DD.md 形式のセッション作業記録
  02-Projects/    # プロジェクト/ゲーム単位のノート（1ファイル1プロジェクト）
  03-Decisions/   # 意思決定ログ（ADR形式、NNNN-スラッグ.md で連番）
  04-Knowledge/   # 再利用可能な知見・ハマりどころ・パターン集
  Templates/      # 各ノート種別のテンプレート
```

## いつ書くか
以下に該当したら都度 `obsidian-vault/` へ追記する（ユーザーへの確認は不要、淡々と記録する）。

1. ユーザーが「メモして」「記録して」「覚えておいて」と明示的に指示したとき → `00-Inbox/` または該当カテゴリへ即時追記
2. 後で取り消しにくい/再現性のある意思決定をしたとき（設計方針・技術選定・運用ルール変更） → `03-Decisions/NNNN-スラッグ.md`（テンプレート: `Templates/decision-note.md`、連番は既存ファイルの最大値+1）
3. デバッグで判明したハマりどころ・再利用可能な知見 → `04-Knowledge/`
4. セッションの区切り（大きめのタスク完了時・切りの良いところで終了する時） → `01-Daily/YYYY-MM-DD.md` に追記（同日複数セッションなら追記、新規なら `Templates/daily-note.md` から作成）
5. 新しいプロジェクト/ゲームの制作を開始 or 状態が変化したとき → `02-Projects/<プロジェクト名>.md` を作成・更新し `MOC.md` にリンクを追加

## 書式ルール
- 全ノートにYAML frontmatter（`type` / `tags` / 必要に応じて `date` `status` `related`）を付与する
- ノート間の関連は `[[ノート名]]` のwikilinkで結ぶ（Obsidianのグラフビュー・バックリンクが機能するように）
- 新規ノートは必ず `MOC.md` または親ノートからリンクする（孤立ノートを作らない）
- ファイル全体を読み直す必要はない。追記は対象ノートの末尾セクションにEditで差分追加する（`CLAUDE.md`のコンテキスト節約ルールに従う）
- **追記はマーカー依存にしない（無音失敗の防止）**: `sed` / 文字列置換で「特定マーカーの手前に挿入」する方式は、マーカーが不在・改稿されていると**エラーにならず何も書かれない**まま成功扱いになり、記録が丸ごと消える。Daily等への追記は末尾追記（`>>` またはファイル末尾テキストへのEdit）を基本とし、マーカー位置への挿入が必要な場合は書き込み後に該当行を `grep` で存在確認すること
- **Dailyは肥大化させない（recallコンテキスト節約）**: recall hookは直近Dailyを**全文**投入するため、Dailyへの大量追記は毎セッションのコンテキストを圧迫する。再利用可能な学びはDailyに溜めず `04-Knowledge/` へ昇格し（知見インデックスで常時surface）、同日の過去セッション分は「1行サマリー＋ADR/知見ノートへのwikilink」に圧縮する（詳細: [[harness-maintenance-patterns]]）
- **ADRを起こしたらプロジェクトノートの「現在の状態」も1行更新する**: `03-Decisions/` は出来事単位で**追加**されるため腐らないが、`02-Projects/` の「現在の状態」欄は**上書き更新**が必要なため放置されやすい（`second-brain-system.md` が初期構築から1ヶ月以上更新されず、その後の全変更が反映されていなかった実例, 2026-07-25）。ADR作成とプロジェクトノートの状態欄追記までを1セットにする。「既知の課題・TODO」も、解消・緩和されたら消さずに**緩和状況を追記**する（何が残る穴かが次のセッションに伝わる）
- **ノートを多数追加した日は `vault-gc` を回す**: `harness-lint` はハーネス（`.claude/`・CLAUDE.md）を検査するがVaultの健全性は見ない。ADR・Daily・wikilinkをまとめて追加した後は `bash .claude/skills/vault-gc/vault-gc.sh` でwikilink切れ・孤立ノートを確認する
- **学びの昇格マーカー規約**: Dailyの学びが `/self-improve` で処理されたら、該当箇所または末尾に `♻️ **昇格済み（YYYY-MM-DD）**: → <還元先>` を追記する。ハーネスへ昇格せず他経路で反映確認した場合は `反映済み`、一回限りで昇格対象外と判断した場合は `昇格しない` と明記する。このマーカーが harness-lint 検査#8（未昇格の学びDaily検出・警告△）の判定基準になる（[[0015-unpromoted-learning-lint]]）

## Dailyの取りこぼしを埋める（backfill）

`harness-lint` 検査#9 が「作業コミットはあるのに Daily が無い日」を △ で警告する。その骨組みは機械で起こせる:

```bash
bash .claude/skills/second-brain/backfill-daily.sh            # 直近14日・dry-run（作成対象の確認）
bash .claude/skills/second-brain/backfill-daily.sh --write     # 実際に作る（既存Dailyは絶対に上書きしない）
bash .claude/skills/second-brain/backfill-daily.sh --days 30 --write
```

- 生成されるのは `## 作業記録（遡及・git log から再構成）`（コミット件名＋触れた領域）まで。
  **`### 学び` は空欄のまま残す**——コミット件名から学びを書くと**捏造**になる。当時の差分を見て書くか、
  無ければ「特記なし」と明記して空のまま放置しない。
- 学びが判明している日は本文を追記し、既にハーネスへ反映済みなら昇格マーカーも付ける。
- **薄いDailyが最新日になると recall の情報量が落ちる**（recall hookは直近Dailyを全文投入する）。
  最新日が骨組みのままなら本文を手で足すこと。

## 書かないこと（禁止事項）
- APIキー・パスワード・個人の機微情報は書かない（このVaultはgit管理されGitHub Pagesと同じリポジトリにある）
- **「深澤さん個人について」のプロフィール文書（性格・家族・プライベートな事情）は作らない**。
  このルールはテキストとしては以前から存在していたが機械検査が無く、実際に
  `obsidian-vault/04-Knowledge/fukazawa-profile.md`（役割・性格・家族の記述）が作られ、
  `MOC.md`からリンクされた状態で公開リポジトリに残った（2026-11-25、PR #442で発見・削除提案。
  詳細: `obsidian-vault/03-Decisions/0045-*`）。書いてよいのは「仕事上の意思決定スタイル・価値観・
  AIへの期待」など**協働に要る範囲**まで。メールアドレス等の直書きは `release-check.sh` 検査#5が
  機械検知するが、個人の性格・家族情報はパターンで検知できないため、書く前に自己点検すること
- PMOエージェントが管理する `pmo/`（Google Drive）の進捗・リスク・KPI文書とは役割分担する。Vaultは「個人の知的資産・意思決定の理由・学び」、PMOは「ステークホルダー向け進捗管理」を担当する
