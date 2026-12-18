const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext()).newPage();
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(800);await p.addScriptTag({content:fs.readFileSync(__dirname+'/scenes.js','utf8')});
 const r=await p.evaluate(()=>{const out=[];const base=makeScene({bg:'wood',quad:[[.18,.16],[.8,.2],[.8,.84],[.2,.82]],w:2000,h:1500});
  const c=document.createElement('canvas');c.width=1500;c.height=2000;const x=c.getContext('2d');x.translate(1500,0);x.rotate(Math.PI/2);x.drawImage(base,0,0);
  for(const [n,cv] of [['landscape',base],['rotated',c]])for(const ms of [200,300,400,500]){const d=window.__docket.docDetect(cv,ms,0);out.push([n,ms,d&&{s:+d.score.toFixed(3),af:+d.af.toFixed(3),m:d.mask}])}return out});
 console.log(JSON.stringify(r,null,0));await b.close()})();
