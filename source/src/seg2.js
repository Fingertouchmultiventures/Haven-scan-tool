/* ---------- text recognition settings, progress, printing ---------- */
const LANGS=[['eng','English'],['fra','French'],['spa','Spanish'],['por','Portuguese'],['deu','German'],['ita','Italian'],['ara','Arabic'],['yor','Yoruba']];
try{S.lang=localStorage.getItem('docket.lang')||'eng'}catch(e){S.lang='eng'}
const langSelect=(id)=>`<select id="${id}">${LANGS.map(([k,l])=>`<option value="${k}"${S.lang===k?' selected':''}>${l}</option>`).join('')}</select>`;
function setLang(v){S.lang=v;try{localStorage.setItem('docket.lang',v)}catch(e){}}
function progressSheet(title){
  const sc=document.createElement('div');sc.className='scrim';
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="hd"><h2>${esc(title)}</h2></div><div class="bd"><div class="note" id="psMsg">Starting…</div><div class="prog"><i id="psBar"></i></div><p class="note" style="margin:0">The first time, the text reader downloads its language data. This can take a minute on a slow connection.</p></div></div>`;
  document.body.appendChild(sc);
  return {set(f,m){$('#psBar',sc).style.width=Math.max(3,Math.min(100,f*100))+'%';if(m)$('#psMsg',sc).textContent=m},close(){sc.remove()}};
}
function printHtml(html){
  const f=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d=f.contentDocument;d.open();d.write(html);d.close();
  setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){toast('Printing is not available here.')}setTimeout(()=>f.remove(),120000)},500);
  if(window.claude)setTimeout(()=>toast('If no print window opened, printing is blocked in this preview. In the installed app it opens your printer or Save as PDF.'),1200);
}
async function printPages(recs,size){
  if(!recs.length){toast('Add a page first.');return}
  toast('Preparing '+recs.length+(recs.length>1?' pages':' page')+' to print…');
  const imgs=[];for(const r of recs){const c=await renderPage(r,2000);imgs.push(c.toDataURL('image/jpeg',.88))}
  const letter=size==='letter',mh=letter?258:275;
  printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>Docket</title><style>@page{size:${letter?'letter':'A4'};margin:8mm}html,body{margin:0;background:#fff}img{display:block;margin:0 auto;max-width:100%;max-height:${mh}mm;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style></head><body>${imgs.map(s=>`<img src="${s}">`).join('')}</body></html>`);
}
function printText(text,title){
  printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>${xe(title||'Docket')}</title><style>@page{margin:18mm}body{margin:0;font:12pt/1.45 Georgia,'Times New Roman',serif;white-space:pre-wrap;color:#000}</style></head><body>${xe(text)}</body></html>`);
}

/* ---------- export sheet ---------- */
const X={fmt:'pdf',size:'a4',margin:18,quality:.85,multi:'zip',name:''};
const pageRecs=()=>S.selMode&&S.sel.size?ordered().filter(p=>S.sel.has(p.id)):ordered();
function openExport(){
  const list=pageRecs();
  if(!list.length){toast('Add a page first.');return}
  X.name=X.name||('Scan '+stamp());
  const sc=document.createElement('div');sc.className='scrim';
  const draw=()=>{
    const f=FMT[X.fmt];
    sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Export">
     <div class="hd"><h2>Export ${list.length} ${list.length===1?'page':'pages'}</h2><button class="btn sm" id="exClose" aria-label="Close">${ic('close')}</button></div>
     <div class="bd">
      <label class="f">File name<input type="text" id="exName" value="${esc(X.name)}"></label>
      <label class="f">Save as<select id="exFmt">${fmtOptions(Object.keys(FMT),X.fmt)}</select></label>
      ${f.page?`<div class="row"><label class="f grow">Page size<select id="exSize"><option value="a4"${X.size==='a4'?' selected':''}>A4</option><option value="letter"${X.size==='letter'?' selected':''}>Letter</option><option value="fit"${X.size==='fit'?' selected':''}>Fit to image</option></select></label>
        <label class="f grow">Margin<select id="exMargin"><option value="0"${X.margin===0?' selected':''}>None</option><option value="18"${X.margin===18?' selected':''}>Small</option><option value="40"${X.margin===40?' selected':''}>Big</option></select></label></div>`:''}
      ${f.img&&list.length>1?`<div class="f" style="font-size:13px;font-weight:650;color:var(--muted)">Several pages<div class="seg" style="margin-top:6px" id="exMulti"><button data-k="zip" aria-pressed="${X.multi==='zip'}">One ZIP</button><button data-k="separate" aria-pressed="${X.multi==='separate'}">Separate files</button></div></div>`:''}
      ${f.q&&X.fmt!=='png'?`<label class="f">Quality: ${Math.round(X.quality*100)}%<input type="range" id="exQ" min="50" max="95" value="${Math.round(X.quality*100)}" style="width:100%;accent-color:var(--accent)"></label>`:''}
      ${f.txt||f.ocr?`<label class="f">Language of the document${langSelect('exLang')}</label><p class="note" style="margin:0">${f.ocr?'The page pictures stay as they are, with the recognised text hidden behind them so you can search and select it.':'The text is read from your pages, then turned into this file. Headings, paragraphs and tables are detected automatically. Check the result before relying on it.'}</p>`:''}
      <div class="prog" id="exProg" hidden><i></i></div><div class="note" id="exMsg"></div>
     </div>
     <div class="ft"><button class="btn primary" id="exGo">${ic('export')} Create file</button><button class="btn" id="exPrint">${ic('print')} Print pages</button></div></div>`;
    $('#exClose',sc).onclick=()=>sc.remove();
    $('#exName',sc).oninput=e=>X.name=e.target.value;
    $('#exFmt',sc).onchange=e=>{X.fmt=e.target.value;draw()};
    const m=$('#exMulti',sc);if(m)m.onclick=e=>{const b=e.target.closest('button');if(b){X.multi=b.dataset.k;draw()}};
    const s=$('#exSize',sc);if(s)s.onchange=e=>X.size=e.target.value;
    const g=$('#exMargin',sc);if(g)g.onchange=e=>X.margin=+e.target.value;
    const q=$('#exQ',sc);if(q)q.oninput=e=>{X.quality=e.target.value/100;e.target.parentElement.firstChild.textContent='Quality: '+e.target.value+'%'};
    const lg=$('#exLang',sc);if(lg)lg.onchange=e=>setLang(e.target.value);
    $('#exPrint',sc).onclick=()=>printPages(list,X.size);
    $('#exGo',sc).onclick=async()=>{
      const go=$('#exGo',sc),pr=$('#exProg',sc),bar=$('i',pr),msg=$('#exMsg',sc);go.disabled=true;pr.hidden=false;bar.style.width='3%';
      const prog=(fr,m)=>{bar.style.width=Math.max(3,fr*100)+'%';if(m)msg.textContent=m};
      try{
        const o={...X,name:X.name};let items;
        if(f.txt){
          const docs=await readDocs(list.map(rec=>({rec})),S.lang,(fr,m)=>prog(fr*.9,m));
          prog(.95,'Building file…');items=await encodeBlocks(docsToBlocks(docs),X.fmt,o);
        }else{
          const cv=[],max=X.fmt==='pdf'||X.fmt==='pdf_ocr'||X.fmt==='docx_img'||X.fmt==='pptx_img'?2400:4096;
          for(let i=0;i<list.length;i++){cv.push(await renderPage(list[i],max));prog((i+1)/list.length*(f.ocr?.3:.85),'Preparing pages…')}
          if(f.ocr){
            const docs=await readDocs(cv.map((canvas,i)=>({canvas,rec:list[i]})),S.lang,(fr,m)=>prog(.3+fr*.65,m));
            items=[{name:safeName(X.name)+'.pdf',blob:await buildPDF(cv,{...o,title:safeName(X.name)},docs)}];
          }else items=await encodeCanvases(cv,X.fmt,o);
        }
        bar.style.width='100%';
        const saved=await saveToFiles(items);sc.remove();showResult(items,saved);
      }catch(e){go.disabled=false;pr.hidden=true;msg.textContent='';toast('Export failed. '+(e.message||''))}
    };
  };
  document.body.appendChild(sc);draw();
}
const canOpen=f=>/^(application\/pdf|image\/|text\/(plain|html|csv))/.test(f.type);
function openBlob(f){
  const u=URL.createObjectURL(f.blob);let w=null;try{w=window.open(u,'_blank')}catch(e){}
  if(!w)toast('Opening files is blocked here. Use Save instead.');
  setTimeout(()=>URL.revokeObjectURL(u),120000);
}
function showResult(items,recs,title='File ready'){
  const sc=document.createElement('div');sc.className='scrim';
  const first=recs[0];
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="hd"><h2>${esc(title)}</h2><button class="btn sm" id="rsClose" aria-label="Close">${ic('close')}</button></div>
   <div class="bd"><div class="list">${recs.map(f=>itemHtml(f,false)).join('')}</div>
   <p class="note" style="margin:0">Also saved under Files. Share opens your phone's share sheet, so you can send it to WhatsApp, email, Google Drive, Dropbox and more.</p>
   <div class="row"><a class="btn sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.ilovepdf.com/compress_pdf">Compress in iLovePDF</a><a class="btn sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.ilovepdf.com/pdf_to_word">PDF to Word</a></div></div>
   <div class="ft"><button class="btn primary" id="rsSave">${ic('save')} Save to device</button><button class="btn" id="rsShare">${ic('share')} Share</button>${first&&canOpen(first)?`<button class="btn" id="rsOpen">${ic('open')} Open</button>`:''}</div></div>`;
  document.body.appendChild(sc);
  $('#rsClose',sc).onclick=()=>sc.remove();$('#rsSave',sc).onclick=()=>saveAll(items);$('#rsShare',sc).onclick=()=>shareItems(items);
  const o=$('#rsOpen',sc);if(o)o.onclick=()=>openBlob(first);
}

/* ---------- reader: recognised text you can edit, copy, save and print ---------- */
async function openReader(recs){
  if(!recs.length){toast('Add a page first.');return}
  const ps=progressSheet('Reading text');let docs;
  try{docs=await readDocs(recs.map(rec=>({rec})),S.lang,(f,m)=>ps.set(f,m))}catch(e){ps.close();toast(e.message||OCR_FAIL);return}
  ps.close();showReader(recs,docs);
}
function showReader(recs,docs){
  const blocks=docsToBlocks(docs),text=toTxt(blocks),words=(text.match(/\S+/g)||[]).length,tabs=blocks.filter(b=>b.t==='table').length;
  let edited=false;
  const sc=document.createElement('div');sc.className='scrim';sc.style.alignItems='stretch';
  const fm=['docx','pdf','txt','md','html','rtf','xlsx','csv'];
  sc.innerHTML=`<div class="sheet full" role="dialog" aria-label="Recognised text">
    <div class="hd"><button class="btn sm" id="rdClose">${ic('check')} Done</button><h2>Text from ${recs.length} ${recs.length===1?'page':'pages'}</h2></div>
    <div class="bd" style="flex:1">
      <p class="note" style="margin:0">${words?`${words} words${tabs?`, ${tabs} ${tabs===1?'table':'tables'} found`:''}. Fix any mistakes below before you save.`:'No text was found. Try a sharper, well lit photo, or pick the right language.'}</p>
      <textarea id="rdText" spellcheck="false" style="flex:1;min-height:240px;width:100%;resize:vertical;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);padding:12px;font:14px/1.5 var(--font)"></textarea>
      <div class="row"><label class="f grow">Language${langSelect('rdLang')}</label><button class="btn sm" id="rdAgain" style="align-self:end">Read again</button></div>
      <div class="row"><label class="f grow">Save as<select id="rdFmt">${fm.map(k=>`<option value="${k}">${FMT[k].l}${k==='xlsx'||k==='csv'?' (tables)':''}</option>`).join('')}</select></label></div>
    </div>
    <div class="ft"><button class="btn primary" id="rdSave">${ic('save')} Save</button><button class="btn" id="rdShare">${ic('share')} Share</button><button class="btn" id="rdCopy">Copy</button><button class="btn" id="rdPrint">${ic('print')} Print</button></div></div>`;
  document.body.appendChild(sc);
  const ta=$('#rdText',sc);ta.value=text;ta.oninput=()=>edited=true;
  $('#rdClose',sc).onclick=()=>sc.remove();
  $('#rdLang',sc).onchange=e=>setLang(e.target.value);
  $('#rdAgain',sc).onclick=()=>{recs.forEach(r=>{r.ocr=null});sc.remove();openReader(recs)};
  const make=async()=>{
    const fmt=$('#rdFmt',sc).value,useBlocks=!edited||fmt==='xlsx'||fmt==='csv';
    const items=await encodeBlocks(useBlocks?blocks:textToBlocks(ta.value),fmt,{name:'Text '+stamp(),size:'a4'});
    await saveToFiles(items);return items;
  };
  $('#rdSave',sc).onclick=async()=>{try{await saveAll(await make())}catch(e){toast('Could not create the file. '+(e.message||''))}};
  $('#rdShare',sc).onclick=async()=>{try{await shareItems(await make())}catch(e){toast('Could not create the file. '+(e.message||''))}};
  $('#rdCopy',sc).onclick=async()=>{
    try{await navigator.clipboard.writeText(ta.value);toast('Text copied')}catch(e){ta.select();toast('Press and hold to copy the selected text')}
  };
  $('#rdPrint',sc).onclick=()=>printText(ta.value,'Docket text');
}

/* ---------- convert ---------- */
const FROM=[['Images',[['jpg','JPG'],['png','PNG'],['webp','WEBP']]],['Documents',[['pdf','PDF'],['docx','Word (DOCX)'],['pptx','PowerPoint (PPTX)']]],['Text',[['txt','Text (TXT)'],['md','Markdown (MD)'],['html','Web page (HTML)']]],['Data',[['csv','CSV'],['xlsx','Excel (XLSX)']]]];
const FROM_LABEL=Object.fromEntries(FROM.flatMap(([,a])=>a));
const IMGK=['jpg','png','webp','pdf'];
const ACCEPT={jpg:'image/jpeg,.jpg,.jpeg',png:'image/png,.png',webp:'image/webp,.webp',pdf:'application/pdf,.pdf',docx:'.docx',pptx:'.pptx',txt:'text/plain,.txt',md:'.md,.markdown,.txt',html:'text/html,.html,.htm',csv:'.csv,.tsv,text/csv',xlsx:'.xlsx'};
const TO_FROM={docx:'docx',docx_img:'docx',pptx:'pptx',pptx_img:'pptx',pdf:'pdf',pdf_ocr:'pdf',jpg:'jpg',png:'png',webp:'webp',txt:'txt',md:'md',html:'html',csv:'csv',xlsx:'xlsx'};
function toKeys(from){
  const img=IMGK.includes(from);
  const all=img?['pdf','pdf_ocr','jpg','png','webp','docx_img','docx','rtf','txt','md','html','csv','xlsx','pptx_img','pptx']:['pdf','docx','rtf','txt','md','html','csv','xlsx','pptx','jpg','png','webp'];
  return all.filter(k=>FMT[k].e!==from||k==='pdf_ocr');
}
function cvFillFrom(){$('#cvFrom').innerHTML=FROM.map(([g,a])=>`<optgroup label="${g}">${a.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</optgroup>`).join('')}
function cvFill(){
  const from=$('#cvFrom').value,to=$('#cvTo'),cur=to.value,keys=toKeys(from);
  to.innerHTML=fmtOptions(keys,keys.includes(cur)?cur:keys[0]);
  cvUpdate();
}
function cvUpdate(){
  const from=$('#cvFrom').value,to=$('#cvTo').value,img=IMGK.includes(from),f=FMT[to];
  $('#cvSwap').disabled=!(to in TO_FROM);
  $('#cvPick').innerHTML=ic('upload')+` Select ${FROM_LABEL[from]} files`;
  $('#cvHint').textContent=`Choose the ${FROM_LABEL[from]} files to turn into ${f.l}`;
  $('#cvMergeWrap').hidden=!!f.img;
  $('#cvMergeTxt').textContent=`Merge all files into one ${f.l} file`;
  const needOcr=img&&(f.txt||f.ocr);
  $('#cvLangWrap').hidden=!needOcr;
  $('#cvOcrNote').hidden=!needOcr;
}
async function convertGroup(files,from,to,o,prog){
  const f=FMT[to];
  if(!IMGK.includes(from)){
    const blocks=[];
    for(let i=0;i<files.length;i++){if(i)blocks.push({t:'pb'});blocks.push(...await readTextFile(files[i],from));prog((i+1)/files.length*.7)}
    return encodeBlocks(blocks,to,o);
  }
  const pages=await filesToPages(files,p=>prog(p*.4));
  if(!pages.length)return [];
  const max=(to==='pdf'||to==='pdf_ocr'||to==='docx_img'||to==='pptx_img')?2400:4096,cv=[];
  for(const p of pages)cv.push(await renderPage({blob:p.blob,rot:0,filter:'none'},max));
  if(!f.txt&&!f.ocr)return encodeCanvases(cv,to,o);
  const docs=await readDocs(pages.map((p,i)=>({canvas:cv[i],textDoc:p.textDoc})),S.lang,(fr,m)=>{prog(.4+fr*.5);$('#cvStatus').textContent=m||''});
  if(f.ocr)return [{name:safeName(o.name)+'.pdf',blob:await buildPDF(cv,{...o,title:safeName(o.name)},docs)}];
  return encodeBlocks(docsToBlocks(docs),to,o);
}
async function runConvert(files){
  files=[...files];if(!files.length)return;
  const from=$('#cvFrom').value,to=$('#cvTo').value,f=FMT[to];
  const merge=$('#cvMerge').checked&&!$('#cvMergeWrap').hidden;
  const pr=$('#cvProg'),bar=$('i',pr),st=$('#cvStatus'),out=$('#cvOut');
  pr.hidden=false;bar.style.width='3%';out.innerHTML='';st.textContent='Working…';
  try{
    const groups=merge?[files]:files.map(x=>[x]),results=[];
    for(let gi=0;gi<groups.length;gi++){
      const g=groups[gi],base=g.length>1?'Merged '+stamp():g[0].name.replace(/\.[^.]+$/,'');
      const res=await convertGroup(g,from,to,{size:'a4',margin:0,quality:.88,multi:'zip',name:base},p=>{bar.style.width=Math.max(3,((gi+p)/groups.length)*95)+'%'});
      results.push(...res);
    }
    bar.style.width='100%';
    if(!results.length){toast('Nothing could be converted.');return}
    const recs=await saveToFiles(results);
    out.innerHTML=recs.map(r=>itemHtml(r)).join('');
    toast(recs.length+(recs.length>1?' files':' file')+' converted');
  }catch(e){toast('Conversion failed. '+(e.message||''))}
  finally{st.textContent='';setTimeout(()=>{pr.hidden=true},500)}
}

