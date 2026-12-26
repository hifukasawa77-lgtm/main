import {serve,launch} from './work/shot.mjs';import path from 'node:path';
const {url}=await serve([process.cwd()]);const b=await launch();const p=await b.newPage({viewport:{width:1440,height:900}});const O=process.argv[2];
await p.goto(url+'/bakumatsu.html');await p.waitForTimeout(1500);await p.screenshot({path:O+'/o1.png'});
await p.click('#title-start');await p.click('[data-s=kyoto]');await p.click('[data-f=satsuma]');await p.click('[data-d=normal]');await p.waitForTimeout(800);await p.screenshot({path:O+'/o2.png'});await b.close();process.exit(0)
