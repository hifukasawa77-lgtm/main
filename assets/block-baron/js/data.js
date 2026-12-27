/* 街区王 — データ（盤・カード・目標・人格）。規則は rules.js、絵は view.js */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.BB_DATA = f(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var W = function (ja, en, area, rank, price, lots, lm, lmJa, lmEn, noteJa, noteEn) {
    return { type: 'ward', ja: ja, en: en, area: area, rank: rank, price: price, lots: lots, lm: lm, lmJa: lmJa, lmEn: lmEn, noteJa: noteJa, noteEn: noteEn };
  };
  var S = function (type, ja, en) { return { type: type, ja: ja, en: en }; };
  // 0 が手前の角。手前左の辺 → 左の角 → 奥 → 右の角 → 手前右。
  // scripts/estate-media/board.py の KIND / LOTS と並びをそろえる（ずれると、絵と規則が無言で食い違う。検査が照合する）
  var tiles = [
    S('start', '本社', 'HEAD OFFICE'),
    W('葛飾区', 'Katsushika', 'E', 'D', 200, 2, 'market', '門前にぎわい横丁', 'Temple Gate Arcade', '門前の商店街がにぎわった', 'The temple arcade is busy'),
    W('江戸川区', 'Edogawa', 'E', 'D', 230, 2, 'wheel', '臨海大観覧車', 'Bayside Wheel', '水辺の公園に人が集まった', 'Crowds at the waterside park'),
    S('chance', '運だめし', 'FORTUNE'),
    W('墨田区', 'Sumida', 'E', 'C', 280, 2, 'tower', '川辺の電波塔', 'Riverside Tower', '展望台の売上が伸びた', 'Observation deck sales rose'),
    S('auction', '競売場', 'AUCTION'),
    W('台東区', 'Taito', 'E', 'B', 320, 2, 'pagoda', '桜の五重塔', 'Cherry Pagoda', '寺町の参道がにぎわった', 'Visitors fill the old town'),
    W('江東区', 'Koto', 'E', 'B', 340, 2, 'dome', '湾岸アリーナ', 'Bay Arena', '湾岸の催しが当たった', 'A bay-area event was a hit'),
    S('bank', '中央銀行', 'BANK'),
    W('足立区', 'Adachi', 'N', 'D', 210, 2, 'garden', '花と緑の大温室', 'Great Greenhouse', '大きな公園の花まつり', 'Flower festival at the park'),
    W('荒川区', 'Arakawa', 'N', 'D', 220, 2, 'market', '下町ものづくり市', 'Makers Market', '町工場の新製品が売れた', 'Local workshops had a hit'),
    W('北区', 'Kita', 'N', 'C', 240, 2, 'station', '鉄道のまち記念駅', 'Railway Memorial Hall', '鉄道の催しに家族連れ', 'Families came for the trains'),
    S('chance', '運だめし', 'FORTUNE'),
    W('板橋区', 'Itabashi', 'N', 'C', 250, 2, 'garden', '熱帯植物館', 'Tropical Garden', '光学工場が増産した', 'The optics works expanded'),
    W('練馬区', 'Nerima', 'N', 'C', 260, 2, 'dome', '映像スタジオドーム', 'Studio Dome', '撮影所から協賛金', 'Sponsorship from the studios'),
    W('豊島区', 'Toshima', 'N', 'B', 330, 2, 'twin', '駅前ツインタワー', 'Station Twin Towers', '駅前の大型店が好調', 'Station stores did well'),
    S('plan', '都市計画局', 'CITY PLANNING'),
    W('中野区', 'Nakano', 'W', 'C', 300, 2, 'dome', '文化ホール', 'Culture Hall', '趣味の店に行列ができた', 'Queues at the hobby shops'),
    W('杉並区', 'Suginami', 'W', 'B', 310, 2, 'pagoda', '祭りの塔', 'Festival Pagoda', '夏の踊りで大にぎわい', 'The summer dance drew crowds'),
    W('大田区', 'Ota', 'W', 'B', 330, 2, 'airport', '海沿いの空港', 'Seaside Airport', '空港の利用が増えた', 'Air traffic increased'),
    S('chance', '運だめし', 'FORTUNE'),
    W('世田谷区', 'Setagaya', 'W', 'B', 350, 2, 'garden', '渓谷ガーデン', 'Valley Garden', '住みたい街で上位に', 'Ranked a favorite place to live'),
    W('目黒区', 'Meguro', 'W', 'A', 390, 2, 'pagoda', '川沿いの桜塔', 'Riverside Pagoda', '桜並木のカフェが満席', 'Cafes by the cherry trees are full'),
    W('品川区', 'Shinagawa', 'W', 'A', 420, 2, 'twin', '港口ツインタワー', 'Gateway Twin Towers', '新しい路線の話で活気', 'Buzz about a new rail line'),
    S('air', '交通ターミナル', 'TERMINAL'),
    W('文京区', 'Bunkyo', 'C', 'A', 360, 2, 'dome', '学びの大ドーム', 'Academy Dome', '学会で宿が埋まった', 'A conference filled the hotels'),
    W('新宿区', 'Shinjuku', 'C', 'S', 500, 3, 'twin', '副都心ツインタワー', 'Skyline Twin Towers', '巨大な駅の人波', 'Crowds at the giant station'),
    W('渋谷区', 'Shibuya', 'C', 'S', 540, 3, 'tower', '交差点の電波塔', 'Crossing Tower', '広告収入が入った', 'Advertising income arrived'),
    S('auction', '競売場', 'AUCTION'),
    W('中央区', 'Chuo', 'C', 'S', 560, 3, 'market', '老舗大通り市', 'Heritage Avenue', '百貨店の催事が大当たり', 'A department store fair was a hit'),
    W('港区', 'Minato', 'C', 'S', 620, 3, 'tower', '赤白の電波塔', 'Red and White Tower', '夜景の見える店が満席', 'Night-view restaurants are full'),
    W('千代田区', 'Chiyoda', 'C', 'S', 640, 3, 'station', '赤れんが中央駅', 'Red Brick Central', '官庁街の会議で満室', 'Government district is booked up')
  ];
  return {
    tiles: tiles,
    AREAS: { E: { ja: '城東', en: 'East', color: '#3f8fd0' }, N: { ja: '城北', en: 'North', color: '#3fae7a' }, W: { ja: '城南・城西', en: 'South-West', color: '#e0a43a' }, C: { ja: '都心', en: 'Central', color: '#d9536a' } },
    USES: {
      res: { ja: '住宅', en: 'Homes', rent: .7, dJa: '賃料は低いが、毎ターン家賃収入。不況でも減らない', dEn: 'Low rent, but steady income every turn even in a slump' },
      com: { ja: '商業', en: 'Shops', rent: 1.45, dJa: '止まった相手からの賃料が高い。景気で大きく動く', dEn: 'High rent from visitors. Swings with the economy' },
      off: { ja: 'オフィス', en: 'Offices', rent: 1, dJa: '好況で毎ターン大きな収入。同じエリアの地価も上げる', dEn: 'Big income in a boom. Lifts land prices in its area' }
    },
    MARKET: { boom: { ja: '好況', en: 'Boom' }, calm: { ja: '安定', en: 'Steady' }, slump: { ja: '不況', en: 'Slump' } },
    CARDS: {
      express: { ja: '特急券', en: 'Express', dJa: '1〜6の好きな数だけ進む', dEn: 'Move any number from 1 to 6', when: 'start' },
      triple: { ja: '増便', en: 'Triple', dJa: 'サイコロを3個振る', dEn: 'Roll three dice', when: 'start' },
      shield: { ja: '賃料免除', en: 'Rent Free', dJa: '次に払う賃料が1回だけ0になる', dEn: 'Your next rent is waived', when: 'start' },
      talks: { ja: '用地交渉', en: 'Fast Talks', dJa: 'このターンの買収費が4割引き', dEn: '40% off takeovers this turn', when: 'any' },
      grant: { ja: '建設補助', en: 'Grant', dJa: '次の増築が半額になる', dEn: 'Your next upgrade is half price', when: 'any' },
      zone: { ja: '再開発特区', en: 'Special Zone', dJa: '自分の物件がある区の地価を25%上げる', dEn: 'Raise land price 25% in a ward you own', when: 'any', pick: 'own' },
      strike: { ja: '工事規制', en: 'Roadworks', dJa: '相手の区を選び、2ラウンド賃料を半分にする', dEn: "Halve a rival ward's rent for 2 rounds", when: 'any', pick: 'rival' },
      levy: { ja: '富裕税', en: 'Wealth Levy', dJa: '総資産1位の相手から現金の12%を受け取る', dEn: "Take 12% of the richest rival's cash", when: 'any' }
    },
    MISSIONS: {
      wards5: { ja: '4つの区を支配する', en: 'Control 4 wards' },
      areas4: { ja: '4エリアすべてに物件を持つ', en: 'Own property in all 4 areas' },
      homes6: { ja: '住宅を5棟持つ', en: 'Own 5 home lots' },
      shops6: { ja: '商業を5棟持つ', en: 'Own 5 shop lots' },
      office6: { ja: 'オフィスを5棟持つ', en: 'Own 5 office lots' },
      tower3: { ja: 'Lv3の建物を3棟持つ', en: 'Own 3 level-3 buildings' },
      mark1: { ja: 'ランドマークを建てる', en: 'Build a landmark' },
      link3: { ja: '1つのエリアで3区を支配する', en: 'Control 3 wards in one area' }
    },
    NEWS: [
      { ja: '新しい鉄道計画が発表された', en: 'New railway plan announced', d: .12 }, { ja: '人気の街の特集が組まれた', en: 'Featured as a hot neighborhood', d: .08 },
      { ja: '大型の再開発が決まった', en: 'Major redevelopment approved', d: .15 }, { ja: '国際イベントの会場に決まった', en: 'Chosen to host a world event', d: .1 },
      { ja: '工事の遅れが伝えられた', en: 'Construction delays reported', d: -.08 }, { ja: '空き店舗が増えている', en: 'Vacant shops are increasing', d: -.1 }
    ],
    PERSONAS: [
      { ja: '堅実なこけし', en: 'Careful Kokeshi', reserve: 1.35, sJa: '現金を厚く持つ', sEn: 'Keeps cash' },
      { ja: '強気なだるま', en: 'Bold Daruma', reserve: .7, sJa: '買収をためらわない', sEn: 'Loves takeovers' },
      { ja: '先読みの折り鶴', en: 'Foresight Crane', reserve: 1, sJa: '景気を読む', sEn: 'Reads the market' }
    ],
    COLORS: ['#35c3df', '#f0664f', '#f2b63c', '#a986ee']
  };
});
