import fs from 'node:fs';import path from 'node:path';import {launch,serve} from '../work/shot.mjs';
const R=path.resolve('.');const {url}=await serve([R]);const b=await launch();fs.copyFileSync(R+'/enc/enc.html',R+'/enc.html');
const page=async()=>{const pg=await b.newPage();pg.on('pageerror',e=>console.log(e.message));await pg.route('**/save/**',async r=>{const d=r.request().postDataBuffer();fs.writeFileSync(path.join(R,'enc/out',path.basename(r.request().url())),d);r.fulfill({body:'ok'});});await pg.goto(url+'/enc.html');await pg.waitForFunction(()=>window.ok,null,{timeout:9000});return pg;};
const A=[['theme',1,128e3],['map',1,128e3],['battle',1,128e3],['duel',1,128e3],['elegy',1,128e3],['win',0,128e3],['lose',0,128e3],['sfx',0,128e3]].map(x=>async p=>console.log(JSON.stringify(await p.evaluate(a=>window.enc(...a),[x[0],!!x[1],x[2]]))));
const V=['oath','hulao','xiapi','wuchao','visits','redcliffs','yizhou','fancheng','baidi','wuzhang'].map(n=>async p=>{const r=await p.evaluate(n=>window.mv(n),n);fs.writeFileSync(R+'/enc/'+n+'.jpg',Buffer.from(r.img.split(',')[1],'base64'));delete r.img;console.log(JSON.stringify(r));});
const q=[A[1],A[4]];await Promise.all([1,2,3,4].map(async()=>{const p=await page();while(q.length)await q.shift()(p).catch(e=>console.log('FAIL',e.message.slice(0,300)));}));
await b.close();process.exit(0);
