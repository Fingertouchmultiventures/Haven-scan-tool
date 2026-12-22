const {chromium}=require('playwright');const fs=require('fs');
const OUT=__dirname+'/out14';fs.mkdirSync(OUT,{recursive:true});
const B='http://localhost:8768';let pass=0,fail=0;
const ok=(c,m)=>{if(c){pass++;console.log('PASS',m)}else{fail++;console.log('FAIL',m)}};
(async()=>{
 const br=await chromium.launch();const errs=[];
 const mk=async(name)=>{const c=await br.newContext({viewport:{width:400,height:820},deviceScaleFactor:2,acceptDownloads:true});const p=await c.newPage();
  p.on('pageerror',e=>errs.push(name+' PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/status of (404|400|507)/.test(m.text()))errs.push(name+' '+m.text())});return p};
 const phone=await mk('phone');
 await phone.goto(B+'/index.html');await phone.waitForTimeout(800);
 // a ~7 MB pseudo-random file (needs 3 chunks) plus a small text file with a marker
 const info=await phone.evaluate(async()=>{
   const big=new Uint8Array(7*1024*1024);for(let o=0;o<big.length;o+=65536)crypto.getRandomValues(big.subarray(o,Math.min(o+65536,big.length)));
   window.__bigSum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',big))).map(x=>x.toString(16).padStart(2,'0')).join('');
   const items=[{name:'Scan big.pdf',blob:new Blob([big],{type:'application/pdf'})},{name:'Notes HAVEN-SECRET-MARKER.txt',blob:new Blob(['HAVEN-SECRET-MARKER invoice 5000'],{type:'text/plain'})}];
   window.__docket.rlSend(items);return window.__bigSum});
 await phone.waitForSelector('#rlLink',{timeout:60000});
 const link=await phone.$eval('#rlLink',e=>e.textContent);console.log(' link',link.slice(0,70)+'…');
 ok(/^http:\/\/localhost:8768\/#recv=[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(link),'phone makes a private link with id and key');
 await phone.screenshot({path:OUT+'/1-link.png'});
 // server holds only locked data
 const mem=await (await fetch(B+'/__mem')).json();console.log(' stored',mem.map(m=>m.k.split('/').slice(1).join('/')+':'+m.len).join(' '));
 const chunks=mem.filter(m=>/\/\d+$/.test(m.k));
 ok(chunks.length===3,'7 MB goes up in 3 chunks ('+chunks.length+')');
 ok(!mem.some(m=>m.hasMarker),'server holds no readable text (names and contents are locked)');
 ok(!JSON.stringify(mem).includes('Scan big')&&!JSON.stringify(mem).includes('pdf'),'server never sees file names');
 // PC opens link
 const pc=await mk('pc');
 await pc.goto(link);await pc.waitForSelector('#rcList',{timeout:60000});
 const names=await pc.$$eval('#rcList b',e=>e.map(x=>x.textContent));console.log(' names',names);
 ok(names.length===2&&names[0]==='Scan big.pdf','PC unlocks both files with names');
 ok(await pc.evaluate(()=>!/recv/.test(location.href)),'key removed from the address bar after opening');
 await pc.screenshot({path:OUT+'/2-recv.png'});
 const [dl]=await Promise.all([pc.waitForEvent('download'),pc.click('#rcList button[data-i="0"]')]);
 const info2=await phone.evaluate(()=>window.__bigSum);const fp=await dl.path();const buf=fs.readFileSync(fp);
 const sum=require('crypto').createHash('sha256').update(buf).digest('hex');
 console.log(' dl',dl.suggestedFilename(),buf.length,sum.slice(0,12),info2.slice(0,12));ok(dl.suggestedFilename()==='Scan big.pdf'&&sum===info2,'downloaded 7 MB file is byte-identical');
 await pc.waitForTimeout(400);
 const after=await (await fetch(B+'/__mem')).json();
 ok(after.length===0,'server copy deleted after opening');
 // second open fails
 const pc2=await mk('pc2');await pc2.goto(link);await pc2.waitForSelector('#rcIn',{timeout:20000});
 ok(/expired or was already opened/.test(await pc2.$eval('#rcBody',e=>e.textContent)),'second open says expired/already opened');
 // wrong key
 const link2=await phone.evaluate(async()=>{window.document.querySelector('#rlX').click();const b=new Blob(['hello'],{type:'text/plain'});window.__docket.rlSend([{name:'a.txt',blob:b}]);await new Promise(r=>{const t=setInterval(()=>{if(document.querySelector('#rlLink')){clearInterval(t);r()}},100)});return document.querySelector('#rlLink').textContent});
 const bad=link2.replace(/\.[A-Za-z0-9_-]{43}$/,'.'+'A'.repeat(43));
 const pc3=await mk('pc3');await pc3.goto(B+'/index.html');await pc3.waitForTimeout(500);
 await pc3.evaluate(()=>window.__docket.openReceive());await pc3.fill('#rcIn',bad);await pc3.click('#rcGo');await pc3.waitForTimeout(1200);
 ok(/does not match/.test(await pc3.$eval('#rcBody',e=>e.textContent)),'wrong key is refused');
 const m2=await (await fetch(B+'/__mem')).json();
 ok(m2.length>0,'a failed guess does not delete the real transfer');
 // pasted code (not link) works from the Tools tile
 await pc3.fill('#rcIn',link2.split('#recv=')[1]);await pc3.click('#rcGo');await pc3.waitForSelector('#rcList',{timeout:20000});
 ok(await pc3.$eval('#rcList b',e=>e.textContent)==='a.txt','pasting just the code works');
 // Receive tile exists in Tools
 ok(await pc3.evaluate(()=>[...document.querySelectorAll('#havenTools b')].some(b=>b.textContent==='Receive from phone')),'Tools tab has Receive from phone');
 // expiry
 const link3=await phone.evaluate(async()=>{document.querySelector('#rlX')&&document.querySelector('#rlX').click();window.__docket.rlSend([{name:'b.txt',blob:new Blob(['bye'],{type:'text/plain'})}]);await new Promise(r=>{const t=setInterval(()=>{if(document.querySelector('#rlLink')&&document.querySelector('#rlLink').textContent.length){clearInterval(t);r()}},100)});return document.querySelector('#rlLink').textContent});
 const id3=link3.split('#recv=')[1].split('.')[0];await fetch(B+'/__age?id='+id3);
 const pc4=await mk('pc4');await pc4.goto(link3);await pc4.waitForSelector('#rcIn',{timeout:20000});
 ok(/expired/.test(await pc4.$eval('#rcBody',e=>e.textContent)),'a link older than 1 hour is refused');
 // sweep removes expired leftovers
 const sw=await (await fetch(B+'/api/relay?op=sweep')).json();console.log(' sweep',JSON.stringify(sw));
 // server limits
 const r1=await fetch(B+'/api/relay?op=put&id=zz&n=0',{method:'POST',body:'x'});ok(r1.status===400,'bad id rejected');
 const big=Buffer.alloc(4*1024*1024,1);const r2=await fetch(B+'/api/relay?op=put&id='+'a'.repeat(32)+'&n=0',{method:'POST',body:big});ok(r2.status===413,'oversized chunk rejected (413)');
 const r3=await fetch(B+'/api/relay?op=put&id='+'a'.repeat(32)+'&n=40',{method:'POST',body:Buffer.alloc(100,1)});ok(r3.status===400,'chunk index limit enforced');
 const r4=await fetch(B+'/api/relay?op=get&id='+'b'.repeat(32)+'&n=0');ok(r4.status===404,'unknown transfer is 404');
 // too-big from the app
 const msg=await phone.evaluate(async()=>{document.querySelector('#rlX')&&document.querySelector('#rlX').click();window.__docket.rlSend([{name:'huge.bin',blob:new Blob([new Uint8Array(25*1024*1024)])}]);await new Promise(r=>setTimeout(r,400));return (document.querySelector('.toast,#toast')||{}).textContent||''});
 ok(/24 MB/.test(msg),'app refuses files over 24 MB with a clear message');
 console.log('PASS',pass,'FAIL',fail,'ERRS',errs);await br.close();
})();
