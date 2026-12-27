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
    f('matsumae', '松前藩', 'Matsumae', '#4f8fb8', 'hishi', '丸に割菱', '北辺の守り', '松前城', 38, 4, s(620, 2100, 18, 22, 54), 'matsumae'),
    f('nihonmatsu', '二本松藩', 'Nihonmatsu', '#b5643f', 'sujikai', '直違紋', '佐幕・奥羽の信義', '二本松城', 24, 4, s(660, 3600, 14, 28, 66), 'nihonmatsu'),
    f('iwakitaira', '磐城平藩', 'Iwakitaira', '#5f9f6a', '藤', '安藤藤', '譜代・老中の家', '磐城平城', 16, 8, s(580, 2300, 16, 28, 56), 'iwakitaira'),
    f('utsunomiya', '宇都宮藩', 'Utsunomiya', '#9a6fb5', 'rokuyo', '六曜', '日光の守り・勤王の芽', '宇都宮城', 50, 12, s(680, 3000, 16, 30, 56), 'utsunomiya'),
    f('takasaki', '高崎藩', 'Takasaki', '#c79a3a', '扇', '高崎扇', '譜代・洋式調練', '高崎城', 28, 6, s(680, 2900, 22, 28, 54), 'takasaki'),
    f('sakura', '佐倉藩', 'Sakura', '#cf6f8f', '木', '堀田木瓜', '開国・蘭学の都', '佐倉城', 22, 14, s(760, 3000, 30, 34, 62), 'sakura'),
    f('odawara', '小田原藩', 'Odawara', '#3f9f8a', '藤', '大久保藤', '箱根の関守', '小田原城', 26, 6, s(720, 3200, 18, 30, 56), 'odawara'),
    f('matsushiro', '松代藩', 'Matsushiro', '#b03f3f', 'rokumon', '六文銭', '象山の洋学', '松代城', 44, 10, s(740, 3500, 28, 34, 62), 'matsushiro'),
    f('takada', '高田藩', 'Takada', '#5a7fd0', 'kuruma', '榊原源氏車', '徳川四天王の家', '高田城', 22, 6, s(760, 3800, 16, 32, 58), 'takada'),
    f('obama', '小浜藩', 'Obama', '#2f8f9f', 'katabami', '丸に剣片喰', '京都所司代の家', '小浜城', 14, 26, s(680, 3000, 16, 32, 54), 'obama'),
    f('ogaki', '大垣藩', 'Ogaki', '#a8604f', 'kuyo', '戸田九曜', '譜代・美濃の要', '大垣城', 34, 12, s(760, 3300, 28, 30, 58), 'ogaki'),
    f('tsu', '津藩', 'Tsu', '#6fa04a', '蔦', '藤堂蔦', '大藩の日和見', '津城', 40, 16, s(1080, 6200, 20, 36, 62), 'tsu'),
    f('himeji', '姫路藩', 'Himeji', '#8f9fc8', 'katabami', '丸に剣片喰', '譜代・西国の押さえ', '姫路城', 16, 16, s(980, 4600, 18, 38, 58), 'himeji'),
    f('fukuyama', '福山藩', 'Fukuyama', '#b58a5a', '羽', '丸に違い鷹の羽', '開国の老中を出した譜代', '福山城', 26, 10, s(780, 3700, 26, 34, 62), 'fukuyama'),
    f('bmatsuyama', '備中松山藩', 'Bitchū-Matsuyama', '#4f7fa8', 'tomoe', '板倉巴', '老中首座の家・藩政改革', '備中松山城', 20, 12, s(860, 2600, 26, 30, 72), 'bmatsuyama'),
    f('hamada', '浜田藩', 'Hamada', '#7f6ac0', 'aoi', '越智葵', '親藩・石州の守り', '浜田城', 14, 6, s(580, 2300, 14, 26, 56), 'hamada'),
    f('tsuwano', '津和野藩', 'Tsuwano', '#c05a7a', 'yotsume', '隅立て四つ目結', '国学と勤王', '津和野城', 62, 14, s(620, 2200, 20, 30, 70), 'tsuwano'),
    f('takamatsu', '高松藩', 'Takamatsu', '#4f9f5f', 'aoi', '高松葵', '親藩・四国の目付', '高松城', 12, 12, s(860, 4000, 18, 34, 58), 'takamatsu'),
    f('uwajima', '宇和島藩', 'Uwajima', '#d0873f', 'mitsubiki', '竪三つ引両', '開明の賢侯', '宇和島城', 56, 20, s(820, 3400, 34, 40, 66), 'uwajima'),
    f('tsushima', '対馬藩', 'Tsushima', '#3f6fb0', '桐', '五七桐', '朝鮮への窓口', '金石城', 60, 8, s(640, 2200, 16, 26, 52), 'tsushima'),
    f('nakatsu', '中津藩', 'Nakatsu', '#9f7f3f', '団', '奥平団扇', '譜代・蘭学の藩', '中津城', 34, 6, s(720, 3200, 26, 28, 60), 'nakatsu'),
    f('nobeoka', '延岡藩', 'Nobeoka', '#6f8f4f', '藤', '下がり藤', '日向の譜代', '延岡城', 20, 5, s(680, 2700, 16, 26, 60), 'nobeoka'),
    f('toyama', '富山藩', 'Toyama', '#c98a4a', 'umebachi', '丁子梅鉢', '加賀の支藩・薬売りの城下', '富山城', 32, 8, s(820, 3200, 18, 28, 58), 'toyama'),
    f('matsumoto', '松本藩', 'Matsumoto', '#5f9f9f', 'rokuyo', '離れ六つ星', '信濃の譜代', '松本城', 22, 6, s(740, 3000, 16, 28, 60), 'matsumoto'),
    f('tsuyama', '津山藩', 'Tsuyama', '#a0609f', 'aoi', '三つ葉葵', '親藩・洋学の里', '津山城', 34, 8, s(800, 3400, 30, 34, 62), 'tsuyama'),
    f('obi', '飫肥藩', 'Obi', '#5a86c8', '庵', '庵に木瓜', '飫肥杉と学問の藩', '飫肥城', 46, 4, s(640, 2300, 16, 24, 68), 'obi'),
  ];
  B.FACTIONS.forEach((x) => { x.play = true; }); /* どの藩でも遊べる。小さな藩ほど手ごわい */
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
    p('fukui', '福井', 'Fukui', '越前', 2077, 1266, 'fukui', '城', 72, 'campaign', ['echizen'], '松平春嶽のもと、改革と公議政体を模索する。', 1),
    p('kaga', '金沢', 'Kanazawa', '加賀', 2217, 1185, 'kaga', '城', 128, 'katsunuma', ['kaga', 'noto'], '加賀百万石。動かぬ大藩の去就が天下を量る。', 1),
    p('mito', '水戸', 'Mito', '常陸', 2946, 1565, 'mito', '城', 68, 'utsunomiya', ['hitachi'], '尊王攘夷の思想が、関東の政局を揺さぶる。', 1),
    p('utsunomiya', '宇都宮', 'Utsunomiya', '下野', 2850, 1469, 'utsunomiya', '城', 40, 'utsunomiya', ['shimotsuke'], '日光を守る関東北辺の要。'),
    p('edo', '江戸', 'Edo', '武蔵', 2725, 1666, 'bakufu', '城', 128, 'ueno', ['musashi'], '将軍家の本拠。全国の政局がここから動く。', 1),
    p('kofu', '甲府', 'Kofu', '甲斐', 2495, 1572, 'bakufu', '城', 34, 'katsunuma', ['kai'], '甲州街道の押さえ。江戸への西の扉。'),
    p('sunpu', '駿府', 'Sunpu', '駿河', 2384, 1719, 'bakufu', '城', 44, 'katsunuma', ['suruga', 'totomi'], '東海道の要。大御所の町。', 1),
    p('nagoya', '名古屋', 'Nagoya', '尾張', 2141, 1535, 'owari', '城', 104, 'utsunomiya', ['owari', 'mikawa'], '御三家筆頭。その一声が東海道の去就を決める。', 1),
    p('kuwana', '桑名', 'Kuwana', '伊勢', 2039, 1563, 'kuwana', '城', 62, 'funabashi', ['ise'], '京畿に近い佐幕の要。精強な藩兵が幕府を支える。', 1),
    p('hikone', '彦根', 'Hikone', '近江', 1996, 1462, 'hikone', '城', 66, 'shirakawa', ['omi'], '井伊の赤備え。京の東を固める譜代の重鎮。'),
    p('kyoto', '京都', 'Kyoto', '山城', 1873, 1480, 'neutral', '御所', 58, 'kinmon', ['yamashiro', 'tanba'], '勅許と朝廷工作が、国家の正統性を左右する。'),
    p('osaka', '大坂', 'Osaka', '摂津', 1788, 1542, 'bakufu', '城', 112, 'toba', ['settsu', 'kawachi', 'izumi', 'yamato'], '天下の台所。諸藩の米と金がここに集まる。', 1),
    p('wakayama', '和歌山', 'Wakayama', '紀伊', 1675, 1626, 'kishu', '城', 82, 'second-choshu', ['kii'], '将軍家を出した御三家。紀伊の水軍と林業。', 1),
    p('tottori', '鳥取', 'Tottori', '因幡', 1622, 1236, 'tottori', '城', 50, 'ooda', ['inaba', 'hoki', 'tango', 'tajima'], '山陰の雄。斉昭の子・慶徳が治める。', 1),
    p('okayama', '岡山', 'Okayama', '備前', 1475, 1408, 'okayama', '城', 62, 'funabashi', ['bizen'], '山陽道の要。尊攘の気風が濃い。', 1),
    p('matsue', '松江', 'Matsue', '出雲', 1385, 1139, 'matsue', '城', 46, 'second-choshu', ['izumo', 'oki'], '親藩ながら軍艦を備える、宍道湖の城下。', 1),
    p('hiroshima', '広島', 'Hiroshima', '安芸', 1156, 1340, 'aki', '城', 78, 'first-choshu', ['aki'], '征長の本営が置かれる西国の要。', 1),
    p('choshu', '萩', 'Hagi', '長門', 943, 1256, 'choshu', '城', 84, 'kozanji', ['nagato', 'suo'], '西国の雄藩。軍制改革の熱が藩内を走る。', 1),
    p('tokushima', '徳島', 'Tokushima', '阿波', 1520, 1604, 'tokushima', '城', 58, 'campaign', ['awa_shikoku', 'awaji'], '藍で潤う阿波の城下。', 1),
    p('matsuyama', '松山', 'Matsuyama', '伊予', 1161, 1509, 'matsuyama', '城', 44, 'nihonmatsu', ['iyo'], '四国の親藩。伊予の海を見張る。', 1),
    p('tosa', '高知', 'Kochi', '土佐', 1274, 1641, 'tosa', '城', 68, 'second-choshu', ['tosa'], '海援隊と志士たちが新しい国家像を語る。', 1),
    p('kokura', '小倉', 'Kokura', '豊前', 784, 1338, 'kokura', '城', 46, 'shimonoseki', ['buzen'], '関門海峡を挟み、長州と睨み合う譜代の藩。', 1),
    p('fukuoka', '福岡', 'Fukuoka', '筑前', 662, 1369, 'fukuoka', '城', 74, 'campaign', ['chikuzen', 'chikugo'], '黒田五十二万石。長崎警備を担う。', 1),
    p('saga', '佐賀', 'Saga', '肥前', 604, 1434, 'saga', '城', 76, 'funabashi', ['hizen'], '反射炉と精錬方を擁する、技術先進の雄藩。', 1),
    p('nagasaki', '長崎', 'Nagasaki', '肥前', 472, 1519, 'bakufu', '港', 72, 'satuei', ['hizen'], '出島と海軍伝習所。世界へ開いた窓。', 1),
    p('kumamoto', '熊本', 'Kumamoto', '肥後', 635, 1582, 'kumamoto', '城', 78, 'shirakawa', ['higo'], '難攻不落の銀杏城。', 1),
    p('satsuma', '鹿児島', 'Kagoshima', '薩摩', 474, 1859, 'satsuma', '城', 118, 'satuei', ['satsuma', 'osumi'], '豊かな財政と対外交易を持つ西南の大藩。', 1),
    p('matsumae', '松前', 'Matsumae', '蝦夷地', 3426, 296, 'matsumae', '城', 28, 'hakodate', [], '北前船が集まる、日本でいちばん北の城下。', 1),
    p('nihonmatsu', '二本松', 'Nihonmatsu', '陸奥', 3072, 1261, 'nihonmatsu', '城', 38, 'nihonmatsu', ['mutsu'], '霞ヶ城の名を持つ、奥州街道の要。奥羽への入口を押さえる。'),
    p('iwakitaira', '磐城平', 'Iwakitaira', '磐城', 3103, 1433, 'iwakitaira', '城', 28, 'campaign', ['mutsu'], '浜通りの要。老中・安藤信正の城下。', 1),
    p('takasaki', '高崎', 'Takasaki', '上野', 2652, 1449, 'takasaki', '城', 36, 'katsunuma', ['kozuke'], '中山道と三国街道の分かれ道。生糸の商いで賑わう。'),
    p('sakura', '佐倉', 'Sakura', '下総', 2827, 1702, 'sakura', '城', 38, 'funabashi', ['shimousa', 'kazusa', 'awa_kanto'], '「西の長崎、東の佐倉」とうたわれた蘭学の都。'),
    p('odawara', '小田原', 'Odawara', '相模', 2560, 1720, 'odawara', '城', 38, 'shirakawa', ['sagami', 'izu'], '箱根の関を預かる、東海道の東の口。', 1),
    p('matsushiro', '松代', 'Matsushiro', '信濃', 2520, 1318, 'matsushiro', '城', 40, 'bonari', ['shinano'], '真田十万石。佐久間象山が大砲と電信を試した城下。'),
    p('takada', '高田', 'Takada', '越後', 2591, 1191, 'takada', '城', 42, 'hatcho', ['echigo'], '雁木の続く雪の城下。北陸道と信濃の道が出会う。', 1),
    p('obama', '小浜', 'Obama', '若狭', 1920, 1365, 'obama', '城', 38, 'ooda', ['wakasa'], '鯖街道の始まり。京へ海の幸と報せを運ぶ。', 1),
    p('ogaki', '大垣', 'Ogaki', '美濃', 2078, 1474, 'ogaki', '城', 40, 'katsunuma', ['mino', 'hida'], '水の城下。中山道と北国の道が集まる、東西の要。'),
    p('tsu', '津', 'Tsu', '伊勢', 1981, 1625, 'tsu', '城', 64, 'toba', ['ise', 'shima', 'iga'], '藤堂三十二万石。伊賀を越えれば、京と大坂はすぐそこ。', 1),
    p('himeji', '姫路', 'Himeji', '播磨', 1642, 1434, 'himeji', '城', 58, 'first-choshu', ['harima'], '白鷺の城。西国へ睨みをきかせる譜代の要。', 1),
    p('fukuyama', '福山', 'Fukuyama', '備後', 1342, 1402, 'fukuyama', '城', 44, 'utsunomiya', ['bingo'], '黒船に向き合った老中、阿部正弘の城下。', 1),
    p('bmatsuyama', '備中松山', 'Bitchū-Matsuyama', '備中', 1428, 1347, 'bmatsuyama', '城', 32, 'bonari', ['bitchu'], '雲に浮かぶ山城。山田方谷の改革で、藩の借金が蓄えに変わった。'),
    p('hamada', '浜田', 'Hamada', '石見', 1133, 1189, 'hamada', '城', 28, 'second-choshu', ['iwami'], '石州口の守り。長州と境を接する親藩。', 1),
    p('tsuwano', '津和野', 'Tsuwano', '石見', 1024, 1269, 'tsuwano', '城', 28, 'ooda', ['iwami'], '山あいの小さな城下。養老館の学問が国を動かす。'),
    p('takamatsu', '高松', 'Takamatsu', '讃岐', 1463, 1497, 'takamatsu', '城', 46, 'campaign', ['sanuki'], '海に浮かぶ玉藻の城。瀬戸内の船路を見張る。', 1),
    p('uwajima', '宇和島', 'Uwajima', '伊予', 1047, 1643, 'uwajima', '城', 40, 'satuei', ['iyo'], '伊達宗城の城下。蘭学者を招き、蒸気船を自ら造る。', 1),
    p('tsushima', '対馬', 'Tsushima', '対馬', 509, 1115, 'tsushima', '港', 26, 'shimonoseki', [], '朝鮮への窓口。異国の軍艦が波間に現れる国境の島。', 1),
    p('nakatsu', '中津', 'Nakatsu', '豊前', 817, 1428, 'nakatsu', '城', 38, 'kozanji', ['buzen', 'bungo'], '『解体新書』の前野良沢を出した、蘭学の藩。', 1),
    p('nobeoka', '延岡', 'Nobeoka', '日向', 799, 1720, 'nobeoka', '城', 34, 'funabashi', ['hyuga'], '五ヶ瀬川の河口に開けた、日向の城下。', 1),
    p('toyama', '富山', 'Toyama', '越中', 2340, 1201, 'toyama', '城', 40, 'campaign', ['etchu'], '薬売りが全国を歩き、薬と報せを運ぶ城下。立山を望む。', 1),
    p('matsumoto', '松本', 'Matsumoto', '信濃', 2440, 1378, 'matsumoto', '城', 36, 'bonari', ['shinano'], '黒い天守の城下。木曽路と甲州、北陸への道が出会う。'),
    p('tsuyama', '津山', 'Tsuyama', '美作', 1531, 1318, 'tsuyama', '城', 38, 'ooda', ['mimasaka'], '出雲街道の要。箕作阮甫ら、洋学者を続々と世に出した。'),
    p('obi', '飫肥', 'Obi', '日向', 634, 1926, 'obi', '城', 28, 'second-choshu', ['hyuga'], '杉の山と油津の港に支えられた、日向の南の城下。', 1),
  ];
  /* 隣接はこの1つの表だけが正本。侵攻・進軍の可否も地図の街道もここから作る。3つめが1なら海路、4つめは道の曲げ方（海をまたがないように指定する） */
  B.EDGES = [
    ['ezo', 'hirosaki', 1], ['ezo', 'matsumae', 0, 0.45], ['matsumae', 'hirosaki', 1], ['hirosaki', 'akita'], ['hirosaki', 'morioka'], ['morioka', 'akita'], ['morioka', 'sendai'], ['akita', 'shonai'], ['shonai', 'yonezawa'], ['shonai', 'echigo', 0, -0.2], ['shonai', 'sendai'], ['sendai', 'yonezawa'],
    ['sendai', 'nihonmatsu'], ['sendai', 'iwakitaira'], ['yonezawa', 'nihonmatsu'], ['yonezawa', 'tohoku'], ['nihonmatsu', 'tohoku'], ['nihonmatsu', 'iwakitaira'], ['nihonmatsu', 'utsunomiya'], ['iwakitaira', 'mito'], ['tohoku', 'echigo'], ['tohoku', 'nagaoka'], ['tohoku', 'utsunomiya'],
    ['echigo', 'nagaoka'], ['nagaoka', 'takada'], ['nagaoka', 'takasaki'], ['takada', 'toyama'], ['toyama', 'kaga'], ['toyama', 'matsumoto'], ['takada', 'matsushiro'], ['matsushiro', 'takasaki'], ['matsushiro', 'matsumoto'], ['matsumoto', 'kofu'], ['matsumoto', 'ogaki'], ['takasaki', 'utsunomiya'], ['takasaki', 'edo'], ['kaga', 'fukui'],
    ['mito', 'utsunomiya'], ['mito', 'edo'], ['mito', 'sakura'], ['sakura', 'edo'], ['utsunomiya', 'edo'], ['edo', 'kofu'], ['edo', 'odawara'], ['odawara', 'kofu'], ['odawara', 'sunpu', 0, 0.25], ['kofu', 'sunpu'], ['kofu', 'nagoya'], ['sunpu', 'nagoya'],
    ['nagoya', 'kuwana'], ['nagoya', 'ogaki'], ['ogaki', 'hikone'], ['ogaki', 'fukui'], ['kuwana', 'hikone'], ['kuwana', 'kyoto'], ['kuwana', 'tsu'], ['tsu', 'kyoto'], ['tsu', 'osaka'], ['tsu', 'wakayama'], ['hikone', 'fukui'], ['hikone', 'kyoto'], ['hikone', 'obama'], ['fukui', 'obama', 0, -0.4], ['obama', 'kyoto'], ['obama', 'tottori'],
    ['kyoto', 'osaka'], ['kyoto', 'tottori'], ['osaka', 'wakayama'], ['osaka', 'himeji', 0, 0.18], ['osaka', 'tokushima', 1], ['osaka', 'tosa', 1], ['osaka', 'satsuma', 1], ['wakayama', 'tokushima', 1], ['himeji', 'tottori'], ['himeji', 'okayama'], ['himeji', 'takamatsu', 1],
    ['okayama', 'tsuyama'], ['tsuyama', 'tottori'], ['tsuyama', 'himeji'], ['tsuyama', 'bmatsuyama'], ['tsuyama', 'matsue'], ['okayama', 'fukuyama'], ['okayama', 'bmatsuyama'], ['bmatsuyama', 'fukuyama'], ['bmatsuyama', 'matsue'], ['okayama', 'takamatsu', 1], ['fukuyama', 'hiroshima'], ['fukuyama', 'matsuyama', 1], ['tottori', 'matsue'], ['matsue', 'hiroshima'], ['matsue', 'hamada'], ['hamada', 'hiroshima'], ['hamada', 'tsuwano'], ['hamada', 'choshu'],
    ['tsuwano', 'choshu'], ['tsuwano', 'hiroshima'], ['hiroshima', 'choshu', 0, -0.3], ['hiroshima', 'matsuyama', 1], ['tokushima', 'takamatsu'], ['tokushima', 'tosa'], ['takamatsu', 'matsuyama', 0, -0.3], ['matsuyama', 'tosa'], ['matsuyama', 'uwajima'], ['uwajima', 'tosa'], ['uwajima', 'nobeoka', 1],
    ['tosa', 'satsuma', 1], ['choshu', 'kokura', 1], ['tsushima', 'choshu', 1], ['tsushima', 'fukuoka', 1], ['tsushima', 'nagasaki', 1], ['kokura', 'fukuoka'], ['kokura', 'nakatsu'], ['nakatsu', 'fukuoka'], ['nakatsu', 'kumamoto'], ['nakatsu', 'nobeoka'], ['nobeoka', 'kumamoto'], ['nobeoka', 'satsuma'], ['nobeoka', 'obi', 0, 0.12], ['obi', 'satsuma', 0, -0.35],
    ['fukuoka', 'saga'], ['fukuoka', 'kumamoto'], ['saga', 'nagasaki'], ['saga', 'kumamoto'], ['kumamoto', 'satsuma'], ['nagasaki', 'satsuma', 1],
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
/* own=その年までに持ち主が変わっていた拠点（浜田は慶応二年の戦で長州の手に落ちた）。城の無い藩は、その年代では選べない */
  const ALL = B.FACTIONS.map((x) => x.id), OWN = { hamada: 'choshu' };
  B.SCENARIOS = [
    { id: 'blackships', title: '黒船来航', en: 'The Black Ships', year: 1853, month: 7, copy: '開国か攘夷か。幕末の幕が上がる。', players: ALL, auth: 78, moment: 8, open: 'kurofune', art: 'kurofune' },
    { id: 'ansei', title: '安政の政局', en: 'The Ansei Crisis', year: 1858, month: 6, copy: '条約、朝廷、藩内抗争。政局の綱引きが始まる。', players: ALL, auth: 68, moment: 18, art: 'ansei' },
    { id: 'kyoto', title: '京の政変', en: 'Coup in Kyoto', year: 1863, month: 7, copy: '京都の主導権を巡り、諸藩が武威と策を競う。', players: ALL, auth: 52, moment: 42, art: 'seihen' },
    { id: 'satcho', title: '薩長同盟', en: 'The Satsuma–Choshu Pact', year: 1866, month: 2, copy: '密約の時が迫る。天下の帰趨は戦と外交に委ねられる。', players: ALL, auth: 40, moment: 60, art: 'satcho' },
    { id: 'taisei', title: '大政奉還', en: 'Return of Power', year: 1867, month: 9, copy: '戦わずして政権を返すか、武力で新時代を奪うか。', own: OWN, players: ALL, auth: 30, moment: 70, art: 'taisei' },
    { id: 'boshin', title: '戊辰戦争', en: 'The Boshin War', year: 1868, month: 1, copy: '鳥羽・伏見の銃声が全国を戦火へ巻き込む。', own: OWN, players: ALL, auth: 22, moment: 78, open: 'toba', art: 'toba' },
  ];
  B.ownerAt = (sc, s) => (sc && sc.own && sc.own[s.id]) || s.owner;
  B.SCENARIOS.forEach((sc) => { const live = new Set(B.SITES.map((s) => B.ownerAt(sc, s))); sc.players = sc.players.filter((f) => live.has(f)); });
  /* 藩を選ぶ画面の並べ方。どこにも入っていない藩が無いことは検査が見る */
  B.REGIONS = [
    { id: 'main', name: '主な藩', en: 'Leading domains', list: ['bakufu', 'satsuma', 'choshu', 'tosa', 'saga', 'mito', 'aizu', 'kuwana', 'shonai', 'nagaoka', 'fukui'] },
    { id: 'north', name: '蝦夷・奥羽', en: 'Ezo & Ōu', list: ['matsumae', 'tsugaru', 'nanbu', 'akita', 'sendai', 'yonezawa', 'nihonmatsu', 'iwakitaira'] },
    { id: 'east', name: '関東・甲信越', en: 'Kantō & Kōshin’etsu', list: ['utsunomiya', 'takasaki', 'sakura', 'odawara', 'matsushiro', 'matsumoto', 'takada'] },
    { id: 'mid', name: '北陸・東海・近畿', en: 'Hokuriku, Tōkai & Kinki', list: ['kaga', 'toyama', 'owari', 'ogaki', 'hikone', 'obama', 'tsu', 'kishu', 'himeji'] },
    { id: 'west', name: '中国', en: 'Chūgoku', list: ['tottori', 'okayama', 'tsuyama', 'bmatsuyama', 'fukuyama', 'aki', 'matsue', 'hamada', 'tsuwano'] },
    { id: 'south', name: '四国・九州', en: 'Shikoku & Kyūshū', list: ['tokushima', 'takamatsu', 'matsuyama', 'uwajima', 'kokura', 'nakatsu', 'fukuoka', 'tsushima', 'kumamoto', 'nobeoka', 'obi'] },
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
