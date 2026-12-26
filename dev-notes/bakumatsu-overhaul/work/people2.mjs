/* id|名|藩|役|統率,軍略,武勇,政治|志|開国度|没年|いつから|持ち味|見た目 */
const T=`
kawamura-sumiyoshi|川村 純義|薩摩藩|薩摩藩士|80,72,76,62|倒幕 74|70|0|1861|鳥羽伏見から会津まで先鋒をつとめた、海を知る将|31, firm jaw, dark military coat, sea fort
nozu-shizuo|野津 鎮雄|薩摩藩|薩摩藩士|82,66,82,48|倒幕 76|48|0|1862|弟・道貫とともに砲火の中を進んだ豪胆な将|32, thick beard, dark uniform, battlefield haze
nozu-michitsura|野津 道貫|薩摩藩|薩摩藩士|80,72,80,50|倒幕 74|50|0|1862|後に「鬼将軍」と呼ばれる、攻めの名手|26, sharp mustache, dark uniform, dawn field
masumitsu-kyunosuke|益満 休之助|薩摩藩|密使|52,72,78,60|倒幕 82|50|1868|1861|江戸を騒がせ、のちに山岡鉄舟の道案内を務めた|26, sly alert face, travel clothes, Edo rooftops at night
imuta-shohei|伊牟田 尚平|薩摩藩|密使|48,56,82,40|尊攘 86|24|0|1860|ヒュースケン襲撃に加わり、江戸の薩摩屋敷で動いた|34, hard hungry face, dark kimono, foggy street
saisho-atsushi|税所 篤|薩摩藩|薩摩藩士|54,58,48,86|倒幕 70|62|0|1857|西郷・大久保と並び「薩南の三傑」と称された能吏|38, composed round face, neat grey haori, office
katsura-hisatake|桂 久武|薩摩藩|薩摩藩家老|68,66,52,84|倒幕 72|66|0|1859|西郷の心の友。薩長の盟約に立ち会った家老|35, gentle noble face, dark haori, garden
mori-arinori|森 有礼|薩摩藩|密航留学生|38,58,40,86|雄藩|98|0|1864|十七歳で英国へ渡り、後に学校の仕組みをつくる|19, bright young man in western suit, London mist
beppu-shinsuke|別府 晋介|薩摩藩|薩摩藩士|72,54,86,38|倒幕 76|38|0|1866|桐野の従弟。先駆けを競った若武者|20, brave youth, red-lined military jacket, smoke
kabayama-sukenori|樺山 資紀|薩摩藩|薩摩藩士|76,64,78,56|倒幕 70|58|0|1863|向こう気の強さで知られた、のちの海軍の将|27, bold thick brows, navy coat, waves
takasaki-masakaze|高崎 正風|薩摩藩|薩摩藩士|44,64,42,84|公武合体|60|0|1861|八月十八日の政変で会津との橋渡しをした歌人|27, refined poet face, light purple haori, Kyoto palace
nakahara-yusuke|中原 猶介|薩摩藩|蘭学者・海軍|66,88,48,70|雄藩|94|1868|1853|反射炉から水雷まで手がけた、薩摩随一の技術家|32, scholarly engineer, rolled blueprint, reverberatory furnace
narahara-shigeru|奈良原 繁|薩摩藩|薩摩藩士|64,56,86,56|公武合体|42|0|1859|寺田屋の鎮撫に遣わされた剣の使い手|29, grave swordsman, dark kimono, inn stairs shadow
shibayama-aijiro|柴山 愛次郎|薩摩藩|精忠組|48,54,72,48|尊攘 92|22|1862|1859|江戸詰めの若手をまとめ、寺田屋に散った|26, earnest youthful face, blue kimono, lantern light
nabeshima-naohiro|鍋島 直大|肥前佐賀藩|佐賀藩主|68,62,48,78|雄藩|88|0|1861|父・閑叟の築いた洋式軍を率いて戊辰に臨んだ|20, young lord, blue formal robe with apricot leaf crest, castle
edayoshi-shinyo|枝吉 神陽|肥前佐賀藩|国学者|46,72,40,86|尊攘 72|44|1862|1853|義祭同盟を結び、佐賀の俊英を育てた師|35, imposing scholar, long hair, books and shrine
nakamuta-kuranosuke|中牟田 倉之助|肥前佐賀藩|佐賀海軍|76,78,60,62|倒幕 66|86|0|1858|朝陽丸の艦長として箱館の海で戦った|29, weathered naval officer, dark coat, ship deck
tanaka-hisashige|田中 久重|肥前佐賀藩|からくり師|30,82,16,72|雄藩|96|0|1853|「からくり儀右衛門」。万年時計と蒸気機関をつくった|60, elderly inventor, spectacles, clockwork and gears
motojima-todayu|本島 藤太夫|肥前佐賀藩|砲術家|62,84,44,66|雄藩|84|0|1853|長崎の台場と反射炉を築いた、鉄と砲の人|42, serious artillery engineer, foundry glow
nakano-hozo|中野 方蔵|肥前佐賀藩|佐賀藩士|42,64,46,74|尊攘 82|34|1862|1857|江藤・大木の親友。江戸の獄に倒れた才子|26, slim intense student, plain kimono, lamp light
kume-kunitake|久米 邦武|肥前佐賀藩|佐賀藩士|30,58,28,84|雄藩|84|0|1861|後に世界一周の記録『米欧回覧実記』を残す学究|24, gentle young historian, brush and notebook
sasaki-takayuki|佐々木 高行|土佐藩|大監察|62,68,46,84|公議政体|62|0|1861|日記を欠かさぬ土佐の目付。長崎で龍馬と交わる|32, strict inspector, dark haori, Nagasaki office
fukuoka-takachika|福岡 孝弟|土佐藩|土佐藩参政|54,70,44,90|公議政体|78|0|1861|大政奉還を説き、五箇条の誓文に筆を入れた|32, polished statesman, formal kamishimo, document
hirai-shujiro|平井 収二郎|土佐藩|土佐勤王党|58,62,64,64|尊攘 88|24|1863|1861|京の周旋に奔走し、切腹を命じられた勤王党の幹部|27, proud defiant face, dark kimono, bamboo shadows
mazaki-tetsuma|間崎 哲馬|土佐藩|土佐勤王党|46,68,44,72|尊攘 86|34|1863|1861|詩文に秀でた、勤王党きっての学者|28, scholar rebel, ink brush, dim room
nasu-shingo|那須 信吾|土佐藩|天誅組|64,48,90,34|尊攘 90|18|1863|1861|「天狗様」と呼ばれた俊足の豪傑。鷲家口に散る|34, huge muscular warrior, spear, mountain forest
mochizuki-kameyata|望月 亀弥太|土佐藩|神戸海軍塾|46,48,74,44|尊攘 82|56|1864|1862|勝海舟の海軍塾に学び、池田屋に倒れた|25, sea-tanned youth, plain kimono, harbor
kitazoe-kitsuma|北添 佶摩|土佐藩|土佐脱藩浪士|52,62,72,54|尊攘 80|60|1864|1861|蝦夷地をめぐり、北の開拓を夢みた|29, rugged traveler, fur collar, northern coast
sawamura-sonojo|沢村 惣之丞|土佐藩|海援隊士|48,60,62,68|倒幕 72|84|1868|1862|龍馬とともに脱藩し、英語と航海術を修めた|25, thoughtful youth, half western clothing, Nagasaki pier
nagaoka-kenkichi|長岡 謙吉|土佐藩|海援隊書記|34,66,30,84|公議政体|90|0|1861|船中で新国家の案を書き留めた海援隊の筆|33, doctor-scholar, writing brush, ship cabin lamp
ike-kurata|池 内蔵太|土佐藩|亀山社中|58,54,82,46|尊攘 84|54|1866|1861|幾度の戦をくぐり抜け、船の難破で没した|25, cheerful battle-worn youth, headband, stormy sea
hijikata-hisamoto|土方 久元|土佐藩|土佐脱藩浪士|50,64,54,80|倒幕 80|50|0|1861|三条実美に従い、薩長の和解に走った|33, patient honest face, travel hat, coastal road
tanaka-mitsuaki|田中 光顕|土佐藩|陸援隊士|56,58,68,68|倒幕 82|50|0|1861|高杉に師事し、陸援隊を支えた|24, keen youth, dark haori, snowy mountain
kataoka-kenkichi|片岡 健吉|土佐藩|迅衝隊|78,66,68,66|倒幕 66|60|0|1863|迅衝隊の半大隊を率いた、信義の人|24, upright calm officer, dark uniform, campfire
kiyooka-michinosuke|清岡 道之助|土佐藩|野根山二十三士|58,52,62,54|尊攘 84|26|1864|1861|武市の釈放を求めて野根山に立てこもった郷士|31, resolute country samurai, simple armor, mountain barrier
kawada-shoryo|河田 小龍|土佐藩|絵師|22,60,18,76|雄藩|96|0|1853|万次郎の話を絵に描き、龍馬に海の道を説いた|30, painter with brush, world map sketch
hirai-kao|平井 加尾|土佐藩|土佐藩士の妹|28,52,30,68|尊攘 70|40|0|1859|京の公家屋敷に仕え、志士の連絡を助けた|22, elegant spirited woman, pale kimono, Kyoto mansion
fukuhara-echigo|福原 越後|長州藩|長州藩家老|68,52,60,64|尊攘 74|34|1864|1853|禁門の変の責めを負って腹を切った三家老の一人|49, solemn aged minister, formal armor, red sunset
kunishi-shinano|国司 信濃|長州藩|長州藩家老|76,58,74,58|尊攘 78|32|1864|1861|二十二歳で兵を率い、京へ上った若き家老|22, noble young commander, ornate armor, Kyoto smoke
masuda-danjo|益田 右衛門介|長州藩|長州藩家老|70,62,52,72|尊攘 76|38|1864|1853|松陰に学び、藩命を背負って自刃した家老|31, dignified sorrowful minister, black robe, castle room
terashima-chuzaburo|寺島 忠三郎|長州藩|松陰門下|54,58,70,54|尊攘 90|32|1864|1859|久坂と刺し違えて鷹司邸に散った松陰門下|21, pure earnest youth, white headband, embers
nomura-yasushi|野村 靖|長州藩|松陰門下|50,62,54,74|倒幕 78|56|0|1859|入江九一の弟。師の遺書『留魂録』を守り伝えた|22, bright serious youth, letter in hand
tokiyama-naohachi|時山 直八|長州藩|奇兵隊参謀|78,74,80,48|倒幕 82|44|1868|1861|北越・朝日山で先頭に立って倒れた奇兵隊の柱|28, fearless grin, militia jacket, foggy hill
miura-goro|三浦 梧楼|長州藩|奇兵隊士|72,62,74,54|倒幕 72|52|0|1863|歯に衣着せぬ奇兵隊の暴れ者|20, stubborn youth, militia uniform, camp
inoue-masaru|井上 勝|長州藩|密航留学生|34,66,40,80|倒幕 62|96|0|1862|英国で鉄道と鉱山を学んだ長州五傑の一人|20, young man in western suit, railway steam
kurihara-ryozo|来原 良蔵|長州藩|長州藩士|64,76,62,64|雄藩|76|1862|1855|桂小五郎の義弟。洋式の兵学を説いた|32, disciplined officer, dark haori, drill ground
katori-motohiko|楫取 素彦|長州藩|長州藩士|46,64,34,86|倒幕 66|62|0|1856|松陰の義弟。藩主の側で志士たちを支えた|34, warm teacher-like face, grey haori, study
sera-shuzo|世良 修蔵|長州藩|奥羽鎮撫参謀|58,62,56,56|倒幕 86|34|1868|1863|強硬な文を残し、福島で斬られた参謀|33, arrogant severe officer, military coat, northern inn
mukunashi-tota|椋梨 藤太|長州藩|藩政府|52,58,34,78|佐幕 66|34|1865|1853|正義派と争った、長州「俗論派」の領袖|59, cold calculating old official, dark kamishimo
matsushima-gozo|松島 剛蔵|長州藩|海軍局頭取|66,72,58,60|尊攘 76|60|1865|1856|長州海軍の礎を築き、野山獄に倒れた|39, stern naval doctor, dark coat, sailing ship
tairaku-gentaro|大楽 源太郎|長州藩|忠憤隊|56,56,66,58|尊攘 94|12|0|1857|最後まで攘夷を捨てなかった激情の人|30, wild-eyed zealot, disheveled hair, storm
torio-koyata|鳥尾 小弥太|長州藩|奇兵隊士|70,68,72,58|倒幕 74|50|0|1865|若くして一隊を率いた、理屈の立つ奇兵隊士|20, witty sharp youth, western uniform
nakane-yukie|中根 雪江|福井藩|側用人|42,70,28,88|公議政体|70|0|1853|春嶽の側で藩政を支え、『昨夢紀事』を記した|46, wise loyal aide, dark kamishimo, diary
matsudaira-mochiaki|松平 茂昭|福井藩|福井藩主|70,58,54,70|公武合体|66|0|1858|春嶽の跡を継ぎ、長州へ、北越へと兵を進めた|24, young lord, green formal robe with hollyhock crest
murata-ujihisa|村田 氏寿|福井藩|福井藩士|52,66,48,82|公議政体|76|0|1855|横井小楠を招くため熊本へ走った、学校づくりの人|38, sincere scholarly samurai, travel cloak
kusakabe-taro|日下部 太郎|福井藩|留学生|22,58,24,84|公議政体|98|0|1865|米国ラトガース大学で首席を取った秀才|21, brilliant frail student, western suit, university
sasaki-nagaatsu|佐々木 長淳|福井藩|製造方|40,76,34,74|雄藩|92|0|1857|洋式の銃と船を造った、福井のものづくりの要|29, practical engineer, apron, gun workshop
hattori-masayoshi|服部 正義|桑名藩|桑名藩家老|80,70,74,62|佐幕 84|40|0|1861|代々「半蔵」を名のる家の当主。柏崎で軍事総裁となる|23, stern young commander, black armor, sea cliff
sakai-magohachiro|酒井 孫八郎|桑名藩|桑名藩家老|50,68,38,86|公武合体|60|0|1864|主君を求めて箱館まで渡り、藩を救った家老|22, calm devoted young minister, winter coat, snow
mori-tsuraaki|森 陳明|桑名藩|公用人|64,64,60,74|佐幕 88|46|0|1861|藩の責めをただ一人で負った忠義の人|42, noble resigned face, plain dark kimono, autumn leaves
matsuura-hidehachi|松浦 秀八|桑名藩|致人隊長|74,64,78,46|佐幕 80|44|0|1864|雷神隊と並び立つ致人隊を率いて戦った|28, tough officer, western uniform, trench smoke
machida-ronojo|町田 老之丞|桑名藩|神風隊長|72,62,80,44|佐幕 82|42|0|1864|神風隊を率い、北越から庄内まで転戦した|29, wiry officer, patched uniform, rainy hills
yoshimura-gonzaemon|吉村 権左衛門|桑名藩|桑名藩家老|54,60,44,76|公武合体|58|1868|1860|恭順を説いて柏崎に倒れた家老|48, weary moderate minister, formal haori, dusk
kobayashi-torasaburo|小林 虎三郎|長岡藩|藩校教授|36,74,20,92|公議政体|86|0|1853|「百俵の米も、食えばなくなる」。人づくりを説いた象山門下|34, smallpox-scarred face, one eye blind, kind scholar, books
mishima-okujiro|三島 億二郎|長岡藩|長岡藩士|58,66,52,86|公議政体|78|0|1853|戦に反対しながら友と戦い、焼け跡の町を興した|38, steadfast weathered face, brown haori, ruined town
hanawa-keinoshin|花輪 馨之進|長岡藩|長岡藩奉行|74,68,64,68|佐幕 60|62|0|1861|継之助の片腕として藩政と軍を動かした|30, energetic official, military haori, gatling gun crate
kito-kumajiro|鬼頭 熊次郎|長岡藩|長岡藩士|44,60,78,30|佐幕 62|40|1868|1861|八丁沖の道なき沼を知り、奇襲の先導をした|41, humble marsh fisherman samurai, reeds at night
toyama-shuzo|外山 脩造|長岡藩|継之助の従者|34,58,46,82|公議政体|90|0|1864|継之助に商いの道を教えられ、実業の祖となる|24, smart young attendant, traveling clothes, abacus
inagaki-heisuke|稲垣 平助|長岡藩|長岡藩筆頭家老|50,54,44,72|倒幕 52|60|0|1853|戦を避けようとして孤立した筆頭家老|46, troubled aristocratic face, formal robe, empty hall
kawaji-toshiakira|川路 聖謨|江戸幕府|勘定奉行|56,78,46,95|佐幕 72|82|1868|1853|プチャーチンも舌を巻いた、誠とユーモアの交渉役|52, round-eyed witty old official, formal kamishimo, Russian ship
hotta-masayoshi|堀田 正睦|江戸幕府|老中首座|54,66,30,90|佐幕 64|94|1864|1855|「蘭癖」と呼ばれた開明の老中。条約勅許を求めた|45, thoughtful lord, elegant black robe, globe
ando-nobumasa|安藤 信正|江戸幕府|老中|60,66,46,84|公武合体|72|0|1860|和宮降嫁を進め、坂下門外で襲われた老中|40, sharp determined lord, bandage near ear, castle gate
itakura-katsukiyo|板倉 勝静|江戸幕府|老中首座|58,64,38,86|佐幕 82|66|0|1861|山田方谷に学び、最後の将軍を支えた老中|38, upright anxious lord, formal black robe, Nijo castle
ogasawara-nagamichi|小笠原 長行|江戸幕府|老中|62,68,44,86|佐幕 80|74|0|1862|生麦の償金を独断で払い、箱館まで転じた老中|41, clever stubborn lord, dark haori, warship
mizuno-tadanori|水野 忠徳|江戸幕府|外国奉行|50,72,34,88|佐幕 78|80|1868|1853|小笠原諸島の領有を固めた、硬骨の外交官|44, bony strict official, sea charts, island
matsumoto-ryojun|松本 良順|幕臣|奥医師|40,70,38,86|佐幕 70|94|0|1857|新選組の健康まで診た、西洋医学の大家|34, confident doctor, western medical tools, black haori
nakajima-saburosuke|中島 三郎助|幕臣|海軍・浦賀与力|72,78,70,66|佐幕 80|84|1869|1853|黒船に最初に乗り込み、千代ヶ岱に散った|44, lean dedicated officer, navy coat, black ship
takenaka-shigekata|竹中 重固|幕臣|陸軍奉行|58,46,52,62|佐幕 84|62|0|1864|半兵衛の末裔。鳥羽伏見の幕府軍を預かった|38, strained general, french style uniform, burning magistrate office
sasaki-tadasaburo|佐々木 只三郎|幕臣|見廻組与頭|66,56,93,36|佐幕 88|26|1868|1861|「小太刀日本一」とうたわれた見廻組の頭|33, cold elegant swordsman, short sword, Kyoto alley rain
imai-nobuo|今井 信郎|幕臣|見廻組・衝鋒隊|62,56,88,40|佐幕 82|44|0|1866|片手打ちの荒い剣で、箱館まで戦い抜いた|26, fierce scarred young swordsman, western jacket
furuya-sakuzaemon|古屋 佐久左衛門|旧幕府軍|衝鋒隊総督|84,76,64,60|佐幕 78|86|1869|1864|英語と洋式調練に通じ、衝鋒隊を率いた|34, disciplined commander, western uniform, drill manual
hitomi-katsutaro|人見 勝太郎|旧幕府軍|遊撃隊|76,64,82,56|佐幕 84|50|0|1866|伊庭八郎と並ぶ遊撃隊の隊長|24, dashing young captain, white sash, sea fort
amano-hachiro|天野 八郎|旧幕府軍|彰義隊副頭取|74,54,80,48|佐幕 92|26|1868|1867|上野の山で彰義隊を率いた、将棋でいえば香車の男|36, bold robust leader, armor vest, temple gate in rain
shibusawa-seiichiro|渋沢 成一郎|旧幕府軍|振武軍|64,62,62,72|佐幕 72|66|0|1864|栄一の従兄。彰義隊を興し、飯能から箱館へ|29, solid determined face, dark military coat, forest
koga-gengo|甲賀 源吾|幕府海軍|回天丸艦長|82,82,78,52|佐幕 78|84|1869|1859|宮古湾で甲鉄艦へ体当たりをかけた艦長|28, brave naval captain, black coat, storm at sea
kimura-kaishu|木村 芥舟|幕府海軍|軍艦奉行|60,70,40,84|佐幕 62|92|0|1857|咸臨丸の司令官。私財を投じて太平洋を渡った|28, gentle aristocratic naval official, ship and ocean
fukuchi-genichiro|福地 源一郎|幕臣|通詞・記者|24,58,26,82|佐幕 64|94|0|1859|洋行の見聞を新聞に書いた、筆の立つ通詞|20, lively journalist, western hat, newspaper
nishi-amane|西 周|幕臣|洋学者|26,70,24,92|公議政体|98|0|1857|オランダに学び「哲学」の語をつくった|30, philosophical calm face, dutch books, half western coat
hiraoka-enshiro|平岡 円四郎|幕臣|一橋家家老並|46,72,50,86|公武合体|76|1864|1857|慶喜の懐刀。渋沢栄一を見いだした|38, sharp-tongued witty Edo man, stylish haori
hara-ichinoshin|原 市之進|幕臣|目付|44,78,42,90|公武合体|66|1867|1858|水戸から来た、慶喜きっての知恵袋|34, calculating refined scholar official, Nijo castle
inoue-genzaburo|井上 源三郎|新選組|六番隊組長|66,48,80,40|佐幕 80|36|1868|1862|無口で温かい「源さん」。淀千両松に倒れた|36, kindly plain face, pale blue haori with white mountain pattern
shimada-kai|島田 魁|新選組|二番隊伍長|62,48,88,34|佐幕 84|38|0|1863|六尺の巨漢。土方を守って最後まで戦った|35, giant broad man, pale blue haori with white mountain pattern, banner
yamazaki-susumu|山崎 烝|新選組|諸士調役監察|46,78,68,56|佐幕 78|44|1868|1863|町に溶け込み、敵の動きを探った監察|30, inconspicuous sharp man, medicine peddler disguise, alley
soma-kazue|相馬 主計|新選組|新選組隊長|68,58,72,54|佐幕 80|44|0|1867|箱館で最後の隊長となり、隊の幕を引いた|24, melancholic loyal youth, black western uniform, winter fort
ajima-tatewaki|安島 帯刀|水戸藩|水戸藩家老|60,68,42,82|尊攘 78|30|1859|1853|密勅の罪を問われ、大獄で切腹した家老|47, honorable solemn minister, white robe, quiet room
kaneko-magojiro|金子 孫二郎|水戸藩|郡奉行|64,76,56,66|尊攘 90|22|1861|1857|桜田門外の襲撃を指図した一人|55, hard thoughtful old samurai, snow lantern
takahashi-taichiro|高橋 多一郎|水戸藩|奥祐筆|54,74,54,68|尊攘 90|20|1860|1857|上方での挙兵を図り、四天王寺に果てた|45, intense planner, travel clothes, temple pagoda
tamaru-inanoemon|田丸 稲之衛門|水戸藩|天狗党主将|72,56,64,60|尊攘 86|20|1865|1861|筑波山で天狗党の主将に推された町奉行|59, kindly grey-haired warrior, old armor, mountain shrine
yamaguni-hyobu|山国 兵部|水戸藩|天狗党軍師|74,86,54,58|尊攘 82|22|1865|1853|老練の兵学者。追討軍を幾度も破った|71, old strategist, white topknot, war fan, maps
ichikawa-sanzaemon|市川 三左衛門|水戸藩|諸生党|72,64,66,66|佐幕 88|24|1869|1861|天狗党と血で争った諸生党の首領|47, hard vengeful minister, black armor, Mito castle
tokugawa-yoshiatsu|徳川 慶篤|水戸藩|水戸藩主|46,44,40,58|公武合体|40|1868|1853|割れる藩を抱え、苦しみ続けた烈公の嫡男|27, delicate tired lord, purple robe with hollyhock crest
tokugawa-akitake|徳川 昭武|水戸藩|清水家当主|44,58,48,74|公武合体|96|0|1867|将軍の名代としてパリ万博へ渡った若き弟君|18, graceful young prince, formal court dress, Paris exposition
saito-kenmotsu|斎藤 監物|水戸藩|静神社神官|52,58,68,58|尊攘 92|16|1860|1857|桜田門外の斬奸状を懐に討ち入った神官|38, shinto priest warrior, white headband, snow
sakai-tadazumi|酒井 忠篤|庄内藩|庄内藩主|66,56,52,70|佐幕 78|44|0|1862|江戸の町を守り、会津とともに立った若き藩主|15 to 18 looking young lord, formal robe with oxalis crest, castle town
matsudaira-chikahiro|松平 親懐|庄内藩|庄内藩家老|76,66,60,76|佐幕 82|42|0|1861|江戸市中の取り締まりから戊辰の采配まで担った|30, forceful minister, dark haori, Edo patrol lanterns
ishihara-kuraemon|石原 倉右衛門|庄内藩|庄内藩家老|60,60,56,72|佐幕 78|66|1868|1861|武器の買い付けに走り、新潟で命を落とした|41, brave traveling minister, sea harbor, rifle crates
honma-koki|本間 光美|庄内藩|酒田の豪商|28,62,16,94|公武合体|64|0|1861|「本間様には及びもないが」。藩の戦費を支えた大地主|32, wealthy modest merchant, fine brown haori, rice storehouses
date-yoshikuni|伊達 慶邦|仙台藩|仙台藩主|76,56,56,72|佐幕 60|46|0|1853|奥羽越列藩同盟の盟主に推された大藩の主|42, dignified great lord, black robe with bamboo sparrow crest, castle
tadaki-tosa|但木 土佐|仙台藩|仙台藩家老|66,66,48,86|佐幕 70|66|0|1861|財政を立て直し、同盟の責めを一身に負った|50, stern honest minister, formal kamishimo, meeting hall
saka-eiriki|坂 英力|仙台藩|仙台藩家老|74,58,62,68|佐幕 74|48|0|1861|白河へ出陣し、但木とともに責めを負った家老|35, burdened commander, armor with haori, misty battlefield
hosoya-jutayu|細谷 十太夫|仙台藩|鴉組隊長|72,76,84,40|佐幕 70|40|0|1861|黒装束の「鴉組」で夜襲を重ね、恐れられた|28, dark-clad raider, black scarf, crows and moonlit night
hoshi-juntaro|星 恂太郎|仙台藩|額兵隊隊長|82,74,72,50|佐幕 70|88|0|1865|赤と黒の軍服の額兵隊を率い、箱館へ渡った|28, stylish captain, red and black uniform, military band
otsuki-bankei|大槻 磐渓|仙台藩|儒者|30,68,20,88|佐幕 60|90|0|1853|開国を説き、同盟の檄文を書いた大学者|60, elegant old scholar, white beard, scrolls
endo-sanenobu|遠藤 允信|仙台藩|仙台藩家老|58,60,46,76|尊攘 74|36|0|1861|仙台の中で勤王を貫き、藩論に抗した|32, resolute dissenting minister, dark robe, winter garden
miyoshi-kenmotsu|三好 監物|仙台藩|仙台藩家老|62,66,54,74|倒幕 58|74|1868|1853|上洛して新政府との戦を避けるよう説いた|53, grave persuasive elder, formal haori, sunset gate
tomita-tetsunosuke|富田 鉄之助|仙台藩|留学生|30,62,36,88|公議政体|96|0|1863|勝海舟に学んで米国へ渡り、後に日銀総裁となる|28, bright modern student, western suit, New York harbor
uesugi-narinori|上杉 斉憲|米沢藩|米沢藩主|78,60,56,74|佐幕 60|44|0|1853|謙信・鷹山の家を継ぎ、同盟の一方の柱となった|45, dignified lord, dark robe with sparrow bamboo crest, snowy castle
irobe-nagato|色部 長門|米沢藩|米沢藩家老|80,68,76,64|佐幕 64|48|1868|1861|新潟の港を守って討たれた、同盟軍の総督|40, valiant commander, armor and jinbaori, harbor sunset
chisaka-takamasa|千坂 高雅|米沢藩|米沢藩家老|76,72,60,80|佐幕 60|72|0|1864|二十代で越後の軍を率いた、頭の切れる総督|24, sharp young general, western coat, Echigo plain
amakasu-tsugushige|甘糟 継成|米沢藩|軍務参謀|74,84,58,72|佐幕 60|66|0|1861|筆も兵も立ち、北越で新政府軍を苦しめた参謀|35, intellectual staff officer, map and pistol
miyajima-seiichiro|宮島 誠一郎|米沢藩|周旋方|34,68,32,88|公議政体|80|0|1863|戦を止めようと京と東北を往き来した周旋家|28, tireless negotiator, travel cloak, long road
kayano-gonbei|萱野 権兵衛|会津藩|会津藩家老|74,62,62,72|佐幕 88|38|1869|1861|主君に代わって戦の責めを負い、静かに切腹した|38, serene honorable minister, white collar, quiet garden
yokoyama-chikara|横山 主税|会津藩|会津藩若年寄|72,62,70,68|佐幕 84|88|1868|1866|パリ万博を見て帰り、白河の稲荷山に散った|21, handsome well-traveled youth, western coat over armor, hill
hirosawa-yasuto|広沢 安任|会津藩|公用方|48,68,44,86|公議政体|78|0|1862|京で諸藩と渡り合い、のちに洋式牧場を開いた|32, broad-minded calm face, dark haori, horses on plain
machino-mondo|町野 主水|会津藩|朱雀士中四番隊長|76,58,90,46|佐幕 90|20|0|1862|「最後の会津武士」と呼ばれた、一徹の槍の人|28, stern unbending warrior, spear, ruined castle
harada-tsushima|原田 対馬|会津藩|会津藩家老|70,58,64,60|佐幕 84|34|0|1862|籠城戦で西出丸を守り抜いた若き家老|27, tense young commander, armor, castle wall
teshirogi-naoemon|手代木 直右衛門|会津藩|公用人|52,68,58,82|佐幕 84|44|0|1861|佐々木只三郎の兄。京の守護職を実務で支えた|34, discreet capable official, dark kamishimo, night office
hayashi-gonsuke|林 権助|会津藩|大砲奉行|80,60,88,40|佐幕 90|28|1868|1853|六十三歳で鳥羽伏見の砲列に立ち、八弾を受けた老将|62, grizzled old artillery commander, old armor, cannon fire
naito-suketaro|内藤 介右衛門|会津藩|会津藩家老|72,58,62,68|佐幕 82|36|0|1862|梶原平馬の兄。三の丸を固めて籠城を戦った|28, composed noble commander, armor, stone wall
oba-kyohei|大庭 恭平|会津藩|密偵|40,66,74,50|佐幕 72|34|0|1861|尊攘の志士に紛れ、足利木像の事件に関わった間者|32, two-faced watchful man, ronin clothes, dim tavern
takatsu-chuzaburo|高津 仲三郎|会津藩|会津藩士|58,48,86,34|佐幕 92|20|0|1861|鳥羽伏見から会津まで斬り込みを重ねた猛者|40, ferocious veteran, bandaged arm, broken gate
date-munenari|伊達 宗城|宇和島藩|前宇和島藩主|62,72,48,92|公議政体|94|0|1853|賢侯の一人。蒸気船を自藩で造らせた|42, curious clever lord, dark robe, small steamship model
yamada-hokoku|山田 方谷|備中松山藩|備中松山藩士|66,76,40,98|公武合体|62|0|1853|十万両の借財を八年で返した藩政改革の名人|52, wise humble reformer, plain cotton kimono, rice fields
nagano-shuzen|長野 主膳|彦根藩・幕府|国学者|34,80,30,78|佐幕 92|30|1862|1853|井伊直弼の懐刀として京で暗躍した|42, handsome sinister scholar, dark robe, candle
ohashi-totsuan|大橋 訥庵|宇都宮藩|儒者|32,68,34,66|尊攘 92|10|1862|1853|坂下門外の変を企てた攘夷論者|45, severe dogmatic scholar, thick brows, study
tomobayashi-mitsuhira|伴林 光平|草莽|国学者・天誅組|34,58,40,60|尊攘 88|18|1864|1857|五十一歳で天誅組に馳せ参じた歌人|50, poet monk scholar, armor over robe, old burial mound
kawada-sakuma|河田 左久馬|鳥取藩|鳥取藩士|76,64,74,64|尊攘 78|44|0|1861|甲州勝沼で近藤勇の隊を破った山国隊の将|35, commanding officer, military haori, mountain road
nakayama-tadayasu|中山 忠能|朝廷|公卿|34,54,14,82|尊攘 66|20|0|1853|明治天皇の外祖父。王政復古の謀に加わった|50, elderly court noble, black eboshi, dark court robe
nakagawa-no-miya|中川宮 朝彦親王|朝廷|皇族|40,62,26,86|公武合体|46|0|1853|八月十八日の政変を動かした宮|38, princely intellectual, court robe, palace garden
konoe-tadahiro|近衛 忠煕|朝廷|関白|32,50,14,84|公武合体|50|0|1853|薩摩と結び、和歌をよくした五摂家の長|52, gentle court noble, elegant robe, wisteria
`.trim().split('\n').map(l=>{const [id,name,fa,role,st,id1,open,died,from,trait,look]=l.split('|');return{id,name,faction:fa,role,stats:st.split(',').map(Number),ideology:`${id1} / ${+open>=50?'開国':'攘夷'} ${open}`,trait,died:+died,from:+from,look}});
export default T;
