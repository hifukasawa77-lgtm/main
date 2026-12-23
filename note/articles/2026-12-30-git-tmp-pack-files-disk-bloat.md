---
title: "git fetchが中断すると、ディスクが静かに27GB消えていく — 一時パックファイルの罠"
slug: git-tmp-pack-files-disk-bloat
kind: free
price: 0
topic_id: t016
hashtags: [Git, bash, 個人開発, 機械検査]
status: ready
published_at: null
note_url: null
---

`git fetch` が実行の途中で止まると、**ディスク容量が静かに失われていく**ことがあります。
エラーは出ません。リポジトリは壊れません。ただ、気づかないうちに `.git` の中に
使われない大きなファイルが積み上がっていきます。

この記事では、このポートフォリオの常駐セッションで実際に27GBまで膨らんだ
一時パックファイルの正体と、文書化だけでは再発を防げなかった経緯、最終的に
機械検査へ昇格させた対処を説明します。

## この記事で分かること

- `git fetch` の中断が、なぜディスクの肥大化という形で残るのか
- このリポジトリでそれが繰り返し起きやすかった具体的な理由
- 安全に削除する方法と、削除が安全だと確認する方法
- 文書に書くだけでは再発を防げなかった理由と、機械検査への昇格

## 先に結論

- **`git fetch` が中断すると、確定しきれなかった一時パックファイル
  （`.git/objects/pack/tmp_pack_*`）が、どこからも参照されない「garbage」として
  残り続ける。** リポジトリの整合性は壊れないが、ディスクだけが静かに消費される
- **`rm -f .git/objects/pack/tmp_pack_*` で安全に削除できる。** 削除後に
  `git fsck --connectivity-only` を実行すれば、実害が無いことを確認できる
- **CLAUDE.md に手順を書いただけでは、3週間を空けて同じ肥大化が2回再発した。**
  文書化だけでは「気づく仕組み」にならないと分かり、最終的に機械検査へ昇格させた

## 一時パックファイルが残る理由

`git fetch` はリモートから受け取ったオブジェクトを、まず一時的なパックファイル
（`tmp_pack_*` という名前）として書き込み、転送が無事に完了してから正式な名前へ
確定させます。この一時ファイルはサイズが大きくなりがちなため、積み上がったときの
影響も大きくなります。この途中で `fetch` 自体が中断される（バックグラウンドタスクの
タイムアウトによる強制終了や、ディスク枯渇そのものなど）と、確定する前の一時ファイルが
その場に残ったままになります。

リポジトリのどのコミットからもこのファイルは参照されていないため、`git` の整合性
チェック上は問題になりません。しかし参照されていない以上、普段の `git gc` や
通常の操作では片付かず、**同じ中断が繰り返されるたびに積み上がっていきます**。
CLAUDE.md には、この挙動が実際にどれだけの規模になったかが記録されています。

> 常駐セッションで「no space left on device」が出たら、まず `.git/objects/pack/tmp_pack_*`
> を見る。git fetch が中断（バックグラウンドのタイムアウト強制終了・ディスク枯渇自体）
> すると、確定しきれなかった一時パックファイルが残り続け、参照されない「garbage」の
> まま積み上がる（`git count-objects -v` の `size-garbage` で確認）。

実測では、2026-11-01に27GB・30本まで蓄積し、リポジトリ全体が30GB超に膨張していた
ことが記録されています。蓄積量そのものは `git count-objects -v` の `size-garbage`
という項目で確認できます。参照されていないオブジェクトのサイズを示す値で、
一時パックファイルが残っているとここに積み上がった分が現れます。

## なぜこのリポジトリで繰り返し起きやすいのか

このリポジトリには、週次のRoutineが実際に成果物を出しているかを確かめる
`scripts/verify-routine-delivery.mjs` という検査があります。この検査は、
CLAUDE.mdの表に書かれていない新しいブランチ（日付付きで作り直されたものなど）も
見逃さないよう、リモート側のブランチを実際に探しにいく仕組みを持っています。

```js
/* コミットの日付（取得できなければ null）。*/
function commitDate(sha) {
  try {
    execFileSync('git', ['fetch', '-q', 'origin', sha], { cwd: ROOT, timeout: 30000, stdio: 'ignore' });
    return execFileSync('git', ['log', '-1', '--format=%cs', sha],
      { cwd: ROOT, encoding: 'utf8', timeout: 10000 }).trim();
  } catch { return null; }
}
```

見つかったブランチの数だけ、この `git fetch` が**繰り返し呼ばれます**。30秒の
タイムアウトが設定されていますが、ネットワークが不安定な状況やブランチの数が
多いときには、この呼び出しのどれかが途中で打ち切られる機会がそのぶん増えます。
1回の `verify-routine-delivery.mjs` の実行の中に、一時パックファイルが残る
きっかけが複数回分含まれている、という構造です。

## 安全な削除方法

一時パックファイルはどこからも参照されていないため、削除してもリポジトリの内容には
影響しません。CLAUDE.mdには、削除とその後の確認手順が明記されています。

```bash
rm -f .git/objects/pack/tmp_pack_*
git fsck --connectivity-only
```

`rm -f` でファイルを消したあと、`git fsck --connectivity-only` を実行して
実害が無いことを確かめます。`--connectivity-only` はオブジェクト同士の
参照関係だけを検査するモードで、通常の `git fsck` よりも高速に、リポジトリの
整合性が保たれているかを確認できます。

## 文書化だけでは再発を防げなかった

この一時パックファイルの肥大化は、一度ならず**3週間を空けて2回**（27GB→
15.5GB）発生しています。1回目はCLAUDE.mdへ手順を書くだけで対応しましたが、
その後も再発しました。CLAUDE.mdにはこの経緯がそのまま記録されています。

> 1回目はCLAUDE.mdへ手順を書くだけで対応したが、文書化だけでは気づかれず
> 再発した。

手順書に書いてあっても、実際にディスク容量を確認する行動が伴わなければ、
肥大化は気づかれないまま進みます。この反省から、最終的には `harness-lint.sh`
（ハーネス保守用の機械検査スクリプト）に、一時パックファイルの合計サイズを
調べる検査が追加されました。

```bash
echo "== 16. git一時パックファイルの肥大化（.git/objects/pack/tmp_pack_*・ディスク枯渇の既知再発パターン）=="
TMP_PACK_BYTES=0
if [ -d .git/objects/pack ]; then
  for f in .git/objects/pack/tmp_pack_*; do
    [ -f "$f" ] || continue
    sz=$(stat -c%s "$f" 2>/dev/null || stat -f%z "$f" 2>/dev/null || echo 0)
    TMP_PACK_BYTES=$((TMP_PACK_BYTES + sz))
  done
fi
TMP_PACK_MB=$((TMP_PACK_BYTES / 1024 / 1024))
if [ "$TMP_PACK_MB" -ge 500 ]; then
  note_warn "git一時パックファイルが${TMP_PACK_MB}MBまで肥大化。rm -f .git/objects/pack/tmp_pack_* で削除可（削除後 git fsck --connectivity-only で実害なしを確認）"
else
  ok ".git/objects/pack/tmp_pack_*（${TMP_PACK_MB}MB・問題なし）"
fi
```

一時パックファイルを1つずつ `stat` でサイズを調べて合計し、500MBを超えていれば
警告を出す、という単純な作りです。閾値の500MBは、コード中のコメントによれば
「今すぐ困る量」ではなく「気づかず放置されると困る量」を狙って選ばれています。
削除そのものは `rm -f` で安全にできるため、この検査は削除を自動では行わず、
**あくまで警告だけ**に留めています。実行するかどうかの判断は人（またはLLMの作業）
に委ねる設計です。

## まとめ

- `git fetch` が中断すると、確定前の一時パックファイル（`tmp_pack_*`）が
  参照されない garbage として `.git/objects/pack/` に残り続ける
- このリポジトリでは `verify-routine-delivery.mjs` の `commitDate()` が
  ブランチの数だけ `git fetch` を繰り返し呼ぶため、中断の機会がそのぶん多い
- 削除は `rm -f .git/objects/pack/tmp_pack_*`、安全確認は
  `git fsck --connectivity-only` で行う
- 文書に手順を書くだけでは、3週間を空けて同じ肥大化が2回再発した。
  最終的には `harness-lint.sh` へ合計サイズを確認する機械検査（500MB超で警告）
  を追加して、気づく仕組みそのものを作った
- 削除は自動化せず警告に留め、実行の判断は人（またはLLMの作業）に委ねている

実装（`.claude/skills/self-improve/harness-lint.sh` / `scripts/verify-routine-delivery.mjs`）
は公開リポジトリにそのまま置いてあります。

- [hide_0001 ポートフォリオ](https://hifukasawa77-lgtm.github.io/main/)

常駐セッションや長時間稼働するCI環境で、ディスク容量が原因不明のまま減っていく
経験があれば、コメントで教えてください。
