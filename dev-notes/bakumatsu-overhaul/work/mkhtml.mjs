import fs from 'node:fs';
let s=fs.readFileSync('bakumatsu.html','utf8').replace(/\r\n/g,'\n');
const head=s.slice(0,s.indexOf('</head>')).replace('bakumatsu.css?v=8','bakumatsu.css?v=9').replace('bakumatsu-character.css?v=4','bakumatsu-character.css?v=5');
const body=`</head>
<body>
  <main id="game" class="game-frame" aria-label="幕末風雲記 / Bakumatsu Fūunki">
    <canvas id="map" class="map" tabindex="0" role="application" aria-label="日本地図。矢印キーで隣の拠点へ、プラスとマイナスで拡大・縮小 / Map of Japan. Arrow keys move between sites, plus and minus zoom."></canvas>

    <header id="hud" class="hud paper" aria-label="藩の様子 / Domain status">
      <button id="hud-clan" class="hud-clan" type="button" aria-label="藩の様子を詳しく見る / Domain details">
        <span id="hud-crest" class="crest"></span>
        <span class="hud-name"><strong id="hud-faction">—</strong><small id="hud-date">—</small></span>
      </button>
      <div id="hud-stats" class="hud-stats"></div>
      <div id="hud-realm" class="hud-realm" role="img"></div>
      <nav class="hud-tools" aria-label="道具 / Tools">
        <button id="tool-movies" type="button" title="歴史絵巻 / Movies"><b>絵巻</b><small>Movies</small></button>
        <button id="tool-help" type="button" title="遊び方 / How to play"><b>指南</b><small>Help</small></button>
        <button id="tool-sound" type="button" title="音量 / Sound"><b>音</b><small>Sound</small></button>
        <button id="tool-menu" type="button" title="記録と設定 / Menu"><b>記録</b><small>Menu</small></button>
      </nav>
    </header>

    <section id="left" class="side side-l paper" aria-label="命令 / Orders"></section>
    <section id="right" class="side side-r paper" aria-label="拠点と諸藩 / Sites and domains"></section>

    <div class="map-tools" aria-label="地図の拡大縮小 / Zoom">
      <button id="zoom-in" type="button" aria-label="拡大 / Zoom in">＋</button>
      <button id="zoom-out" type="button" aria-label="縮小 / Zoom out">－</button>
      <button id="zoom-all" type="button" aria-label="全国を見る / Show all of Japan">全</button>
    </div>

    <div id="alert" class="alert" hidden></div>
    <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
    <button id="advance-button" class="end-month" type="button"><b>月を進める</b><small>End the month</small></button>
    <nav id="tabs" class="tabs" aria-label="画面の切り替え / Panels"></nav>
    <button id="reset-button" type="button" hidden>タイトルへ / Title</button>
  </main>

  <section id="battle" class="battle" aria-label="合戦 / Battle" hidden>
    <canvas id="field" class="field" tabindex="0" role="application" aria-label="合戦場。矢印キーでマスを選び、Enterで決める。Nで次の隊、Eで番を終える / Battlefield. Arrow keys pick a hex, Enter confirms, N next unit, E ends the turn."></canvas>
    <header id="b-top" class="b-top"></header>
    <aside id="b-side" class="b-side paper"></aside>
    <div id="b-legend" class="b-legend" aria-label="マスの見分け / Legend"></div>
    <p id="b-say" class="sr" aria-live="polite"></p>
  </section>

  <dialog id="start-dialog" class="start-dialog" aria-label="幕末風雲記 / Bakumatsu Fūunki">
    <div class="step step-title" id="step-title" data-step="title">
      <p class="title-en">BAKUMATSU FŪUNKI</p>
      <h1><span>幕末</span><span>風雲記</span></h1>
      <p class="title-copy">開国か攘夷か。幕末の幕が上がる。<small>Japan, 1853–1869. Choose your path through the twilight of the shogunate.</small></p>
      <button id="title-start" class="end-turn" type="button">藩主編を遊ぶ<br><small>Domain</small></button>
      <button id="continue-start" class="step-back" type="button">記録から再開 / Continue</button>
      <button id="title-movies" class="step-back" type="button">歴史絵巻 / Movies</button>
      <button id="title-sound" class="step-back" type="button">音量 / Sound</button>
      <p class="credit">動画の語り / Narration: VOICEVOX:青山龍星</p>
    </div>
    <div class="step" id="step-setup" data-step="setup" hidden></div>
  </dialog>
  <dialog id="command-dialog" class="command-dialog"><div id="command-content"></div></dialog>

  <script src="data.js?v=2"></script>
  <script src="assets/taihei/map/geo.js?v=1"></script>
  <script src="assets/bakumatsu/js/fields.js?v=1"></script>
  <script src="assets/bakumatsu/js/data.js?v=1"></script>
  <script src="assets/bakumatsu/js/events.js?v=1"></script>
  <script src="assets/bakumatsu/js/rules.js?v=1"></script>
  <script src="assets/bakumatsu/js/battle.js?v=1"></script>
  <script src="assets/bakumatsu/js/audio.js?v=1"></script>
  <script src="assets/bakumatsu/js/movies.js?v=1"></script>
  <script src="assets/bakumatsu/js/map.js?v=1"></script>
  <script src="assets/bakumatsu/js/battleview.js?v=1"></script>
  <script src="assets/bakumatsu/js/app.js?v=1"></script>
  <script src="bakumatsu-character-data.js?v=2"></script>
  <script src="bakumatsu-battle.js?v=1"></script>
  <script src="bakumatsu-character-engine.js?v=2"></script>
  <script src="bakumatsu-character-ui.js?v=5"></script>
</body>
</html>
`;
fs.writeFileSync('bakumatsu.html',head+body);
