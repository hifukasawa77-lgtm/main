// ゲーム画面を撮って、焼いた絵の見え方を目で確かめる。
//   node scripts/pinball-bake/shoot.mjs 出力先 desktop|mobile page,ready,play,multi
// page はページ全体、ほかは盤面だけ（決めた場面を作って描く）。
import { writeFileSync } from 'node:fs';
import { openBakery } from './host.mjs';

const [, , out, device = 'desktop', wanted = 'page,ready,play,multi'] = process.argv;
const { page: first, close } = await openBakery({}), origin = new URL(first.url()).origin;
try {
  const context = await first.context().browser().newContext(device === 'mobile' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const page = await context.newPage();
  page.on('pageerror', error => console.error('例外', error.message));
  await page.goto(origin + '/pinball.html');
  await page.waitForLoadState('networkidle');
  for (const name of wanted.split(',')) {
    if (name === 'page') { await page.screenshot({ path: `${out}/page-${device}.png` }); continue; }
    const [url, size] = await page.evaluate(async scene => {
      const { Pinball } = await import('/assets/pinball/engine.mjs'), { Renderer } = await import('/assets/pinball/render.mjs');
      const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;left:0;top:0;width:640px;visibility:hidden'; document.body.append(canvas);
      let loaded = 0; const renderer = new Renderer(canvas, () => loaded++), game = new Pinball({ date: '2026-12-29' }), ball = game.balls[0];
      while (loaded < 4) await new Promise(done => setTimeout(done, 30));
      renderer.resize();
      const put = (...spots) => { game.state = 'playing'; game.balls = spots.map(([x, y]) => ({ ...ball, lane: false, x, y, trail: [] })); };
      if (scene === 'play') {
        Object.assign(game, { time: 1.2, mission: 2, multiplier: 3, targetMask: 5 }); put([262, 300]); game.flippers[0].angle = game.flippers[0].active;
        renderer.event({ type: 'bumper', index: 2, x: 298, y: 225 }); renderer.event({ type: 'score', points: 450, x: 298, y: 225 });
      }
      if (scene === 'multi') {
        Object.assign(game, { time: 2, mission: 4, multiplier: 10, targetMask: 10, bonus: 20, extraBalls: 1 }); put([219, 112], [105, 505], [200, 600]);
        renderer.event({ type: 'bumper', index: 0, x: 219, y: 151 }); renderer.event({ type: 'sling', x: 110, y: 500 }); renderer.pulses = 4.5;
      }
      if (scene !== 'ready') { const spots = game.balls.map(b => [b.x, b.y]); for (let i = 5; i >= 0; i--) { game.balls.forEach((b, j) => { b.x = spots[j][0] - i * 5; b.y = spots[j][1] - i * 5; }); renderer.update(.03, game); } for (const id of Object.keys(renderer.flash)) renderer.flash[id] = 1; }
      renderer.draw(game);
      const data = canvas.toDataURL('image/png'); canvas.remove(); return [data, `${canvas.width}×${canvas.height}`];
    }, name);
    writeFileSync(`${out}/still-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
    console.log(name, size);
  }
} finally { await close(); }
