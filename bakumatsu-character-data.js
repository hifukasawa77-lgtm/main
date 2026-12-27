/* 志士編のゲーム用データ。思想・能力は本作独自の設定。 */
(function (root) {
  'use strict';
  const domains = [
    ['bakufu','徳川幕府','佐幕','開国',85], ['satsuma','薩摩藩','公議','開国',67],
    ['choshu','長州藩','尊王','攘夷',59], ['tosa','土佐藩','公議','開国',47],
    ['saga','佐賀藩','公議','開国',56], ['mito','水戸藩','尊王','攘夷',50],
    ['aizu','会津藩','佐幕','攘夷',61], ['kuwana','桑名藩','佐幕','攘夷',48],
    ['shonai','庄内藩','佐幕','開国',50], ['nagaoka','長岡藩','公議','開国',54],
    ['fukui','福井藩','公議','開国',53]
  ].map(([id,name,ideology,foreignPolicy,power]) => ({id,name,ideology,foreignPolicy,power}));
  const places = [
    ['ezo','箱館',70,26.5,'bakufu',true], ['shonai','鶴岡',67.5,42,'shonai'],
    ['tohoku','若松',66.5,50.5,'aizu'], ['nagaoka','長岡',57.5,51.5,'nagaoka'],
    ['echigo','新潟',60.5,46.5,'bakufu',true], ['fukui','福井',46.5,57.5,'fukui'],
    ['mito','水戸',72,58,'mito'], ['edo','江戸',64,63,'bakufu',true],
    ['kyoto','京都',43.5,62.5,null], ['kuwana','桑名',50.5,66,'kuwana'],
    ['choshu','萩',22.5,63,'choshu',true], ['tosa','高知',28.5,75.5,'tosa',true],
    ['saga','佐賀',13,69,'saga'], ['satsuma','鹿児島',12.5,83,'satsuma',true]
  ].map(([id,name,x,y,domainId,port=false]) => ({id,name,x,y,domainId,port}));
  const edges = [['ezo','shonai'],['shonai','tohoku'],['shonai','echigo'],['tohoku','echigo'],['tohoku','mito'],['tohoku','edo'],['nagaoka','echigo'],['nagaoka','fukui'],['mito','edo'],['edo','kuwana'],['kuwana','kyoto'],['kyoto','fukui'],['kyoto','choshu'],['kyoto','tosa'],['choshu','saga'],['choshu','satsuma'],['tosa','satsuma'],['saga','satsuma']];
  /* at＝年代ごとの居場所と身分／absent＝その年代では選べない理由（ここに書いた年代には登場もしない）／
   * lost＝その年代では、史実ならすでに世を去っている（「もし生きていたら」として選べる）／
   * bio＝選ぶ画面の紹介／art＝斬り合いの奥義の名（本作で付けた名）／robe＝斬り合いの着物の色（色相・彩度の倍率・明るさの倍率） */
  const heroes = [
    {id:'ryoma',name:'坂本龍馬',domainId:'tosa',locationId:'tosa',ideology:'尊王',foreignPolicy:'開国',rank:1,progressiveness:80,sword:72,military:60,learning:66,charm:88,portrait:'sakamoto-ryoma',favorite:'本音',lost:['boshin'],bio:'土佐の郷士の家に生まれ、江戸で剣を学ぶ。人なつこさで、敵どうしの藩を結ぶ。',art:'浦風の一閃',robe:[205,0.7,1]},
    {id:'saigo',name:'西郷隆盛',domainId:'satsuma',locationId:'satsuma',ideology:'尊王',foreignPolicy:'開国',rank:1,progressiveness:65,sword:65,military:88,learning:60,charm:90,portrait:'saigo-takamori',favorite:'威圧',bio:'薩摩を率いる大きな器。兵を動かす力と人望は、志士の中でも群を抜く。',art:'桜島おろし',robe:[28,0.55,0.9]},
    {id:'katsura',name:'桂小五郎',domainId:'choshu',locationId:'choshu',ideology:'尊王',foreignPolicy:'攘夷',rank:1,progressiveness:70,sword:85,military:60,learning:88,charm:72,portrait:'kido-takayoshi',favorite:'理論',bio:'江戸の道場で塾頭を務めた剣の名手。学もあり、理を尽くして藩論を動かす。',art:'霞くずし',robe:[90,0.5,0.95]},
    {id:'katsu',name:'勝海舟',domainId:'bakufu',locationId:'edo',ideology:'公議',foreignPolicy:'開国',rank:1,progressiveness:90,sword:70,military:76,learning:90,charm:80,portrait:'katsu-kaishu',favorite:'理論',bio:'幕府の海軍を育てた知恵者。戦に勝つより、戦をせずに済ませる道をさがす。',art:'波返し',robe:[212,0.75,0.8]},
    {id:'oguri',name:'小栗忠順',domainId:'bakufu',locationId:'edo',ideology:'佐幕',foreignPolicy:'開国',rank:1,progressiveness:85,sword:58,military:76,learning:88,charm:65,portrait:'oguri-tadamasa',favorite:'賄賂',bio:'傾く幕府の台所を支えた勘定奉行。製鉄所を建て、国の力を内から立て直す。',art:'上州の空風',robe:[35,0.25,0.75]},
    // 1858年は江戸の試衛館、1863年は京で会津藩お預かり、1868年は幕臣。
    {id:'hijikata',name:'土方歳三',domainId:'aizu',locationId:'kyoto',ideology:'佐幕',foreignPolicy:'攘夷',rank:1,progressiveness:62,sword:88,military:86,learning:56,charm:74,portrait:'hijikata-toshizo',favorite:'本音',at:{ansei:{domainId:'bakufu',locationId:'edo',rank:0},boshin:{domainId:'bakufu'}},bio:'新選組の副長。志士の中で随一の剣の使い手。斬り合いで道を開くならこの人。',art:'誠の一太刀',robe:[212,1.1,0.95]},
    // 1858年は長岡の藩士、1868年1月は藩主に従って上方におり、家老に進む年。
    {id:'kawai',name:'河井継之助',domainId:'nagaoka',locationId:'nagaoka',ideology:'公議',foreignPolicy:'開国',rank:1,progressiveness:86,sword:62,military:88,learning:84,charm:72,portrait:'kawai-tsugunosuke',favorite:'理論',at:{boshin:{locationId:'kyoto',rank:2}},bio:'越後長岡の改革者。どちらの軍にも付かず、小藩が自分の足で立つ道をさがす。',art:'蒼龍一喝',robe:[225,0.5,0.7]},
    // 大庄屋の家の生まれ。身分は低いが、足で諸藩をつないだ。
    {id:'nakaoka',name:'中岡慎太郎',domainId:'tosa',locationId:'tosa',ideology:'尊王',foreignPolicy:'攘夷',rank:0,progressiveness:72,sword:76,military:82,learning:76,charm:80,portrait:'nakaoka-shintaro',favorite:'本音',at:{boshin:{locationId:'kyoto',rank:1,foreignPolicy:'開国'}},lost:['boshin'],bio:'土佐の大庄屋の生まれ。身分はないが、薩摩と長州のあいだを歩き通して手を結ばせる。',art:'陸援の疾風',robe:[14,0.8,0.85]},
    // 1845年生まれ。1868年は、鳥羽・伏見で倒れた弟の衣をまとい、銃を手に鶴ヶ城へ入った。
    {id:'yae',name:'山本八重',domainId:'aizu',locationId:'tohoku',ideology:'佐幕',foreignPolicy:'開国',rank:1,progressiveness:82,sword:66,military:92,learning:78,charm:78,portrait:'yamamoto-yaeko',favorite:'本音',absent:{ansei:'まだ十三歳。1868年の戊辰戦争から登場します。',bunkyu:'まだ十代。1868年の戊辰戦争から登場します。',history1863:'まだ十代。1868年の戊辰戦争から登場します。'},bio:'会津の砲術師範の家の娘。亡き弟の衣をまとい、銃を取ってふるさとを守る。',art:'鶴ヶ城の雪風',robe:[345,0.75,0.9]},
    // 1862年から1867年はオランダ留学中。
    {id:'enomoto',name:'榎本武揚',domainId:'bakufu',locationId:'edo',ideology:'佐幕',foreignPolicy:'開国',rank:1,progressiveness:94,sword:62,military:86,learning:92,charm:74,portrait:'enomoto-takeaki',favorite:'理論',absent:{bunkyu:'オランダへ留学中（1862〜67年）。1858年か1868年で選べます。',history1863:'オランダへ留学中（1862〜67年）。1858年か1868年で選べます。'},bio:'長崎とオランダで航海を学んだ幕府海軍の星。北の海に、新しい国を思い描く。',art:'開陽の大波',robe:[218,0.9,0.7]},
    {id:'kusaka',name:'久坂玄瑞',domainId:'choshu',locationId:'choshu',ideology:'尊王',foreignPolicy:'攘夷',rank:1,progressiveness:60,sword:74,military:72,learning:90,charm:86,portrait:'kusaka-genzui',favorite:'理論',at:{ansei:{rank:0},bunkyu:{locationId:'kyoto'},history1863:{locationId:'kyoto'}},lost:['boshin'],bio:'松下村塾の双璧の一人。よく通る声と熱い言葉で、長州の若者を京へ導く。',art:'松陰の遺志',robe:[160,0.9,0.8]}
  ];
  const data = {
    domains,places,edges,heroes,
    scenarios:[{id:'history1863',name:'歴史合戦・文久三年（1863）',year:1863,month:8,day:1,history:true},{id:'boshin',name:'歴史合戦・戊辰戦争（1868）',year:1868,month:1,day:20,history:true},{id:'ansei',name:'安政五年・条約と藩論',year:1858,month:6,day:1},{id:'bunkyu',name:'文久三年・京の風雲',year:1863,month:8,day:1}],
    ideologies:['尊王','公議','佐幕'], foreignPolicies:['開国','攘夷'], ranks:['浪士','藩士','重臣','藩主'],
    methods:['賄賂','脅迫','理論','威圧','本音'], phases:['朝','昼','夕','夜'],
    colors:{'尊王':'#c56d52','公議':'#519c8e','佐幕':'#688ebc'},
    capitals:{bakufu:'edo',aizu:'tohoku'},
    help:'十一の勢力の考えを一つにまとめ、最後の大仕事を果たすと維新達成です。人に会って語り、信頼80で同志に。同志の紹介で、家老、藩主へと近づきます。'
  };
  root.BakumatsuCharacterData=data;
  if (typeof module !== 'undefined' && module.exports) module.exports=data;
})(typeof globalThis !== 'undefined' ? globalThis : this);
