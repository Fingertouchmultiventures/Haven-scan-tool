const {chromium}=require('playwright');const fs=require('fs');
const SP='/tmp/claude-0/-home-claude/c04e6390-ff72-5dbd-890c-12c3765e722e/scratchpad',OUT=SP+'/out10',FX=SP+'/fx';
const fixture=fs.readFileSync(FX+'/fixture.json','utf8');
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('PASS',m)}else{fail++;console.log('FAIL',m)}};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:820},deviceScaleFactor:2,acceptDownloads:true});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 // 1. camera help inside a cross-origin frame
 await p.setContent('<iframe id="f" src="http://localhost:8767/index.html#scan" style="width:400px;height:800px;border:0"></iframe>');
 await p.waitForTimeout(2000);
 const fr=p.frames().find(f=>f.url().includes('8767'));
 const msg=await fr.evaluate(()=>{const m=document.querySelector('#camMsg');return m.hidden?'(hidden)':m.textContent});
 console.log('camMsg:',msg.slice(0,140));
 ok(/does not let websites|inside another app|cannot ask/i.test(msg)||/phone camera/i.test(msg),'camera help shown when frame blocks camera');
 ok(await fr.evaluate(()=>!!document.querySelector('#camNative')),'native camera button present');
 await p.screenshot({path:OUT+'/1-camhelp.png'});
 // main page
 await p.addInitScript(`window.__fx=${fixture};window.Tesseract={createWorker:async()=>({recognize:async(c)=>({data:{lines:window.__fx.lines}}),terminate:async()=>{}})};`);
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(1000);
 // pages
 await p.evaluate(async()=>{const D=window.__docket;for(let i=0;i<3;i++){const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,900,1200);x.fillStyle='#000';x.font='bold 70px sans-serif';x.fillText('Page '+(i+1),60,160);x.font='40px sans-serif';x.fillText('Haven test text line',60,260);const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));await D.addPage(b,{recent:true,enhance:false})}D.renderAll()});
 await p.waitForTimeout(500);
 ok(await p.evaluate(()=>!document.querySelector('#mergeBar').hidden),'merge bar visible');
 console.log('mergeGo:',await p.textContent('#mergeGo'));
 ok(/Merge 3 pages/.test(await p.textContent('#mergeGo')),'merge button says 3 pages');
 await p.click('#mergeGo');await p.waitForTimeout(300);ok(await p.evaluate(()=>!!document.querySelector('[aria-label=Export]')),'export sheet opens from merge bar');await p.click('#exClose');
 // convert from tray
 await p.click('#nav [data-v=convert]');await p.waitForTimeout(300);
 await p.selectOption('#cvFrom','tray');await p.waitForTimeout(200);ok(await p.evaluate(()=>document.querySelector('#cvFrom').value==='tray'),'convert From has My scanned pages');
 console.log('cvPick:',await p.textContent('#cvPick'));
 for(const to of ['pdf','txt','docx','png']){
   await p.selectOption('#cvTo',to);await p.click('#cvPick');await p.waitForTimeout(4000);await p.evaluate(()=>{const r=document.querySelector('#rsClose');if(r)r.click()});
   const f=await p.evaluate(()=>{const x=window.__docket.S.files[0];return x?{n:x.name,s:x.size}:null});console.log(' tray->'+to,JSON.stringify(f));ok(f&&f.s>0&&f.n.toLowerCase().includes('.'+(to==='png'?'zip':to)),'tray to '+to);
 }
 const txt=await p.evaluate(async()=>{const f=window.__docket.S.files.find(x=>x.name.endsWith('.txt'));return f?await f.blob.text():''});ok(txt.length>10,'plain text has content ('+txt.length+' chars)');
 // copilot
 const plan=async t=>p.evaluate(t=>JSON.stringify(window.__docket.cpLocal(t)),t);
 for(const t of ['Merge all my pages into a PDF','Turn page 2 into text and save it as Word','Rotate pages 1-3 to the right','Make everything black and white','Add page numbers','Open Studio and write Grand Opening in 3D','How do I scan a QR code?','Delete page 3','print everything','what formats can i convert to','share my pages as pdf on whatsapp','convert my word file to pdf','zzzz qqqq'])console.log(' CP:',t,'=>',(await plan(t)||'').slice(0,170));
 await p.click('#hdrCp');await p.waitForTimeout(300);
 const send=async t=>{await p.fill('#cpIn',t);await p.press('#cpIn','Enter');await p.waitForTimeout(1800)};
 const nFiles=await p.evaluate(()=>window.__docket.S.files.length);
 await send('Merge all my pages into a PDF');
 ok(await p.evaluate(n=>window.__docket.S.files.length>n,nFiles),'copilot merged pages into a PDF file');
 await p.evaluate(()=>{const r=document.querySelector('#rsClose');if(r)r.click()});
 await send('Rotate page 2 to the right');
 ok(await p.evaluate(()=>window.__docket.S.pages.slice().sort((a,b)=>a.order-b.order)[1].rot===90),'copilot rotated page 2');
 await send('Make everything black and white');
 ok(await p.evaluate(()=>window.__docket.S.pages.every(x=>x.filter==='bw')),'copilot set black and white');
 await send('Delete page 3');
 ok(await p.evaluate(()=>!!document.querySelector('[data-yes]')),'copilot asks before deleting');
 await p.screenshot({path:OUT+'/2-copilot-confirm.png'});
 await p.click('[data-yes]');await p.waitForTimeout(800);
 ok(await p.evaluate(()=>window.__docket.S.pages.length===2),'delete page 3 after confirm (2 left)');
 await send('How do I scan a QR code?');
 ok(/QR/.test(await p.textContent('#cpMsgs')),'copilot answers a QR question');
 await p.screenshot({path:OUT+'/3-copilot-faq.png'});
 await send('Open Studio and write Grand Opening in 3D');
 await p.waitForTimeout(900);
 const st=await p.evaluate(()=>{const L=window.__docket.ST.layers[0];return L?{t:L.text,d3:L.d3.on}:null});console.log(' studio layer',JSON.stringify(st));
 ok(st&&st.t==='Grand Opening'&&st.d3,'copilot opened Studio with 3D text');
 await p.screenshot({path:OUT+'/4-studio-3d.png'});
 // studio export
 await p.click('#stExp');await p.waitForTimeout(300);const before=await p.evaluate(()=>window.__docket.S.files.length);
 await p.click('#sxSave');await p.waitForTimeout(1500);
 ok(await p.evaluate(n=>window.__docket.S.files.length>n,before),'studio export saved a file');
 const png=await p.evaluate(async()=>{const f=window.__docket.S.files[0];const bm=await createImageBitmap(f.blob);return {n:f.name,w:bm.width,h:bm.height}});console.log(' export',JSON.stringify(png));ok(png.w===1080&&png.h===1080,'png is 1080x1080');
 console.log('PASS',pass,'FAIL',fail,'ERRS',errs);await b.close();
})();
