#!/usr/bin/env node
/*
 * verify-routine-delivery.mjs — 定期実行（Routine）が本当に成果物を出しているかの検査。
 *
 * Routineは「起動した」ことしか報告しない。実際には2026-07以降、
 * note-post / marketer-evolve / site-proposal / agent-evolve / self-improve の5本すべてが
 * SUCCEEDED を返しながら成果物ゼロで、**2か月以上誰も気づかなかった**。
 * 原因はトリガーの保存設定が `sources: []`（＝git リポジトリが紐づいていない）ため。
 *
 * 各Routineのプロンプトは「harness-lint 検査#13 が痕跡マーカーの鮮度を見張っている」と
 * 書いていたが、**検査#13は別物（エージェント定義の整合）で、見張り役は存在しなかった**。
 * ここがその見張り役。
 *
 * 判定の考え方:
 *   CLAUDE.md の「定期実行（Routine）一覧」に載っているなら、動いている証跡があること。
 *   動かないなら表から外して停止する。**どちらかをやるまで赤いままにする**のが目的
 *   （「起動はしている」を成功と呼ばせない）。
 *
 * 証跡は2つ見る:
 *   A. Daily の実行痕跡マーカー `<!-- routine:<skill> -->` の鮮度（オフラインで見られる）
 *   B. 成果物ブランチが実在し、最近進んだか（ネットワークがある時だけ）
 *
 * ★「取得できなかった」を「動いていない」と言わない（2026-12-26）。CI は最新1コミットだけの浅いクローンで、
 *   ブランチを普通に fetch すると履歴を丸ごと取り直して30秒の制限で打ち切られていた。失敗は握り潰していたので
 *   main 側の古い痕跡だけで判定し、動いている5本すべてを「動いていない」と誤報した（一時ファイルも約20GB残した）。
 *   浅いクローンでは先端の1コミットだけを中身抜きで取り、取れなければ ✗ ではなく △（判定保留）にする。
 *
 * 使い方: node scripts/verify-routine-delivery.mjs
 *         node scripts/verify-routine-delivery.mjs --self-test  # 小さなリポジトリを作って判定を確かめる（通信なし）
 * 終了コード: 問題なし・判定保留=0 / 問題あり=1
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
// ROUTINE_ROOT / ROUTINE_FETCH_TIMEOUT_MS は --self-test 用の差し替え口
const ROOT = process.env.ROUTINE_ROOT || path.resolve(path.dirname(SELF), '..');
const FETCH_TIMEOUT_MS = Number(process.env.ROUTINE_FETCH_TIMEOUT_MS) || 90000;
const DAILY = path.join(ROOT, 'obsidian-vault', '01-Daily');

let fail = 0;
let held = 0;
const ok   = (m) => console.log(`  ✓ ${m}`);
const bad  = (m) => { console.log(`  ✗ ${m}`); fail = 1; };
const hold = (m) => { console.log(`  △ ${m}`); held++; };

/** CLAUDE.md の「定期実行（Routine）一覧」表を読む。スケジュールの正はこの表（検査#11と同じ前提）。 */
export function parseRoutineTable(md) {
  const sec = md.split('## 定期実行（Routine）一覧')[1];
  if (!sec) return null;
  const rows = [];
  for (const line of sec.split('\n')) {
    if (!line.startsWith('|')) { if (rows.length) break; continue; }
    const c = line.split('|').map(s => s.trim());
    // | スキル | スケジュール | 成果物 | mainへの直接push |
    const m = /^`\/([a-z0-9-]+)`$/.exec(c[1] || '');
    if (!m) continue;                                   // ヘッダ行・区切り行
    rows.push({ skill: m[1], schedule: c[2] || '', artifact: c[3] || '' });
  }
  return rows;
}

/** 「毎週水曜 06:00」→ 7日周期。周期の2倍を許容幅にする（1回の取りこぼしは許すが2回は許さない）。 */
export function toleranceDays(schedule) {
  if (/毎週/.test(schedule)) return 14;
  if (/毎日|平日/.test(schedule)) return 3;
  if (/毎月/.test(schedule)) return 62;
  return 14;                                            // 不明なら週次扱い
}

/** 成果物の欄からブランチ名を取り出す（`claude/xxx` のバッククォート表記）。無ければ null。 */
export function artifactBranch(artifact) {
  return artifactBranches(artifact)[0] ?? null;
}

/**
 * 成果物の欄に書かれたブランチを**全部**取り出す。
 * ★1本目しか見ないと、実際の置き場所が別のブランチのRoutineを「動いていない」と誤報する
 *   （2026-10-12: /site-proposal は Vault の写しを `claude/site-proposal-vault` へ、/agent-evolve は常駐セッションの
 *   書き込み先 `claude/agent-evolve-2026-09-30` へ毎週積んでいたのに、それぞれ 15日・82日止まっていると出ていた）。
 *   置き場所が複数あるときは表に全部書き、検査はその中で最も新しいものを採る。
 */
export function artifactBranches(artifact) {
  return [...String(artifact ?? '').matchAll(/`(claude\/[A-Za-z0-9._\/-]+)`/g)].map((m) => m[1]);
}

/** Daily 内の `<!-- routine:<skill> -->` のうち最も新しい日付を返す（ファイル名の日付を使う）。 */
function newestMarkerDate(skill) {
  if (!existsSync(DAILY)) return null;
  const re = new RegExp(`<!--\\s*routine:${skill}\\s*-->`);
  let newest = null;
  for (const f of readdirSync(DAILY).filter(f => /^\d{4}-\d{2}-\d{2}\.md$/.test(f))) {
    if (!re.test(readFileSync(path.join(DAILY, f), 'utf8'))) continue;
    const d = f.slice(0, 10);
    if (!newest || d > newest) newest = d;
  }
  return newest;
}

const daysAgo = (ymd) => Math.floor((Date.now() - new Date(`${ymd}T00:00:00Z`).getTime()) / 86400000);

/** リモートにブランチが在るか。ネットワークが無ければ undefined（＝判定不能）を返す。 */
function remoteBranch(branch) {
  try {
    const out = execFileSync('git', ['ls-remote', '--heads', 'origin', branch],
      { cwd: ROOT, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] });
    return out.trim() ? out.trim().split('\t')[0] : null;
  } catch { return undefined; }
}

/**
 * `claude/<skill>*` に一致するリモートブランチを全部探す（CLAUDE.mdの表に未反映の新しい
 * 日付付きブランチを拾うため）。表の更新を忘れても検査が偽の赤を出さないようにする
 * （2026-10-12・2026-10-25の2回、表が古いブランチ名のままで「動いていない」と誤報した実例あり）。
 * ネットワークが無ければ undefined を返す（判定不能。表に書かれた分だけで判定を続ける）。
 */
function discoverBranches(skill) {
  try {
    const out = execFileSync('git', ['ls-remote', '--heads', 'origin', `claude/${skill}*`],
      { cwd: ROOT, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] });
    return out.trim().split('\n').filter(Boolean).map((line) => {
      const [sha, ref] = line.split('\t');
      return { br: ref.replace(/^refs\/heads\//, ''), sha };
    });
  } catch { return undefined; }
}

/**
 * ブランチの先端をまとめて1回で取得する。成功したら true。
 * 浅いクローン（CI）では --depth=1 と blob:none で先端の木だけを取る（ファイルの中身は読むときに取りに行く）。
 * ★履歴が揃っている手元のリポジトリに --depth を付けてはいけない（浅いクローンに変わってしまう）。
 */
function fetchTips(shas) {
  if (!shas.length) return true;
  try {
    const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: ROOT, encoding: 'utf8' }).trim() === 'true';
    execFileSync('git', ['fetch', '-q', '--no-tags', ...(shallow ? ['--depth=1', '--filter=blob:none'] : []), 'origin', ...shas],
      { cwd: ROOT, timeout: FETCH_TIMEOUT_MS, stdio: 'ignore' });
    return true;
  } catch { return false; }
}

/** そのコミットの日付（手元に無ければ null）。 */
function commitDate(sha) {
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs', sha],
      { cwd: ROOT, encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch { return null; }
}

/**
 * 成果物ブランチの木の中にある obsidian-vault/01-Daily/*.md にマーカーが無いかを見る。
 * ブランチ型のRoutineは main へマージされるまでAの「main上のDaily」検査からは永遠に見えない
 * （2026-09-27実例: note-post はブランチへ正しく痕跡付きDailyをコミットしていたが、
 * PRを作る権限が無いため main には一度も入らず、Aだけを見ると「一度も動いていない」に見えた）。
 * sha は fetchTips で取得済みである前提。読めなければ undefined（判定不能）、痕跡が無ければ null。
 * 新しい日付から読み、見つけたら止める。floor（既に分かっている日付）以前は結果を変えないので読まない。
 */
function newestMarkerDateInBranch(sha, skill, floor) {
  const git = (args, timeout) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'ignore'] });
  const re = new RegExp(`<!--\\s*routine:${skill}\\s*-->`);
  try {
    const days = git(['ls-tree', '-r', '--name-only', sha, '--', 'obsidian-vault/01-Daily'], 10000).split('\n')
      .filter((f) => /\/\d{4}-\d{2}-\d{2}\.md$/.test(f)).map((f) => ({ f, d: path.basename(f, '.md') }))
      .filter(({ d }) => !floor || d > floor).sort((a, b) => (a.d < b.d ? 1 : -1));
    for (const { f, d } of days) if (re.test(git(['show', `${sha}:${f}`], 30000))) return d;
    return null;
  } catch { return undefined; }
}

if (process.argv.includes('--self-test')) selfTest();

// ── 本体 ───────────────────────────────────────────────────
const rows = parseRoutineTable(readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8'));
if (!rows) { console.log('CLAUDE.md に「定期実行（Routine）一覧」が無い'); process.exit(1); }
if (rows.length === 0) { console.log('Routine一覧の表から行を抽出できない（表形式が変わった可能性）'); process.exit(1); }

console.log(`CLAUDE.md の Routine ${rows.length}本の成果物を検査する`);
console.log('（表に載っているなら動いている証跡があること。動かないなら表から外して停止する）\n');

// ブランチのSHAは A・B 両方で使うので先に一度だけ解決する（B側の git fetch を使い回す）。
// 1つのRoutineに置き場所が複数書かれていれば全部解決する（skill → [{ br, sha }]）。
let offline = false;
const branchShas = new Map();
for (const r of rows) {
  const resolved = [];
  const seen = new Set();
  for (const br of artifactBranches(r.artifact)) {
    const sha = remoteBranch(br);
    if (sha === undefined) offline = true;
    resolved.push({ br, sha });
    seen.add(br);
  }
  // 表に書かれていない `claude/<skill>-*` ブランチも拾う（表の更新忘れを偽の赤にしない）。
  const discovered = discoverBranches(r.skill);
  if (discovered === undefined) offline = true;
  for (const { br, sha } of discovered ?? []) {
    if (seen.has(br)) continue;
    resolved.push({ br, sha });
    seen.add(br);
  }
  branchShas.set(r.skill, resolved);
}
const allShas = [...new Set([...branchShas.values()].flat().map(({ sha }) => sha).filter(Boolean))];
const fetched = fetchTips(allShas);
if (!fetched) hold(`成果物ブランチ${allShas.length}本を取得できない（通信の失敗か時間切れ）— 手元に無い分は判定を保留する`);

console.log('== A. Daily の実行痕跡マーカーの鮮度（main + 未マージの成果物ブランチ）==');
for (const r of rows) {
  const tol = toleranceDays(r.schedule);
  const dLocal = newestMarkerDate(r.skill);
  let dBranch = null, unknown = false;
  for (const { sha } of branchShas.get(r.skill) ?? []) {
    if (sha === null) continue;                          // origin に無いブランチ
    const m = sha === undefined ? undefined : newestMarkerDateInBranch(sha, r.skill, [dLocal, dBranch].filter(Boolean).sort().pop());
    if (m === undefined) unknown = true; else if (m) dBranch = m;
  }
  const d = [dLocal, dBranch].filter(Boolean).sort().pop() || null;
  if (unknown && (!d || daysAgo(d) > tol)) {
    hold(`/${r.skill}: 成果物ブランチを読めないので判定を保留（読めた範囲の最後の痕跡: ${d ?? 'なし'}）`);
  } else if (!d) {
    bad(`/${r.skill}: 実行痕跡マーカー <!-- routine:${r.skill} --> がDailyに一度も無い（main・成果物ブランチとも）（起動しても何も出していない／マーカーを書かせていない）`);
  } else if (daysAgo(d) > tol) {
    bad(`/${r.skill}: 最後の痕跡が ${d}（${daysAgo(d)}日前、許容 ${tol}日）。${r.schedule} のはずが動いていない`);
  } else if (!dLocal && dBranch) {
    ok(`/${r.skill}: 痕跡 ${d}（${daysAgo(d)}日前 ≤ ${tol}日、成果物ブランチ側。main未マージ＝要PR化）`);
  } else {
    ok(`/${r.skill}: 痕跡 ${d}（${daysAgo(d)}日前 ≤ ${tol}日）`);
  }
}

console.log('== B. 成果物ブランチの実在と鮮度 ==');
for (const r of rows) {
  const resolved = branchShas.get(r.skill) ?? [];
  if (!resolved.length) { ok(`/${r.skill}: 成果物がブランチではない（${r.artifact.slice(0, 32)}…）— Aの痕跡で判定`); continue; }
  if (resolved.some(({ sha }) => sha === undefined)) { hold(`/${r.skill}: origin に問い合わせできない（ネットワーク無し）— 判定を保留`); continue; }
  const names = resolved.map(({ br }) => br).join(' / ');
  const existing = resolved.filter(({ sha }) => sha);
  if (!existing.length) { bad(`/${r.skill}: 成果物ブランチ ${names} がどれも origin に存在しない`); continue; }
  // 置き場所が複数あるときは、いちばん新しく進んだものを採る
  const dated = existing.map(({ br, sha }) => ({ br, cd: commitDate(sha) })).filter(({ cd }) => cd).sort((a, b) => (a.cd < b.cd ? 1 : -1));
  const tol = toleranceDays(r.schedule);
  if (!dated.length) { hold(`/${r.skill}: ${names} は在るが日付を取得できない`); continue; }
  const { br, cd } = dated[0];
  if (daysAgo(cd) > tol && dated.length < existing.length) { hold(`/${r.skill}: 日付を読めないブランチがあるので判定を保留（読めた中の最新は ${cd}）`); continue; }
  if (daysAgo(cd) > tol) bad(`/${r.skill}: ${names} の最終コミットが最も新しいもので ${cd}（${br}・${daysAgo(cd)}日前、許容 ${tol}日）`);
  else ok(`/${r.skill}: ${br} は ${cd}（${daysAgo(cd)}日前）${resolved.length > 1 ? `（置き場所${resolved.length}本のうち最新）` : ''}`);
}

if (offline) console.log('  ※ ネットワークが無い環境では B は保留になる。A（痕跡）だけでも故障は捕まる');

console.log('');
if (fail) {
  console.log('==> verify-routine-delivery: 問題あり ❌');
  console.log('    直し方は3つ。当てはまるものをやる（放置すると「起動はしている」が成功として通り続ける）:');
  console.log('      1) Routineを直す — トリガーの sources にリポジトリが入っているかを確認する');
  console.log('         （create_trigger には source 指定が無いので、claude.ai の Routines 画面で作り直すか');
  console.log('          persistent_session_id でリポジトリを持つセッションへ紐づける）');
  console.log('      2) Aが「成果物ブランチ側」で通っているのにBが古い/無い場合は、動いてはいるがmainに入っていないだけ。');
  console.log('         そのブランチをPRにしてmainへ入れる（Routineセッション自身はGitHubツールを持たないことが多い）');
  console.log('      3) 直せないなら停止して CLAUDE.md の表から外す（動かないものを載せ続けない）');
} else if (held) {
  console.log(`==> verify-routine-delivery: 判定できなかった項目あり △（${held}件。問題なしとは言えない）`);
} else {
  console.log('==> verify-routine-delivery: 問題なし ✅');
}
process.exit(fail);

/** 小さなリポジトリを作り、CI と同じ浅いクローンで判定が正しいかを確かめる。 */
function selfTest() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'routine-'));
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const git = (cwd, args, date) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args],
    { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, ...(date ? { GIT_COMMITTER_DATE: `${date}T00:00:00Z`, GIT_AUTHOR_DATE: `${date}T00:00:00Z` } : {}) } }).trim();
  const results = [];
  const ok2 = (name, pass, out) => { results.push(pass); console.log(`${pass ? '✅' : '❌'} ${name}${pass ? '' : `\n${out}`}`); };
  try {
    const src = path.join(tmp, 'src'); mkdirSync(path.join(src, 'obsidian-vault/01-Daily'), { recursive: true });
    git(tmp, ['init', '-q', '-b', 'main', 'src']); git(src, ['config', 'uploadpack.allowFilter', 'true']);
    const daily = (n) => writeFileSync(path.join(src, `obsidian-vault/01-Daily/${day(n)}.md`), '<!-- routine:demo -->\n');
    const commit = (n) => { git(src, ['add', '-A']); git(src, ['commit', '-q', '-m', `c${n}`], day(n)); };
    writeFileSync(path.join(src, 'CLAUDE.md'), '## 定期実行（Routine）一覧\n| スキル | 予定 | 成果物 | push |\n|---|---|---|---|\n| `/demo` | 毎週水曜 06:00 | `claude/demo` | 禁止 |\n');
    daily(60); commit(60); daily(40); commit(40);
    git(src, ['switch', '-q', '-c', 'claude/demo']); daily(30); commit(30); daily(3); commit(3); git(src, ['switch', '-q', 'main']);
    const clone = (name, ...args) => { git(tmp, ['clone', '-q', '--single-branch', ...args, `file://${src.replace(/\\/g, '/').replace(/^(?=[A-Z]:)/i, '/')}`, name]); return path.join(tmp, name); };
    const run = (root, env = {}) => { const r = spawnSync(process.execPath, [SELF], { encoding: 'utf8', env: { ...process.env, ROUTINE_ROOT: root, ...env } }); return { code: r.status, out: r.stdout + r.stderr }; };

    const ci = clone('ci', '--depth=1'); let r = run(ci);
    ok2('浅いクローンで、動いているRoutineを合格にする', r.code === 0 && r.out.includes('問題なし ✅') && r.out.includes(day(3)), r.out);
    ok2('浅いクローンでは先端の1コミットだけを取る', git(ci, ['rev-list', '--count', git(src, ['rev-parse', 'claude/demo'])]) === '1', '履歴まで取得した');
    r = run(clone('timeout', '--depth=1'), { ROUTINE_FETCH_TIMEOUT_MS: '1' });
    ok2('取得できないときは ✗ でも ✅ でもなく △ にする', r.code === 0 && !r.out.includes('✗') && !r.out.includes('✅') && r.out.includes('△'), r.out);
    const full = clone('full'); r = run(full);
    ok2('履歴の揃ったリポジトリで合格し、浅いクローンに変えない', r.code === 0 && r.out.includes('問題なし ✅') && git(full, ['rev-parse', '--is-shallow-repository']) === 'false', r.out);
    git(src, ['branch', '-f', 'claude/demo', 'claude/demo~1']); r = run(clone('stale', '--depth=1'));
    ok2('本当に止まっているRoutineは ✗ にする', r.code === 1 && r.out.includes('動いていない') && r.out.includes('の最終コミットが'), r.out);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); }
  const good = results.length === 5 && results.every(Boolean);
  console.log(good ? '\n✅ すべて合格' : '\n❌ 不合格あり');
  process.exit(good ? 0 : 1);
}
