/* 幕末風雲記 — 名のある隊・軍艦・諸藩からの申し入れのデータと、忠誠のものさし */
(function (root) {
  'use strict';
  const B = root.BAKU;
  /* ---- 名のある隊。home=組める藩（null はどの藩でも） perk: shoot/melee/shell=威力 guard=受ける損害の減り move=足 night=夜でも狙える steady=士気が落ちにくい */
  const c = (id, name, en, kind, home, year, cost, tint, perk, desc) => ({ id, name, en, kind, home, year, cost, tint, perk, desc });
  B.CORPS = [
    c('kiheitai', '奇兵隊', 'Kiheitai', 'rifle', ['choshu'], 1863, 190, '#3f7f5a', { shoot: 0.1, move: 1 }, '高杉晋作が身分を問わず集めた銃隊。足が速く、銃撃もうまい'),
    c('yugekitai', '遊撃隊', 'Yūgekitai', 'blade', ['choshu', 'bakufu'], 1863, 150, '#5d7f8a', { melee: 0.18, move: 1 }, '敵の横腹を突く斬り込みの隊'),
    c('shinsengumi', '新選組', 'Shinsengumi', 'blade', ['bakufu', 'aizu'], 1863, 200, '#5fa9bd', { melee: 0.3, night: 1 }, '京の町で鍛えた剣客たち。夜の斬り合いにめっぽう強い'),
    c('denshutai', '伝習隊', 'Denshūtai', 'rifle', ['bakufu'], 1867, 260, '#3b4f8f', { shoot: 0.24 }, '仏国の教官が仕込んだ洋式歩兵。一斉射撃が揃う'),
    c('shohotai', '衝鋒隊', 'Shōhōtai', 'rifle', ['bakufu', 'nagaoka'], 1868, 200, '#6a4d7d', { shoot: 0.1, melee: 0.15, steady: 1 }, '古屋佐久左衛門が率い、各地を転戦した歴戦の隊'),
    c('ichibankotai', '城下一番小隊', 'First Company', 'blade', ['satsuma'], 1867, 230, '#8b2f2a', { melee: 0.32 }, '一の太刀にすべてを懸ける薩摩の斬り込み隊'),
    c('gaijo', '外城四番隊', 'Fourth Outer Company', 'rifle', ['satsuma'], 1867, 220, '#c07a24', { shoot: 0.16, steady: 1 }, '郷士で固めた銃隊。撃たれても崩れない'),
    c('jinshotai', '迅衝隊', 'Jinshōtai', 'rifle', ['tosa'], 1868, 230, '#6f4aa8', { shoot: 0.12, melee: 0.12, move: 1 }, '板垣退助が率いた土佐の主力。攻めの足が速い'),
    c('sagaho', '佐賀砲隊', 'Saga Artillery', 'gun', ['saga'], 1865, 280, '#2b8d95', { shell: 0.28 }, '精煉方で学んだ砲術家たち。狙いが正確'),
    c('tenguto', '天狗党', 'Tengu Party', 'blade', ['mito'], 1864, 150, '#5b7f3b', { melee: 0.2, steady: 1 }, '尊王攘夷を掲げ筑波山に立った水戸の志士'),
    c('suzakutai', '朱雀隊', 'Suzakutai', 'rifle', ['aizu'], 1868, 200, '#b5473a', { shoot: 0.12, steady: 1 }, '会津の軍制の主力となった、壮年の藩士の隊'),
    c('raijintai', '雷神隊', 'Raijintai', 'rifle', ['kuwana'], 1868, 220, '#a8508a', { shoot: 0.14, guard: 0.15 }, '立見尚文が率い、寡兵で官軍を悩ませた隊'),
    c('hagun', '二番大隊', 'Second Battalion', 'rifle', ['shonai'], 1868, 230, '#4b5a78', { shoot: 0.12, melee: 0.15, steady: 1 }, '酒井玄蕃の率いる庄内の大隊。北斗を逆さに染めた旗は負けを知らない'),
    c('nagaokahei', '長岡洋式大隊', 'Nagaoka Battalion', 'rifle', ['nagaoka'], 1867, 230, '#c06a36', { shoot: 0.2 }, '河井継之助が新式銃で固めた、小藩とは思えぬ精兵'),
    c('nohei', '農兵隊', 'Farmer Militia', 'rifle', null, 1863, 90, '#8a7a4e', { guard: 0.08 }, '村々から募った銃隊。安く組めて、土地の守りに向く'),
    c('kihei', '洋式騎兵隊', 'Western Cavalry', 'horse', null, 1865, 210, '#7b5b3a', { melee: 0.15, move: 1 }, '西洋の馬術と騎兵銃を学んだ馬上の隊'),
    c('hoheitai', '大砲方', 'Gun Company', 'gun', null, 1859, 160, '#5f6670', { shell: 0.14 }, '砲術に明るい者を集めた砲兵の一隊'),
  ];
  B.CORPS_MAX = 5; B.CORPS_FIELD = 3; B.CORPS_LV = [0, 3, 8, 15, 24]; B.corpsById = Object.fromEntries(B.CORPS.map((x) => [x.id, x]));

  /* ---- 軍艦。hull=耐久 armor=受ける損害の減り carry=運べる兵 up=毎月の費用 */
  const s = (id, name, en, year, modern, cost, hull, speed, power, range, armor, carry, up, desc, more) => Object.assign({ id, name, en, year, modern, cost, hull, speed, power, range, armor, carry, up, desc, snd: 'broadside', rain: 0.9, arc: 0, splash: 0, wall: 1 }, more);
  B.SHIPS = [
    s('steamer', '蒸気輸送船', 'Steam transport', 1855, 16, 280, 320, 4, 0.72, 3, 0, 2400, 7, '兵をたくさん運べる外輪船。砲は少ない'),
    s('gunboat', '砲艦', 'Gunboat', 1862, 32, 480, 380, 5, 1.05, 4, 0.05, 900, 11, '小回りがきき、足が速い。湾内の戦いに向く'),
    s('corvette', '蒸気コルベット', 'Steam corvette', 1857, 42, 780, 560, 4, 1.22, 4, 0.1, 1300, 16, '舷側に砲を並べた主力艦。攻守の釣り合いがよい'),
    s('kaiyo', '開陽丸', 'Kaiyō Maru', 1867, 60, 1350, 840, 4, 1.68, 5, 0.14, 1800, 23, 'オランダで造られた最新鋭の大艦。二十六門の砲で遠くから撃つ', { one: true, home: { bakufu: 16 } }),
    s('kotetsu', '甲鉄艦', 'Ironclad Kōtetsu', 1868, 62, 1650, 900, 4, 1.5, 4, 0.44, 900, 27, '鉄の板で覆われた装甲艦。並の砲弾は跳ね返す', { one: true }),
  ];
  B.shipById = Object.fromEntries(B.SHIPS.map((x) => [x.id, x])); B.FLEET_MAX = 5;
  /* 諸藩が史実で持っていた主な船 */
  B.FLEETS = {
    bakufu: [['観光丸', 'steamer', 1855], ['咸臨丸', 'corvette', 1857], ['回天丸', 'corvette', 1866], ['開陽丸', 'kaiyo', 1867]], satsuma: [['天佑丸', 'steamer', 1860], ['春日丸', 'corvette', 1867]], choshu: [['壬戌丸', 'steamer', 1862], ['丙寅丸', 'gunboat', 1866]], saga: [['電流丸', 'corvette', 1858], ['孟春丸', 'gunboat', 1868]], tosa: [['夕顔丸', 'steamer', 1867]],
    fukui: [['黒龍丸', 'steamer', 1863]], kaga: [['発機丸', 'steamer', 1862]], kishu: [['明光丸', 'steamer', 1864]], aki: [['万年丸', 'gunboat', 1866]], kumamoto: [['万里丸', 'steamer', 1864]], akita: [['高雄丸', 'steamer', 1868]],
  };
  B.SHIP_NAMES = ['朝霧丸', '海門丸', '飛雲丸', '黒潮丸', '白鷺丸', '暁丸', '雷鳴丸', '北辰丸', '玄海丸', '青嵐丸'];

  /* ---- 諸藩からの申し入れ。when=届く条件 w=届きやすさ yes/no=答え（fx は R.apply と同じ形。rel は相手の藩への友好） */
  const near = (S, f, R) => R.sitesOf(S, f).some((x) => R.LINK[x.id].some((n) => S.control[n.id] === S.faction)), noBaku = (f) => f !== 'bakufu';
  B.OFFERS = [
    { id: 'pact', title: '密約の誘い', en: 'An offer of alliance', w: 3, when: (S, f) => !S.pact[f] && S.rel[f] >= 26, text: (n) => `${n}の家老が、夜更けに藩邸を訪ねてきた。「互いに兵を向けぬと、約を交わしたい」`, yes: { label: '約を交わす', rel: 8, fx: { prestige: 1 }, pact: 1, log: '密約が成った。' }, no: { label: '時期ではないと断る', rel: -5, fx: {}, log: '使者は静かに席を立った。' } },
    { id: 'marry', title: '縁組の話', en: 'A marriage proposal', w: 2, when: (S, f) => S.rel[f] >= 34 && !S.flags['wed_' + f] && noBaku(f), text: (n) => `${n}から、両家の縁組を望む書状が届いた。支度には相応の金が要る。`, yes: { label: '縁を結ぶ', need: 90, rel: 22, fx: { gold: -90, prestige: 3 }, flag: 'wed_', log: '両家は縁で結ばれた。' }, no: { label: '丁重に辞退する', rel: -4, fx: {}, log: '縁談は流れた。' } },
    { id: 'loan', title: '金子の借り入れ', en: 'A request for a loan', w: 3, when: (S, f) => S.rel[f] >= -5 && S.gold >= 160 && noBaku(f), text: (n) => `${n}は凶作で蔵が空になったという。「百二十両、必ずお返しする」と頭を下げた。`, yes: { label: '百二十両を貸す', need: 120, rel: 13, fx: { gold: -120, prestige: 1 }, debt: 150, log: '百二十両を貸した。半年のうちに返す約束だ。' }, no: { label: '蔵の都合を理由に断る', rel: -5, fx: {}, log: '使者は肩を落として帰った。' } },
    { id: 'aid', title: '援軍の頼み', en: 'A plea for troops', w: 3, when: (S, f, R) => S.rel[f] >= 5 && (S.year >= 1863) && R.troopsOf(S, S.faction) > 3000, text: (n) => `${n}の領内で一揆が燃え広がった。「兵をお貸しいただきたい」`, yes: { label: '兵を送る', rel: 16, fx: { troops: -260, prestige: 4, drill: 2 }, log: '兵は務めを果たした。帰らぬ者もいた。' }, no: { label: '自領が手薄になると断る', rel: -9, fx: {}, log: '頼みを断った。' } },
    { id: 'levy', title: '公儀の手伝い普請', en: "The shogunate's levy", w: 3, only: 'bakufu', when: (S) => S.faction !== 'bakufu' && S.auth >= 30 && !S.flags.boshin, text: () => '幕府から、海防と普請の費用を差し出すよう命が下った。断れば睨まれる。', yes: { label: '命に従う', need: 100, rel: 10, fx: { gold: -100, auth: 2, people: -1 }, log: '御用を務め、公儀の覚えはめでたい。' }, no: { label: '勝手向き不如意と断る', rel: -13, fx: { prestige: 2, auth: -2, moment: 2, hanron: 2 }, log: '断りの書状に、江戸の老中は眉をひそめた。' } },
    { id: 'gun', title: '武器商人の口利き', en: 'An arms deal', w: 3, when: (S, f, R) => ['satsuma', 'saga', 'choshu', 'tosa', 'nagaoka', 'fukui'].includes(f) && S.rel[f] >= 12 && R.bargain(S), text: (n, S, R) => { const x = R.bargain(S); return `${n}が武器商人を引き合わせてくれるという。「${x.w.name}を、${x.price}両でそろえましょう」（常の値 ${x.cost}両）`; }, yes: { label: '話に乗る', deal: true, rel: 5, fx: { foreignDependency: 2 }, log: '荷が港に着いた。' }, no: { label: 'いまは見送る', rel: 0, fx: {}, log: '話は流れた。' } },
    { id: 'border', title: '国境の争い', en: 'A border dispute', w: 3, when: (S, f, R) => S.rel[f] < 12 && noBaku(f) && near(S, f, R), text: (n) => `国境の山林をめぐり、${n}の村と当藩の村が争った。${n}は詫びを求めている。`, yes: { label: '詫び金を出して収める', need: 60, rel: 12, fx: { gold: -60, prestige: -2 }, log: '争いは収まった。' }, no: { label: '非は相手にあると突っぱねる', rel: -12, fx: { prestige: 3, people: 1 }, log: '国境に緊張が走った。' } },
    { id: 'exile', title: '追われる志士', en: 'A fugitive samurai', w: 3, when: (S, f, R) => S.rel[f] < 40 && S.roster.length < 14 && !!R.exile(S, f), text: (n, S, R, f) => `${n}を脱藩した${R.person(R.exile(S, f)).name}が、当藩の門を叩いた。${n}は引き渡しを求めている。`, yes: { label: '匿って召し抱える', rel: -18, fx: { prestige: 1 }, take: true, log: '追手を退け、藩に迎え入れた。' }, no: { label: '引き渡す', rel: 10, fx: { prestige: -2 }, log: '縄目の背中を、若い藩士たちが黙って見送った。' } },
    { id: 'study', title: '留学生の相談', en: 'Students abroad', w: 2, when: (S, f) => S.year >= 1862 && ['satsuma', 'choshu', 'fukui', 'saga', 'bakufu'].includes(f) && S.rel[f] >= 15, text: (n) => `${n}がひそかに若者を英国へ送るという。「貴藩の若者も、ともに乗せてはどうか」`, yes: { label: '若者を送り出す', need: 110, rel: 8, fx: { gold: -110, modern: 6, foreignDependency: 2 }, log: '若者たちは名を変え、夜の船で海へ出た。' }, no: { label: '国禁を理由に断る', rel: -3, fx: {}, log: '話は聞かなかったことにした。' } },
  ];
  B.offerById = Object.fromEntries(B.OFFERS.map((x) => [x.id, x]));

  /* ---- 人物の志。藩論（0=佐幕 100=倒幕）のどこに心があるか */
  B.heart = (p) => { const m = /(\S+?)\s*(\d+)?\s*\//.exec(p.ideology || '') || [], n = +m[2] || 70; return m[1] === '佐幕' ? 50 - n / 2 : m[1] === '倒幕' || m[1] === '尊攘' ? 45 + n / 2 : m[1] === '旧幕府支援' ? 8 : 46; };
})(typeof window !== 'undefined' ? window : globalThis);
