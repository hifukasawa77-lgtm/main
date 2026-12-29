/* 三国志・天下三分 シナリオ定義 / Scenario setups for "Sanguo: Three Kingdoms Divided".
   sanguo.html より前に classic script として読み込む（file:// でも動くよう ES Modules は使わない）。

   49都市 × 8つの時代。勢力の持ち場は、その年その月に誰がそこを押さえていたかで決めている。
   Who held each of the 49 cities at the opening of each scenario.

   1件の書き方 / Shape of one entry:
     names : { 勢力ID:[名, 君主, 旗の一字, 英名] }  その時代の呼び名（190年の曹操は「魏」ではない）
     own   : [ [勢力ID, 兵の基準, '都市 都市 …'], … ]  49都市を必ず1回ずつ（scripts/verify-sanguo-history.mjs が検査）
     gens  : { 都市ID:[武将ID…] }  史実上そこにいなければ嘘になる者だけ。残りは在野へ回る
     gar   : { 都市ID:兵 }         基準から外れる城だけ
     notes : 史実との突き合わせと、あえて単純にしたところ
   中立の「諸郡太守」（han）は、どの群雄にも属さない太守の寄せ集め。自領を守るだけで攻めない（passive）。
   名鑑（GENERAL_IDS）に無い君主（張角・韓馥・公孫度・士燮など）は、旗と君主名だけで表す。
   名鑑へ足すと肖像アトラスの並びがずれるため。 */
window.SANGUO_SCENARIOS = (function () {
  // 都市の豊かさ（時代ごとの係数 rich を掛ける）/ Base prosperity
  const PROS = { wu_wei:38, tian_shui:42, an_ding:38, chang_an:62, jin_yang:48, shang_dang:42, ji:52, bei_ping:40, liao_dong:38, nan_pi:54,
    ye:72, ping_yuan:50, bei_hai:52, pu_yang:52, chen_liu:58, xiao_pei:48, xia_pi:58, guang_ling:52, luo_yang:74, xu_chang:66, wan:62, ru_nan:56,
    shou_chun:60, he_fei:48, lu_jiang:50, xin_ye:44, xiang_yang:68, jiang_ling:62, jiang_xia:52, wuchang:54, chang_sha:54, wu_ling:44, ling_ling:42,
    gui_yang:42, nan_hai:44, jiao_zhi:48, han_zhong:54, shang_yong:38, zi_tong:52, cheng_du:74, jiang_zhou:46, yong_an:42, jian_ning:40,
    zang_ke:34, yong_chang:36, jian_ye:62, wu:62, kuai_ji:56, poyang:50 };
  // その年までに世を去った人（在野にも出さない。その年に没した人は、城に置いた場合だけ登場する）/ Year of death
  const DIED = { sun_jian:191, dong_zhuo:192, wang_yun:192, li_ru:192, tao_qian:194, dian_wei:197, lu_bu:198, chen_gong:198, yuan_shu:199, gongsun_zan:199,
    yan_liang:200, wen_chou:200, tian_feng:200, ju_shou:200, sun_ce:200, chen_deng:201, yuan_shao:202, zhang_xiu:207, guo_jia:207, sun_yi:204, sun_kuang:207, tian_chou:214, taishi_ci:206, liu_biao:208,
    liu_qi:209, zhou_yu:210, ma_teng:212, xun_yu:212, xun_you:214, pang_tong:214, dong_xi:213, chen_wu:215, han_sui:215, zhang_lu:216, lu_su:217, ling_tong:217, yue_jin:218, li_dian:215,
    xiahou_yuan:219, guan_yu:219, guan_ping:219, zhao_lei:219, wang_fu:222, lu_meng:219, liu_zhang:219, cai_mao:212, jiang_qin:219, huo_jun:217, xiahou_dun:220, huang_zhong:220, fa_zheng:220, liu_feng:220, cao_cao:220, cheng_yu:220, yu_jin:221,
    zhang_fei:221, mi_zhu:221, gan_ning:220, zhang_liao:222, ma_chao:222, ma_liang:222, zhang_nan:222, feng_xi:222, fu_tong:222, cao_zhang:223, cao_ren:223, liu_bei:223, jia_xu:223, cheng_pu:215, huang_gai:215, xu_kun:200 };
  // 生年。元服前（15歳未満）の人はまだ登場しない / Year of birth
  const BORN = { zhuge_liang:181, sima_yi:179, lu_xun:183, sun_quan:182, sun_shangxiang:188, cao_pi:187, cao_zhi:192, cao_zhang:189, jiang_wei:202, deng_ai:197, zhong_hui:225, guan_ping:178, guan_xing:200, zhang_bao:200, liu_feng:190, ma_su:190, ma_liang:187,
    ding_feng:190, zhu_ran:182, ling_tong:189, liu_cong:185, pang_tong:179, lu_meng:178, sun_yi:184, sun_kuang:186, sun_huan:198, sun_shao:188, sun_deng:209, sun_luban:208, sun_hao:242, sun_jun:219, sun_chen:231, lu_kang:226, zhuge_ke:203, zhuge_zhan:227,
    sima_shi:208, sima_zhao:211, sima_fu:180, wang_ji:190, chen_tai:200, hu_zun:195, wen_yang:238, deng_zhong:225, guanqiu_jian:200, zhuge_dan:200, jia_chong:217, wang_chang:190, cao_shuang:195, jiang_ji:188, wang_shuang:195, hao_zhao:185, guo_huai:187, cao_xiu:175, cao_zhen:180,
    wang_ping:190, zhang_yi:195, liao_hua:185, jiang_wan:188, fei_yi:195, dong_yun:195, huo_yi:205, luo_xian:218, dong_jue:205, yan_yu:205, hu_ji:195, gao_xiang:190, chen_shi:185, zhu_ju:194, quan_cong:198, xue_zong:180, meng_huo:185, lady_zhurong:188, ma_zhong:185, da_qiao:180, xiao_qiao:182, huo_jun:178 };
  const NEUTRAL = ['諸郡太守', '各地の太守', '守', 'LOCAL GOVERNORS'];
  function build(s) {
    const cities = {};
    s.own.forEach(([fid, base, list]) => list.split(/\s+/).forEach(id => {
      cities[id] = [fid, (s.gar && s.gar[id]) || base, Math.min(95, Math.round(PROS[id] * (s.rich || 1) * ((s.waste && s.waste[id]) || 1))), (s.gens && s.gens[id]) || []];
    }));
    s.gone = Object.keys(DIED).filter(k => DIED[k] < s.year || (DIED[k] === s.year && !Object.values(cities).some(c => c[3].includes(k)))).concat(Object.keys(BORN).filter(k => s.year - BORN[k] < 15));
    s.names = Object.assign({ han: NEUTRAL }, s.names); s.cities = cities; s.passive = s.passive || ['han'];
    const held = s.own.map(o => o[0]); s.playable = s.playable || held.filter((f, i) => held.indexOf(f) === i && s.passive.indexOf(f) < 0);
    return s;
  }
  return [

  /* ── 184年2月 黄巾の乱 / The Yellow Turban Rebellion ── */
  { id:'yellow_turban', year:184, rich:.96, passive:[],
    playable:['wei','shu','wu','yuan','dong','turban','han','ma','zhanglu'],
    victory:{ ratio:.55, hint:'蒼天已死。天下の五割五分を制し、乱世の主となれ / Seize 55% of the realm and become master of the age' },
    gold:{ def:400, by:{ turban:700, dong:550, han:700, yuan:400, wei:380, wu:380, shu:300 } },
    food:{ def:800, by:{ turban:1500, dong:1000, han:1800, yuan:800, wei:750, wu:750, shu:600 } },
    relations:[['han','wei','alliance'],['han','shu','truce',12],['han','wu','truce',12],['han','yuan','alliance'],['han','dong','truce',12],['wei','yuan','truce',12],['shu','wu','truce',12],['wei','shu','truce',10]],
    wildSeed:'yellow_turban',
    names:{ turban:['黄巾賊','張角','黄','YELLOW TURBANS'], han:['漢室','霊帝','漢','HAN COURT'], wei:['曹操軍','曹操','曹','CAO CAO'], shu:['劉備義勇軍','劉備','備','LIU BEI'], wu:['孫堅軍','孫堅','孫','SUN JIAN'], yuan:['袁紹軍','袁紹','袁','YUAN SHAO'], dong:['董卓軍','董卓','董','DONG ZHUO'], ma:['涼州叛軍','韓遂','韓','LIANG REBELS'], zhanglu:['五斗米道','張魯','張','FIVE PECKS OF RICE'] },
    notes:'張角は鉅鹿（鄴・南皮の間）、波才は潁川（許昌）、彭脱は汝南、張曼成は南陽（宛）、卜己は東郡（濮陽）で蜂起。劉備は涿郡（薊）で挙兵、孫堅は下邳の丞。董卓・袁紹・曹操は都の官だが、動かせるように縁の地（安定・平原・陳留）へ置いた。同年冬の涼州の乱（韓遂）と漢中の五斗米道も最初から置く。',
    own:[ ['turban',62,'ye nan_pi xu_chang ru_nan wan pu_yang'],
      ['han',44,'luo_yang chang_an tian_shui jin_yang shang_dang bei_ping liao_dong bei_hai xiao_pei guang_ling shou_chun he_fei lu_jiang xin_ye xiang_yang jiang_ling jiang_xia wuchang chang_sha wu_ling ling_ling gui_yang nan_hai jiao_zhi shang_yong zi_tong cheng_du jiang_zhou yong_an jian_ning zang_ke yong_chang jian_ye wu kuai_ji poyang'],
      ['wei',62,'chen_liu'], ['yuan',58,'ping_yuan'], ['shu',52,'ji'], ['wu',60,'xia_pi'], ['dong',72,'an_ding'], ['ma',56,'wu_wei'], ['zhanglu',52,'han_zhong'] ],
    gar:{ ye:95, wan:75, luo_yang:92, chang_an:60, liao_dong:34, jiao_zhi:32, nan_hai:30, yong_chang:26, zang_ke:26, jian_ning:28 },
    gens:{ luo_yang:['wang_yun'], chen_liu:['cao_cao','cao_ren','cao_hong','xiahou_dun','xiahou_yuan'], ping_yuan:['yuan_shao'], ji:['liu_bei','guan_yu','zhang_fei'], xia_pi:['sun_jian','cheng_pu','huang_gai','han_dang'], an_ding:['dong_zhuo','li_ru'], wu_wei:['han_sui'], han_zhong:['zhang_lu'], bei_ping:['gongsun_zan'], guang_ling:['tao_qian'], tian_shui:['ma_teng'] } },

  /* ── 190年1月 反董卓連合 / The Coalition against Dong Zhuo ── */
  { id:'anti_dong_zhuo', year:190,
    victory:{ ratio:.50, hint:'洛陽の炎を越え、天下の五割を掌握せよ / Rise from the ashes of Luoyang and hold half of the realm' },
    gold:{ def:450, by:{ dong:900, yuan:550, hanfu:700, yuanshu:650, biao:600, yizhou:700, wei:480, wu:480, shu:350 } },
    food:{ def:900, by:{ dong:1900, hanfu:1500, yuanshu:1300, biao:1200, yizhou:1500, wei:950, wu:950, shu:700 } },
    relations:[['wei','yuan','alliance'],['yuan','hanfu','truce',4],['wei','yuanshu','truce',10],['wu','yuanshu','alliance'],['shu','gongsunzan','alliance'],['yuan','yuanshu','truce',6],['wei','tao','truce',6],['shu','yuan','truce',6],['gongsunzan','liuyu','truce',4],['wei','hanfu','truce',10]],
    wildSeed:'anti_dong_zhuo', waste:{ luo_yang:.92 },
    names:{ dong:['董卓軍','董卓','董','DONG ZHUO'], yuan:['袁紹軍','袁紹','袁','YUAN SHAO'], wei:['曹操軍','曹操','曹','CAO CAO'], shu:['劉備軍','劉備','備','LIU BEI'], wu:['孫堅軍','孫堅','孫','SUN JIAN'], biao:['劉表軍','劉表','表','LIU BIAO'], yuanshu:['袁術軍','袁術','術','YUAN SHU'], ma:['馬騰・韓遂軍','馬騰','馬','MA TENG'], yizhou:['劉焉軍','劉焉','焉','LIU YAN'] },
    notes:'袁紹は渤海太守（南皮）、冀州牧の韓馥が鄴。曹操は陳留の張邈のもとで挙兵、袁術は南陽（宛）、孫堅は長沙太守、陶謙は徐州、孔融は北海、劉表は荊州へ赴任、公孫瓚は右北平、劉虞は幽州牧（薊）、公孫度は遼東、張燕の黒山賊は太行山（上党）。劉備は公孫瓚の客将で、平原へ入るのは翌年だが遊べるように平原へ置いた。',
    own:[ ['dong',70,'luo_yang chang_an an_ding'], ['yuan',68,'nan_pi'], ['hanfu',52,'ye'], ['wei',66,'chen_liu'], ['shu',56,'ping_yuan'], ['wu',70,'chang_sha'], ['yuanshu',56,'wan ru_nan'],
      ['gongsunzan',68,'bei_ping'], ['liuyu',50,'ji'], ['liaodong',52,'liao_dong'], ['heishan',56,'shang_dang'], ['kong',46,'bei_hai'], ['tao',50,'xia_pi xiao_pei guang_ling'],
      ['biao',54,'xiang_yang xin_ye jiang_ling jiang_xia'], ['ma',56,'wu_wei tian_shui'], ['zhanglu',52,'han_zhong'], ['yizhou',52,'cheng_du zi_tong jiang_zhou yong_an'],
      ['han',38,'jin_yang pu_yang xu_chang shou_chun he_fei lu_jiang wuchang wu_ling ling_ling gui_yang nan_hai shang_yong jian_ning zang_ke yong_chang jian_ye wu kuai_ji poyang'], ['shixie',44,'jiao_zhi'] ],
    gar:{ luo_yang:100, chang_an:82, xiang_yang:66, cheng_du:68, wan:68, pu_yang:46, xu_chang:46 },
    gens:{ luo_yang:['dong_zhuo','lu_bu','li_ru'], chang_an:['wang_yun'], nan_pi:['yuan_shao','yan_liang','wen_chou'], ye:['ju_shou','tian_feng','zhang_he'], chen_liu:['cao_cao','xiahou_dun','xiahou_yuan','cao_ren','cao_hong','yue_jin'], ping_yuan:['liu_bei','guan_yu','zhang_fei'], chang_sha:['sun_jian','cheng_pu','huang_gai','han_dang'], wan:['yuan_shu'], bei_ping:['gongsun_zan','zhao_yun'], ji:['tian_chou'], xia_pi:['tao_qian','mi_zhu'], xiang_yang:['liu_biao','cai_mao'], wu_wei:['ma_teng','han_sui'], han_zhong:['zhang_lu'], cheng_du:['yan_yan'] } },

  /* ── 198年1月 呂布討伐 / The Campaign against Lu Bu ── */
  { id:'lu_bu_campaign', year:198,
    victory:{ ratio:.50, hint:'飛将を討ち、天下の五割を押さえよ / Bring down the Flying General and hold half of the realm' },
    gold:{ def:450, by:{ yuan:950, wei:850, biao:700, wu:600, yizhou:700, lubu:450, shu:350 } },
    food:{ def:900, by:{ yuan:2000, wei:1700, biao:1500, wu:1200, yizhou:1500, lubu:900, shu:650 } },
    relations:[['wei','shu','alliance'],['wei','yuan','truce',6],['biao','zhangxiu','alliance'],['wu','wei','truce',6],['gongsunzan','heishan','alliance'],['lubu','yuanshu','truce',6],['shu','lubu','truce',2]],
    wildSeed:'lu_bu_campaign', waste:{ luo_yang:.55, chang_an:.65, shou_chun:.8, ji:.85 },
    names:{ wei:['曹操軍','曹操','曹','CAO CAO'], shu:['劉備軍','劉備','備','LIU BEI'], lubu:['呂布軍','呂布','呂','LU BU'], yuan:['袁紹軍','袁紹','袁','YUAN SHAO'], wu:['孫策軍','孫策','孫','SUN CE'], biao:['劉表軍','劉表','表','LIU BIAO'], dong:['李傕・郭汜軍','李傕','李','LI JUE'], yuanshu:['仲（袁術）','袁術','術','YUAN SHU'], ma:['馬騰・韓遂軍','馬騰','馬','MA TENG'], yizhou:['劉璋軍','劉璋','璋','LIU ZHANG'] },
    notes:'呂布は徐州（下邳・広陵）、劉備は小沛。袁術は寿春で帝を称し、張繡は宛で劉表と結ぶ。袁紹は冀・青・并の三州、公孫瓚は易京（薊で代表）に籠もり、北平は鮮于輔ら旧劉虞軍。長安は李傕・郭汜。孫策は江東三郡、豫章（鄱陽）は華歆。長沙・零陵・桂陽は劉表に背いた張羨。',
    own:[ ['wei',62,'xu_chang chen_liu pu_yang luo_yang ru_nan'], ['shu',50,'xiao_pei'], ['lubu',72,'xia_pi guang_ling'], ['yuan',64,'ye nan_pi ping_yuan bei_hai jin_yang'], ['gongsunzan',62,'ji'], ['heishan',54,'shang_dang'],
      ['yuanshu',52,'shou_chun he_fei lu_jiang'], ['zhangxiu',66,'wan'], ['dong',54,'chang_an'], ['ma',56,'wu_wei tian_shui an_ding'], ['biao',54,'xiang_yang xin_ye jiang_ling jiang_xia wuchang wu_ling'], ['wu',62,'jian_ye wu kuai_ji'],
      ['yizhou',52,'cheng_du zi_tong jiang_zhou yong_an jian_ning'], ['zhanglu',54,'han_zhong'], ['liaodong',54,'liao_dong'], ['shixie',44,'jiao_zhi nan_hai'], ['han',40,'bei_ping chang_sha ling_ling gui_yang shang_yong poyang zang_ke yong_chang'] ],
    gar:{ xu_chang:88, ye:92, xia_pi:88, xiang_yang:70, jian_ye:70, cheng_du:66, shou_chun:62, luo_yang:44 },
    gens:{ xu_chang:['cao_cao','guo_jia','xun_yu','xu_chu'], luo_yang:['zhong_yao'], ru_nan:['man_chong'], chen_liu:['xiahou_dun','cao_ren'], pu_yang:['cheng_yu','yu_jin'], xiao_pei:['liu_bei','guan_yu','zhang_fei','mi_zhu'], xia_pi:['lu_bu','chen_gong','zhang_liao','zang_ba'], guang_ling:['chen_deng'], ye:['yuan_shao','tian_feng','ju_shou','yan_liang','wen_chou','zhang_he'], ji:['gongsun_zan','zhao_yun'], bei_ping:['tian_chou'], shou_chun:['yuan_shu'], wan:['zhang_xiu','jia_xu'], wu_wei:['ma_teng','ma_chao','ma_dai'], tian_shui:['han_sui'], xiang_yang:['liu_biao','cai_mao'], jiang_xia:['gan_ning'], jian_ye:['sun_ce','zhou_yu','cheng_pu','huang_gai'], kuai_ji:['zhang_zhao','sun_quan'], cheng_du:['liu_zhang','fa_zheng'], zi_tong:['yan_yan'], han_zhong:['zhang_lu'] } },

  /* ── 200年1月 官渡の戦い / The Battle of Guandu ── */
  { id:'guandu', year:200,
    victory:{ ratio:.50, hint:'黄河の覇権を決し、天下の五割を制せよ / Decide the Yellow River and hold half of the realm' },
    gold:{ def:450, by:{ yuan:1100, wei:950, biao:750, wu:650, yizhou:700, shu:380 } },
    food:{ def:900, by:{ yuan:2400, wei:1700, biao:1600, wu:1300, yizhou:1500, shu:700 } },
    relations:[['shu','yuan','alliance'],['wu','wei','truce',8],['ma','wei','truce',10],['biao','yuan','truce',10],['liaodong','yuan','truce',6]],
    wildSeed:'guandu', waste:{ luo_yang:.6, chang_an:.7, shou_chun:.75 },
    names:{ wei:['曹操軍','曹操','曹','CAO CAO'], shu:['劉備軍','劉備','備','LIU BEI'], yuan:['袁紹軍','袁紹','袁','YUAN SHAO'], wu:['孫策軍','孫策','孫','SUN CE'], biao:['劉表軍','劉表','表','LIU BIAO'], ma:['馬騰・韓遂軍','馬騰','馬','MA TENG'], yizhou:['劉璋軍','劉璋','璋','LIU ZHANG'] },
    notes:'公孫瓚は前年に滅び、袁紹が冀・青・幽・并の四州を得る。劉備は車冑を斬って徐州（下邳・小沛）で曹操に背いたばかり。張繡は前年に曹操へ降った。孫策は廬江・豫章まで広げ、この年の四月に没する。関中は鍾繇が押さえ、馬騰・韓遂は涼州。荊州南部は劉表が張羨を破って平定へ向かう頃。',
    own:[ ['wei',62,'xu_chang chen_liu pu_yang luo_yang chang_an wan ru_nan shou_chun he_fei guang_ling'], ['shu',62,'xia_pi xiao_pei'], ['yuan',64,'ye nan_pi ping_yuan bei_hai jin_yang shang_dang ji bei_ping'],
      ['ma',56,'wu_wei tian_shui an_ding'], ['biao',54,'xiang_yang xin_ye jiang_ling jiang_xia wuchang wu_ling chang_sha ling_ling gui_yang'], ['wu',62,'jian_ye wu kuai_ji lu_jiang poyang'],
      ['yizhou',52,'cheng_du zi_tong jiang_zhou yong_an jian_ning'], ['zhanglu',56,'han_zhong'], ['liaodong',56,'liao_dong'], ['shixie',46,'jiao_zhi nan_hai'], ['han',38,'shang_yong zang_ke yong_chang'] ],
    gar:{ xu_chang:90, chen_liu:84, ye:105, nan_pi:72, xiang_yang:72, jian_ye:74, cheng_du:68, chang_an:50, luo_yang:50, ling_ling:40, gui_yang:40 },
    gens:{ xu_chang:['cao_cao','guo_jia','xun_yu','xu_chu','xu_huang'], chen_liu:['xun_you','zhang_liao','yue_jin','yu_jin'], pu_yang:['cheng_yu'], luo_yang:['xiahou_dun'], chang_an:['zhong_yao'], ru_nan:['man_chong'], wan:['zhang_xiu','jia_xu'], he_fei:['liu_ye'], guang_ling:['chen_deng'], xia_pi:['guan_yu','mi_zhu'], xiao_pei:['liu_bei','zhang_fei'], ye:['yuan_shao','tian_feng','ju_shou','yan_liang','wen_chou','zhang_he'], wu_wei:['ma_teng','ma_chao','ma_dai'], tian_shui:['han_sui'], xiang_yang:['liu_biao','cai_mao'], jiang_xia:['gan_ning'], chang_sha:['huang_zhong'], jian_ye:['sun_ce','sun_quan','zhang_zhao','cheng_pu'], lu_jiang:['zhou_yu'], poyang:['taishi_ci'], cheng_du:['liu_zhang','fa_zheng'], zi_tong:['yan_yan'], han_zhong:['zhang_lu'], ji:['tian_chou'] } },

  /* ── 207年9月 三顧の礼 / Three Visits to the Thatched Hut ── */
  { id:'three_visits', year:207,
    victory:{ ratio:.55, hint:'臥龍を得て天下三分の計を成し、五割五分を掌握せよ / Win the Sleeping Dragon and hold 55% of the realm' },
    gold:{ def:480, by:{ wei:1100, wu:800, biao:800, yizhou:750, shu:400 } },
    food:{ def:950, by:{ wei:2400, wu:1600, biao:1600, yizhou:1600, shu:700 } },
    relations:[['shu','biao','alliance'],['ma','wei','truce',8],['liaodong','wei','alliance'],['wu','shixie','truce',10]],
    wildSeed:'three_visits', waste:{ luo_yang:.75, chang_an:.8 },
    names:{ wei:['曹操軍','曹操','曹','CAO CAO'], shu:['劉備軍','劉備','備','LIU BEI'], wu:['孫権軍','孫権','孫','SUN QUAN'], biao:['劉表軍','劉表','表','LIU BIAO'], ma:['馬騰・韓遂軍','馬騰','馬','MA TENG'], liaodong:['公孫康軍','公孫康','遼','GONGSUN KANG'], yizhou:['劉璋軍','劉璋','璋','LIU ZHANG'] },
    notes:'曹操は袁氏を滅ぼし烏桓を破って河北を統一。袁尚らの首を送った公孫康とは和す。劉備は劉表の客将として新野に駐屯し、隆中（襄陽の西）に諸葛亮を訪ねる。江夏は劉表の将・黄祖。',
    own:[ ['wei',60,'xu_chang chen_liu pu_yang luo_yang chang_an wan ru_nan shou_chun he_fei guang_ling xia_pi xiao_pei ye nan_pi ping_yuan bei_hai jin_yang shang_dang ji bei_ping'], ['shu',68,'xin_ye'],
      ['biao',56,'xiang_yang jiang_ling jiang_xia wu_ling chang_sha ling_ling gui_yang'], ['wu',64,'jian_ye wu kuai_ji lu_jiang poyang wuchang'], ['ma',60,'wu_wei tian_shui an_ding'],
      ['yizhou',56,'cheng_du zi_tong jiang_zhou yong_an jian_ning'], ['zhanglu',62,'han_zhong'], ['liaodong',60,'liao_dong'], ['shixie',48,'jiao_zhi nan_hai'], ['han',40,'shang_yong zang_ke yong_chang'] ],
    gar:{ xu_chang:92, ye:86, xiang_yang:78, jian_ye:80, cheng_du:72, wan:66, ji:48, bei_ping:44, jin_yang:46, nan_pi:46, ping_yuan:44, bei_hai:44, jiang_xia:64 },
    gens:{ xu_chang:['cao_cao','xun_yu','sima_yi','xu_chu'], ye:['cao_pi','jia_xu','xun_you'], wan:['cao_ren'], chang_an:['zhong_yao'], he_fei:['liu_ye'], ru_nan:['man_chong','li_dian'], luo_yang:['xiahou_dun','xiahou_yuan'], bei_hai:['zang_ba'], chen_liu:['zhang_liao','yu_jin','xu_huang','zhang_he'], xin_ye:['liu_bei','guan_yu','zhang_fei','zhao_yun','xu_shu','mi_zhu'], xiang_yang:['liu_biao','cai_mao','liu_cong','wen_pin'], jiang_xia:['liu_qi'], chang_sha:['huang_zhong','wei_yan'], jian_ye:['sun_quan','zhang_zhao','lu_su'], wuchang:['zhou_yu','lu_meng','gan_ning','ling_tong'], poyang:['huang_gai','cheng_pu'], wu_wei:['ma_teng','ma_chao','ma_dai'], tian_shui:['han_sui'], cheng_du:['liu_zhang','fa_zheng','huang_quan'], zi_tong:['yan_yan'], han_zhong:['zhang_lu'] } },

  /* ── 208年 赤壁の戦い / The Battle of Red Cliffs ── */
  { id:'red_cliffs', year:208,
    victory:{ ratio:.60, hint:'長江を制し、天下の六割を統一せよ / Command the Yangtze and unify 60% of the realm' },
    gold:{ def:480, by:{ wei:1000, wu:900, yizhou:750, shu:450 } },
    food:{ def:950, by:{ wei:2400, wu:1800, yizhou:1600, shu:850 } },
    relations:[['shu','wu','alliance'],['ma','wei','truce',8],['liaodong','wei','alliance'],['wu','shixie','truce',10],['yizhou','wei','truce',8]],
    wildSeed:'red_cliffs', waste:{ luo_yang:.8, chang_an:.8 },
    names:{ wei:['曹操軍','曹操','曹','CAO CAO'], shu:['劉備軍','劉備','備','LIU BEI'], wu:['孫権軍','孫権','孫','SUN QUAN'], ma:['馬超・韓遂軍','馬超','馬','MA CHAO'], liaodong:['公孫康軍','公孫康','遼','GONGSUN KANG'], yizhou:['劉璋軍','劉璋','璋','LIU ZHANG'] },
    notes:'劉表が没し、劉琮が降って荊州北部は曹操の手に落ちた。劉備は劉琦と夏口（江夏）、周瑜は柴桑から武昌（樊口）へ出る。荊南四郡は韓玄（長沙）・劉度（零陵）・趙範（桂陽）・金旋（武陵）。馬騰は入朝して鄴へ移り、子の馬超が兵を継いだ。',
    own:[ ['wei',56,'xu_chang chen_liu pu_yang luo_yang chang_an wan ru_nan shou_chun he_fei guang_ling xia_pi xiao_pei ye nan_pi ping_yuan bei_hai jin_yang shang_dang ji bei_ping xin_ye xiang_yang jiang_ling'], ['shu',74,'jiang_xia'],
      ['wu',66,'jian_ye wu kuai_ji lu_jiang poyang wuchang'], ['ma',62,'wu_wei tian_shui an_ding'], ['yizhou',56,'cheng_du zi_tong jiang_zhou yong_an jian_ning'], ['zhanglu',62,'han_zhong'], ['liaodong',60,'liao_dong'], ['shixie',48,'jiao_zhi nan_hai'],
      ['han',42,'wu_ling chang_sha ling_ling gui_yang shang_yong zang_ke yong_chang'] ],
    gar:{ xu_chang:72, ye:70, xiang_yang:88, jiang_ling:96, jian_ye:80, wuchang:92, cheng_du:72, ji:44, bei_ping:42, jin_yang:44, nan_pi:42, ping_yuan:42, bei_hai:42, guang_ling:48 },
    gens:{ jiang_ling:['cao_cao','jia_xu','zhang_liao','cai_mao','xu_chu'], xiang_yang:['cao_ren','xu_huang','wen_pin','liu_cong'], xu_chang:['xun_yu'], ye:['cao_pi','ma_teng'], luo_yang:['xiahou_dun'], chang_an:['zhong_yao'], he_fei:['li_dian','yue_jin'], ru_nan:['man_chong'], bei_hai:['zang_ba'], jiang_xia:['liu_bei','guan_yu','zhang_fei','zhuge_liang','zhao_yun','liu_qi','mi_zhu'], wuchang:['zhou_yu','cheng_pu','huang_gai','gan_ning','lu_meng','ling_tong'], jian_ye:['sun_quan','lu_su','zhang_zhao'], chang_sha:['huang_zhong','wei_yan'], wu_wei:['ma_chao','ma_dai'], tian_shui:['han_sui'], cheng_du:['liu_zhang','fa_zheng','huang_quan'], jiang_zhou:['yan_yan'], han_zhong:['zhang_lu'] } },

  /* ── 214年6月 益州平定 / The Pacification of Yi Province ── */
  { id:'yi_province', year:214, rich:1.04,
    victory:{ ratio:.55, hint:'三分の一角を固め、天下の五割五分を制せよ / Secure your third of the realm, then take 55% of it' },
    gold:{ def:480, by:{ wei:1100, wu:950, shu:850 } }, food:{ def:950, by:{ wei:2500, wu:1900, shu:1700 } },
    relations:[['shu','wu','truce',6],['liaodong','wei','alliance'],['wu','shixie','alliance']],
    wildSeed:'yi_province', waste:{ luo_yang:.88, chang_an:.85, an_ding:.9 },
    names:{ wei:['曹操軍','曹操','曹','CAO CAO'], shu:['劉備軍','劉備','備','LIU BEI'], wu:['孫権軍','孫権','孫','SUN QUAN'], ma:['韓遂軍','韓遂','韓','HAN SUI'], liaodong:['公孫康軍','公孫康','遼','GONGSUN KANG'] },
    notes:'劉備は成都を落として益州牧となり、荊州は関羽が江陵で留守を守る。長沙・桂陽を孫権へ割くのは翌年の湘水の盟なので、まだ劉備領。江夏は文聘が守る北岸（曹操領）と武昌側の南岸（孫権領）に分かれる。皖城（廬江）はこの年五月に孫権が落とした。馬超は涼州を追われて劉備に降り、韓遂だけが残る。士燮は孫権に従う。',
    own:[ ['wei',58,'xu_chang chen_liu pu_yang luo_yang chang_an wan ru_nan shou_chun he_fei guang_ling xia_pi xiao_pei ye nan_pi ping_yuan bei_hai jin_yang shang_dang ji bei_ping xin_ye xiang_yang jiang_xia an_ding tian_shui'],
      ['shu',62,'cheng_du zi_tong jiang_zhou yong_an jian_ning jiang_ling wu_ling chang_sha ling_ling gui_yang'], ['wu',66,'jian_ye wu kuai_ji lu_jiang poyang wuchang nan_hai'], ['zhanglu',74,'han_zhong shang_yong'], ['ma',58,'wu_wei'],
      ['liaodong',62,'liao_dong'], ['shixie',52,'jiao_zhi'], ['han',42,'zang_ke yong_chang'] ],
    gar:{ xu_chang:78, ye:80, xiang_yang:80, he_fei:78, jian_ye:86, wuchang:78, cheng_du:86, jiang_ling:86, shang_yong:46, ji:44, bei_ping:42, jin_yang:46, nan_pi:42, ping_yuan:42, bei_hai:42, ling_ling:46, gui_yang:46, jian_ning:44 },
    gens:{ ye:['cao_cao','cao_pi','jia_xu','xun_you'], chang_an:['xiahou_yuan','zhang_he','xu_huang'], tian_shui:['guo_huai'], xu_chang:['cheng_yu','sima_yi'], xiang_yang:['cao_ren','man_chong'], jiang_xia:['wen_pin'], he_fei:['zhang_liao','li_dian','yue_jin'], shou_chun:['xiahou_dun'], cheng_du:['liu_bei','zhuge_liang','fa_zheng','zhao_yun','huang_zhong'], zi_tong:['ma_chao','ma_dai','huo_jun'], jiang_zhou:['zhang_fei','yan_yan'], jiang_ling:['guan_yu','guan_ping','ma_liang','mi_zhu'], jian_ye:['sun_quan','zhang_zhao','lu_xun'], wuchang:['lu_su','lu_meng','gan_ning','ling_tong'], han_zhong:['zhang_lu'], wu_wei:['han_sui'] } },

  /* ── 223年 五路侵攻 / The Five-Pronged Invasion ── */
  { id:'five_routes', year:223, rich:1.06,
    victory:{ ratio:.55, hint:'五路の兵を退け、天下の五割五分を取り戻せ / Turn back the five armies and reclaim 55% of the realm' },
    gold:{ def:480, by:{ wei:1200, wu:1000, shu:750, nanman:450 } }, food:{ def:950, by:{ wei:2700, wu:2100, shu:1600, nanman:900 } },
    relations:[['wei','nanman','alliance'],['shu','wu','truce',8],['liaodong','wei','alliance'],['wu','shixie','alliance']],
    wildSeed:'five_routes', waste:{ luo_yang:1 },
    names:{ wei:['魏','曹丕','魏','WEI'], shu:['蜀漢','劉禅','蜀','SHU HAN'], wu:['呉','孫権','呉','WU'], liaodong:['公孫恭軍','公孫恭','遼','GONGSUN GONG'], nanman:['南蛮','孟獲','蛮','NANMAN'] },
    notes:'荊州は関羽の敗死（219年）で呉へ、上庸は孟達が魏へ降って魏領。蜀漢は夷陵の敗戦と劉備の死の直後。南中では雍闓が建寧、朱褒が牂牁で背き、永昌だけは呂凱が蜀のために守り抜いた。士燮は呉に臣従。',
    own:[ ['wei',62,'xu_chang chen_liu pu_yang luo_yang chang_an wan ru_nan shou_chun he_fei guang_ling xia_pi xiao_pei ye nan_pi ping_yuan bei_hai jin_yang shang_dang ji bei_ping xin_ye xiang_yang jiang_xia an_ding tian_shui wu_wei shang_yong'],
      ['shu',72,'cheng_du zi_tong han_zhong jiang_zhou yong_an yong_chang'], ['nanman',72,'jian_ning zang_ke'], ['wu',68,'jian_ye wu kuai_ji lu_jiang poyang wuchang nan_hai jiang_ling wu_ling chang_sha ling_ling gui_yang'], ['liaodong',62,'liao_dong'], ['shixie',54,'jiao_zhi'] ],
    gar:{ luo_yang:84, chang_an:86, xiang_yang:80, he_fei:76, jian_ye:86, wuchang:86, jiang_ling:82, cheng_du:92, han_zhong:86, yong_chang:44, ji:44, bei_ping:44, jin_yang:46, nan_pi:42, ping_yuan:42, bei_hai:42, ling_ling:48, gui_yang:48, nan_hai:46, wu_wei:46 },
    gens:{ luo_yang:['cao_pi','sima_yi','cao_xiu'], chang_an:['cao_zhen','zhang_he','guo_huai'], xiang_yang:['xu_huang'], jiang_xia:['wen_pin'], shang_yong:['meng_da'], shou_chun:['man_chong'], cheng_du:['zhuge_liang','zhao_yun','jiang_wan','fei_yi'], han_zhong:['wei_yan','ma_dai','wu_yi'], yong_an:['li_yan','chen_dao'], jiang_zhou:['ma_su','wang_ping'], zi_tong:['guan_xing','zhang_bao'], jian_ning:['meng_huo','lady_zhurong'], wuchang:['sun_quan','lu_xun','zhuge_jin'], jian_ye:['zhang_zhao','xu_sheng'], jiang_ling:['zhu_ran'], poyang:['zhou_tai'], lu_jiang:['pan_zhang'] } }
  ].map(build);
})();
