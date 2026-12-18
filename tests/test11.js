const {chromium}=require('playwright');const fs=require('fs');
const OUT=__dirname+'/out11';fs.mkdirSync(OUT,{recursive:true});
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('PASS',m)}else{fail++;console.log('FAIL',m)}};
const rot=(q,deg,cx=.5,cy=.5)=>q.map(([x,y])=>{const a=deg*Math.PI/180,dx=(x-cx)*1.333,dy=y-cy;return [cx+(dx*Math.cos(a)-dy*Math.sin(a))/1.333,cy+dx*Math.sin(a)+dy*Math.cos(a)]});
const base=[[.2,.16],[.8,.16],[.8,.84],[.2,.84]];
const cases=[
 {n:'straight on wood',o:{bg:'wood',quad:base}},
 {n:'rotated 14deg on wood',o:{bg:'wood',quad:rot(base,14)}},
 {n:'perspective on dark',o:{bg:'dark',quad:[[.26,.1],[.78,.18],[.86,.9],[.14,.82]]}},
 {n:'rotated 30deg on gray',o:{bg:'gray',quad:rot([[.28,.22],[.72,.22],[.72,.78],[.28,.78]],30)}},
 {n:'small page on wood',o:{bg:'wood',quad:[[.34,.3],[.68,.3],[.68,.72],[.34,.72]]}},
 {n:'white page on white desk',o:{bg:'white',paper:'#fdfdfb',paper2:'#f1efe9',quad:rot(base,-8)}},
 {n:'perspective on gray',o:{bg:'gray',quad:[[.18,.2],[.84,.12],[.9,.86],[.1,.8]]}},
 {n:'portrait phone shot',o:{bg:'wood',w:1200,h:1600,quad:[[.16,.1],[.84,.12],[.82,.9],[.18,.88]]}},
 {n:'portrait tilted 20deg big shadow',o:{bg:'wood',w:1200,h:1600,shadow:60,quad:[[.3,.14],[.84,.3],[.7,.86],[.16,.7]]}},
 {n:'landscape card on dark',o:{bg:'dark',quad:[[.25,.3],[.75,.32],[.74,.7],[.26,.68]]}},
 {n:'page cut by the frame edge',o:{bg:'wood',quad:[[.12,.08],[.97,.1],[.96,.9],[.1,.88]]}},
];
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:820}});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(800);
 await p.addScriptTag({content:fs.readFileSync(__dirname+'/scenes.js','utf8')});
 for(const c of cases){
   const r=await p.evaluate(async c=>{const cv=makeScene(c.o);const t0=performance.now();const d=window.__docket.docDetect(cv,300,.88);const ms=performance.now()-t0;
     let out=null;if(d){const w=window.__docket.docWarp(cv,d.quad,1500);out=w.toDataURL('image/jpeg',.8)}
     return {d:d&&{quad:d.quad,score:d.score,af:d.af,mask:d.mask},ms:Math.round(ms),out,url:cv.toDataURL('image/jpeg',.7)}},c);
   if(!r.d){ok(/white/.test(c.n),c.n+' (no confident page; low-contrast scene may skip auto-crop)');continue}
   const W=c.o.w||1600,H=c.o.h||1200,diag=Math.hypot(W,H);
   const err=r.d.quad.map((q,i)=>Math.hypot((q[0]-c.o.quad[i][0])*W,(q[1]-c.o.quad[i][1])*H)).reduce((a,v)=>a+v,0)/4/diag;
   console.log(`  ${c.n}: err ${(err*100).toFixed(2)}% score ${r.d.score.toFixed(2)} mask ${r.d.mask} ${r.ms}ms`);
   ok(err<.03,c.n+' corners within 3%');
   fs.writeFileSync(`${OUT}/${c.n.replace(/\W+/g,'_')}.jpg`,Buffer.from(r.out.split(',')[1],'base64'));
 }
 // page that fills the whole frame, and plain noise: must not crash and must not invent a tiny crop
 const neg=await p.evaluate(()=>{const a=makeScene({bg:'none',quad:[[0,0],[1,0],[1,1],[0,1]]});const c=document.createElement('canvas');c.width=800;c.height=600;const x=c.getContext('2d');const id=x.createImageData(800,600);for(let i=0;i<id.data.length;i+=4){const v=Math.random()*255;id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=255}x.putImageData(id,0,0);
   const d1=window.__docket.docDetect(a),d2=window.__docket.docDetect(c);return {full:d1&&d1.af,noise:d2&&d2.af}});
 console.log(' negatives',JSON.stringify(neg));
 ok(!neg.full||neg.full>.8,'full-frame page is not cropped to something small');
 ok(!neg.noise,'pure noise finds no page');
 console.log('PASS',pass,'FAIL',fail,'ERRS',errs);await b.close();
})();
