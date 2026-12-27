/* 幕末風雲記 — 藩主編のデータ（諸藩・拠点・街道・施設・兵器・難易度）。
 * 拠点の位置は経緯度から起こした地図座標（4096×2304）。目分量で動かさない（検査: scripts/verify-bakumatsu-map.mjs） */
(function (root) {
  'use strict';
  const B = root.BAKU = root.BAKU || {};
  const f = (id, name, en, color, crest, crestName, doctrine, capital, hanron, kyoto, start, seat, play) => ({ id, name, en, color, crest, crestName, doctrine, capital, hanron, kyoto, start, seat, play: !!play });
  const s = (gold, troops, modern, prestige, people) => ({ gold, troops, modern, prestige, people });
  B.FACTIONS = [
    f('bakufu', '徳川幕府', 'Shogunate', '#c2452f', 'aoi', '三つ葉葵', '佐幕・開国', '江戸城', 5, 35, s(2120, 24000, 22, 54, 67), 'edo', 1),
    f('satsuma', '薩摩藩', 'Satsuma', '#d98a14', 'shimazu', '丸に十の字', '雄藩・現実派', '鹿児島城', 55, 20, s(1680, 11800, 35, 44, 65), 'satsuma', 1),
    f('choshu', '長州藩', 'Choshu', '#2f8a56', 'mori', '一文字三星', '攘夷・改革派', '萩城', 85, 15, s(1260, 9200, 30, 41, 52), 'choshu', 1),
    f('tosa', '土佐藩', 'Tosa', '#8453bd', 'kashiwa', '丸に三つ柏', '公議政体派', '高知城', 50, 20, s(970, 5900, 27, 43, 61), 'tosa', 1),
    f('saga', '佐賀藩', 'Saga', '#168f97', 'nabeshima', '鍋島杏葉', '技術・開明派', '佐賀城', 40, 10, s(1380, 6900, 43, 37, 66), 'saga', 1),
    f('mito', '水戸藩', 'Mito', '#5d8c3c', 'aoi', '三つ葉葵', '尊王攘夷', '水戸城', 70, 25, s(920, 6700, 17, 45, 48), 'mito', 1),
    f('aizu', '会津藩', 'Aizu', '#3f74b8', 'aoi', '三つ葉葵', '佐幕・京都守護', '若松城', 5, 30, s(1040, 7600, 24, 40, 73), 'tohoku', 1),
    f('kuwana', '桑名藩', 'Kuwana', '#b0558c', 'aoi', '三つ葉葵', '佐幕・精鋭', '桑名城', 10, 25, s(860, 5600, 25, 35, 68), 'kuwana', 1),
    f('shonai', '庄内藩', 'Shonai', '#8d7134', 'katabami', '丸に庄内片喰', '佐幕・北国', '鶴岡城', 15, 5, s(740, 5200, 18, 32, 71), 'shonai', 1),
    f('nagaoka', '長岡藩', 'Nagaoka', '#c4652b', 'kashiwa', '丸に三つ柏', '中立・近代軍制', '長岡城', 35, 5, s(830, 4800, 36, 34, 64), 'nagaoka', 1),
    f('fukui', '福井藩', 'Fukui', '#5c74c4', 'aoi', '三つ葉葵', '公議政体・改革', '福井城', 45, 25, s(1110, 6100, 34, 47, 69), 'fukui', 1),
    f('tsugaru', '弘前藩', 'Hirosaki', '#7f9a4a', '津', '津軽牡丹', '日和見', '弘前城', 45, 0, s(600, 3600, 14, 26, 60), 'hirosaki'),
    f('nanbu', '盛岡藩', 'Morioka', '#6d7f8e', '南', '南部鶴', '佐幕', '盛岡城', 22, 0, s(560, 4200, 12, 26, 48), 'morioka'),
    f('akita', '久保田藩', 'Kubota', '#a5803a', '扇', '五本骨扇に月丸', '勤王', '久保田城', 60, 5, s(640, 4300, 18, 30, 58), 'akita'),
    f('sendai', '仙台藩', 'Sendai', '#3a5f86', 'mitsubiki', '竪三つ引両', '奥羽の盟主', '仙台城', 26, 8, s(1100, 9200, 16, 42, 56), 'sendai'),
    f('yonezawa', '米沢藩', 'Yonezawa', '#7a5a9a', '上', '上杉笹', '佐幕・義', '米沢城', 26, 5, s(640, 4000, 18, 34, 72), 'yonezawa'),
    f('kaga', '加賀藩', 'Kaga', '#a83c62', 'umebachi', '加賀梅鉢', '百万石の自重', '金沢城', 32, 15, s(1900, 10800, 20, 48, 62), 'kaga'),
    f('owari', '尾張藩', 'Owari', '#d0703c', 'aoi', '三つ葉葵', '勤王の御三家', '名古屋城', 50, 22, s(1300, 8800, 22, 46, 60), 'nagoya'),
    f('hikone', '彦根藩', 'Hikone', '#9e2b2b', 'igeta', '井桁', '譜代筆頭', '彦根城', 8, 22, s(900, 5600, 20, 44, 58), 'hikone'),
    f('kishu', '紀州藩', 'Kishu', '#b4783c', 'aoi', '三つ葉葵', '佐幕の御三家', '和歌山城', 10, 18, s(1200, 7800, 26, 44, 58), 'wakayama'),
    f('tottori', '鳥取藩', 'Tottori', '#4a8f7c', '蝶', '揚羽蝶', '勤王', '鳥取城', 60, 14, s(760, 4800, 20, 32, 58), 'tottori'),
    f('okayama', '岡山藩', 'Okayama', '#3c9a9a', '蝶', '備前蝶', '勤王', '岡山城', 58, 14, s(900, 5400, 22, 34, 60), 'okayama'),
    f('matsue', '松江藩', 'Matsue', '#6c84b0', 'aoi', '三つ葉葵', '親藩・海軍', '松江城', 20, 8, s(700, 4200, 26, 30, 62), 'matsue'),
    f('aki', '広島藩', 'Hiroshima', '#5a9e58', '羽', '違い鷹の羽', '調停の雄藩', '広島城', 60, 16, s(1100, 6800, 24, 40, 62), 'hiroshima'),
    f('tokushima', '徳島藩', 'Tokushima', '#3e6e9e', '阿', '蜂須賀柏', '公武合体', '徳島城', 45, 10, s(860, 5000, 20, 30, 62), 'tokushima'),
    f('matsuyama', '松山藩', 'Matsuyama', '#8b6a50', 'umebachi', '星梅鉢', '親藩・佐幕', '松山城', 12, 8, s(640, 3900, 18, 28, 60), 'matsuyama'),
    f('kokura', '小倉藩', 'Kokura', '#7a4f3a', 'sangai', '三階菱', '九州の押さえ', '小倉城', 8, 8, s(620, 4200, 20, 30, 56), 'kokura'),
    f('fukuoka', '福岡藩', 'Fukuoka', '#5f6f7c', 'tomoe', '藤巴', '開明の外様', '福岡城', 48, 10, s(1000, 6200, 24, 36, 58), 'fukuoka'),
    f('kumamoto', '熊本藩', 'Kumamoto', '#4d4f9a', 'kuyo', '九曜', '学校党と実学党', '熊本城', 36, 14, s(1050, 7200, 22, 38, 60), 'kumamoto'),
  ];
  B.NEUTRAL = { id: 'neutral', name: '朝廷', en: 'Imperial Court', color: '#c9b06a', crest: 'kiku', crestName: '菊花紋', doctrine: '禁裏御料', hanron: 50, start: s(0, 2600, 5, 99, 60) };
  const p = (id, name, en, area, x, y, owner, kind, income, field, provs, note, coast) => ({ id, name, en, area, x, y, owner, kind, income, field, provs, note, sea: !!coast });
  /* provs = この拠点が治める国（太平風雲記の地図の国ID）。同じ国に2拠点あるときは近い方に分ける */
  B.SITES = [
    p('ezo', '箱館', 'Hakodate', '蝦夷地', 3586, 267, 'bakufu', '港', 34, 'hakodate', [], '北方の玄関口。海軍と外国船の影が交錯する。', 1),
    p('hirosaki', '弘前', 'Hirosaki', '津軽', 3405, 530, 'tsugaru', '城', 36, 'nihonmatsu', ['mutsu'], '岩木山を望む北辺の城下。', 1),
    p('morioka', '盛岡', 'Morioka', '南部', 3443, 810, 'nanbu', '城', 40, 'shirakawa', ['mutsu'], '不作と一揆に揺れる北国の大領。'),
    p('akita', '久保田', 'Kubota', '出羽', 3242, 715, 'akita', '城', 44, 'akita', ['dewa'], '佐竹家の城下。奥羽で勤王の旗を掲げる。', 1),
    p('shonai', '鶴岡', 'Tsuruoka', '庄内', 3075, 931, 'shonai', '城', 58, 'akita', ['dewa'], '酒田の豪商が支える、結束の強い北国の藩。', 1),
    p('sendai', '仙台', 'Sendai', '陸奥', 3228, 1140, 'sendai', '城', 92, 'nihonmatsu', ['mutsu'], '伊達六十二万石。奥羽諸藩の盟主。', 1),
    p('yonezawa', '米沢', 'Yonezawa', '置賜', 3041, 1156, 'yonezawa', '城', 40, 'bonari', ['dewa'], '倹約と義を重んじる上杉の城下。'),
    p('tohoku', '若松', 'Wakamatsu', '会津', 2962, 1244, 'aizu', '城', 74, 'aizu-war', ['mutsu'], '奥羽の要衝。会津武士の忠節は京の秩序を支える。'),
    p('echigo', '新潟', 'Niigata', '越後', 2868, 1070, 'bakufu', '港', 46, 'hatcho', ['echigo', 'sado'], '日本海交易の要。海路を制する者が情報を制する。', 1),
    p('nagaoka', '長岡', 'Nagaoka', '越後', 2739, 1171, 'nagaoka', '城', 60, 'hatcho', ['echigo'], '近代兵器と機動戦に活路を見いだす雪国の藩。'),
    p('fukui', '福井', 'Fukui', '越前', 2077, 1266, 'fukui', '城', 72, 'campaign', ['echizen', 'wakasa'], '松平春嶽のもと、改革と公議政体を模索する。', 1),
    p('kaga', '金沢', 'Kanazawa', '加賀', 2217, 1185, 'kaga', '城', 128, 'katsunuma', ['kaga', 'noto', 'etchu'], '加賀百万石。動かぬ大藩の去就が天下を量る。', 1),
    p('mito', '水戸', 'Mito', '常陸', 2946, 1565, 'mito', '城', 68, 'utsunomiya', ['hitachi'], '尊王攘夷の思想が、関東の政局を揺さぶる。', 1),
    p('utsunomiya', '宇都宮', 'Utsunomiya', '下野', 2850, 1469, 'bakufu', '城', 40, 'utsunomiya', ['shimotsuke', 'kozuke'], '日光を守る関東北辺の要。'),
    p('edo', '江戸', 'Edo', '武蔵', 2725, 1666, 'bakufu', '城', 128, 'ueno', ['musashi', 'sagami', 'shimousa', 'kazusa', 'awa_kanto', 'izu'], '将軍家の本拠。全国の政局がここから動く。', 1),
    p('kofu', '甲府', 'Kofu', '甲斐', 2495, 1572, 'bakufu', '城', 34, 'katsunuma', ['kai', 'shinano'], '甲州街道の押さえ。江戸への西の扉。'),
    p('sunpu', '駿府', 'Sunpu', '駿河', 2384, 1719, 'bakufu', '城', 44, 'katsunuma', ['suruga', 'totomi'], '東海道の要。大御所の町。', 1),
    p('nagoya', '名古屋', 'Nagoya', '尾張', 2141, 1535, 'owari', '城', 104, 'utsunomiya', ['owari', 'mikawa', 'mino', 'hida'], '御三家筆頭。その一声が東海道の去就を決める。', 1),
    p('kuwana', '桑名', 'Kuwana', '伊勢', 2039, 1563, 'kuwana', '城', 62, 'funabashi', ['ise', 'shima', 'iga'], '京畿に近い佐幕の要。精強な藩兵が幕府を支える。', 1),
    p('hikone', '彦根', 'Hikone', '近江', 1996, 1462, 'hikone', '城', 66, 'shirakawa', ['omi'], '井伊の赤備え。京の東を固める譜代の重鎮。'),
    p('kyoto', '京都', 'Kyoto', '山城', 1873, 1480, 'neutral', '御所', 58, 'kinmon', ['yamashiro', 'tanba'], '勅許と朝廷工作が、国家の正統性を左右する。'),
    p('osaka', '大坂', 'Osaka', '摂津', 1788, 1542, 'bakufu', '城', 112, 'toba', ['settsu', 'kawachi', 'izumi', 'yamato'], '天下の台所。諸藩の米と金がここに集まる。', 1),
    p('wakayama', '和歌山', 'Wakayama', '紀伊', 1675, 1626, 'kishu', '城', 82, 'second-choshu', ['kii'], '将軍家を出した御三家。紀伊の水軍と林業。', 1),
    p('tottori', '鳥取', 'Tottori', '因幡', 1622, 1236, 'tottori', '城', 50, 'ooda', ['inaba', 'hoki', 'tango', 'tajima'], '山陰の雄。斉昭の子・慶徳が治める。', 1),
    p('okayama', '岡山', 'Okayama', '備前', 1475, 1408, 'okayama', '城', 62, 'funabashi', ['bizen', 'bitchu', 'mimasaka', 'harima', 'awaji'], '山陽道の要。尊攘の気風が濃い。', 1),
    p('matsue', '松江', 'Matsue', '出雲', 1385, 1139, 'matsue', '城', 46, 'second-choshu', ['izumo', 'oki'], '親藩ながら軍艦を備える、宍道湖の城下。', 1),
    p('hiroshima', '広島', 'Hiroshima', '安芸', 1156, 1340, 'aki', '城', 78, 'first-choshu', ['aki', 'bingo'], '征長の本営が置かれる西国の要。', 1),
    p('choshu', '萩', 'Hagi', '長門', 943, 1256, 'choshu', '城', 84, 'kozanji', ['nagato', 'suo', 'iwami'], '西国の雄藩。軍制改革の熱が藩内を走る。', 1),
    p('tokushima', '徳島', 'Tokushima', '阿波', 1520, 1604, 'tokushima', '城', 58, 'campaign', ['awa_shikoku', 'sanuki'], '藍で潤う阿波の城下。', 1),
    p('matsuyama', '松山', 'Matsuyama', '伊予', 1161, 1509, 'matsuyama', '城', 44, 'nihonmatsu', ['iyo'], '四国の親藩。伊予の海を見張る。', 1),
    p('tosa', '高知', 'Kochi', '土佐', 1274, 1641, 'tosa', '城', 68, 'second-choshu', ['tosa'], '海援隊と志士たちが新しい国家像を語る。', 1),
    p('kokura', '小倉', 'Kokura', '豊前', 784, 1338, 'kokura', '城', 46, 'shimonoseki', ['buzen', 'bungo'], '関門海峡を挟み、長州と睨み合う譜代の藩。', 1),
    p('fukuoka', '福岡', 'Fukuoka', '筑前', 662, 1369, 'fukuoka', '城', 74, 'campaign', ['chikuzen', 'chikugo'], '黒田五十二万石。長崎警備を担う。', 1),
    p('saga', '佐賀', 'Saga', '肥前', 604, 1434, 'saga', '城', 76, 'funabashi', ['hizen'], '反射炉と精錬方を擁する、技術先進の雄藩。', 1),
    p('nagasaki', '長崎', 'Nagasaki', '肥前', 472, 1519, 'bakufu', '港', 72, 'satuei', ['hizen'], '出島と海軍伝習所。世界へ開いた窓。', 1),
    p('kumamoto', '熊本', 'Kumamoto', '肥後', 635, 1582, 'kumamoto', '城', 78, 'shirakawa', ['higo'], '難攻不落の銀杏城。', 1),
    p('satsuma', '鹿児島', 'Kagoshima', '薩摩', 474, 1859, 'satsuma', '城', 118, 'satuei', ['satsuma', 'osumi', 'hyuga'], '豊かな財政と対外交易を持つ西南の大藩。', 1),
  ];
  /* 隣接はこの1つの表だけが正本。侵攻・進軍の可否も地図の街道もここから作る。3つめが1なら海路、4つめは道の曲げ方（海をまたがないように指定する） */
  B.EDGES = [
    ['ezo', 'hirosaki', 1], ['hirosaki', 'akita'], ['hirosaki', 'morioka'], ['morioka', 'akita'], ['morioka', 'sendai'], ['akita', 'shonai'], ['shonai', 'yonezawa'], ['shonai', 'echigo', 0, -0.2], ['shonai', 'sendai'], ['sendai', 'yonezawa'], ['sendai', 'tohoku'],
    ['yonezawa', 'tohoku'], ['tohoku', 'echigo'], ['tohoku', 'nagaoka'], ['tohoku', 'utsunomiya'], ['sendai', 'mito'], ['echigo', 'nagaoka'], ['nagaoka', 'kaga', 0, -0.08], ['nagaoka', 'utsunomiya'], ['nagaoka', 'kofu'], ['kaga', 'fukui'], ['mito', 'utsunomiya'],
    ['mito', 'edo'], ['utsunomiya', 'edo'], ['edo', 'kofu'], ['edo', 'sunpu'], ['kofu', 'sunpu'], ['kofu', 'nagoya'], ['sunpu', 'nagoya'], ['nagoya', 'kuwana'], ['nagoya', 'hikone'], ['kuwana', 'hikone'], ['kuwana', 'kyoto'], ['hikone', 'fukui'],
    ['hikone', 'kyoto'], ['fukui', 'kyoto'], ['kyoto', 'osaka'], ['kyoto', 'tottori'], ['osaka', 'wakayama'], ['osaka', 'okayama', 0, 0.18], ['osaka', 'tokushima', 1], ['osaka', 'tosa', 1], ['osaka', 'satsuma', 1], ['wakayama', 'tokushima', 1], ['okayama', 'tottori'],
    ['okayama', 'hiroshima'], ['okayama', 'tokushima', 1], ['tottori', 'matsue'], ['matsue', 'hiroshima'], ['matsue', 'choshu'], ['hiroshima', 'choshu'], ['hiroshima', 'matsuyama', 1], ['tokushima', 'tosa'], ['tokushima', 'matsuyama'], ['matsuyama', 'tosa'],
    ['tosa', 'satsuma', 1], ['choshu', 'kokura', 1], ['kokura', 'fukuoka'], ['kokura', 'kumamoto'], ['fukuoka', 'saga'], ['fukuoka', 'kumamoto'], ['saga', 'nagasaki'], ['saga', 'kumamoto'], ['kumamoto', 'satsuma'], ['nagasaki', 'satsuma', 1],
  ];
  /* 施設。mon=完成までの月数 port=港のある拠点だけ */
  B.BUILDINGS = {
    hansharo: { name: '反射炉', en: 'Reverberatory furnace', cost: 260, mon: 4, icon: '炉', desc: '大砲を自前で鋳る。合戦の砲兵が強くなり、近代化が毎月進む', fx: { modern: 0.5 } },
    zosen: { name: '造船所', en: 'Shipyard', cost: 300, mon: 5, icon: '船', port: true, desc: '船で2,500人を運べるようになり、軍艦が安く、早く直る。収入も増える', fx: { income: 14 } },
    hanko: { name: '藩校', en: 'Domain school', cost: 150, mon: 3, icon: '学', desc: '人材が育つのが早くなり、よい人物が集まる。民心が毎月少し上がる', fx: { people: 0.35 } },
    daiba: { name: '台場', en: 'Coastal battery', cost: 180, mon: 3, icon: '砲', desc: '守りの合戦で砲兵が1隊増え、塁に籠もる兵の損害が減る', fx: {} },
    shokan: { name: '商館', en: 'Trading house', cost: 190, mon: 3, icon: '商', port: true, desc: '外国と商う。収入が大きく増えるが、外国への依存が毎月進む', fx: { income: 34, foreign: 0.25 } },
    heiei: { name: '兵営', en: 'Barracks', cost: 140, mon: 2, icon: '兵', desc: 'この拠点に毎月兵が集まり、練度が上がる', fx: { troops: 90, drill: 0.4 } },
    kura: { name: '蔵屋敷', en: 'Storehouse', cost: 120, mon: 2, icon: '蔵', desc: '年貢米と特産を捌き、収入が増える', fx: { income: 20 } },
  };
  B.SLOTS = 3;
  /* 小銃。range=射程（マス） power=一斉射の威力 rain=雨で残る威力 react=撃ち返し・迎え撃ちの速さ（装填の速さ）
   * prone=元込めなので伏せて撃てる（受ける銃撃が減る） ammo=兵1000人あたり毎月の弾薬代 home=自前で造る・いち早く入れる藩は近代化の条件が下がる
   * 年は日本で使えるようになったおおよその時期 */
  const w = (id, name, en, year, modern, cost, range, power, rain, react, ammo, desc, more) => Object.assign({ id, name, en, year, modern, cost, range, power, rain, react, ammo, desc }, more);
  B.WEAPONS = [
    w('hinawa', '火縄銃', 'Matchlock', 0, 0, 0, 2, 0.72, 0.15, 0.32, 0, '先込め・火縄。雨ではほとんど撃てない', { snd: 'matchlock' }),
    w('gewehr', 'ゲベール銃', 'Gewehr musket', 1854, 20, 200, 2, 0.9, 0.55, 0.4, 0.4, '先込め・滑腔・雷管式。安くて数がそろうが、遠くは当たらない', { snd: 'musket' }),
    w('minie', 'ミニエー銃', 'Minié rifle', 1862, 36, 380, 3, 1.08, 0.75, 0.44, 0.9, '先込め・旋条。椎の実形の弾が遠くまでまっすぐ飛ぶ', { snd: 'rifle' }),
    w('enfield', 'エンフィールド銃', 'Enfield rifle', 1863, 43, 470, 3, 1.2, 0.8, 0.48, 1, '先込め・旋条の英国製。狙いが正確で丈夫、諸藩の主力になった', { snd: 'rifle', home: { satsuma: 6, choshu: 6 } }),
    w('sharps', 'シャープス銃', 'Sharps carbine', 1864, 50, 560, 3, 1.22, 0.85, 0.66, 1.4, '元込めの騎兵銃。短く軽い。騎兵も馬上から撃てるようになる', { snd: 'breech', prone: true, carbine: true }),
    w('snider', 'スナイドル銃', 'Snider rifle', 1867, 57, 700, 3, 1.4, 0.95, 0.78, 1.7, '元込めに改めたエンフィールド。伏せたまま、先込めの数倍の速さで撃てる', { snd: 'breech', prone: true, home: { satsuma: 6 } }),
    w('chassepot', 'シャスポー銃', 'Chassepot rifle', 1867, 63, 860, 4, 1.34, 0.6, 0.74, 2, '仏国製の元込め銃。射程が最も長い。紙の薬莢なので湿気に弱い', { snd: 'breech', prone: true, home: { bakufu: 14 } }),
    w('spencer', 'スペンサー銃', 'Spencer repeater', 1867, 66, 980, 3, 1.6, 0.95, 1, 3, '七連発。突撃してくる敵を寄せ付けない。弾薬代がとても高い', { snd: 'repeat', prone: true, home: { saga: 12 } }),
  ];
  /* 大砲。wall=城門・石垣への威力 arc=上から落とすので物陰を無視する割合 splash=まわりの敵へ及ぶ割合 mobile=動いた月でも撃てる */
  const g = (id, name, en, year, modern, cost, range, power, wall, arc, splash, desc, more) => Object.assign({ id, name, en, year, modern, cost, range, power, wall, arc, splash, desc }, more);
  B.CANNONS = [
    g('ozutsu', '和製大筒', 'Japanese ōzutsu', 0, 0, 0, 4, 0.72, 0.7, 0, 0, '青銅の古い大筒。近くでしか頼りにならない', { rain: 0.5, snd: 'cannon' }),
    g('canon', 'カノン砲', 'Cannon', 1854, 22, 240, 6, 0.95, 1.4, 0, 0, '長い砲身から低くまっすぐ撃つ。石垣と城門を砕くのが得意', { rain: 0.9, snd: 'cannon' }),
    g('howitzer', 'ホウイッツル砲', 'Howitzer', 1857, 30, 320, 5, 0.9, 0.8, 0.7, 0.32, '榴弾を山なりに撃つ。塁や森の陰にも届き、破裂してまわりを巻き込む', { rain: 0.85, snd: 'howitzer' }),
    g('yonkin', '四斤山砲', 'La Hitte 4-pounder', 1864, 42, 420, 5, 1.02, 0.95, 0.25, 0, '分解して山道も運べる仏国式の旋条砲。動いたあとでも撃てる', { rain: 0.9, mobile: true, snd: 'cannon', home: { satsuma: 6, bakufu: 6 } }),
    g('armstrong', 'アームストロング砲', 'Armstrong gun', 1865, 62, 820, 7, 1.42, 1.6, 0.25, 0.18, '英国製の元込め旋条砲。誰よりも遠くから、正確に撃ち抜く', { rain: 0.95, snd: 'armstrong', home: { saga: 18 } }),
  ];
  /* 専用の一隊が加わる */
  B.GATLING = g('gatling', 'ガトリング砲', 'Gatling gun', 1867, 58, 900, 3, 2.3, 0.2, 0, 0, '六本の銃身を回して撃ち続ける手回しの機関砲。専用の一隊が加わり、近づく敵を薙ぎ払う', { rain: 0.85, react: 1.25, ammo: 0, snd: 'gatling', home: { nagaoka: 20 } });
  B.FORMATIONS = {
    line: { name: '横陣', en: 'Line', desc: '射撃 +15%', shoot: 1.15 }, column: { name: '縦陣', en: 'Column', desc: '移動 +1・突撃 +15%・砲撃に弱い', move: 1, melee: 1.15, shell: 1.25 },
    square: { name: '方陣', en: 'Square', desc: '突撃を受けた損害 −35%・射撃 −10%', brace: 0.65, shoot: 0.9 }, skirmish: { name: '散兵', en: 'Skirmish', desc: '射撃と砲撃の損害 −20%・突撃 −15%', evade: 0.8, melee: 0.85 },
  };
  B.POSTS = {
    general: { name: '大将', en: 'General', stat: [0, 1, 2], desc: '自ら指揮する合戦で部隊を強くする' }, kyoto: { name: '京都詰め', en: 'Kyoto envoy', stat: [3], desc: '朝廷への影響力が毎月上がる' },
    spy: { name: '密偵', en: 'Spymaster', stat: [1, 2], desc: '敵の兵と布陣が分かり、工作が決まりやすい' }, magistrate: { name: '奉行', en: 'Magistrate', stat: [3], desc: '毎月の行動力 +1・収入が増える' },
  };
  B.STATS = ['統率', '軍略', '武勇', '政治'];
  /* 登用できるのは史実で存命の年まで。すでに仕えている者は去らない（そこから先は別の歴史） */
  B.DEATH = { 'yoshida-shoin': 1859, 'ii-naosuke': 1860, 'shimazu-nariakira': 1858, 'abe-masahiro': 1857, 'fujita-toko': 1855, 'egawa-hidetatsu': 1854, 'kusaka-genzui': 1864, 'takechi-hanpeita': 1865, 'tokugawa-iemochi': 1866, 'takasugi-shinsaku': 1867, 'sakamoto-ryoma': 1867 };
  B.BIRTH = { 'nakano-takeko': 1865, 'yamamoto-yaeko': 1863, 'jules-brunet': 1867, 'okita-soji': 1862, 'nagakura-shinpachi': 1861, 'saito-hajime': 1863, 'hijikata-toshizo': 1861, 'kondo-isami': 1860, 'yamada-akiyoshi': 1862, 'ito-hirobumi': 1860, 'mutsu-munemitsu': 1863, 'tokugawa-iemochi': 1858, 'kazunomiya': 1862, 'oyama-iwao': 1861, 'enomoto-takeaki': 1859, 'matsudaira-taro': 1862, 'otori-keisuke': 1859, 'arai-ikunousuke': 1860, 'atsuhime': 1856, 'tokugawa-yoshinobu': 1857, 'yamamoto-taito': 1864, 'tatemi-naofumi': 1864, 'kajiwara-heima': 1863 };
  B.HOME = { 薩摩藩: 'satsuma', 長州藩: 'choshu', 土佐藩: 'tosa', 会津藩: 'aizu', 長岡藩: 'nagaoka', 桑名藩: 'kuwana', 福井藩: 'fukui', 水戸藩: 'mito', 肥前佐賀藩: 'saga', 江戸幕府: 'bakufu', 幕臣: 'bakufu', 幕府海軍: 'bakufu', 新選組: 'bakufu', 旧幕府軍: 'bakufu', 徳川家: 'bakufu', '彦根藩・幕府': 'bakufu', 蝦夷共和国: 'bakufu', '蝦夷共和国・フランス': 'bakufu' };
  /* 主君格。よその藩は登用できない */
  B.LORDS = ['tokugawa-yoshinobu', 'tokugawa-iemochi', 'matsudaira-katamori', 'shimazu-nariakira', 'shimazu-hisamitsu', 'matsudaira-shungaku', 'nabeshima-naomasa', 'ii-naosuke', 'makino-tadayoshi', 'makino-tadanori', 'atsuhime', 'kazunomiya'];
  const ALL = ['bakufu', 'satsuma', 'choshu', 'saga', 'mito', 'aizu', 'kuwana', 'shonai', 'nagaoka', 'fukui', 'tosa'];
  B.SCENARIOS = [
    { id: 'blackships', title: '黒船来航', en: 'The Black Ships', year: 1853, month: 7, copy: '開国か攘夷か。幕末の幕が上がる。', players: ALL, auth: 78, moment: 8, open: 'kurofune', art: 'kurofune' },
    { id: 'ansei', title: '安政の政局', en: 'The Ansei Crisis', year: 1858, month: 6, copy: '条約、朝廷、藩内抗争。政局の綱引きが始まる。', players: ALL, auth: 68, moment: 18, art: 'ansei' },
    { id: 'kyoto', title: '京の政変', en: 'Coup in Kyoto', year: 1863, month: 7, copy: '京都の主導権を巡り、諸藩が武威と策を競う。', players: ALL, auth: 52, moment: 42, art: 'seihen' },
    { id: 'satcho', title: '薩長同盟', en: 'The Satsuma–Choshu Pact', year: 1866, month: 2, copy: '密約の時が迫る。天下の帰趨は戦と外交に委ねられる。', players: ALL, auth: 40, moment: 60, art: 'satcho' },
    { id: 'taisei', title: '大政奉還', en: 'Return of Power', year: 1867, month: 9, copy: '戦わずして政権を返すか、武力で新時代を奪うか。', players: ALL, auth: 30, moment: 70, art: 'taisei' },
    { id: 'boshin', title: '戊辰戦争', en: 'The Boshin War', year: 1868, month: 1, copy: '鳥羽・伏見の銃声が全国を戦火へ巻き込む。', players: ALL, auth: 22, moment: 78, open: 'toba', art: 'toba' },
  ];
  B.ERA = { 1853: '嘉永6', 1854: '安政元', 1855: '安政2', 1856: '安政3', 1857: '安政4', 1858: '安政5', 1859: '安政6', 1860: '万延元', 1861: '文久元', 1862: '文久2', 1863: '文久3', 1864: '元治元', 1865: '慶応元', 1866: '慶応2', 1867: '慶応3', 1868: '明治元', 1869: '明治2' };
  B.DIFFICULTIES = [
    { id: 'easy', name: '易しい', en: 'Easy', copy: '国力に余裕があり、敵の動きも緩やか。初めての方向け。', startMul: 1.25, badMul: 0.7, foe: 0.86, ap: 4 },
    { id: 'normal', name: '普通', en: 'Normal', copy: '史実に近い国力と厳しさで、幕末の政局を切り盛りする。', startMul: 1, badMul: 1, foe: 1, ap: 3 },
    { id: 'hard', name: '難しい', en: 'Hard', copy: '乏しい国力のまま、敵は強く、民心も荒れやすい。', startMul: 0.8, badMul: 1.35, foe: 1.16, ap: 3 },
  ];
  B.HANRON = [{ max: 25, name: '佐幕', en: 'Pro-Shogunate' }, { max: 50, name: '公武合体', en: 'Union of Court and Shogunate' }, { max: 75, name: '尊王攘夷', en: 'Revere the Emperor' }, { max: 101, name: '倒幕', en: 'Anti-Shogunate' }];
  B.KYOTO = [{ max: 20, name: '無位無官' }, { max: 40, name: '内々の伝手' }, { max: 60, name: '御用達' }, { max: 80, name: '朝議に列す' }, { max: 101, name: '朝議を主導' }];
  B.FOREIGN = [{ max: 20, name: '独立独歩' }, { max: 40, name: '交易あり' }, { max: 60, name: '依存進行' }, { max: 80, name: '外国頼み' }, { max: 101, name: '半植民地化寸前' }];
  B.FX_NAME = { gold: '金', troops: '兵', modern: '近代化', prestige: '威信', people: '民心', hanron: '藩論', kyotoInfluence: '朝廷', foreignDependency: '外国依存', drill: '練度', auth: '幕府の権威', moment: '倒幕の気運', rel: '友好' };
})(typeof window !== 'undefined' ? window : globalThis);
