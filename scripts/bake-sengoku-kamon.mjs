#!/usr/bin/env node
/* 戦国風雲記の家紋のうち、図形で正しく描けるものを焼く（黒地に金。1枚1家・512×512）。
     node scripts/bake-sengoku-kamon.mjs [家のid ...]
   書き出し先: assets/sengoku/gpt/kamon/kamon-<紋>.webp。sengoku.html の BAKED_KAMON に「紋:'家 家'」と足すと使われる。
   図は中心を原点・半径1の円の中で考える（地図では円で切り抜くので、.92 より外へ描かない）。 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/* 形は「武家家伝」（www2.harimaya.com/sengoku/buke.html）の紋の名と図柄に合わせて、線から描き起こしたもの。使える部品は下の LIB。
   白い輪が外側に重なるので、見えるのは .87 まで。 */
const LIB = String.raw`
const T = Math.PI / 180, fp = d => x.fill(new Path2D(d)), ln = (d, w) => { x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(d)); };
const cut = f => { x.save(); x.globalCompositeOperation = 'destination-out'; f(); x.restore(); }, at = (X, Y, s, a, f) => { x.save(); x.translate(X, Y); x.rotate(a * T); x.scale(s, s); f(); x.restore(); };
const rep = (n, r, f, a0 = 0) => { for (let i = 0; i < n; i++) { x.save(); x.rotate((a0 + i * 360 / n) * T); x.translate(0, -r); f(i); x.restore(); } }, disc = (X, Y, r) => { x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r - w / 2, 0, 7); x.stroke(); }, clip = r => { x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip(); }, bar = (y, h) => x.fillRect(-1, y - h / 2, 2, h);
const poly = p => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); }, dia = (w, h) => poly([[0, -h], [w, 0], [0, h], [-w, 0]]), both = f => { f(); x.save(); x.scale(-1, 1); f(); x.restore(); };
const HEART = 'M0 0C-.42 -.3 -.62 -.82 -.36 -.98C-.2 -1.06 -.05 -.98 0 -.8C.05 -.98 .2 -1.06 .36 -.98C.62 -.82 .42 -.3 0 0Z', SWORD = 'M0 0L-.1 -.3L-.13 -.8L0 -1.02L.13 -.8L.1 -.3Z';
const eye = s => { x.fillRect(-s, -s, 2 * s, 2 * s); cut(() => x.fillRect(-s * .4, -s * .4, s * .8, s * .8)); }; // 目結のひと目
const four = g => { for (const a of [-1, 1]) for (const b of [-1, 1]) at(a * g, b * g, 1, 0, () => eye(g * .86)); };
const one = y => fp('M-.62 ' + (y - .13) + 'C-.5 ' + (y - .07) + ' .5 ' + (y - .07) + ' .62 ' + (y - .13) + 'L.66 ' + (y + .09) + 'C.5 ' + (y + .11) + ' -.5 ' + (y + .11) + ' -.66 ' + (y + .09) + 'Z'); // 一文字
const comma = () => { const n = 60, o = [], q = []; for (let i = 0; i <= n; i++) { const t = i / n, a = (-90 + 178 * t) * T, u = Math.min(1, t / .5), ro = .78 + .22 * u * u * (3 - 2 * u), ri = .12 + .88 * (1 - (1 - t) ** 2.7); o.push([Math.cos(a) * ro, Math.sin(a) * ro]); q.unshift([Math.cos(a) * ri, Math.sin(a) * ri]); } poly(o.concat(q)); disc(0, -.45, .33); };
const tomoe = (r, d = 1) => { x.save(); x.scale(r * d, r); rep(3, 0, comma); x.restore(); };
const kata = (ken) => { rep(3, 0, () => { fp(HEART); cut(() => { ln('M0 -.12L0 -.74', .035); ln('M0 -.3C-.16 -.42 -.26 -.6 -.27 -.8M0 -.3C.16 -.42 .26 -.6 .27 -.8', .028); }); }); if (ken) rep(3, 0, () => { cut(() => at(0, 0, 1.08, 0, () => { x.lineWidth = .09; x.stroke(new Path2D(SWORD)); })); fp(SWORD); cut(() => ln('M0 -.2L0 -.86', .025)); }, 60); cut(() => disc(0, 0, .13)); disc(0, 0, .09); };
const kara = (n, ken) => { if (ken) rep(n, 0, () => at(0, 0, .98, 0, () => fp(SWORD)), 180 / n); rep(n, 0, () => { const w = 5 / n; x.scale(w, 1); const P = 'M0 0C-.3 -.3 -.5 -.5 -.42 -.72C-.34 -.84 -.22 -.82 -.18 -.8C-.2 -.98 -.06 -1.02 0 -1.02C.06 -1.02 .2 -.98 .18 -.8C.22 -.82 .34 -.84 .42 -.72C.5 -.5 .3 -.3 0 0Z'; cut(() => { x.lineWidth = .1; x.stroke(new Path2D(P)); }); fp(P); cut(() => ln('M0 -.3L0 -.72M-.08 -.34L-.22 -.6M.08 -.34L.22 -.6', .035)); }); cut(() => disc(0, 0, .24)); disc(0, 0, .17); };
const mokko = (n, r, d, f, ex = 1, a0 = 0) => { const u = k => { x.beginPath(); for (let i = 0; i < n; i++) { const a = (a0 - 90 + i * 360 / n) * T, X = Math.cos(a) * d * ex, Y = Math.sin(a) * d; x.moveTo(X + (r - k) * ex, Y); x.ellipse(X, Y, (r - k) * ex, r - k, 0, 0, 7); } x.moveTo(d, 0); x.arc(0, 0, d, 0, 7); x.fill('nonzero'); }; u(0); cut(() => u(.075)); u(.115); cut(() => { x.beginPath(); x.ellipse(0, 0, .43 * ex, .43, 0, 0, 7); x.fill(); }); x.save(); x.scale(ex, 1); at(0, 0, .38, a0, f); x.restore(); };
const hana = () => rep(4, 0, i => { x.scale(1, i % 2 ? 1 : .8); fp('M0 -.08C-.2 -.2 -.42 -.42 -.3 -.6C-.2 -.7 -.12 -.64 -.1 -.62C-.12 -.8 0 -.95 0 -.95C0 -.95 .12 -.8 .1 -.62C.12 -.64 .2 -.7 .3 -.6C.42 -.42 .2 -.2 0 -.08Z'); });
const hex = (r) => { const h = k => poly([0, 60, 120, 180, 240, 300].map(a => [Math.sin(a * T) * k, -Math.cos(a * T) * k])); h(r); cut(() => h(r * .78)); at(0, 0, r * .62, 0, hana); };
const spray = (n, h) => { ln('M0 0L0 ' + -h, .03); for (let i = 0; i < n; i++) { const t = i / n, y = -h * (.22 + .78 * t), r = .078 * (1 - .45 * t); if (i < n - 1) { disc(-r * 1.15, y, r); disc(r * 1.15, y, r); } disc(0, y - r, r * .95); } };
const leaf = (w, h) => { x.save(); x.scale(w, h); const P = 'M0 0C-.25 -.22 -.55 -.12 -.62 .08C-.9 .05 -1.02 .3 -.88 .48C-.98 .62 -.8 .8 -.62 .74C-.5 .92 -.2 .86 0 1.05C.2 .86 .5 .92 .62 .74C.8 .8 .98 .62 .88 .48C1.02 .3 .9 .05 .62 .08C.55 -.12 .25 -.22 0 0Z'; cut(() => { x.lineWidth = .13; x.stroke(new Path2D(P)); }); fp(P); cut(() => ln('M0 .1L0 .86M0 .12C-.3 .2 -.5 .3 -.72 .5M0 .12C.3 .2 .5 .3 .72 .5M0 .3C-.2 .4 -.3 .52 -.42 .68M0 .3C.2 .4 .3 .52 .42 .68M-.1 .1C-.3 .05 -.5 .12 -.68 .22M.1 .1C.3 .05 .5 .12 .68 .22', .05)); x.restore(); };
const kiri = () => { at(-.36, .02, 1, -16, () => spray(3, .42)); at(.36, .02, 1, 16, () => spray(3, .42)); at(0, .02, 1, 0, () => spray(5, .72)); at(-.26, .06, 1, 32, () => leaf(.36, .56)); at(.26, .06, 1, -32, () => leaf(.36, .56)); at(0, .06, 1, 0, () => leaf(.38, .68)); };
const blade = 'M0 0C-.16 -.2 -.19 -.55 0 -1C.19 -.55 .16 -.2 0 0Z';
const vein = () => cut(() => ln('M0 -.1L0 -.84', .025));
const plume = () => { fp('M-.05 .85L.05 .85L.045 .5C.26 .35 .3 -.2 .22 -.6C.16 -.82 .06 -.92 0 -.95C-.06 -.92 -.16 -.82 -.22 -.6C-.3 -.2 -.26 .35 -.045 .5Z'); cut(() => { ln('M0 .5L0 -.8', .03); for (const y of [-.5, -.28, .12]) ln('M-.3 ' + (y - .1) + 'L0 ' + (y + .02) + 'L.3 ' + (y - .1), .05); }); };
const fan = (n, r0, r1, half) => { x.beginPath(); x.moveTo(0, 0); for (let i = 0; i < n; i++) { const a = (-90 - half + (i + .5) * 2 * half / n) * T, w = half / n * T; x.arc(0, 0, r1, a - w, a - w * .4); x.lineTo(Math.cos(a) * r1 * 1.035, Math.sin(a) * r1 * 1.035); x.arc(0, 0, r1, a + w * .4, a + w); } x.closePath(); x.fill(); cut(() => { for (let i = 1; i < n; i++) { const a = -half + i * 2 * half / n; at(0, 0, 1, a, () => ln('M0 -.16L0 ' + -r1 * 1.05, .022)); } if (r0) at(0, 0, 1, 0, () => { x.lineWidth = .03; x.beginPath(); x.arc(0, 0, r0, (-91 - half) * T, (-89 + half) * T); x.stroke(); }); }); disc(0, 0, .07); };
const tassel = () => both(() => { ln('M.7 -.06C.9 .02 .62 .16 .76 .3', .035); disc(.76, .33, .055); fp('M.72 .36L.8 .36L.86 .58L.66 .58Z'); });
const wing = () => both(() => { for (const [r0, r1, n] of [[.55, .84, 15], [.44, .53, 9]]) for (let i = 0; i < n; i++) { const a = 8 + (i + .5) * 160 / n, w = 74 / n; x.beginPath(); x.arc(0, 0, r0, (a - 90 - w) * T, (a - 90 + w) * T); x.arc(0, 0, r1 - .06, (a - 90 + w) * T, (a - 90 + w) * T); x.arc(Math.cos((a - 90) * T) * (r1 - .06), Math.sin((a - 90) * T) * (r1 - .06), .06, (a) * T, (a - 180) * T, true); x.closePath(); x.fill(); } });
`;
const FUJI = `both(() => { for (let i = 0; i < 9; i++) { const a = 16 + i * 18.2, r = .135 - i * .009; at(0, 0, 1, a, () => { disc(-r * .62, -.70, r * .74); disc(r * .5, -.76, r * .68); disc(0, -.6, r * .62); cut(() => ln('M0 -.62L0 -.74', .022)); }); } });
  both(() => { ln('M.05 -.62C.44 -.52 .44 .1 .1 .34', .035); for (const [X, Y, a, s] of [[.1, -.42, 128, .36], [.2, -.2, 150, .36], [.2, .02, 172, .34], [.13, .2, 196, .3]]) at(X, Y, s, a, () => { fp('M0 0C-.24 -.2 -.26 -.6 0 -1C.26 -.6 .24 -.2 0 0Z'); vein(); }); }); disc(0, -.68, .08);`;
const KAMON = {
  imagawa: `ring(.86,.13); clip(.80); bar(-.27,.25); bar(.27,.25);`, // 丸に二つ引両（足利二つ引）。最上・里見・大崎・足利・一色・細川・畠山も使う
  mitsubiki: `ring(.86,.1); clip(.80); bar(-.38,.2); bar(0,.2); bar(.38,.2);`, // 丸に三つ引両
  akamatsu: `x.fillRect(-.5,-.8,1,.16); x.fillRect(-.5,-.54,1,.16); at(0,.26,.52,0,() => tomoe(1));`, // 二つ引両に三つ巴
  tomoe: `tomoe(.82);`, // 三つ巴（右・左の呼び方には諸説ある）
  kyuyotomoe: `at(0,0,.255,0,() => tomoe(1)); rep(8,.585,() => tomoe(.215));`, // 九曜巴
  yotsume: `at(0,0,1,45,() => four(.29));`, hirayotsume: `four(.31);`, // 隅立て四つ目結・平四つ目結
  yosekake: `ring(.86,.09); at(0,0,1,28,() => { for (const a of [-1,0,1]) for (const b of [-1,0,1]) at(a*.33,b*.33,1,0,() => eye(.145)); });`, // 丸に寄懸り目結
  aoi: `ring(.86,.07); rep(3,0,() => { fp('M0 -.08C-.1 -.24 -.41 -.26 -.42 -.52C-.42 -.74 -.14 -.82 0 -.66C.14 -.82 .42 -.74 .42 -.52C.41 -.26 .1 -.24 0 -.08Z'); ln('M0 -.66C0 -.74 .02 -.78 .1 -.8',.045); cut(() => { ln('M0 -.64L0 -.2',.022); ln('M0 -.62C-.12 -.7 -.27 -.7 -.33 -.58M0 -.6C-.13 -.62 -.27 -.54 -.33 -.42M0 -.56C-.1 -.52 -.2 -.4 -.22 -.31M0 -.48C-.06 -.42 -.1 -.34 -.1 -.26M0 -.62C.12 -.7 .27 -.7 .33 -.58M0 -.6C.13 -.62 .27 -.54 .33 -.42M0 -.56C.1 -.52 .2 -.4 .22 -.31M0 -.48C.06 -.42 .1 -.34 .1 -.26',.018); }); }); disc(0,0,.05);`, // 三つ葉葵
  mori: `one(-.52); disc(0,-.1,.225); disc(-.27,.38,.225); disc(.27,.38,.225);`, // 一文字に三つ星
  oribiki: `const o = k => poly([[-.4,-1],[.4,-1],[1,-.4],[1,.4],[.4,1],[-.4,1],[-1,.4],[-1,-.4]].map(p => p.map(v => v*k))); o(.78); cut(() => o(.65)); x.fillRect(-.34,-.4,.68,.19); x.fillRect(-.34,-.1,.68,.19); x.fillRect(-.42,.2,.84,.19);`, // 折敷に三文字
  matsukawa: `at(0,0,1,0,() => { dia(.8,.44); at(0,-.36,1,0,() => dia(.5,.28)); at(0,.36,1,0,() => dia(.5,.28)); });`, // 松皮菱
  miyoshi: `at(0,-.02,1,0,() => { dia(.52,.28); at(0,-.29,1,0,() => dia(.38,.21)); at(0,-.52,1,0,() => dia(.25,.15)); }); for (const [X,Y] of [[-.5,.36],[-.25,.52],[0,.36],[.25,.52],[.5,.36]]) at(X,Y,1,0,() => { dia(.155,.125); cut(() => dia(.06,.048)); });`, // 三階菱に釘抜
  kikyo: `at(0,.03,.86,0,() => { rep(5,0,() => { fp('M0 -.1C-.2 -.2 -.5 -.42 -.47 -.66C-.4 -.76 -.14 -.84 0 -1.02C.14 -.84 .4 -.76 .47 -.66C.5 -.42 .2 -.2 0 -.1Z'); cut(() => ln('M0 -.34L0 -.84M-.07 -.36L-.26 -.66M.07 -.36L.26 -.66',.028)); }); cut(() => { disc(0,0,.25); rep(5,0,() => ln('M0 -.2L0 -.66',.03),36); }); rep(5,.19,() => disc(0,0,.055)); disc(0,0,.12); });`, // 土岐桔梗
  oogi: `at(0,.5,1,0,() => { const S = (a,r0,r1) => { x.beginPath(); x.arc(0,0,r1,(-90-a)*T,(-90+a)*T); x.arc(0,0,r0,(-90+a)*T,(-90-a)*T,true); x.closePath(); x.fill(); }; S(46,.42,1.14); cut(() => disc(0,-.8,.235)); for (const a of [-40,-20,0,20,40]) at(0,0,1,a,() => ln('M0 0L0 -.44',.05)); disc(0,.0,.07); ln('M0 .04C-.12 .12 -.12 .24 0 .2C.12 .24 .12 .12 0 .04',.03); });`, // 五本骨扇に月丸
  mitsumokko: `for (const [X,Y] of [[0,-.36],[-.4,.3],[.4,.3]]) at(X,Y,.43,0,() => mokko(4,.4,.42,() => kara(4),1.12));`, // 三つ盛木瓜
  tatemokko: `ring(.86,.09); at(0,0,.78,0,() => mokko(4,.4,.45,() => kara(4),.86));`, // 丸に竪木瓜
  odamokko: `at(0,.02,.9,0,() => mokko(5,.36,.52,() => kara(5)));`, // 織田木瓜（五瓜に唐花）
  kenmokko: `at(0,.02,.9,0,() => mokko(5,.36,.52,() => kara(5,1)));`, // 五瓜に剣唐花
  onodera: `x.scale(.95,.95); at(0,-.14,1,0,() => one(-.52)); at(0,.2,.68,0,() => mokko(6,.31,.57,() => kara(6)));`, // 一文字に六葉木瓜
  suhama: `disc(0,-.32,.42); disc(-.4,.3,.42); disc(.4,.3,.42); disc(0,.05,.3); cut(() => fp('M-.05 .16L.05 .16C.04 .4 .06 .6 .16 .8L-.16 .8C-.06 .6 -.04 .4 -.05 .16Z'));`, // 洲浜
  nami: `at(0,.06,1,0,() => { fp('M-.8 .5C-.74 .1 -.62 -.36 -.26 -.46C-.02 -.52 .14 -.34 .08 -.16C.03 -.03 -.14 -.02 -.18 -.13C-.2 -.2 -.14 -.25 -.09 -.22C-.13 -.32 -.3 -.26 -.34 -.1C-.38 .1 -.2 .26 .02 .22C.1 -.02 .24 -.2 .46 -.22C.68 -.23 .8 -.06 .74 .08C.69 .2 .54 .2 .51 .1C.5 .04 .55 0 .6 .03C.57 -.06 .42 -.04 .37 .08C.3 .28 .5 .42 .8 .4L.8 .5Z'); cut(() => { ln('M-.62 .42C-.6 .1 -.5 -.16 -.36 -.3',.035); ln('M-.46 .42C-.48 .26 -.46 .12 -.44 .04',.03); ln('M-.28 .42C-.32 .36 -.36 .28 -.36 .22M.06 .42C.1 .3 .12 .18 .2 .04M.22 .42C.22 .34 .22 .26 .24 .2',.03); }); for (const [X,Y,r] of [[.24,-.44,.07],[.4,-.58,.05],[.1,-.64,.055],[.62,-.42,.045]]) disc(X,Y,r); x.fillRect(-.7,.56,1.4,.07); });`, // 二頭立波
  nanakata: `ring(.86,.075); at(0,0,.25,0,() => kata()); rep(6,.525,() => at(0,0,.245,0,() => kata()));`, // 丸に七つ片喰
  kenkata: `at(0,.02,.84,0,() => kata(1));`, // 剣片喰
  gyoyo: `both(() => { fp('M-.03 .8C-.62 .78 -.92 .2 -.72 -.34C-.58 -.72 -.22 -.86 -.08 -.64C.0 -.5 -.1 -.34 -.22 -.4C-.2 -.5 -.3 -.52 -.36 -.42C-.46 -.24 -.3 -.12 -.03 -.14Z'); cut(() => { ln('M-.1 .7C-.5 .6 -.72 .16 -.58 -.28',.03); ln('M-.1 .54C-.38 .44 -.54 .14 -.46 -.12',.03); ln('M-.09 .36C-.26 .28 -.34 .14 -.34 .02',.03); ln('M-.02 -.12L-.02 .8',.035); }); }); at(0,-.02,.2,0,() => { cut(() => disc(0,0,1.15)); kara(5); });`, // 抱き杏葉
  hiashi: `rep(12,0,() => poly([[-.085,-.34],[.085,-.34],[.17,-.82],[0,-.85],[-.17,-.82]])); disc(0,0,.25);`, // 十二日足
  fuji: FUJI, // 下がり藤
  tsuru: `wing(); both(() => { fp('M.03 .62C.02 .4 .1 .2 .24 .1C.34 0 .33 -.14 .24 -.2C.19 -.24 .17 -.3 .2 -.35L.33 -.33C.36 -.3 .35 -.24 .38 -.2C.46 -.06 .44 .12 .38 .26C.32 .44 .18 .58 .03 .62Z'); disc(.26,-.34,.085); fp('M.24 -.42L.2 -.27L.03 -.24Z'); cut(() => { disc(.255,-.355,.02); ln('M.12 .5C.12 .4 .16 .3 .22 .24M.2 .46C.21 .38 .25 .3 .3 .24',.02); }); });`, // 向かい鶴（南部鶴）
  rindo: `at(0,-.02,1,0,() => { for (const a of [180,138,222,98,262]) at(0,.02,.8,a,() => { fp('M0 0C-.2 -.2 -.26 -.6 0 -1.04C.26 -.6 .2 -.2 0 0Z'); cut(() => { ln('M0 -.12L0 -.9',.024); ln('M-.07 -.2C-.13 -.44 -.1 -.66 -.04 -.82M.07 -.2C.13 -.44 .1 -.66 .04 -.82',.015); }); }); for (const [a,s] of [[-46,.8],[46,.8],[0,.84]]) at(0,-.02,s,a,() => { const P='M-.05 0L-.13 -.4C-.3 -.52 -.36 -.7 -.34 -.88L-.19 -.76L-.13 -1L0 -.8L.13 -1L.19 -.76L.34 -.88C.36 -.7 .3 -.52 .13 -.4L.05 0Z'; cut(() => { x.lineWidth=.08; x.stroke(new Path2D(P)); }); fp(P); cut(() => ln('M0 -.3L0 -.68M-.08 -.42L-.2 -.64M.08 -.42L.2 -.64',.03)); }); });`, // 笹竜胆
  hiogi: `x.scale(.92,.92); at(0,.44,1,0,() => fan(8,.5,1.0,54)); tassel();`, // 檜扇
  ando: `x.scale(.92,.92); at(0,.5,1,0,() => fan(8,0,1.08,54)); tassel(); for (const a of [-40,40]) at(0,-.12,.46,a,() => { cut(() => { x.lineWidth=.16; x.stroke(new Path2D('M-.05 .85L.05 .85L.045 .5C.26 .35 .3 -.2 .22 -.6C.16 -.82 .06 -.92 0 -.95C-.06 -.92 -.16 -.82 -.22 -.6C-.3 -.2 -.26 .35 -.045 .5Z')); }); plume(); });`, // 檜扇に鷲の羽
  renji: `x.fillRect(-.76,-.46,1.52,.92); cut(() => { disc(0,0,.4); for (const X of [-.62,-.49,.49,.62]) x.fillRect(X-.022,-.46,.044,.92); });`, // 連子に月
  kenbishi: `dia(.84,.5); cut(() => { for (const [a,s] of [[0,.36],[180,.36],[90,.6],[270,.6]]) at(0,0,1,a,() => fp('M0 -.03C-.09 -.12 -.12 '+-s*.7+' 0 '+-s+'C.12 '+-s*.7+' .09 -.12 0 -.03Z')); });`, // 剣菱
  kiri: `at(0,.06,1.02,0,kiri);`, // 五三の桐
  kirisasa: `at(0,-.2,.8,0,kiri); for (const [X,s] of [[-.44,1],[.44,1],[0,1]]) for (const a of [180,140,220]) at(X,.42,.36,a,() => { fp(blade); vein(); });`, // 桐に笹
  tsuta: `at(0,.06,.98,0,() => { for (const [a,s] of [[128,.62],[232,.62],[64,.78],[296,.78],[0,.88]]) at(0,.06,s,a,() => { const P='M0 .05C-.24 -.1 -.52 -.36 -.5 -.6C-.42 -.74 -.3 -.72 -.26 -.7C-.24 -.86 -.1 -.88 0 -1.02C.1 -.88 .24 -.86 .26 -.7C.3 -.72 .42 -.74 .5 -.6C.52 -.36 .24 -.1 0 .05Z'; cut(() => { x.lineWidth=.07; x.stroke(new Path2D(P)); }); fp(P); cut(() => ln('M0 0L0 -.84M0 -.24C-.12 -.36 -.24 -.44 -.36 -.58M0 -.24C.12 -.36 .24 -.44 .36 -.58M0 -.5L-.13 -.68M0 -.5L.13 -.68',.028)); }); ln('M0 .1L0 .62',.05); });`, // 蔦
  kikko: `at(0,-.37,1,0,() => hex(.415)); at(-.375,.29,1,0,() => hex(.415)); at(.375,.29,1,0,() => hex(.415));`, // 三つ盛亀甲に花菱
  ouchi: `x.save(); x.scale(.86,.68); rep(4,0,() => { const P='M0 -.1C-.2 -.2 -.44 -.4 -.36 -.56C-.28 -.66 -.2 -.62 -.17 -.6C-.24 -.74 -.12 -.82 -.08 -.8L0 -1L.08 -.8C.12 -.82 .24 -.74 .17 -.6C.2 -.62 .28 -.66 .36 -.56C.44 -.4 .2 -.2 0 -.1Z'; fp(P); cut(() => ln('M0 -.24L0 -.82M0 -.3L-.22 -.5M0 -.3L.22 -.5',.03)); }); rep(4,0,() => { cut(() => { x.lineWidth=.07; x.stroke(new Path2D('M0 -.12L-.09 -.4L0 -.66L.09 -.4Z')); }); poly([[0,-.12],[-.09,-.4],[0,-.66],[.09,-.4]]); },45); cut(() => disc(0,0,.17)); disc(0,0,.115); x.restore();`, // 大内菱（唐花菱）
  tsugaru: `both(() => { fp('M-.04 .8C-.6 .76 -.9 .24 -.76 -.24C-.66 -.56 -.4 -.62 -.36 -.44C-.52 -.3 -.5 .18 -.04 .4Z'); cut(() => { ln('M-.12 .7C-.52 .58 -.74 .2 -.62 -.24',.03); ln('M-.12 .56C-.4 .44 -.6 .16 -.54 -.12',.026); for (const [X,Y] of [[-.72,.02],[-.66,.28],[-.48,.52]]) ln('M'+X+' '+Y+'l.16 -.04',.026); }); }); at(0,-.22,.52,0,() => { cut(() => disc(0,0,1.02)); rep(7,0,() => { fp('M0 0C-.4 -.4 -.46 -.7 -.34 -.88C-.22 -.98 -.12 -.9 0 -.82C.12 -.9 .22 -.98 .34 -.88C.46 -.7 .4 -.4 0 0Z'); }); cut(() => { rep(7,0,() => ln('M0 -.3L0 -.86',.035),180/7); ring(.56,.05); }); rep(5,.22,() => disc(0,0,.13)); cut(() => disc(0,0,.1)); disc(0,0,.06); });`, // 津軽牡丹（杏葉牡丹）
};
const want = process.argv.slice(2), ids = Object.keys(KAMON).filter(k => !want.length || want.includes(k));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), p = await b.newPage();
for (const id of ids) {
  const d = await p.evaluate(code => {
    const N = 512, R = N * .47, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, m = mk(), x = m.getContext('2d'); x.translate(N / 2, N / 2); x.scale(R, R); x.fillStyle = x.strokeStyle = '#fff';
    new Function('x', code)(x);
    const o = mk(), g = o.getContext('2d'); const bg = g.createRadialGradient(N * .4, N * .35, 10, N / 2, N / 2, N * .7); bg.addColorStop(0, '#1d1c1b'); bg.addColorStop(1, '#0b0a0a'); g.fillStyle = bg; g.fillRect(0, 0, N, N);
    const tint = f => { const c = mk(), y = c.getContext('2d'); y.drawImage(m, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = f(y); y.fillRect(0, 0, N, N); return c; };
    g.drawImage(tint(() => 'rgba(0,0,0,.8)'), 4, 6); g.drawImage(tint(() => '#f6dc8e'), -1.5, -2); g.drawImage(tint(() => '#6f4c12'), 1.5, 2); // 影・光の縁・陰の縁
    g.drawImage(tint(y => { const l = y.createLinearGradient(0, 0, N * .7, N); l.addColorStop(0, '#e3bb57'); l.addColorStop(.5, '#cb9c38'); l.addColorStop(1, '#a87a24'); return l; }), 0, 0);
    return o.toDataURL('image/webp', .92);
  }, LIB + (/^ring/.test(KAMON[id]) ? '' : 'x.scale(.91, .91);') + KAMON[id]);
  const f = path.join(ROOT, 'assets/sengoku/gpt/kamon/kamon-' + id + '.webp'); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log(path.relative(ROOT, f), (fs.statSync(f).size / 1024).toFixed(1) + 'KB');
}
await b.close();
