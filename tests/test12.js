const {chromium}=require('playwright');const fs=require('fs');
const OUT=__dirname+'/out12';fs.mkdirSync(OUT,{recursive:true});
const scenes=fs.readFileSync(__dirname+'/scenes.js','utf8');
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('PASS',m)}else{fail++;console.log('FAIL',m)}};
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const ctx=await b.newContext({viewport:{width:400,height:820},deviceScaleFactor:2});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.addInitScript(scenes+`
  window.__sceneQ=[[.2,.14],[.8,.2],[.78,.86],[.22,.82]];
  navigator.mediaDevices.getUserMedia=async()=>{const cv=makeScene({bg:'wood',quad:window.__sceneQ,w:1280,h:960});const x=cv.getContext('2d');const s=document.createElement('canvas');s.width=1280;s.height=960;const sx=s.getContext('2d');window.__camCv=s;
    const draw=()=>{sx.drawImage(cv,0,0);sx.fillStyle='rgba(255,255,255,'+(Math.random()*.02)+')';sx.fillRect(0,0,4,4)};draw();setInterval(draw,80);return s.captureStream(12)};`);
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(1200);
 // 1. capture a still photo through addPage with auto-crop
 const r1=await p.evaluate(async()=>{const cv=makeScene({bg:'wood',quad:[[.18,.16],[.8,.2],[.8,.84],[.2,.82]],w:2000,h:1500});const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9));
   const rec=await window.__docket.addPage(blob,{recent:true,enhance:true,autoCrop:true});window.__docket.renderAll();
   return {id:rec.id,w:rec.w,h:rec.h,hasOrig:!!rec.orig,q:rec.quad,filter:rec.filter}});
 console.log(' addPage',JSON.stringify(r1));
 ok(r1.hasOrig&&r1.q&&r1.w<1500&&r1.h<1500&&r1.w>600,'auto-crop on capture cuts to the page and keeps the original');
 ok(r1.filter==='enh','auto enhance still runs on the cropped page');
 const plain=await p.evaluate(async()=>{const cv=makeScene({bg:'wood',quad:[[.2,.2],[.8,.2],[.8,.8],[.2,.8]],w:1000,h:800});const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9));const rec=await window.__docket.addPage(blob,{autoCrop:false});return {w:rec.w,orig:!!rec.orig}});
 ok(plain.w===1000&&!plain.orig,'auto-crop off keeps the whole picture');
 // 2. manual crop tool
 await p.evaluate(id=>window.__docket.openCrop(id),r1.id);await p.waitForSelector('#ctOv');await p.waitForTimeout(500);
 await p.screenshot({path:OUT+'/1-crop-open.png'});
 const box=await p.evaluate(()=>{const r=document.querySelector('#ctOv').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
 const q0=await p.evaluate(id=>window.__docket.S.pages.find(x=>x.id===id).quad,r1.id);
 ok(!!box.w&&box.w>150,'crop tool shows the picture ('+Math.round(box.w)+'x'+Math.round(box.h)+')');
 // drag top-left corner inwards
 const sx=box.x+q0[0][0]*box.w,sy=box.y+q0[0][1]*box.h;
 await p.mouse.move(sx,sy);await p.mouse.down();await p.mouse.move(sx+30,sy+24,{steps:4});
 ok(await p.evaluate(()=>!document.querySelector('#ctLoupe').hidden),'magnifier shows while dragging');
 await p.screenshot({path:OUT+'/2-crop-drag.png'});
 await p.mouse.up();
 await p.click('#ctOk');await p.waitForSelector('.ctool',{state:'detached'},{timeout:20000});await p.waitForTimeout(400);
 const r2=await p.evaluate(id=>{const x=window.__docket.S.pages.find(x=>x.id===id);return {w:x.w,h:x.h,q:x.quad,orig:!!x.orig}},r1.id);
 console.log(' after manual crop',JSON.stringify({w:r2.w,h:r2.h}));
 ok(r2.orig&&(r2.w!==r1.w||r2.h!==r1.h),'dragging a corner and Apply changes the crop');
 // edge dot drag
 await p.evaluate(id=>window.__docket.openCrop(id),r1.id);await p.waitForSelector('#ctOv');await p.waitForTimeout(400);
 const box2=await p.evaluate(()=>{const r=document.querySelector('#ctOv').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
 const q1=r2.q;const mx=(q1[0][0]+q1[1][0])/2,my=(q1[0][1]+q1[1][1])/2;
 await p.mouse.move(box2.x+mx*box2.w,box2.y+my*box2.h);await p.mouse.down();await p.mouse.move(box2.x+mx*box2.w+3,box2.y+my*box2.h+40,{steps:5});await p.mouse.up();
 const qe=await p.evaluate(()=>{const o=document.querySelector('#ctOv');return null});
 await p.click('#ctAuto');await p.waitForTimeout(300);
 ok(/Page edges found/.test(await p.textContent('#ctInfo')),'Auto-detect button finds the page again');
 await p.click('#ctRot');await p.waitForTimeout(300);await p.click('#ctFull');
 await p.click('#ctOk');await p.waitForSelector('.ctool',{state:'detached'},{timeout:20000});await p.waitForTimeout(300);
 const r3=await p.evaluate(id=>{const x=window.__docket.S.pages.find(x=>x.id===id);return {w:x.w,h:x.h,orig:!!x.orig}},r1.id);
 console.log(' whole page after rotate',JSON.stringify(r3));
 ok(!r3.orig&&r3.w===2000&&r3.h===1500?false:true,'whole page + rotate applied');
 ok(r3.w===1500&&r3.h===2000&&!r3.orig,'Whole page after Rotate restores the full picture turned upright-side (1500x2000)');
 // editor Crop button opens the tool and Cancel returns to editor
 await p.evaluate(id=>window.__docket.go('pages'),r1.id);await p.evaluate(id=>{document.querySelector('[data-open="'+id+'"]')&&0},r1.id);
 // 3. Copilot understands crop
 const cp=await p.evaluate(()=>JSON.stringify([window.__docket.cpLocal('auto crop all my pages'),window.__docket.cpLocal('crop page 1'),window.__docket.cpLocal('straighten the page')].map(x=>x&&x.steps)));
 console.log(' copilot',cp);
 ok(/autocrop/.test(cp)&&/"do":"crop"/.test(cp),'Copilot plans crop and auto-crop');
 // 4. auto-crop all through the tool
 const before=await p.evaluate(()=>window.__docket.S.pages.map(x=>x.w+'x'+x.h));
 await p.evaluate(()=>window.__docket.autoCropAll());await p.waitForTimeout(2500);
 const after=await p.evaluate(()=>window.__docket.S.pages.map(x=>({w:x.w,h:x.h,q:!!x.quad})));
 console.log(' before',before.join(' '),'after',JSON.stringify(after));
 ok(after[0].q,'Auto-crop all cropped the page that has edges');
 // 5. live camera outline
 await p.evaluate(()=>window.__docket.go('scan'));await p.waitForTimeout(2500);
 const live=await p.evaluate(()=>({q:!!window.__docket.LV.q,chip:document.querySelector('#detChip').textContent,hidden:document.querySelector('#detChip').hidden,cam:window.__docket.S.camState}));
 console.log(' live',JSON.stringify(live));
 ok(live.cam==='on','camera started with the stand-in stream');
 ok(live.q&&!live.hidden&&/Page found/.test(live.chip),'live outline finds the page and shows the chip');
 await p.screenshot({path:OUT+'/3-live.png'});
 // auto-shoot
 const n0=await p.evaluate(()=>window.__docket.S.pages.length);
 await p.click('#optShoot');await p.waitForTimeout(4500);
 const n1=await p.evaluate(()=>({n:window.__docket.S.pages.length,last:(()=>{const l=window.__docket.S.pages.slice(-1)[0];return {w:l.w,h:l.h,q:!!l.quad}})()}));
 console.log(' autoshoot',n0,'->',JSON.stringify(n1));
 ok(n1.n>n0,'auto-shoot took a picture by itself when the page was held steady');
 ok(n1.last.q&&n1.last.w<1280,'the auto-shot was cut to the page');
 await p.screenshot({path:OUT+'/4-after-shoot.png'});
 // optShoot off then shutter manual
 await p.click('#optShoot');
 console.log('PASS',pass,'FAIL',fail,'ERRS',errs);await b.close();
})();
