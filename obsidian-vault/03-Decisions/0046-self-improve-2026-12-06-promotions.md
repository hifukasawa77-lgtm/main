---
type: decision
date: 2026-12-06
tags: [adr, self-improve]
related: [[recursive-self-improvement]]
---

# 0046. /self-improve 11回目（2026-12-06）の振り返り

## 背景
週次`/self-improve`の11回目。`origin/main`との差分は39コミット。Dailyノート8件が
（内容衝突5件・add/add 3件）コンフリクトしたが、いずれも複数Routine（`/marketer-evolve`・
`/agent-evolve`・`/note-post`）が同日に実記録を書いていたための衝突で、新規の無言バグ等は無かった。

## 確認: 前回firingで推奨したPR #442が2日後にマージされた
firing #10（2026-11-29）で、個人情報（`fukazawa-profile.md`・`wrangler-account.json`・
`freegame-registration.md`のメールアドレス）を公開リポジトリから除去するPR #442の早期マージを
推奨したが、**2026-12-01（推奨から2日）にマージされた**ことを確認した。現在のファイルはすべて
クリーン（削除・置換が反映済み）。`koma_ken.html`の法務RED（firing #6〜#7で報告→数日内に対応された
実例）と同じ「報告→深澤の短期対応」のパターンが積み上がった。本件は新規の昇格は不要と判断（確認のみ）。

## 対応: CLAUDE.mdの事実ドリフト1件を修正
「定期実行（Routine）一覧」表の`/agent-evolve`成果物欄が、既にマージ済みのPR #439
（`claude/agent-evolve-2026-11-18`・2026-12-01マージ）を指していた。新しい書き込み先
`claude/agent-evolve-2026-12-02`・PR #445へ更新した。これまでの表の更新忘れパターン
（検査#15/#11が警戒するもの）と同種で、新規の一般則昇格は不要（既存運用どおり）。

## 検討したが見送り
- `/marketer-evolve`が10週連続で報告している「SNS自動投稿のSecrets未登録」は、ハーネス側の
  指示の欠陥ではなく深澤による一度限りの設定作業待ちであり、Routine自身が毎週正しく検知・報告
  できている。self-improveが昇格すべき対象ではないと判断し見送った
- 2026-11-03〜11-10で`/marketer-evolve`が検出した「エージェント総数（26体）の投稿文ドリフト」は
  修正後2週連続で再発していない（11-10・11-24のDailyで確認済み）。1回限りの事象で再発性が
  確認できないため、`<!--fact:agents-->`マーカー導入の提案は見送った（再発したら最優先で昇格する）

## 環境変化の記録
GitHub MCPサーバがこの組織で廃止され、本firingから`gh api`（REST）でPR確認・更新を行う
（GraphQL・`gh pr`等のporcelainは拒否される）。`/marketer-evolve`は12-01から既に切替済み。

## 関連
- [[0045-self-improve-2026-11-29-promotions]] — PR #442の発見・推奨の前回firing
- `obsidian-vault/01-Daily/2026-12-01.md` — PR #442マージの追記
- `obsidian-vault/01-Daily/2026-12-06.md`
