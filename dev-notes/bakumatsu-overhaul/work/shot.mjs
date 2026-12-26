import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(process.cwd()+'/package.json');
const {chromium}=require('playwright');
export const ROOT=process.cwd();const OUT=process.env.OUT||'./shots';fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.mp4':'video/mp4','.m4a':'audio/mp4','.jpg':'image/jpeg','.css':'text/css'};
export function serve(roots=[ROOT],port=0){return new Promise(r=>{const s=http.createServer((q,p)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(u==='/favicon.ico'){p.writeHead(204);return p.end();}
 for(const root of roots){const f=path.join(root,u);if(fs.existsSync(f)&&fs.statSync(f).isFile()){const n=fs.statSync(f).size,h={'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Accept-Ranges':'bytes'};const m=/bytes=(\d+)-(\d*)/.exec(q.headers.range||'');if(m){const a=+m[1],b=m[2]?+m[2]:n-1;p.writeHead(206,{...h,'Content-Range':`bytes ${a}-${b}/${n}`,'Content-Length':b-a+1});return fs.createReadStream(f,{start:a,end:b}).pipe(p);}p.writeHead(200,{...h,'Content-Length':n});return fs.createReadStream(f).pipe(p);}}
 p.writeHead(404);p.end();}).listen(port,'127.0.0.1',()=>r({s,url:`http://127.0.0.1:${s.address().port}`}));});}
export const launch=(o={})=>chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-gpu','--use-angle=d3d11',...(o.args||[])],...o});
export {OUT};
