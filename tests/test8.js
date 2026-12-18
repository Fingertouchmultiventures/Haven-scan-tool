const {chromium}=require('playwright');const fs=require('fs');
const SP='/tmp/claude-0/-home-claude/c04e6390-ff72-5dbd-890c-12c3765e722e/scratchpad',FX=SP+'/fx';
const fixture=fs.readFileSync(FX+'/fixture.json','utf8');
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:820}});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 await p.addInitScript(`window.__fx=${fixture};window.Tesseract={createWorker:async()=>({recognize:async(c)=>({data:{lines:window.__fx.lines}}),terminate:async()=>{}})};`);
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(1200);
 const res=await p.evaluate(async()=>{
  const D=window.__docket,out=[];
  const blocks=[{t:'h',l:1,x:'Hello Haven'},{t:'p',x:'This is a paragraph with some words.'},{t:'table',rows:[['Item','Qty'],['Plates','4'],['Spoons','12']]}];
  const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#000';x.font='bold 60px sans-serif';x.fillText('Hello Haven',40,120);x.font='36px sans-serif';x.fillText('This is a paragraph.',40,200);return c};
  const toB=(c,t)=>new Promise(r=>c.toBlob(r,t));
  const srcs={};
  for(const k of ['jpg','png','webp']){srcs[k]=new File([await toB(mk(900,600),'image/'+(k==='jpg'?'jpeg':k))],'src.'+k,{type:'image/'+(k==='jpg'?'jpeg':k)})}
  for(const k of ['docx','pptx','txt','md','html','csv','xlsx']){const it=await D.encodeBlocks(blocks,k,{name:'src',size:'a4'});srcs[k]=new File([it[0].blob],it[0].name)}
  for(const from of Object.keys(srcs)){
    for(const to of D.toKeys(from)){
      try{const r=await D.convertGroup([srcs[from]],from,to,{size:'a4',margin:0,quality:.88,multi:'zip',name:'t'},()=>{});
        const ok=r.length&&r[0].blob.size>0;let note='';
        if(ok&&/^(txt|md|html|csv|rtf)$/.test(to)){const t=await r[0].blob.text();note=/Hello|Plates|paragraph|Item/i.test(t)?'has-text':'NO-TEXT'}
        out.push([from,to,ok?'ok':'EMPTY',r[0]&&r[0].name,r[0]&&r[0].blob.size,note].join(' | '))}
      catch(e){out.push([from,to,'FAIL',String(e.message).slice(0,80)].join(' | '))}
    }
  }
  return out;
 });
 console.log(res.join('\n'));
 const bad=res.filter(r=>/FAIL|EMPTY|NO-TEXT/.test(r));console.log('\nTOTAL',res.length,'BAD',bad.length);bad.forEach(x=>console.log('BAD',x));console.log('ERRS',errs);
 await b.close();
})();
