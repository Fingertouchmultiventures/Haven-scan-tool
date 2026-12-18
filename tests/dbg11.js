const {chromium}=require('playwright');const fs=require('fs');
const rot=(q,deg,cx=.5,cy=.5)=>q.map(([x,y])=>{const a=deg*Math.PI/180,dx=(x-cx)*1.333,dy=y-cy;return [cx+(dx*Math.cos(a)-dy*Math.sin(a))/1.333,cy+dx*Math.sin(a)+dy*Math.cos(a)]});
const base=[[.2,.16],[.8,.16],[.8,.84],[.2,.84]];
const cases=[{n:'30gray',o:{bg:'gray',quad:rot([[.28,.22],[.72,.22],[.72,.78],[.28,.78]],30)}},{n:'small',o:{bg:'wood',quad:[[.34,.3],[.68,.3],[.68,.72],[.34,.72]]}},{n:'white',o:{bg:'white',paper:'#fdfdfb',paper2:'#f1efe9',quad:rot(base,-8)}}];
(async()=>{const b=await chromium.launch();const p=await (await b.newContext()).newPage();
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(800);await p.addScriptTag({content:fs.readFileSync(__dirname+'/scenes.js','utf8')});
 for(const c of cases){const r=await p.evaluate(c=>{const cv=makeScene(c.o);const d=window.__docket.docDetect(cv,300,0);return d&&{q:d.quad.map(q=>q.map(v=>+v.toFixed(3))),s:+d.score.toFixed(3),af:+d.af.toFixed(3),m:d.mask}},c);console.log(c.n,JSON.stringify(r),'truth',JSON.stringify(c.o.quad.map(q=>q.map(v=>+v.toFixed(3)))))}
 await b.close()})();
