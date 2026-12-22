/* ---------- Private send-to-PC link (encrypted in the phone, deleted after opening) ---------- */
const RELAY=SH_HOME?SH_HOME+'api/relay':'';
const RL_MAX=24*1024*1024,RL_CHUNK=3*1024*1024;
const rlHex=u=>Array.from(u,x=>x.toString(16).padStart(2,'0')).join('');
const rlB64=u=>btoa(String.fromCharCode.apply(null,u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const rlUnB64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const rlSafe=n=>String(n||'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,120)||'file';
async function rlPack(items){
  const head=new TextEncoder().encode(JSON.stringify({v:1,files:items.map(i=>({name:i.name,type:i.blob.type||'application/octet-stream',size:i.blob.size}))}));
  const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,head.length);
  return await new Blob([len,head,...items.map(i=>i.blob)]).arrayBuffer();
}
async function rlFetch(url,opt){
  let r;try{r=await fetch(url,opt)}catch(e){throw new Error('net')}
  return r;
}
function rlSheet(title,html){
  const sc=document.createElement('div');sc.className='scrim';sc.id='rlSheet';
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="hd"><h2>${title}</h2><button class="btn sm" id="rlX" aria-label="Close">✕</button></div><div class="bd">${html}</div></div>`;
  document.body.appendChild(sc);
  const close=()=>sc.remove();$('#rlX',sc).onclick=close;sc.addEventListener('click',e=>{if(e.target===sc)close()});
  return {sc,close};
}
async function rlSend(items){
  if(!RELAY){toast('Open Haven from its web address (or the installed app) to use private links.');return}
  const total=items.reduce((a,i)=>a+i.blob.size,0);
  if(total>RL_MAX){toast('That is '+fmtSize(total)+'. Private links take up to 24 MB. Send a smaller PDF, or use another way on the list.');return}
  const ps=progressSheet('Sending to your PC');
  try{
    ps.set(.05,'Locking the file with a private key on this phone…');
    const plain=await rlPack(items);
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain));
    const all=new Uint8Array(12+ct.length);all.set(iv,0);all.set(ct,12);
    const id=rlHex(crypto.getRandomValues(new Uint8Array(16)));
    const raw=new Uint8Array(await crypto.subtle.exportKey('raw',key));
    const n=Math.ceil(all.length/RL_CHUNK);
    for(let i=0;i<n;i++){
      ps.set(.15+.75*i/n,`Uploading the locked file (${i+1} of ${n})…`);
      const r=await rlFetch(`${RELAY}?op=put&id=${id}&n=${i}`,{method:'POST',body:all.slice(i*RL_CHUNK,(i+1)*RL_CHUNK)});
      if(!r.ok)throw new Error(r.status===507?'busy':'put');
    }
    const d=await rlFetch(`${RELAY}?op=done&id=${id}&count=${n}`,{method:'POST'});
    if(!d.ok)throw new Error('done');
    ps.close();
    rlShowLink(id,rlB64(raw),items);
  }catch(e){
    ps.close();
    toast(e.message==='net'?'No connection to the relay. Check your internet and try again.':e.message==='busy'?'The relay is busy right now. Try again in a few minutes.':'The private link could not be made. Try another way on the list.');
  }
}
function rlShowLink(id,k,items){
  const code=id+'.'+k,link=SH_HOME+'#recv='+code;
  const {sc,close}=rlSheet('🔒 Private link ready',`
   <p class="note" style="margin:0">Open this link on your PC. It works once, for 1 hour. The file was locked on this phone, so the server only holds scrambled data.</p>
   <div class="shpc" style="word-break:break-all;user-select:all" id="rlLink">${esc(link)}</div>
   <div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn primary" id="rlCopy">🔗 Copy link</button><button class="btn" id="rlShare">📤 Send the link</button><button class="btn" id="rlCode">🔑 Copy code only</button></div>
   <p class="note" style="margin:0">Send the link to yourself by WhatsApp, email or any chat, then open it on the PC. On the PC you can also open Haven, tap Tools, then Receive from phone, and paste the code.</p>
   <div class="row"><button class="btn sm" id="rlDel">🗑️ Delete from the server now</button></div>`);
  const cp=async(t,m)=>{try{await navigator.clipboard.writeText(t);toast(m)}catch(e){toast('Press and hold the text to copy it.')}};
  $('#rlCopy',sc).onclick=()=>cp(link,'Link copied.');
  $('#rlCode',sc).onclick=()=>cp(code,'Code copied.');
  $('#rlShare',sc).onclick=async()=>{
    const text=`${items.length>1?items.length+' files':items[0].name} from Haven Scan Tool. Open on your PC (works once, 1 hour):`;
    if(navigator.share){try{await navigator.share({text:text+'\n'+link})}catch(e){if(!e||e.name!=='AbortError')cp(link,'Link copied.')}}
    else cp(link,'Link copied.');
  };
  $('#rlDel',sc).onclick=async()=>{try{await fetch(`${RELAY}?op=del&id=${id}`,{method:'POST'});toast('Deleted from the server.');close()}catch(e){toast('Could not reach the relay. It deletes itself within the hour.')}};
}
async function openReceive(code){
  const {sc,close}=rlSheet('📥 Receive from phone',`<div id="rcBody"></div>`);
  const body=$('#rcBody',sc);
  const askCode=(msg)=>{
    body.innerHTML=`<p class="note" style="margin:0">${msg||'Paste the link or code you made on the phone.'}</p><input id="rcIn" type="text" inputmode="url" autocomplete="off" placeholder="Paste link or code" style="width:100%;min-height:44px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink)"><div class="row"><button class="btn primary" id="rcGo">Open</button></div>`;
    $('#rcGo',sc).onclick=()=>run($('#rcIn',sc).value);
  };
  const parse=s=>{s=String(s||'').trim();const i=s.indexOf('recv=');if(i>=0)s=s.slice(i+5);const m=s.match(/^([a-f0-9]{32})\.([A-Za-z0-9_-]{43})/);return m?{id:m[1],k:m[2]}:null};
  const run=async(input)=>{
    const c=parse(input);if(!c){askCode('That does not look like a Haven code. Copy the whole link again.');return}
    if(!RELAY){body.innerHTML='<p class="note">Open Haven from its web address (or the installed app) to receive files.</p>';return}
    body.innerHTML='<p class="note" id="rcMsg">Fetching…</p><div class="prog"><i id="rcBar" style="width:5%"></i></div>';
    const bar=f=>{const b=$('#rcBar',sc);if(b)b.style.width=Math.round(f*100)+'%'};
    try{
      const mr=await rlFetch(`${RELAY}?op=meta&id=${c.id}`);
      if(mr.status===404){askCode('This link has expired or was already opened. Ask the sender to make a new one.');return}
      if(!mr.ok)throw new Error('meta');
      const m=await mr.json();const parts=[];
      for(let i=0;i<m.count;i++){
        const r=await rlFetch(`${RELAY}?op=get&id=${c.id}&n=${i}`);if(!r.ok)throw new Error(r.status===404?'gone':'get');
        parts.push(new Uint8Array(await r.arrayBuffer()));bar(.1+.7*(i+1)/m.count);
      }
      $('#rcMsg',sc).textContent='Unlocking…';
      const all=await new Blob(parts).arrayBuffer();
      let plain;
      try{
        const key=await crypto.subtle.importKey('raw',rlUnB64(c.k),{name:'AES-GCM'},false,['decrypt']);
        plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(all,0,12)},key,new Uint8Array(all,12));
      }catch(e){askCode('The code does not match this file. Copy the whole link again.');return}
      const hl=new DataView(plain).getUint32(0);
      const head=JSON.parse(new TextDecoder().decode(new Uint8Array(plain,4,hl)));
      let off=4+hl;const files=head.files.map(f=>{const b=new Blob([plain.slice(off,off+f.size)],{type:String(f.type||'application/octet-stream')});off+=f.size;return {name:rlSafe(f.name),blob:b}});
      fetch(`${RELAY}?op=del&id=${c.id}`,{method:'POST'}).catch(()=>{});
      body.innerHTML=`<p class="note" style="margin:0">Unlocked. It has been removed from the server.</p>
       <div class="list" id="rcList">${files.map((f,i)=>`<div class="item"><span class="grow"><b>${esc(f.name)}</b><br><small>${fmtSize(f.blob.size)}</small></span><button class="btn sm primary" data-i="${i}">⬇️ Download</button></div>`).join('')}</div>
       ${files.length>1?'<div class="row"><button class="btn" id="rcAll">⬇️ Download all</button></div>':''}`;
      $('#rcList',sc).onclick=e=>{const b=e.target.closest('button[data-i]');if(b)saveAll([files[+b.dataset.i]])};
      const all2=$('#rcAll',sc);if(all2)all2.onclick=()=>saveAll(files);
    }catch(e){
      askCode(e.message==='net'?'No connection. Check the internet and tap Open again.':e.message==='gone'?'This link has expired or was already opened.':'Something went wrong while fetching. Try again.');
    }
  };
  if(code)run(code);else askCode();
}
function rlAuto(){
  try{
    const h=location.hash||'';if(h.indexOf('#recv=')!==0)return;
    const code=h.slice(6);history.replaceState(null,'',location.pathname+location.search);
    setTimeout(()=>openReceive(code),350);
  }catch(e){}
}
