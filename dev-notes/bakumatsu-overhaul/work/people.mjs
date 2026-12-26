import fs from 'node:fs';
/* id|名|藩|役|統率,軍略,武勇,政治|志|開国度|没年|いつから|持ち味|見た目（英語・肖像の依頼用） */
const T=`
nakaoka-shintaro|中岡 慎太郎|土佐藩|陸援隊長|82,84,76,82|倒幕 84|70|1867|1861|薩長の間を奔走し、陸援隊を率いた|29, square firm face, broad warm confident smile, dark brown haori over grey kimono, hand on sword hilt, Kyoto rooftops at dusk
yoshimura-torataro|吉村 寅太郎|土佐藩|天誅組総裁|76,68,80,52|尊攘 92|30|1863|1861|土佐を脱藩し、天誅組を率いて大和に挙兵した|26, lean young, intense eyes, simple armor over kimono, white headband, misty Yamato mountains
yamauchi-yodo|山内 容堂|土佐藩|土佐藩主|74,72,60,90|公議政体|78|0|1853|大政奉還を建白した、酒を愛する賢侯|40, aristocratic proud face, holding a sake cup, rich dark green haori with crest, painted screen
okada-izo|岡田 以蔵|土佐藩|剣客|40,34,92,14|尊攘 88|20|1865|1862|人斬りと恐れられた土佐の剣客|25, gaunt dangerous face, messy hair, ragged black kimono, night alley lantern
yoshida-toyo|吉田 東洋|土佐藩|土佐藩参政|72,74,48,90|公武合体|74|1862|1853|藩政を改革し、新おこぜ組を育てた|45, stern intellectual, narrow eyes, formal dark kamishimo, study with books
tani-tateki|谷 干城|土佐藩|土佐藩士|84,80,72,66|倒幕 74|48|0|1861|戊辰の戦を転戦した、筋を曲げぬ武人|30, sturdy, thick eyebrows, stubborn mouth, dark military jacket with sash, campfire smoke
kondo-chojiro|近藤 長次郎|土佐藩|亀山社中|52,62,44,82|倒幕 72|90|1866|1861|饅頭屋から身を起こし、銃と船の買い付けをまとめた|27, clever boyish face, neat kimono, holding a ledger, Nagasaki harbour
okuma-shigenobu|大隈 重信|肥前佐賀藩|佐賀藩士|66,72,42,94|倒幕 72|90|0|1861|英語と財政に明るい、弁舌の人|28, long face, wide confident mouth, striped kimono, western books, Nagasaki light
eto-shinpei|江藤 新平|肥前佐賀藩|佐賀藩士|74,80,58,92|倒幕 80|76|0|1861|脱藩して国事に奔走した、鋭い法の人|30, sharp angular face, piercing eyes, plain worn kimono, wind blown, dark storm sky
soejima-taneomi|副島 種臣|肥前佐賀藩|佐賀藩士|64,70,60,88|倒幕 74|72|0|1861|漢学と国際法に通じ、書をよくした|35, full beard, calm scholarly gaze, dark kimono, calligraphy brush and scrolls
oki-takato|大木 喬任|肥前佐賀藩|佐賀藩士|62,66,48,86|倒幕 66|70|0|1861|沈着に実務をまとめる調整の人|32, round calm face, thick lips, grey kimono, office with documents
sano-tsunetami|佐野 常民|肥前佐賀藩|精煉方|58,76,34,84|雄藩|94|0|1853|蒸気車と蒸気船を造り、後に赤十字を興した|38, kind thoughtful face, engineer samurai, work apron over kimono, small steam engine model
shima-yoshitake|島 義勇|肥前佐賀藩|佐賀藩士|76,66,72,72|倒幕 70|62|0|1854|蝦夷を踏査した、北の道を拓く人|40, weathered explorer face, short beard, fur-trimmed winter coat, snowy Ezo plain
yoshida-toshimaro|吉田 稔麿|長州藩|松陰門下|66,82,74,68|尊攘 90|40|1864|1857|松陰門下四天王の一人。池田屋に散る|22, refined handsome youth, sharp quiet eyes, indigo kimono, small school interior
irie-kuichi|入江 九一|長州藩|松陰門下|70,72,68,66|尊攘 92|38|1864|1857|松陰が最も頼りにした門下四天王の一人|26, honest square face, plain cotton kimono, holding a book, bamboo grove
kijima-matabei|来島 又兵衛|長州藩|遊撃隊総督|84,58,92,36|尊攘 90|22|1864|1853|鬼と呼ばれた老武者。禁門の変で先陣を切った|47, fierce old warrior, bristling beard, traditional black armor and jinbaori, spear, flames behind
sufu-masanosuke|周布 政之助|長州藩|長州藩重臣|72,70,46,88|倒幕 68|74|1864|1853|若い志士たちを庇い、藩政を担った|40, flushed face, loose collar, bold laughing eyes, dark haori, moonlit garden
hirosawa-saneomi|広沢 真臣|長州藩|長州藩士|68,72,54,88|倒幕 80|70|0|1861|薩長の交渉をまとめ、新政府の参議となる|32, composed oval face, dark formal haori, candlelit negotiation room
maebara-issei|前原 一誠|長州藩|松陰門下|78,70,74,68|倒幕 80|52|0|1859|誠実を絵に描いたような、松陰門下の勇士|32, earnest tense face, military haori with white sash, winter pine
shinagawa-yajiro|品川 弥二郎|長州藩|松陰門下|62,64,58,80|倒幕 80|68|0|1861|錦の御旗とトンヤレ節をつくった働き者|24, cheerful lively face, short topknot, holding brocade cloth, workshop
akane-taketo|赤禰 武人|長州藩|奇兵隊総督|72,62,66,64|尊攘 74|46|1866|1861|奇兵隊三代総督。和を求めて疑われた|27, melancholic handsome face, militia jacket, grey seaside dusk
shiraishi-shoichiro|白石 正一郎|長州藩|豪商|46,56,30,86|尊攘 78|60|0|1861|家財を投げうって志士を支えた下関の商人|50, gentle merchant, thin beard, brown merchant kimono, ledger and harbor warehouse
mori-takachika|毛利 敬親|長州藩|長州藩主|76,58,48,82|倒幕 66|60|0|1853|若い才を信じ「そうせい」と任せた藩主|45, plump generous face, gentle eyes, luxurious formal robe with crest, castle hall
nagai-uta|長井 雅楽|長州藩|長州藩重臣|64,72,50,88|公武合体|92|1863|1858|航海遠略策を説いた、雄弁の士|43, dignified handsome, formal kamishimo, holding a petition scroll, court corridor
yamao-yozo|山尾 庸三|長州藩|密航留学生|50,64,46,82|倒幕 72|94|0|1862|英国で造船を学んだ長州五傑の一人|26, young man in ill-fitting western suit, short hair, Glasgow shipyard mist
kirino-toshiaki|桐野 利秋|薩摩藩|薩摩藩士|80,66,97,36|倒幕 84|40|0|1862|中村半次郎。一の太刀で道を開く豪剣|28, handsome bold face, wild hair, hand on long sword, dark blue kimono, smoke and embers
shinohara-kunimoto|篠原 国幹|薩摩藩|薩摩藩士|85,70,84,44|倒幕 80|44|0|1862|寡黙にして果断。戦場で先頭に立つ|30, tall silent man, strong jaw, dark western uniform with red sash, dawn battlefield
murata-shinpachi|村田 新八|薩摩藩|薩摩藩士|78,76,80,72|倒幕 80|78|0|1862|西郷の片腕。風流を解する大器|31, large relaxed man, thoughtful eyes, long hair, dark kimono, holding a small accordion
saigo-judo|西郷 従道|薩摩藩|薩摩藩士|76,68,72,78|倒幕 76|74|0|1862|隆盛の弟。おおらかで人に好かれる|24, broad friendly face, large eyes, black uniform, sunlit sea
kuroda-kiyotaka|黒田 清隆|薩摩藩|薩摩藩士|82,72,78,72|倒幕 78|76|0|1862|敵将の助命に頭を剃った、情の深い指揮官|27, energetic strong face, thick brows, military coat, snowy Hakodate fort
kawaji-toshiyoshi|川路 利良|薩摩藩|薩摩藩士|74,70,76,74|倒幕 72|72|0|1863|規律を重んじ、後に警察を築く|33, stern upright man, neat mustache, dark uniform, lantern lit street
arima-shinshichi|有馬 新七|薩摩藩|精忠組|72,60,88,50|尊攘 94|24|1862|1857|寺田屋に散った精忠組の烈士|36, burning passionate eyes, dark kimono, inn interior with lantern
oyama-tsunayoshi|大山 綱良|薩摩藩|薩摩藩士|76,66,90,58|倒幕 70|40|0|1861|示現流の達人。奥羽の戦で参謀を務めた|42, hard scarred face, dark armor vest over kimono, northern mountains
yoshii-tomozane|吉井 友実|薩摩藩|薩摩藩士|62,74,60,84|倒幕 76|72|0|1859|薩長の密議を支えた京の周旋家|38, gentle clever smile, grey haori, Kyoto tea house
ijichi-masaharu|伊地知 正治|薩摩藩|軍師|78,94,58,66|倒幕 76|58|0|1857|片目と足の不自由を越え、白河・会津を破った軍師|40, one eye closed, sharp thin face, dark haori, maps and candle
kaieda-nobuyoshi|海江田 信義|薩摩藩|薩摩藩士|74,64,86,60|倒幕 74|44|0|1857|精忠組の一人。生麦で止めを刺した剛の者|34, rugged proud face, travel cloak, Tokaido road pines
arimura-jizaemon|有村 次左衛門|薩摩藩|精忠組|52,46,94,24|尊攘 96|18|1860|1857|桜田門外でただ一人、薩摩から加わった|22, resolute young swordsman, white headband, dark kimono, falling heavy snow
togo-heihachiro|東郷 平八郎|薩摩藩|春日丸乗組|78,74,66,54|倒幕 70|76|0|1866|春日丸の砲手。後に海の名将となる|20, calm quiet young naval officer, black navy uniform, warship deck
terashima-munenori|寺島 宗則|薩摩藩|蘭学者|48,72,34,90|雄藩|94|0|1856|医と蘭学を修め、外交の道を開いた|34, scholarly slim face, western coat over kimono, telegraph instrument
matsukata-masayoshi|松方 正義|薩摩藩|薩摩藩士|58,62,60,90|倒幕 68|78|0|1862|几帳面な勘定の才で藩を支える|30, precise serious face, neat dark kimono, abacus and ledger
gessho|月照|朝廷|清水寺の僧|40,54,20,82|尊攘 82|30|1858|1853|西郷とともに海へ身を投じた勤王の僧|45, serene buddhist monk, shaved head, dark robes with purple stole, moonlit sea
tanaka-shinbei|田中 新兵衛|薩摩藩|剣客|42,36,93,16|尊攘 90|18|1863|1861|京を震え上がらせた薩摩の刺客|30, cold hard eyes, scar on cheek, dark kimono, rainy Kyoto night
shimazu-tadayoshi|島津 忠義|薩摩藩|薩摩藩主|70,58,56,76|倒幕 60|72|0|1859|久光の子。薩摩最後の藩主|24, young lord, noble calm face, purple formal robe with cross-in-circle crest, castle
miyabe-teizo|宮部 鼎蔵|熊本藩|肥後勤王党|78,82,78,66|尊攘 92|30|1864|1853|松陰の盟友。肥後の兵学師範|44, dignified strategist, greying temples, dark haori, military treatise, inn at night
kawakami-gensai|河上 彦斎|熊本藩|剣客|46,52,95,30|尊攘 96|12|0|1861|象山を斬った、小柄で静かな剣客|30, small delicate almost feminine face, cold eyes, pale kimono, summer street haze
maki-izumi|真木 和泉|久留米藩|水天宮神官|70,76,56,78|尊攘 96|18|1864|1853|「今楠公」と仰がれた尊攘派の理論家|51, bearded shinto priest, white robe and black eboshi hat, sacred trees
hirano-kuniomi|平野 国臣|福岡藩|福岡藩士|66,70,68,68|尊攘 94|28|1864|1857|「わが胸の燃ゆる思ひ」と詠んだ歌の志士|34, romantic poet samurai, old-style clothing, flute at waist, Sakurajima smoke
kato-shisho|加藤 司書|福岡藩|福岡藩家老|76,72,58,80|尊攘 74|52|1865|1861|薩長の和解に力を尽くした勤王派の家老|35, noble grave face, formal haori, castle garden autumn
nomura-motoni|野村 望東尼|福岡藩|歌人|34,48,14,80|尊攘 70|40|1867|1857|高杉晋作を匿い、最期を看取った女流歌人|60, elderly buddhist nun, white head cloth, gentle wise face, small hermitage with plum blossoms
hashimoto-sanai|橋本 左内|福井藩|蘭医・側近|60,88,34,96|公議政体|96|1859|1855|二十代で国の行く末を描いた早熟の俊才|25, slender delicate intelligent face, clean dark haori, dutch books and globe
yuri-kimimasa|由利 公正|福井藩|福井藩士|64,68,62,92|公議政体|84|0|1861|五箇条の誓文の草案を書いた財政家|33, sturdy practical man, warm eyes, striped kimono, silk bales and coins
takeda-koun|武田 耕雲斎|水戸藩|天狗党総大将|80,72,70,72|尊攘 88|24|1865|1853|老いてなお天狗党を率い、雪の峠を越えた|61, aged noble warrior, white beard, old armor with crest, snowy mountain pass
fujita-koshiro|藤田 小四郎|水戸藩|天狗党|70,62,78,54|尊攘 95|16|1865|1862|東湖の子。二十二歳で筑波山に兵を挙げた|22, fiery handsome youth, white headband, black armor, Mount Tsukuba banners
aizawa-seishisai|会沢 正志斎|水戸藩|水戸学者|46,70,16,88|尊攘 80|30|1863|1853|『新論』で志士たちの心に火をつけた学者|74, very old scholar, long white beard, black kimono, stacks of books
tokugawa-nariaki|徳川 斉昭|水戸藩|前水戸藩主|82,72,66,82|尊攘 84|14|1860|1853|烈公。海防と攘夷を唱えた御三家の雄|55, imposing fierce lord, strong nose, hollyhock crest black robe, great cannon behind
seki-tetsunosuke|関 鉄之介|水戸藩|水戸藩士|72,74,76,48|尊攘 92|20|1862|1857|桜田門外の指揮をとった|36, thin haunted face, straw raincoat, heavy snow, Edo castle gate
kiyokawa-hachiro|清河 八郎|庄内藩|浪士組|72,84,82,70|尊攘 90|34|1863|1857|幕府の金で浪士組をつくり、尊攘の兵に変えた策士|32, handsome cunning face, stylish black haori, half smile, temple hall lanterns
sagara-sozo|相楽 総三|草莽|赤報隊|70,60,70,52|尊攘 86|34|1868|1861|年貢半減を触れて進んだ草莽の隊長|28, idealistic face, red headband, mixed western jacket, winter Nakasendo road
umeda-unpin|梅田 雲浜|草莽|儒者|46,62,34,80|尊攘 92|20|1859|1853|諸国の志士を結び、大獄で最初に捕らわれた|43, thin ascetic scholar, unkempt beard, worn kimono, poor study
rai-mikisaburo|頼 三樹三郎|草莽|儒者|42,58,44,74|尊攘 90|24|1859|1853|山陽の子。詩と酒と憤りの人|34, disheveled poet, tipsy defiant eyes, loose kimono, Kamo river at dusk
sakuma-shozan|佐久間 象山|松代藩|兵学者|56,94,40,84|公武合体|98|1864|1853|「東洋道徳、西洋芸術」。海舟も松陰も学んだ巨人|50, striking large face, deep set eyes, long beard, ornate western style coat, cannon blueprint
fujimoto-tesseki|藤本 鉄石|岡山藩|天誅組総裁|62,68,66,60|尊攘 90|22|1863|1857|絵筆を剣に持ちかえた天誅組の総裁|47, artist samurai, greying beard, ink-stained fingers, armor over robe, mountain temple
matsumoto-keido|松本 奎堂|草莽|天誅組総裁|60,74,58,62|尊攘 90|24|1863|1857|光を失いながら指揮をとった天誅組の知恵|32, blind in one eye with eye cloth, sensitive scholar face, dark armor, forest dusk
nakayama-tadamitsu|中山 忠光|朝廷|公卿・天誅組|60,40,62,50|尊攘 96|14|1864|1861|天誅組の主将に担がれた血気の若き公卿|18, very young court noble, delicate face, armor over court robe, dawn mist
sanjo-sanetomi|三条 実美|朝廷|公卿|56,58,24,90|倒幕 74|52|0|1861|七卿落ちを経て、新政府の頂に立つ|27, elegant court noble, black eboshi, pale silk robe, bamboo blinds
anegakoji-kintomo|姉小路 公知|朝廷|公卿|50,56,40,82|尊攘 84|48|1863|1861|黒豆と呼ばれた、朝廷の若き尊攘派|23, dark complexioned young noble, bright brave eyes, court robe, palace gate at night
furutaka-shuntaro|古高 俊太郎|草莽|枡屋喜右衛門|44,66,40,64|尊攘 88|36|1864|1861|京の商家に化け、志士の武器と密書を守った|35, disguised merchant, calm guarded eyes, shop apron, dark storehouse
ito-kashitaro|伊東 甲子太郎|新選組|御陵衛士|70,76,84,72|尊攘 72|58|1867|1864|学と弁舌を備え、新選組を割った剣客|32, refined handsome intellectual swordsman, elegant grey haori, autumn temple
yamaoka-tesshu|山岡 鉄舟|幕臣|精鋭隊頭|80,72,96,78|公武合体|58|0|1861|単身、官軍の陣を突っ切り、無血開城の道を開いた|32, tall powerful swordsman, calm fearless eyes, plain kimono, zen temple hall
takahashi-deishu|高橋 泥舟|幕臣|槍術師範|72,60,95,62|佐幕 66|44|0|1856|槍は海内無双。将軍の身辺を守りぬいた|33, noble warrior, holding a long spear, grey hakama, dojo with sunlight
nagai-naoyuki|永井 尚志|江戸幕府|若年寄|60,76,36,90|佐幕 66|90|0|1854|海軍と外交を育て、大政奉還の文案に関わった|50, cultured bureaucrat, thin mustache, formal black haori, world map
iwase-tadanari|岩瀬 忠震|江戸幕府|外国奉行|50,80,32,95|佐幕 56|98|1861|1854|列強と渡り合い、通商条約をまとめた俊英|40, brilliant sharp eyes, formal kamishimo, treaty documents, harbor window
okubo-ichio|大久保 一翁|江戸幕府|若年寄|58,74,36,93|公議政体|88|0|1854|いち早く大政奉還を唱え、江戸を戦火から救った|50, wise tired eyes, deep wrinkles, dark haori, Edo castle window
yamanami-keisuke|山南 敬助|新選組|新選組総長|72,74,80,70|佐幕 62|50|1865|1862|隊士にも町衆にも慕われた、穏やかな総長|30, gentle kind face, pale blue haori with white mountain pattern sleeves, spring temple
harada-sanosuke|原田 左之助|新選組|十番隊組長|64,50,92,30|佐幕 82|44|1868|1862|種田流の槍を振るう、短気で情に厚い組長|25, bold grinning face, scar on belly hinted, pale blue haori with white mountain pattern, spear
todo-heisuke|藤堂 平助|新選組|八番隊組長|60,54,90,42|尊攘 60|50|1867|1862|真っ先に斬り込む「魁先生」|21, bright youthful face, forehead bandage, pale blue haori with white mountain pattern, night inn
serizawa-kamo|芹沢 鴨|新選組|筆頭局長|76,48,93,24|尊攘 80|20|1863|1861|鉄扇を手に京を騒がせた豪傑|36, heavyset menacing swordsman, iron war fan, luxurious dark haori, gambling hall light
iba-hachiro|伊庭 八郎|旧幕府軍|遊撃隊|74,60,95,46|佐幕 88|58|1869|1864|隻腕となっても戦い続けた「伊庭の小天狗」|24, beautiful pale swordsman, elegant black western uniform, left arm in sling, sea wind
matsudaira-sadaaki|松平 定敬|桑名藩|京都所司代|74,62,66,72|佐幕 90|58|0|1859|兄・容保とともに京を守り、箱館まで戦った藩主|20, very young lord, delicate noble face, black jinbaori with hollyhock crest, Kyoto gate
sakai-genba|酒井 玄蕃|庄内藩|二番大隊長|92,86,84,62|佐幕 82|60|0|1864|鬼玄蕃。戊辰の戦で一度も負けなかった|25, slender beautiful commander, calm smile, dark haori with inverted big dipper banner behind
suge-sanehide|菅 実秀|庄内藩|庄内藩家老|66,74,46,90|佐幕 72|56|0|1861|敵であった西郷と心を通わせた、庄内の柱|38, honest broad face, plain dark haori, rice fields and snowy Mt Chokai
shibusawa-eiichi|渋沢 栄一|幕臣|一橋家家臣|50,68,54,96|公議政体|92|0|1863|攘夷の志士から幕臣へ。巴里で算盤と論語を結ぶ|27, round cheerful face, bright eyes, half western clothing, Paris exhibition hall
fukuzawa-yukichi|福沢 諭吉|幕臣|洋学者|34,72,40,94|公議政体|100|0|1858|三たび海を渡り、独立自尊を説いた洋学者|32, strong intelligent face, western short coat over kimono, two swords, English dictionary
nakahama-manjiro|中浜 万次郎|幕臣|通詞|48,72,42,80|公議政体|98|0|1853|漂流してアメリカに学んだ、ジョン万次郎|33, tanned sailor-like kind face, kimono with western scarf, sextant, whaling ship
iwasaki-yataro|岩崎 弥太郎|土佐藩|土佐商会|58,66,56,94|雄藩|90|0|1866|商いの才で土佐を支え、海運の王となる|33, big square face, fierce ambitious eyes, dark merchant samurai kimono, steamships at Nagasaki
narasaki-ryo|楢崎 龍|草莽|龍馬の妻|36,58,46,56|倒幕 60|66|0|1864|寺田屋で急を知らせ、龍馬を救った|25, beautiful spirited woman, hair slightly loose, simple indigo kimono, holding a moon lute, inn stairs
otose|お登勢|草莽|寺田屋女将|52,56,30,78|倒幕 60|56|0|1861|志士をわが子のように匿った伏見の女将|36, warm strong innkeeper woman, striped kimono with apron, Fushimi river inn lantern
ikumatsu|幾松|草莽|京の芸妓|38,62,28,80|倒幕 72|60|0|1861|命がけで桂小五郎を守り抜いた芸妓|21, elegant Kyoto geisha, refined makeup, deep red kimono, Sanjo bridge at night
tamamushi-sadayu|玉虫 左太夫|仙台藩|仙台藩士|58,76,44,84|佐幕 66|88|0|1860|世界を見て、奥羽越列藩同盟の理を説いた|44, thoughtful traveler samurai, notebook, dark haori, northern castle
narayama-sado|楢山 佐渡|盛岡藩|盛岡藩家老|80,66,66,78|佐幕 90|32|0|1854|藩の責めを一身に負った、南部の家老|37, dignified tragic face, formal white-collared black robe, falling petals northern castle
kumoi-tatsuo|雲井 龍雄|米沢藩|米沢藩士|60,74,58,70|佐幕 74|56|0|1865|討薩の檄を書いた、奥羽の詩人志士|24, small fierce poet, sharp eyes, dark kimono, writing brush and manifesto
`.trim().split('\n').map(l=>{const [id,name,fa,role,st,id1,open,died,from,trait,look]=l.split('|');return{id,name,faction:fa,role,stats:st.split(',').map(Number),ideology:`${id1} / ${+open>=50?'開国':'攘夷'} ${open}`,trait,died:+died,from:+from,look}});
const ids=new Set();for(const p of T){if(ids.has(p.id))throw Error('dup '+p.id);ids.add(p.id);if(p.stats.length!==4||p.stats.some(x=>!(x>0)))throw Error(p.id);if(!p.look)throw Error('look '+p.id)}
export default T;
if(process.argv[2]==='count')console.log(T.length,[...new Set(T.map(p=>p.faction))].join(' '));
