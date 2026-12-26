/* id|名|藩|役|統率,軍略,武勇,政治|志|開国度|没年|いつから|持ち味|見た目 */
const T=`
niwa-ichigaku|丹羽 一学|二本松藩|二本松藩家老|76,62,66,72|佐幕 88|42|1868|1861|「城を枕に」と徹底抗戦を説き、落城の日に自刃した家老|45, unbending minister, black armor, burning castle behind
otani-narumi|大谷 鳴海|二本松藩|番頭|82,70,84,46|佐幕 80|38|0|1861|「鬼鳴海」と恐れられた、二本松一の戦上手|34, fierce veteran commander, spear, summer battlefield
niwa-nagakuni|丹羽 長国|二本松藩|二本松藩主|62,54,46,66|佐幕 68|44|0|1858|病をおして、城とともに滅びる覚悟を固めた藩主|34, pale ill lord, formal robe with X-shaped crossed crest, stone walls
miura-gondayu|三浦 権太夫|二本松藩|二本松藩士|56,54,80,58|尊攘 78|28|1868|1857|戦に異を唱えながら、主君のために弓を取って散った|31, principled samurai, old-fashioned bow, dawn field
mizoguchi-naomasa|溝口 直正|新発田藩|新発田藩主|58,54,44,70|倒幕 52|64|0|1867|十四歳で藩を継ぎ、板ばさみの中で領民を守る道を選んだ|14, solemn boy lord, formal robe with diamond crest, castle town moat
mizoguchi-hanbei|溝口 半兵衛|新発田藩|新発田藩家老|66,76,50,84|倒幕 58|62|0|1861|同盟と新政府の間で時を稼ぎ、城下を戦火から救った家老|49, shrewd calm minister, formal haori, misty lagoon
tokugawa-yoshikatsu|徳川 慶勝|尾張藩|前尾張藩主|72,64,50,86|公議政体|70|0|1853|写真を愛した御三家の賢侯。征長軍を血を流さずに解いた|40, refined lord, black robe with hollyhock crest, old wooden camera
tanaka-fujimaro|田中 不二麿|尾張藩|尾張藩士|40,60,42,84|倒幕 60|80|0|1861|尾張を勤王にまとめ、のちに学校の制度をつくる|22, bright young official, plain haori, castle with golden dolphins
chiga-yohachiro|千賀 信立|尾張藩|船手頭|62,60,54,60|公武合体|60|0|1853|伊勢の海を預かる、尾張の船手の頭|45, sea-worn official, dark haori, ships in bay
tsuji-shoso|辻 将曹|広島藩|広島藩家老|56,72,38,92|公議政体|74|0|1861|薩長と幕府の間に立ち、大政奉還を推した調停の名人|43, tactful wise minister, grey haori, Hiroshima castle
asano-nagakoto|浅野 長勲|広島藩|広島藩世子|62,60,48,82|公議政体|72|0|1863|小御所会議の決裂を防いだ若殿。「最後の大名」|25, graceful young lord, formal robe with crossed feather crest, palace hall
funakoshi-mamoru|船越 衛|広島藩|広島藩士|64,64,60,72|倒幕 60|66|0|1862|神機隊とともに戊辰を戦った行動の人|25, energetic samurai, militia coat, coastal road
hayashi-tadataka|林 忠崇|請西藩|請西藩主|78,60,82,52|佐幕 92|40|0|1867|みずから脱藩して遊撃隊に加わった、ただ一人の大名|20, gallant young lord turned rebel, light armor and white sash, sea cape
maeda-yoshiyasu|前田 慶寧|加賀藩|加賀藩主|70,58,48,78|公武合体|66|0|1861|百万石を継ぎ、洋学と病院づくりに力を注いだ|34, dignified lord, plum blossom crest robe, great garden
honda-masachika|本多 政均|加賀藩|加賀藩執政|62,62,54,86|公武合体|70|0|1861|藩の洋式化を押し進めた、五万石の筆頭家老|27, powerful young minister, elegant dark haori, castle gate
fukuoka-sozaemon|不破 富太郎|加賀藩|加賀勤王党|52,56,58,64|尊攘 80|32|1864|1861|世子を動かそうとして罪に問われた、加賀勤王党の一人|41, honest reformer, plain kimono, falling snow
tokugawa-mochitsugu|徳川 茂承|紀州藩|紀州藩主|68,56,52,72|佐幕 74|50|0|1858|第二次長州征伐の総督を務めた御三家の主|22, young branch lord, jinbaori with hollyhock crest, war camp
tsuda-izuru|津田 出|紀州藩|紀州藩士|60,82,40,92|雄藩|90|0|1861|身分を問わぬ徴兵と洋式の軍を構想した先駆者|30, visionary reformer, western coat over kimono, army plans
mutsu-date|伊達 千広|紀州藩|国学者|30,58,26,80|尊攘 60|44|0|1853|陸奥宗光の父。史論『大勢三転考』を著した|60, elderly historian poet, grey hair, books
satake-yoshitaka|佐竹 義堯|久保田藩|久保田藩主|72,54,56,72|倒幕 56|48|0|1857|奥羽でただ一つ、四方を敵に回して新政府に立った|42, resolute lord, folding fan crest robe, northern castle
hirata-kanetane|平田 銕胤|久保田藩|国学者|32,56,20,80|尊攘 76|14|0|1853|篤胤の学を継ぎ、全国の草莽を門人に持った|58, serene shinto scholar, white robe, shrine
shibue-atsuyoshi|渋江 内膳|久保田藩|久保田藩家老|74,60,72,58|倒幕 52|44|0|1861|庄内の大隊を相手に城下を守った家老|32, hard-pressed commander, armor, river line battlefield
tsugaru-tsuguakira|津軽 承昭|弘前藩|弘前藩主|64,56,50,70|公武合体|56|0|1859|揺れる藩論をまとめ、箱館の戦を支えた北の藩主|24, earnest young lord, peony crest robe, apple-red dusk over Mt Iwaki
nishidate-heima|西館 平馬|弘前藩|弘前藩士|50,64,46,76|倒幕 56|50|0|1864|京から戻り、同盟を抜けるよう藩を動かした|39, urgent messenger samurai, travel cloak, snowy road
nanbu-toshihisa|南部 利剛|盛岡藩|盛岡藩主|66,50,48,64|佐幕 72|34|0|1853|百姓一揆の続いた藩を立て直そうとした北の大名|30, heavy-hearted lord, facing cranes crest robe, northern mountains
oshima-takato|大島 高任|盛岡藩|鉱山技師|34,82,20,80|雄藩|94|0|1853|釜石に日本初の洋式高炉を築いた「近代製鉄の父」|30, determined engineer, sooty face, blast furnace glow
kamei-koremi|亀井 茲監|津和野藩|津和野藩主|54,62,40,86|倒幕 58|50|0|1853|小さな藩から人材を次々と世に送った学問の殿様|30, studious lord, four-square crest robe, school hall
fukuba-bisei|福羽 美静|津和野藩|国学者|28,64,18,84|倒幕 64|40|0|1861|明治天皇に古典を講じた津和野の国学者|32, small polite scholar, neat haori, classical books
ikeda-yoshinori|池田 慶徳|鳥取藩|鳥取藩主|66,60,54,78|公武合体|38|0|1853|慶喜の兄。攘夷を唱えつつ朝幕の間で悩んだ|27, troubled dignified lord, swallowtail butterfly crest robe, sand dunes
oshima-tomonojo|大島 友之允|対馬藩|対馬藩士|44,66,44,82|尊攘 58|62|0|1861|桂小五郎を匿い、海の向こうとの外交を案じた|36, worldly go-between, dark haori, strait and islands
kono-hironaka|河野 広中|三春藩|郷士|48,58,56,72|倒幕 72|60|0|1866|二十歳で三春を無血開城へ導き、のちに民権の闘士となる|19, burning-eyed youth, plain kimono, spring waterfall cherry
akita-masaaki|秋田 主税|三春藩|三春藩家老|54,68,44,74|公武合体|52|0|1861|幼い主君を助け、三春を戦火から守った後見役|34, cautious guardian minister, formal haori, small castle town
matsudaira-sadayasu|松平 定安|松江藩|松江藩主|64,58,48,72|公武合体|74|0|1853|二隻の軍艦を買い、海の守りを固めた藩主|28, thoughtful lord, hollyhock crest robe, lake at sunset
ohashi-chaemon|大橋 茂右衛門|松江藩|松江藩家老|60,58,52,70|佐幕 60|46|0|1861|鎮撫使の難題に、腹を切る覚悟で藩を救おうとした家老|40, selfless minister, white under-robe, castle moat
hachisuka-narihiro|蜂須賀 斉裕|徳島藩|徳島藩主|68,60,50,78|公武合体|84|1868|1853|将軍の子に生まれ、洋式の軍をととのえた藩主|33, stately lord, manji-free simple oak leaf crest robe, channel whirlpools
inada-kunitane|稲田 邦植|徳島藩|洲本城代|58,54,56,58|倒幕 66|44|0|1865|淡路を預かり、勤王に奔った稲田家の若き当主|13 to 15 looking young castellan, formal haori, island castle
ii-naonori|井伊 直憲|彦根藩|彦根藩主|60,54,50,68|公武合体|52|0|1860|父の横死のあと、赤備えの家を新しい時代へ導いた|18, pale serious young lord, red armor behind, lake castle
okamoto-kosekian|岡本 黄石|彦根藩|彦根藩家老|44,70,34,84|公議政体|56|0|1853|藩論を勤王へ転じさせた、詩をよくする家老|50, poetic old minister, brush and paper, Lake Biwa
matsudaira-katsushige|松平 勝成|松山藩|松山藩主|56,50,46,66|佐幕 74|48|0|1858|長州へ兵を出し、敗れて罪を負った四国の親藩の主|30, worried lord, hollyhock crest robe, hilltop castle
uchinaka-nakaba|三上 是庵|松山藩|儒者|34,66,26,82|公武合体|44|0|1861|恭順を説いて、松山を戦から救った儒者|48, stern persuasive scholar, plain robe, castle hall
shimamura-shizuo|島村 志津摩|小倉藩|小倉藩家老|84,78,76,64|佐幕 70|56|0|1853|城を焼いたあとも山にこもり、長州軍を苦しめた名将|33, brilliant resilient commander, armor and jinbaori, mountain pass
koiemiya-minbu|小宮 民部|小倉藩|小倉藩家老|56,60,44,72|佐幕 72|48|0|1861|落城の責めを背負った小倉の執政|43, burdened official, dark haori, burning castle far
kuroda-nagahiro|黒田 長溥|福岡藩|福岡藩主|64,68,46,84|公武合体|94|0|1853|「蘭癖大名」。種痘と写真と蒸気機関を愛した|42, curious lord, wisteria crest robe, glass instruments
hosokawa-morihisa|細川 護久|熊本藩|熊本藩世子|62,60,52,80|公議政体|70|0|1861|横井小楠の弟子たちと藩政を改めた若殿|23, liberal young lord, nine-stars crest robe, castle keep
todoroki-buhei|轟 武兵衛|熊本藩|肥後勤王党|60,64,74,58|尊攘 86|24|0|1853|宮部鼎蔵とともに肥後の勤王を率いた兵学者|40, stout strategist, heavy brows, military scroll
ikeda-mochimasa|池田 茂政|岡山藩|岡山藩主|60,54,50,74|尊攘 62|30|0|1863|慶喜の弟でありながら、長州を庇いつづけた藩主|24, conflicted young lord, butterfly crest robe, garden lake
hanabusa-yoshitada|花房 義質|岡山藩|留学生|36,60,40,80|公議政体|92|0|1861|若くして海を渡り、のちに外交官となる|19, polite young traveler, western suit, steamship
arima-yorishige|有馬 頼咸|久留米藩|久留米藩主|60,54,48,70|公武合体|68|0|1853|多くの蒸気船を買い入れた筑後の藩主|34, ambitious lord, dragon-gall crest robe, steamships
toda-tadayuki|戸田 忠至|宇都宮藩|宇都宮藩家老|48,66,40,84|公武合体|50|0|1861|荒れた天皇陵の修復をやりとげた宇都宮の家老|52, diligent official, survey scroll, ancient tomb mound
kogushi-gorou|県 信緝|宇都宮藩|宇都宮藩家老|58,70,48,82|倒幕 54|54|0|1861|「勇記」の名で知られ、城下の戦をくぐり抜けた才人|38, clever loyal official, dark haori, ruined castle town
matsumae-takahiro|松前 崇広|松前藩|松前藩主・老中|64,68,56,82|佐幕 60|92|1866|1853|北の海を守り、外様から老中にのぼった異才|24 to 35 looking able lord, crest robe, northern sea fort
shimizu-kyosuke|下国 東七郎|松前藩|松前藩士|58,58,64,64|倒幕 58|52|0|1864|藩政を覆し、松前を新政府の側へ導いた正議隊の中心|38, forceful northern samurai, fur collar, snowy port
matsudaira-yoritoshi|松平 頼聰|高松藩|高松藩主|58,52,48,68|佐幕 70|48|0|1861|水戸の分家。鳥羽伏見で朝敵とされ、苦しい選択を迫られた|27, anxious young lord, hollyhock crest robe, Seto inland sea
nagatani-koiji|長谷川 宗右衛門|高松藩|高松藩士|44,58,52,66|尊攘 78|30|0|1853|大獄に連なり、讃岐から勤王を唱えつづけた|50, stubborn aging loyalist, plain kimono, pine coast
tachibana-akitomo|立花 鑑寛|柳川藩|柳川藩主|60,54,54,68|公武合体|52|0|1853|宗茂の家を継ぎ、水郷の藩を戊辰へ導いた|24, calm lord, hanging wisteria style crest robe, canals
kohara-tesshin|小原 鉄心|大垣藩|大垣藩家老|66,78,52,88|倒幕 54|78|0|1853|梅と酒を愛し、藩論を一夜で変えて大垣を救った|36, jovial cultured minister, sake flask, plum blossoms
todo-takayuki|藤堂 高猷|津藩|津藩主|64,54,46,72|公武合体|46|0|1853|山崎の砲台で鳥羽伏見の流れを変えた、大藩の主|40, pragmatic lord, ivy crest robe, river fort
saito-setsudo|斎藤 拙堂|津藩|儒者|26,64,20,84|公議政体|80|1865|1853|種痘と洋学を藩に広めた名文家の儒者|56, elegant old scholar, brush, river valley
hotta-masamoto|堀田 正倫|佐倉藩|佐倉藩主|48,50,40,70|佐幕 60|86|0|1860|父・正睦の蘭学の都・佐倉を継いだ|14 to 17 looking gentle young lord, formal robe, medical school hall
sato-taizen|佐藤 泰然|佐倉藩|蘭医|26,62,20,82|雄藩|96|0|1853|順天堂を開いた名医。松本良順の父|49, distinguished surgeon, medical instruments, black haori
`.trim().split('\n').map(l=>{const [id,name,fa,role,st,id1,open,died,from,trait,look]=l.split('|');return{id,name,faction:fa,role,stats:st.split(',').map(Number),ideology:`${id1} / ${+open>=50?'開国':'攘夷'} ${open}`,trait,died:+died,from:+from,look}});
export default T;
