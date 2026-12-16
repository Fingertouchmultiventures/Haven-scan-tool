/* ---------- Claude reading fallback, camera help, merge and convert ---------- */
let SMP=null;
async function getSample(){
  if(SMP)return SMP;
  try{
    if(!window.claude||!window.claude.use)return null;
    const r=await Promise.race([window.claude.use('sample'),new Promise(res=>setTimeout(()=>res(null),4000))]);
    if(r)SMP=r;
  }catch(e){}
  return SMP;
}
function shrinkCanvas(c,max){
  const k=Math.min(1,max/Math.max(c.width,c.height));if(k>=1)return c;
  const o=document.createElement('canvas');o.width=Math.round(c.width*k);o.height=Math.round(c.height*k);
  const x=o.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,0,0,o.width,o.height);return o;
}
async function claudeRead(c,lang){
  const sm=await getSample();if(!sm)return null;
  let lim={};try{lim=await sm.limits()}catch(e){}
  if(!lim||!lim.images)return null;
  const blob=await new Promise(r=>shrinkCanvas(c,1800).toBlob(r,'image/jpeg',.85));
  const prompt='Transcribe every piece of text in this image exactly as written, in reading order. Language hint: '+lang+'. Reply in Markdown only: use # or ## for headings, "- " for bullet lists and pipe tables for tables. Do not add commentary, do not translate and do not describe the picture. If there is no text, reply with exactly: [no text]';
  const r=await sm(prompt,{images:[blob],modelTier:'quick'});
  const md=String(r.text||'').trim(),none=!md||/^\[no text\]$/i.test(md);
  const plain=none?[]:md.split(/\n/).map(s=>s.replace(/^\s*(#{1,6}\s+|[-*]\s+)/,'').replace(/\|/g,' ').replace(/\*\*|__/g,'').replace(/\s+/g,' ').trim()).filter(s=>s&&!/^[-: ]+$/.test(s));
  const n=Math.max(plain.length,1),h=c.height/n;
  return {w:c.width,h:c.height,lang,src:'claude',md:none?'':md,lines:plain.map((t,i)=>({text:t,bbox:{x0:c.width*.06,y0:i*h,x1:c.width*.94,y1:(i+1)*h*.9},words:[]}))};
}

/* camera help */
function camFrameBlocked(){try{const p=document.permissionsPolicy||document.featurePolicy;return !!(p&&p.allowsFeature&&p.allowsFeature('camera')===false)}catch(e){return false}}
function camHelp(kind){
  const m=$('#camMsg');m.hidden=false;
  const txt={
    frame:'This preview window does not let websites use the camera, so no permission prompt can appear here. Tap the button below to use your phone camera. Each photo still lands in your pages. The live camera works in the installed app.',
    denied:'Camera access is switched off for this site. Open your browser settings (tap the lock icon by the address bar), choose Permissions, set Camera to Allow, then tap Allow camera.',
    none:'No camera could be opened here. You can use your phone camera app instead.'
  }[kind]||'No camera could be opened here.';
  m.innerHTML=`${ic('camera')}<div>${esc(txt)}</div><div class="row" style="justify-content:center"><button class="btn primary sm" id="camNative">📷 Take photo with phone camera</button>${kind==='frame'?'':'<button class="btn sm" id="camRetry">Allow camera</button>'}</div>`;
  $('#camNative').onclick=()=>$('#camIn').click();
  const r=$('#camRetry');if(r)r.onclick=()=>{S.camState='idle';startCam()};
}

/* merge bar on the scan view */
function updateMergeBar(){
  const b=$('#mergeBar');if(!b)return;const n=S.pages.length;
  b.hidden=!n;$('#mergeGo').innerHTML=`📚 Merge ${n} ${n===1?'page':'pages'} and convert`;
  if(S.view==='convert')cvUpdate();
}

/* convert from "My scanned pages" */
async function convertTray(list,to,o,prog){
  const f=FMT[to],max=(to==='pdf'||to==='pdf_ocr'||to==='docx_img'||to==='pptx_img')?2400:4096;
  if(f.txt){
    const docs=await readDocs(list.map(rec=>({rec})),S.lang,(fr,m)=>{prog(fr*.9);$('#cvStatus').textContent=m||''});
    return encodeBlocks(docsToBlocks(docs),to,o);
  }
  const cv=[];
  for(let i=0;i<list.length;i++){cv.push(await renderPage(list[i],max));prog((i+1)/list.length*(f.ocr?.3:.85))}
  if(f.ocr){
    const docs=await readDocs(cv.map((canvas,i)=>({canvas,rec:list[i]})),S.lang,(fr,m)=>{prog(.3+fr*.65);$('#cvStatus').textContent=m||''});
    return [{name:safeName(o.name)+'.pdf',blob:await buildPDF(cv,{...o,title:safeName(o.name)},docs)}];
  }
  return encodeCanvases(cv,to,o);
}
async function runTray(){
  const list=ordered();if(!list.length){toast('Take or add some pages first.');go('scan');return}
  const to=$('#cvTo').value,f=FMT[to];
  const merge=f.img||$('#cvMerge').checked;
  const pr=$('#cvProg'),bar=$('i',pr),st=$('#cvStatus'),out=$('#cvOut');
  pr.hidden=false;bar.style.width='3%';out.innerHTML='';st.textContent='Working…';
  try{
    const groups=merge?[list]:list.map(p=>[p]),results=[];
    for(let gi=0;gi<groups.length;gi++){
      const g=groups[gi],base=merge?'Merged '+stamp():'Page '+(list.indexOf(g[0])+1)+' '+stamp();
      const res=await convertTray(g,to,{size:'a4',margin:0,quality:.88,multi:'zip',name:base},p=>{bar.style.width=Math.max(3,((gi+p)/groups.length)*95)+'%'});
      results.push(...res);
    }
    bar.style.width='100%';
    if(!results.length){toast('Nothing could be converted.');return}
    const recs=await saveToFiles(results);
    out.innerHTML=recs.map(r=>itemHtml(r)).join('');
    toast(recs.length+(recs.length>1?' files':' file')+' ready');
  }catch(e){toast('Conversion failed. '+(e.message||''))}
  finally{st.textContent='';setTimeout(()=>{pr.hidden=true},500)}
}
const _cvUpdate0=cvUpdate;
cvUpdate=function(){
  _cvUpdate0();
  if($('#cvFrom').value!=='tray')return;
  const n=S.pages.length,f=FMT[$('#cvTo').value];
  $('#cvPick').innerHTML=ic('convert')+(n?` Merge ${n} ${n===1?'page':'pages'} and convert`:' Add pages first');
  $('#cvHint').textContent=n?`Your ${n} scanned ${n===1?'page':'pages'} (with marks and edits) will be turned into ${f.l}`:'Nothing scanned yet. Take or import pages first.';
  $('#cvMergeTxt').textContent=`Merge all pages into one ${f.l} file`;
  const needOcr=f.txt||f.ocr;$('#cvLangWrap').hidden=!needOcr;$('#cvOcrNote').hidden=!needOcr;
};
function wireExtra(){
  $('#mergeGo').onclick=()=>openExport();
  const pick=$('#cvPick'),orig=pick.onclick;
  pick.onclick=()=>{if($('#cvFrom').value==='tray')runTray();else orig()};
  const drop=$('#cvDrop');
  drop.addEventListener('drop',e=>{if($('#cvFrom').value==='tray'){e.stopImmediatePropagation();e.preventDefault()}},true);
}
