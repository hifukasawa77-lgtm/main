/* sengoku-history.js — 戦国風雲記「史実モード」
 *
 * AI大名は CHRONICLE（史実の年表）に載った月に、載った城だけを攻める。
 *   ・AI同士の戦いは史実どおりに決着する（兵の損耗だけは普通の合戦の計算に従う）
 *   ・プレイヤーの城が相手なら、結果を決めずに本物の防衛戦にする。守り切れば歴史が変わる
 *   ・プレイヤーの家は年表に縛られない。プレイヤーが治める家の侵攻は自分で行う
 *   ・同盟・停戦・従属の間柄なら、年表の月でもプレイヤーへは攻めてこない
 * 状態は state.historical（真偽）と state.history.clans（途中で興った家の定義）だけ。
 * 城の「史実の主」は日付から毎回求めるので、保存データと年表がずれることはない。
 *
 * 本体（sengoku.html）の関数・データを実行時に参照する。史実モードでない時は何もしない。
 */
(function(){
'use strict';

// [年, 月, 大名ID, 種別, 出来事, 城ID（空白区切り）]
//   w = 合戦   r = 相続・独立・旗揚げ（城の武将ごと移る）   m = 国替え（武将は元の家に付いて行く）
// 月は通説による。月まで伝わらないものは前後の出来事から置いた。
const CHRONICLE = [
  [1537,3,'hojo','w','河東の乱','siro_ichi_8208_56fd_5bfa_57ce'], // 興国寺城
  [1537,7,'hojo','w','河越城攻略','siro_ichi_6cb3_8d8a_57ce'], // 河越城
  [1538,10,'satomi','w','国府台合戦ののち、里見家が上総へ進む','siro_ichi_4f50_8cab_57ce'], // 佐貫城
  [1539,3,'shimazu','w','薩州家を制す','custom_castle_izumi_satsuma'], // 出水城
  [1542,7,'takeda','w','諏訪侵攻','siro_ichi_4e0a_539f_57ce'], // 上原城
  [1544,8,'satomi','w','正木時茂、小田喜城を取る','siro_ichi_5927_591a_559c_57ce'], // 大多喜城
  [1545,4,'takeda','w','伊那侵攻','siro_ichi_98ef_7530_57ce'], // 飯田城
  [1545,11,'imagawa','w','河東を取り戻す','siro_ichi_8208_56fd_5bfa_57ce'], // 興国寺城
  [1546,1,'ryuzoji','r','龍造寺家の台頭','hizen'], // 佐賀城
  [1546,5,'hojo','w','河越夜戦の余勢','siro_ichi_9262_5f62_57ce hachioji shimousa siro_ichi_5fcd_57ce'], // 鉢形城・八王子城・関宿城・忍城
  [1546,6,'nagano','r','長野業正、西上野をまとめる','kozuke siro_ichi_677e_4e95_7530_57ce siro_ichi_5ca9_6ac3_57ce'], // 箕輪城・松井田城・岩櫃城
  [1546,11,'imagawa','w','今橋城攻め','siro_ichi_5409_7530_57ce'], // 吉田城
  [1547,8,'ryuzoji','w','少弐家を追う','custom_castle_seifukuji'], // 勢福寺城
  [1547,8,'mori','r','元春、吉川家を継ぐ','custom_castle_ogurayama_aki'], // 小倉山城
  [1547,9,'imagawa','w','田原城攻め','siro_ichi_7530_539f_57ce'], // 田原城
  [1548,1,'hojo','r','岩付太田家を従える','siro_ichi_5ca9_4ed8_57ce'], // 岩付城
  [1549,3,'imagawa','w','松平家を従える','mikawa siro_ichi_9577_7be0_57ce siro_ichi_8db3_52a9_57ce siro_ichi_897f_5c3e_57ce'], // 岡崎城・長篠城・足助城・西尾城
  [1549,6,'miyoshi','r','江口の戦い','awa_shikoku sanuki siro_ichi_6d32_672c_57ce settsu siro_ichi_6709_5ca1_57ce siro_ichi_767d_5730_57ce siro_ichi_6d77_90e8_57ce siro_ichi_5929_9727_57ce siro_ichi_864e_4e38_57ce'], // 勝瑞城・十河城・洲本城・芥川山城・有岡城・白地城・海部城・天霧城・虎丸城
  [1549,7,'miyoshi','w','三好長慶、畿内を制す','izumi'], // 岸和田城
  [1549,9,'miyoshi','w','三好長慶、畿内を制す','kawachi'], // 飯盛山城
  [1549,9,'mori','r','隆景、小早川家を継ぐ','custom_castle_takayama_aki'], // 安芸高山城
  [1549,11,'miyoshi','w','大和侵攻','yamato custom_castle_tsutsui'], // 多聞山城・筒井城
  [1550,7,'takeda','w','小笠原長時を追う','minami_shinano'], // 深志城
  [1550,8,'otomo','w','菊池家を追う','custom_castle_kumafu'], // 隈府城
  [1551,11,'urakami','w','浦上宗景の台頭','bizen'], // 岡山城
  [1552,7,'mori','w','備後平定','bingo'], // 神辺城
  [1552,11,'satomi','w','上総侵攻','custom_castle_mariyatsu'], // 真里谷城
  [1553,4,'takeda','w','村上義清を追う','siro_ichi_845b_5c3e_57ce'], // 葛尾城
  [1553,8,'takeda','w','北信濃侵攻','shinano'], // 海津城
  [1554,8,'takeda','w','佐久平定','komoro_shinano'], // 小諸城
  [1554,11,'hojo','w','酒井家、北条方に付く','siro_ichi_6771_91d1_57ce'], // 東金城
  [1555,8,'takeda','r','木曽家を従える','siro_ichi_6728_66fd_798f_5cf6_57ce'], // 木曽福島城
  [1557,3,'mori','w','防長経略','suo nagato'], // 山口館・櫛崎城
  [1557,7,'otomo','w','筑前・豊前へ進出','koshozan_chikuzen buzen'], // 古処山城・小倉城
  [1557,8,'otomo','w','筑前・豊前へ進出','chikuzen siro_ichi_57ce_4e95_8c37_57ce'], // 立花山城・城井谷城
  [1557,9,'hojo','r','千葉家を従える','sakura_shimousa'], // 佐倉城
  [1560,6,'tokugawa','r','松平元康、独立','mikawa'], // 岡崎城
  [1560,6,'oda','w','桶狭間の戦い','siro_ichi_9cf4_6d77_57ce'], // 鳴海城
  [1560,9,'uesugi','w','関東出兵','numata_kozuke'], // 沼田城
  [1561,4,'mimura','w','三村家親の備中制覇','bitchu'], // 備中松山城
  [1562,5,'mori','w','石見銀山の確保','iwami'], // 山吹城
  [1562,9,'tokugawa','w','三河平定','siro_ichi_9577_7be0_57ce siro_ichi_8db3_52a9_57ce siro_ichi_897f_5c3e_57ce'], // 長篠城・足助城・西尾城
  [1562,6,'mori','w','伯耆進出','siro_ichi_7fbd_8863_77f3_57ce'], // 羽衣石城
  [1563,10,'takeda','w','岩櫃城を落とす','siro_ichi_5ca9_6ac3_57ce'], // 岩櫃城
  [1564,3,'mori','w','山陰進出','hoki inaba'], // 米子城・鳥取城
  [1564,8,'uesugi','r','長尾政景の死','sakado_echigo'], // 坂戸城
  [1564,9,'takeda','w','安中家を降す','siro_ichi_677e_4e95_7530_57ce'], // 松井田城
  [1565,3,'tokugawa','w','三河平定','siro_ichi_5409_7530_57ce siro_ichi_7530_539f_57ce'], // 吉田城・田原城
  [1566,9,'takeda','w','箕輪城の戦い','kozuke'], // 箕輪城
  [1566,11,'mori','w','月山富田城の戦い','izumo'], // 月山富田城
  [1566,12,'mori','w','美作進出','siro_ichi_6d25_5c71_57ce'], // 津山城
  [1567,8,'oda','w','稲葉山城の戦い','mino siro_ichi_5927_57a3_57ce'], // 稲葉山城・大垣城
  [1567,9,'oda','w','美濃平定','siro_ichi_90e1_4e0a_516b_5e61_57ce'], // 郡上八幡城
  [1568,2,'oda','w','北伊勢攻め','siro_ichi_4f0a_52e2_4e80_5c71_57ce siro_ichi_5b89_6fc3_6d25_57ce'], // 伊勢亀山城・安濃津城
  [1568,6,'ito','w','飫肥城を取る','siro_ichi_98eb_80a5_57ce'], // 飫肥城
  [1568,9,'oda','w','信長上洛','omi siro_ichi_6c34_53e3_57ce settsu siro_ichi_6709_5ca1_57ce siro_ichi_52dd_9f8d_5bfa_57ce'], // 観音寺城・水口城・芥川山城・有岡城・勝龍寺城
  [1568,10,'oda','w','畿内平定','takaya_kawachi kawachi izumi'], // 高屋城・飯盛山城・岸和田城
  [1568,11,'chosokabe','w','土佐中部の平定','urado_tosa siro_ichi_672c_5c71_57ce'], // 浦戸城・本山城
  [1568,12,'takeda','w','駿河侵攻','suruga'], // 駿府館
  [1568,12,'tokugawa','w','遠江侵攻','totomi siro_ichi_4e8c_4fe3_57ce'], // 曳馬城・二俣城
  [1568,12,'hojo','w','駿河へ援軍を出す','siro_ichi_8208_56fd_5bfa_57ce'], // 興国寺城
  [1569,1,'tokugawa','w','遠江侵攻','siro_ichi_9ad8_5929_795e_57ce'], // 高天神城
  [1569,8,'oda','w','但馬攻め','siro_ichi_7af9_7530_57ce'], // 竹田城
  [1569,8,'chosokabe','w','安芸国虎を破る','siro_ichi_5b89_82b8_57ce'], // 安芸城
  [1569,10,'oda','w','大河内城の戦い','ise shima'], // 霧山城・鳥羽城
  [1569,11,'satake','w','手這坂の戦い','tsuchiura_hitachi'], // 土浦城
  [1569,12,'takeda','w','蒲原城の戦い','siro_ichi_84b2_539f_57ce'], // 蒲原城
  [1569,12,'satake','r','岩城家を従える','iinodaira_mutsu'], // 飯野平城
  [1570,1,'takeda','w','駿河平定','siro_ichi_7530_4e2d_57ce'], // 田中城
  [1570,4,'oda','w','若狭攻め','nochiseyama_wakasa'], // 後瀬山城
  [1571,4,'takeda','w','三河侵攻','siro_ichi_9577_7be0_57ce'], // 長篠城
  [1571,5,'tsugaru','r','津軽為信の挙兵','tsugaru'], // 弘前城
  [1571,12,'takeda','r','甲相同盟が戻る','siro_ichi_8208_56fd_5bfa_57ce'], // 興国寺城
  [1572,12,'takeda','w','二俣城の戦い','siro_ichi_4e8c_4fe3_57ce'], // 二俣城
  [1573,7,'oda','w','室町幕府滅亡','yamashiro'], // 二条御所
  [1573,8,'oda','w','一乗谷城の戦い','echizen siro_ichi_91d1_30b1_5d0e_57ce wakasa'], // 一乗谷城・金ケ崎城・国吉城
  [1573,9,'oda','w','小谷城の戦い','kita_omi siro_ichi_673d_6728_8c37_57ce'], // 小谷城・朽木谷城
  [1573,11,'ukita','r','宇喜多直家、岡山へ','bizen'], // 岡山城
  [1573,12,'oda','w','大和平定','yamato custom_castle_tsutsui'], // 多聞山城・筒井城
  [1573,12,'ryuzoji','r','波多家を従える','siro_ichi_5cb8_5cb3_57ce'], // 岸岳城
  [1573,12,'hojo','r','江戸崎の土岐家を従える','siro_ichi_6c5f_6238_5d0e_57ce'], // 江戸崎城
  [1574,2,'shimazu','r','肝付家を従える','custom_castle_takayama'], // 高山城
  [1574,6,'takeda','w','第一次高天神城の戦い','siro_ichi_9ad8_5929_795e_57ce'], // 高天神城
  [1574,9,'oda','w','長島一向一揆','siro_ichi_9577_5cf6_57ce'], // 長島城
  [1574,12,'hojo','r','守谷の相馬家を従える','siro_ichi_5b88_8c37_57ce'], // 守谷城
  [1575,5,'tokugawa','w','長篠の戦い','siro_ichi_9577_7be0_57ce'], // 長篠城
  [1575,6,'mori','w','備中兵乱','bitchu siro_ichi_5099_4e2d_9ad8_677e_57ce'], // 備中松山城・備中高松城
  [1575,7,'chosokabe','w','四万十川の戦い','nishi_tosa'], // 中村御所
  [1575,9,'ukita','w','天神山城の戦い','custom_castle_tenjinyama siro_ichi_6d25_5c71_57ce'], // 天神山城・津山城
  [1575,9,'chosokabe','w','阿波海部へ進む','siro_ichi_6d77_90e8_57ce'], // 海部城
  [1575,12,'tokugawa','w','二俣城奪回','siro_ichi_4e8c_4fe3_57ce'], // 二俣城
  [1576,2,'ashikaga','r','鞆幕府','bingo'], // 神辺城
  [1576,9,'mori','w','美作攻め','mimasaka'], // 高田城
  [1577,3,'chosokabe','w','大西覚養を降す','siro_ichi_767d_5730_57ce'], // 白地城
  [1577,9,'uesugi','w','七尾城の戦い','noto siro_ichi_7a74_6c34_57ce siro_ichi_672b_68ee_57ce'], // 七尾城・穴水城・末森城
  [1577,10,'oda','w','中国攻め・丹波攻め','harima siro_ichi_4e39_6ce2_4e80_5c71_57ce'], // 姫路城・丹波亀山城
  [1577,11,'oda','w','中国攻め','siro_ichi_5ba4_6d25_57ce'], // 室津城
  [1577,12,'oda','w','上月城の戦い','siro_ichi_4e0a_6708_57ce'], // 上月城
  [1577,12,'shimazu','w','伊東家を追う','hyuga siro_ichi_677e_5c3e_57ce siro_ichi_98eb_80a5_57ce'], // 佐土原城・松尾城・飫肥城
  [1578,7,'tsugaru','w','浪岡城攻略','siro_ichi_6d6a_5ca1_57ce'], // 浪岡城
  [1578,10,'oda','w','月岡野の戦い','etchu'], // 富山城
  [1579,4,'chosokabe','w','香川家を従える','siro_ichi_5929_9727_57ce'], // 天霧城
  [1579,6,'oda','w','八上城の戦い','tanba'], // 八上城
  [1579,7,'oda','w','丹後平定','tango'], // 弓木城
  [1579,8,'oda','w','黒井城の戦い','kuroi_tanba'], // 黒井城
  [1579,9,'oda','r','南条元続の離反','siro_ichi_7fbd_8863_77f3_57ce'], // 羽衣石城
  [1580,1,'oda','w','三木合戦','harima_miki gochaku_harima'], // 三木城・御着城
  [1580,4,'oda','w','加賀一向一揆の鎮圧','kaga siro_ichi_5927_8056_5bfa_57ce'], // 尾山御坊・大聖寺城
  [1580,5,'oda','w','但馬平定','tajima'], // 此隅山城
  [1580,8,'oda','w','石山合戦の終結','custom_castle_ishiyama_gobo kii'], // 石山御坊・鷺森御坊
  [1581,3,'oda','w','能登平定','noto siro_ichi_7a74_6c34_57ce siro_ichi_672b_68ee_57ce'], // 七尾城・穴水城・末森城
  [1581,3,'tokugawa','w','第二次高天神城の戦い','siro_ichi_9ad8_5929_795e_57ce'], // 高天神城
  [1581,5,'ryuzoji','w','蒲池家を討つ','chikugo'], // 柳川城
  [1581,5,'mogami','w','鮭延城攻め','siro_ichi_9bad_5ef6_57ce'], // 鮭延城
  [1581,9,'oda','w','天正伊賀の乱','iga'], // 伊賀上野城
  [1581,9,'shimazu','r','相良家を従える','hitoyoshi_higo siro_ichi_53e4_9e93_57ce'], // 人吉城・古麓城
  [1581,11,'oda','w','淡路平定','siro_ichi_6d32_672c_57ce'], // 洲本城
  [1582,3,'oda','w','甲州征伐','siro_ichi_98ef_7530_57ce siro_ichi_4e0a_539f_57ce siro_ichi_6728_66fd_798f_5cf6_57ce minami_shinano kai siro_ichi_5ca9_6bbf_57ce shinano siro_ichi_845b_5c3e_57ce komoro_shinano kozuke siro_ichi_677e_4e95_7530_57ce siro_ichi_5ca9_6ac3_57ce'], // 飯田城・上原城・木曽福島城・深志城・躑躅ヶ崎館・岩殿城・海津城・葛尾城・小諸城・箕輪城・松井田城・岩櫃城
  [1582,3,'tokugawa','w','甲州征伐','suruga siro_ichi_84b2_539f_57ce siro_ichi_7530_4e2d_57ce siro_ichi_8208_56fd_5bfa_57ce'], // 駿府館・蒲原城・田中城・興国寺城
  [1582,6,'oda','w','魚津城の戦い','uozu_etchu'], // 魚津城
  [1582,7,'hojo','w','神流川の戦い','kozuke siro_ichi_677e_4e95_7530_57ce'], // 箕輪城・松井田城
  [1582,7,'uesugi','w','天正壬午の乱','shinano'], // 海津城
  [1582,7,'sanada','r','真田昌幸の自立','siro_ichi_845b_5c3e_57ce'], // 葛尾城
  [1582,8,'tokugawa','w','天正壬午の乱','kai siro_ichi_5ca9_6bbf_57ce'], // 躑躅ヶ崎館・岩殿城
  [1582,10,'tokugawa','w','天正壬午の乱','siro_ichi_98ef_7530_57ce siro_ichi_4e0a_539f_57ce siro_ichi_6728_66fd_798f_5cf6_57ce minami_shinano komoro_shinano'], // 飯田城・上原城・木曽福島城・深志城・小諸城
  [1582,10,'sanada','r','真田昌幸の自立','numata_kozuke siro_ichi_5ca9_6ac3_57ce'], // 沼田城・岩櫃城
  [1582,7,'hashiba','r','清須会議','omi yamashiro yamato kawachi izumi settsu tanba tango tajima harima kita_omi harima_miki kuroi_tanba gochaku_harima takaya_kawachi custom_castle_ishiyama_gobo custom_castle_tsutsui siro_ichi_52dd_9f8d_5bfa_57ce siro_ichi_7af9_7530_57ce siro_ichi_4e0a_6708_57ce siro_ichi_6d32_672c_57ce siro_ichi_6709_5ca1_57ce siro_ichi_673d_6728_8c37_57ce siro_ichi_6c34_53e3_57ce siro_ichi_4e39_6ce2_4e80_5c71_57ce siro_ichi_5ba4_6d25_57ce kii'], // 観音寺城・二条御所・多聞山城・飯盛山城・岸和田城・芥川山城・八上城・弓木城・此隅山城・姫路城・小谷城・三木城・黒井城・御着城・高屋城・石山御坊・筒井城・勝龍寺城・竹田城・上月城・洲本城・有岡城・朽木谷城・水口城・丹波亀山城・室津城・鷺森御坊
  [1582,7,'shibata','r','清須会議','kaga echizen siro_ichi_5927_8056_5bfa_57ce siro_ichi_91d1_30b1_5d0e_57ce'], // 尾山御坊・一乗谷城・大聖寺城・金ケ崎城
  [1582,7,'nobuo','r','清須会議','owari ise shima iga siro_ichi_9cf4_6d77_57ce siro_ichi_72ac_5c71_57ce siro_ichi_4f0a_52e2_4e80_5c71_57ce siro_ichi_5b89_6fc3_6d25_57ce'], // 清洲城・霧山城・鳥羽城・伊賀上野城・鳴海城・犬山城・伊勢亀山城・安濃津城
  [1582,7,'nobutaka','r','清須会議','mino siro_ichi_90e1_4e0a_516b_5e61_57ce siro_ichi_5927_57a3_57ce'], // 稲葉山城・郡上八幡城・大垣城
  [1582,7,'niwa','r','清須会議','wakasa nochiseyama_wakasa'], // 国吉城・後瀬山城
  [1582,7,'takigawa','r','清須会議','siro_ichi_9577_5cf6_57ce'], // 長島城
  [1582,7,'sassa','r','清須会議','etchu uozu_etchu'], // 富山城・魚津城
  [1582,7,'maeda','r','清須会議','noto siro_ichi_7a74_6c34_57ce siro_ichi_672b_68ee_57ce'], // 七尾城・穴水城・末森城
  [1582,7,'miki','r','三木自綱の自立','hida'], // 松倉城
  [1582,7,'uchigashima','r','内ヶ島氏理の自立','kaerikumo_hida'], // 帰雲城
  [1582,7,'mori','m','高松の和睦','siro_ichi_5099_4e2d_9ad8_677e_57ce'], // 備中高松城
  [1582,9,'chosokabe','w','中富川の戦い','awa_shikoku'], // 勝瑞城
  [1582,11,'mori','w','伯耆の奪回','siro_ichi_7fbd_8863_77f3_57ce'], // 羽衣石城
  [1582,12,'shimazu','w','肥後進出','higo'], // 隈本城
  [1583,3,'hashiba','w','伊勢亀山城攻め','siro_ichi_4f0a_52e2_4e80_5c71_57ce'], // 伊勢亀山城
  [1583,4,'hashiba','w','賤ヶ岳の戦い','echizen siro_ichi_91d1_30b1_5d0e_57ce siro_ichi_5927_8056_5bfa_57ce'], // 一乗谷城・金ケ崎城・大聖寺城
  [1583,4,'maeda','w','賤ヶ岳の戦い','kaga'], // 尾山御坊
  [1583,5,'hashiba','w','岐阜城開城','mino siro_ichi_5927_57a3_57ce siro_ichi_90e1_4e0a_516b_5e61_57ce'], // 稲葉山城・大垣城・郡上八幡城
  [1583,7,'nobuo','w','滝川一益の降伏','siro_ichi_9577_5cf6_57ce siro_ichi_4f0a_52e2_4e80_5c71_57ce'], // 長島城・伊勢亀山城
  [1584,6,'chosokabe','w','十河城の戦い','sanuki'], // 十河城
  [1584,6,'chosokabe','w','十河城の戦いののち、東讃岐を取る','siro_ichi_864e_4e38_57ce'], // 虎丸城
  [1585,3,'hashiba','w','紀州征伐','saika_kii kii'], // 雑賀城・鷺森御坊
  [1585,8,'hashiba','w','四国平定','awa_shikoku sanuki siro_ichi_5ddd_4e4b_6c5f_57ce siro_ichi_767d_5730_57ce siro_ichi_6d77_90e8_57ce siro_ichi_5929_9727_57ce siro_ichi_864e_4e38_57ce'], // 勝瑞城・十河城・川之江城・白地城・海部城・天霧城・虎丸城
  [1585,8,'mori','w','四国平定','iyo uwajima_iyo siro_ichi_5927_6d32_57ce siro_ichi_56fd_5206_5c71_57ce'], // 湯築城・宇和島城・大洲城・国分山城
  [1585,8,'hashiba','w','富山の役','etchu uozu_etchu'], // 富山城・魚津城
  [1585,8,'hashiba','w','飛騨攻め','hida kaerikumo_hida'], // 松倉城・帰雲城
  [1585,9,'shimazu','w','阿蘇合戦','aso_higo'], // 岩尾城
  [1585,9,'hashiba','m','丹羽家の減封','wakasa nochiseyama_wakasa'], // 国吉城・後瀬山城
  [1586,7,'shimazu','w','岩屋城の戦い','koshozan_chikuzen'], // 古処山城
  [1586,12,'shimazu','w','豊薩合戦','bungo'], // 府内館
  [1587,4,'otomo','w','九州平定','bungo'], // 府内館
  [1587,5,'hashiba','w','九州平定','koshozan_chikuzen higo custom_castle_kumafu aso_higo chikugo chikuzen buzen siro_ichi_57ce_4e95_8c37_57ce siro_ichi_677e_5c3e_57ce siro_ichi_98eb_80a5_57ce siro_ichi_53e4_9e93_57ce'], // 古処山城・隈本城・隈府城・岩尾城・柳川城・立花山城・小倉城・城井谷城・松尾城・飫肥城・古麓城
  [1588,5,'tsugaru','w','中里城攻略','siro_ichi_4e2d_91cc_57ce'], // 中里城
  [1589,6,'date','w','摺上原の戦い','iwashiro'], // 黒川城
  [1589,10,'date','w','須賀川城の戦い','sukagawa_iwaki custom_castle_shirakawa'], // 須賀川城・白河城
  [1590,4,'hashiba','w','小田原征伐','kozuke musashi siro_ichi_677e_4e95_7530_57ce'], // 箕輪城・江戸城・松井田城
  [1590,5,'hashiba','w','小田原征伐','siro_ichi_6cb3_8d8a_57ce sakura_shimousa shimousa siro_ichi_5c0f_673a_57ce siro_ichi_5ca9_4ed8_57ce siro_ichi_5b88_8c37_57ce siro_ichi_6c5f_6238_5d0e_57ce'], // 河越城・佐倉城・関宿城・小机城・岩付城・守谷城・江戸崎城
  [1590,6,'hashiba','w','小田原征伐','siro_ichi_9262_5f62_57ce hachioji izu nitta_kanayama_kozuke siro_ichi_5fcd_57ce'], // 鉢形城・八王子城・伊豆韮山城・新田金山城・忍城
  [1590,7,'hashiba','w','小田原征伐','sagami'], // 小田原城
  [1590,8,'tokugawa','m','徳川家康の関東移封','musashi sagami siro_ichi_6cb3_8d8a_57ce sakura_shimousa shimousa siro_ichi_5c0f_673a_57ce siro_ichi_9262_5f62_57ce hachioji izu kozuke nitta_kanayama_kozuke kazusa custom_castle_mariyatsu siro_ichi_7389_7e04_57ce siro_ichi_4e09_5d0e_57ce siro_ichi_4f50_8cab_57ce siro_ichi_5927_591a_559c_57ce siro_ichi_6771_91d1_57ce siro_ichi_5fcd_57ce siro_ichi_5ca9_4ed8_57ce siro_ichi_677e_4e95_7530_57ce siro_ichi_5b88_8c37_57ce'], // 江戸城・小田原城・河越城・佐倉城・関宿城・小机城・鉢形城・八王子城・伊豆韮山城・箕輪城・新田金山城・久留里城・真里谷城・玉縄城・三崎城・佐貫城・大多喜城・東金城・忍城・岩付城・松井田城・守谷城
  [1590,8,'hashiba','m','徳川家康の関東移封','mikawa siro_ichi_5409_7530_57ce siro_ichi_9577_7be0_57ce totomi siro_ichi_4e8c_4fe3_57ce siro_ichi_9ad8_5929_795e_57ce suruga siro_ichi_84b2_539f_57ce kai siro_ichi_5ca9_6bbf_57ce siro_ichi_98ef_7530_57ce siro_ichi_4e0a_539f_57ce siro_ichi_6728_66fd_798f_5cf6_57ce minami_shinano komoro_shinano siro_ichi_7530_4e2d_57ce siro_ichi_8208_56fd_5bfa_57ce siro_ichi_8db3_52a9_57ce siro_ichi_897f_5c3e_57ce siro_ichi_7530_539f_57ce'], // 岡崎城・吉田城・長篠城・曳馬城・二俣城・高天神城・駿府館・蒲原城・躑躅ヶ崎館・岩殿城・飯田城・上原城・木曽福島城・深志城・小諸城・田中城・興国寺城・足助城・西尾城・田原城
  [1590,8,'hashiba','m','織田信雄の改易','owari siro_ichi_72ac_5c71_57ce siro_ichi_9cf4_6d77_57ce ise shima iga siro_ichi_9577_5cf6_57ce siro_ichi_4f0a_52e2_4e80_5c71_57ce siro_ichi_5b89_6fc3_6d25_57ce'], // 清洲城・犬山城・鳴海城・霧山城・鳥羽城・伊賀上野城・長島城・伊勢亀山城・安濃津城
  [1590,8,'satake','m','江戸崎を佐竹方が継ぐ','siro_ichi_6c5f_6238_5d0e_57ce'], // 江戸崎城
  [1590,9,'hashiba','w','奥州仕置','iwashiro sukagawa_iwaki custom_castle_shirakawa rikuzen osaki siro_ichi_5ca9_51fa_5c71_57ce'], // 黒川城・須賀川城・白河城・寺池城・名生城・岩出山城
  [1590,12,'satake','w','常陸統一','daijo_hitachi'], // 府中城
  [1591,2,'satake','w','常陸統一','kashima_hitachi'], // 鹿島城
  [1591,9,'date','w','葛西大崎一揆の後','rikuzen osaki siro_ichi_5ca9_51fa_5c71_57ce'], // 寺池城・名生城・岩出山城
].map(r=>({at:r[0]*12+r[1]-1, year:r[0], month:r[1], clan:r[2], kind:r[3], label:r[4], pids:r[5].split(' ')}));

const byCastle={};
CHRONICLE.forEach(e=>e.pids.forEach(pid=>{ (byCastle[pid]=byCastle[pid]||[]).push(e); }));

const on=st=>!!(st && st.historical);
const now=st=>st.year*12+(st.month||1)-1;
const landOf=(st,did)=>Object.keys(st.provinces).filter(pid=>st.provinces[pid].owner===did);
const living=(st,did)=>!!(st.daimyo[did] && st.daimyo[did].alive && landOf(st,did).length);
const castle=pid=>(typeof CASTLE_NAMES!=='undefined' && CASTLE_NAMES[pid]) || (DATA.provById[pid]||{}).nameJP || pid;
// 「飯田城」「飯田城・上原城」「飯田城など9城」。評定の一行に収める
const castles=l=>l.length>2 ? castle(l[0])+'など'+l.length+'城' : l.map(castle).join('・');
const lifeOf=gid=>GENERAL_BIRTH_DEATH[gid]||{};
const nameOf=(st,did)=>{ const d=daimyoDef(st,did)||(eraScenario(st.year,did)||{daimyo:[]}).daimyo.find(x=>x.id===did); return d?d.nameJP:did; };
const nameEnOf=(st,did)=>{ const d=daimyoDef(st,did)||(eraScenario(st.year,did)||{daimyo:[]}).daimyo.find(x=>x.id===did); return d?d.nameEN:did; };

/* その城の史実の主。{clan, kind, prev}。kind が無ければシナリオ開始時から変わっていない */
function claim(st,pid){
  const scn=DATA.scenarios.find(s=>s.id===st.scenarioId), start=scn.year*12, t=now(st);
  let c={clan:(scn.own||{})[pid]||null, kind:null, prev:null};
  (byCastle[pid]||[]).forEach(e=>{ if (e.at>=start && e.at<=t && e.clan!==c.clan) c={clan:e.clan, kind:e.kind, prev:c.clan}; });
  return c;
}
/* この月すでに防衛戦が決まった城。もう一軍を重ねると、二戦目が落城前の守備兵のまま行われてしまう */
const underSiege=(st,pid)=>(st.pendingDefenses||[]).some(c=>c.dstId===pid);
/* 年表の月を過ぎた後のAIの出兵先。史実で自家の城のはずなのに他家が持っている城だけを取り返しに行く */
function mayAttack(st,did,pid){
  if (!on(st)) return true;
  if (underSiege(st,pid)) return false;
  const c=claim(st,pid); if (c.clan!==did) return false;
  // 国替え・相続で受け継ぐはずだった城を、元の持ち主のプレイヤーから力ずくでは奪わない
  return !(st.provinces[pid].owner===st.playerDaimyo && c.kind && c.kind!=='w' && c.prev===st.playerDaimyo);
}

/* 指定の年の様子を知るためのシナリオ。その家が城を持つ、年以降で最も早いもの（無ければ最後のもの） */
function eraScenario(year,did){
  const has=DATA.scenarios.filter(s=>Object.values(s.own||{}).includes(did) && s.daimyo.some(d=>d.id===did)).sort((a,b)=>a.year-b.year);
  return has.find(s=>s.year>=year) || has[has.length-1] || null;
}
const rosterCache={};
function rosterState(scn){ return rosterCache[scn.id]||(rosterCache[scn.id]=buildGameState(scn.id,scn.daimyo[0].id,'normal')); }

function unseat(st,gid){
  const g=st.generals[gid], p=g.location && st.provinces[g.location];
  if (p){ const i=p.generals.indexOf(gid); if (i>=0) p.generals.splice(i,1); }
  g.location=null;
}
function seat(st,gid,pid,did){
  unseat(st,gid);
  const g=st.generals[gid]; g.alive=true; g.daimyo=did; g.location=pid; g.loyalty=Math.max(70,g.loyalty||0);
  st.provinces[pid].generals.push(gid);
}
function homeOf(st,did,except){
  const own=landOf(st,did).filter(p=>p!==except), def=daimyoDef(st,did);
  if (def && own.includes(def.capital)) return def.capital;
  return own.sort((a,b)=>st.provinces[b].soldiers-st.provinces[a].soldiers)[0]||null;
}

/* 年表に初めて現れる家を盤へ加える */
function found(st,did){
  const scn=eraScenario(st.year,did); if (!scn) return false;
  if (!st.daimyo[did]) st.daimyo[did]=JSON.parse(JSON.stringify(rosterState(scn).daimyo[did]));
  st.daimyo[did].alive=true;
  st.history=st.history||{}; st.history.clans=st.history.clans||{};
  if (!daimyoOf(st).some(d=>d.id===did)) st.history.clans[did]=JSON.parse(JSON.stringify(scn.daimyo.find(d=>d.id===did)));
  ensureRealmSystems(st);
  return true;
}
/* 興った家へ、史実の家臣を集める。元の家(parents)・浪人だけを動かし、プレイヤーの家臣には触れない。
 * 当主本人だけは、主家の滅亡などで別の他家へ移っていても戻る（真田昌幸が徳川に居ると、息子が当主になってしまう） */
function gather(st,did,parents){
  const scn=eraScenario(st.year,did), base=rosterState(scn), lord=(scn.daimyo.find(d=>d.id===did)||{}).lord;
  Object.keys(base.generals).forEach(gid=>{
    const b=base.generals[gid], g=st.generals[gid]; if (!g || !b.alive || b.daimyo!==did) return;
    const life=lifeOf(gid);
    if (!g.alive && !(gid===lord && (!life.died || life.died>=st.year) && (!life.born || st.year-life.born>=13))) return;
    const recall=gid===lord && g.daimyo!==st.playerDaimyo && (daimyoDef(st,g.daimyo)||{}).lord!==gid;
    if (g.alive && g.daimyo && !recall && (g.daimyo===st.playerDaimyo || !parents.has(g.daimyo))) return;
    const pid=(b.location && st.provinces[b.location] && st.provinces[b.location].owner===did) ? b.location : homeOf(st,did);
    if (pid) seat(st,gid,pid,did);
  });
}

function handOver(st,pid,did,follow){
  const p=st.provinces[pid], from=p.owner, refuge=from && homeOf(st,from,pid), lord=from && (daimyoDef(st,from)||{}).lord;
  p.generals.slice().forEach(gid=>{
    if (refuge && (follow || gid===lord)) seat(st,gid,refuge,from);
    else st.generals[gid].daimyo=did;
  });
  p.owner=did; p.soldiers=Math.max(p.soldiers,600); p.legionId=null;
}

/* 出陣の支度。隣の城、無ければ最も兵の多い城から出る。続く城からも加勢が来る */
function muster(st,did,pid){
  const own=landOf(st,did); if (!own.length) return null;
  const near=neighborsOf(pid).filter(p=>own.includes(p)), men=p=>st.provinces[p].soldiers;
  const src=(near.length?near:own).slice().sort((a,b)=>men(b)-men(a))[0];
  let send=0;
  const draw=(p,rate)=>{ const n=Math.max(0,Math.round((men(p)-300)*rate)); st.provinces[p].soldiers-=n; send+=n; };
  draw(src,0.7);
  st.provinces[src].hasActed=true; // 年表の出陣をした城は、この月はもう動かない
  own.filter(p=>p!==src).sort((a,b)=>men(b)-men(a)).slice(0,2).forEach(p=>draw(p,0.35));
  const gens=st.provinces[src].generals.filter(g=>st.generals[g] && st.generals[g].alive);
  st.provinces[src].generals=st.provinces[src].generals.filter(g=>!gens.includes(g));
  return {src, send:Math.max(1000,send), gens};
}
function battleContext(st,did,pid,m){
  const t=st.provinces[pid];
  return { srcId:m.src, dstId:pid, year:st.year,
    attacker:{daimyo:did, family:did, soldiers:m.send, generals:m.gens},
    defender:{daimyo:t.owner, family:t.owner||'', soldiers:t.soldiers, generals:t.generals.filter(g=>st.generals[g] && st.generals[g].alive), castleLevel:t.castleLevel},
    terrain:(DATA.provById[pid]||{}).terrain, diplomacyBonus:0 };
}
/* AI同士の合戦。勝敗は史実どおり。史実でまだ存命の武将は、ここでは討死させない */
function conquer(st,did,pid){
  const m=muster(st,did,pid); if (!m) return false;
  const ctx=battleContext(st,did,pid,m), foe=ctx.defender.daimyo;
  const r=autoResolveBattle({ atkSoldiers:m.send, atkGenerals:m.gens, atkFamily:did, defSoldiers:ctx.defender.soldiers, defGenerals:ctx.defender.generals, defFamily:foe||'',
    year:st.year, castleLevel:ctx.defender.castleLevel, terrain:ctx.terrain, rngFn:()=>srand(st), atkFormation:'gankou', defFormation:'gankou' });
  const survivors=r.attackerWins ? r.atkSurvivors : 0;
  const res=Object.assign({},r,{attackerWins:true, atkSurvivors:Math.max(survivors,Math.round(m.send*0.4))});
  applyBattleResult(st,ctx,res,m.gens);
  const spared=gid=>{ const died=lifeOf(gid).died; return !died || died>st.year; };
  m.gens.forEach(gid=>{ if (!st.generals[gid].alive && spared(gid)) seat(st,gid,m.src,did); });
  const refuge=foe && homeOf(st,foe,pid);
  ctx.defender.generals.forEach(gid=>{ const g=st.generals[gid];
    if (!g.alive){ if (!spared(gid)) return; g.alive=true; g.daimyo=null; g.location=null; }
    if (!g.daimyo && refuge) seat(st,gid,refuge,foe); // 残る城があれば落ち延びる
  });
  return true;
}
function treaty(st,did){ const me=st.playerDaimyo; return areAllied(st,did,me) || inTruce(st,did,me) || isVassalBond(st,did,me); }

/* 月の終わりに一度、AIの行動の前に呼ぶ */
function month(st,log){
  if (!on(st)) return;
  const t=now(st), me=st.playerDaimyo, risen=new Map(), lines=[];
  if (st.month===1){ comeOfAge(st,lines); enlist(st); }
  CHRONICLE.filter(e=>e.at===t).forEach(e=>{
    if (e.clan===me) return;
    const done=[], who=()=>nameOf(st,e.clan);
    e.pids.forEach(pid=>{
      const p=st.provinces[pid]; if (!p || p.owner===e.clan) return;
      const mine=p.owner===me, from=p.owner;
      if (!living(st,e.clan)){
        // 旗揚げ。いちど盤にいて滅んだ家は、年表に再興がある時だけ戻る（足利義昭の鞆幕府、本能寺の後の飛騨）
        const again=(e.clan==='ashikaga' && e.year===1576) || (e.year===1582 && (e.clan==='miki' || e.clan==='uchigashima'));
        if (e.kind!=='r' || mine || (st.daimyo[e.clan] && !again) || !found(st,e.clan)) return;
        risen.set(e.clan,new Set());
      }
      if (e.kind!=='w'){
        if (mine) return;
        handOver(st,pid,e.clan,e.kind==='m'); done.push(pid);
        if (risen.has(e.clan) && from) risen.get(e.clan).add(from);
        return;
      }
      if (mine){
        if (underSiege(st,pid)) return;
        if (treaty(st,e.clan)){ lines.push('【史実】'+who()+'家は盟約を守り、'+castle(pid)+'攻めを見送った  /  '+nameEnOf(st,e.clan)+' honours your treaty and calls off its historical invasion'); return; }
        const m=muster(st,e.clan,pid); if (!m) return;
        const ctx=battleContext(st,e.clan,pid,m); ctx.attackerNameJP=who(); ctx.attackerNameEN=nameEnOf(st,e.clan); ctx.historical=e.label;
        (st.pendingDefenses=st.pendingDefenses||[]).push(ctx);
        lines.push('【史実】'+e.label+' — '+who()+'家が当家の'+castle(pid)+'へ攻め寄せた！  /  '+nameEnOf(st,e.clan)+' marches on your castle, as in history');
        return;
      }
      if (conquer(st,e.clan,pid)) done.push(pid);
    });
    if (done.length) lines.push('【史実】'+e.label+' — '+who()+'家が'+castles(done)+(e.kind==='w'?'を攻略':'を治める')+'  /  '+nameEnOf(st,e.clan)+' takes '+done.length+(done.length>1?' castles':' castle'));
  });
  risen.forEach((parents,did)=>{ risen.forEach((_,o)=>{ if (o!==did) parents.add(o); }); });
  // 集める相手の城に、他の興った家へ行くはずの家臣が居残っていてもよいよう、旗揚げが出そろってから集める
  risen.forEach((parents,did)=>gather(st,did,parents));
  // 別の出来事（歴史イベントなど）で年表から外れた他家同士の城は、史実の主が取り返す
  Object.keys(st.provinces).forEach(pid=>{
    const o=st.provinces[pid].owner, c=claim(st,pid).clan;
    if (o===me || c===me || !c || o===c || !living(st,c) || !conquer(st,c,pid)) return;
    lines.push('【史実】'+nameOf(st,c)+'家が'+castle(pid)+'を取り返した  /  '+nameEnOf(st,c)+' retakes a castle');
  });
  Object.keys(st.daimyo).forEach(id=>{ if (id!==me && st.daimyo[id].alive && !landOf(st,id).length) st.daimyo[id].alive=false; });
  // 三か月前の知らせ。守りを固めるか、盟約を結ぶ猶予になる
  CHRONICLE.filter(e=>e.at===t+3).forEach(e=>{
    if (e.clan===me){ const left=e.pids.filter(p=>st.provinces[p] && st.provinces[p].owner!==me); if (left.length) lines.push('【史実の好機】三か月後に'+castles(left)+'（'+e.label+'）  /  In history, your clan takes this castle in three months'); return; }
    if (e.kind!=='w' || !living(st,e.clan)) return;
    const hit=e.pids.filter(p=>st.provinces[p] && st.provinces[p].owner===me);
    if (hit.length) lines.push('【史実の兆し】'+nameOf(st,e.clan)+'家が三か月後に'+castles(hit)+'を狙う（'+e.label+'）  /  '+nameEnOf(st,e.clan)+' will march on you in three months');
  });
  if (log && lines.length) log.unshift(...lines);
}

/* 元服。長い年月を進めるので、その年に十五になる武将を、史実の家へ加える */
function comeOfAge(st,lines){
  const scn0=DATA.scenarios.find(s=>s.id===st.scenarioId); if (st.year<=scn0.year) return;
  const names=[];
  Object.keys(st.generals).forEach(gid=>{
    const g=st.generals[gid], life=lifeOf(gid); if (g.alive || !life.born || (life.died && life.died<=st.year)) return;
    const debut=Math.max(life.born+15, GENERAL_SCENARIO_START_YEAR[gid]||0);
    if (debut!==st.year || scn0.year-life.born>=13 && debut<=scn0.year) return;
    const scn=DATA.scenarios.find(s=>s.year>=st.year && rosterState(s).generals[gid] && rosterState(s).generals[gid].daimyo);
    g.alive=true; g.location=null; g.daimyo=null; g.loyalty=80;
    const b=scn ? rosterState(scn).generals[gid] : {daimyo:DATA.genById[gid] && DATA.genById[gid].family, location:null};
    const did=[b.daimyo].concat(PARENT[b.daimyo]||[]).find(id=>living(st,id)); if (!did) return;
    seat(st,gid,st.provinces[b.location] && st.provinces[b.location].owner===did ? b.location : homeOf(st,did), did);
    if (did===st.playerDaimyo) names.push(DATA.genById[gid].nameJP);
  });
  if (names.length) lines.push('【元服】'+names.slice(0,5).join('・')+(names.length>5?' ほか'+(names.length-5)+'名':'')+'が当家に加わった  /  Young retainers join your clan');
}
/* 年の初めに、他家が縁のある浪人を召し抱え、武将の居ない城へ置く。長く進めると城主の居ない城ばかりになるのを防ぐ */
function enlist(st){
  const pool={};
  Object.keys(st.generals).forEach(gid=>{ const g=st.generals[gid], f=(DATA.genById[gid]||{}).family; if (f && g.alive && !g.daimyo && !g.location) (pool[f]=pool[f]||[]).push(gid); });
  daimyoOf(st).forEach(d=>{
    if (d.id===st.playerDaimyo || !living(st,d.id)) return;
    const own=landOf(st,d.id), count=pid=>st.provinces[pid].generals.length;
    const from=[d.id].concat((PARENT[d.id]||[]).filter(p=>!living(st,p))), waiting=from.flatMap(f=>(pool[f]||[]).splice(0));
    const kin=gid=>kinOf(d,gid);
    waiting.filter(kin).forEach(gid=>seat(st,gid,homeOf(st,d.id),d.id));
    const rest=waiting.filter(gid=>!kin(gid));
    own.filter(pid=>!count(pid)).forEach(pid=>{
      if (rest.length){ seat(st,rest.shift(),pid,d.id); return; }
      const rich=own.slice().sort((a,b)=>count(b)-count(a))[0]; if (count(rich)<2) return;
      const spare=st.provinces[rich].generals.find(g=>g!==d.lord); if (spare){ const loy=st.generals[spare].loyalty; seat(st,spare,pid,d.id); st.generals[spare].loyalty=loy; }
    });
    rest.forEach(gid=>{ const f=DATA.genById[gid].family; (pool[f]=pool[f]||[]).push(gid); });
  });
}
// まだ興っていない家の武将は、元の家で元服する
const PARENT={ hashiba:['oda'], shibata:['oda'], nobuo:['oda'], nobutaka:['oda'], niwa:['oda'], takigawa:['oda'], sassa:['oda'], maeda:['oda'],
  tokugawa:['matsudaira','imagawa'], sanada:['takeda'], ukita:['urakami'], tsugaru:['nanbu'], miyoshi:['hosokawa_keicho'], ryuzoji:['shoni'], nagano:['yamanouchi_uesugi'] };

/* 大名の一覧に、途中で興った家を足し、年代に合わせて当主と家名を改める（長尾→上杉、土岐→斎藤 など）。
 * 当主は、その年代の当主が存命で同じ家に居る時だけ替える。プレイヤーの家は、当主が世を去った時だけ。
 * 年代の当主も居なければ、同じ姓を優先して家中から跡継ぎを立てる */
function kinOf(d,gid){ const n=(DATA.genById[gid]||{}).nameJP||'', lord=(DATA.genById[d.lord]||{}).nameJP||d.nameJP; return n.startsWith(lord.slice(0,2)) || n.startsWith(d.nameJP); }
function successor(st,d){
  const score=gid=>{ const g=DATA.genById[gid]; return (kinOf(d,gid)?1000:0)+g.stats.tou+g.stats.bu+g.stats.chi; };
  return Object.keys(st.generals).filter(gid=>st.generals[gid].alive && st.generals[gid].daimyo===d.id && DATA.genById[gid]).sort((a,b)=>score(b)-score(a))[0]||null;
}
const listCache=new WeakMap();
function wrapDaimyoOf(base){
  return function(st){
    const list=base(st); if (!on(st)) return list;
    const extra=(st.history && st.history.clans)||{}, key=now(st)+'|'+Object.keys(extra).length+'|'+list.length, hit=listCache.get(st);
    const alive=(gid,did)=>{ const g=st.generals && st.generals[gid]; return !!(g && g.alive && g.daimyo===did); };
    // 月の途中で当主が没したり家を離れたりしたら、その場で選び直す
    if (hit && hit.key===key && hit.list===list && hit.out.every((d,i)=>alive(d.lord,d.id)===hit.ok[i])) return hit.out;
    const heirs=st.lordHeirs||{};
    const all=list.concat(Object.keys(extra).filter(id=>!list.some(d=>d.id===id)).map(id=>heirs[id]?Object.assign({},extra[id],{lord:heirs[id]}):extra[id]));
    const out=all.map(d=>{
      const era=DATA.scenarios.filter(s=>s.year<=st.year && s.year>st.scenarioId).sort((a,b)=>b.year-a.year).map(s=>s.daimyo.find(x=>x.id===d.id)).find(Boolean);
      const mine=d.id===st.playerDaimyo; let lord=d.lord;
      if (era && era.lord!==lord && alive(era.lord,d.id) && (!mine || !alive(lord,d.id))) lord=era.lord;
      if (!alive(lord,d.id)) lord=successor(st,d)||lord;
      return Object.assign({},d,{lord},era && !mine ? {nameJP:era.nameJP,nameEN:era.nameEN} : null);
    });
    listCache.set(st,{key,list,out,ok:out.map(d=>alive(d.lord,d.id))}); return out;
  };
}

/* 今の盤が史実とどれだけ合っているか（検査用） */
function accuracy(st){
  const miss=[]; let n=0;
  Object.keys(st.provinces).forEach(pid=>{ const c=claim(st,pid); if (!c.clan) return; n++; if (st.provinces[pid].owner!==c.clan) miss.push(pid+':'+st.provinces[pid].owner+'≠'+c.clan); });
  return {total:n, hit:n-miss.length, miss};
}

window.SengokuHistory={CHRONICLE, on, claim, mayAttack, month, wrapDaimyoOf, accuracy};
})();
