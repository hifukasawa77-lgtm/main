/* 語りの原稿 narration/lines.json を書き出す。字幕（movies.js）の一文に、ADD のひと言を続ける。
 * 1場面は長くて5秒8、最後は5秒。読み違える語だけ READ に載せる（合成器が返す kana を全部読んで確かめる）。
 *   node scripts/genpei-media/narration.mjs [movies.json の書き出し先] */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { MOVIES } from './movies.js';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), 'narration'); fs.mkdirSync(D, { recursive: true });
const READ = [['都の候うぞ', 'みやこのさぶろうぞ'], ['古き都', 'ふるきみやこ'], ['南都', 'なんと'], ['都', 'みやこ'], ['寺々', 'てらでら'], ['千年', 'せんねん'], ['逃げ遅れ', 'にげおくれ'], ['墜つ', 'おつ'], ['寿永', 'じゅえい'], ['元暦', 'げんりゃく'], ['生食と磨墨', 'いけずきと、するすみ'], ['もう一つの政', 'もうひとつのまつりごと'], ['藤原泰衡', 'ふじわらのやすひら'], ['逆落とし', 'さかおとし'], ['宇治川', 'うじがわ']];
const ADD = {
  ishibashiyama: ['', '平氏打倒の、旗を掲げる。', '味方は、わずか一割。', '', ''],
  fujikawa: ['', '東国の兵に、おびえていた。', '羽音は、大軍のように響いた。', '武具も捨て、西へと逃げる。', ''],
  'nanto-shoutou': ['寺々は、平氏に従わなかった。', '風の強い、冬の夜。', '逃げ遅れた人々も、炎の中に。', '千年の祈りが、灰となる。', ''],
  'kiyomori-death': ['平氏の都に、影が差す。', '太政大臣にまで昇った男。', '身は、燃えるように熱い。', 'それが、最後の言葉だった。', '平氏は、柱を失った。'],
  'yowa-famine': ['日照りの年が、続いていた。', '種もみさえ、食べ尽くされる。', '救いの手は、足りない。', '', 'だが、争いの火は消えない。'],
  kurikara: ['平氏十万が、陣を張る。', '兵を、ひそかに背後へ回す。', '軍記が伝える、火牛の計。', '', '都は、もう遠くない。'],
  'miyako-ochi': ['義仲の軍が、迫る。', '', '帝は、わずか六つ。', '帝のしるしを、渡さぬために。', '再び帰る日は、来なかった。'],
  'juei-senji': ['町は、義仲が抑えていた。', '相手は、鎌倉の頼朝である。', '', '罪人だった男が、認められた。', ''],
  'ujigawa-awazu': ['水は、冷たく速い。', '名馬、生食と磨墨。', '都は、落ちた。', '', 'これが、最期の地。'],
  ichinotani: ['平氏は、守りを固めていた。', '従うのは、七十騎。', '逆落としの、奇襲である。', '人々は、沖の舟へと逃げる。', '十六歳。笛の名手だった。'],
  'yashima-yoichi': ['日は、傾きかけていた。', '射てみよ、との誘いである。', 'まだ、二十歳にも満たない。', '', '静かな、ひととき。'],
  dannoura: ['源平、最後の戦いである。', 'はじめは、平氏が優勢だった。', '味方の裏切りも、重なった。', '二位の尼は、帝を抱く。', ''],
  'shugo-jito': ['', '頼朝の、名代である。', '義経を捕らえるため、という名目で。', '貴族の世の、仕組みが変わる。', ''],
  koromogawa: ['兄に追われて。', 'かばう者は、もういない。', '矢を受けて、なお倒れない。', '義経は、静かに経を読む。', '伝説だけが、残った。'],
  'oshu-war': ['義経をかくまった、奥州を討つ。', '全国の武士が、集められた。', '守りの兵は、三日で破れた。', '', ''],
};
for (const [k, m] of Object.entries(MOVIES)) if (!ADD[k] || ADD[k].length !== m.shots.length) throw Error('語りのひと言が場面の数と合わない: ' + k);
const lines = {}, read = {};
for (const [k, m] of Object.entries(MOVIES)) { lines[k] = m.shots.map((s, i) => s.sub[0].replace(/。$/, '') + '。' + ADD[k][i]); for (const t of lines[k]) { const r = READ.reduce((a, [x, y]) => a.replaceAll(x, y), t); if (r !== t) read[t] = r; } }
fs.writeFileSync(D + '/lines.json', JSON.stringify({ style: 13, q: { speedScale: .98, pitchScale: -.03, intonationScale: 1.15, volumeScale: 1, prePhonemeLength: .05, postPhonemeLength: .15, outputSamplingRate: 48000, outputStereo: false }, read, lines }, null, 1) + '\n');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(Object.fromEntries(Object.entries(MOVIES).map(([k, m]) => [k, { cue: m.cue, sfx: m.sfx }]))));
console.log('語り', Object.values(lines).flat().length, '本／読み替え', Object.keys(read).length);
