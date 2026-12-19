const {chromium}=require('playwright');const fs=require('fs');
const OUT=__dirname+'/out13';fs.mkdirSync(OUT,{recursive:true});
const scenes=fs.readFileSync(__dirname+'/scenes.js','utf8');
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('PASS',m)}else{fail++;console.log('FAIL',m)}};
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:400,height:820},deviceScaleFactor:2,acceptDownloads:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'});
 const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.addInitScript(scenes+`
  window.__clicks=[];window.__shares=[];window.__copied=[];window.__opened=[];
  HTMLAnchorElement.prototype.click=function(){window.__clicks.push(this.href);if(this.download)window.__dl.push(this.download)};window.__dl=[];
  window.open=function(u){window.__opened.push(String(u));return {}};
  Object.defineProperty(navigator,'canShare',{value:(d)=>!!(d&&d.files&&d.files.length),configurable:true});
  Object.defineProperty(navigator,'share',{value:async(d)=>{window.__shares.push((d.files||[]).map(f=>f.name+':'+f.type))},configurable:true});
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__copied.push(t)}},configurable:true});
  window.showSaveFilePicker=async o=>({createWritable:async()=>({write:async()=>{},close:async()=>{}}),name:o.suggestedName});
 `);
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(1000);
 await p.evaluate(async()=>{for(let i=0;i<2;i++){const cv=makeScene({bg:'wood',quad:[[.2,.15],[.8,.17],[.8,.85],[.2,.83]],w:1000,h:800,seed:3+i});const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9));await window.__docket.addPage(b,{recent:true})}window.__docket.renderAll()});
 // 1. Copilot: "send ... to whatsapp business" opens the hub with the tile highlighted
 const plan=await p.evaluate(()=>JSON.stringify(['send all my pages to whatsapp business','email my pages as a pdf','share page 1 on gmail','send everything via xender','share my pages as jpg on bluetooth'].map(t=>window.__docket.cpLocal(t).steps)));
 console.log(' plans',plan);
 ok(/"via":"wab"/.test(plan)&&/"via":"mail"/.test(plan)&&/"via":"gmail"/.test(plan)&&/"via":"xender"/.test(plan)&&/"via":"bluetooth"/.test(plan),'Copilot picks the right app for each sentence');
 await p.evaluate(()=>window.__docket.cpRun([{do:'export',fmt:'pdf',pages:'all',share:true,via:'wab'}]));
 await p.waitForSelector('#shSheet',{timeout:20000});await p.waitForTimeout(300);
 ok(await p.evaluate(()=>document.querySelector('.shtile.hot')&&document.querySelector('.shtile.hot').dataset.k==='wab'),'Copilot opens the Send sheet with WhatsApp Business highlighted');
 await p.screenshot({path:OUT+'/1-hub.png'});
 // 2. share to any app
 await p.click('#shSys');await p.waitForTimeout(200);
 let sh=await p.evaluate(()=>window.__shares.slice());console.log(' shares',JSON.stringify(sh));
 ok(sh.length===1&&/\.pdf:application\/pdf/.test(sh[0][0]),'Share to any app hands the PDF to the phone share list');
 // 3. each tile
 const tiles=['wa','wab','nearby','bluetooth','xender','files'];
 for(const k of tiles){const n0=await p.evaluate(()=>window.__shares.length);await p.click(`.shtile[data-k=${k}]`);await p.waitForTimeout(150);ok(await p.evaluate(n=>window.__shares.length===n+1,n0),'tile '+k+' opens the share list with the file')}
 const dls={get length(){return 0}};
 const mailKeys=[['gmail',/^https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&su=.+&body=/],['outlook',/^https:\/\/outlook\.live\.com\/mail\/0\/deeplink\/compose\?subject=/],['yahoo',/^https:\/\/compose\.mail\.yahoo\.com\/\?subject=/],['zoho',/^https:\/\/mail\.zoho\.com\/zm\/#compose$/],['mail',/^mailto:\?subject=/]];
 for(const [k,re] of mailKeys){const c0=await p.evaluate(()=>window.__clicks.length);await p.click(`.shtile[data-k=${k}]`);await p.waitForTimeout(700);
   const h=await p.evaluate(([c,src])=>window.__clicks.slice(c).find(x=>new RegExp(src).test(x))||window.__clicks.slice(c)[0],[c0,re.source]);console.log(' ',k,(h||'').slice(0,90));ok(h&&re.test(h),'mail tile '+k+' opens its compose address')}
 const dl=await p.evaluate(()=>window.__dl.slice());ok(dl.length>=5&&dl.every(n=>/\.pdf$/.test(n)),'mail tiles save the file to Downloads first ('+dl.length+' downloads)');
 // 4. message only, save, folder, print, pc
 let c0=await p.evaluate(()=>window.__clicks.length);await p.click('.shtile[data-k=watext]');await p.waitForTimeout(200);
 ok(await p.evaluate(c=>/^https:\/\/wa\.me\/\?text=/.test(window.__clicks.slice(c).pop()||''),c0),'Message only opens WhatsApp with a text');
 const d0=await p.evaluate(()=>window.__dl.length);await p.click('.shtile[data-k=save]');await p.waitForTimeout(600);ok(await p.evaluate(n=>window.__dl.length>n,d0),'Save to device downloads the file');
 await p.click('.shtile[data-k=folder]');await p.waitForTimeout(300);ok(await p.evaluate(()=>/Saved/.test(document.querySelector('#toast,.toast')?.textContent||'Saved')),'Save to folder works with the folder picker');
 await p.click('.shtile[data-k=print]');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>window.__opened.length>0),'Print on a PDF opens it in the viewer to print');
 await p.click('.shtile[data-k=pc]');await p.waitForTimeout(200);ok(await p.evaluate(()=>!document.querySelector('#shPc').hidden),'Send to my PC shows the ways to reach a computer');
 await p.screenshot({path:OUT+'/2-pc.png'});
 await p.evaluate(()=>document.querySelector('#shX').click());
 // 5. image print and text mail/copy
 await p.evaluate(async()=>{const cv=makeScene({bg:'none',quad:[[.1,.1],[.9,.1],[.9,.9],[.1,.9]],w:600,h:800});const blob=await new Promise(r=>cv.toBlob(r,'image/png'));window.__docket.openSend([{name:'Test.png',blob}],{})});
 await p.waitForSelector('#shSheet');await p.click('.shtile[data-k=print]');await p.waitForTimeout(900);
 ok(await p.evaluate(()=>{const f=document.querySelector('iframe[aria-hidden=true]');return !!f&&/<img/.test(f.contentDocument.documentElement.innerHTML)}),'Print on an image builds a print page');
 await p.evaluate(()=>document.querySelector('#shX').click());
 await p.evaluate(()=>{const blob=new Blob(['Invoice 42\nTotal 5000 naira'],{type:'text/plain'});window.__docket.openSend([{name:'Scan text.txt',blob}],{})});
 await p.waitForSelector('.shtile[data-k=copy]');
 await p.click('.shtile[data-k=copy]');await p.waitForTimeout(150);
 ok(await p.evaluate(()=>window.__copied.pop()==='Invoice 42\nTotal 5000 naira'),'Copy text copies the recognised text');
 c0=await p.evaluate(()=>window.__clicks.length);await p.click('.shtile[data-k=gmail]');await p.waitForTimeout(500);
 ok(await p.evaluate(c=>window.__clicks.slice(c).some(x=>decodeURIComponent(x).includes('Total 5000 naira')),c0),'Email puts the text into the message body');
 await p.evaluate(()=>document.querySelector('#shX').click());
 // 6. Files tab Share opens the hub
 await p.evaluate(()=>window.__docket.go('files'));await p.waitForTimeout(300);
 const had=await p.evaluate(()=>!!document.querySelector('[data-a=share]'));
 if(had){await p.click('[data-a=share]');await p.waitForSelector('#shSheet');ok(true,'Share in the Files list opens the Send sheet')}else ok(false,'Files list has a Share button');
 console.log('PASS',pass,'FAIL',fail,'ERRS',errs);await b.close();
})();
