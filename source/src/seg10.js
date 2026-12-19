/* ---------- send hub: mail, WhatsApp, nearby devices, print, save, computer ---------- */
const SH_ANDROID=/Android/i.test(navigator.userAgent);
const SH_HOME=window.claude?'':location.origin+location.pathname.replace(/[^/]*$/,'');
const shExt=n=>(n.split('.').pop()||'').toLowerCase();
const shMime=it=>it.blob.type||MIME[shExt(it.name)]||'application/octet-stream';

// the phone's own share list: the file is attached for you, whatever app you pick there
async function sysShare(items,tip){
  const fs=items.map(f=>new File([f.blob],f.name,{type:shMime(f)}));
  try{
    if(navigator.canShare&&navigator.canShare({files:fs})){
      if(tip)toast(tip);
      await navigator.share({files:fs,title:fs[0].name});return true;
    }
  }catch(e){if(e&&e.name==='AbortError')return true}
  toast('The share list is not available here. Tap Save to device, then attach the file in the app.');
  return false;
}
async function shareItems(items,opts){openSend(items,opts||{})}

const SH_MAIL={
  gmail:['✉️','Gmail',(s,b)=>`https://mail.google.com/mail/?view=cm&fs=1&su=${s}&body=${b}`],
  outlook:['📨','Outlook',(s,b)=>`https://outlook.live.com/mail/0/deeplink/compose?subject=${s}&body=${b}`],
  yahoo:['💌','Yahoo Mail',(s,b)=>`https://compose.mail.yahoo.com/?subject=${s}&body=${b}`],
  zoho:['📬','Zoho Mail',()=>`https://mail.zoho.com/zm/#compose`],
  mail:['📧','Mail app',(s,b)=>`mailto:?subject=${s}&body=${b}`]
};
function shOpen(url){
  const a=document.createElement('a');a.href=url;
  if(!/^mailto:/.test(url)){a.target='_blank';a.rel='noopener'}
  a.style.display='none';document.body.appendChild(a);a.click();a.remove();
}
async function shText(items,opts){
  if(opts.text)return opts.text;
  if(items.length===1&&/^(txt|md|csv)$/.test(shExt(items[0].name))){try{return await items[0].blob.text()}catch(e){}}
  return '';
}
async function printItem(it){
  const e=shExt(it.name);
  if(/^(jpg|jpeg|png|webp)$/.test(e)){
    const u=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(it.blob)});
    printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>${xe(it.name)}</title><style>@page{margin:8mm}html,body{margin:0;background:#fff}img{display:block;margin:0 auto;max-width:100%;max-height:275mm}</style></head><body><img src="${u}" alt=""></body></html>`);
  }else if(/^(txt|md|csv)$/.test(e))printText(await it.blob.text(),it.name);
  else if(e==='html')printHtml(await it.blob.text());
  else if(e==='pdf'){openBlob({blob:it.blob,type:'application/pdf'});toast('The file opened in your viewer. Tap the three dots, then Print.')}
  else toast('Word, Excel and other files cannot be printed from here. Make a PDF of it first, then print that.');
}

const SH_TIPS={
  nearby:'In the list choose Quick Share (Nearby Share) and pick the other device.',
  bluetooth:'In the list choose Bluetooth, then the paired device.',
  xender:'In the list choose Xender, then the person or device to send to.',
  files:'In the list choose Files, Drive or Save to device.',
  wa:'In the list choose WhatsApp.',
  wab:'In the list choose WhatsApp Business.'
};

function openSend(items,opts={}){
  if(!items||!items.length){toast('There is nothing to send yet.');return}
  if(document.getElementById('shSheet'))document.getElementById('shSheet').remove();
  const sc=document.createElement('div');sc.className='scrim';sc.id='shSheet';
  const names=items.map(i=>i.name),tot=items.reduce((a,i)=>a+i.blob.size,0);
  const via=opts.via||'';
  const tile=(k,em,l,sub)=>`<button class="shtile${via===k?' hot':''}" data-k="${k}"><span class="e">${em}</span><b>${esc(l)}</b>${sub?`<small>${esc(sub)}</small>`:''}</button>`;
  const canSys=!!(navigator.canShare);
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Send or save"><div class="hd"><h2>📤 Send or save</h2><button class="btn sm" id="shX" aria-label="Close">${ic('close')}</button></div>
  <div class="bd">
   <div class="note" id="shSum">${items.length===1?esc(names[0]):items.length+' files'} · ${fmtSize(tot)}</div>
   <button class="btn primary shbig" id="shSys"><span>📤 Share to any app</span><small>${canSys?'Gmail, Outlook, Yahoo, Zoho, WhatsApp, WhatsApp Business, Xender, Bluetooth, Quick Share, Drive. The file attaches by itself.':'Your phone lists the installed apps and attaches the file. This browser does not offer that list, so use Save to device.'}</small></button>
   <h3 class="shh">Email</h3>
   <div class="shgrid">${Object.keys(SH_MAIL).map(k=>tile(k,SH_MAIL[k][0],SH_MAIL[k][1])).join('')}</div>
   <p class="note shn">Opens a new message with the subject filled in and saves the file to Downloads. Tap the paperclip and pick it. For automatic attaching use Share to any app.</p>
   <h3 class="shh">WhatsApp</h3>
   <div class="shgrid">${tile('wa','💬','WhatsApp','Send the file')}${tile('wab','🏪','WhatsApp Business','Send the file')}${tile('watext','✍️','Message only','Text, no file')}</div>
   <h3 class="shh">Nearby and other devices</h3>
   <div class="shgrid">${tile('nearby','📡','Quick Share','Nearby phones and PCs')}${tile('bluetooth','🔵','Bluetooth','Paired devices')}${tile('xender','📲','Xender','Fast file transfer')}${tile('files','🗂️','Files and Drive','Folders and cloud')}</div>
   <h3 class="shh">This device</h3>
   <div class="shgrid">${tile('save','💾','Save to device','Downloads folder')}${window.showSaveFilePicker?tile('folder','📁','Save to folder','Choose where'):''}${tile('print','🖨️','Print','Printer or PDF')}${(opts.text||/^(txt|md)$/.test(items.length===1?shExt(names[0]):''))?tile('copy','📋','Copy text','To paste anywhere'):''}</div>
   <h3 class="shh">Computer</h3>
   <div class="shgrid">${tile('pc','💻','Send to my PC','Ways to do it')}</div>
   <div class="shpc" id="shPc" hidden>
    <ol>
     <li><b>Quick Share.</b> Install Quick Share on the PC and set it to visible. Tap Share to any app, then Quick Share, then the PC.</li>
     <li><b>Email yourself.</b> Tap Gmail, Outlook or another mail tile above and send it to your own address. Open it on the PC.</li>
     <li><b>Cloud.</b> Share to Google Drive, OneDrive or Dropbox, then open the same account on the PC.</li>
     <li><b>Cable.</b> Save to device, plug the phone into the PC, and copy the file from the Downloads folder.</li>
     <li><b>Bluetooth.</b> Pair the phone with the PC, then use the Bluetooth tile.</li>
     <li><b>Haven on the PC.</b> Open the same web address of Haven on the computer and install it there too.</li>
    </ol>
    <div class="row"><button class="btn sm" id="shLink">🔗 Copy the Haven web address</button></div>
   </div>
  </div></div>`;
  document.body.appendChild(sc);
  const close=()=>sc.remove();
  $('#shX',sc).onclick=close;sc.addEventListener('click',e=>{if(e.target===sc)close()});
  $('#shSys',sc).onclick=()=>sysShare(items);
  $('#shLink',sc).onclick=async()=>{
    const u=SH_HOME;
    if(!u){toast('Use the web address you opened Haven from, then install it on the computer.');return}
    try{await navigator.clipboard.writeText(u);toast('Copied: '+u)}catch(e){toast('Web address: '+u)}
  };
  const saveThenOpen=async(url)=>{shOpen(url);await saveAll(items)};
  sc.addEventListener('click',async e=>{
    const b=e.target.closest('.shtile');if(!b)return;const k=b.dataset.k;
    const txt=(SH_MAIL[k]||k==='watext'||k==='copy')?await shText(items,opts):'';
    const subject=items.length===1?items[0].name.replace(/\.[^.]+$/,''):`${items.length} files from Haven Scan Tool`;
    const body=(txt?txt.slice(0,1500)+(txt.length>1500?'…':'')+'\n\n':'')+'Sent from Haven Scan Tool.';
    const msg=txt?txt.slice(0,1500):`${subject} (scanned with Haven Scan Tool)`;
    if(SH_MAIL[k]){await saveThenOpen(SH_MAIL[k][2](encodeURIComponent(subject),encodeURIComponent(body)));toast('Message opened. Tap the paperclip and pick '+(items.length>1?'the saved files':names[0])+' from Downloads.');return}
    if(k==='wa'||k==='wab'){await sysShare(items,SH_TIPS[k]);return}
    if(k==='watext'){shOpen(`https://wa.me/?text=${encodeURIComponent(msg)}`);return}
    if(k==='nearby'||k==='bluetooth'||k==='xender'||k==='files'){await sysShare(items,SH_TIPS[k]);return}
    if(k==='save'){await saveAll(items);return}
    if(k==='folder'){
      try{for(const it of items){const h=await window.showSaveFilePicker({suggestedName:it.name});const w=await h.createWritable();await w.write(it.blob);await w.close()}toast('Saved.')}
      catch(err){if(!err||err.name!=='AbortError')toast('That folder could not be used. Tap Save to device instead.')}
      return;
    }
    if(k==='print'){await printItem(items[0]);if(items.length>1)toast('Printing the first file. Open the others from Files to print them.');return}
    if(k==='copy'){try{await navigator.clipboard.writeText(txt);toast('Text copied.')}catch(err){toast('Copy is blocked here. Open the text reader and select the text.')}return}
    if(k==='pc'){const p=$('#shPc',sc);p.hidden=!p.hidden;if(!p.hidden)p.scrollIntoView({behavior:'smooth',block:'nearest'});return}
  });
  if(via&&SH_TIPS[via]&&canSys)$('#shSum',sc).textContent+=' · '+SH_TIPS[via].replace('In the list choose','Tap Share to any app, then');
}
function cpVia(T){
  if(/whatsapp business|wa business|whatsapp biz|business whatsapp/.test(T))return 'wab';
  if(/whatsapp|\bwa\b/.test(T))return 'wa';
  if(/gmail|google mail/.test(T))return 'gmail';
  if(/outlook|hotmail|live mail/.test(T))return 'outlook';
  if(/yahoo|ymail/.test(T))return 'yahoo';
  if(/zoho/.test(T))return 'zoho';
  if(/xender/.test(T))return 'xender';
  if(/bluetooth/.test(T))return 'bluetooth';
  if(/nearby|quick share/.test(T))return 'nearby';
  if(/e-?mail|\bmail\b/.test(T))return 'mail';
  return '';
}
