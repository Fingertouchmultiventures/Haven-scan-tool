const http=require('http'),fs=require('fs'),path=require('path');const h=require('./api/relay.js');
const DIST='/home/claude/docket/dist';const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer((req,res)=>{
 if(req.url.startsWith('/api/relay'))return h(req,res);
 if(req.url==='/__mem'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify([...globalThis.__MEM].map(([k,v])=>({k,len:v.b.length,hasMarker:v.b.includes('HAVEN-SECRET-MARKER')||v.b.toString('latin1').includes('HAVEN-SECRET'),sample:v.b.slice(0,16).toString('hex')}))))}
 if(req.url.startsWith('/__age')){const id=req.url.split('=')[1];const m=globalThis.__MEM.get(`relay/${id}/meta.json`);const j=JSON.parse(m.b.toString());j.created-=2*3600e3;m.b=Buffer.from(JSON.stringify(j));return res.end('ok')}
 let p=req.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(DIST,p);
 fs.readFile(f,(e,d)=>{if(e){res.statusCode=404;return res.end('nf')}res.setHeader('Content-Type',T[path.extname(f)]||'application/octet-stream');res.end(d)});
}).listen(8768,()=>console.log('up'));
