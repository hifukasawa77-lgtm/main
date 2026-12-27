/* 源平争乱記 — 歴史絵巻15本の場面割り。1本 = 6秒×5場面（genpei.html の TIMELINE 全15件）。
 * 絵は e:=歴史イベント画（events-gpt-image-2） b:=合戦場の背景画（hex-battles/backgrounds）。
 * 描画は scripts/bakumatsu-media/film.js を共用する（README.md）。字幕の日本語は、そのまま語りの頭の文になる */
const NIGHT = { gain: [.62, .7, .95], sat: .8, con: 1.1 }, DUSK = { gain: [1.06, .84, .66], con: 1.1 }, COLD = { gain: [.86, .94, 1.08], sat: .82 }, GRIM = { gain: [.78, .8, .86], sat: .5 }, DAWN = { gain: [1.08, .94, .84] };
const ray = (x, y, k = .5, c = [1, .85, .6]) => ({ ray: [x, y, 1.1, k], rayC: c }), FOG = (a = .5, y = 0) => ({ fog: [.78, .81, .85, a], fogY: [y, .9] }), HAZE = { smoke: .4, fog: [.5, .45, .4, .35], fogY: [.2, 1] };
const water = (y, k = 1.4) => ({ water: [0, y, 0, 0], waterI: k });
const fire = (...l) => ({ fire: l.map((x) => [x[0], x[1], x[4] || .035, x[5] || .09, x[2] || .8, x[3] || 0, .8]) }), hit = (...t) => ({ shake: t.map((x) => [x, 1.4]) });
const rain = ['rain', 260], dust = ['dust', 90], ember = ['ember', 70], emberL = ['ember', 26], leaf = ['leaf', 20], petal = ['petal', 24], snow = ['snow', 150], sea = (t, x, y) => ['splash', 40, { t0: t, x, y }];
const arrows = (n, x0, x1, y0, y1, t0 = 0, o = {}) => ['arrow', n, { x0, x1, y0, y1, t0, span: 4, ...o }];
const W = (x = .5, y = .5, z = 1.16) => ({ a: [x, y, 1.02], b: [x, y, z] }), IN = (x, y, z = 1.7, z0 = 1.12) => ({ a: [.5, .5, z0], b: [x, y, z] }), OUT = (x, y, z = 1.7) => ({ a: [x, y, z], b: [.5, .5, 1.04] }), PAN = (x0, x1, y = .5, z = 1.45, y1 = y) => ({ a: [x0, y, z], b: [x1, y1, z + .08] });
const S = (img, cam, jp, en, ...o) => { const s = { img, d: 6, ...cam, sub: [jp, en], pt: [] }; o.forEach((x) => { if (Array.isArray(x)) s.pt.push(x); else Object.assign(s, x); }); return s; };
const T = (jp, en, x = .87) => ({ title: [jp, en, x, 1.2, '源'] }), DATE = (jp, en) => ({ date: [jp, en] });
const M = {
  ishibashiyama: ['war', [[.3, 'thunder', .5], [.2, 'rain', .5], [6.3, 'hoof', .6], [7.6, 'yell', .5], [12.4, 'arrows', .8], [14.3, 'clash', .7], [18.4, 'rain', .5], [24.4, 'wave', .8]], [
    S('b:02-ishibashiyama-bg', W(.5, .4), '治承四年八月、伊豆に兵が挙がる', 'In 1180, an army rises in Izu', DATE('治承四年', 'A.D. 1180'), rain, COLD),
    S('e:ishibashiyama', IN(.44, .42, 1.7), '源頼朝、わずか三百騎', 'Minamoto no Yoritomo leads only three hundred riders', rain),
    S('e:ishibashiyama', PAN(.55, .8, .4, 1.6), '大庭の軍勢、三千が迫る', 'Three thousand men under Oba close in', rain, hit(2.3), arrows(16, .9, .3, .3, .6), fire([.735, .3, .6], [.886, .24, .6])),
    S('e:ishibashiyama', IN(.86, .6, 1.8), '闇と雨のなか、味方は散り散りとなる', 'In the dark and rain, his men are scattered', rain, NIGHT, { lit: [[1.6, 1.4], [1.9, .8]] }),
    S('e:ichinotani', IN(.78, .2, 2.5, 2.2), '頼朝は海を渡り、再起を期す', 'Yoritomo crosses the sea to rise again', DAWN, ray(.7, .13), water(.14, .25), T('石橋山', 'The Battle of Ishibashiyama'))], [19.6]],
  fujikawa: ['tense', [[.3, 'wind', .5], [6.4, 'horagai', .5], [13.2, 'birds', 1], [14.6, 'birds', .8], [18.3, 'rout', .8], [19.4, 'hoof', .7], [24.4, 'wind', .4]], [
    S('b:03-fujigawa-bg', W(.5, .4), '富士川をはさみ、源平が向き合う', 'Genji and Heike face each other across the Fuji River', DATE('治承四年', 'A.D. 1180'), FOG(.45, .3)),
    S('e:fujikawa', IN(.78, .55, 1.8), '平維盛の率いる、追討の大軍', 'The punitive army of Taira no Koremori', dust, DUSK),
    S('e:fujikawa', OUT(.42, .4, 2), '夜半、水鳥がいっせいに飛び立つ', 'At midnight, waterfowl rise all at once', NIGHT, hit(1.2)),
    S('e:fujikawa', PAN(.55, .85, .68, 1.7), '夜襲と思い込み、平氏は崩れた', 'Mistaking it for a night raid, the Heike break', NIGHT, hit(.4, 2), dust, { sway: [[.88, .3, .1, .3]] }),
    S('e:fujikawa', IN(.2, .48, 1.5), '戦わずして、勝敗は決した', 'The battle is decided without a fight', DAWN, ray(.2, .42, .4), T('富士川の戦い', 'The Battle of Fujikawa'))]],
  'nanto-shoutou': ['sorrow', [[.4, 'bell', .8], [6.4, 'step', .5], [8.4, 'fire', .6], [12.2, 'fire', .9], [14, 'collapse', .7], [18.2, 'fire', .6], [24.6, 'bell', .8]], [
    S('b:17-temple-bg', W(.5, .42), '古き都、奈良', 'Nara, the ancient capital', DATE('治承四年', 'A.D. 1180'), snow, COLD),
    S('e:nanto-shoutou', IN(.25, .62, 1.8), '平重衡、四万の兵で南都に迫る', 'Taira no Shigehira marches on Nara', ember, fire([.25, .5, .6])),
    S('e:nanto-shoutou', PAN(.5, .8, .35, 1.5), '火は、大仏殿にまで燃え移る', 'Fire spreads to the Great Buddha Hall', ember, HAZE, hit(2), fire([.62, .42, .9, 0, .08, .16], [.86, .3, .9, 1, .07, .14], [.42, .5, .7, .5])),
    S('e:nanto-shoutou', IN(.72, .78, 1.9), '経巻を抱き、僧たちは泣いた', 'Clutching their sutras, the monks weep', emberL),
    S('e:nanto-shoutou', OUT(.62, .35, 1.6), '平氏は、仏敵と呼ばれた', 'The Heike are named enemies of the Buddha', ember, HAZE, T('南都焼討', 'The Burning of Nara', .13))]],
  'kiyomori-death': ['sorrow', [[.3, 'wind', .4], [6.2, 'heart', .7], [12.4, 'fire', .4], [18.3, 'heart', .6], [24.5, 'bell', .9]], [
    S('e:kiyomori-death', W(.5, .5), '治承五年、京の冬', 'The capital, in the winter of 1181', DATE('治承五年', 'A.D. 1181'), dust, fire([.3, .47, .3, 0, .015, .04])),
    S('e:kiyomori-death', IN(.6, .42, 2), '平清盛、激しい熱病に倒れる', 'Taira no Kiyomori is struck by a raging fever', { glow: [[.6, .38, .2, .3, 1, .45, .2]] }),
    S('e:kiyomori-death', IN(.62, .82, 1.9), '水さえ、湯となったという', 'It is said that water turned to steam upon him', emberL, fire([.63, .84, .4, 0, .07, .06]), { smoke: .2 }),
    S('e:kiyomori-death', PAN(.2, .1, .4, 1.8), 'わが墓前に、頼朝の首を供えよ', '“Lay the head of Yoritomo before my grave”', GRIM, dust),
    S('e:kiyomori-death', OUT(.6, .4, 1.6), '巨星、墜つ。', 'A giant star falls', { gain: [.8, .8, .9], sat: .6 }, dust, T('清盛死す', 'The Death of Kiyomori'))]],
  'yowa-famine': ['sorrow', [[.2, 'wind', .7], [6.3, 'wind', .6], [12.4, 'wind', .5], [18.4, 'bell', .6], [24.4, 'wind', .5]], [
    S('e:yowa-famine', PAN(.2, .4, .3, 1.4), '養和元年、雨の降らぬ夏', '1181: a summer without rain', DATE('養和元年', 'A.D. 1181'), dust, ray(.3, .05, .4)),
    S('e:yowa-famine', IN(.3, .85, 1.9), '田は割れ、穂は実らない', 'The fields crack, and no grain ripens', dust),
    S('e:yowa-famine', IN(.6, .52, 2), '人々は、わずかな粥を分け合う', 'People share what little gruel they have', dust),
    S('b:01-uji-byodoin-bg', W(.5, .5), '都だけで、四万を超える命が消えた', 'In the capital alone, over forty thousand perish', GRIM, FOG(.6, .2)),
    S('e:yowa-famine', OUT(.55, .5, 1.6), '戦さえ、しばし止まった', 'For a while, even the war stands still', dust, { sat: .7 }, T('養和の飢饉', 'The Yowa Famine', .12))]],
  kurikara: ['war2', [[.4, 'horagai', .7], [6.4, 'step', .5], [12.3, 'yell', .9], [12.6, 'taiko', .7], [14.2, 'stampede', .9], [18.4, 'rout', .8], [19.4, 'collapse', .5], [24.5, 'win', .35]], [
    S('e:kurikara', { a: [.7, .1, 2.4], b: [.76, .16, 2.1] }, '越中と加賀の境、倶利伽羅峠', 'Kurikara Pass, on the border of Etchu and Kaga', DATE('寿永二年', 'A.D. 1183'), FOG(.45, .2), DAWN),
    S('e:kurikara', IN(.36, .4, 1.6), '木曽義仲、夜を待つ', 'Kiso no Yoshinaka waits for night', emberL, NIGHT),
    S('e:kurikara', IN(.78, .34, 1.9), '角に松明。牛の群れが駆け下りる', 'With torches on their horns, oxen charge downhill', ember, HAZE, hit(.4, 1.6, 2.8), fire([.78, .37, .6, 0, .03, .05], [.9, .39, .6, .5, .03, .05], [.7, .4, .5, 1, .03, .05])),
    S('e:kurikara', PAN(.65, .85, .7, 1.7), '平氏の大軍は、谷へと追い落とされた', 'The great Heike army is driven into the ravine', ember, hit(.5, 2.2), arrows(18, .1, .9, .3, .7), fire([.86, .7, .6])),
    S('e:kurikara', OUT(.3, .4, 1.6), '都への道が、開かれた', 'The road to the capital lies open', ember, T('倶利伽羅峠', 'The Battle of Kurikara'))], [12.1]],
  'miyako-ochi': ['sorrow', [[.3, 'bell', .6], [6.3, 'fire', .6], [12.4, 'step', .5], [13, 'cart', .5], [18.4, 'hoof', .4], [24.4, 'wind', .6]], [
    S('e:miyako-ochi', PAN(.55, .85, .2, 1.6), '寿永二年七月、都に夕日が沈む', 'July 1183: the sun sets on the capital', DATE('寿永二年', 'A.D. 1183'), ray(.86, .18, .6)),
    S('b:18-gosho-bg', W(.5, .42), '平氏は、六波羅の館に火を放つ', 'The Heike set fire to their mansions at Rokuhara', DUSK, HAZE, ember, fire([.3, .45, .8, .2, .05, .12], [.68, .42, .8, 1, .05, .12])),
    S('e:miyako-ochi', IN(.3, .42, 1.9), '幼き安徳天皇を奉じて', 'They carry with them the child Emperor Antoku', dust),
    S('e:miyako-ochi', IN(.62, .72, 1.9), '三種の神器も、西へ向かう', 'The Three Sacred Treasures too go west', dust, petal),
    S('e:miyako-ochi', OUT(.7, .3, 1.6), '栄華の都を、ふり返りつつ', 'Looking back on the city of their glory', DUSK, ray(.86, .18, .6), dust, T('平氏都落ち', 'The Heike Flee the Capital', .12))]],
  'juei-senji': ['grand', [[.4, 'wind', .3], [6.4, 'ui_open', .5], [12.4, 'bell', .5], [18.4, 'step', .4], [24.5, 'taiko', .5]], [
    S('b:18-gosho-bg', W(.5, .42), '寿永二年十月、都の朝廷', 'The imperial court, October 1183', DATE('寿永二年', 'A.D. 1183'), leaf),
    S('e:juei-senji', IN(.4, .32, 1.8), 'ひとつの宣旨が、読み上げられる', 'An imperial decree is read aloud', leaf),
    S('e:juei-senji', PAN(.1, .25, .5, 1.8), '東国の年貢を、元の持ち主へ戻せ', 'Return the taxes of the East to their rightful holders', dust),
    S('e:juei-senji', IN(.62, .72, 1.8), '従わぬ者は、頼朝が取り締まる', 'Yoritomo shall deal with those who disobey', leaf),
    S('e:juei-senji', OUT(.42, .4, 1.6), '東国に、もう一つの政が生まれる', 'In the East, a second government is born', DAWN, leaf, T('十月宣旨', 'The Decree of the Tenth Month'))]],
  'ujigawa-awazu': ['war', [[.3, 'wind', .5], [6.3, 'splash', .7], [7.4, 'hoof', .7], [8.6, 'splash', .7], [12.4, 'yell', .8], [13.6, 'arrows', .7], [15.4, 'clash', .8], [18.6, 'kabura', .7], [20, 'arrow_hit', .7], [24.4, 'wind', .6]], [
    S('b:08-uji-river-bg', W(.5, .45), '寿永三年正月、雪解けの宇治川', 'January 1184: the Uji River, swollen with snowmelt', DATE('寿永三年', 'A.D. 1184'), snow, COLD, water(.5)),
    S('e:ujigawa-awazu', IN(.32, .45, 1.7), '佐々木と梶原、先陣を争う', 'Sasaki and Kajiwara race to be first across', snow, water(.62, 2), sea(.6, .35, .72), sea(2.4, .2, .8), hit(.6, 2.4)),
    S('e:ujigawa-awazu', PAN(.35, .7, .5, 1.6), '義経の軍が、木曽勢を破る', 'Yoshitsune’s army breaks the men of Kiso', snow, water(.62, 2), arrows(18, .05, .9, .5, .5), hit(1.6, 3.4)),
    S('e:ujigawa-awazu', PAN(.86, .7, .42, 2.2), '粟津の松原。義仲の馬が、深田に沈む', 'At Awazu, Yoshinaka’s horse sinks in a frozen paddy', GRIM, snow, arrows(5, .0, .55, .4, .6, 1)),
    S('e:ujigawa-awazu', { a: [.72, .3, 1.7], b: [.66, .35, 1.45] }, '朝日将軍、三十一年の生涯', 'The Rising Sun General, dead at thirty-one', COLD, snow, ray(.55, .18, .5), T('宇治川と粟津', 'Uji River and Awazu'))]],
  ichinotani: ['war2', [[.3, 'wave', .7], [6.4, 'wind', .5], [8.2, 'neigh', .5], [12.2, 'stampede', 1], [12.6, 'yell', .8], [18.4, 'fire', .6], [18.8, 'clash', .8], [20.3, 'rout', .6], [24.4, 'wave', .8]], [
    S('e:ichinotani', { a: [.8, .22, 2.1], b: [.7, .3, 1.8] }, '一ノ谷。前は海、後ろは崖', 'Ichinotani: sea before, cliffs behind', DATE('寿永三年', 'A.D. 1184'), ray(.7, .13, .4)),
    S('e:ichinotani', IN(.42, .42, 1.7), '源義経、崖の上に立つ', 'Minamoto no Yoshitsune stands above the cliff', dust, { sway: [[.1, .35, .1, .3], [.2, .4, .1, .25], [.32, .25, .12, .15]] }),
    S('e:ichinotani', PAN(.35, .6, .55, 1.5, .7), '鹿が通るなら、馬も通れる', '“Where deer can pass, so can horses”', dust, ['dust', 160, { c: '200,170,130', wx: 260 }], hit(.2, 1, 1.9, 2.8, 3.7)),
    S('e:ichinotani', IN(.75, .62, 1.9), '背後を突かれ、平氏の陣は乱れた', 'Struck from behind, the Heike camp is thrown into chaos', HAZE, ember, arrows(20, .1, .8, .2, .7), fire([.78, .62, .8, .4], [.9, .6, .8, 1.4], [.66, .7, .7, 2])),
    S('e:ichinotani', OUT(.7, .15, 1.7), '若き敦盛も、この浜に散る', 'Young Atsumori too falls upon this shore', petal, ray(.7, .13, .6), T('一ノ谷の戦い', 'The Battle of Ichinotani', .12))]],
  'yashima-yoichi': ['tense', [[.3, 'wave', .8], [6.4, 'wave', .6], [12.3, 'hoof', .4], [13.4, 'splash', .5], [18.6, 'draw', .8], [21, 'kabura', 1], [22.8, 'fan_hit', .9], [24.6, 'yell', .8], [25, 'wave', .5]], [
    S('e:yashima-yoichi', { a: [.58, .52, 2.2], b: [.62, .48, 1.9] }, '元暦二年二月、屋島の浦', 'February 1185: the shore of Yashima', DATE('元暦二年', 'A.D. 1185'), DUSK, water(.55)),
    S('e:yashima-yoichi', IN(.79, .36, 2), '平氏の舟に、扇の的が掲げられた', 'A folding fan is raised on a Heike boat', water(.55), { sway: [[.79, .32, .05, .07], [.92, .28, .05, .25]] }),
    S('e:yashima-yoichi', IN(.22, .4, 1.8), '進み出たのは、那須与一', 'Nasu no Yoichi rides forward', water(.55), dust),
    S('e:yashima-yoichi', PAN(.3, .75, .3, 1.9), '南無八幡大菩薩。鏑矢が、空を裂く', '“Hail, Great Bodhisattva Hachiman” — the arrow cries', water(.55), arrows(1, .3, .8, .3, .32, 2.6, { span: .1, life: 1.4 }), hit(4.7)),
    S('e:yashima-yoichi', OUT(.7, .4, 1.6), '敵も味方も、舟端を叩いて讃えた', 'Friend and foe alike beat the gunwales in praise', DUSK, water(.55), petal, ray(.73, .4, .5), T('扇の的', 'Yoichi and the Fan', .5))]],
  dannoura: ['war', [[.3, 'wave', .9], [6.3, 'taiko', .7], [7, 'oar', .6], [12.3, 'tide', .9], [13, 'arrows', .8], [15, 'clash', .7], [18.3, 'wave', .8], [24.3, 'bell', .9], [24.6, 'wave', .5]], [
    S('e:dannoura', { a: [.62, .2, 2.1], b: [.55, .24, 1.9] }, '元暦二年三月、壇ノ浦', 'March 1185: Dan-no-ura', DATE('元暦二年', 'A.D. 1185'), water(.4), ray(.55, .14, .6)),
    S('e:dannoura', PAN(.12, .22, .36, 2.2), '潮に乗り、平氏の舟が攻めかかる', 'With the tide, the Heike boats attack', water(.4, 1.6), arrows(20, .0, .9, .5, .5), { sway: [[.1, .2, .1, .25], [.25, .25, .1, .25]] }),
    S('e:dannoura', PAN(.76, .86, .42, 2.15), '潮目が変わる。源氏の矢が降りそそぐ', 'The tide turns, and Genji arrows rain down', water(.4, 1.8), arrows(30, 1.05, .2, .4, .6), hit(1.4, 3)),
    S('e:dannoura', IN(.485, .47, 2.1), '波の下にも、都の候うぞ', '“Beneath the waves, too, there is a capital”', water(.4, 1.4), ray(.55, .14, .6), GRIM),
    S('e:dannoura', OUT(.47, .8, 1.7), '宝剣は海に沈み、平氏は滅んだ', 'The sacred sword sinks, and the Heike are no more', water(.4, 1.4), ray(.55, .14, .6), T('壇ノ浦', 'The Battle of Dan-no-ura', .13))]],
  'shugo-jito': ['grand', [[.4, 'hoof', .4], [6.4, 'step', .4], [12.4, 'ui_open', .5], [18.4, 'hoof', .5], [24.5, 'taiko', .6]], [
    S('b:19-kokufu-bg', W(.5, .42), '文治元年十一月、北条時政が都に入る', 'November 1185: Hojo no Tokimasa enters the capital', DATE('文治元年', 'A.D. 1185'), leaf),
    S('e:shugo-jito', IN(.45, .42, 1.8), '千の兵を従え、朝廷に迫る', 'Backed by a thousand men, he presses the court', dust, leaf),
    S('e:shugo-jito', IN(.42, .8, 1.7), '国ごとに守護、荘園に地頭を', 'Shugo for every province, jito for every estate', dust),
    S('e:shugo-jito', PAN(.65, .9, .4, 1.7), '武士が、土地と民を治める', 'Warriors now govern the land and its people', leaf),
    S('e:shugo-jito', OUT(.45, .4, 1.5), 'ここに、武家の世が始まる', 'Here begins the age of the warrior', DAWN, leaf, ray(.8, .05, .4), T('守護地頭', 'Shugo and Jito', .12))]],
  koromogawa: ['sorrow', [[.3, 'wind', .6], [6.3, 'horagai', .6], [7.6, 'step', .6], [12.3, 'arrows', .9], [13.6, 'arrow_hit', .7], [14.6, 'arrow_hit', .7], [18.3, 'fire', .8], [24.4, 'bell', .8]], [
    S('b:17-temple-bg', W(.5, .42), '奥州平泉。義経、最後の隠れ家', 'Hiraizumi in the north: Yoshitsune’s last refuge', DATE('文治五年', 'A.D. 1189'), petal, DAWN),
    S('e:koromogawa', IN(.25, .75, 1.7), '藤原泰衡の兵が、館を囲む', 'The men of Fujiwara no Yasuhira surround the hall', emberL),
    S('e:koromogawa', IN(.52, .56, 2.3), '武蔵坊弁慶、立ったまま動かず', 'Musashibo Benkei stands, and does not move', arrows(20, -.05, .55, .7, .55), hit(1.5, 2.6), emberL),
    S('e:koromogawa', IN(.42, .35, 1.7), '館は、炎に包まれた', 'The hall is wrapped in flames', HAZE, ember, fire([.32, .42, .8, 0, .04, .12], [.57, .42, .8, .8, .06, .14], [.68, .3, .7, 1.6, .06, .14])),
    S('e:koromogawa', OUT(.55, .4, 1.6), '源義経、三十一歳', 'Minamoto no Yoshitsune, aged thirty-one', petal, emberL, T('衣川', 'The Fall at Koromogawa', .9))]],
  'oshu-war': ['grand', [[.4, 'horagai', .7], [6.3, 'step', .6], [7, 'hoof', .6], [12.3, 'yell', .8], [12.8, 'arrows', .7], [15, 'clash', .6], [18.4, 'fire', .6], [24.5, 'win', .4]], [
    S('e:oshu-war', PAN(.15, .35, .4, 1.6), '文治五年、頼朝みずから北へ', '1189: Yoritomo himself marches north', DATE('文治五年', 'A.D. 1189'), FOG(.35, .3), { sway: [[.05, .35, .08, .25], [.14, .5, .06, .25]] }),
    S('e:oshu-war', IN(.2, .7, 1.8), '白旗の波が、野を埋めつくす', 'A sea of white banners fills the plain', dust, { sway: [[.13, .55, .06, .25], [.52, .78, .04, .15]] }),
    S('b:15-fort-siege-bg', IN(.5, .5, 1.6), '阿津賀志山の長い堀を、越えて', 'Over the long ramparts of Mount Atsukashi', HAZE, dust, arrows(20, .0, .8, .4, .5), hit(1, 2.8)),
    S('e:oshu-war', IN(.74, .3, 2), '百年の都、平泉が燃える', 'Hiraizumi, a capital of a hundred years, burns', DUSK, HAZE, ember, fire([.7, .32, .6, .3, .03, .07], [.82, .34, .6, 1, .03, .07])),
    S('e:oshu-war', OUT(.6, .3, 1.6), '戦乱の十年が、ここに終わる', 'Ten years of war come to an end', DAWN, ray(.27, .15, .5), leaf, T('奥州合戦', 'The Oshu War'))]],
};
export const MOVIES = Object.fromEntries(Object.entries(M).map(([k, [cue, sfx, shots, flash]], i) => [k, { seed: i + 31, cue, sfx, shots, flash }]));
export const src = (n) => 'genpei/' + ({ e: 'events-gpt-image-2/', b: 'hex-battles/backgrounds/' })[n[0]] + n.slice(2);
