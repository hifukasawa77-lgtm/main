/* 季節の先頭バナー（index.html）。
   訪問者の端末の日付で行事・季節を選び、絵（自作SVG）とあいさつを出す。画像素材も通信も使わない。
   期間を変えるときは SEASONS の from / to（月*100+日）を直す。上にあるものが優先。
   見た目の確認: index.html?season=newyear のように指定すると、日付に関係なくその季節を出せる。 */
(function () {
  'use strict';

  // [id, from, to, 文字の明暗, 降るもの, [ja, en, zh, ko の見出し], [同 ひとこと]]
  const SEASONS = [
    ['newyear', 101, 107, 'light', '🌸', ['あけましておめでとうございます', 'Happy New Year', '新年快乐', '새해 복 많이 받으세요'], ['{y}年（{eto}年）も、どうぞよろしくお願いいたします', 'Best wishes for {y}, the year of the {etoEn}', '祝您{y}年万事如意', '{y}년에도 잘 부탁드립니다']],
    ['setsubun', 128, 203, 'dark', '🫘', ['鬼は外、福は内', 'Setsubun: out with demons, in with luck', '节分：驱鬼迎福', '세쓰분: 귀신은 밖, 복은 안'], ['立春まであと少し', 'Spring is just around the corner', '春天就要到了', '곧 봄이 옵니다']],
    ['valentine', 207, 214, 'dark', '💗', ['ハッピーバレンタイン', "Happy Valentine's Day", '情人节快乐', '해피 밸런타인데이'], ['ひと息ついて、ゲームでもどうぞ', 'Take a sweet break and play', '休息一下，玩个游戏吧', '잠시 쉬며 게임 한 판']],
    ['hina', 224, 303, 'dark', '🌸', ['ひなまつり', 'Hinamatsuri — Girls’ Day', '女儿节', '히나마쓰리'], ['桃の節句、健やかな春を', 'Wishing you a gentle spring', '愿您春日安康', '건강한 봄 되세요']],
    ['kodomo', 425, 505, 'dark', '🍃', ['こどもの日', "Children's Day", '儿童节', '어린이날'], ['こいのぼりが泳ぐ季節です', 'Carp streamers fill the sky', '鲤鱼旗飘扬的季节', '잉어 깃발이 펄럭이는 계절']],
    ['tanabata', 701, 707, 'light', '✨', ['七夕', 'Tanabata Star Festival', '七夕', '칠석'], ['願いごとが届きますように', 'May your wish reach the stars', '愿您心想事成', '소원이 이루어지길']],
    ['halloween', 1020, 1031, 'light', '🦇', ['ハッピーハロウィン', 'Happy Halloween', '万圣节快乐', '해피 할로윈'], ['秋の夜長に、ひと遊び', 'A game for a spooky night', '秋夜玩一局', '긴 가을밤에 한 판']],
    ['xmas', 1201, 1225, 'light', '❄', ['メリークリスマス', 'Merry Christmas', '圣诞快乐', '메리 크리스마스'], ['あたたかい冬をお過ごしください', 'Have a warm and happy winter', '祝您冬日温暖', '따뜻한 겨울 보내세요']],
    ['nenmatsu', 1226, 1231, 'light', '❄', ['今年もありがとうございました', 'Thank you for this year', '感谢您这一年的陪伴', '올해도 감사했습니다'], ['よいお年をお迎えください', 'Have a happy New Year', '祝您迎来美好的新年', '새해 복 많이 받으세요']],
    ['winter', 108, 229, 'dark', '❄', ['冬', 'Winter', '冬天', '겨울'], ['こたつで遊ぶのにいい季節です', 'Cozy season for indoor play', '适合窝在家里玩游戏', '실내에서 놀기 좋은 계절']],
    ['sakura', 301, 430, 'dark', '🌸', ['春らんまん', 'Spring in bloom', '春暖花开', '봄이 활짝'], ['桜の季節、新しいことを始めよう', 'Cherry blossom season — try something new', '樱花季，尝试点新东西', '벚꽃의 계절, 새로운 시작']],
    ['shinryoku', 501, 531, 'dark', '🍃', ['新緑の季節', 'Fresh green season', '新绿时节', '신록의 계절'], ['風が気持ちいい季節です', 'Enjoy the pleasant breeze', '清风拂面的好时节', '바람이 기분 좋은 계절']],
    ['tsuyu', 601, 630, 'dark', '💧', ['梅雨', 'Rainy season', '梅雨时节', '장마철'], ['雨の日は、おうちでゲーム', 'Rainy day? Stay in and play', '下雨天，在家玩游戏', '비 오는 날엔 집에서 게임']],
    ['summer', 708, 831, 'light', '✨', ['暑中お見舞い申し上げます', 'Summer greetings', '盛夏问候', '여름 안부 인사'], ['涼しい部屋でひと遊び', 'Stay cool and play', '在凉爽的房间里玩一局', '시원한 방에서 한 판']],
    ['tsukimi', 901, 930, 'light', '✨', ['お月見', 'Moon viewing', '赏月', '달맞이'], ['秋の夜長をゆっくりと', 'Enjoy the long autumn nights', '悠享秋夜', '가을밤을 느긋하게']],
    ['autumn', 1001, 1130, 'dark', '🍁', ['紅葉の季節', 'Autumn colors', '红叶时节', '단풍의 계절'], ['読書に、ゲームに、秋の一日', 'A fine day for books and games', '读书、游戏的好季节', '독서와 게임의 계절']],
  ];

  const ETO = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const ETO_EN = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Sheep', 'Monkey', 'Rooster', 'Dog', 'Boar'];
  const etoIndex = year => ((year - 4) % 12 + 12) % 12;

  function pick(date) {
    const md = (date.getMonth() + 1) * 100 + date.getDate();
    return SEASONS.find(s => md >= s[1] && md <= s[2]) || SEASONS.find(s => s[0] === 'winter');
  }

  // ── 絵の部品（すべて自作） ──
  const svg = (cls, box, body, fit) =>
    `<svg class="${cls}" viewBox="${box}" preserveAspectRatio="${fit || 'xMidYMax meet'}" aria-hidden="true" focusable="false">${body}</svg>`;
  const circle = (x, y, r, f, extra) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${extra || ''}/>`;
  const path = (d, f, extra) => `<path d="${d}" fill="${f}" ${extra || ''}/>`;
  const rect = (x, y, w, h, f, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx || 0}" fill="${f}"/>`;
  const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const hills = (c1, c2) => path('M0 260V190Q200 130 420 190T820 180T1200 170V260Z', c1) + path('M0 260V225Q260 180 560 222T1200 215V260Z', c2);
  const scene = body => svg('season-scene', '0 0 1200 260', body, 'xMidYMax slice');

  const flower = (x, y, r, petal, core) =>
    times(5, i => `<ellipse cx="${x}" cy="${y - r}" rx="${r * 0.62}" ry="${r}" fill="${petal}" transform="rotate(${i * 72} ${x} ${y})"/>`) + circle(x, y, r * 0.45, core);

  function tree(leaf, leaf2, deco) {
    return path('M92 200Q104 150 90 110L70 84L96 100L104 66L112 100L140 80L118 114Q108 150 120 200Z', '#7c4a2d') +
      [[70, 80, 38], [108, 52, 42], [146, 80, 36], [44, 112, 28], [164, 116, 26], [105, 92, 34]]
        .map((c, i) => circle(c[0], c[1], c[2], i % 2 ? leaf2 : leaf)).join('') + (deco || '');
  }

  function kadomatsu() {
    const bamboo = (x, top) => rect(x, top, 26, 170 - top, '#3f9142', 3) +
      path(`M${x} ${top + 24}L${x + 26} ${top}V${top + 6}L${x} ${top + 30}Z`, '#f3f0c9') +
      `<ellipse cx="${x + 13}" cy="${top + 13}" rx="8" ry="17" fill="#d9e8a0" transform="rotate(46 ${x + 13} ${top + 13})"/>` +
      rect(x, top + 62, 26, 4, '#2f6f33');
    const pine = (x, y) => times(9, i => `<path d="M${x} ${y}l${Math.cos(Math.PI + i * Math.PI / 8) * 34} ${Math.sin(Math.PI + i * Math.PI / 8) * 34}" stroke="#14532d" stroke-width="4" stroke-linecap="round"/>`);
    return pine(48, 118) + pine(152, 118) + bamboo(72, 52) + bamboo(102, 14) + bamboo(132, 70) + pine(58, 160) + pine(146, 162) +
      flower(62, 150, 11, '#ffffff', '#facc15') + flower(142, 146, 11, '#ef4444', '#facc15') + flower(122, 166, 9, '#fda4af', '#facc15') +
      path('M50 160H160L150 232H60Z', '#d9a441') + times(10, i => rect(56 + i * 10, 162, 3, 68, '#b7822d')) +
      rect(50, 176, 110, 9, '#b91c1c', 3) + rect(56, 208, 98, 9, '#b91c1c', 3);
  }

  function sheep() {
    const wool = [[62, 110, 30], [92, 94, 34], [126, 96, 32], [150, 118, 28], [128, 140, 30], [94, 144, 32], [64, 136, 28], [102, 118, 40]];
    return rect(70, 150, 12, 44, '#57413a', 5) + rect(126, 150, 12, 44, '#57413a', 5) +
      wool.map(c => circle(c[0], c[1], c[2] + 3, '#e7d9c4')).join('') + wool.map(c => circle(c[0], c[1], c[2], '#fffaf0')).join('') +
      `<ellipse cx="72" cy="96" rx="27" ry="31" fill="#f6d9c0"/>` +
      path('M50 78C22 64 20 104 44 104C56 102 54 88 44 90', 'none', 'stroke="#b7822d" stroke-width="10" stroke-linecap="round"') +
      path('M94 78C122 64 124 104 100 104C88 102 90 88 100 90', 'none', 'stroke="#b7822d" stroke-width="10" stroke-linecap="round"') +
      circle(72, 68, 14, '#fffaf0') + path('M58 94q5-6 10 0M78 94q5-6 10 0M67 108q5 5 10 0', 'none', 'stroke="#57413a" stroke-width="3" stroke-linecap="round"') +
      circle(56, 106, 5, '#fda4af') + circle(88, 106, 5, '#fda4af') + rect(78, 128, 48, 24, '#b91c1c', 4) +
      `<text x="102" y="146" text-anchor="middle" font-size="18" font-weight="900" fill="#fde68a">賀正</text>`;
  }

  function kite(x, y, color, mark) {
    return path(`M${x} ${y + 62}q-14 26 6 44t-4 40`, 'none', 'stroke="#fff7ed" stroke-width="2"') +
      rect(x - 24, y, 48, 62, '#fff7ed', 3) + rect(x - 18, y + 6, 36, 50, color, 2) +
      `<text x="${x}" y="${y + 41}" text-anchor="middle" font-size="26" font-weight="900" fill="#fff">${mark}</text>`;
  }

  const ART = {
    newyear() {
      const rays = times(24, i => path('M600 196L560 -260H640Z', '#fde68a', `opacity=".16" transform="rotate(${i * 15} 600 196)"`));
      const waves = times(3, row => times(22, i => {
        const x = i * 60 + (row % 2) * 30, y = 236 + row * 14;
        return [28, 20, 12].map((r, k) => circle(x, y, r, k % 2 ? '#fef3c7' : '#1d4e89', 'stroke="#fef3c7" stroke-width="1.5"')).join('');
      }));
      const cloud = (x, y) => rect(x, y, 170, 14, '#fff7ed', 7) + rect(x + 40, y + 12, 190, 14, '#fff7ed', 7);
      return scene(rays + circle(600, 176, 70, '#ef4444', 'stroke="#fde68a" stroke-width="6"') +
        path('M350 250L548 138Q600 118 652 138L850 250Z', '#33528a') +
        path('M517 156L548 138Q600 118 652 138L683 156L662 166L642 150L620 170L598 152L576 170L556 152L538 166Z', '#ffffff') +
        cloud(180, 190) + cloud(820, 178) + waves + kite(255, 40, '#dc2626', '福') + kite(945, 26, '#1d4ed8', '寿')) +
        svg('season-side season-left', '0 0 210 232', kadomatsu()) +
        svg('season-side season-right', '0 0 210 232', kadomatsu()) +
        svg('season-mascot', '20 30 170 170', sheep());
    },
    setsubun: () => scene(hills('#c4b5a0', '#8d7b68')) +
      svg('season-side season-left', '0 0 210 232', path('M62 70l12-40 20 36M118 66l22-36 8 44', '#facc15') + circle(105, 112, 58, '#ef4444') +
        times(7, i => circle(54 + i * 17, 66 + (i % 2) * 6, 14, '#3f2d20')) + circle(86, 108, 7, '#1c1917') + circle(126, 108, 7, '#1c1917') +
        path('M78 134Q105 160 134 134Z', '#fff') + rect(78, 168, 56, 52, '#facc15', 10)) +
      svg('season-side season-right', '0 0 210 232', path('M40 130H170L150 220H60Z', '#d9a066') + rect(40, 122, 130, 14, '#b7793f', 3) +
        times(18, i => circle(56 + (i % 9) * 12, 118 - (i > 8 ? 12 : 0), 8, '#e8c789')) +
        `<text x="105" y="186" text-anchor="middle" font-size="40" font-weight="900" fill="#7c2d12">福</text>`),
    valentine: () => scene(hills('#fbcfe8', '#f9a8d4')) + ['season-left', 'season-right'].map(c => svg('season-side ' + c, '0 0 210 232',
      [[105, 110, 1.6, '#f43f5e'], [52, 60, 0.7, '#fb7185'], [162, 52, 0.9, '#ec4899']].map(h =>
        path('M0 22C-44 -8 -22 -42 0 -18C22 -42 44 -8 0 22Z', h[3], `transform="translate(${h[0]} ${h[1]}) scale(${h[2]})"`)).join('') +
      rect(60, 160, 90, 62, '#7c2d12', 6) + rect(99, 160, 12, 62, '#fbbf24') + rect(60, 184, 90, 10, '#fbbf24'))).join(''),
    hina() {
      const doll = (robe, hat) => rect(20, 196, 170, 26, '#b91c1c', 4) + path('M105 92L174 196H36Z', robe) + path('M105 120L130 196H80Z', '#fde68a') +
        circle(105, 88, 30, '#fde9d8') + path('M75 86Q105 36 135 86Q105 66 75 86Z', '#1c1917') + rect(94, 36, 22, 22, hat, 4) +
        path('M92 92h8M110 92h8M100 104q5 4 10 0', 'none', 'stroke="#57413a" stroke-width="3"');
      return scene(hills('#fecdd3', '#86efac')) + svg('season-side season-left', '0 0 210 232', doll('#4338ca', '#1c1917')) +
        svg('season-side season-right', '0 0 210 232', doll('#db2777', '#facc15'));
    },
    sakura: () => scene(hills('#bbf7d0', '#86efac')) + ['season-left', 'season-right'].map(c => svg('season-side ' + c, '0 0 210 232',
      `<g transform="translate(0 24)">${tree('#f9a8d4', '#fbcfe8', flower(70, 78, 10, '#fff', '#f472b6') + flower(136, 66, 10, '#fff', '#f472b6') + flower(108, 108, 9, '#fff', '#f472b6'))}</g>`)).join(''),
    kodomo() {
      const koi = (y, color, s) => `<g transform="translate(42 ${y}) scale(${s})">` + path('M0 0Q40 -30 110 -12L150 -30L136 0L150 30L110 12Q40 30 0 0Z', color) +
        circle(22, -5, 9, '#fff') + circle(20, -5, 4, '#111827') + path('M44 -18q16 18 0 36M68 -18q16 18 0 36M92 -15q14 15 0 30', 'none', 'stroke="#fff" stroke-width="3"') + '</g>';
      const pole = rect(34, 20, 7, 212, '#a16207', 3) + circle(37, 18, 9, '#facc15') + koi(52, '#1f2937', 1) + koi(110, '#dc2626', 0.9) + koi(162, '#2563eb', 0.75);
      return scene(hills('#86efac', '#4ade80')) + svg('season-side season-left', '0 0 210 232', pole) + svg('season-side season-right', '0 0 210 232', pole);
    },
    shinryoku: () => scene(hills('#86efac', '#22c55e')) + ['season-left', 'season-right'].map(c => svg('season-side ' + c, '0 0 210 232',
      `<g transform="translate(0 24)">${tree('#22c55e', '#4ade80')}</g>`)).join(''),
    tsuyu() {
      const bloom = (x, y, c) => times(14, i => flower(x + Math.cos(i * 2.4) * (i * 2.6), y + Math.sin(i * 2.4) * (i * 2.2), 8, c, '#fff'));
      const bush = path('M20 232Q10 160 80 170Q105 120 150 166Q210 160 190 232Z', '#15803d') + bloom(70, 168, '#818cf8') + bloom(140, 184, '#c084fc');
      return scene(hills('#94a3b8', '#64748b')) + svg('season-side season-left', '0 0 210 232', bush) + svg('season-side season-right', '0 0 210 232', bush);
    },
    tanabata() {
      const sasa = path('M100 232Q92 120 130 10', 'none', 'stroke="#22c55e" stroke-width="7"') +
        [[104, 60, -40], [118, 44, 35], [100, 104, -50], [106, 92, 40], [96, 150, -35], [100, 140, 45]].map(l => `<ellipse cx="${l[0] + l[2]}" cy="${l[1]}" rx="30" ry="7" fill="#4ade80" transform="rotate(${l[2] / 2} ${l[0] + l[2]} ${l[1]})"/>`).join('') +
        rect(56, 66, 14, 44, '#f472b6', 2) + rect(146, 52, 14, 44, '#facc15', 2) + rect(56, 156, 14, 44, '#38bdf8', 2) + rect(142, 146, 14, 44, '#c084fc', 2);
      return scene(path('M0 200Q400 20 1200 40V90Q500 70 0 250Z', '#e0e7ff', 'opacity=".22"') + times(70, i => circle((i * 173) % 1200, (i * 59) % 190, 1 + i % 3, '#fef9c3')) + hills('#1e3a8a', '#172554')) +
        svg('season-side season-left', '0 0 210 232', sasa) + svg('season-side season-right', '0 0 210 232', sasa);
    },
    summer() {
      const burst = (x, y, r, c) => times(16, i => `<path d="M${x + Math.cos(i * Math.PI / 8) * r * 0.35} ${y + Math.sin(i * Math.PI / 8) * r * 0.35}L${x + Math.cos(i * Math.PI / 8) * r} ${y + Math.sin(i * Math.PI / 8) * r}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`) + circle(x, y, 6, '#fff');
      return scene(burst(230, 80, 62, '#f472b6') + burst(960, 66, 56, '#facc15') + burst(1080, 140, 38, '#38bdf8') + burst(130, 150, 36, '#a3e635') + burst(455, 150, 34, '#f472b6') + burst(752, 138, 40, '#facc15') + hills('#1e3a8a', '#0f172a'));
    },
    tsukimi() {
      const susuki = times(6, i => path(`M105 232Q${60 + i * 18} 140 ${30 + i * 30} ${50 + (i % 3) * 16}`, 'none', 'stroke="#eab308" stroke-width="3"') +
        `<ellipse cx="${30 + i * 30}" cy="${50 + (i % 3) * 16}" rx="7" ry="24" fill="#fde68a" transform="rotate(${i * 14 - 35} ${30 + i * 30} ${50 + (i % 3) * 16})"/>`);
      const dango = rect(56, 186, 98, 36, '#a16207', 3) + [[78, 172], [105, 172], [132, 172], [91, 148], [118, 148], [105, 124]].map(p => circle(p[0], p[1], 14, '#fffbeb')).join('');
      return scene(circle(960, 84, 58, '#fde68a') + circle(942, 68, 9, '#fcd34d') + circle(978, 100, 13, '#fcd34d') + hills('#312e81', '#1e1b4b')) +
        svg('season-side season-left', '0 0 210 232', susuki) + svg('season-side season-right', '0 0 210 232', dango);
    },
    autumn: () => scene(hills('#fdba74', '#ea580c')) + svg('season-side season-left', '0 0 210 232', `<g transform="translate(0 24)">${tree('#dc2626', '#f97316')}</g>`) +
      svg('season-side season-right', '0 0 210 232', `<g transform="translate(0 24)">${tree('#f59e0b', '#facc15')}</g>`),
    halloween() {
      const pumpkin = [[68, 172, 36], [142, 172, 36], [105, 170, 48]].map(p => `<ellipse cx="${p[0]}" cy="${p[1]}" rx="${p[2]}" ry="52" fill="#f97316" stroke="#c2410c" stroke-width="3"/>`).join('') +
        rect(98, 100, 14, 24, '#3f6212', 4) + path('M72 156l14 -18 12 20ZM112 158l12 -20 14 18ZM70 184Q105 222 140 184L124 192L114 184L105 196L95 184L86 192Z', '#fde047');
      return scene(circle(930, 70, 44, '#fef08a') + hills('#3b0764', '#1e1b4b')) + svg('season-side season-left', '0 0 210 232', pumpkin) + svg('season-side season-right', '0 0 210 232', pumpkin);
    },
    xmas() {
      const fir = path('M105 24L158 100H132L176 162H144L190 214H20L66 162H34L78 100H52Z', '#15803d') + rect(92, 214, 26, 18, '#7c4a2d') +
        [[105, 70, '#ef4444'], [82, 126, '#facc15'], [134, 134, '#60a5fa'], [66, 188, '#ef4444'], [110, 180, '#facc15'], [150, 194, '#f472b6']].map(o => circle(o[0], o[1], 8, o[2])).join('') +
        `<text x="105" y="34" text-anchor="middle" font-size="34" fill="#fde047">★</text>`;
      return scene(hills('#e2e8f0', '#f8fafc')) + svg('season-side season-left', '0 0 210 232', fir) + svg('season-side season-right', '0 0 210 232', fir);
    },
    nenmatsu: () => scene(circle(940, 74, 34, '#fef9c3') + hills('#cbd5e1', '#f8fafc')) +
      svg('season-side season-left', '0 0 210 232', path('M20 84L105 30L190 84Z', '#334155') + rect(40, 84, 12, 148, '#7c2d12') + rect(158, 84, 12, 148, '#7c2d12') +
        path('M70 186Q70 96 105 96Q140 96 140 186Z', '#a16207') + rect(64, 182, 82, 12, '#854d0e', 4) + rect(70, 140, 70, 6, '#854d0e')) +
      svg('season-side season-right', '0 0 210 232', rect(60, 196, 90, 34, '#d9a066', 3) + `<ellipse cx="105" cy="182" rx="56" ry="26" fill="#fffdf7"/><ellipse cx="105" cy="148" rx="40" ry="21" fill="#fffdf7"/>` +
        circle(105, 116, 19, '#f97316') + path('M105 98q14 -16 26 -4q-14 10 -26 4Z', '#15803d')),
    winter() {
      const man = circle(105, 180, 48, '#fff') + circle(105, 112, 34, '#fff') + circle(93, 106, 5, '#1f2937') + circle(117, 106, 5, '#1f2937') +
        path('M105 116l30 6-30 6Z', '#f97316') + rect(70, 138, 70, 14, '#dc2626', 7) + rect(82, 62, 46, 24, '#1d4ed8', 6);
      return scene(hills('#e0f2fe', '#f8fafc')) + svg('season-side season-right', '0 0 210 232', man);
    },
  };

  const LANGS = ['ja', 'en', 'zh', 'ko'];
  function init() {
    const hero = document.querySelector('.portal-hero');
    if (!hero) return;
    const now = new Date();
    const wanted = new URLSearchParams(location.search).get('season');
    const season = SEASONS.find(s => s[0] === wanted) || pick(now);
    const [id, , , tone, flake, titles, notes] = season;
    // 年末の表示を見本指定で出しても、年と干支は端末の今の年を使う
    const year = now.getFullYear();

    const box = document.createElement('div');
    box.className = 'season-banner';
    box.dataset.season = id;
    box.dataset.tone = tone;
    box.innerHTML = `<div class="season-art" aria-hidden="true">${ART[id]()}` +
      `<div class="season-fall">${times(14, i => `<span style="left:${(i * 37 + 5) % 100}%;animation-delay:-${(i * 1.7) % 11}s;animation-duration:${9 + (i % 5) * 2}s;font-size:${12 + (i % 4) * 4}px">${flake}</span>`)}</div></div>` +
      '<div class="season-message"><p class="season-title"></p><p class="season-note"></p></div>';
    hero.insertBefore(box, hero.firstChild);
    hero.classList.add('has-season');

    function write() {
      const code = (document.documentElement.lang || 'ja').slice(0, 2);
      const n = Math.max(0, LANGS.indexOf(code));
      const fill = s => s.replace('{y}', year).replace('{eto}', ETO[etoIndex(year)]).replace('{etoEn}', ETO_EN[etoIndex(year)]);
      box.querySelector('.season-title').textContent = fill(titles[n]);
      box.querySelector('.season-note').textContent = fill(notes[n]);
    }
    write();
    window.addEventListener('site-lang-change', write);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { pick, SEASONS, etoIndex, ART };
  if (typeof document !== 'undefined') init();
})();
