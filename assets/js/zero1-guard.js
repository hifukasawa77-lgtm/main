// ZERO-1 Mobile の「嘘を減らす層」と「GPU上限の引き上げ」。純粋ロジックのみ（画面に触らない）。
//
// ★0.5〜3B級のモデルは、知らないことを**自信たっぷりに書く**。しかも例外もエラーも出ない。
//   モデルの賢さは変えられないので、①答え方を正確さ寄りに寄せる（サンプリング）
//   ②そもそも持っていない情報（最新ニュース・天気・株価）はモデルへ渡さず断る
//   ③書いた答えの中の「根拠の無い数字・URL・検索したという主張」を機械的に拾って印を付ける
//   ④モデルの自信（logprob）が低いときは、そう伝える——の4段で守る。
//
// ★どれも「間違いを消す」ものではなく「間違いかもしれない」と利用者に気づかせるもの。
//   画面にも「目安」と書く。**確かな答えが要るときは、押せる検索ボタンで確かめてもらう**。
//
// このファイルは worker（zero1-worker.js）からも import される。DOM を参照しないこと。

// ---------------------------------------------------------------------------
// 1. 答え方（サンプリング）
// ---------------------------------------------------------------------------

/**
 * 小さいモデルは温度が高いほど「それらしい嘘」を書く。既定は正確さ優先。
 * repetition_penalty は同じ文の繰り返し（小モデルの典型的な崩れ方）を抑える。
 */
export const SAMPLING = {
  strict:   { key:'strict',   name:'正確さ優先 / Precise',  note:'事実の質問向け。言い切りを減らします',
              params:{ temperature:0.2, top_p:0.8,  repetition_penalty:1.1  } },
  balanced: { key:'balanced', name:'ふつう / Balanced',     note:'相談や文章づくり向け',
              params:{ temperature:0.5, top_p:0.9,  repetition_penalty:1.05 } },
  creative: { key:'creative', name:'自由な発想 / Creative', note:'アイデア出し向け。事実の確かさは下がります',
              params:{ temperature:0.85, top_p:0.95, repetition_penalty:1.0 } },
};
export const DEFAULT_MODE = 'strict';

/** 知らない値・壊れた保存値は既定へ戻す（推測で別のモードにしない） */
export function normalizeMode(mode) {
  return Object.prototype.hasOwnProperty.call(SAMPLING, mode) ? mode : DEFAULT_MODE;
}

/** モデルへ渡すサンプリング引数。logprobs は自信の見積もりに使う */
export function samplingParams(mode) {
  return { ...SAMPLING[normalizeMode(mode)].params };
}

// ---------------------------------------------------------------------------
// 2. 質問の見極め（モデルへ渡す前）
// ---------------------------------------------------------------------------

const toHalf = (s) => String(s ?? '').normalize('NFKC');

/**
 * モデルが**原理的に答えられない**質問（ネットにつながっていないので最新を知らない）。
 * ここは誤爆すると「AIが答えてくれない」に見えるので、強い形だけ拾う:
 *   - 天気・株価・為替・速報のように、それ自体が「いま」を問うもの
 *   - ニュース・試合結果・順位・価格など、**今日/最新/現在**と一緒に出たもの
 * サイトの質問（ゲームの最新作など）は、これより前に端末内ツールが拾う。
 */
const LIVE_ALWAYS = /(天気|気温|降水確率|株価|日経平均|為替レート|ドル円|円相場|仮想通貨の価格|ビットコインの価格|ニュース速報|速報)/;
const LIVE_TOPIC = /(ニュース|試合結果|スコア|順位|ランキング|価格|値段|相場|在庫|運行状況|遅延)/;
const LIVE_TIME = /(今日|今朝|今夜|昨日|明日|今週|今月|今年|最近|現在|いま|今の|最新|直近|リアルタイム)/;

// 仕組み・由来・意味を聞く質問は、天気や株価という語を含んでも最新情報ではない
const EXPLAIN = /(仕組み|とは|歴史|なぜ|理由|由来|原理|種類|読み方|漢字|意味|英語で|違い|の見方|の作り方|について学)/;

// 天気などを「題材」にした創作・文章の依頼は、最新情報を求めていない
const CREATIVE = /(詩|物語|小説|俳句|川柳|短歌|歌詞|作文|エッセイ|キャッチコピー|テーマ|題材|イラスト|キャラクター|セリフ|例文|比喩|たとえ)/;

/** 1文だけを見て、最新情報を求めているか */
function liveSentence(q) {
  if (EXPLAIN.test(q) || CREATIVE.test(q)) return false;
  if (LIVE_ALWAYS.test(q)) return true;
  return LIVE_TOPIC.test(q) && LIVE_TIME.test(q);
}

/**
 * ★文ごとに見て、**どれか1文でも**最新情報を求めていれば真。
 *   質問全体で除外語（違い・仕組み…）を探すと、「現在のドル円は？昨日との違いも教えて」の
 *   ように説明の依頼が混ざっただけで、肝心の最新情報の質問がモデルへ素通りする。
 */
export function needsLiveData(question) {
  const sentences = toHalf(question).split(/[。？?！!\n]+/).map((x) => x.trim()).filter(Boolean);
  return sentences.some(liveSentence);
}

/** 検索の入口。**押したときだけ**別タブで開く（押すまで何も送らない） */
export function searchLink(question) {
  const q = toHalf(question).replace(/[?？!！]+$/g, '').trim().slice(0, 120);
  return { label:'検索して確かめる / Check by searching',
    href:`https://www.google.com/search?q=${encodeURIComponent(q)}` };
}

/**
 * 最新情報が要る質問は、**モデルを通さずに断る**。
 * 通せば、それらしい天気・株価を書く（0.5〜3B級は断るのが苦手）。確実に防げるのはここだけ。
 */
export function refuseIfLive(question) {
  if (!needsLiveData(question)) return null;
  return {
    answer:'この端末のAIはインターネットにつながっていないので、最新の情報（天気・ニュース・株価・結果など）は分かりません。'
      + '推測で答えると間違えるので、下のボタンで確かめてください。',
    label:'最新情報は持っていません / No live data',
    links:[searchLink(question)],
  };
}

const SENSITIVE = /(薬|症状|病気|診断|副作用|妊娠|手術|違法|訴訟|裁判|慰謝料|契約|相続|税金|確定申告|投資|借金|ローン|保険)/;
const FACT_ASK = /(誰|いつ|何年|何歳|いくら|何人|何km|何キロ|人口|生年|没年|発売日|創業|設立|首都|面積|定義|とは何|について教えて|の違い|の意味)/;

/**
 * その回だけの注意書き。システムプロンプトへ**足す**（会話の途中に2つ目の system を
 * 挟まない＝既存の buildMessages の規約）。空文字なら何も足さない。
 */
export function turnGuard(question) {
  const q = toHalf(question);
  const notes = [];
  if (SENSITIVE.test(q)) {
    notes.push('この質問は健康・法律・お金に関わります。一般に知られていることだけを述べ、最後に専門家へ相談するよう必ず書いてください。');
  }
  if (FACT_ASK.test(q)) {
    notes.push('正確に覚えていない固有名詞・数値・年月日は書かず、「確かではありません」と添えてください。知らないことは「分かりません」と答えてください。');
  }
  return notes.length ? `【この質問への注意】\n${notes.join('\n')}` : '';
}

// ---------------------------------------------------------------------------
// 3. 書いた答えの点検（モデルが書いた後）
// ---------------------------------------------------------------------------

const RE_URL = /https?:\/\/[^\s)）」』>]+/g;
// 数字: 2桁以上（年・金額・人数・割合）。1桁は「3つ」「2回」のような言い回しが大半なので数えない
const RE_NUM = /\d[\d,]*(?:\.\d+)?/g;
// 肯定の言い切りだけ（「検索しました」「調べたところ」）。「検索していません」「調べられません」は
// 正直な説明なので拾わない——下の NEGATED を含む文は最初から対象外にする
const RE_CLAIM = /(検索し(ま?した|てみ|てき)|(ネット|ウェブ|インターネット|web)で調べ|調べ(てみ)?ま?した|調べたところ|調べた結果|最新の情報を確認し|確認してきました)/i;
const NEGATED = /(ません|ていない|できない|ないです|ないため|ありません|いません|ないので)/;

/** 行頭の番号（「1.」「2)」）は数字ではなく箇条書きの記号。拾うと毎回誤検知する */
function stripListMarkers(text) {
  return text.replace(/^\s*\d+[.)．、]\s*/gm, '');
}

/**
 * 答えの中の「根拠の無いもの」を拾う。
 * known = 質問・会話・サイトの知識など、**答えが根拠にしてよい文字列**。
 * そこに無い2桁以上の数字・URL、「検索しました」という主張は、モデルの作り話の疑いが高い。
 * 判定は「疑い」であって断定ではない（正しい数字を知っていることもある）。
 */
export function auditAnswer(answer, known = '') {
  const text = stripListMarkers(toHalf(answer));
  const base = toHalf(known).replace(/,/g, '');
  const reasons = [];

  const nums = [];
  for (const m of text.matchAll(RE_NUM)) {
    const raw = m[0].replace(/,/g, '');
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 2) continue;
    if (base.includes(raw)) continue;
    if (!nums.includes(raw)) nums.push(raw);
  }
  if (nums.length) {
    reasons.push({ code:'number', text:`確かめていない数字（${nums.slice(0, 4).join('・')}${nums.length > 4 ? ' ほか' : ''}）が含まれます`, items:nums });
  }

  const urls = [];
  for (const m of text.matchAll(RE_URL)) if (!base.includes(m[0])) urls.push(m[0]);
  if (urls.length) {
    reasons.push({ code:'url', text:'実在を確かめていないURLが含まれます（AIは存在しないURLを作ることがあります）', items:urls.slice(0, 3) });
  }

  const claimed = text.split(/[。！？!?\n]+/).some((sentence) => !NEGATED.test(sentence) && RE_CLAIM.test(sentence));
  if (claimed) {
    reasons.push({ code:'claim', text:'「調べた・検索した」と書いていますが、このAIは調べられません（作り話です）', items:[] });
  }

  return { level: reasons.length ? 'check' : 'ok', reasons };
}

/**
 * モデルが出した logprob から自信を見積もる。samples は各トークンの対数確率の配列。
 *
 * ★閾値は暫定（手元の少数の試行から置いた値）。「確かさ」ではなく「迷いの量」なので、
 *   画面には「自信が低め」と控えめに出す。20トークン未満は標本が小さすぎて判定しない。
 */
export function confidenceOf(samples) {
  const lp = (samples ?? []).filter((x) => Number.isFinite(x) && x <= 0);
  if (lp.length < 20) return { level:'unknown', n:lp.length, meanP:NaN, lowShare:NaN };
  const probs = lp.map((x) => Math.exp(x));
  const meanP = probs.reduce((a, b) => a + b, 0) / probs.length;
  const lowShare = probs.filter((p) => p < 0.4).length / probs.length;
  const low = meanP < 0.6 || lowShare > 0.3;
  return { level: low ? 'low' : 'ok', n:lp.length, meanP, lowShare };
}

/** 画面へ出す1行へ畳む。何も無ければ空文字（出さない） */
export function guardSummary(audit, confidence) {
  const parts = [];
  for (const r of audit?.reasons ?? []) parts.push(r.text);
  if (confidence?.level === 'low') parts.push('AI自身の自信が低めです（迷いながら書いています）');
  return parts;
}

// ---------------------------------------------------------------------------
// 4. 会話の長さ（文脈あふれ対策）
// ---------------------------------------------------------------------------

/**
 * 履歴を**文字数の予算**で切る。件数だけで切ると、長文の貼り付けが数件あるだけで
 * 4096トークンの窓を超え、**先頭（＝システムプロンプトと古い会話）が黙って落ちる**。
 * すると人格・禁止事項が消え、嘘が一気に増える。例外もエラーも出ない。
 * 最後の質問は必ず残す（ここを切ると見当違いの答えになる）。
 *
 * history: [{role,text}]。新しい方から詰めて、予算に入る分だけ返す（順序は元のまま）。
 */
export function fitHistory(history, budgetChars = 3000) {
  const kept = [];
  let used = 0;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const len = history[i].text.length;
    if (kept.length && used + len > budgetChars) break;   // 最後の1件は予算を超えても残す
    kept.unshift(history[i]);
    used += len;
  }
  return kept;
}

// ---------------------------------------------------------------------------
// 5. GPUの上限
// ---------------------------------------------------------------------------

/**
 * WebGPU は、要求した上限（requiredLimits）までしか使えない。WebLLM は**モデルの最低限だけ**
 * 要求するので、端末が本当は持っている上限（adapter.limits）より低い値で動いている。
 * ここでは、端末が対応している範囲で**上限を端末の最大まで引き上げる**。
 *
 * ★できること／できないこと:
 *   できる = 1つのバッファ・1回の結びつけの大きさの天井を、端末の最大にそろえる
 *            （長い会話や大きいモデルで「上限を超えた」と落ちる確率が下がる）
 *   できない = 端末の物理メモリを増やすこと。GPUが実際に確保できる量は端末次第
 * ★要求は**端末の対応値を超えない**（超えると requestDevice が失敗する）。
 *   それでも失敗したら、元の要求でやり直す（installGpuLimitBoost）。
 */
export const BOOST_KEYS = [
  'maxBufferSize',
  'maxStorageBufferBindingSize',
  'maxComputeWorkgroupStorageSize',
  'maxStorageBuffersPerShaderStage',
  'maxComputeInvocationsPerWorkgroup',
];

export function boostLimits(requested = {}, supported = {}) {
  const out = { ...requested };
  for (const key of BOOST_KEYS) {
    const max = Number(supported?.[key]);
    if (!Number.isFinite(max) || max <= 0) continue;
    // 端末の最大へそろえる。端末の対応値を超える要求は requestDevice が断るので、
    // 元の要求が最大より大きい（＝そもそも通らない）ときも最大へ丸める
    out[key] = max;
  }
  return out;
}

/** 画面用: バイト数を GB 表記に */
export function gbText(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return `${(n / 1024 ** 3).toFixed(n >= 1024 ** 3 ? 1 : 2)}GB`;
}

/**
 * GPUAdapter.requestDevice を包んで、上限を引き上げて要求する。
 * 失敗したら元の要求でやり直す（引き上げのせいで起動できなくなるのが一番まずい）。
 * 結果は scope.__zero1Gpu に残し、onResult があれば呼ぶ（worker → ページへの報告用）。
 */
export function installGpuLimitBoost(scope = globalThis, onResult = () => {}) {
  const proto = scope?.GPUAdapter?.prototype;
  if (!proto || typeof proto.requestDevice !== 'function') return { installed:false, why:'GPUAdapter が無い' };
  if (proto.__zero1Boost) return { installed:true, already:true };
  const original = proto.requestDevice;
  proto.requestDevice = async function boostedRequestDevice(descriptor) {
    let tried = null;
    try {
      const supported = {};
      for (const key of BOOST_KEYS) supported[key] = this.limits?.[key];
      tried = boostLimits(descriptor?.requiredLimits ?? {}, supported);
    } catch { tried = null; }
    if (tried) {
      try {
        const device = await original.call(this, { ...(descriptor ?? {}), requiredLimits: tried });
        const result = { boosted:true, limits:{} };
        for (const key of BOOST_KEYS) result.limits[key] = device?.limits?.[key] ?? tried[key];
        scope.__zero1Gpu = result; try { onResult(result); } catch { /* 報告の失敗で起動を止めない */ }
        return device;
      } catch (cause) {
        // 端末が断った。元の要求でやり直す（ここで投げ直すと起動ごと失敗する）
        const result = { boosted:false, why:`${cause?.name ?? 'Error'}: ${cause?.message ?? cause}`.slice(0, 160), limits:{} };
        scope.__zero1Gpu = result; try { onResult(result); } catch { /* 同上 */ }
      }
    }
    return original.call(this, descriptor);
  };
  proto.__zero1Boost = true;
  return { installed:true };
}

// ---------------------------------------------------------------------------
// 6. ゲーム案内モード（答えをこのサイトの知識だけに絞る）
// ---------------------------------------------------------------------------

/**
 * 案内モードでモデルへ足す規則。小さいモデルが一番嘘をつくのは「持っていない事実」を聞かれたとき。
 * 事実（buildSiteContext）に書かれたことだけで答えさせ、無ければ無いと言わせる。
 */
export const GUIDE_RULE = '【案内モード】上の「端末内に持っている事実」に書かれていることだけで答えてください。'
  + '書かれていないことは足さず、「このサイトの情報にはありません」と答えてください。';

/** 事実が無いのにモデルへ渡すと、モデルは存在しないゲームや機能を作る。あいさつだけは通す */
const CHITCHAT = /^(こんにちは|こんばんは|おはよう|はじめまして|ありがとう|どうも|やあ|hello|hi|hey)[\s、。！!?？]*$/i;

export function isChitchat(question) {
  return CHITCHAT.test(toHalf(question).trim());
}

/**
 * 案内モードで、サイトの事実もゲームの当たりも無い質問への答え。**モデルを通さない**。
 * あいさつなら null（モデルが短く返す）。
 */
export function guideMiss(question) {
  if (isChitchat(question)) return null;
  return {
    answer:'案内モードでは、このサイトの情報だけで答えます。その質問に合う情報は見つかりませんでした。'
      + 'ゲーム名・ジャンル（アクション・パズルなど）・「おすすめは？」のように聞くと案内できます。',
    label:'サイトの情報にありません / Not in site info',
    links:[{ label:'トップページを見る / Open the top page', href:'index.html' }],
  };
}

// ---------------------------------------------------------------------------
// 7. 長期会話の自動要約
// ---------------------------------------------------------------------------

/**
 * モデルへは直近の数往復しか渡さない（窓が狭い）。それより前は「覚えていない」ことになり、
 * 「さっき言った名前」が消える。そこで**窓から外れた分だけ**を短く要約して持ち回る。
 *
 * ★要約はモデル自身が書くので、ここでも嘘が入りうる。だから①利用者が述べたことだけを書かせ
 *   ②書かれた要約は auditAnswer（根拠の無い数字・URL・「検索した」）に掛け、引っかかれば**捨てる**
 *   ③画面に全文を見せて、利用者がいつでも消せるようにする。
 */
export const SUMMARY_MAX_CHARS = 400;

/**
 * いま要約すべき範囲 [from, to)。窓（直近 turns 件）の外にあり、まだ要約していない分が
 * minBatch 件以上たまったときだけ返す（1件ごとに回すと、毎回GPUを使って電池を食う）。
 */
export function summaryRange(total, covered, turns = 8, minBatch = 4, maxBatch = 8) {
  const outside = Math.max(0, Number(total) - turns);
  const from = Math.max(0, Number(covered) || 0);
  if (!Number.isFinite(outside) || outside - from < minBatch) return null;
  // ★1回に頼むのは maxBatch 件まで。溜まりきった長い履歴を丸ごと渡すと窓（約4096トークン）を超えて
  //   断られ、失敗のたびに溜まりが増えて永久に要約できなくなる。残りは次の答えの後に続きから進める
  return { from, to: Math.min(outside, from + maxBatch) };
}

/** 要約を頼むメッセージ。小さいモデルが守れるよう、規則は短く具体的にする */
export function summaryMessages(previous, messages) {
  const transcript = messages.map((m) => `${m.role === 'user' ? '利用者' : 'AI'}: ${String(m.text).slice(0, 300)}`).join('\n');
  const prior = previous ? `【これまでの要約】\n${previous}\n\n` : '';
  return [
    { role:'system', content:'あなたは会話の記録係です。次の規則を必ず守ります。\n'
      + '・利用者が述べた事実・頼みごと・決まったことだけを、日本語の箇条書き（・で始める）で3〜6行にまとめる。\n'
      + '・1行は40字以内。AIの答えの内容は、利用者が採用したことだけ書く。\n'
      + '・推測・補足・感想は書かない。会話に無い数字・名前・URLは絶対に書かない。\n'
      + '・「これまでの要約」があれば、新しい会話を足して1つにまとめ直す。' },
    { role:'user', content:`${prior}【新しい会話】\n${transcript}\n\n上の規則で要約だけを書いてください。` },
  ];
}

/**
 * モデルが書いた要約を受け入れるか。受け入れるなら整形した文字列、捨てるなら null。
 * known = 要約の材料（前の要約＋要約した会話）。そこに無い数字・URL・「検索した」は作り話の疑い。
 */
export function acceptSummary(raw, known = '') {
  let text = String(raw ?? '').replace(/\r/g, '').trim();   // 原文のまま持つ（正規化は点検側だけ）
  if (!text) return null;
  text = text.split('\n').map((l) => l.trim()).filter(Boolean)
    .map((l) => (/^[・\-*•]/.test(l) ? `・${l.replace(/^[・\-*•]\s*/, '')}` : `・${l}`)).join('\n');
  if (text.length > SUMMARY_MAX_CHARS) text = `${text.slice(0, SUMMARY_MAX_CHARS - 1)}…`;
  if (auditAnswer(text, known).level !== 'ok') return null;
  return text;
}
