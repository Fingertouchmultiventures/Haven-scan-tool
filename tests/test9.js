const {chromium}=require('playwright');
const SP='/tmp/claude-0/-home-claude/c04e6390-ff72-5dbd-890c-12c3765e722e/scratchpad',OUT=SP+'/out9';
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:820},deviceScaleFactor:2,acceptDownloads:true});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
 await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(1000);
 const shot=async n=>{await p.waitForTimeout(350);await p.screenshot({path:OUT+'/'+n+'.png'})};
 await p.evaluate(()=>window.__docket.openStudio());await p.waitForTimeout(600);await shot('1-open');
 // add text via tab
 await p.click('#stTabs [data-t=text]');await p.waitForTimeout(200);await p.click('#stNewText');await shot('2-text');
 // presets
 await p.click('#stTabs [data-t=styles]');await shot('3-styles');
 const n=await p.evaluate(()=>document.querySelectorAll('[data-pre]').length);console.log('presets',n);
 for(const i of [5,7,13]){await p.click(`[data-pre="${i}"]`);await shot('4-preset'+i)}
 // text tools
 await p.click('#stTabs [data-t=text]');await shot('5-texttools');
 await p.click('[data-tool=curve]');await p.fill('#stCtl input[type=range]','140');await p.dispatchEvent('#stCtl input[type=range]','input');await shot('6-curve');
 console.log('layers',await p.evaluate(()=>window.__docket.ST.layers.length));
 console.log('ERRS',errs);await b.close();
})();
