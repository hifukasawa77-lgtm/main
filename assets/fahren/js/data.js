/* ファーレンクエスト: 数値と文章の一覧（魔物・店・依頼・成長） */
(function () {
  'use strict';
  const FQ = window.FQ;
  // b=動き方 hp=体力倍率 v=速さ s=見た目の大きさ(u) shot=弾
  const M = {
    slime: { n: 'スライム', b: 'hop', hp: 1.8, v: 30, s: 23, xp: 1 }, boar: { n: 'イノシシ', b: 'charge', hp: 3, v: 44, s: 31, xp: 1.4 }, goblin_spear: { n: '槍ゴブリン', b: 'lunge', hp: 2.6, v: 46, s: 31, rng: 48 }, goblin_warrior: { n: 'ゴブリン戦士', b: 'lunge', hp: 3.6, v: 48, s: 33, xp: 1.5 },
    river_toad: { n: '川ガマ', b: 'shoot', hp: 2, v: 28, s: 27, shot: 'water' }, stone_shooter: { n: '石吐き', b: 'shoot', hp: 2, v: 26, s: 26, shot: 'rock' }, forest_wisp: { n: '森の灯火', b: 'fly', hp: 1.4, v: 46, s: 24, glow: '#7dffb0' }, leaf_beetle: { n: '葉甲虫', b: 'leap', hp: 2, v: 34, s: 26 }, bat: { n: 'コウモリ', b: 'fly', hp: 1.2, v: 56, s: 25 },
    desert_scarab: { n: '砂スカラベ', b: 'charge', hp: 2.4, v: 40, s: 27 }, sand_bandit: { n: '砂賊', b: 'lunge', hp: 3, v: 54, s: 32 }, cactus_mimic: { n: 'サボテンもどき', b: 'shoot', hp: 3.4, v: 12, s: 32, shot: 'needle', spread: 3 }, scorpion: { n: '大サソリ', b: 'leap', hp: 3, v: 40, s: 31 }, dust_skull: { n: '塵の髑髏', b: 'fly', hp: 2, v: 52, s: 26 }, dune_serpent: { n: '砂蛇', b: 'burrow', hp: 3, v: 56, s: 31, shot: 'poison' }, worm: { n: '地虫', b: 'burrow', hp: 2.4, v: 50, s: 28, shot: 'rock' },
    spider: { n: '山蜘蛛', b: 'leap', hp: 2.8, v: 44, s: 30 }, crystal_golem: { n: '水晶ゴーレム', b: 'slam', hp: 6, v: 24, s: 42, xp: 2.2 }, ash_gargoyle: { n: '灰のガーゴイル', b: 'fly', hp: 3, v: 50, s: 33 }, lava_sprite: { n: '溶岩の精', b: 'shoot', hp: 2.2, v: 40, s: 27, shot: 'fire', glow: '#ff8a3a' }, magma_hound: { n: 'マグマハウンド', b: 'charge', hp: 3.8, v: 62, s: 34, glow: '#ff6a2a' },
    swamp_leech: { n: '沼ヒル', b: 'hop', hp: 3, v: 34, s: 27 }, bog_witch: { n: '沼の魔女', b: 'shoot', hp: 2.8, v: 34, s: 33, shot: 'poison', spread: 3 }
  };
  const SPAWN = { grass: ['slime', 'slime', 'boar', 'goblin_spear', 'stone_shooter'], forest: ['slime', 'boar', 'goblin_spear', 'leaf_beetle', 'forest_wisp', 'goblin_warrior', 'bat'], desert: ['desert_scarab', 'sand_bandit', 'cactus_mimic', 'scorpion', 'dust_skull', 'dune_serpent'], mountain: ['goblin_warrior', 'crystal_golem', 'spider', 'bat', 'worm', 'stone_shooter'], snow: ['crystal_golem', 'dust_skull', 'spider', 'ash_gargoyle'], volcano: ['lava_sprite', 'magma_hound', 'ash_gargoyle', 'goblin_warrior'], lake: ['river_toad', 'slime', 'forest_wisp', 'stone_shooter'], swamp: ['swamp_leech', 'bog_witch', 'river_toad', 'forest_wisp', 'bat'] };
  const BOSS = {
    boss_forest: { hp: 18, v: 26, s: 74, pat: ['charge', 'ring', 'root'], pat2: ['spiral', 'summon'], shot: 'leaf', add: 'leaf_beetle' }, boss_desert: { hp: 17, v: 40, s: 72, pat: ['charge', 'leap', 'fan'], pat2: ['rain', 'charge3'], shot: 'needle', add: 'scorpion' }, boss_lake: { hp: 18, v: 26, s: 74, pat: ['fan', 'ring', 'leap'], pat2: ['spiral', 'rain'], shot: 'water', add: 'river_toad' }, boss_swamp: { hp: 18, v: 24, s: 74, pat: ['fan', 'summon', 'ring'], pat2: ['rain', 'spiral'], shot: 'poison', add: 'swamp_leech' },
    boss_mountain: { hp: 22, v: 22, s: 80, pat: ['leap', 'rain', 'charge'], pat2: ['ring', 'leap3'], shot: 'rock', add: 'spider' }, boss_volcano: { hp: 22, v: 34, s: 80, pat: ['fan', 'rain', 'charge'], pat2: ['spiral', 'charge3'], shot: 'fire', add: 'lava_sprite' }, boss_sanctuary: { hp: 21, v: 40, s: 72, pat: ['charge3', 'fan', 'ring'], pat2: ['spiral', 'leap3'], shot: 'light', add: 'dust_skull' }, boss_gran: { hp: 30, v: 34, s: 84, pat: ['fan', 'charge', 'rain', 'ring'], pat2: ['spiral', 'leap3', 'charge3', 'summon'], shot: 'dark', add: 'ash_gargoyle' }
  };
  const SHOT = { rock: { c: '#b9a58d', item: 'rock' }, needle: { c: '#e8f2b0' }, water: { c: '#6fd0ff' }, poison: { c: '#c07bff' }, fire: { c: '#ff8a34', item: 'fire', add: 1 }, leaf: { c: '#86e06a' }, light: { c: '#fff1b8', add: 1 }, dark: { c: '#d0508f', add: 1 } };
  const PERKS = [{ id: 'life', n: '生命の器', e: 'Vitality', d: '最大ライフ +1', i: 'heart' }, { id: 'pow', n: '剛剣', e: 'Power', d: '剣の威力 +12%', i: 'sword' }, { id: 'sta', n: '持久', e: 'Stamina', d: 'スタミナ +20・回復が速く', i: 'potion' }, { id: 'crit', n: '見極め', e: 'Critical', d: '会心率 +7%', i: 'boom' }, { id: 'spd', n: '俊足', e: 'Swiftness', d: '移動の速さ +5%', i: 'arrow_right' }, { id: 'luck', n: '金運', e: 'Fortune', d: 'コイン +25%・落とし物 +', i: 'coin' }, { id: 'arrow', n: '射手', e: 'Archery', d: '矢と爆弾の威力 +20%', i: 'bow' }];
  const SHOPS = {
    weapon: { n: '武器屋・鍛冶', e: 'Weapons & Smith', items: [{ id: 'forge', n: '剣を鍛える', e: 'Forge sword', i: 'sword', d: '剣の威力 +20%' }, { id: 'bow', n: '弓', e: 'Bow', i: 'bow', p: 100, d: '矢10本つき。離れた敵を射る' }, { id: 'arrows', n: '矢 ×10', e: 'Arrows', i: 'arrow_up', p: 20, d: '弓で使う' }, { id: 'bombs', n: '爆弾 ×5', e: 'Bombs', i: 'bomb', p: 30, d: '岩も壊せる' }] },
    armor: { n: '防具屋', e: 'Armor', items: [{ id: 'shield', n: '盾', e: 'Shield', i: 'shield', p: 50, d: '正面の攻撃をスタミナで受け止める' }, { id: 'clothes', n: '皮の服', e: 'Leather clothes', i: 'clothes', p: 100, d: '受けるダメージ -15%' }, { id: 'armor', n: '皮の鎧', e: 'Leather armor', i: 'armor', p: 250, d: '受けるダメージ -35%' }] },
    item: { n: '道具屋', e: 'Items', items: [{ id: 'potion', n: '回復薬', e: 'Potion', i: 'potion', p: 20, d: 'ライフを3つ回復' }, { id: 'candle', n: '蝋燭', e: 'Candle', i: 'candle', p: 60, d: '炎を放つ。洞窟が明るくなる' }, { id: 'key', n: '鍵', e: 'Key', i: 'key', p: 50, d: 'ダンジョンの錠を1つ開ける' }, { id: 'bombs', n: '爆弾 ×5', e: 'Bombs', i: 'bomb', p: 30, d: '岩も壊せる' }] },
    inn: { n: '宿屋「麦の穂」', e: 'Inn', items: [{ id: 'rest', n: '泊まる', e: 'Stay the night', i: 'heart', p: 15, d: '全回復して朝になる' }] }
  };
  const FORGE = [120, 250, 450, 700, 1000];
  const QUESTS = {
    slime: { n: 'スライム退治', e: 'Slime Hunt', who: 'farmer', need: 5, unit: '匹', ask: ['畑がスライムに荒らされて困っているんだ。', '草原にいるスライムを5匹、退治してくれないか？'], mid: ['スライムは草原や森によくいるよ。頼んだぞ。'], done: ['助かったよ！ これは少ないけどお礼だ。'], re: { coins: 80, potions: 2, xp: 30 } },
    herb: { n: '月見草あつめ', e: 'Moon Herbs', who: 'healer', need: 6, unit: '本', ask: ['薬を作るのに「月見草」が要るの。青白く光る草よ。', '草原や森に生えているわ。6本集めてくれる？'], mid: ['月見草は夜のほうが見つけやすいわよ。よく光るから。'], done: ['ありがとう！ この薬、あなたに使ってほしいの。', '最大ライフが1つ増えた！'], re: { life: 1, xp: 50 } },
    dog: { n: '迷子のポチ', e: 'Lost Dog', who: 'dogowner', need: 1, unit: '', ask: ['うちの犬のポチが、草原へ走っていったきり戻らないの…。', '見かけたら、連れて帰ってきてくれない？'], mid: ['ポチは西の草原で見たって人がいたわ。地図に印をつけておくね。'], done: ['ポチ！ 良かった…本当にありがとう！'], re: { coins: 150, xp: 60 } },
    wanted: { n: '手配魔獣の討伐', e: 'Bounty Hunt', who: 'captain', need: 3, unit: '体', ask: ['腕が立ちそうだな。各地で暴れる三体の手配魔獣を追っている。', '森の「ガンブ」、砂漠の「ザラド」、山の「オルム」だ。討てば報奨金を出そう。'], mid: ['居場所は地図に赤い印で示してある。油断するなよ。'], done: ['見事だ！ 約束の報奨金だ。城の技で剣も鍛えてやろう。'], re: { coins: 400, forge: 1, xp: 150 } },
    chest: { n: '宝さがし', e: 'Treasure Seeker', who: 'explorer', need: 10, unit: '個', ask: ['世界のあちこちに古い宝箱が眠っているんだ。全部で36個！', '10個開けたら、とっておきをあげるよ。'], mid: ['地図の霧が晴れた場所をよく探してごらん。'], done: ['すごい！ 本物の冒険者だね。これを受け取って！'], re: { coins: 250, life: 1, xp: 100 } }
  };
  Object.assign(FQ, { MON: M, SPAWN, BOSS, SHOT, PERKS, SHOPS, FORGE, QUESTS });
})();
