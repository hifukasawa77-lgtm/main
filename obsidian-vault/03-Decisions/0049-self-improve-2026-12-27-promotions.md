---
type: decision
date: 2026-12-27
tags: [adr, self-improve, coding]
related: [[recursive-self-improvement]]
---

# 0049. /self-improve 14回目（2026-12-27）の昇格

## 背景
週次`/self-improve`の14回目。`origin/main`との差分は149コミット（過去最大規模。12-26だけで72件）、
コンフリクトなし。歴史シミュレーション群（戦国風雲記・三国志・幕末風雲記・太平風雲記等）への
大規模な機能拡張週だった。

## 昇格: 「修復は書き戻しまでで一組」を coding スキルへ一般則化
2026-12-26、戦国風雲記で「変えた城主が再読み込みで戻る」不具合が発生・修正された
（`obsidian-vault/04-Knowledge/repair-must-write-back.md`）。原因は、メモリ上の値だけ直して
「修復済み」とし、localStorageの控えへ書き戻していなかったこと。この**具体的事実**は
実装セッション自身により当日中に`CLAUDE.md`の戦国風雲記節へ昇格済みだった。

一方で、同じ形の罠（保存データの修復がメモリだけで完結し、控えへの書き戻しを忘れる／
検査が再読み込みをまたがず直後だけ見る）は、**health-log・oshikatsu・AEGIS AntiVirusでも
独立に踏まれ、それぞれのCLAUDE.md節に個別記載されていた**。4ページで独立に同じ構造の罠を
踏んでいる＝self-improveの「再発・反復しているか」基準に明確に該当するため、**一般則として
`.claude/skills/coding/SKILL.md`のデバッグ手順節へ昇格**した（4件の実例を横断的に引用）。
元の知見ノートにも昇格済みマーカーを追記した。

## 確認: 他の2件は実装セッション自身が故障注入付きで解消済み
- `verify-routine-delivery.mjs`がCIの浅いクローンで動作中の全Routineを誤って「停止」と
  誤報していた件（`--self-test`追加・CLAUDE.md記載済み）
- 城の国名と位置の検査が古い基準点で正しい城162件を誤って不合格にしていた件
  （故障注入7件追加・CLAUDE.md記載済み）

いずれも「偽の赤は検査が無いより悪い」という既存の確立済み原則の適用範囲内であり、
機械検査・文書化ともに実装セッション側で完結していたため、本firingでの追加昇格は不要と判断した。

## PRバックログ（`gh api`で確認）
#504（AI麻雀全面改修）・#489（定期実行成果物の統合）・#479（Cloudflareステージング・Draft）・
#464（marketer-evolve）・#460（中韓ダッシュボード修正・14日滞留）・#457（agent-evolve）・
#461（本PR）は通常のローリング／対応中。#401（local-agent・78日）・#332（幕末・京都政局・126日）
は引き続き滞留。

## 関連
- [[0048-self-improve-2026-12-20-promotions]]
- [[repair-must-write-back]]
- `obsidian-vault/01-Daily/2026-12-27.md`
