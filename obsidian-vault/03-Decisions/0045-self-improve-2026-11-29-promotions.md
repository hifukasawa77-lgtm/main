---
type: decision
date: 2026-11-29
tags: [adr, self-improve, security, privacy]
related: [[recursive-self-improvement]]
---

# 0045. /self-improve 10回目（2026-11-29）の昇格

## 背景
週次`/self-improve`の10回目。`origin/main`との差分は17コミット（直近2週より小さく、コンフリクトなし）。
PRバックログ確認の過程で、**second-brainの既存ルールが実際に違反され、公開リポジトリに残っていた
事例**を発見した。

## 決定: `release-check.sh` 検査#5をメールアドレス検知にも拡張
2026-11-25に作成されたPR #442（`claude/remove-personal-info`）は以下3件の個人情報を発見・削除を提案している:
- `obsidian-vault/04-Knowledge/fukazawa-profile.md`（深澤さんの役割・性格・家族の記述。`MOC.md`からリンク済み）
- `cloudflare-worker/.wrangler/cache/wrangler-account.json`（CloudflareアカウントID＋メールアドレス）
- `docs/freegame-registration.md`のメールアドレス行

`second-brain/SKILL.md`には「APIキー・パスワード・個人の機微情報は書かない」という**ルールはテキストとして
以前から存在していた**が、機械検査が無いまま運用され続け、実際に違反が起きていた
（`.claude/skills/self-improve/SKILL.md`の昇格基準に照らすと「ルール化済みなのに守られていない＝
機械検査が無い」という、CLAUDE.mdが繰り返し指摘するパターンそのもの）。

機械検知できる範囲（メールアドレス等の直書き）を`release-check.sh`検査#5（既存のAPIキー検知）へ
追加した。RFC 2606予約の実在しないテストドメイン（`example.com`/`.test`等）を除外し、
テストフィクスチャでの誤検知を防いだ（現リポジトリの既存フィクスチャで確認済み:
`verify-oshi-research.mjs`の`p@example.com`・`security.test.mjs`の`private@example.test`等）。

**故障注入確認**: 実在しそうなメールアドレス（`someone.real@gmail.com`）を新規ファイルに追加 →
✗を確認。テストドメインのメールアドレスに置き換え → ✓（誤検知なし）を確認。
また、追加した検知パターン自体が`release-check.sh`自身の新しい差分行（パターン文字列に
`sk-ant-`等のリテラルを含む）に自己マッチする既知の問題（CLAUDE.mdの検査#6コメントが言及する
パターン）を発見・修正した（`release-check.sh`自身をスキャン対象から除外）。

`second-brain/SKILL.md`の既存ルールへも、具体的な実例（fukazawa-profile.mdの件）を添えて
「深澤さん個人についてのプロフィール文書は作らない」と追記した。性格・家族情報はパターン検知できないため、
機械検査でカバーできる範囲（メールアドレス等）と、書く前の自己点検に委ねる範囲（人物の性格・家族情報）を
明示的に分けている。

## 対応（本firingでは実施せず、報告のみ）
PR #442自体の削除提案は**マージしていない**（self-improveが他PRをmainへマージする権限は無く、
既に深澤自身が作成したPRがあるため重複対応を避けた）。本PR（#369）の本文で**4日間未マージのまま
残っている個人情報流出の修正PR**として深澤へ早期マージを強く推奨する。

## 関連
- PR #442: https://github.com/hifukasawa77-lgtm/main/pull/442
- `obsidian-vault/01-Daily/2026-11-29.md`
