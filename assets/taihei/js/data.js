/* 太平風雲記 — データ定義（勢力・武将・国・史実イベント・文章・絵の一覧）
 * ルールは rules.js、合戦は battle.js、地図は map.js、画面は app.js。
 * 読み込み順は taihei.html の <script> を参照（素の <script> で名前空間を共有する）。 */
'use strict';
const DATA = { provinces: null, provById: {} };

/* ==TAIHEI_EMBED_START== 以下は自動生成。手で編集しないこと。
   scripts/gen-taihei-embed.mjs が assets/taihei/provinces.json から作る。 */
const EMBED = {
  provinces: {"version":3,"provinces":[{"id":"mutsu","jp":"陸奥","en":"Mutsu","circuit":"tosando","region":"東山道","x":760,"y":70,"mx":0.79565,"my":0.49436,"terrain":"mountain","koku":752,"adjacency":["dewa","echigo","hitachi","shimotsuke"]},{"id":"dewa","jp":"出羽","en":"Dewa","circuit":"tosando","region":"東山道","x":680,"y":95,"mx":0.79077,"my":0.3099,"terrain":"mountain","koku":392,"adjacency":["echigo","mutsu"]},{"id":"hitachi","jp":"常陸","en":"Hitachi","circuit":"tokaido","region":"東海道","x":800,"y":255,"mx":0.70581,"my":0.69054,"terrain":"plain","koku":572,"adjacency":["mutsu","shimotsuke","shimousa"]},{"id":"shimotsuke","jp":"下野","en":"Shimotsuke","circuit":"tosando","region":"東山道","x":725,"y":225,"mx":0.6875,"my":0.65278,"terrain":"plain","koku":370,"adjacency":["hitachi","kozuke","musashi","mutsu","shimousa"]},{"id":"kozuke","jp":"上野","en":"Kozuke","circuit":"tosando","region":"東山道","x":655,"y":245,"mx":0.65186,"my":0.6224,"terrain":"mountain","koku":446,"adjacency":["echigo","musashi","shimotsuke","shinano"]},{"id":"shimousa","jp":"下総","en":"Shimousa","circuit":"tokaido","region":"東海道","x":795,"y":300,"mx":0.67603,"my":0.72396,"terrain":"plain","koku":424,"adjacency":["hitachi","kazusa","musashi","shimotsuke"]},{"id":"kazusa","jp":"上総","en":"Kazusa","circuit":"tokaido","region":"東海道","x":815,"y":345,"mx":0.67847,"my":0.75781,"terrain":"coast","koku":391,"adjacency":["awa_kanto","sagami","shimousa"]},{"id":"awa_kanto","jp":"安房","en":"Awa(Boso)","circuit":"tokaido","region":"東海道","x":800,"y":390,"mx":0.65601,"my":0.79991,"terrain":"coast","koku":41,"adjacency":["kazusa","sagami"]},{"id":"musashi","jp":"武蔵","en":"Musashi","circuit":"tokaido","region":"東海道","x":720,"y":300,"mx":0.65332,"my":0.71615,"terrain":"plain","koku":720,"adjacency":["kai","kozuke","sagami","shimotsuke","shimousa"]},{"id":"sagami","jp":"相模","en":"Sagami","circuit":"tokaido","region":"東海道","x":700,"y":350,"mx":0.64722,"my":0.75608,"terrain":"coast","koku":175,"adjacency":["awa_kanto","izu","kai","kazusa","musashi","suruga"]},{"id":"echigo","jp":"越後","en":"Echigo","circuit":"hokurikudo","region":"北陸道","x":615,"y":165,"mx":0.63208,"my":0.51519,"terrain":"plain","koku":263,"adjacency":["dewa","etchu","kozuke","mutsu","sado","shinano"]},{"id":"sado","jp":"佐渡","en":"Sado","circuit":"hokurikudo","region":"北陸道","x":555,"y":130,"mx":0.65991,"my":0.42491,"terrain":"coast","koku":15,"adjacency":["echigo"]},{"id":"etchu","jp":"越中","en":"Etchu","circuit":"hokurikudo","region":"北陸道","x":560,"y":220,"mx":0.56592,"my":0.50564,"terrain":"mountain","koku":342,"adjacency":["echigo","hida","kaga","noto","shinano"]},{"id":"noto","jp":"能登","en":"Noto","circuit":"hokurikudo","region":"北陸道","x":500,"y":190,"mx":0.56836,"my":0.47352,"terrain":"coast","koku":189,"adjacency":["etchu","kaga"]},{"id":"kaga","jp":"加賀","en":"Kaga","circuit":"hokurikudo","region":"北陸道","x":500,"y":245,"mx":0.5271,"my":0.52214,"terrain":"plain","koku":320,"adjacency":["echizen","etchu","noto"]},{"id":"echizen","jp":"越前","en":"Echizen","circuit":"hokurikudo","region":"北陸道","x":470,"y":295,"mx":0.50024,"my":0.56597,"terrain":"plain","koku":449,"adjacency":["kaga","mino","omi","wakasa"]},{"id":"wakasa","jp":"若狭","en":"Wakasa","circuit":"hokurikudo","region":"北陸道","x":450,"y":315,"mx":0.46948,"my":0.59375,"terrain":"coast","koku":77,"adjacency":["echizen","omi","tanba"]},{"id":"shinano","jp":"信濃","en":"Shinano","circuit":"tosando","region":"東山道","x":600,"y":300,"mx":0.5957,"my":0.59809,"terrain":"mountain","koku":294,"adjacency":["echigo","etchu","hida","kai","kozuke","mikawa","mino","totomi"]},{"id":"kai","jp":"甲斐","en":"Kai","circuit":"tokaido","region":"東海道","x":660,"y":340,"mx":0.61035,"my":0.6849,"terrain":"mountain","koku":164,"adjacency":["musashi","sagami","shinano","suruga"]},{"id":"hida","jp":"飛騨","en":"Hida","circuit":"tosando","region":"東山道","x":560,"y":280,"mx":0.55884,"my":0.5803,"terrain":"mountain","koku":24,"adjacency":["etchu","mino","shinano"]},{"id":"mino","jp":"美濃","en":"Mino","circuit":"tosando","region":"東山道","x":540,"y":350,"mx":0.50391,"my":0.63628,"terrain":"plain","koku":413,"adjacency":["echizen","hida","ise","omi","owari","shinano"]},{"id":"totomi","jp":"遠江","en":"Totomi","circuit":"tokaido","region":"東海道","x":645,"y":390,"mx":0.5498,"my":0.75391,"terrain":"plain","koku":230,"adjacency":["mikawa","shinano","suruga"]},{"id":"suruga","jp":"駿河","en":"Suruga","circuit":"tokaido","region":"東海道","x":680,"y":380,"mx":0.58203,"my":0.7474,"terrain":"coast","koku":135,"adjacency":["izu","kai","sagami","totomi"]},{"id":"izu","jp":"伊豆","en":"Izu","circuit":"tokaido","region":"東海道","x":702,"y":415,"mx":0.61182,"my":0.75477,"terrain":"coast","koku":62,"adjacency":["sagami","suruga"]},{"id":"mikawa","jp":"三河","en":"Mikawa","circuit":"tokaido","region":"東海道","x":600,"y":392,"mx":0.52246,"my":0.71832,"terrain":"plain","koku":261,"adjacency":["owari","shinano","totomi"]},{"id":"owari","jp":"尾張","en":"Owari","circuit":"tokaido","region":"東海道","x":558,"y":392,"mx":0.51294,"my":0.65972,"terrain":"plain","koku":412,"adjacency":["ise","mikawa","mino"]},{"id":"ise","jp":"伊勢","en":"Ise","circuit":"tokaido","region":"東海道","x":530,"y":412,"mx":0.48608,"my":0.70313,"terrain":"coast","koku":510,"adjacency":["iga","kii","mino","omi","owari","shima"]},{"id":"shima","jp":"志摩","en":"Shima","circuit":"tokaido","region":"東海道","x":552,"y":432,"mx":0.49121,"my":0.75825,"terrain":"coast","koku":16,"adjacency":["ise"]},{"id":"omi","jp":"近江","en":"Omi","circuit":"tosando","region":"東山道","x":485,"y":342,"mx":0.47363,"my":0.6441,"terrain":"plain","koku":792,"adjacency":["echizen","iga","ise","mino","tanba","wakasa","yamashiro"]},{"id":"yamashiro","jp":"山城","en":"Yamashiro","circuit":"kinai","region":"畿内","x":452,"y":382,"mx":0.45703,"my":0.64366,"terrain":"plain","koku":203,"adjacency":["iga","kawachi","omi","settsu","tanba","yamato"]},{"id":"yamato","jp":"大和","en":"Yamato","circuit":"kinai","region":"畿内","x":452,"y":422,"mx":0.44775,"my":0.68967,"terrain":"mountain","koku":403,"adjacency":["iga","kawachi","kii","yamashiro"]},{"id":"kawachi","jp":"河内","en":"Kawachi","circuit":"kinai","region":"畿内","x":422,"y":412,"mx":0.43701,"my":0.6862,"terrain":"plain","koku":218,"adjacency":["izumi","settsu","yamashiro","yamato"]},{"id":"izumi","jp":"和泉","en":"Izumi","circuit":"kinai","region":"畿内","x":412,"y":432,"mx":0.42725,"my":0.6888,"terrain":"coast","koku":127,"adjacency":["awaji","kawachi","kii","settsu"]},{"id":"settsu","jp":"摂津","en":"Settsu","circuit":"kinai","region":"畿内","x":402,"y":392,"mx":0.43335,"my":0.66016,"terrain":"coast","koku":272,"adjacency":["awaji","harima","izumi","kawachi","tanba","yamashiro"]},{"id":"iga","jp":"伊賀","en":"Iga","circuit":"tokaido","region":"東海道","x":490,"y":400,"mx":0.46826,"my":0.68403,"terrain":"mountain","koku":90,"adjacency":["ise","omi","yamashiro","yamato"]},{"id":"kii","jp":"紀伊","en":"Kii","circuit":"nankaido","region":"南海道","x":440,"y":470,"mx":0.40747,"my":0.70616,"terrain":"mountain","koku":219,"adjacency":["awa_shikoku","ise","izumi","yamato"]},{"id":"tanba","jp":"丹波","en":"Tanba","circuit":"sanindo","region":"山陰道","x":410,"y":350,"mx":0.44531,"my":0.63064,"terrain":"mountain","koku":237,"adjacency":["harima","omi","settsu","tajima","tango","wakasa","yamashiro"]},{"id":"tango","jp":"丹後","en":"Tango","circuit":"sanindo","region":"山陰道","x":400,"y":318,"mx":0.44434,"my":0.56597,"terrain":"coast","koku":99,"adjacency":["tajima","tanba"]},{"id":"tajima","jp":"但馬","en":"Tajima","circuit":"sanindo","region":"山陰道","x":360,"y":320,"mx":0.4209,"my":0.56033,"terrain":"mountain","koku":103,"adjacency":["harima","inaba","tanba","tango"]},{"id":"harima","jp":"播磨","en":"Harima","circuit":"sanyodo","region":"山陽道","x":360,"y":390,"mx":0.40405,"my":0.62326,"terrain":"plain","koku":275,"adjacency":["bizen","mimasaka","sanuki","settsu","tajima","tanba"]},{"id":"mimasaka","jp":"美作","en":"Mimasaka","circuit":"sanyodo","region":"山陽道","x":330,"y":368,"mx":0.37256,"my":0.57161,"terrain":"mountain","koku":167,"adjacency":["bitchu","bizen","harima","hoki","inaba"]},{"id":"bizen","jp":"備前","en":"Bizen","circuit":"sanyodo","region":"山陽道","x":320,"y":400,"mx":0.36597,"my":0.60938,"terrain":"plain","koku":201,"adjacency":["bitchu","harima","mimasaka","sanuki"]},{"id":"bitchu","jp":"備中","en":"Bitchu","circuit":"sanyodo","region":"山陽道","x":290,"y":400,"mx":0.34985,"my":0.602,"terrain":"plain","koku":158,"adjacency":["bingo","bizen","hoki","mimasaka"]},{"id":"bingo","jp":"備後","en":"Bingo","circuit":"sanyodo","region":"山陽道","x":250,"y":400,"mx":0.32373,"my":0.59809,"terrain":"mountain","koku":167,"adjacency":["aki","bitchu","izumo"]},{"id":"inaba","jp":"因幡","en":"Inaba","circuit":"sanindo","region":"山陰道","x":320,"y":322,"mx":0.396,"my":0.53776,"terrain":"coast","koku":80,"adjacency":["hoki","mimasaka","tajima"]},{"id":"hoki","jp":"伯耆","en":"Hoki","circuit":"sanindo","region":"山陰道","x":290,"y":332,"mx":0.37354,"my":0.52648,"terrain":"mountain","koku":90,"adjacency":["bitchu","inaba","izumo","mimasaka","oki"]},{"id":"izumo","jp":"出雲","en":"Izumo","circuit":"sanindo","region":"山陰道","x":220,"y":350,"mx":0.34033,"my":0.49783,"terrain":"coast","koku":168,"adjacency":["bingo","hoki","iwami","oki"]},{"id":"iwami","jp":"石見","en":"Iwami","circuit":"sanindo","region":"山陰道","x":180,"y":380,"mx":0.27686,"my":0.51606,"terrain":"mountain","koku":100,"adjacency":["aki","izumo","suo"]},{"id":"aki","jp":"安芸","en":"Aki","circuit":"sanyodo","region":"山陽道","x":200,"y":420,"mx":0.2832,"my":0.58724,"terrain":"coast","koku":175,"adjacency":["bingo","iwami","iyo","suo"]},{"id":"suo","jp":"周防","en":"Suo","circuit":"sanyodo","region":"山陽道","x":150,"y":440,"mx":0.22998,"my":0.58594,"terrain":"coast","koku":150,"adjacency":["aki","iwami","iyo","nagato"]},{"id":"nagato","jp":"長門","en":"Nagato","circuit":"sanyodo","region":"山陽道","x":110,"y":450,"mx":0.20068,"my":0.56771,"terrain":"coast","koku":117,"adjacency":["buzen","suo"]},{"id":"awa_shikoku","jp":"阿波","en":"Awa(Shikoku)","circuit":"nankaido","region":"南海道","x":330,"y":480,"mx":0.37061,"my":0.69835,"terrain":"mountain","koku":165,"adjacency":["awaji","iyo","kii","sanuki","tosa"]},{"id":"sanuki","jp":"讃岐","en":"Sanuki","circuit":"nankaido","region":"南海道","x":300,"y":460,"mx":0.34912,"my":0.65365,"terrain":"coast","koku":113,"adjacency":["awa_shikoku","awaji","bizen","harima","iyo"]},{"id":"iyo","jp":"伊予","en":"Iyo","circuit":"nankaido","region":"南海道","x":230,"y":470,"mx":0.29565,"my":0.64149,"terrain":"coast","koku":329,"adjacency":["aki","awa_shikoku","bungo","sanuki","suo","tosa"]},{"id":"tosa","jp":"土佐","en":"Tosa","circuit":"nankaido","region":"南海道","x":280,"y":522,"mx":0.31494,"my":0.71441,"terrain":"mountain","koku":88,"adjacency":["awa_shikoku","iyo"]},{"id":"buzen","jp":"豊前","en":"Buzen","circuit":"saikaido","region":"西海道","x":120,"y":472,"mx":0.19019,"my":0.60677,"terrain":"coast","koku":145,"adjacency":["bungo","chikuzen","nagato"]},{"id":"bungo","jp":"豊後","en":"Bungo","circuit":"saikaido","region":"西海道","x":110,"y":510,"mx":0.20898,"my":0.67752,"terrain":"mountain","koku":376,"adjacency":["buzen","chikugo","higo","hyuga","iyo"]},{"id":"chikuzen","jp":"筑前","en":"Chikuzen","circuit":"saikaido","region":"西海道","x":70,"y":472,"mx":0.16431,"my":0.60243,"terrain":"coast","koku":333,"adjacency":["buzen","chikugo","hizen"]},{"id":"chikugo","jp":"筑後","en":"Chikugo","circuit":"saikaido","region":"西海道","x":80,"y":510,"mx":0.16113,"my":0.62674,"terrain":"plain","koku":239,"adjacency":["bungo","chikuzen","higo","hizen"]},{"id":"hizen","jp":"肥前","en":"Hizen","circuit":"saikaido","region":"西海道","x":32,"y":490,"mx":0.14722,"my":0.61719,"terrain":"coast","koku":278,"adjacency":["chikugo","chikuzen","higo"]},{"id":"higo","jp":"肥後","en":"Higo","circuit":"saikaido","region":"西海道","x":62,"y":550,"mx":0.15576,"my":0.6875,"terrain":"mountain","koku":307,"adjacency":["bungo","chikugo","hizen","hyuga","osumi","satsuma"]},{"id":"hyuga","jp":"日向","en":"Hyuga","circuit":"saikaido","region":"西海道","x":110,"y":560,"mx":0.16968,"my":0.78776,"terrain":"mountain","koku":140,"adjacency":["bungo","higo","osumi"]},{"id":"osumi","jp":"大隅","en":"Osumi","circuit":"saikaido","region":"西海道","x":80,"y":600,"mx":0.12939,"my":0.80122,"terrain":"coast","koku":181,"adjacency":["higo","hyuga","satsuma"]},{"id":"satsuma","jp":"薩摩","en":"Satsuma","circuit":"saikaido","region":"西海道","x":40,"y":592,"mx":0.10962,"my":0.77431,"terrain":"coast","koku":258,"adjacency":["higo","osumi"]},{"id":"awaji","jp":"淡路","en":"Awaji","circuit":"nankaido","region":"南海道","x":372,"y":442,"mx":0.39307,"my":0.67795,"terrain":"coast","koku":56,"adjacency":["awa_shikoku","izumi","sanuki","settsu"]},{"id":"oki","jp":"隠岐","en":"Oki","circuit":"sanindo","region":"山陰道","x":214,"y":292,"mx":0.36987,"my":0.42057,"terrain":"coast","koku":16,"adjacency":["hoki","izumo"]}]},
};
/* ==TAIHEI_EMBED_END== */

async function loadProvinces() {
  let provinces = null;
  // file:// で開いた場合、fetchはCORSエラーになると分かっているので試みない（genpei.html踏襲）。
  // ここで試みるとブラウザがネットワークエラーをconsole.errorへ出してしまい、
  // try/catchで捕まえてもコンソール上は「例外が出た」ように見える。
  if (location.protocol !== 'file:') {
    try {
      const res = await fetch('assets/taihei/provinces.json', { cache: 'no-store' });
      if (res.ok) provinces = (await res.json()).provinces;
    } catch (e) { /* http(s)配信でも念のためフォールバック */ }
  }
  if (!provinces || !provinces.length) provinces = EMBED.provinces.provinces;
  DATA.provinces = provinces;
  DATA.provById = Object.fromEntries(provinces.map((p) => [p.id, p]));
  return DATA;
}
const dataReady = loadProvinces();

/* ==========================================================================
 * 定数群 / Constants
 * ========================================================================== */

/* ---- ルール数値 / Rule knobs ---- */
const RULE = {
  scenario: { defaultId: 'genko' },
  reward: { gracePeriod: 3, patienceTurns: 3, minFulfillRatio: 0.5, unrewardedPenalty: 15, graceRelaxMul: 0.5, goldPerValue: 2, fiefValue: 90, fiefPerProvince: 2, fiefIncomeCut: 0.18 },
  life: { genpuku: 10 },
  economy: { incomePerKoku: 0.055, upkeepPerMan: 0.034, admin: 1.5, storeFree: 2500, storeLoss: 0.03, harvestMonth: 9, harvestMul: 3, recruitCost: 0.8, desertion: 0.06 },
  ap: { base: 3, perProvinces: 4, max: 9 },
  war: { minSortie: 40, keepGarrison: 40, courtBetrayalRel: 20, courtBetrayalPrestige: 10 },
  difficulty: { easy: { foe: 0.85, income: 1.2 }, normal: { foe: 1, income: 1 }, hard: { foe: 1.14, income: 0.9 } },
  simple: { foe: 0.82, income: 1.4 },
  loyalty: { defectBelow: 20, driftPerTurn: 0.6, initialDefault: 60 },
  akutou: { hireCostPerUnit: 15, cooldownTurns: 2, poolCap: 12 },
  court: {
    tobatsureiCourtRelMin: 60,
    tobatsureiLegitimacyMin: 50,
    tobatsureiCombatBonus: 0.15,
    tobatsureiMoraleBonus: 10,
    tobatsureiDurationTurns: 6, tobatsureiCost: 200,
    keepHolderLegitimacyBonus: 20,
    courtRelRecoveryBase: 1.0,
    courtRelRecoveryHolderMul: 1.5,
    emperorDeathLegitimacyMul: 0.85,
  },
  combat: { breakBelow: 35, routBelow: 15 },
  // エンディング判定（spec 2.2節）。優先度③④⑥の制圧国数割合は spec 本文が明示する
  // 「例:80%」「例:90%」をそのまま採用。①②は spec が数値を与えていない箇所のため、ここで決めた
  // 数値（完了報告で明記する仕様の補完）。
  // ①の kenmuHoldTurns は、中先代の乱(nakasendai_no_ran)自体が年月固定(1335年7月)で
  // それ以前は絶対に発火しないため、史実の建武の新政開始(1333年6月)からその年月までの
  // 実際の間隔＝25ヶ月を採用する（15のままだと、中先代の乱が発火判定される前に
  // ①建武の新政成功が必ず先着してしまい、足利尊氏が離反する分岐に絶対に到達できない
  // 致命的な不具合だった。2026-08-28修正）。
  ending: {
    kenmuHoldTurns: 25,             // ①建武の新政成功: 建武の新政開始からこのターン数、中先代の乱が不発のまま経過
    newBakufuAshikagaKokuRatio: 0.30, // ②新幕府樹立: 足利方が全国石高の30%以上を維持
    newBakufuDelayTurns: 24,          // ②観応の擾乱からこの月数を経るまでは判定しない（1350年開始だと即終了していた）
    newBakufuNanchoKokuRatio: 0.06,   // ②新幕府樹立: 南朝方勢力の総石高が全国の8%未満に低下
    unificationProvinceRatio: 0.80,   // ③④南朝統一/北朝統一: 制圧国数の閾値（spec 2.2節の例示どおり80%）
    legitimacyCollapse: 15,           // ③④: 相手方朝廷の正統性がこの値以下なら「courtRel系が破綻」とみなす
    fullConquestProvinceRatio: 0.90,  // ⑥全国統一: 制圧国数の閾値（spec 2.2節の例示どおり90%）
  },
};

/* ---- 陣営（3陣営の型） / Camp archetypes ----
 * 'chihou' はメタグループの表示用ラベル。実体は CHIHOU_HOUSES の9家が
 * それぞれ独立した camp として state.camps に入る（spec 4.2節の注記）。
 * court は「現在どちらの朝廷に属しているか」。足利方は建武期には南朝(nancho)の
 * 一員として挙兵しており、中先代の乱(4.6節)で離反するまでは nancho 側。 */
const CAMPS = {
  ashikaga: { id: 'ashikaga', jp: '北朝・足利方', en: 'Ashikaga (Northern Court)', color: '#3f7fd6', playable: true, ai: 'central', court: 'nancho', home: ['mikawa', 'musashi', 'sagami', 'harima', 'mino', 'awa_shikoku', 'suruga'] },
  nancho: { id: 'nancho', jp: '南朝方', en: 'Southern Court Loyalists', color: '#e0a52e', playable: true, ai: 'aggressive', court: 'nancho', home: ['yamashiro', 'yamato', 'mutsu', 'ise', 'kawachi', 'kozuke', 'hoki', 'higo'] },
  hojo: { id: 'hojo', jp: '鎌倉幕府・北条家', en: 'Kamakura Shogunate / Hōjō', color: '#c8402f', playable: false, ai: 'defensive', court: null, home: ['musashi', 'sagami'] },
  chihou: { id: 'chihou', jp: '中立・地方勢力', en: 'Neutral Regional Houses', color: '#94a3b8', playable: true, ai: 'opportunist', court: null, home: [] },
};

const CHIHOU_HOUSES = [
  { id: 'ouchi', jp: '大内氏', en: 'Ōuchi Clan', color: '#2f9e6e', home: ['suo'], ai: 'opportunist' },
  { id: 'shimazu', jp: '島津氏', en: 'Shimazu Clan', color: '#8fbf3f', home: ['satsuma'], ai: 'opportunist' },
  { id: 'date', jp: '伊達氏', en: 'Date Clan', color: '#5b7fd1', home: ['dewa'], ai: 'opportunist' },
  { id: 'soma', jp: '相馬氏', en: 'Sōma Clan', color: '#2aa5a0', home: ['shimousa'], ai: 'opportunist' },
  { id: 'ogasawara', jp: '小笠原氏', en: 'Ogasawara Clan', color: '#b07a3c', home: ['shinano'], ai: 'defensive' },
  { id: 'hatakeyama', jp: '畠山氏', en: 'Hatakeyama Clan', color: '#8a6fc4', home: ['noto'], ai: 'defensive' },
  { id: 'kyogoku', jp: '京極氏', en: 'Kyōgoku Clan', color: '#d06a9a', home: ['omi'], ai: 'defensive' },
  { id: 'momonoi', jp: '桃井氏', en: 'Momonoi Clan', color: '#e0785a', home: ['etchu'], ai: 'defensive' },
  { id: 'shiba', jp: '斯波氏', en: 'Shiba Clan', color: '#6f8a9e', home: ['echizen'], ai: 'defensive' },
];

/* ---- 官位ランク（南朝・北朝共通の型。値は宮廷ごとに個別インスタンスを持つ）
 * spec 4.3節の COURT_KANI_RANKS 雛形をそのまま採用。 ---- */
const COURT_KANI_RANKS = [
  { rank: 0, jp: '従五位下', en: 'Jr. 5th Rank Lower', rel: 15, cost: 200, prestigeGain: 10 },
  { rank: 1, jp: '従五位上', en: 'Jr. 5th Rank Upper', rel: 25, cost: 350, prestigeGain: 15 },
  { rank: 2, jp: '従四位下', en: 'Jr. 4th Rank Lower', rel: 40, cost: 500, prestigeGain: 20 },
  { rank: 3, jp: '従四位上', en: 'Jr. 4th Rank Upper', rel: 55, cost: 700, prestigeGain: 25 },
  { rank: 4, jp: '従三位', en: 'Jr. 3rd Rank', rel: 70, cost: 1000, prestigeGain: 35 },
  { rank: 5, jp: '正三位', en: 'Sr. 3rd Rank', rel: 80, cost: 1500, prestigeGain: 50 },
  { rank: 6, jp: '征夷大将軍/鎮守府将軍', en: 'Shogun-equivalent', rel: 90, cost: 2500, prestigeGain: 75 },
];

/* ---- 朝廷（南朝・北朝）基礎定義。北朝は延元の乱(1337)まで active:false ---- */
const COURTS_DEF = {
  nancho: {
    id: 'nancho', jp: '南朝', en: 'Southern Court',
    emperor: { jp: '後醍醐天皇', en: 'Emperor Go-Daigo', generalId: 'godaigo', alive: true },
    legitimacy: 60, active: true, heldBy: null, capital: 'yamashiro',
  },
  hokucho: {
    id: 'hokucho', jp: '北朝', en: 'Northern Court',
    emperor: { jp: '光厳天皇（擁立予定）', en: 'Emperor Kōgon (pending enthronement)', generalId: null, alive: false },
    legitimacy: 0, active: false, heldBy: null, capital: null,
  },
};

/* ---- シナリオ ---- */
function calendarOrdinal(year, month) { return year * 12 + (month - 1); }
function monthsBetween(startYear, startMonth, endYear, endMonth) {
  return Math.max(1, calendarOrdinal(endYear, endMonth) - calendarOrdinal(startYear, startMonth));
}
const SCENARIOS = [
  {
    id: 'genko', jp: '元弘の変と倒幕の闘志', en: 'Genkō Uprising (1331)', startYear: 1331, startMonth: 5, endYear: 1392, endMonth: 10,
    desc: { jp: '後醍醐天皇の討幕計画、笠置山の戦い、楠木正成の赤坂城籠城から始まる本編。', en: 'The main campaign begins with Go-Daigo’s uprising, Kasagi, and Masashige’s defense of Akasaka.' },
  },
  {
    id: 'kenmu', jp: '建武の新政と足利離反', en: 'Kenmu Restoration (1334)', startYear: 1334, startMonth: 1, endYear: 1392, endMonth: 10,
    regime: 'kenmu', kenmuStart: true,
    desc: { jp: '鎌倉幕府滅亡後の新政から、足利尊氏の離反と湊川へ向かう動乱を描く。', en: 'Begin under the Kenmu government as Takauji’s break and the road to Minatogawa approach.' },
  },
  {
    id: 'nanboku', jp: '南北朝分裂と吉野朝廷の動乱', en: 'Courts Divided (1338)', startYear: 1338, startMonth: 1, endYear: 1392, endMonth: 10,
    lateState: true, regime: 'muromachi', hokuchoEmperor: { jp: '光明天皇', en: 'Emperor Kōmyō' },
    desc: { jp: '室町幕府成立と吉野朝廷の対立。北畠親房らを軸に全国の抗争が激化する。', en: 'The Muromachi shogunate and Yoshino court face off as Chikafusa and regional forces contend.' },
  },
  {
    id: 'kanno', jp: '観応の擾乱と幕府の内紛', en: 'Kannō Disturbance (1350)', startYear: 1350, startMonth: 10, endYear: 1392, endMonth: 10,
    lateState: true, regime: 'muromachi', nanchoEmperor: { jp: '後村上天皇', en: 'Emperor Go-Murakami' }, hokuchoEmperor: { jp: '崇光天皇', en: 'Emperor Sukō' },
    desc: { jp: '足利尊氏・直義兄弟の対立に南朝の思惑も交錯する、政治・軍事の大混乱期。', en: 'Takauji and Tadayoshi’s feud collides with Southern Court ambitions in a political and military crisis.' },
  },
  {
    id: 'yoshimitsu', jp: '義満の台頭と南朝の衰退', en: 'Yoshimitsu Ascendant (1378)', startYear: 1378, startMonth: 1, endYear: 1392, endMonth: 10,
    lateState: true, regime: 'muromachi', nanchoEmperor: { jp: '長慶天皇', en: 'Emperor Chōkei' }, hokuchoEmperor: { jp: '後円融天皇', en: 'Emperor Go-En’yū' },
    desc: { jp: '足利義満が有力守護を従え、南朝を圧倒しながら幕府全盛へ向かう局面。', en: 'Yoshimitsu brings the great shugo houses to heel as the Southern Court steadily declines.' },
  },
  {
    id: 'genchu_itto', jp: '元中の一統と南北朝合体', en: 'Union of the Courts (1392)', startYear: 1392, startMonth: 9, endYear: 1392, endMonth: 10,
    lateState: true, regime: 'muromachi', peaceTrackOpen: true,
    nanchoEmperor: { jp: '後亀山天皇', en: 'Emperor Go-Kameyama' }, hokuchoEmperor: { jp: '後小松天皇', en: 'Emperor Go-Komatsu' },
    desc: { jp: '三種の神器の譲渡を目前に、約六十年の動乱を終結へ導く一か月の最終章。', en: 'A one-month finale on the eve of the sacred regalia transfer and the end of six decades of war.' },
  },
];
for (const scenario of SCENARIOS) {
  scenario.maxTurns = monthsBetween(scenario.startYear, scenario.startMonth, scenario.endYear, scenario.endMonth);
}

/* ---- 思想 / Ideology ---- */
const IDEOLOGY = {
  sonno: { jp: '尊王', en: 'Loyalist' },
  bakufu: { jp: '幕府派', en: 'Shogunate Partisan' },
  yashin: { jp: '野心家', en: 'Ambitious' },
  genjitsu: { jp: '現実主義', en: 'Pragmatist' },
};
/* 思想別の忠義変動係数（reason別）。spec 4.4節そのまま。 */
const IDEOLOGY_MUL = {
  sonno: { court_shift: 1.6, unrewarded: 0.7, power_balance: 0.4 },
  bakufu: { court_shift: 0.8, unrewarded: 1.0, power_balance: 1.3 },
  yashin: { court_shift: 0.3, unrewarded: 1.6, power_balance: 0.9 },
  genjitsu: { court_shift: 0.6, unrewarded: 0.9, power_balance: 1.5 },
};

/* ---- 武将データ（基本29名＋拡充37名＝全66名）
 * camp: ashikaga / nancho / CHIHOU_HOUSESの各id（地方勢力は各家が独立勢力のため、
 *       spec 4.2節注記に従い camp には家id自体を入れる。'chihou' というcamp idは
 *       state.camps 上には存在しない（表示用メタグループのみ）。
 * province: 初期の物理的所在地。「province の所有権(owner)」とは独立した概念とし、
 *       同一国に複数陣営の武将が同時に所在してよい（在地武士の割拠を表現）。
 *       実際の国の領有(owner)は PROVINCE_OWNER_SEED で別途決める。 ---- */
const GENERALS_DEF = [
  // ---- 鎌倉幕府・北条家（元弘シナリオ専用NPC勢力） ----
  { id: 'hojo_takatoki', camp: 'hojo', jp: '北条高時', en: 'Hōjō Takatoki', born: 1303, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 62, chiryaku: 66, busou: 54, suiren: 18 }, loyalty: 95, landDesire: 10, note: { jp: '鎌倉幕府第十四代執権。東勝寺で一門と最期を迎える。', en: 'Fourteenth regent of the Kamakura shogunate; dies with his house at Tōshōji.' } },
  { id: 'hojo_moritoki', camp: 'hojo', jp: '北条守時', en: 'Hōjō Moritoki', born: 1295, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 76, chiryaku: 61, busou: 79, suiren: 16 }, loyalty: 100, landDesire: 5 },
  { id: 'hojo_nakatoki', camp: 'hojo', jp: '北条仲時', en: 'Hōjō Nakatoki', born: 1306, died: 1333, province: 'yamashiro', ideology: 'bakufu', stats: { tosotsu: 70, chiryaku: 64, busou: 68, suiren: 12 }, loyalty: 92, landDesire: 12 },
  { id: 'kanazawa_sadaaki', camp: 'hojo', jp: '金沢貞顕', en: 'Kanazawa Sadaaki', born: 1278, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 58, chiryaku: 79, busou: 48, suiren: 14 }, loyalty: 96, landDesire: 8 },
  { id: 'hojo_tokimasu', camp: 'hojo', jp: '北条時益', en: 'Hōjō Tokimasu', born: null, died: 1333, province: 'yamashiro', ideology: 'bakufu', stats: { tosotsu: 70, chiryaku: 62, busou: 73, suiren: 12 }, loyalty: 94, landDesire: 10, note: { jp: '六波羅探題南方。仲時とともに京都防衛を担った。', en: 'Southern chief of the Rokuhara Tandai, responsible with Nakatoki for Kyoto’s defense.' } },
  { id: 'hojo_yasuie', camp: 'hojo', jp: '北条泰家', en: 'Hōjō Yasuie', born: null, died: null, province: 'sagami', ideology: 'yashin', stats: { tosotsu: 75, chiryaku: 77, busou: 69, suiren: 16 }, loyalty: 88, landDesire: 28, note: { jp: '高時の弟。幕府滅亡後も北条再興を目指して活動した。', en: 'Takatoki’s brother, who continued plotting a Hōjō restoration after Kamakura fell.' } },
  { id: 'hojo_sadamasa', camp: 'hojo', jp: '北条貞将', en: 'Hōjō Sadamasa', born: 1302, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 82, chiryaku: 72, busou: 86, suiren: 18 }, loyalty: 98, landDesire: 8, note: { jp: '金沢流の猛将。鎌倉防衛戦で奮戦した。', en: 'A formidable Kanazawa-branch commander who fought in the final defense of Kamakura.' } },
  { id: 'hojo_sadanao', camp: 'hojo', jp: '北条貞直', en: 'Hōjō Sadanao', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 76, chiryaku: 67, busou: 78, suiren: 15 }, loyalty: 96, landDesire: 10 },
  { id: 'hojo_takaie', camp: 'hojo', jp: '北条高家', en: 'Hōjō Takaie', born: null, died: 1333, province: 'musashi', ideology: 'bakufu', stats: { tosotsu: 80, chiryaku: 58, busou: 88, suiren: 14 }, loyalty: 92, landDesire: 18, note: { jp: '幕府軍の先鋒を務めた騎馬武者。', en: 'A mounted Hōjō commander who served in the shogunate vanguard.' } },
  { id: 'hojo_shigetoki', camp: 'hojo', jp: '北条茂時', en: 'Hōjō Shigetoki', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 68, chiryaku: 81, busou: 60, suiren: 12 }, loyalty: 95, landDesire: 8, note: { jp: '最後の連署として幕政を支えた赤橋流の重鎮。', en: 'A senior Akahashi Hōjō who supported the regime as its final rensho.' } },
  { id: 'hojo_norisada', camp: 'hojo', jp: '北条範貞', en: 'Hōjō Norisada', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 69, chiryaku: 76, busou: 66, suiren: 13 }, loyalty: 94, landDesire: 9 },
  { id: 'hojo_kunitoki', camp: 'hojo', jp: '北条国時', en: 'Hōjō Kunitoki', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 72, chiryaku: 65, busou: 75, suiren: 14 }, loyalty: 94, landDesire: 11 },
  { id: 'hojo_takamoto', camp: 'hojo', jp: '北条高基', en: 'Hōjō Takamoto', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 67, chiryaku: 63, busou: 72, suiren: 12 }, loyalty: 91, landDesire: 14 },
  { id: 'hojo_toshitoki', camp: 'hojo', jp: '北条俊時', en: 'Hōjō Toshitoki', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 70, chiryaku: 68, busou: 73, suiren: 12 }, loyalty: 93, landDesire: 11 },
  { id: 'nagasaki_enki', camp: 'hojo', jp: '長崎円喜', en: 'Nagasaki Enki', born: null, died: 1333, province: 'sagami', ideology: 'genjitsu', stats: { tosotsu: 48, chiryaku: 94, busou: 42, suiren: 10 }, loyalty: 87, landDesire: 32, note: { jp: '得宗家内管領として幕府政治を主導した。', en: 'The Tokusō house steward who dominated late Kamakura politics.' } },
  { id: 'nagasaki_takasuke', camp: 'hojo', jp: '長崎高資', en: 'Nagasaki Takasuke', born: null, died: 1333, province: 'sagami', ideology: 'yashin', stats: { tosotsu: 58, chiryaku: 91, busou: 54, suiren: 10 }, loyalty: 82, landDesire: 40, note: { jp: '円喜の子。内管領として得宗家を支えた。', en: 'Enki’s son and successor as the powerful Tokusō house steward.' } },
  { id: 'adachi_tokiaki', camp: 'hojo', jp: '安達時顕', en: 'Adachi Tokiaki', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 62, chiryaku: 78, busou: 58, suiren: 12 }, loyalty: 91, landDesire: 14, note: { jp: '得宗家外戚として寄合衆を務めた安達氏の重鎮。', en: 'A senior Adachi councilor tied to the Tokusō house by marriage.' } },
  { id: 'nagasaki_takashige', camp: 'hojo', jp: '長崎高重', en: 'Nagasaki Takashige', born: null, died: 1333, province: 'sagami', ideology: 'bakufu', stats: { tosotsu: 84, chiryaku: 59, busou: 92, suiren: 14 }, loyalty: 100, landDesire: 5, note: { jp: '東勝寺合戦で奮戦した得宗被官の猛将。', en: 'A fierce Tokusō retainer who distinguished himself in the final battle at Tōshōji.' } },
  { id: 'hojo_tokiyuki', camp: 'hojo', jp: '北条時行', en: 'Hōjō Tokiyuki', born: 1329, died: 1353, province: 'sagami', ideology: 'yashin', stats: { tosotsu: 82, chiryaku: 76, busou: 78, suiren: 16 }, loyalty: 90, landDesire: 42, note: { jp: '高時の遺児。中先代の乱で鎌倉を一時奪還した。', en: 'Takatoki’s surviving son, who briefly retook Kamakura in the Nakasendai Rebellion.' } },
  // ---- 北朝・足利方 ----
  { id: 'ashikaga_takauji', camp: 'ashikaga', jp: '足利尊氏', en: 'Ashikaga Takauji', born: 1305, died: 1358, province: 'mikawa', ideology: 'yashin', stats: { tosotsu: 88, chiryaku: 70, busou: 82, suiren: 40 }, loyalty: 75, landDesire: 30, note: { jp: '恩賞不足で建武政権から離反する中核イベントの主体', en: 'Central figure of the defection from the Kenmu regime over unpaid rewards.' } },
  { id: 'ashikaga_tadayoshi', camp: 'ashikaga', jp: '足利直義', en: 'Ashikaga Tadayoshi', born: 1306, died: 1352, province: 'musashi', ideology: 'bakufu', stats: { tosotsu: 72, chiryaku: 85, busou: 60, suiren: 30 }, loyalty: 80, landDesire: 20, note: { jp: '観応の擾乱で兄と対立', en: 'Clashes with his brother in the Kannō Disturbance.' } },
  { id: 'ko_moronao', camp: 'ashikaga', jp: '高師直', en: 'Kō no Moronao', born: 1300, died: 1351, province: 'musashi', ideology: 'yashin', stats: { tosotsu: 80, chiryaku: 68, busou: 88, suiren: 20 }, loyalty: 65, landDesire: 45, note: { jp: '執事、四條畷で楠木正行を破る', en: 'Steward; defeats Kusunoki Masatsura at Shijōnawate.' } },
  { id: 'akamatsu_enshin', camp: 'ashikaga', jp: '赤松円心', en: 'Akamatsu Enshin', born: 1277, died: 1350, province: 'harima', ideology: 'genjitsu', stats: { tosotsu: 75, chiryaku: 78, busou: 65, suiren: 20 }, loyalty: 60, landDesire: 35, note: { jp: '山城防衛が得意、特殊兵「赤松軍」', en: 'Skilled mountain-castle defender; fields the "Akamatsu Garrison" special troop.' } },
  { id: 'sasaki_doukyo', camp: 'ashikaga', jp: '佐々木道誉', en: 'Sasaki Dōkyo', born: 1296, died: 1373, province: 'omi', ideology: 'genjitsu', stats: { tosotsu: 68, chiryaku: 82, busou: 55, suiren: 30 }, loyalty: 55, landDesire: 40, note: { jp: '婆娑羅大名、史実通り日和見寄りAI', en: 'A "Basara" lord; AI leans opportunistic, true to history.' } },
  { id: 'toki_yoritou', camp: 'ashikaga', jp: '土岐頼遠', en: 'Toki Yoritō', born: null, died: 1342, province: 'mino', ideology: 'yashin', stats: { tosotsu: 70, chiryaku: 45, busou: 78, suiren: 15 }, loyalty: 55, landDesire: 50 },
  { id: 'hosokawa_akiuji', camp: 'ashikaga', jp: '細川顕氏', en: 'Hosokawa Akiuji', born: null, died: 1352, province: 'awa_shikoku', ideology: 'bakufu', stats: { tosotsu: 65, chiryaku: 60, busou: 62, suiren: 35 }, loyalty: 65, landDesire: 30, note: { jp: '四国方面', en: 'Shikoku theater.' } },
  { id: 'imagawa_norikuni', camp: 'ashikaga', jp: '今川範国', en: 'Imagawa Norikuni', born: 1295, died: 1384, province: 'suruga', ideology: 'bakufu', stats: { tosotsu: 68, chiryaku: 65, busou: 58, suiren: 20 }, loyalty: 75, landDesire: 25 },
  { id: 'isshiki_norifuji', camp: 'ashikaga', jp: '一色範氏', en: 'Isshiki Norifuji', born: null, died: 1369, province: 'mutsu', ideology: 'bakufu', stats: { tosotsu: 62, chiryaku: 60, busou: 55, suiren: 10 }, loyalty: 70, landDesire: 25, note: { jp: '奥州探題格', en: 'Effectively the Ōshū Tandai deputy.' } },
  { id: 'yamana_tokiuji', camp: 'ashikaga', jp: '山名時氏', en: 'Yamana Tokiuji', born: 1303, died: 1371, province: 'hoki', ideology: 'genjitsu', stats: { tosotsu: 70, chiryaku: 66, busou: 68, suiren: 15 }, loyalty: 50, landDesire: 45, note: { jp: '山陰、後年南朝転属もあり得るAI挙動', en: 'San’in theater; AI may later switch allegiance to the Southern Court.' } },

  // ---- 南朝方 ----
  { id: 'godaigo', camp: 'nancho', jp: '後醍醐天皇', en: 'Emperor Go-Daigo', born: 1288, died: 1339, province: 'yamashiro', ideology: 'sonno', stats: { tosotsu: 20, chiryaku: 90, busou: 5, suiren: 0 }, loyalty: 100, landDesire: 0, isEmperor: 'nancho', note: { jp: '南朝の玉座そのもの。討死/退位で南朝legitimacy崩壊', en: 'The Southern Court’s throne itself; his death collapses Southern legitimacy.' } },
  { id: 'moriyoshi_shinno', camp: 'nancho', jp: '護良親王', en: 'Prince Moriyoshi', born: 1308, died: 1335, province: 'yamato', ideology: 'sonno', stats: { tosotsu: 55, chiryaku: 60, busou: 50, suiren: 10 }, loyalty: 85, landDesire: 10 },
  { id: 'kitabatake_akiie', camp: 'nancho', jp: '北畠顕家', en: 'Kitabatake Akiie', born: 1318, died: 1338, province: 'mutsu', ideology: 'sonno', stats: { tosotsu: 92, chiryaku: 80, busou: 75, suiren: 10 }, loyalty: 90, landDesire: 15, note: { jp: '特殊兵「北畠騎馬隊」', en: 'Fields the "Kitabatake Cavalry" special troop.' } },
  { id: 'kitabatake_chikafusa', camp: 'nancho', jp: '北畠親房', en: 'Kitabatake Chikafusa', born: 1293, died: 1354, province: 'ise', ideology: 'sonno', stats: { tosotsu: 60, chiryaku: 95, busou: 30, suiren: 15 }, loyalty: 95, landDesire: 10, note: { jp: '神皇正統記、legitimacy維持に貢献する設計', en: 'Author of the Jinnō Shōtōki; bolsters Southern legitimacy.' } },
  { id: 'kusunoki_masashige', camp: 'nancho', jp: '楠木正成', en: 'Kusunoki Masashige', born: 1294, died: 1336, province: 'kawachi', ideology: 'sonno', stats: { tosotsu: 85, chiryaku: 98, busou: 70, suiren: 20 }, loyalty: 95, landDesire: 5, note: { jp: '特殊兵「楠木軍」、湊川で討死イベント', en: 'Fields the "Kusunoki Irregulars"; dies at the Battle of Minatogawa.' } },
  { id: 'kusunoki_masatsura', camp: 'nancho', jp: '楠木正行', en: 'Kusunoki Masatsura', born: 1326, died: 1348, province: 'kawachi', ideology: 'sonno', stats: { tosotsu: 78, chiryaku: 80, busou: 65, suiren: 15 }, loyalty: 90, landDesire: 10, note: { jp: '四條畷で討死', en: 'Dies at the Battle of Shijōnawate.' } },
  { id: 'nitta_yoshisada', camp: 'nancho', jp: '新田義貞', en: 'Nitta Yoshisada', born: 1301, died: 1338, province: 'kozuke', ideology: 'sonno', stats: { tosotsu: 82, chiryaku: 55, busou: 85, suiren: 15 }, loyalty: 75, landDesire: 55, note: { jp: '鎌倉幕府滅亡イベントの主体', en: 'Central figure in the Fall of the Kamakura Shogunate.' } },
  { id: 'nawa_nagatoshi', camp: 'nancho', jp: '名和長年', en: 'Nawa Nagatoshi', born: null, died: 1336, province: 'hoki', ideology: 'sonno', stats: { tosotsu: 65, chiryaku: 60, busou: 60, suiren: 45 }, loyalty: 85, landDesire: 20 },
  { id: 'kikuchi_takemitsu', camp: 'nancho', jp: '菊池武光', en: 'Kikuchi Takemitsu', born: 1319, died: 1373, province: 'higo', ideology: 'sonno', stats: { tosotsu: 80, chiryaku: 72, busou: 78, suiren: 25 }, loyalty: 88, landDesire: 20, note: { jp: '九州方面、南朝方の九州拠点', en: 'Kyūshū theater; the Southern Court’s Kyūshū stronghold.' } },
  { id: 'yuki_munehiro', camp: 'nancho', jp: '結城宗広', en: 'Yūki Munehiro', born: 1266, died: 1338, province: 'mutsu', ideology: 'sonno', stats: { tosotsu: 68, chiryaku: 58, busou: 62, suiren: 10 }, loyalty: 80, landDesire: 25 },

  // ---- 中立・地方勢力（各家が独立勢力。camp は家id自体） ----
  { id: 'ouchi', camp: 'ouchi', jp: '大内氏', en: 'Ōuchi Clan', born: null, died: null, province: 'suo', ideology: 'genjitsu', stats: { tosotsu: 60, chiryaku: 62, busou: 55, suiren: 45 }, loyalty: 55, landDesire: 30, note: { jp: '情勢次第で南北いずれかへ', en: 'May align with either court depending on circumstances.' } },
  { id: 'shimazu', camp: 'shimazu', jp: '島津氏', en: 'Shimazu Clan', born: null, died: null, province: 'satsuma', ideology: 'genjitsu', stats: { tosotsu: 65, chiryaku: 60, busou: 58, suiren: 50 }, loyalty: 55, landDesire: 30, note: { jp: '九州、独自勢力維持志向', en: 'Kyūshū; inclined to preserve its own independence.' } },
  { id: 'date', camp: 'date', jp: '伊達氏', en: 'Date Clan', born: null, died: null, province: 'mutsu', ideology: 'genjitsu', stats: { tosotsu: 58, chiryaku: 55, busou: 55, suiren: 10 }, loyalty: 55, landDesire: 30 },
  { id: 'soma', camp: 'soma', jp: '相馬氏', en: 'Sōma Clan', born: null, died: null, province: 'mutsu', ideology: 'genjitsu', stats: { tosotsu: 50, chiryaku: 50, busou: 52, suiren: 10 }, loyalty: 55, landDesire: 30 },
  { id: 'ogasawara', camp: 'ogasawara', jp: '小笠原氏', en: 'Ogasawara Clan', born: null, died: null, province: 'shinano', ideology: 'bakufu', stats: { tosotsu: 62, chiryaku: 58, busou: 64, suiren: 10 }, loyalty: 60, landDesire: 30 },
  { id: 'hatakeyama', camp: 'hatakeyama', jp: '畠山氏', en: 'Hatakeyama Clan', born: null, died: null, province: 'noto', ideology: 'bakufu', stats: { tosotsu: 60, chiryaku: 62, busou: 58, suiren: 15 }, loyalty: 60, landDesire: 35, note: { jp: '後の管領家、初期は一地方御家人', en: 'Later a Kanrei house; a minor regional vassal at the start.' } },
  { id: 'kyogoku', camp: 'kyogoku', jp: '京極氏', en: 'Kyōgoku Clan', born: null, died: null, province: 'omi', ideology: 'bakufu', stats: { tosotsu: 58, chiryaku: 60, busou: 55, suiren: 20 }, loyalty: 60, landDesire: 30, note: { jp: '佐々木氏庶流', en: 'A cadet branch of the Sasaki clan.' } },
  { id: 'momonoi', camp: 'momonoi', jp: '桃井氏', en: 'Momonoi Clan', born: null, died: null, province: 'etchu', ideology: 'bakufu', stats: { tosotsu: 58, chiryaku: 55, busou: 60, suiren: 10 }, loyalty: 60, landDesire: 30 },
  { id: 'shiba', camp: 'shiba', jp: '斯波氏', en: 'Shiba Clan', born: null, died: null, province: 'mutsu', ideology: 'bakufu', stats: { tosotsu: 60, chiryaku: 60, busou: 58, suiren: 10 }, loyalty: 60, landDesire: 30, note: { jp: '後の管領家', en: 'Later a Kanrei house.' } },
];

/* 太平記前半だけでなく、観応の擾乱から元中の一統まで6シナリオを通して名鑑が成立するよう、
 * 後継将軍・皇族・各地の主将を追加する。開始年より後に生まれる人物は buildState() で
 * unborn とし、名鑑には掲載しつつ軍務・人事の対象から除外する。 */
GENERALS_DEF.push(
  // ---- 足利方・幕府方（追加14名） ----
  { id: 'ashikaga_yoshiakira', camp: 'ashikaga', jp: '足利義詮', en: 'Ashikaga Yoshiakira', born: 1330, died: 1367, province: 'yamashiro', ideology: 'bakufu', stats: { tosotsu: 80, chiryaku: 75, busou: 72, suiren: 25 }, loyalty: 85, landDesire: 25, note: { jp: '室町幕府二代将軍。南朝との京都争奪を指揮した', en: 'Second Muromachi shogun; led the struggle with the Southern Court for Kyoto.' } },
  { id: 'ashikaga_motouji', camp: 'ashikaga', jp: '足利基氏', en: 'Ashikaga Motouji', born: 1340, died: 1367, province: 'musashi', ideology: 'bakufu', stats: { tosotsu: 76, chiryaku: 78, busou: 68, suiren: 15 }, loyalty: 82, landDesire: 25, note: { jp: '初代鎌倉公方として東国支配を担った', en: 'First Kamakura kubō, charged with governing eastern Japan.' } },
  { id: 'ashikaga_yoshimitsu', camp: 'ashikaga', jp: '足利義満', en: 'Ashikaga Yoshimitsu', born: 1358, died: 1408, province: 'yamashiro', ideology: 'yashin', stats: { tosotsu: 86, chiryaku: 95, busou: 55, suiren: 25 }, loyalty: 90, landDesire: 40, note: { jp: '三代将軍。守護を統制し南北朝合一を実現した', en: 'Third shogun; restrained the shugo and achieved the reunification of the courts.' } },
  { id: 'ashikaga_tadafuyu', camp: 'ashikaga', jp: '足利直冬', en: 'Ashikaga Tadafuyu', born: 1327, died: 1387, province: 'nagato', ideology: 'genjitsu', stats: { tosotsu: 76, chiryaku: 80, busou: 75, suiren: 30 }, loyalty: 45, landDesire: 45, note: { jp: '尊氏の子で直義の養子。観応の擾乱で反尊氏勢力を率いた', en: 'Takauji’s son and Tadayoshi’s adopted heir; led anti-Takauji forces in the Kannō Disturbance.' } },
  { id: 'ko_moroyasu', camp: 'ashikaga', jp: '高師泰', en: 'Kō no Moroyasu', born: null, died: 1351, province: 'musashi', ideology: 'yashin', stats: { tosotsu: 78, chiryaku: 60, busou: 86, suiren: 15 }, loyalty: 68, landDesire: 40, note: { jp: '師直の兄弟として各地の南朝軍と戦った猛将', en: 'A fierce commander of the Kō clan who fought Southern forces across the realm.' } },
  { id: 'hosokawa_yoriharu', camp: 'ashikaga', jp: '細川頼春', en: 'Hosokawa Yoriharu', born: 1299, died: 1352, province: 'awa_shikoku', ideology: 'bakufu', stats: { tosotsu: 72, chiryaku: 70, busou: 68, suiren: 40 }, loyalty: 78, landDesire: 25, note: { jp: '四国方面の足利軍を支えた細川氏の重鎮', en: 'A senior Hosokawa commander who upheld Ashikaga power in Shikoku.' } },
  { id: 'hosokawa_yoriyuki', camp: 'ashikaga', jp: '細川頼之', en: 'Hosokawa Yoriyuki', born: 1329, died: 1392, province: 'sanuki', ideology: 'bakufu', stats: { tosotsu: 80, chiryaku: 90, busou: 58, suiren: 35 }, loyalty: 85, landDesire: 25, note: { jp: '管領として若い義満を補佐し幕政を整えた', en: 'As kanrei, guided the young Yoshimitsu and stabilized shogunal government.' } },
  { id: 'hosokawa_kiyouji', camp: 'ashikaga', jp: '細川清氏', en: 'Hosokawa Kiyouji', born: null, died: 1362, province: 'awa_shikoku', ideology: 'yashin', stats: { tosotsu: 78, chiryaku: 72, busou: 82, suiren: 35 }, loyalty: 45, landDesire: 45, note: { jp: '幕府執事から南朝方へ転じ京都を奪還した', en: 'A former shogunal steward who defected south and briefly retook Kyoto.' } },
  { id: 'shiba_takatsune', camp: 'ashikaga', jp: '斯波高経', en: 'Shiba Takatsune', born: 1305, died: 1367, province: 'echizen', ideology: 'yashin', stats: { tosotsu: 80, chiryaku: 68, busou: 78, suiren: 15 }, loyalty: 58, landDesire: 45, note: { jp: '北陸の有力守護。幕政で大きな影響力を持った', en: 'A powerful Hokuriku shugo with major influence in shogunal politics.' } },
  { id: 'uesugi_noriaki', camp: 'ashikaga', jp: '上杉憲顕', en: 'Uesugi Noriaki', born: 1306, died: 1368, province: 'kozuke', ideology: 'bakufu', stats: { tosotsu: 74, chiryaku: 82, busou: 65, suiren: 15 }, loyalty: 72, landDesire: 30, note: { jp: '関東管領として鎌倉府を支えた', en: 'Supported the Kamakura government as Kantō kanrei.' } },
  { id: 'akamatsu_norisuke', camp: 'ashikaga', jp: '赤松範資', en: 'Akamatsu Norisuke', born: 1314, died: 1371, province: 'harima', ideology: 'bakufu', stats: { tosotsu: 74, chiryaku: 64, busou: 76, suiren: 20 }, loyalty: 72, landDesire: 30, note: { jp: '円心の嫡男として赤松軍を継承した', en: 'Inherited command of the Akamatsu forces as Enshin’s heir.' } },
  { id: 'imagawa_sadayo', camp: 'ashikaga', jp: '今川貞世', en: 'Imagawa Sadayo', born: 1326, died: 1420, province: 'suruga', ideology: 'bakufu', stats: { tosotsu: 78, chiryaku: 90, busou: 65, suiren: 30 }, loyalty: 82, landDesire: 25, note: { jp: '九州探題として南朝勢力の平定を進めた', en: 'As Kyūshū tandai, advanced the campaign against Southern forces.' } },
  { id: 'toki_yoriyasu', camp: 'ashikaga', jp: '土岐頼康', en: 'Toki Yoriyasu', born: 1318, died: 1388, province: 'mino', ideology: 'genjitsu', stats: { tosotsu: 73, chiryaku: 74, busou: 68, suiren: 15 }, loyalty: 68, landDesire: 35, note: { jp: '美濃・尾張・伊勢の守護を兼ねた有力者', en: 'A powerful shugo who held Mino, Owari, and Ise.' } },
  { id: 'niki_yoriaki', camp: 'ashikaga', jp: '仁木頼章', en: 'Niki Yoriaki', born: 1299, died: 1359, province: 'ise', ideology: 'bakufu', stats: { tosotsu: 72, chiryaku: 76, busou: 66, suiren: 20 }, loyalty: 75, landDesire: 30, note: { jp: '尊氏を支え、初期幕府の執事を務めた', en: 'Supported Takauji and served as a steward of the early shogunate.' } },

  // ---- 南朝方（追加14名） ----
  { id: 'gomurakami', camp: 'nancho', jp: '後村上天皇', en: 'Emperor Go-Murakami', born: 1328, died: 1368, province: 'yamato', ideology: 'sonno', stats: { tosotsu: 45, chiryaku: 82, busou: 35, suiren: 5 }, loyalty: 100, landDesire: 0, note: { jp: '後醍醐天皇の皇子。南朝二代天皇として抗戦を続けた', en: 'Go-Daigo’s son; continued the Southern resistance as its second emperor.' } },
  { id: 'chokei', camp: 'nancho', jp: '長慶天皇', en: 'Emperor Chōkei', born: 1343, died: 1394, province: 'kii', ideology: 'sonno', stats: { tosotsu: 42, chiryaku: 78, busou: 30, suiren: 5 }, loyalty: 100, landDesire: 0, note: { jp: '南朝三代天皇。強硬な抗戦路線を採った', en: 'Third Southern emperor, associated with a hard-line resistance policy.' } },
  { id: 'gokameyama', camp: 'nancho', jp: '後亀山天皇', en: 'Emperor Go-Kameyama', born: 1347, died: 1424, province: 'yamato', ideology: 'sonno', stats: { tosotsu: 35, chiryaku: 88, busou: 25, suiren: 5 }, loyalty: 100, landDesire: 0, note: { jp: '南朝四代天皇。元中の一統で神器を譲渡した', en: 'Fourth Southern emperor; transferred the regalia in the Meitoku reunification.' } },
  { id: 'muneyoshi_shinno', camp: 'nancho', jp: '宗良親王', en: 'Prince Muneyoshi', born: 1311, died: 1385, province: 'shinano', ideology: 'sonno', stats: { tosotsu: 65, chiryaku: 76, busou: 55, suiren: 10 }, loyalty: 92, landDesire: 5, note: { jp: '征東将軍として東国各地の南朝勢力を結集した', en: 'As shogun of the eastern expedition, rallied Southern forces across eastern Japan.' } },
  { id: 'kaneyoshi_shinno', camp: 'nancho', jp: '懐良親王', en: 'Prince Kaneyoshi', born: 1329, died: 1383, province: 'chikuzen', ideology: 'sonno', stats: { tosotsu: 82, chiryaku: 78, busou: 68, suiren: 35 }, loyalty: 95, landDesire: 5, note: { jp: '征西将軍として九州南朝の最盛期を築いた', en: 'As shogun of the western expedition, brought the Southern cause in Kyūshū to its height.' } },
  { id: 'takanaga_shinno', camp: 'nancho', jp: '尊良親王', en: 'Prince Takanaga', born: 1310, died: 1337, province: 'echizen', ideology: 'sonno', stats: { tosotsu: 62, chiryaku: 64, busou: 55, suiren: 10 }, loyalty: 92, landDesire: 5, note: { jp: '金ヶ崎城で新田義貞らと北朝軍に抗した', en: 'Resisted Northern forces at Kanegasaki alongside Nitta Yoshisada.' } },
  { id: 'kusunoki_masasue', camp: 'nancho', jp: '楠木正季', en: 'Kusunoki Masasue', born: null, died: 1336, province: 'kawachi', ideology: 'sonno', stats: { tosotsu: 72, chiryaku: 70, busou: 78, suiren: 15 }, loyalty: 95, landDesire: 5, note: { jp: '正成の弟。湊川で兄と最期を共にした', en: 'Masashige’s brother; died beside him at Minatogawa.' } },
  { id: 'kusunoki_masanori', camp: 'nancho', jp: '楠木正儀', en: 'Kusunoki Masanori', born: 1326, died: 1389, province: 'kawachi', ideology: 'genjitsu', stats: { tosotsu: 82, chiryaku: 88, busou: 72, suiren: 20 }, loyalty: 75, landDesire: 20, note: { jp: '南朝の軍事を支え、和睦を模索して一時幕府にも転じた', en: 'Sustained Southern military power and briefly joined the shogunate while seeking peace.' } },
  { id: 'nitta_yoshioki', camp: 'nancho', jp: '新田義興', en: 'Nitta Yoshioki', born: 1331, died: 1358, province: 'musashi', ideology: 'sonno', stats: { tosotsu: 75, chiryaku: 66, busou: 80, suiren: 15 }, loyalty: 90, landDesire: 15, note: { jp: '義貞の子。武蔵野合戦など東国で転戦した', en: 'Yoshisada’s son; campaigned in the east, including the Battle of Musashino.' } },
  { id: 'wakiya_yoshisuke', camp: 'nancho', jp: '脇屋義助', en: 'Wakiya Yoshisuke', born: 1305, died: 1342, province: 'echizen', ideology: 'sonno', stats: { tosotsu: 74, chiryaku: 62, busou: 76, suiren: 15 }, loyalty: 88, landDesire: 15, note: { jp: '新田義貞の弟として北陸・四国を転戦した', en: 'Yoshisada’s brother; fought across Hokuriku and Shikoku.' } },
  { id: 'kikuchi_taketoshi', camp: 'nancho', jp: '菊池武敏', en: 'Kikuchi Taketoshi', born: 1292, died: 1341, province: 'higo', ideology: 'sonno', stats: { tosotsu: 76, chiryaku: 64, busou: 80, suiren: 30 }, loyalty: 88, landDesire: 15, note: { jp: '多々良浜で足利尊氏軍と戦った菊池一族の主将', en: 'A leading Kikuchi commander who fought Takauji at Tatarahama.' } },
  { id: 'aso_korezumi', camp: 'nancho', jp: '阿蘇惟澄', en: 'Aso Korezumi', born: null, died: 1364, province: 'higo', ideology: 'sonno', stats: { tosotsu: 72, chiryaku: 75, busou: 68, suiren: 20 }, loyalty: 86, landDesire: 15, note: { jp: '九州で菊池氏と協力し南朝勢力を支えた', en: 'Supported the Southern cause in Kyūshū in alliance with the Kikuchi.' } },
  { id: 'utsunomiya_kimitsuna', camp: 'nancho', jp: '宇都宮公綱', en: 'Utsunomiya Kimitsuna', born: 1302, died: 1356, province: 'shimotsuke', ideology: 'genjitsu', stats: { tosotsu: 80, chiryaku: 68, busou: 86, suiren: 10 }, loyalty: 72, landDesire: 30, note: { jp: '坂東一の弓取りと称された東国の猛将', en: 'A celebrated eastern warrior famed as one of the finest archers of Bandō.' } },
  { id: 'chigusa_tadaaki', camp: 'nancho', jp: '千種忠顕', en: 'Chigusa Tadaaki', born: null, died: 1336, province: 'yamashiro', ideology: 'sonno', stats: { tosotsu: 58, chiryaku: 72, busou: 50, suiren: 10 }, loyalty: 88, landDesire: 20, note: { jp: '後醍醐天皇の側近として倒幕と建武政権を支えた', en: 'A close Go-Daigo retainer who supported the overthrow and the Kenmu government.' } },

  // ---- 地方勢力（追加9名、各家の実名当主・主将） ----
  { id: 'ouchi_hiroyo', camp: 'ouchi', jp: '大内弘世', en: 'Ōuchi Hiroyo', born: 1325, died: 1380, province: 'suo', ideology: 'genjitsu', stats: { tosotsu: 78, chiryaku: 78, busou: 70, suiren: 45 }, loyalty: 65, landDesire: 40, note: { jp: '周防・長門を統一し大内氏発展の基礎を築いた', en: 'Unified Suō and Nagato, laying the foundation for Ōuchi power.' } },
  { id: 'shimazu_sadahisa', camp: 'shimazu', jp: '島津貞久', en: 'Shimazu Sadahisa', born: 1269, died: 1363, province: 'satsuma', ideology: 'genjitsu', stats: { tosotsu: 76, chiryaku: 72, busou: 70, suiren: 50 }, loyalty: 66, landDesire: 35, note: { jp: '南北両朝の間で薩摩・大隅の勢力維持を図った', en: 'Preserved Shimazu power in Satsuma and Ōsumi amid the conflict of the courts.' } },
  { id: 'date_yukitomo', camp: 'date', jp: '伊達行朝', en: 'Date Yukitomo', born: 1291, died: 1348, province: 'mutsu', ideology: 'sonno', stats: { tosotsu: 70, chiryaku: 68, busou: 70, suiren: 10 }, loyalty: 72, landDesire: 25, note: { jp: '北畠顕家に従い奥州から南朝軍に加わった', en: 'Followed Kitabatake Akiie and joined Southern operations from Ōshū.' } },
  { id: 'soma_shigetane', camp: 'soma', jp: '相馬重胤', en: 'Sōma Shigetane', born: 1283, died: 1337, province: 'mutsu', ideology: 'bakufu', stats: { tosotsu: 65, chiryaku: 58, busou: 68, suiren: 10 }, loyalty: 70, landDesire: 25, note: { jp: '鎌倉幕府方として戦い、のち奥州で勢力を保った', en: 'Fought for the Kamakura shogunate and maintained the Sōma position in Ōshū.' } },
  { id: 'ogasawara_sadamune', camp: 'ogasawara', jp: '小笠原貞宗', en: 'Ogasawara Sadamune', born: 1292, died: 1347, province: 'shinano', ideology: 'bakufu', stats: { tosotsu: 74, chiryaku: 72, busou: 78, suiren: 10 }, loyalty: 76, landDesire: 25, note: { jp: '足利尊氏を支え信濃守護となった弓馬の名手', en: 'A master of mounted archery who supported Takauji and became shugo of Shinano.' } },
  { id: 'hatakeyama_kunikiyo', camp: 'hatakeyama', jp: '畠山国清', en: 'Hatakeyama Kunikiyo', born: null, died: 1362, province: 'noto', ideology: 'yashin', stats: { tosotsu: 76, chiryaku: 72, busou: 74, suiren: 15 }, loyalty: 55, landDesire: 45, note: { jp: '関東管領として権勢を振るうが鎌倉府と対立した', en: 'Rose to power as Kantō kanrei but later clashed with the Kamakura government.' } },
  { id: 'kyogoku_takahide', camp: 'kyogoku', jp: '京極高秀', en: 'Kyōgoku Takahide', born: 1328, died: 1391, province: 'omi', ideology: 'bakufu', stats: { tosotsu: 68, chiryaku: 74, busou: 64, suiren: 20 }, loyalty: 72, landDesire: 30, note: { jp: '近江守護として京極氏の地位を固めた', en: 'Consolidated Kyōgoku standing as shugo of Ōmi.' } },
  { id: 'momonoi_tadatsune', camp: 'momonoi', jp: '桃井直常', en: 'Momonoi Tadatsune', born: null, died: 1376, province: 'etchu', ideology: 'genjitsu', stats: { tosotsu: 78, chiryaku: 72, busou: 82, suiren: 10 }, loyalty: 48, landDesire: 40, note: { jp: '直義派の猛将として越中を中心に長く抗戦した', en: 'A fierce Tadayoshi partisan who sustained resistance from Etchū.' } },
  { id: 'shiba_yoshimasa', camp: 'shiba', jp: '斯波義将', en: 'Shiba Yoshimasa', born: 1350, died: 1410, province: 'echizen', ideology: 'bakufu', stats: { tosotsu: 74, chiryaku: 86, busou: 64, suiren: 15 }, loyalty: 80, landDesire: 30, note: { jp: '管領として義満期の幕政を支えた', en: 'Served as kanrei and supported shogunal government under Yoshimitsu.' } },
);

/* 名鑑拡充（総勢200名）。主要66名は個別能力・経歴を持つゲーム登場人物、以下は
 * 太平記・南北朝期に名が見える皇族、公家、守護、武将、寺社勢力を収録した名鑑要員。
 * 個別イベント未実装の人物も同じデータ形式で保持し、将来のシナリオ追加に使える。 */
const ROSTER_EXPANSION_NAMES = {
  ashikaga: [
    ['kono_morouji','高師氏','Kō no Morouji','musashi'],['ko_morofuyu','高師冬','Kō no Morofuyu','musashi'],
    ['ko_moroshige','高師茂','Kō no Moroshige','musashi'],['ko_moroaki','高師秋','Kō no Moroaki','yamashiro'],
    ['hosokawa_akiharu','細川顕春','Hosokawa Akiharu','awa_shikoku'],['hosokawa_shigeyuki','細川繁氏','Hosokawa Shigeyuki','sanuki'],
    ['hosokawa_mitsumoto','細川満元','Hosokawa Mitsumoto','settsu'],['hosokawa_mitsuyuki','細川満之','Hosokawa Mitsuyuki','tanba'],
    ['shiba_ujitsune','斯波氏経','Shiba Ujitsune','echizen'],['shiba_ujiyori','斯波氏頼','Shiba Ujiyori','mutsu'],
    ['hatakeyama_naomune','畠山直宗','Hatakeyama Naomune','noto'],['hatakeyama_yoshifuka','畠山義深','Hatakeyama Yoshifuka','noto'],
    ['uesugi_shigeyoshi','上杉重能','Uesugi Shigeyoshi','musashi'],['uesugi_yoshinori','上杉能憲','Uesugi Yoshinori','kozuke'],
    ['uesugi_tomonori','上杉朝房','Uesugi Tomonori','musashi'],['uesugi_norimasa','上杉憲方','Uesugi Norimasa','musashi'],
    ['niki_yoshinaga','仁木義長','Niki Yoshinaga','ise'],['niki_yoshitada','仁木義尹','Niki Yoshitada','ise'],
    ['kira_sadaie','吉良貞家','Kira Sadaie','mutsu'],['kira_mitsuyoshi','吉良満義','Kira Mitsuyoshi','mikawa'],
    ['ishido_yori房','石塔頼房','Ishidō Yorifusa','bizen'],['ishido_yorinaga','石塔頼長','Ishidō Yorinaga','bizen'],
    ['ishibashi_kazuyoshi','石橋和義','Ishibashi Kazuyoshi','owari'],['ishibashi_muneyoshi','石橋棟義','Ishibashi Muneyoshi','owari'],
    ['imagawa_noriuji','今川範氏','Imagawa Noriuji','suruga'],['imagawa_yasuaki','今川泰範','Imagawa Yasunori','suruga'],
    ['toki_mitsusada','土岐光定','Toki Mitsusada','mino'],['toki_naouji','土岐直氏','Toki Naouji','mino'],
    ['yamana_moroyoshi','山名師義','Yamana Moroyoshi','hoki'],['yamana_tokiyoshi','山名時義','Yamana Tokiyoshi','tajima'],
    ['yamana_uikiyo','山名氏清','Yamana Ujikiyo','tanba'],['akamatsu_norimura','赤松則村','Akamatsu Norimura','harima'],
    ['akamatsu_mitsusuke','赤松満祐','Akamatsu Mitsusuke','harima'],['satake_sadayoshi','佐竹貞義','Satake Sadayoshi','hitachi'],
    ['oyama_hidetomo','小山秀朝','Oyama Hidetomo','shimotsuke'],['chiba_sadatane','千葉貞胤','Chiba Sadatane','shimousa'],
    ['chiba_ujitane','千葉氏胤','Chiba Ujitane','shimousa'],['kawagoe_naoshige','河越直重','Kawagoe Naoshige','musashi'],
    ['edo_nagakado','江戸長門','Edo Nagakado','musashi'],['miura_takayoshi','三浦高通','Miura Takayoshi','sagami'],
    ['takeda_nobutake','武田信武','Takeda Nobutake','kai'],['takeda_nobunari','武田信成','Takeda Nobunari','kai'],
    ['suwa_yorishige','諏訪頼重','Suwa Yorishige','shinano'],['murakami_nobutada','村上信貞','Murakami Nobutada','shinano'],
    ['kono_michimori','河野通盛','Kōno Michimori','iyo'],['kono_michitomo','河野通朝','Kōno Michitomo','iyo'],
    ['shoni_yorihisa','少弐頼尚','Shōni Yorihisa','chikuzen'],['shoni_fuyusuke','少弐冬資','Shōni Fuyusuke','chikuzen'],
    ['otomo_sadatoshi','大友貞載','Ōtomo Sadatoshi','bungo'],['otomo_ujiyasu','大友氏泰','Ōtomo Ujiyasu','bungo'],
    ['matsura_sadamune','松浦定宗','Matsura Sadamune','hizen'],['watanabe_teru','渡辺照','Watanabe Teru','settsu'],
  ],
  nancho: [
    ['okinaga_shinno','恒良親王','Prince Okinaga','echizen'],['narinaga_shinno','成良親王','Prince Narinaga','yamashiro'],
    ['noriyoshi_shinno','憲良親王','Prince Noriyoshi','yamato'],['mitsuyoshi_shinno','満良親王','Prince Mitsuyoshi','tosa'],
    ['kanenaga_shinno','懐良親王','Prince Kanenaga','higo'],['morinaga_oi','守永親王','Prince Morinaga','yamato'],
    ['kitabatake_akinobu','北畠顕信','Kitabatake Akinobu','mutsu'],['kitabatake_aki能','北畠顕能','Kitabatake Akiyoshi','ise'],
    ['kitabatake_morochika','北畠師親','Kitabatake Morochika','ise'],['nitta_yoshimune','新田義宗','Nitta Yoshimune','kozuke'],
    ['nitta_yoshiaki','新田義明','Nitta Yoshiaki','musashi'],['nitta_akiuji','新田顕氏','Nitta Akiuji','kozuke'],
    ['wakiya_yoshiharu','脇屋義治','Wakiya Yoshiharu','echizen'],['horiguchi_sadamitsu','堀口貞満','Horiguchi Sadamitsu','kozuke'],
    ['eno_shigeuji','江田行義','Eda Yukiyoshi','kozuke'],['oida_ujiaki','大井田氏経','Ōida Ujitsune','echigo'],
    ['uriu_tamotsu','瓜生保','Uryū Tamotsu','echizen'],['uriu_shigemochi','瓜生重茂','Uryū Shigemochi','echizen'],
    ['yoshida_sadafusa','吉田定房','Yoshida Sadafusa','yamashiro'],['made_no_koji_fujifusa','万里小路藤房','Made-no-kōji Fujifusa','yamashiro'],
    ['made_no_koji_suefusa','万里小路季房','Made-no-kōji Suefusa','yamashiro'],['bojo_toshimoto','坊門清忠','Bōmon Kiyotada','yamashiro'],
    ['hino_toshimoto','日野俊基','Hino Toshimoto','yamashiro'],['hino_sukemoto','日野資朝','Hino Suketomo','sado'],
    ['hino_kuninari','日野邦光','Hino Kunimitsu','yamashiro'],['chigusa_akiuji','千種顕経','Chigusa Akitsune','yamashiro'],
    ['nawa_yoshitaka','名和義高','Nawa Yoshitaka','hoki'],['nawa_takayasu','名和高泰','Nawa Takayasu','hoki'],
    ['kusunoki_masaie','楠木正家','Kusunoki Masaie','kawachi'],['kusunoki_masamoto','楠木正元','Kusunoki Masamoto','kawachi'],
    ['wada_masataka','和田正隆','Wada Masataka','kawachi'],['hashimoto_masashige','橋本正茂','Hashimoto Masashige','kii'],
    ['kikuchi_takenao','菊池武尚','Kikuchi Takenao','higo'],['kikuchi_takemasa','菊池武政','Kikuchi Takemasa','higo'],
    ['kikuchi_taketomo','菊池武朝','Kikuchi Taketomo','higo'],['aso_koretoki','阿蘇惟時','Aso Koretoki','higo'],
    ['aso_koretake','阿蘇惟武','Aso Koretake','higo'],['goyo_yorito','五条頼元','Gojō Yorimoto','chikuzen'],
    ['tokugawa_yoshisue','得能通綱','Tokunō Michitsuna','iyo'],['hijikata_morouji','土居通増','Doi Michimasu','iyo'],
    ['oyama_yoshimasa','小山義政','Oyama Yoshimasa','shimotsuke'],['taga_takasuke','多賀高忠','Taga Takatada','omi'],
    ['fujiwara_fujifusa','四条隆資','Shijō Takasuke','yamashiro'],['kazan_in_morokata','花山院師賢','Kazanin Morokata','yamashiro'],
    ['morokata_nak院','洞院公賢','Tōin Kinkata','yamashiro'],['ichijo_tsunemichi','一条経通','Ichijō Tsunemichi','yamashiro'],
  ],
  regional: [
    ['ouchi_hiroyuki','大内弘幸','Ōuchi Hiroyuki','suo'],['ouchi_moriaki','大内盛見','Ōuchi Morimi','suo'],
    ['ouchi_yoshihiro','大内義弘','Ōuchi Yoshihiro','suo'],['washizu_nagahiro','鷲頭長弘','Washizu Nagahiro','suo'],
    ['shimazu_morohisa','島津師久','Shimazu Morohisa','satsuma'],['shimazu_ujihisa','島津氏久','Shimazu Ujihisa','osumi'],
    ['shimazu_korehisa','島津久経','Shimazu Hisatsune','satsuma'],['ii_naomasa','伊井直政','Ii Naomasa','totomi'],
    ['date_muneto','伊達宗遠','Date Munetō','mutsu'],['date_masamune_1','伊達政宗（大膳大夫）','Date Masamune (Daizen)','mutsu'],
    ['soma_tanetomo','相馬胤頼','Sōma Taneyori','mutsu'],['soma_morotane','相馬師胤','Sōma Morotane','mutsu'],
    ['ogasawara_masamune','小笠原政宗','Ogasawara Masamune','shinano'],['ogasawara_nagayori','小笠原長基','Ogasawara Nagamoto','shinano'],
    ['hatakeyama_takamasa','畠山高国','Hatakeyama Takakuni','noto'],['hatakeyama_motokuni','畠山基国','Hatakeyama Motokuni','noto'],
    ['kyogoku_takauji','京極高氏','Kyōgoku Takauji','omi'],['kyogoku_takamitsu','京極高光','Kyōgoku Takamitsu','omi'],
    ['momonoi_naotsune','桃井尚常','Momonoi Naotsune','etchu'],['momonoi_naonobu','桃井直信','Momonoi Naonobu','etchu'],
    ['shiba_ie長','斯波家長','Shiba Ienaga','mutsu'],['shiba_ujitsune2','斯波氏経','Shiba Ujitsune','mutsu'],
    ['ashina_moritsune','蘆名盛員','Ashina Morikazu','mutsu'],['ando_mor季','安東盛季','Andō Morosue','dewa'],
    ['nanbu_moriyuki','南部師行','Nanbu Moroyuki','mutsu'],['nanbu_masanaga','南部政長','Nanbu Masanaga','mutsu'],
    ['tsugaru_s曽我','曾我光高','Soga Mitsutaka','mutsu'],['kaki崎_s季','蠣崎季繁','Kakizaki Sueshige','mutsu'],
    ['chiba_morotane','千葉師胤','Chiba Morotane','shimousa'],['yuki_naomitsu','結城直光','Yūki Naomitsu','shimotsuke'],
    ['utsunomiya_uji綱','宇都宮氏綱','Utsunomiya Ujitsuna','shimotsuke'],['oyama_tomomitsu','小山朝氏','Oyama Tomouji','shimotsuke'],
    ['satake_yoshiatsu','佐竹義篤','Satake Yoshiatsu','hitachi'],['sasaki_ujiyori','佐々木氏頼','Sasaki Ujiyori','omi'],
    ['rokkaku_ujiyori','六角氏頼','Rokkaku Ujiyori','omi'],['amago_takayuki','尼子高久','Amago Takahisa','izumo'],
    ['mori_tokichika','毛利時親','Mōri Tokichika','aki'],['mori_sadayoshi','毛利貞親','Mōri Sadachika','aki'],
    ['kobayakawa_sad平','小早川貞平','Kobayakawa Sadahira','aki'],['kono_michitaka','河野通堯','Kōno Michitaka','iyo'],
    ['otomo_ujitoki','大友氏時','Ōtomo Ujitoki','bungo'],['shoni_tsunesuke','少弐経資','Shōni Tsunesuke','chikuzen'],
  ],
};
/* 名鑑の補正（2026-12-26）。
 * 旧版は地方武将を「配列の順番 % 9家」で割り振っており、伊達政宗が大内家、大内盛見が島津家に
 * 入っていた。別時代の人物（井伊直政・多賀高忠・少弐経資など）や同一人物の重複もあったため、
 * 所属・生没年・表記をここで一人ずつ確定する。
 *   b/d = 生年/没年（西暦。確度の高いものだけ）
 *   e   = 生没年が定かでない人物の、活動期の目安 [開始, 終了]（画面には「生没年不詳」と出す）
 *   s   = 能力 [統率, 知略, 武勇, 水練] */
const ROSTER_FACTS = {
  kono_morouji: { jp: '高師久', en: 'Kō no Morohisa', d: 1336 }, ko_morofuyu: { d: 1351, s: [76, 62, 78, 15] }, ko_moroshige: { e: [1331, 1351] }, ko_moroaki: { e: [1331, 1362] },
  hosokawa_akiharu: { e: [1331, 1355] }, hosokawa_shigeyuki: { d: 1359, e: [1340, 1359] }, hosokawa_mitsumoto: { b: 1378, d: 1426 }, hosokawa_mitsuyuki: { b: 1359, d: 1405 },
  shiba_ujitsune: { camp: 'shiba', e: [1345, 1380] }, shiba_ujiyori: { camp: 'shiba', e: [1350, 1368], p: 'echizen' }, hatakeyama_naomune: { d: 1349 }, hatakeyama_yoshifuka: { camp: 'hatakeyama', b: 1331, d: 1379 },
  uesugi_shigeyoshi: { d: 1349 }, uesugi_yoshinori: { b: 1333, d: 1378 }, uesugi_tomonori: { e: [1350, 1391] }, uesugi_norimasa: { b: 1335, d: 1394 },
  niki_yoshinaga: { d: 1376 }, niki_yoshitada: { e: [1350, 1385] }, kira_sadaie: { e: [1335, 1354] }, kira_mitsuyoshi: { d: 1356 },
  'ishido_yori房': { e: [1338, 1365] }, ishido_yorinaga: { e: [1338, 1365] }, ishibashi_kazuyoshi: { e: [1335, 1368] }, ishibashi_muneyoshi: { e: [1360, 1392] },
  imagawa_noriuji: { b: 1316, d: 1365 }, imagawa_yasuaki: { b: 1334, d: 1409 }, toki_mitsusada: { jp: '土岐頼雄', en: 'Toki Yorio', d: 1380, e: [1340, 1380] }, toki_naouji: { b: 1330, e: [1345, 1385] },
  yamana_moroyoshi: { b: 1328, d: 1376, s: [78, 66, 80, 26] }, yamana_tokiyoshi: { b: 1346, d: 1389 }, yamana_uikiyo: { b: 1344, d: 1391, s: [84, 60, 86, 20] },
  akamatsu_norimura: { jp: '赤松範資', en: 'Akamatsu Norisuke (the Elder)', d: 1351 }, akamatsu_mitsusuke: { b: 1381, d: 1441 },
  satake_sadayoshi: { b: 1287, d: 1352 }, oyama_hidetomo: { d: 1335 }, chiba_sadatane: { b: 1292, d: 1351 }, chiba_ujitane: { b: 1337, d: 1365 }, kawagoe_naoshige: { e: [1335, 1368] }, edo_nagakado: { e: [1335, 1368] },
  miura_takayoshi: { e: [1335, 1380] }, takeda_nobutake: { d: 1359 }, takeda_nobunari: { d: 1394, e: [1345, 1394] }, suwa_yorishige: { d: 1335 }, murakami_nobutada: { e: [1331, 1360] },
  kono_michimori: { d: 1364 }, kono_michitomo: { d: 1364, e: [1345, 1364] }, shoni_yorihisa: { b: 1294, d: 1371 }, shoni_fuyusuke: { b: 1337, d: 1375 }, otomo_sadatoshi: { d: 1336 }, otomo_ujiyasu: { b: 1321, d: 1362 },
  matsura_sadamune: { e: [1331, 1360] }, watanabe_teru: { e: [1331, 1370] },
  okinaga_shinno: { b: 1325, d: 1338 }, narinaga_shinno: { b: 1326, d: 1344 }, noriyoshi_shinno: { jp: '興良親王', en: 'Prince Okiyoshi', e: [1340, 1360] }, mitsuyoshi_shinno: { e: [1336, 1365] },
  kanenaga_shinno: { jp: '良成親王', en: 'Prince Yoshinari', e: [1370, 1395] }, morinaga_oi: { e: [1335, 1360] }, kitabatake_akinobu: { e: [1336, 1370], s: [76, 70, 74, 24] }, 'kitabatake_aki能': { d: 1383, e: [1338, 1383] },
  kitabatake_morochika: { jp: '北畠顕泰', en: 'Kitabatake Akiyasu', e: [1380, 1402] }, nitta_yoshimune: { b: 1331, d: 1368, s: [76, 58, 80, 18] }, nitta_yoshiaki: { e: [1331, 1360] }, nitta_akiuji: { e: [1331, 1355] },
  wakiya_yoshiharu: { b: 1323, e: [1337, 1370] }, horiguchi_sadamitsu: { d: 1338 }, eno_shigeuji: { e: [1331, 1345] }, oida_ujiaki: { e: [1331, 1350] }, uriu_tamotsu: { d: 1337 }, uriu_shigemochi: { e: [1331, 1345] },
  yoshida_sadafusa: { b: 1274, d: 1338 }, made_no_koji_fujifusa: { b: 1296, e: [1331, 1334] }, made_no_koji_suefusa: { d: 1333 }, bojo_toshimoto: { d: 1338 }, hino_toshimoto: { d: 1332 }, hino_sukemoto: { b: 1290, d: 1332 }, hino_kuninari: { b: 1320, d: 1363 },
  chigusa_akiuji: { e: [1336, 1380] }, nawa_yoshitaka: { d: 1338 }, nawa_takayasu: { e: [1336, 1370] }, kusunoki_masaie: { d: 1348 }, kusunoki_masamoto: { d: 1392, e: [1370, 1392] }, wada_masataka: { e: [1331, 1352] }, hashimoto_masashige: { e: [1331, 1350] },
  kikuchi_takenao: { e: [1335, 1360] }, kikuchi_takemasa: { b: 1342, d: 1374 }, kikuchi_taketomo: { b: 1363, d: 1407, s: [80, 66, 84, 20] }, aso_koretoki: { d: 1353 }, aso_koretake: { d: 1377, e: [1350, 1377] }, goyo_yorito: { b: 1290, d: 1367 },
  tokugawa_yoshisue: { d: 1337 }, hijikata_morouji: { d: 1336 }, oyama_yoshimasa: { d: 1382, e: [1350, 1382] }, taga_takasuke: { jp: '吉田宗房', en: 'Yoshida Munefusa', p: 'yamato', e: [1350, 1390] },
  fujiwara_fujifusa: { b: 1292, d: 1352 }, kazan_in_morokata: { b: 1301, d: 1332 }, 'morokata_nak院': { b: 1291, d: 1360 }, ichijo_tsunemichi: { b: 1317, d: 1365 },
  ouchi_hiroyuki: { camp: 'ouchi', d: 1352 }, ouchi_moriaki: { camp: 'ouchi', b: 1377, d: 1431 }, ouchi_yoshihiro: { camp: 'ouchi', b: 1356, d: 1399, s: [86, 74, 84, 58] }, washizu_nagahiro: { camp: 'ouchi', e: [1331, 1352] },
  shimazu_morohisa: { camp: 'shimazu', b: 1325, d: 1376 }, shimazu_ujihisa: { camp: 'shimazu', b: 1328, d: 1387, s: [80, 68, 80, 40] }, shimazu_korehisa: { camp: 'shimazu', jp: '島津伊久', en: 'Shimazu Korehisa', b: 1347, d: 1407 },
  ii_naomasa: { camp: 'nancho', jp: '井伊道政', en: 'Ii Michimasa', e: [1331, 1360] }, date_muneto: { camp: 'date', b: 1324, d: 1385, p: 'dewa' }, date_masamune_1: { camp: 'date', b: 1353, d: 1405, p: 'dewa', s: [80, 72, 78, 18] },
  soma_tanetomo: { camp: 'soma', b: 1324, e: [1337, 1375], p: 'shimousa' }, soma_morotane: { camp: 'soma', e: [1331, 1345], p: 'shimousa' }, ogasawara_masamune: { camp: 'ogasawara', jp: '小笠原政長', en: 'Ogasawara Masanaga', b: 1319, d: 1365 }, ogasawara_nagayori: { camp: 'ogasawara', b: 1347, d: 1407 },
  hatakeyama_takamasa: { camp: 'hatakeyama', b: 1305, d: 1351 }, hatakeyama_motokuni: { camp: 'hatakeyama', b: 1352, d: 1406, s: [74, 78, 66, 22] }, kyogoku_takauji: { camp: 'kyogoku', jp: '京極高詮', en: 'Kyōgoku Takanori', b: 1352, d: 1401 }, kyogoku_takamitsu: { camp: 'kyogoku', b: 1375, d: 1413 },
  momonoi_naotsune: { camp: 'momonoi', e: [1331, 1355] }, momonoi_naonobu: { camp: 'momonoi', d: 1371 }, 'shiba_ie長': { camp: 'shiba', b: 1321, d: 1338, p: 'echizen' }, shiba_ujitsune2: { camp: 'shiba', jp: '斯波義種', en: 'Shiba Yoshitane', b: 1352, d: 1408, p: 'echizen' },
  ashina_moritsune: { camp: 'ashikaga', d: 1335 }, 'ando_mor季': { camp: 'ashikaga', e: [1380, 1410] }, nanbu_moriyuki: { camp: 'nancho', d: 1338 }, nanbu_masanaga: { camp: 'nancho', d: 1360 }, 'tsugaru_s曽我': { camp: 'ashikaga', e: [1331, 1345] },
  'kaki崎_s季': { camp: 'nancho', jp: '工藤貞行', en: 'Kudō Sadayuki', d: 1338 }, chiba_morotane: { camp: 'soma', e: [1331, 1360] }, yuki_naomitsu: { camp: 'ashikaga', b: 1330, d: 1395 }, 'utsunomiya_uji綱': { camp: 'ashikaga', b: 1326, d: 1370 },
  oyama_tomomitsu: { camp: 'ashikaga', d: 1346, e: [1335, 1346] }, satake_yoshiatsu: { camp: 'ashikaga', b: 1311, d: 1362 }, sasaki_ujiyori: { camp: 'ashikaga', jp: '六角満高', en: 'Rokkaku Mitsutaka', b: 1365, d: 1416 }, rokkaku_ujiyori: { camp: 'ashikaga', b: 1326, d: 1370 },
  amago_takayuki: { camp: 'kyogoku', e: [1375, 1392], p: 'omi' }, mori_tokichika: { camp: 'ashikaga', d: 1341 }, mori_sadayoshi: { camp: 'ashikaga', d: 1351 }, 'kobayakawa_sad平': { camp: 'ashikaga', e: [1331, 1375], s: [70, 66, 70, 62] }, kono_michitaka: { camp: 'nancho', d: 1379, e: [1355, 1379], s: [74, 62, 74, 72] },
  otomo_ujitoki: { camp: 'ashikaga', d: 1368, e: [1345, 1368] }, shoni_tsunesuke: { camp: 'ashikaga', jp: '少弐貞頼', en: 'Shōni Sadayori', b: 1372, d: 1404 },
};
function makeRosterGeneral(tuple, group, index) {
  const [id, jp, en, province] = tuple;
  const f = ROSTER_FACTS[id] || {};
  const n = Array.from(id).reduce((sum, ch) => sum + ch.charCodeAt(0), index * 17);
  const camp = f.camp || (group === 'regional' ? 'ashikaga' : group);
  const st = f.s || [48 + n % 35, 45 + (n * 3) % 40, 46 + (n * 5) % 38, 8 + (n * 7) % 43];
  return {
    id, camp, jp: f.jp || jp, en: f.en || en, born: f.b != null ? f.b : null, died: f.d != null ? f.d : null, era: f.e || null, province: f.p || province,
    ideology: camp === 'nancho' ? 'sonno' : (n % 3 === 0 ? 'genjitsu' : 'bakufu'),
    stats: { tosotsu: st[0], chiryaku: st[1], busou: st[2], suiren: st[3] },
    loyalty: 58 + n % 35, landDesire: 10 + (n * 11) % 38,
    note: { jp: '太平記・南北朝期の人物。名鑑収録武将。', en: 'A figure of the Taiheiki and Northern and Southern Courts era.' },
  };
}
for (const [group, rows] of Object.entries(ROSTER_EXPANSION_NAMES)) rows.forEach((row, i) => GENERALS_DEF.push(makeRosterGeneral(row, group, i)));
/* 基本名簿の補正。「大内氏」のように家名だけの人物は「宿老」とし、本国へ置く */
{
  const byId = Object.fromEntries(GENERALS_DEF.map((g) => [g.id, g]));
  const fix = (id, o) => { if (byId[id]) Object.assign(byId[id], o); };
  for (const h of CHIHOU_HOUSES) fix(h.id, { jp: h.jp.replace(/氏$/, '家') + '宿老', en: h.en.replace(' Clan', '') + ' Elder', province: h.home[0] });
  fix('akamatsu_norisuke', { jp: '赤松則祐', en: 'Akamatsu Norisuke' });
  fix('date_yukitomo', { province: 'dewa' }); fix('soma_shigetane', { province: 'shimousa' });
}

/* 初期の国有領（home の一部のみ。残りは owner:null＝在地勢力の独立国として開始）。
 * 複数陣営の武将が同一国(mutsu/omi等)に所在する競合は、province.owner を単一化する
 * 一方で General.province（物理的所在）は独立に保持することで解決している（上記コメント参照）。 */
const PROVINCE_OWNER_SEED = {
  mikawa: 'ashikaga', musashi: 'ashikaga', sagami: 'ashikaga', harima: 'ashikaga',
  mino: 'ashikaga', awa_shikoku: 'ashikaga', suruga: 'ashikaga',
  yamashiro: 'nancho', yamato: 'nancho', mutsu: 'nancho', ise: 'nancho',
  kawachi: 'nancho', kozuke: 'nancho', hoki: 'nancho', higo: 'nancho',
  suo: 'ouchi', satsuma: 'shimazu', shinano: 'ogasawara', noto: 'hatakeyama', etchu: 'momonoi',
  dewa: 'date', shimousa: 'soma', omi: 'kyogoku', echizen: 'shiba',
};
/* 南北朝分裂後（1338年以降）のシナリオだけに登場する守護家。
 * 旧版は南朝と本国持ちの5家以外を全部「足利方」にしており、足利が50か国を持って
 * 何も起きない盤面になっていた。有力守護を独立した勢力として立て、同じ北朝でも
 * 思惑の違う家どうしが並び立つようにする。武将は gens で足利方から移す。 */
const SHUGO_HOUSES = [
  { id: 'hosokawa', jp: '細川氏', en: 'Hosokawa Clan', color: '#4f9bbd', ai: 'central', gens: /^hosokawa_/ },
  { id: 'yamana', jp: '山名氏', en: 'Yamana Clan', color: '#a8485e', ai: 'aggressive', gens: /^yamana_/ },
  { id: 'akamatsu', jp: '赤松氏', en: 'Akamatsu Clan', color: '#c98d5a', ai: 'defensive', gens: /^akamatsu_/ },
  { id: 'toki', jp: '土岐氏', en: 'Toki Clan', color: '#7d9b4e', ai: 'opportunist', gens: /^toki_/ },
  { id: 'imagawa', jp: '今川氏', en: 'Imagawa Clan', color: '#9a86c9', ai: 'opportunist', gens: /^imagawa_/ },
  { id: 'kanto', jp: '鎌倉府・上杉氏', en: 'Kamakura-fu / Uesugi', color: '#56739e', ai: 'defensive', gens: /^(uesugi_|ashikaga_motouji|miura_|kawagoe_|edo_)/ },
  { id: 'otomo', jp: '大友・少弐氏', en: 'Ōtomo & Shōni', color: '#bfa14a', ai: 'opportunist', gens: /^(otomo_|shoni_|matsura_)/ },
];
const LATE_OWNERS = {
  nanboku: {
    nancho: ['yamato', 'kawachi', 'kii', 'ise', 'iga', 'shima', 'mutsu', 'hitachi', 'echigo', 'higo', 'tosa', 'totomi'], ouchi: ['suo', 'nagato'], shimazu: ['satsuma', 'osumi'], date: ['dewa'], soma: ['shimousa'], ogasawara: ['shinano'], hatakeyama: ['noto', 'izumi'],
    kyogoku: ['omi', 'izumo'], momonoi: ['etchu'], shiba: ['echizen', 'wakasa', 'kaga'], hosokawa: ['awa_shikoku', 'sanuki', 'awaji'], yamana: ['hoki', 'inaba'], akamatsu: ['harima', 'mimasaka'], toki: ['mino', 'owari'], imagawa: ['suruga'],
    kanto: ['musashi', 'sagami', 'kozuke', 'izu'], otomo: ['bungo', 'chikuzen', 'buzen', 'hizen'], ashikaga: ['yamashiro', 'settsu', 'tanba', 'tango', 'mikawa', 'bizen', 'bingo', 'shimotsuke', 'bitchu'],
  },
  kanno: {
    nancho: ['yamato', 'kawachi', 'kii', 'ise', 'higo', 'chikugo'], ouchi: ['suo', 'nagato'], shimazu: ['satsuma', 'osumi'], date: ['dewa'], soma: ['shimousa'], ogasawara: ['shinano'], hatakeyama: ['noto', 'izumi'],
    kyogoku: ['omi', 'izumo', 'hida'], momonoi: ['etchu'], shiba: ['echizen', 'wakasa', 'kaga'], hosokawa: ['awa_shikoku', 'sanuki', 'awaji', 'tosa'], yamana: ['hoki', 'inaba', 'tajima'], akamatsu: ['harima', 'mimasaka', 'bizen'], toki: ['mino', 'owari', 'iga'], imagawa: ['suruga', 'totomi'],
    kanto: ['musashi', 'sagami', 'kozuke', 'izu', 'kazusa', 'awa_kanto'], otomo: ['bungo', 'chikuzen', 'buzen', 'hizen'], ashikaga: ['yamashiro', 'settsu', 'tanba', 'tango', 'mikawa', 'bingo', 'bitchu', 'shimotsuke', 'mutsu', 'aki', 'iwami', 'echigo', 'kai', 'iyo'],
  },
  yoshimitsu: {
    nancho: ['yamato', 'kawachi', 'kii', 'higo', 'ise'], ouchi: ['suo', 'nagato', 'iwami'], shimazu: ['satsuma', 'osumi', 'hyuga'], date: ['dewa'], soma: ['shimousa'], ogasawara: ['shinano'], hatakeyama: ['noto', 'echizen'],
    kyogoku: ['omi', 'izumo', 'hida', 'oki'], momonoi: ['sado'], shiba: ['etchu', 'wakasa', 'kaga'], hosokawa: ['awa_shikoku', 'sanuki', 'awaji', 'tosa', 'settsu', 'iyo'], yamana: ['hoki', 'inaba', 'tajima', 'tanba', 'tango', 'izumi', 'mimasaka'], akamatsu: ['harima', 'bizen'], toki: ['mino', 'owari', 'iga'], imagawa: ['suruga', 'totomi', 'chikuzen', 'chikugo', 'hizen'],
    kanto: ['musashi', 'sagami', 'kozuke', 'izu', 'kazusa', 'awa_kanto', 'hitachi', 'shimotsuke', 'kai', 'echigo'], otomo: ['bungo', 'buzen'], ashikaga: ['yamashiro', 'mikawa', 'bingo', 'bitchu', 'mutsu', 'aki', 'shima'],
  },
};
LATE_OWNERS.genchu_itto = Object.assign({}, LATE_OWNERS.yoshimitsu, {
  nancho: ['yamato', 'kii', 'higo'], ashikaga: ['yamashiro', 'mikawa', 'bingo', 'bitchu', 'mutsu', 'aki', 'shima', 'ise', 'tanba', 'izumi'], hatakeyama: ['noto', 'echizen', 'kawachi', 'etchu'], yamana: ['hoki', 'inaba', 'tajima'], shiba: ['wakasa', 'kaga'], ouchi: ['suo', 'nagato', 'iwami', 'buzen'], otomo: ['bungo'],
});
function lateOwnerSeed(scenarioId) {
  const seed = {};
  for (const [camp, list] of Object.entries(LATE_OWNERS[scenarioId] || LATE_OWNERS.kanno)) for (const pid of list) seed[pid] = camp;
  return seed;
}

/* ---- 兵科（8兵科＋水軍） / Units — spec 4.8節の雛形そのまま ---- */
const UNITS = {
  kachi: { jp: '徒武者', en: 'Foot Warrior', move: 3, range: 1, atk: 1.0, def: 1.0, color: '#cbd5e1' },
  yumi: { jp: '弓武者', en: 'Bow Warrior', move: 3, range: 2, atk: 0.9, def: 0.9, color: '#34d399' },
  kiba: { jp: '騎馬武者', en: 'Mounted Warrior', move: 5, range: 1, atk: 1.3, def: 0.95, color: '#fbbf24' },
  naginata: { jp: '薙刀兵', en: 'Naginata Troops', move: 2, range: 1, atk: 1.05, def: 1.2, color: '#a78bfa' },
  souhei: { jp: '僧兵', en: 'Warrior Monks', move: 2, range: 1, atk: 1.1, def: 1.1, color: '#f97316', moraleBonus: 15 },
  akutou: { jp: '悪党', en: 'Akutō Irregulars', move: 4, range: 1, atk: 0.85, def: 0.75, color: '#ef4444', ambushBonus: 0.3 },
  nobushi: { jp: '野伏', en: 'Nobushi Skirmishers', move: 3, range: 1, atk: 0.8, def: 0.8, color: '#84cc16', terrainBonus: { mountain: 0.3, forest: 0.3 } },
  kaizoku: { jp: '海賊', en: 'Pirates (Naval)', move: 4, range: 2, atk: 1.15, def: 0.9, color: '#22d3ee', navalOnly: true },
};
/* 三すくみ: 騎馬武者 > 弓武者 > 徒武者 > 騎馬武者。薙刀兵は騎馬武者に特効(+50%) */
function advantage(a, d) {
  if (a === 'kiba' && d === 'yumi') return 1.3;
  if (a === 'yumi' && d === 'kachi') return 1.3;
  if (a === 'kachi' && d === 'kiba') return 1.3;
  if (a === 'naginata' && d === 'kiba') return 1.5;
  return 1.0;
}
/* 特殊兵（Should、spec 4.8節）。BattleScene実装(step7)で参照する下地。Phase Aでは未使用。 */
const SPECIAL_TROOPS = {
  kusunoki: { jp: '楠木軍', en: 'Kusunoki Irregulars', mountainBonusMul: 2 },
  kitabatake: { jp: '北畠騎馬隊', en: 'Kitabatake Cavalry', moveBonus: 2 },
  akamatsu: { jp: '赤松軍', en: 'Akamatsu Garrison', defBonus: 0.3, requiresTerrain: 'mountain' },
  kaizoku_naval: { jp: '水軍衆', en: 'Naval Forces', productionCostMul: 0.5 },
};

/* ---- 施設（Should、spec 2.3節） ---- */
const FACILITY_SLOTS = 2;
const FACILITIES = {
  sekisho: { jp: '関所', en: 'Checkpoint', cost: 260, icon: 'sekisho', effect: { goldIncome: 14 }, desc: { jp: '通行税で毎月 +14貫', en: '+14 gold each month' } },
  shukuba: { jp: '宿場', en: 'Post Town', cost: 240, icon: 'machi', effect: { goldIncome: 6, relay: true }, desc: { jp: '毎月 +6貫。ここへ着いた兵は同じ月に出陣できる', en: '+6 gold; arriving troops may march again at once' } },
  shoen: { jp: '荘園', en: 'Estate (Shōen)', cost: 320, icon: 'shoen', effect: { kokuBonus: 0.3 }, desc: { jp: '年貢 +30%（石高の高い国ほど得）', en: '+30% tax income' } },
  jisha: { jp: '寺社', en: 'Temple/Shrine', cost: 300, icon: 'jinja', effect: { loyaltyRegen: 1, order: 14 }, desc: { jp: '治安の落ち着き先 +14、在国武将の忠義が上がる。僧兵が参陣', en: 'Raises order and loyalty; warrior monks join' } },
  ichi: { jp: '市', en: 'Market', cost: 300, icon: 'machi', effect: { goldIncome: 19 }, desc: { jp: '商いで毎月 +19貫', en: '+19 gold each month' } },
  minato: { jp: '港', en: 'Port', cost: 340, icon: 'minato', effect: { goldIncome: 13, naval: true }, coastal: true, desc: { jp: '毎月 +13貫。海賊衆が参陣（海に面した国のみ）', en: '+13 gold; pirates join (coast only)' } },
  yamajiro: { jp: '山城', en: 'Mountain Castle', cost: 420, icon: 'toride', effect: { defBonus: 0.25 }, desc: { jp: '守りの力 +25%', en: '+25% defence' } },
  yakata: { jp: '館', en: 'Manor House', cost: 220, icon: 'tachi', effect: { garrisonCap: 200, recruit: 0.3 }, desc: { jp: '兵の上限 +200、兵の集まり +30%', en: '+200 garrison cap, faster recruiting' } },
  josai: { jp: '城塞', en: 'Fortress', cost: 760, icon: 'kisaku', effect: { defBonus: 0.45, garrisonCap: 300 }, desc: { jp: '守りの力 +45%、兵の上限 +300', en: '+45% defence, +300 garrison cap' } },
};

/* ---- 悪党コマンド（spec 4.5節そのまま） ---- */
const AKUTOU_COMMANDS = {
  yogeki: { jp: '夜襲', en: 'Night Raid', cost: 80, baseSuccess: 0.55, desc: { jp: '守備兵を15%減らす', en: 'Kills 15% of the garrison' } },
  housen: { jp: '放火', en: 'Arson', cost: 60, baseSuccess: 0.60, desc: { jp: '3か月のあいだ年貢 -40%、治安 -12', en: 'Tax -40% for 3 months, order -12' } },
  ryakudatsu: { jp: '略奪', en: 'Pillage', cost: 40, baseSuccess: 0.70, desc: { jp: '石高の3割にあたる銭を奪う', en: 'Steals gold worth 30% of koku' } },
  jomonhakai: { jp: '城門破壊', en: 'Gate Break', cost: 120, baseSuccess: 0.40, desc: { jp: '次の合戦で、城と地形の守りを無効にする', en: 'Voids castle and terrain defence in the next battle' } },
};

const GENKO_PROVINCE_OWNER_SEED = { ...PROVINCE_OWNER_SEED, musashi: 'hojo', sagami: 'hojo', yamashiro: 'hojo', izu: 'hojo', nagato: 'hojo', chikuzen: 'hojo', settsu: 'hojo', yamato: 'nancho' };
/* battle を持つイベントの約束:
 *   effect    … 史実どおりの勝敗になったときの効果
 *   altEffect … 逆になったとき（＝歴史改変）の効果。旧版は史実と違うと即ゲームオーバーで、
 *               「笠置山で負けないと先へ進めない」合戦になっていた。勝敗のどちらでも物語は続く
 *   alt       … 歴史改変のときに出す文
 *   capture   … 攻め手が勝ったとき手に入れる国（守り手が持っている場合だけ） */
const TIMELINE_EVENTS = [
  { id: 'genko_no_ran', jp: '元弘の乱', en: 'Genkō War', year: 1331, month: 5,
    condition: (st) => st.turn === 0,
    effect: (st) => { adjustLegitimacy(st, 'nancho', 20); },
    lines: [
      { jp: '元弘元年（1331年）五月。後醍醐天皇、笠置山にて鎌倉幕府打倒の兵を挙げる。', en: 'Genkō 1 (1331), the fifth month. Emperor Go-Daigo raises his banner against the Kamakura Shogunate at Mount Kasagi.' },
      { jp: '楠木正成をはじめ、各地の悪党と呼ばれた者たちがこれに応じて蜂起した。', en: 'Kusunoki Masashige and akutō rebels across the land rise in answer to the call.' },
    ] },

  { id: 'genko_incident', jp: '元弘の変', en: 'Genkō Incident', year: 1331, month: 8,
    condition: (st) => generalAlive(st, 'godaigo') && campAlive(st, 'nancho'),
    effect: (st) => { adjustLegitimacy(st, 'nancho', 8); setCourtRel(st, 'nancho', 'nancho', Math.min(100, courtRelValue(st, 'nancho', 'nancho') + 6)); },
    lines: [
      { jp: '元弘元年（1331年）八月。後醍醐天皇の二度目の倒幕計画は、側近の密告によって鎌倉幕府に露見した。', en: 'Genkō 1 (1331), the eighth month. Emperor Go-Daigo’s second plot against the Kamakura Shogunate is exposed by an informer close to the court.' },
      { jp: '追捕の兵が都へ迫るなか、天皇は女房姿に身をやつして京都を脱出。笠置山へ入り、討幕の兵を挙げる。', en: 'As arresting troops close on the capital, the emperor escapes Kyoto in disguise, reaches Mount Kasagi, and raises the banner of revolt.' },
    ] },

  { id: 'kasagiyama', jp: '笠置山の戦い', en: 'Battle of Mount Kasagi', year: 1331, month: 9,
    battle: { campId: 'hojo', defCampId: 'nancho', fromProvinceId: 'yamashiro', toProvinceId: 'yamato', generalId: 'hojo_nakatoki', expectedWinner: 'atk', playerSide: 'atk', atkTroops: 700, defTroops: 420, fort: 1 },
    condition: (st) => st.firedEvents.genko_incident != null && generalAlive(st, 'godaigo'),
    effect: (st) => { st.flags.godaigoExiled = true; adjustLegitimacy(st, 'nancho', -8); },
    altEffect: (st) => { st.flags.godaigoExiled = false; adjustLegitimacy(st, 'nancho', 14); addPrestige(st, 'nancho', 15); },
    alt: { jp: '笠置山は落ちず、帝は都を窺う地に踏みとどまった。倒幕の火は史実より早く燃え広がる。', en: 'Kasagi holds, and the Emperor stands his ground. The uprising spreads faster than history records.' },
    lines: [
      { jp: '元弘元年（1331年）九月。笠置山に立て籠もる後醍醐天皇方へ、鎌倉幕府の大軍が押し寄せる。', en: 'Genkō 1 (1331), the ninth month. A vast Kamakura army closes on Emperor Go-Daigo’s stronghold at Mount Kasagi.' },
      { jp: '山城は激戦の末に落ち、天皇は捕らえられた。翌年、遠く隠岐島への配流が決まる。', en: 'After fierce fighting the mountain fortress falls and the emperor is captured; the following year he is exiled to distant Oki Island.' },
    ] },

  { id: 'akasaka_castle', jp: '赤坂城の戦い', en: 'Battle of Akasaka Castle', year: 1331, month: 10,
    battle: { campId: 'hojo', defCampId: 'nancho', fromProvinceId: 'yamashiro', toProvinceId: 'kawachi', generalId: 'hojo_moritoki', defGeneralId: 'kusunoki_masashige', expectedWinner: 'def', playerSide: 'def', atkTroops: 780, defTroops: 400, fort: 2 },
    condition: (st) => generalAlive(st, 'kusunoki_masashige') && campAlive(st, 'nancho'),
    effect: (st) => { adjustLegitimacy(st, 'nancho', 6); const g = st.generals.kusunoki_masashige; if (g) g.loyalty = Math.min(100, g.loyalty + 5); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', -8); addPrestige(st, 'hojo', 15); },
    alt: { jp: '赤坂城は落ち、楠木正成は闇に紛れて落ち延びた。倒幕の拠り所が一つ失われる。', en: 'Akasaka falls and Masashige slips away into the dark. The rebellion loses a stronghold.' },
    lines: [
      { jp: '元弘元年（1331年）秋。楠木正成は河内赤坂城で挙兵し、押し寄せる幕府の大軍を迎え撃つ。', en: 'In the autumn of Genkō 1 (1331), Kusunoki Masashige rises at Akasaka Castle in Kawachi and faces a huge shogunate host.' },
      { jp: '大石や熱湯、偽りの城壁まで用いる奇策で翻弄し、わずかな兵で幕府軍を長く足止めした。', en: 'Using boulders, boiling water, and deceptive defenses, his tiny force confounds and delays the attackers.' },
    ] },

  { id: 'oki_escape', jp: '後醍醐天皇の隠岐脱出', en: 'Emperor Go-Daigo Escapes Oki', year: 1333, month: 2,
    condition: (st) => !!st.flags.godaigoExiled && generalAlive(st, 'godaigo'),
    effect: (st) => { st.flags.godaigoExiled = false; adjustLegitimacy(st, 'nancho', 12); },
    lines: [
      { jp: '元弘三年（1333年）二月。隠岐へ流されていた後醍醐天皇は、監視の隙を突いて島を脱出する。', en: 'Genkō 3 (1333), the second month. Exiled Emperor Go-Daigo slips past his guards and escapes Oki Island.' },
      { jp: '伯耆国の船上山へ入り、名和長年らに迎えられて再び倒幕の綸旨を全国へ発した。', en: 'Reaching Mount Senjō in Hōki, he is welcomed by Nawa Nagatoshi and once again calls the realm to overthrow the shogunate.' },
    ] },

  { id: 'chihaya_castle', jp: '千早城の戦い', en: 'Battle of Chihaya Castle', year: 1333, month: 2,
    battle: { campId: 'hojo', defCampId: 'nancho', fromProvinceId: 'yamashiro', toProvinceId: 'kawachi', generalId: 'hojo_moritoki', defGeneralId: 'kusunoki_masashige', expectedWinner: 'def', playerSide: 'def', atkTroops: 900, defTroops: 480, fort: 2 },
    condition: (st) => generalAlive(st, 'kusunoki_masashige') && campAlive(st, 'nancho'),
    effect: (st) => { adjustLegitimacy(st, 'nancho', 10); bushiIdeologyPenalty(st, ['bakufu'], -4); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', -10); addPrestige(st, 'hojo', 20); },
    alt: { jp: '千早城がついに開城した。幕府の威信は持ち直し、倒幕の機運はいったん遠のく。', en: 'Chihaya finally opens its gates. The shogunate regains face and the tide of revolt recedes for now.' },
    lines: [
      { jp: '元弘三年（1333年）二月。楠木正成は千早城に籠もり、幕府の大軍を険しい山上へ引きつけた。', en: 'Genkō 3 (1333), the second month. Kusunoki Masashige holds Chihaya Castle and draws a vast shogunate army into the steep mountains.' },
      { jp: '藁人形を兵に見せかける欺策などで攻撃を退け続け、全国の武士に「幕府は倒せる」と知らしめる。', en: 'Stratagems such as straw decoy soldiers repeatedly foil the assaults, convincing warriors across Japan that the shogunate can be defeated.' },
    ] },

  { id: 'rokuhara_fall', jp: '六波羅探題の陥落', en: 'Fall of the Rokuhara Tandai', year: 1333, month: 5,
    battle: { campId: 'ashikaga', defCampId: 'hojo', fromProvinceId: 'mikawa', toProvinceId: 'yamashiro', generalId: 'ashikaga_takauji', defGeneralId: 'hojo_nakatoki', expectedWinner: 'atk', playerSide: 'atk', capture: ['yamashiro', 'settsu'], captureFor: 'nancho', fort: 1, atkTroops: 620, defTroops: 420 },
    condition: (st) => generalAlive(st, 'ashikaga_takauji') && campAlive(st, 'ashikaga'),
    effect: (st) => { setCampCourt(st, 'ashikaga', 'nancho'); setCourtRel(st, 'ashikaga', 'nancho', Math.max(45, courtRelValue(st, 'ashikaga', 'nancho'))); adjustLegitimacy(st, 'nancho', 10); },
    altEffect: (st) => { setCampCourt(st, 'ashikaga', 'nancho'); setCourtRel(st, 'ashikaga', 'nancho', Math.max(40, courtRelValue(st, 'ashikaga', 'nancho'))); adjustLegitimacy(st, 'nancho', 3); },
    alt: { jp: '六波羅は持ちこたえた。尊氏は兵を退くが、もはや幕府へ戻る道は無い。', en: 'Rokuhara survives the assault. Takauji withdraws, yet there is no road back to the shogunate.' },
    lines: [
      { jp: '元弘三年（1333年）五月七日。幕府軍の総大将として上洛した足利高氏は、突如として後醍醐天皇方へ転じる。', en: 'On the seventh day of the fifth month of Genkō 3 (1333), Ashikaga Takauji, sent to command the shogunate army, suddenly joins Emperor Go-Daigo.' },
      { jp: '高氏は京都の幕府拠点・六波羅探題を攻め落とし、畿内の幕府支配を一挙に崩壊させた。', en: 'He storms the Rokuhara Tandai, the shogunate’s Kyoto stronghold, and collapses Kamakura authority in the home provinces.' },
    ] },

  { id: 'nitta_kanto_campaign', jp: '新田義貞の挙兵と関東の合戦', en: 'Nitta Yoshisada’s Kantō Campaign', year: 1333, month: 5,
    battle: { campId: 'nancho', defCampId: 'hojo', fromProvinceId: 'kozuke', toProvinceId: 'musashi', generalId: 'nitta_yoshisada', defGeneralId: 'hojo_moritoki', expectedWinner: 'atk', playerSide: 'atk', capture: ['musashi'], captureFor: 'ashikaga', atkTroops: 600, defTroops: 460 },
    condition: (st) => st.firedEvents.rokuhara_fall != null && generalAlive(st, 'nitta_yoshisada'),
    effect: (st) => { adjustLegitimacy(st, 'nancho', 10); const g = st.generals.nitta_yoshisada; if (g) g.loyalty = Math.min(100, g.loyalty + 5); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', 2); },
    alt: { jp: '新田勢は武蔵野で押し返された。それでも関東の武士は、幕府の衰えを見て取った。', en: 'The Nitta host is thrown back on the Musashi plain, but the warriors of Kantō have seen the shogunate tremble.' },
    lines: [
      { jp: '五月八日、新田義貞が上野国で挙兵。鎌倉を目指して関東を南下し、幕府軍と相次いで激突する。', en: 'On the eighth day of the fifth month, Nitta Yoshisada rises in Kōzuke and marches south through the Kantō toward Kamakura.' },
      { jp: '小手指原・久米川・分倍河原の激戦を制した新田軍は、敗走する幕府軍を追って鎌倉へ迫った。', en: 'Victories at Kotesashigahara, Kumegawa, and Bubaigawara carry Nitta’s army to the gates of Kamakura.' },
    ] },

  { id: 'kamakura_bakufu_fall', jp: '鎌倉の戦い・東勝寺合戦', en: 'Battle of Kamakura and Tōshōji', year: 1333, month: 5,
    battle: { campId: 'nancho', defCampId: 'hojo', fromProvinceId: 'musashi', toProvinceId: 'sagami', generalId: 'nitta_yoshisada', defGeneralId: 'hojo_moritoki', expectedWinner: 'atk', playerSide: 'atk', fort: 1, atkTroops: 700, defTroops: 470 },
    condition: (st) => st.firedEvents.nitta_kanto_campaign != null && campAlive(st, 'nancho') && generalAlive(st, 'nitta_yoshisada'),
    effect: (st) => { fallOfKamakura(st); adjustLegitimacy(st, 'nancho', 25); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', 4); addPrestige(st, 'hojo', 25); st.flags.kamakuraHeld = true; },
    alt: { jp: '稲村ヶ崎の潮は引かず、鎌倉は守り抜かれた。幕府は命脈を保ち、歴史は大きく道を逸れる。', en: 'The tide at Inamuragasaki does not ebb and Kamakura holds. The shogunate lives on, and history leaves its course.' },
    lines: [
      { jp: '五月十八日より新田義貞軍が鎌倉へ突入。北条守時ら幕府軍は市街と切通で最後の防戦を続ける。', en: 'From the eighteenth day of the fifth month, Nitta Yoshisada’s army breaks into Kamakura as Hōjō Moritoki and the defenders make their final stand.' },
      { jp: '二十二日、北条高時と一門は東勝寺で自害。百五十年におよぶ鎌倉幕府は完全に滅亡した。', en: 'On the twenty-second, Hōjō Takatoki and his house take their lives at Tōshōji. The Kamakura Shogunate is utterly destroyed.' },
    ] },

  { id: 'kenmu_shinsei', jp: '建武の新政', en: 'Kenmu Restoration', year: 1333, month: 6,
    condition: (st) => !!st.flags.bakufuFallen,
    effect: (st) => { st.regime = 'kenmu'; st.flags.kenmuStartTurn = st.turn; bushiIdeologyPenalty(st, ['bakufu', 'yashin'], -10); },
    lines: [
      { jp: '後醍醐天皇、親政を宣言し「建武」と改元。武家を排した公家一統の政が始まる。', en: 'Emperor Go-Daigo declares direct imperial rule and changes the era name to Kenmu — nobility-led governance, with warriors sidelined, begins.' },
      { jp: '恩賞への不満が、幕府派・野心家の武士たちの間で早くもくすぶり始めている。', en: 'Discontent over rewards is already smoldering among the shogunate-partisan and ambitious warriors.' },
    ] },

  { id: 'nakasendai_no_ran', jp: '中先代の乱', en: 'Nakasendai Rebellion', year: 1335, month: 7,
    condition: (st) => campAlive(st, 'ashikaga') && st.camps.ashikaga.court === 'nancho' && !st.flags.ashikagaBreak && (st.flags.kamakuraHeld || (st.regime === 'kenmu' && courtRelValue(st, 'ashikaga', 'nancho') < 25)),
    effect: (st) => { setCampCourt(st, 'ashikaga', null); flagAshikagaBreak(st); },
    lines: [
      { jp: '北条の残党が信濃で挙兵。これを鎮めるため東国へ下った足利尊氏は、そのまま鎌倉に居座る。', en: 'Remnants of the Hōjō rise in Shinano. Ashikaga Takauji marches east to crush them — and simply stays in Kamakura.' },
      { jp: '恩賞なき朝廷への不満はついに臨界に達し、足利方は建武政権から事実上離反した。', en: 'Resentment over unpaid rewards reaches its limit — the Ashikaga effectively break from the Kenmu regime.' },
    ] },

  { id: 'minatogawa', jp: '湊川の戦い', en: 'Battle of Minatogawa', year: 1336, month: 5,
    battle: { campId: 'ashikaga', defCampId: 'nancho', fromProvinceId: 'harima', toProvinceId: 'settsu', generalId: 'ashikaga_takauji', defGeneralId: 'kusunoki_masashige', expectedWinner: 'atk', playerSide: 'def', atkTroops: 760, defTroops: 500, capture: ['settsu', 'yamashiro'] },
    condition: (st) => st.flags.ashikagaBreak && generalAlive(st, 'kusunoki_masashige') && campAlive(st, 'ashikaga') && st.generals.kusunoki_masashige.camp === 'nancho',
    effect: (st) => { killGeneral(st, 'kusunoki_masashige'); adjustLegitimacy(st, 'nancho', -15); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', 14); addPrestige(st, 'nancho', 25); },
    alt: { jp: '湊川で足利勢は敗れ、尊氏はふたたび西へ落ちた。楠木正成は生きて都へ帰る。', en: 'The Ashikaga are broken at Minatogawa and Takauji flees west again. Masashige returns to the capital alive.' },
    lines: [
      { jp: '建武三年（1336年）五月。摂津湊川にて楠木正成、寡兵をもって足利の大軍を迎え撃つ。', en: 'Kenmu 3 (1336), the fifth month. At Minatogawa in Settsu, Kusunoki Masashige, badly outnumbered, meets the Ashikaga host head-on.' },
      { jp: '衆寡敵せず、正成は弟正季と刺し違えて果てる。「七生報国」の言葉を遺して。', en: 'Overwhelmed, Masashige dies alongside his brother Masasue, leaving behind the vow to serve his country seven times over.' },
    ] },

  { id: 'engen_no_ran', jp: '延元の乱', en: 'Engen Disturbance (Two Courts Established)', year: 1337, month: 1,
    condition: (st) => st.flags.ashikagaBreak && !st.courts.hokucho.active,
    effect: (st) => { activateCourt(st, 'hokucho'); setCampCourt(st, 'ashikaga', 'hokucho'); chooseCourtsForHouses(st); relocateEmperor(st, 'nancho', 'yamato'); },
    lines: [
      { jp: '足利尊氏、光厳上皇の院宣を得て新たな天皇（北朝）を擁立し、京に幕府を開く。', en: 'Ashikaga Takauji secures the retired Emperor Kōgon\'s authority, enthrones a new Northern Court emperor, and opens a shogunate in Kyoto.' },
      { jp: '後醍醐天皇は三種の神器を奉じて吉野へ潜幸。ここに朝廷は南北に分かれた。', en: 'Emperor Go-Daigo, bearing the Three Sacred Treasures, withdraws to Yoshino. The imperial court splits into North and South.' },
    ] },

  { id: 'shijonawate', jp: '四條畷の戦い', en: 'Battle of Shijōnawate', year: 1348, month: 1,
    battle: { campId: 'ashikaga', defCampId: 'nancho', fromProvinceId: 'yamashiro', toProvinceId: 'kawachi', generalId: 'ko_moronao', defGeneralId: 'kusunoki_masatsura', expectedWinner: 'atk', playerSide: 'def', atkTroops: 720, defTroops: 430 },
    condition: (st) => generalAlive(st, 'kusunoki_masatsura') && generalAlive(st, 'ko_moronao') && campAlive(st, 'ashikaga'),
    effect: (st) => { killGeneral(st, 'kusunoki_masatsura'); adjustLegitimacy(st, 'nancho', -10); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', 10); addPrestige(st, 'nancho', 20); },
    alt: { jp: '小楠公は師直の本陣を突き崩し、生きて河内へ帰った。吉野は歓声に沸く。', en: 'Masatsura smashes through Moronao’s headquarters and rides home alive. Yoshino erupts in joy.' },
    lines: [
      { jp: '正平三年（1348年）正月。高師直の大軍、河内四條畷にて楠木正行の軍を包囲する。', en: 'Shōhei 3 (1348), the first month. Kō no Moronao\'s vast army encircles Kusunoki Masatsura\'s force at Shijōnawate in Kawachi.' },
      { jp: '父の遺志を継いだ正行もまた、ここに討死。南朝は畿内の要を失う。', en: 'Masatsura, who took up his father\'s cause, falls here as well — the Southern Court loses its foothold in the capital region.' },
    ] },

  { id: 'kanno_no_jouran', jp: '観応の擾乱', en: 'Kannō Disturbance', year: 1350, month: 10,
    condition: (st) => generalAlive(st, 'ashikaga_tadayoshi') && st.generals.ashikaga_tadayoshi.camp === 'ashikaga' && campAlive(st, 'ashikaga') && !kannoAverted(st),
    effect: (st) => { splitCamp(st, 'ashikaga', ['ashikaga_takauji'], ['ashikaga_tadayoshi', 'ashikaga_tadafuyu', 'kira_sadaie', 'ishido_yori房', 'ishido_yorinaga', 'uesugi_yoshinori', 'suwa_yorishige'], { jp: '足利直義方', en: 'Tadayoshi’s Faction', court: 'nancho' }); },
    lines: [
      { jp: '観応元年（1350年）。将軍尊氏の執事・高師直と、政務を統べる弟・直義の対立が激化する。', en: 'Kannō 1 (1350). The rift widens between Shogun Takauji\'s steward Kō no Moronao and his brother Tadayoshi, who oversees civil affairs.' },
      { jp: 'ついに足利兄弟は袂を分かち、幕府そのものが分裂して相戦う内訌に突入した。', en: 'The Ashikaga brothers finally part ways — the shogunate itself splits and turns on itself.' },
    ] },

  { id: 'shohei_ittou', jp: '正平一統', en: 'Shōhei Unification (Temporary)', year: 1351, month: 11,
    condition: (st) => !!st.firedEvents.kanno_no_jouran,
    effect: (st) => { setCourtRel(st, 'ashikaga', 'hokucho', 0); adjustLegitimacy(st, 'nancho', 30); st.flags.shoheiTemp = st.turn; },
    lines: [
      { jp: '正平六年（1351年）。内訌に苦しむ足利尊氏は弟直義討伐のため、一時的に南朝へ帰順する。', en: 'Shōhei 6 (1351). Beleaguered by the internal strife, Ashikaga Takauji temporarily submits to the Southern Court to move against his brother.' },
      { jp: '北朝はいったん廃され、南朝による一統が成る。だが、この和睦は長くは続かない。', en: 'The Northern Court is briefly abolished and the realm nominally reunites under the South — though this peace will not last.' },
    ] },

  { id: 'chikugogawa', jp: '筑後川の戦い', en: 'Battle of Chikugo River', year: 1359, month: 8,
    battle: { campId: 'nancho', defCampId: 'otomo', defCampAlt: 'ashikaga', fromProvinceId: 'higo', toProvinceId: 'chikugo', generalId: 'kikuchi_takemitsu', defGeneralId: 'shoni_yorihisa', expectedWinner: 'atk', playerSide: 'atk', atkTroops: 640, defTroops: 560, capture: ['chikugo', 'chikuzen'] },
    condition: (st) => generalAlive(st, 'kaneyoshi_shinno') && generalAlive(st, 'kikuchi_takemitsu'),
    effect: (st) => { adjustLegitimacy(st, 'nancho', 15); setCourtRel(st, 'nancho', 'nancho', Math.min(100, courtRelValue(st, 'nancho', 'nancho') + 10)); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', -6); },
    alt: { jp: '筑後川の渡しで征西府の軍は押し戻された。九州の行方はなお定まらない。', en: 'The Western Expedition is thrown back at the Chikugo fords; Kyūshū’s fate stays undecided.' },
    lines: [
      { jp: '正平十四年（1359年）八月。大保原を中心とする筑後川流域で、懐良親王・菊池武光の南朝軍と少弐頼尚の北朝軍が激突する。', en: 'Shōhei 14 (1359), the eighth month. Along the Chikugo River at Ōhohara, the Southern army of Prince Kaneyoshi and Kikuchi Takemitsu clashes with Shōni Yorihisa.' },
      { jp: '双方に夥しい犠牲を出した大合戦は南朝方の勝利に終わり、征西府は九州制覇へ大きく前進した。', en: 'The immense battle costs both sides dearly, but a Southern victory carries the Western Command closer to mastery of Kyūshū.' },
    ] },

  { id: 'nancho_kyoto_recovery', jp: '南朝、京都を奪還す', en: 'The Southern Court Retakes Kyoto', year: 1361, month: 12,
    battle: { campId: 'nancho', defCampId: 'ashikaga', fromProvinceId: 'kawachi', toProvinceId: 'yamashiro', generalId: 'kusunoki_masanori', defGeneralId: 'ashikaga_yoshiakira', expectedWinner: 'atk', playerSide: 'atk', atkTroops: 560, defTroops: 460 },
    condition: (st) => campAlive(st, 'nancho') && generalAlive(st, 'kusunoki_masanori') && st.provinces.yamashiro.owner !== 'nancho',
    effect: (st) => { adjustLegitimacy(st, 'nancho', 18); adjustLegitimacy(st, 'hokucho', -10); },
    altEffect: (st) => { adjustLegitimacy(st, 'nancho', -4); },
    alt: { jp: '都への道は固く閉ざされていた。南朝の軍は山崎で兵を返す。', en: 'The road to the capital is barred, and the Southern army turns back at Yamazaki.' },
    lines: [
      { jp: '正平十六年（1361年）末。楠木正儀ら南朝軍は幕府方の隙を突き、ふたたび京都へ攻め入った。', en: 'At the end of Shōhei 16 (1361), Kusunoki Masanori and the Southern army exploit a shogunate weakness and enter Kyoto once more.' },
      { jp: '占領は長く続かなかったが、南朝がなお都を脅かす力を持つことを天下に示した。', en: 'The occupation is brief, yet it proves to the realm that the Southern Court can still threaten the capital.' },
    ] },

  { id: 'young_yoshimitsu', jp: '若き将軍・足利義満', en: 'The Young Shogun Ashikaga Yoshimitsu', year: 1368, month: 12,
    condition: (st) => generalAlive(st, 'ashikaga_yoshimitsu') && campAlive(st, 'ashikaga'),
    effect: (st) => { adjustLegitimacy(st, 'hokucho', 12); setCourtRel(st, 'ashikaga', 'hokucho', Math.min(100, courtRelValue(st, 'ashikaga', 'hokucho') + 12)); },
    lines: [
      { jp: '応安元年（1368年）。幼い足利義満が征夷大将軍に任ぜられ、細川頼之が管領としてこれを支える。', en: 'Ōan 1 (1368). The young Ashikaga Yoshimitsu is appointed shogun, supported by Hosokawa Yoriyuki as kanrei.' },
      { jp: '少年将軍のもと、幕府は有力守護を束ね、南北朝動乱を収める新たな時代へ歩み始めた。', en: 'Under the boy shogun, the bakufu begins binding the great shugo together and moving toward an end to the long civil war.' },
    ] },

  { id: 'oan_no_wayaku', jp: '応安の和約', en: 'Ōan Accord', year: 1370, month: 1,
    condition: (st) => courtRelValue(st, 'ashikaga', 'hokucho') >= 70 && courtRelValue(st, 'nancho', 'nancho') >= 60 && (st.turn - (st.flags.lastBattleTurn != null ? st.flags.lastBattleTurn : -100)) >= 8,
    effect: (st) => { st.flags.peaceTrackOpen = true; },
    lines: [
      { jp: '応安年間。長く続いた戦乱に双方が疲弊し、南北朝廷の間で和議への機運が高まる。', en: 'During the Ōan era, both courts, worn down by decades of war, move toward reconciliation.' },
      { jp: '大規模な合戦のないまま歳月が流れ、ついに合一への道が開かれた。', en: 'Years pass without a major clash, and the path to unification finally opens.' },
    ] },

  { id: 'kyushu_tandai_counterattack', jp: '九州探題の逆襲', en: 'The Kyūshū Tandai Strikes Back', year: 1370, month: 10,
    condition: (st) => generalAlive(st, 'imagawa_sadayo') && campAlive(st, 'ashikaga'),
    effect: (st) => { adjustLegitimacy(st, 'hokucho', 12); adjustLegitimacy(st, 'nancho', -8); },
    lines: [
      { jp: '応安年間。幕府は今川了俊を九州探題として西国へ送り、征西府への本格的な反攻を命じる。', en: 'During the Ōan era, the shogunate sends Imagawa Sadayo west as Kyūshū tandai and orders a full counteroffensive against the Southern command.' },
      { jp: '了俊は大内・大友・少弐らを糾合し、九州に築かれた南朝勢力圏を北から切り崩してゆく。', en: 'Sadayo rallies the Ōuchi, Ōtomo, Shōni, and other houses, dismantling the Southern sphere in Kyūshū from the north.' },
    ] },

  { id: 'koryaku_coup', jp: '康暦の政変', en: 'Kōryaku Coup', year: 1379, month: 4,
    condition: (st) => generalAlive(st, 'hosokawa_yoriyuki') && generalAlive(st, 'ashikaga_yoshimitsu'),
    effect: (st) => { const g = st.generals.hosokawa_yoriyuki; if (g) g.loyalty = Math.max(20, g.loyalty - 20); adjustLegitimacy(st, 'hokucho', 5); },
    lines: [
      { jp: '康暦元年（1379年）。斯波義将ら諸将が細川頼之の失脚を迫り、軍勢を率いて将軍邸を包囲する。', en: 'Kōryaku 1 (1379). Shiba Yoshimasa and other lords demand Hosokawa Yoriyuki’s removal and surround the shogun’s residence with troops.' },
      { jp: '成長した義満は要求を受け入れて頼之を退ける一方、守護勢力を巧みに操る独自政権への一歩を踏み出した。', en: 'Yoshimitsu accepts their demand and dismisses Yoriyuki, while taking a decisive step toward ruling the shugo through his own authority.' },
    ] },

  { id: 'nancho_last_resistance', jp: '南朝最後の抵抗', en: 'The Southern Court’s Last Resistance', year: 1386, month: 9,
    condition: (st) => campAlive(st, 'nancho') && !st.flags.courtsUnified,
    effect: (st) => { adjustLegitimacy(st, 'nancho', -8); st.flags.peaceTrackOpen = courtRelValue(st, 'nancho', 'nancho') >= 60; },
    lines: [
      { jp: '元中三年（1386年）。河内・大和の山々では、なお南朝を奉ずる武士たちが幕府軍への抵抗を続けていた。', en: 'Genchū 3 (1386). In the mountains of Kawachi and Yamato, warriors loyal to the Southern Court continue resisting the shogunate.' },
      { jp: 'しかし兵糧も援軍も尽きつつある。長い戦いは、武力ではなく和議による決着へ傾き始める。', en: 'But provisions and reinforcements are running out. The long struggle begins turning from armed resistance toward a negotiated end.' },
    ] },

  { id: 'meitoku_rebellion', jp: '明徳の乱', en: 'Meitoku Rebellion', year: 1391, month: 12,
    condition: (st) => generalAlive(st, 'ashikaga_yoshimitsu') && generalAlive(st, 'yamana_uikiyo'),
    effect: (st) => { killGeneral(st, 'yamana_uikiyo'); adjustLegitimacy(st, 'hokucho', 15); },
    lines: [
      { jp: '明徳二年（1391年）十二月。強大化した山名氏清らが挙兵し、将軍足利義満の軍と京都内野で激突する。', en: 'Meitoku 2 (1391), the twelfth month. The powerful Yamana Ujikiyo rises in arms and clashes with Shogun Yoshimitsu’s army at Uchino in Kyoto.' },
      { jp: '氏清は討死し、山名氏の勢力は削がれた。義満は有力守護を抑え、将軍権力を確固たるものとする。', en: 'Ujikiyo falls and Yamana power is cut down. Yoshimitsu subdues a mighty shugo house and firmly establishes shogunal authority.' },
    ] },

  { id: 'nanboku_gouitsu', jp: '南北朝合一', en: 'Unification of the Courts', year: 1392, month: 10,
    condition: (st) => !!st.flags.peaceTrackOpen,
    // checkEndings(step9で本実装)が読む共通フラグとして立てる。spec原文は直接 st.ending='tenka_taihei'
    // だが、エンディング確定は checkEndings に一本化する設計としたため、フラグ経由に変更した。
    effect: (st) => { st.flags.courtsUnified = true; },
    lines: [
      { jp: '明徳三年（1392年）十月。南朝の後亀山天皇、三種の神器を北朝の後小松天皇へ譲り渡す。', en: 'Meitoku 3 (1392), the tenth month. Emperor Go-Kameyama of the Southern Court hands the Three Sacred Treasures to Emperor Go-Komatsu of the North.' },
      { jp: '元弘の乱よりおよそ六十一年。ついに南北朝はひとつに合わさった。', en: 'Roughly sixty-one years after the Genkō War began, the Northern and Southern Courts are one at last.' },
    ] },
];

const BATTLEFIELD_ART_DEFS = {
  kasagiyama: 'assets/taihei/battlefields/kasagiyama.webp',
  akasaka_castle: 'assets/taihei/battlefields/akasaka_castle.webp',
  chihaya_castle: 'assets/taihei/battlefields/chihaya_castle.webp',
  rokuhara_fall: 'assets/taihei/battlefields/rokuhara_fall.webp',
  nitta_kanto_campaign: 'assets/taihei/battlefields/nitta_kanto_campaign.webp',
  kamakura_bakufu_fall: 'assets/taihei/battlefields/kamakura_bakufu_fall.webp',
};
const ACTION_ART_DEFS = {
  sekisho: { image: 'assets/taihei/actions/sekisho.webp', jp: '関所を築く', en: 'Checkpoint Complete', copy: '街道の往来を掌握し、旅人と荷駄から通行税を徴収する関所を整えた。', copyEn: 'A new checkpoint controls the highway and collects tolls from travelers and pack trains.' },
  shukuba: { image: 'assets/taihei/actions/shukuba.webp', jp: '宿場を開く', en: 'Post Town Established', copy: '旅人と早馬を迎える宿と厩を整え、国衆の移動を支える宿場を開いた。', copyEn: 'Inns and stables now receive travelers and couriers, speeding movement across the province.' },
  shoen: { image: 'assets/taihei/actions/shoen.webp', jp: '荘園を拓く', en: 'Estate Developed', copy: '水路と田畑を整え、領内の実りを安定して支える荘園を拓いた。', copyEn: 'New fields and irrigation secure a steadier harvest for the domain.' },
  jisha: { image: 'assets/taihei/actions/jisha.webp', jp: '寺社を興す', en: 'Temple and Shrine Restored', copy: '堂宇を修め、僧侶と民の祈りが集う寺社の境内を再び賑わせた。', copyEn: 'Restored halls once again draw monks, worshippers, and the loyalty of the people.' },
  ichi: { image: 'assets/taihei/actions/ichi.webp', jp: '市を開く', en: 'Market Opened', copy: '米・塩・布・器が行き交う市を開き、領内の商いに新たな活気をもたらした。', copyEn: 'Rice, salt, cloth, and pottery change hands in a market that invigorates local trade.' },
  minato: { image: 'assets/taihei/actions/minato.webp', jp: '港を整える', en: 'Port Developed', copy: '船着場と蔵を整え、沿岸を行き交う船と荷を迎える港を開いた。', copyEn: 'Wharves and warehouses now welcome coastal vessels and their cargo.' },
  yamajiro: { image: 'assets/taihei/actions/yamajiro.webp', jp: '山城を築く', en: 'Mountain Castle Raised', copy: '尾根を削り、堀と柵を巡らせ、険阻な地形を生かす山城を築いた。', copyEn: 'Terraces, ditches, and palisades turn the rugged ridge into a mountain stronghold.' },
  yakata: { image: 'assets/taihei/actions/yakata.webp', jp: '館を構える', en: 'Manor House Established', copy: '政務と兵の集結を担う館を構え、領国支配の新たな拠点とした。', copyEn: 'The new manor becomes a seat of government and a rallying point for local troops.' },
  josai: { image: 'assets/taihei/actions/josai.webp', jp: '城塞を完成する', en: 'Fortress Completed', copy: '幾重もの土塁・堀・柵で要衝を固め、敵を阻む堅牢な城塞を完成させた。', copyEn: 'Layered ramparts, ditches, and palisades secure the strategic crossing.' },
  'akutou-hire': { image: 'assets/taihei/actions/akutou-hire.webp', jp: '悪党を雇い入れる', en: 'Akutō Recruited', copy: '山野に通じた荒武者たちと密約を結び、表には出せぬ働きを託した。', copyEn: 'A secret pact binds hardened irregulars to deeds that cannot bear your name.' },
  'akutou-yogeki': { image: 'assets/taihei/actions/akutou-yogeki.webp', jp: '夜襲', en: 'Night Raid', copy: '夜陰と霧に紛れ、敵陣へ忍び寄る悪党たちが一斉に襲いかかった。', copyEn: 'Under cover of darkness and mist, the irregulars descend upon the enemy camp.' },
  'akutou-housen': { image: 'assets/taihei/actions/akutou-housen.webp', jp: '放火', en: 'Arson', copy: '闇に乗じて敵の蔵へ火を放ち、備蓄と領内の生産に打撃を与えた。', copyEn: 'Flames consume enemy stores, damaging both reserves and local production.' },
  'akutou-ryakudatsu': { image: 'assets/taihei/actions/akutou-ryakudatsu.webp', jp: '略奪', en: 'Pillage', copy: '敵の蔵を破り、米俵と財貨を奪って自陣営へ持ち帰った。', copyEn: 'Rice bales and coin are carried from the enemy storehouse into your coffers.' },
  'akutou-jomonhakai': { image: 'assets/taihei/actions/akutou-jomonhakai.webp', jp: '城門破壊', en: 'Gate Break', copy: '守兵の目をかいくぐり、敵城の門扉と蝶番を密かに破壊した。', copyEn: 'The raiders evade the watch and secretly cripple the enemy gate and hinges.' },
};
const SCENARIO_ART_DEFS = Object.fromEntries(SCENARIOS.map((s) => [s.id, `assets/taihei/scenarios/${s.id}.webp`]));
const COURT_ACTION_ART_DEFS = {
  kani: 'assets/taihei/court-actions/court_petition_rank.webp',
  onsho: 'assets/taihei/court-actions/court_petition_reward.webp',
  tobatsurei: 'assets/taihei/court-actions/court_punitive_decree.webp',
};
const EVENT_ART_DEFS = Object.fromEntries(TIMELINE_EVENTS.map((ev) => [ev.id, `assets/taihei/events/${ev.id}.webp`]));
const SCENARIO_CAMP_LABELS = {
  genko: {
    ashikaga: { jp: '鎌倉幕府・足利方', en: 'Kamakura Shogunate / Ashikaga' },
    nancho: { jp: '後醍醐・倒幕方', en: 'Go-Daigo Loyalists' },
  },
  kenmu: {
    ashikaga: { jp: '足利方', en: 'Ashikaga' },
    nancho: { jp: '建武政権・朝廷方', en: 'Kenmu Government' },
  },
};
function factionInfo(id, scenarioId) {
  const scenarioLabel = SCENARIO_CAMP_LABELS[scenarioId] && SCENARIO_CAMP_LABELS[scenarioId][id];
  if (scenarioLabel && CAMPS[id]) return Object.assign({}, CAMPS[id], scenarioLabel);
  if (CAMPS[id]) return CAMPS[id];
  const h = CHIHOU_HOUSES.concat(SHUGO_HOUSES).find((x) => x.id === id);
  return h ? { id: h.id, jp: h.jp, en: h.en, color: h.color } : { id, jp: id, en: id, color: '#94a3b8' };
}
const GENKO_OPENING = {
  jp: [
    '元弘元年（1331年）。',
    '後醍醐天皇は鎌倉幕府の打倒を志し、笠置山にて挙兵する。',
    '楠木正成は赤坂・千早にて僅かな兵をもって幕府の大軍を翻弄し、',
    '悪党と呼ばれた者たちが各地で蜂起した。',
    '',
    '幕府は揺らぎ、やがて足利尊氏・新田義貞の離反によって滅ぶ。',
    '',
    'だが、勝者たちの間に平穏は訪れない。',
    '恩賞を求める武士。朝廷の権威に群がる者。',
    '忠義と欲望が入り乱れるこの時代、',
    'あなたはどの陣営として、六十一年におよぶ争乱を生き抜くか。',
  ],
  en: [
    'Genkō 1 (1331 CE).',
    'Emperor Go-Daigo raises his banner against the Kamakura Shogunate at Kasagi.',
    'Kusunoki Masashige, with a handful of men at Akasaka and Chihaya,',
    'holds off the shogunate\'s vast armies, and akutō rebels rise across the land.',
    '',
    'The shogunate crumbles, sealed by the defections of Ashikaga Takauji and Nitta Yoshisada.',
    '',
    'But there is no peace among the victors.',
    'Warriors demand their due. Courtiers vie for the throne\'s favor.',
    'In an age where loyalty and ambition intertwine,',
    'which banner will you carry through sixty-one years of strife?',
  ],
};
const KENMU_OPENING = {
  jp: [
    '建武元年（1334年）。',
    '鎌倉幕府は滅び、後醍醐天皇の新政が始まった。',
    'しかし公家を重んじる恩賞と急進的な改革は、武士の不満を募らせていく。',
    '',
    '足利尊氏の胸中には、武家による新たな政権への志が芽生えていた。',
    'やがて中先代の乱、尊氏の離反、そして湊川の決戦が訪れる。',
    '建武政権を守るか、新たな幕府を築くか。天下の分岐点に立て。',
  ],
  en: [
    'Kenmu 1 (1334 CE).',
    'The Kamakura Shogunate has fallen and Emperor Go-Daigo’s new government has begun.',
    'Yet court-centered rewards and sweeping reforms deepen the warriors’ resentment.',
    '',
    'Ashikaga Takauji is already imagining a new government ruled by warriors.',
    'The Nakasendai Rebellion, Takauji’s break, and Minatogawa lie ahead.',
    'Defend Kenmu or forge a new shogunate at this turning point of the realm.',
  ],
};
const NANBOKU_OPENING = {
  jp: [
    '暦応元年／延元三年（1338年）。',
    '足利尊氏は征夷大将軍となり、京都に室町幕府を開いた。',
    '後醍醐天皇は吉野に朝廷を構え、二つの王権が並び立つ。',
    '',
    '北畠親房ら南朝の柱は各地へ檄を飛ばし、抗争は全国へ広がった。',
    '朝廷の正統か、武家の秩序か。分裂した天下の行方を決めよ。',
  ],
  en: [
    'Ryakuō 1 / Engen 3 (1338 CE).',
    'Ashikaga Takauji becomes shogun and establishes the Muromachi government in Kyoto.',
    'Emperor Go-Daigo holds court at Yoshino, leaving two rival sovereigns.',
    '',
    'Kitabatake Chikafusa and the Southern loyalists call the provinces to arms.',
    'Choose between imperial legitimacy and warrior order in a divided realm.',
  ],
};
/* 'kanno'シナリオ用の史実イントロ（spec 2.3節Should要件）。GENKO_OPENINGと同じ表示尺で、
 * 観応元年(1350年)時点の情勢――幕府は既に成立済みで、高師直と足利直義の内訌が起点――を示す。 */
const KANNO_OPENING = {
  jp: [
    '観応元年（1350年）。',
    '室町幕府は既に諸国を治めるに至ったが、その内側で亀裂が走っていた。',
    '将軍・足利尊氏の執事、高師直の専横と、',
    '政務を統べる弟・足利直義との対立は、もはや修復し難い。',
    '',
    '南朝はいまだ吉野に拠り、この内訌に乗じて勢力回復を窺う。',
    '',
    'この内紛は諸国の勢力を巻き込み、足利政権の行く末を左右する。',
    'あなたはどの陣営として、観応の擾乱を乗り切るか。',
  ],
  en: [
    'Kannō 1 (1350 CE).',
    'The Muromachi Shogunate now rules most of the land, but a rift is opening within it.',
    'The high-handed rule of Shogun Ashikaga Takauji\'s steward, Kō no Moronao,',
    'has brought him into open conflict with the Shogun\'s own brother Tadayoshi, who governs civil affairs.',
    '',
    'The Southern Court, still holding out at Yoshino, watches for its chance to strike.',
    '',
    'The feud draws in the provinces and will decide the Ashikaga regime\'s fate.',
    'Which banner will you carry through the Kannō Disturbance?',
  ],
};
const YOSHIMITSU_OPENING = {
  jp: [
    '永和四年／天授四年（1378年）。',
    '若き将軍・足利義満は花の御所を営み、幕府の威勢を高めていた。',
    '細川・今川ら有力守護を統御し、北朝方は着実に諸国を掌握する。',
    '',
    '吉野の南朝はなお抵抗を続けるが、その勢力は次第に細っていた。',
    '統一へ進む幕府に従うか、南朝最後の反攻に賭けるか。',
  ],
  en: [
    'Eiwa 4 / Tenju 4 (1378 CE).',
    'The young shogun Ashikaga Yoshimitsu raises the Palace of Flowers and the shogunate’s prestige.',
    'By mastering the Hosokawa, Imagawa, and other great shugo, the Northern Court expands its grip.',
    '',
    'The Southern Court still resists from Yoshino, but its strength is ebbing.',
    'Join the march toward union or stake everything on one last Southern resurgence.',
  ],
};
const GENCHU_ITTO_OPENING = {
  jp: [
    '明徳三年／元中九年（1392年）九月。',
    '六十余年にわたった二つの朝廷の争いは、ついに終局へ近づいた。',
    '足利義満の仲介により、後亀山天皇は京都への帰還を決意する。',
    '',
    '残るは三種の神器を後小松天皇へ譲り渡す、その一事。',
    '最後の一か月を進め、南北朝合体の瞬間を見届けよ。',
  ],
  en: [
    'Meitoku 3 / Genchū 9, ninth month (1392 CE).',
    'After more than sixty years, the conflict between the two courts nears its end.',
    'Through Yoshimitsu’s mediation, Emperor Go-Kameyama resolves to return to Kyoto.',
    '',
    'Only the transfer of the Three Sacred Treasures to Emperor Go-Komatsu remains.',
    'Advance the final month and witness the union of the courts.',
  ],
};
const SCENARIO_OPENINGS = {
  genko: GENKO_OPENING,
  kenmu: KENMU_OPENING,
  nanboku: NANBOKU_OPENING,
  kanno: KANNO_OPENING,
  yoshimitsu: YOSHIMITSU_OPENING,
  genchu_itto: GENCHU_ITTO_OPENING,
};
const ENDING_TEXTS = {
  kenmu_success: {
    title: { jp: '建武の新政成功', en: 'The Kenmu Restoration Endures' },
    body: [
      { jp: '足利尊氏はついに弓を引かず、恩賞を求める武士たちの不満は朝廷の内側で吸収された。', en: 'Ashikaga Takauji never turned his bow against the throne; the warriors\' grievances over rewards were absorbed from within the court itself.' },
      { jp: '公家一統の政は武家の離反を招くことなく続き、南北朝という分裂そのものが歴史から姿を消した。', en: 'The nobility-led restoration continued without a warrior rebellion — the very split into Northern and Southern Courts never came to pass.' },
    ],
  },
  shinbakufu: {
    title: { jp: '新幕府樹立', en: 'A New Shogunate Is Founded' },
    body: [
      { jp: '観応の擾乱の混乱を乗り越えた足利家は、揺らぐことなく武家政権としての地歩を固めた。', en: 'Having weathered the chaos of the Kannō Disturbance, the Ashikaga house cemented its place as the ruling warrior government.' },
      { jp: '南朝はもはや朝廷としての実を失い、吉野の山中に残るのみとなった。武家の世が確立する。', en: 'The Southern Court, stripped of any real power, survives only in the mountains of Yoshino. The age of the warrior state is confirmed.' },
    ],
  },
  nancho_unification: {
    title: { jp: '南朝統一', en: 'The Southern Court Prevails' },
    body: [
      { jp: '北朝を奉じた勢力は次々と瓦解し、{nanchoEmperor}の正統は日本全土にその威光を取り戻した。', en: 'The forces upholding the Northern Court crumbled one after another, and {nanchoEmperorEn}\'s line reclaimed its authority across the realm.' },
      { jp: '忠義に厚い将たちが守り抜いた南朝の正統性は、ついに天下を統べる力となった。', en: 'The legitimacy the loyalist generals fought so hard to protect finally became the power that ruled the realm.' },
    ],
  },
  hokucho_unification: {
    title: { jp: '北朝統一', en: 'The Northern Court Prevails' },
    body: [
      { jp: '南朝の旗を掲げた者たちは各地で力尽き、{hokuchoEmperor}を戴く北朝がついに天下に号令する。', en: 'Those who carried the Southern Court\'s banner were worn down one region at a time, and the Northern Court, upholding {hokuchoEmperorEn}, at last commands the realm.' },
      { jp: '恩賞と実力によって武士を束ねた足利家の政略は、ここに天下泰平をもたらす結実を見た。', en: 'The Ashikaga house\'s strategy of binding warriors through reward and strength finally bore fruit in a realm at peace.' },
    ],
  },
  tenka_taihei: {
    title: { jp: '天下泰平（南北朝合一）', en: 'Peace at Last (Unification of the Courts)' },
    body: [
      { jp: '明徳三年、南朝の後亀山天皇は三種の神器を北朝の後小松天皇へ譲り、六十一年の分裂に幕が下りた。', en: 'In Meitoku 3 (1392), Emperor Go-Kameyama of the Southern Court hands the Three Sacred Treasures to Emperor Go-Komatsu of the North, closing sixty-one years of division.' },
      { jp: '大規模な衝突を経ずして迎えたこの合一は、太平記の世に最も穏やかな結末をもたらした。', en: 'Reached without a final great clash, this unification brings the gentlest possible close to the age of the Taiheiki.' },
    ],
  },
  zenkoku_toitsu: {
    title: { jp: '全国統一', en: 'Military Unification of the Realm' },
    body: [
      { jp: 'いずれの朝廷の正統性でもなく、ただ軍事力のみによってこの国はひとつにまとめ上げられた。', en: 'Not by the legitimacy of either court, but by military force alone, the realm has been forged into one.' },
      { jp: '忠義も官位も、最後にはこの一勢力の武威の前に膝を屈した。', en: 'In the end, loyalty and court rank alike bowed before this single power\'s might.' },
    ],
  },
};

/* シナリオごとの国の初期領有と、選べる勢力（国を持つ家だけ。旧版は領国ゼロの家も選べた） */
function ownerSeedFor(scenario) {
  if (scenario.lateState) return lateOwnerSeed(scenario.id);
  return scenario.id === 'genko' ? GENKO_PROVINCE_OWNER_SEED : PROVINCE_OWNER_SEED;
}
function playableCamps(scenarioId) {
  const scenario = SCENARIOS.find((x) => x.id === scenarioId) || SCENARIOS[0];
  const count = {};
  for (const owner of Object.values(ownerSeedFor(scenario))) count[owner] = (count[owner] || 0) + 1;
  return ['nancho', 'ashikaga'].concat(CHIHOU_HOUSES.map((h) => h.id), scenario.lateState ? SHUGO_HOUSES.map((h) => h.id) : [])
    .filter((id) => count[id]).map((id) => Object.assign({}, factionInfo(id, scenarioId), { provinces: count[id], major: id === 'nancho' || id === 'ashikaga' }));
}

/* 皇位の継承（年は践祚の年）。generalId は武将として登場する帝 */
const SUCCESSION = {
  nancho: [
    { from: 1318, jp: '後醍醐天皇', en: 'Emperor Go-Daigo', generalId: 'godaigo' }, { from: 1339, jp: '後村上天皇', en: 'Emperor Go-Murakami', generalId: 'gomurakami' },
    { from: 1368, jp: '長慶天皇', en: 'Emperor Chōkei', generalId: 'chokei' }, { from: 1383, jp: '後亀山天皇', en: 'Emperor Go-Kameyama', generalId: 'gokameyama' },
  ],
  hokucho: [
    { from: 1336, jp: '光明天皇', en: 'Emperor Kōmyō' }, { from: 1348, jp: '崇光天皇', en: 'Emperor Sukō' }, { from: 1352, jp: '後光厳天皇', en: 'Emperor Go-Kōgon' },
    { from: 1371, jp: '後円融天皇', en: 'Emperor Go-En’yū' }, { from: 1382, jp: '後小松天皇', en: 'Emperor Go-Komatsu' },
  ],
};
/* 当主の継承順。ここに無い家は、家中で最も統率の高い武将が当主になる。当主は寝返らない */
const LEADER_LINE = {
  ashikaga: ['ashikaga_takauji', 'ashikaga_yoshiakira', 'ashikaga_yoshimitsu'], nancho: ['godaigo', 'gomurakami', 'chokei', 'gokameyama'], hojo: ['hojo_takatoki', 'hojo_yasuie', 'hojo_tokiyuki'],
  ouchi: ['ouchi_hiroyo', 'ouchi_yoshihiro'], shimazu: ['shimazu_sadahisa', 'shimazu_ujihisa', 'shimazu_korehisa'], date: ['date_yukitomo', 'date_muneto', 'date_masamune_1'], soma: ['soma_shigetane', 'soma_tanetomo'],
  ogasawara: ['ogasawara_sadamune', 'ogasawara_masamune', 'ogasawara_nagayori'], hatakeyama: ['hatakeyama_takamasa', 'hatakeyama_kunikiyo', 'hatakeyama_yoshifuka', 'hatakeyama_motokuni'], kyogoku: ['kyogoku_takahide', 'kyogoku_takauji'],
  momonoi: ['momonoi_tadatsune', 'momonoi_naonobu'], shiba: ['shiba_ie長', 'shiba_ujitsune', 'shiba_yoshimasa'], hosokawa: ['hosokawa_akiuji', 'hosokawa_yoriharu', 'hosokawa_yoriyuki', 'hosokawa_mitsumoto'], yamana: ['yamana_tokiuji', 'yamana_moroyoshi', 'yamana_uikiyo'],
  akamatsu: ['akamatsu_enshin', 'akamatsu_norisuke', 'akamatsu_mitsusuke'], toki: ['toki_yoritou', 'toki_yoriyasu'], imagawa: ['imagawa_norikuni', 'imagawa_noriuji', 'imagawa_sadayo'], kanto: ['ashikaga_motouji', 'uesugi_noriaki', 'uesugi_yoshinori', 'uesugi_norimasa'], otomo: ['otomo_ujiyasu', 'otomo_ujitoki', 'shoni_tsunesuke'],
};

/* 国々の出来事（プレイヤーの領国で起き、選んで対処する） */
const LOCAL_EVENTS = [
  { id: 'poor_harvest', jp: '凶作', en: 'Poor Harvest', months: [8, 9, 10], text: { jp: '{p}で稲が実らず、民が飢えている。', en: 'The rice has failed in {p} and the people go hungry.' },
    choices: [{ jp: '蔵を開いて施す', en: 'Open the stores', cost: 90, eff: { order: 14, prestige: 3 } }, { jp: '年貢を免じる', en: 'Remit the tax', eff: { penalty: [0.4, 4], order: 4 } }, { jp: '取り立てを続ける', en: 'Keep collecting', eff: { order: -18 } }] },
  { id: 'merchant', jp: '堺の商人', en: 'Merchants of Sakai', text: { jp: '諸国を巡る商人が{p}を訪れ、商いの許しを求めている。', en: 'Travelling merchants ask leave to trade in {p}.' },
    choices: [{ jp: '座の特権を与える', en: 'Grant guild rights', eff: { dev: 9, order: -4 } }, { jp: '礼銭を受け取る', en: 'Take their gift', eff: { gold: 110 } }] },
  { id: 'monks', jp: '寺社の強訴', en: 'A Shrine Protest', text: { jp: '{p}の寺社が神輿を担ぎ出し、寺領の安堵を迫っている。', en: 'Monks of {p} march with sacred palanquins, demanding their estates.' },
    choices: [{ jp: '寺領を安堵する', en: 'Confirm the estates', eff: { penalty: [0.75, 6], order: 12, prestige: 4 } }, { jp: '兵で追い払う', en: 'Drive them off', eff: { garrisonPct: -0.08, order: -10, prestige: -4 } }] },
  { id: 'ronin', jp: '牢人の売り込み', en: 'Masterless Warriors', text: { jp: '主を失った武者たちが{p}に集まり、召し抱えを願い出た。', en: 'Masterless warriors gather in {p}, seeking service.' },
    choices: [{ jp: '召し抱える', en: 'Hire them', cost: 70, eff: { garrison: 110, order: -3 } }, { jp: '断る', en: 'Turn them away', eff: { order: -2 } }] },
  { id: 'plague', jp: '疫病', en: 'Epidemic', months: [5, 6, 7, 8], text: { jp: '{p}に疫病が広がり、陣中でも倒れる者が出ている。', en: 'Sickness spreads through {p}, and soldiers are falling ill.' },
    choices: [{ jp: '医僧を招いて祈祷する', en: 'Summon healers', cost: 70, eff: { order: 6, garrisonPct: -0.04 } }, { jp: '里を閉ざす', en: 'Seal the villages', eff: { garrisonPct: -0.12, dev: -4 } }] },
  { id: 'dengaku', jp: '田楽の流行', en: 'Dengaku Craze', text: { jp: '{p}では田楽が大流行し、武士までもが昼夜を忘れて舞い興じている。', en: 'Dengaku dancing sweeps {p}; even the warriors dance day and night.' },
    choices: [{ jp: '一座を招いて興行する', en: 'Host a performance', cost: 50, eff: { order: 10, loyalty: 3 } }, { jp: '禁じて鍛錬に励ませる', en: 'Ban it and drill', eff: { train: 10, order: -5 } }] },
  { id: 'border', jp: '境目の争い', en: 'Boundary Dispute', text: { jp: '{p}で地侍どうしが水利をめぐって争い、裁きを求めている。', en: 'Local samurai of {p} quarrel over water rights and seek judgement.' },
    choices: [{ jp: '自ら裁く', en: 'Judge it in person', eff: { order: 8, prestige: 2 } }, { jp: '強い側につく', en: 'Back the stronger', eff: { garrison: 60, order: -9 } }] },
];

/* 失敗理由の日本語（旧版は insufficient_gold などの内部コードがそのまま画面に出ていた） */
const REASON_TEXT = {
  invalid_camp_or_court: ['朝廷か勢力の指定が正しくありません', 'Invalid court or faction'], court_inactive: ['この朝廷はまだ立っていません', 'This court is not active'], already_acted_this_turn: ['この朝廷への働きかけは、ひと月に一度だけです', 'Only one petition per court each month'],
  unknown_action: ['できない命令です', 'Unknown order'], max_rank: ['これ以上の官位はありません', 'Already at the highest rank'], insufficient_gold: ['銭が足りません', 'Not enough gold'], invalid_general: ['武将を選べません', 'Invalid general'],
  insufficient_court_rel: ['朝廷との関係が足りません', 'Court relations are too low'], requirements_not_met: ['討伐令には、関係60以上と正統性50以上が要ります', 'Needs relations 60+ and legitimacy 50+'], invalid_target: ['相手を選べません', 'Invalid target'],
  invalid_camp: ['勢力の指定が正しくありません', 'Invalid faction'], invalid_command_or_camp: ['できない命令です', 'Invalid order'], no_akutou_or_cooldown: ['動かせる悪党がいません', 'No akutō are ready'], invalid_province_or_facility: ['国か施設の指定が正しくありません', 'Invalid province or facility'],
  not_owner: ['自分の領国ではありません', 'Not your province'], already_built: ['すでに建っています', 'Already built'], no_slot: ['施設は1国に2つまでです', 'Two facilities per province at most'], not_coastal: ['港は海に面した国にしか造れません', 'Ports need a coast'],
  no_ap: ['今月の采配を使い切りました', 'No commands left this month'], maxed: ['これ以上は上がりません', 'Already at the maximum'], pool_full: ['悪党はこれ以上雇えません', 'No room for more akutō'], not_adjacent: ['隣り合った国ではありません', 'Not adjacent'], not_connected: ['領国がつながっていません', 'Your provinces are not connected'],
  too_few: ['兵が足りません', 'Not enough troops'], friendly: ['味方の国です', 'That province is friendly'], refused: ['申し入れは断られました', 'The offer was refused'], at_cap: ['兵の上限に達しています', 'The garrison is full'], cooldown: ['しばらく間を置く必要があります', 'You must wait a while'],
  same_court: ['すでに同じ朝廷に仕えています', 'Already serving this court'], leader: ['当主は動かせません', 'The head of a house cannot be turned'], fief_full: ['この国にはもう知行地がありません', 'No fiefs left here'], hostile_courts: ['敵対する朝廷に仕える家とは結べません', 'You serve rival courts'], relation_low: ['まだ相手の信用が足りません（友好40以上）', 'Relations must reach 40'], no_general: ['率いる武将がいません', 'No general to lead'], cannot: ['いまはできません', 'Not possible now'],
};
function reasonText(code, lang) { const r = REASON_TEXT[code]; return r ? r[lang === 'en' ? 1 : 0] : (lang === 'en' ? 'Not possible now' : 'いまはできません'); }

/* ---- 名将録（周回をまたいで残る収集） ----
 * 名将を大将にして勝つ、または名将の率いる軍に勝つと録に載る。
 * 史実の合戦に勝った数で、次に始めるとき招ける「客将」の人数が増える。 */
const MEISHO = ['kusunoki_masashige', 'kitabatake_akiie', 'ashikaga_takauji', 'nitta_yoshisada', 'ko_moronao', 'kusunoki_masatsura', 'kusunoki_masanori', 'kikuchi_takemitsu', 'ashikaga_yoshimitsu', 'imagawa_sadayo',
  'wada_masataka', 'kusunoki_masasue', 'nagasaki_takashige', 'hojo_tokiyuki', 'akamatsu_enshin', 'hosokawa_kiyouji', 'hosokawa_yoriyuki', 'utsunomiya_kimitsuna', 'momonoi_tadatsune', 'ko_moroyasu',
  'ashikaga_tadafuyu', 'nanbu_masanaga', 'shiba_takatsune', 'shiba_yoshimasa', 'hatakeyama_kunikiyo', 'ogasawara_sadamune', 'kikuchi_taketoshi', 'ouchi_hiroyo', 'ouchi_yoshihiro', 'kyogoku_takauji'];
const GUEST_AT = [1, 4, 8]; // 史実の合戦の勝ち数 → 客将の人数

/* ---- 計略 ---- 出陣や守りのときに一つ選ぶ。手で指揮する合戦では、選んだ計略を一度だけ采配なしで使える */
const PLANS = {
  fire: { jp: '火矢の計', en: 'Fire Arrows', cost: 60, note: { jp: '城や砦に強い。梅雨は湿って弱まる', en: 'Best against forts; weak in the rains' } },
  kagyu: { jp: '火牛の計', en: 'Fire Oxen', cost: 100, note: { jp: '角に松明を付けた牛を放つ。山国で強い', en: 'Oxen with torches on their horns; best in mountains' } },
  youchi: { jp: '夜討ちの計', en: 'Night Raid', cost: 70, note: { jp: '寝込みを襲う。兵が少ないほど効く', en: 'Strike the camp by night; best when outnumbered' } },
  mizu: { jp: '水攻めの計', en: 'Flood', cost: 80, note: { jp: '堰を切る。平地と梅雨に強い', en: 'Break the dam; best on plains and in the rains' } },
  rakuseki: { jp: '落石の計', en: 'Rockfall', cost: 50, def: true, note: { jp: '守りのときだけ。山国と城で強い', en: 'Defence only; best in mountains and forts' } },
};
/* 名将の固有技。fx の中身は battle.js の useSkill() */
const HERO_SKILLS = {
  kusunoki_masashige: ['千早の奇略', 'Wiles of Chihaya', 'ambush'], kitabatake_akiie: ['奥州疾風', 'Gale of Ōshū', 'storm'], ashikaga_takauji: ['天下の器', 'Born to Rule', 'mend'], nitta_yoshisada: ['稲村ヶ崎', 'Inamuragasaki', 'storm'], ko_moronao: ['婆娑羅の猛攻', 'Basara Onslaught', 'storm'],
  kusunoki_masatsura: ['四條畷の誓い', 'Oath of Shijōnawate', 'storm'], kusunoki_masanori: ['三代の智略', 'Third-Generation Cunning', 'ambush'], kikuchi_takemitsu: ['筑後川突破', 'Chikugo Breakthrough', 'storm'], ashikaga_yoshimitsu: ['花の御所の威', 'Majesty of the Flower Palace', 'awe'], imagawa_sadayo: ['探題の調略', 'The Tandai’s Scheme', 'awe'],
  wada_masataka: ['金剛の伏兵', 'Kongō Ambush', 'ambush'], kusunoki_masasue: ['七生の誓い', 'Seven Lives', 'wall'], nagasaki_takashige: ['鎌倉最後の太刀', 'Last Blade of Kamakura', 'storm'], hojo_tokiyuki: ['中先代の旗', 'Nakasendai Banner', 'mend'], akamatsu_enshin: ['白旗城の守り', 'Shirahata Stand', 'wall'],
  hosokawa_kiyouji: ['讃岐の荒武者', 'Wild Warrior of Sanuki', 'storm'], hosokawa_yoriyuki: ['管領の采配', 'The Kanrei’s Command', 'wall'], utsunomiya_kimitsuna: ['坂東一の弓取り', 'First Bow of Bandō', 'volley'], momonoi_tadatsune: ['越中の剛槍', 'Spear of Etchū', 'storm'], ko_moroyasu: ['石川河原の矢衾', 'Ishikawa Arrow Wall', 'volley'],
  ashikaga_tadafuyu: ['鎮西の旗風', 'Banner of the West', 'mend'], nanbu_masanaga: ['南部騎馬', 'Nanbu Riders', 'storm'], shiba_takatsune: ['越前の堅陣', 'Echizen Bulwark', 'wall'], shiba_yoshimasa: ['管領の威光', 'Prestige of the Kanrei', 'awe'], hatakeyama_kunikiyo: ['関東執事の策', 'Kantō Stratagem', 'ambush'],
  ogasawara_sadamune: ['小笠原流弓術', 'Ogasawara Archery', 'volley'], kikuchi_taketoshi: ['多々良浜の突撃', 'Tatarahama Charge', 'storm'], ouchi_hiroyo: ['周防の大船団', 'Great Fleet of Suō', 'mend'], ouchi_yoshihiro: ['西国の大将', 'Lord of the West', 'storm'], kyogoku_takauji: ['佐々木の婆娑羅', 'Sasaki Flamboyance', 'awe'],
};
const SKILL_FX = { storm: { jp: '突撃の勢いと士気 +10', en: 'Charge, +10 morale' }, ambush: { jp: '近くの敵3隊に伏兵', en: 'Ambush 3 nearby units' }, awe: { jp: '敵全隊の士気 −14', en: 'All foes −14 morale' }, volley: { jp: '近くの敵すべてに矢の雨', en: 'Arrows on every nearby foe' }, mend: { jp: '味方全隊の兵を立て直す', en: 'Rally stragglers back' }, wall: { jp: '堅陣と士気 +12', en: 'Hold fast, +12 morale' } };
const TRAITS = { mou: { jp: '猛将', en: 'Fierce', note: { jp: '突撃がいっそう強い', en: 'Stronger charges' } }, chi: { jp: '智将', en: 'Cunning', note: { jp: '計略がいっそう効く', en: 'Stronger stratagems' } }, ryo: { jp: '良将', en: 'Steady', note: { jp: '鼓舞がいっそう効く', en: 'Stronger rallies' } }, umi: { jp: '海将', en: 'Seafarer', note: { jp: '水攻めがいっそう効く', en: 'Stronger floods' } } };
/* 短編（ひと勝負）: 決めた月数のうちに、決めた数の国を治めれば勝ち */
const SHORT = {
  turns: 24,
  // 家ごとの目標（scripts/gen-taihei-short-goals.mjs で測った値）
  goals: {"genko:nancho":29,"genko:ashikaga":22,"genko:ouchi":6,"genko:shimazu":4,"genko:date":4,"genko:soma":5,"genko:ogasawara":5,"genko:hatakeyama":4,"genko:kyogoku":7,"genko:momonoi":4,"genko:shiba":11,"kenmu:nancho":25,"kenmu:ashikaga":21,"kenmu:ouchi":8,"kenmu:shimazu":3,"kenmu:date":5,"kenmu:soma":7,"kenmu:ogasawara":4,"kenmu:hatakeyama":4,"kenmu:kyogoku":9,"kenmu:momonoi":4,"kenmu:shiba":11,"nanboku:nancho":28,"nanboku:ashikaga":12,"nanboku:ouchi":4,"nanboku:shimazu":3,"nanboku:date":2,"nanboku:soma":3,"nanboku:ogasawara":3,"nanboku:hatakeyama":3,"nanboku:kyogoku":5,"nanboku:momonoi":2,"nanboku:shiba":4,"nanboku:hosokawa":6,"nanboku:yamana":3,"nanboku:akamatsu":3,"nanboku:toki":5,"nanboku:imagawa":2,"nanboku:kanto":8,"nanboku:otomo":7,"kanno:nancho":16,"kanno:ashikaga":15,"kanno:ouchi":3,"kanno:shimazu":4,"kanno:date":2,"kanno:soma":3,"kanno:ogasawara":3,"kanno:hatakeyama":3,"kanno:kyogoku":6,"kanno:momonoi":3,"kanno:shiba":4,"kanno:hosokawa":5,"kanno:yamana":4,"kanno:akamatsu":4,"kanno:toki":5,"kanno:imagawa":3,"kanno:kanto":11,"kanno:otomo":7,"yoshimitsu:nancho":14,"yoshimitsu:ashikaga":9,"yoshimitsu:ouchi":4,"yoshimitsu:shimazu":4,"yoshimitsu:date":2,"yoshimitsu:soma":2,"yoshimitsu:ogasawara":2,"yoshimitsu:hatakeyama":3,"yoshimitsu:kyogoku":6,"yoshimitsu:momonoi":2,"yoshimitsu:shiba":4,"yoshimitsu:hosokawa":8,"yoshimitsu:yamana":8,"yoshimitsu:akamatsu":3,"yoshimitsu:toki":5,"yoshimitsu:imagawa":6,"yoshimitsu:kanto":11,"yoshimitsu:otomo":3,"genchu_itto:nancho":6,"genchu_itto:ashikaga":11,"genchu_itto:ouchi":5,"genchu_itto:shimazu":4,"genchu_itto:date":2,"genchu_itto:soma":2,"genchu_itto:ogasawara":2,"genchu_itto:hatakeyama":5,"genchu_itto:kyogoku":5,"genchu_itto:momonoi":2,"genchu_itto:shiba":3,"genchu_itto:hosokawa":7,"genchu_itto:yamana":4,"genchu_itto:akamatsu":3,"genchu_itto:toki":4,"genchu_itto:imagawa":6,"genchu_itto:kanto":11,"genchu_itto:otomo":2},
};
Object.assign(ENDING_TEXTS, {
  short_win: { title: { jp: 'ひと勝負、見事に制す', en: 'The Wager Is Won' }, body: [{ jp: '約した月のうちに、望んだ国々を手に収めた。家の名は諸国に鳴りひびく。', en: 'Within the months agreed, the lands you sought are yours, and your name rings through the provinces.' }] },
  short_end: { title: { jp: '約束の月は満ちて', en: 'The Appointed Month' }, body: [{ jp: '望んだ国の数には届かなかった。それでも家は残り、次の機をうかがう。', en: 'The goal lay out of reach. Yet the house endures and waits for its next chance.' }] },
});
