/* ---------- PDF import (pdf.js loaded on demand) ---------- */
let pdfjsP=null;
function loadPdfJs(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  if(pdfjsP)return pdfjsP;
  pdfjsP=new Promise((res,rej)=>{
    const s=document.createElement('script');
    s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';res(window.pdfjsLib)};
    s.onerror=()=>{pdfjsP=null;rej(new Error('Could not load the PDF reader. Check your connection and try again.'))};
    document.head.appendChild(s);
  });
  return pdfjsP;
}
// Turn pdf.js text runs into the same line/word shape that OCR produces.
function pdfItemsToDoc(items,vp){
  const W=[];
  for(const it of items){
    const s=(it.str||'').trim();if(!s)continue;
    const [vx,vy]=vp.convertToViewportPoint(it.transform[4],it.transform[5]);
    const h=Math.max(4,Math.abs(it.height||it.transform[3]||10)*vp.scale),w=Math.max(1,(it.width||s.length*h*.5)*vp.scale);
    W.push({text:s,bbox:{x0:vx,x1:vx+w,y0:vy-h*.85,y1:vy+h*.2},h,base:vy});
  }
  W.sort((a,b)=>a.base-b.base||a.bbox.x0-b.bbox.x0);
  const lines=[];
  for(const w of W){
    const L=lines[lines.length-1];
    if(L&&Math.abs(L.base-w.base)<Math.max(L.h,w.h)*.5)L.w.push(w);else lines.push({base:w.base,h:w.h,w:[w]});
  }
  return {w:vp.width,h:vp.height,src:'pdf',lines:lines.map(L=>{
    L.w.sort((a,b)=>a.bbox.x0-b.bbox.x0);let t='';
    L.w.forEach((w,i)=>{if(i&&w.bbox.x0-L.w[i-1].bbox.x1>L.h*.18)t+=' ';t+=w.text});
    const b={x0:Math.min(...L.w.map(w=>w.bbox.x0)),y0:Math.min(...L.w.map(w=>w.bbox.y0)),x1:Math.max(...L.w.map(w=>w.bbox.x1)),y1:Math.max(...L.w.map(w=>w.bbox.y1))};
    return {text:t,bbox:b,words:L.w.map(w=>({text:w.text,bbox:w.bbox}))};
  })};
}
async function pdfToPages(file,onProgress){
  const lib=await loadPdfJs();
  const doc=await lib.getDocument({data:await file.arrayBuffer()}).promise;
  const out=[];
  for(let i=1;i<=doc.numPages;i++){
    const pg=await doc.getPage(i);
    const v0=pg.getViewport({scale:1});
    const sc=Math.min(2.5,3000/Math.max(v0.width,v0.height));
    const vp=pg.getViewport({scale:sc});
    const c=document.createElement('canvas');c.width=Math.round(vp.width);c.height=Math.round(vp.height);
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    await pg.render({canvasContext:x,viewport:vp}).promise;
    let textDoc=null;
    try{
      const tc=await pg.getTextContent();
      const n=tc.items.reduce((a,it)=>a+((it.str||'').trim().length),0);
      if(n>=30)textDoc=pdfItemsToDoc(tc.items,vp);
    }catch(e){}
    out.push({blob:await toBlob(c,'image/jpeg',.92),textDoc});
    if(onProgress)onProgress(i/doc.numPages);
  }
  return out;
}
const isPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name);
async function filesToPages(files,onProgress){
  const out=[];let done=0;
  for(const f of files){
    try{
      if(isPdf(f))out.push(...await pdfToPages(f,p=>onProgress&&onProgress((done+p)/files.length)));
      else if(f.type.startsWith('image/')||/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name))out.push({blob:f});
      else toast(`Skipped ${f.name}: unsupported type`);
    }catch(e){toast(`Could not open ${f.name}. ${e.message||''}`.trim())}
    done++;if(onProgress)onProgress(done/files.length);
  }
  return out;
}
async function importFiles(files,opts={}){
  files=[...files];if(!files.length)return 0;
  toast('Importing '+files.length+(files.length>1?' files…':' file…'));
  const items=await filesToPages(files);let n=0;
  for(const it of items){try{await addPage(it.blob,{...opts,ocr:it.textDoc||null});n++}catch(e){toast('One image could not be read (HEIC photos may not be supported in this browser).')}}
  renderAll();
  if(n)toast(n+(n>1?' pages added':' page added'));
  return n;
}

/* ---------- zip write / read ---------- */
const enc=new TextEncoder(),dec=new TextDecoder();
const CRC_T=(()=>{const T=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}return T})();
const crc32=u=>{let c=~0;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(~c)>>>0};
function buildZip(files,mime='application/zip'){
  const parts=[],central=[];let off=0;
  for(const f of files){
    const nm=enc.encode(f.name),d=f.data,cr=crc32(d);
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);
    h.setUint16(10,0,true);h.setUint16(12,0x5821,true);h.setUint32(14,cr,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);
    h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),nm,d);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);
    c.setUint16(12,0,true);c.setUint16(14,0x5821,true);c.setUint32(16,cr,true);c.setUint32(20,d.length,true);c.setUint32(24,d.length,true);
    c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    central.push(new Uint8Array(c.buffer),nm);
    off+=30+nm.length+d.length;
  }
  const cdSize=central.reduce((a,u)=>a+u.length,0);
  const e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);
  return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:mime});
}
const u8=async b=>new Uint8Array(await b.arrayBuffer());
async function readZip(file){
  const buf=await file.arrayBuffer(),u=new Uint8Array(buf),dv=new DataView(buf);
  let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error('This is not a valid Office file.');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const ent={};
  for(let i=0;i<n;i++){
    const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lho=dv.getUint32(p+42,true);
    ent[dec.decode(u.subarray(p+46,p+46+nl))]={method,csize,lho};p+=46+nl+el+cl;
  }
  return {names:Object.keys(ent),async text(name){
    const z=ent[name];if(!z)return null;
    const s=z.lho+30+dv.getUint16(z.lho+26,true)+dv.getUint16(z.lho+28,true),data=u.subarray(s,s+z.csize);
    if(z.method===0)return dec.decode(data);
    if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot unzip Office files.');
    const out=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
    return dec.decode(out);
  }};
}

/* ---------- PDF writer ---------- */
const CP={0x20AC:128,0x201A:130,0x0192:131,0x201E:132,0x2026:133,0x2020:134,0x2021:135,0x02C6:136,0x2030:137,0x0160:138,0x2039:139,0x0152:140,0x017D:142,0x2018:145,0x2019:146,0x201C:147,0x201D:148,0x2022:149,0x2013:150,0x2014:151,0x02DC:152,0x2122:153,0x0161:154,0x203A:155,0x0153:156,0x017E:158,0x0178:159};
function pdfStr(s){
  let o='';
  for(const ch of String(s)){let c=ch.codePointAt(0);if(c>255)c=CP[c]||63;if(c<32)c=32;
    if(c===40||c===41||c===92)o+='\\'+String.fromCharCode(c);else if(c>126)o+='\\'+c.toString(8).padStart(3,'0');else o+=String.fromCharCode(c)}
  return o;
}
function assemblePdf(pages,title){
  const parts=[];let pos=0;const offs=[];
  const push=x=>{const u=typeof x==='string'?enc.encode(x):x;parts.push(u);pos+=u.length};
  const obj=(id,body)=>{offs[id]=pos;push(`${id} 0 obj\n${body}\nendobj\n`)};
  push(new Uint8Array([0x25,0x50,0x44,0x46,0x2D,0x31,0x2E,0x34,0x0A,0x25,0xE2,0xE3,0xCF,0xD3,0x0A]));
  let next=6;const ids=pages.map(p=>({img:p.img?next++:0,ct:next++,pg:next++}));
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${ids.map(o=>o.pg+' 0 R').join(' ')}] >>`);
  obj(3,`<< /Producer (Docket) /Title (${pdfStr(title||'Scan')}) >>`);
  obj(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(5,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((p,i)=>{
    const o=ids[i];
    if(p.img){offs[o.img]=pos;push(`${o.img} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.img.w} /Height ${p.img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.img.bytes.length} >>\nstream\n`);push(p.img.bytes);push('\nendstream\nendobj\n')}
    obj(o.ct,`<< /Length ${enc.encode(p.content).length} >>\nstream\n${p.content}\nendstream`);
    obj(o.pg,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.w.toFixed(2)} ${p.h.toFixed(2)}] /Resources << ${p.img?`/XObject << /Im0 ${o.img} 0 R >> `:''}/Font << /F1 4 0 R /F2 5 0 R >> >> /Contents ${o.ct} 0 R >>`);
  });
  const total=next,xr=pos;let x='xref\n0 '+total+'\n0000000000 65535 f \n';
  for(let i=1;i<total;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  push(x+`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}
const mctx=document.createElement('canvas').getContext('2d');
const FONT='Helvetica, Arial, "Liberation Sans", sans-serif';
function tw(s,size,b){mctx.font=`${b?'bold ':''}${size}px ${FONT}`;return mctx.measureText(s).width}
// Invisible text over the page image so the PDF becomes searchable and selectable.
function invisibleText(doc,c,x,y,k){
  const sd=c.width/(doc.w||c.width),h=c.height*k;let s='';
  for(const L of doc.lines||[])for(const w of (L.words&&L.words.length?L.words:[{text:L.text,bbox:L.bbox}])){
    const t=String(w.text||'').trim();if(!t)continue;
    const px0=w.bbox.x0*sd,px1=w.bbox.x1*sd,py0=w.bbox.y0*sd,py1=w.bbox.y1*sd;
    const fs=Math.max(4,(py1-py0)*k*.85),nat=tw(t,fs,false)||1,tz=Math.min(500,Math.max(10,(px1-px0)*k/nat*100));
    s+=`BT 3 Tr /F1 ${fs.toFixed(1)} Tf ${tz.toFixed(0)} Tz ${(x+px0*k).toFixed(2)} ${(y+h-py1*k+fs*.2).toFixed(2)} Td (${pdfStr(t)}) Tj ET\n`;
  }
  return s;
}
async function buildPDF(canvases,o,docs){
  const pages=[],m=o.margin||0;
  for(let i=0;i<canvases.length;i++){
    const c=canvases[i],jb=await u8(await toBlob(c,'image/jpeg',o.quality||.85));
    let pw,ph;
    if(o.size==='fit'){const kk=842/Math.max(c.width,c.height);pw=c.width*kk+2*m;ph=c.height*kk+2*m}
    else{const [a,b]=o.size==='letter'?[612,792]:[595.28,841.89];const land=c.width>c.height;pw=land?b:a;ph=land?a:b}
    const k=Math.min((pw-2*m)/c.width,(ph-2*m)/c.height),w=c.width*k,h=c.height*k,x=(pw-w)/2,y=(ph-h)/2;
    let content=`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q\n`;
    if(docs&&docs[i])content+=invisibleText(docs[i],c,x,y,k);
    pages.push({w:pw,h:ph,content,img:{bytes:jb,w:c.width,h:c.height}});
  }
  return assemblePdf(pages,o.title);
}

/* ---------- text layout (used for text PDFs and for text rendered to images) ---------- */
function wrapText(s,size,b,maxW){
  const out=[];
  for(const para of String(s).split('\n')){
    let line='';
    for(const w of para.split(/\s+/)){
      if(!w)continue;
      const t=line?line+' '+w:w;
      if(!line||tw(t,size,b)<=maxW)line=t;else{out.push(line);line=w}
      while(tw(line,size,b)>maxW&&line.length>1){let k=line.length;while(k>1&&tw(line.slice(0,k),size,b)>maxW)k--;out.push(line.slice(0,k));line=line.slice(k)}
    }
    out.push(line);
  }
  return out;
}
function layoutBlocks(blocks,PW=595.28,PH=841.89,M=54){
  const pages=[{ops:[]}],W=PW-2*M;let pg=pages[0],y=M;
  const np=()=>{pg={ops:[]};pages.push(pg);y=M};
  for(const b of blocks){
    if(b.t==='pb'){if(pg.ops.length)np();continue}
    if(b.t==='h'||b.t==='p'){
      const head=b.t==='h',sz=head?[0,20,16,13][b.l||1]||13:11,lh=sz*1.32;
      if(head&&y>M)y+=sz*.5;
      for(const l of wrapText(b.x,sz,head,W)){if(y+lh>PH-M)np();pg.ops.push({k:'t',x:M,y:y+sz,s:l,z:sz,b:head?1:0});y+=lh}
      y+=head?4:6;continue;
    }
    if(b.t==='table'){
      const rows=b.rows,nc=Math.max(...rows.map(r=>r.length),1),sz=10;
      let cw=Array.from({length:nc},(_,j)=>Math.min(300,Math.max(34,Math.max(...rows.map(r=>tw(String(r[j]||''),sz,false)))+10)));
      const sum=cw.reduce((a,v)=>a+v,0);if(sum>W)cw=cw.map(v=>Math.max(24,v*W/sum));
      for(const r of rows){
        const cells=cw.map((w,j)=>wrapText(String(r[j]||''),sz,false,w-8)),n=Math.max(...cells.map(c=>c.length)),h=n*13+6;
        if(y+h>PH-M)np();
        let x=M;
        cw.forEach((w,j)=>{
          cells[j].forEach((l,i)=>pg.ops.push({k:'t',x:x+4,y:y+3+sz+i*13,s:l,z:sz,b:0}));
          pg.ops.push({k:'l',x1:x,y1:y,x2:x+w,y2:y},{k:'l',x1:x,y1:y+h,x2:x+w,y2:y+h},{k:'l',x1:x,y1:y,x2:x,y2:y+h},{k:'l',x1:x+w,y1:y,x2:x+w,y2:y+h});
          x+=w;
        });
        y+=h;
      }
      y+=8;
    }
  }
  return pages;
}
function layoutToPdf(pages,PW,PH,title){
  return assemblePdf(pages.map(p=>({w:PW,h:PH,content:'0 g\n'+p.ops.map(o=>o.k==='t'?`BT /F${o.b?2:1} ${o.z} Tf ${o.x.toFixed(2)} ${(PH-o.y).toFixed(2)} Td (${pdfStr(o.s)}) Tj ET`:`0.5 w ${o.x1.toFixed(2)} ${(PH-o.y1).toFixed(2)} m ${o.x2.toFixed(2)} ${(PH-o.y2).toFixed(2)} l S`).join('\n')})),title);
}
function layoutToCanvases(pages,PW,PH){
  const sc=1240/PW;
  return pages.map(p=>{
    const c=document.createElement('canvas');c.width=Math.round(PW*sc);c.height=Math.round(PH*sc);
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';x.strokeStyle='#000';x.lineWidth=1;x.textBaseline='alphabetic';
    for(const o of p.ops){
      if(o.k==='t'){x.font=`${o.b?'bold ':''}${o.z*sc}px ${FONT}`;x.fillText(o.s,o.x*sc,o.y*sc)}
      else{x.beginPath();x.moveTo(o.x1*sc,o.y1*sc);x.lineTo(o.x2*sc,o.y2*sc);x.stroke()}
    }
    return c;
  });
}

/* ---------- OCR lines to blocks (headings, paragraphs, tables) ---------- */
function docToBlocks(doc){
  const L=(doc.lines||[]).filter(l=>l.text&&l.text.trim());if(!L.length)return[];
  const hs=L.map(l=>l.bbox.y1-l.bbox.y0).sort((a,b)=>a-b),mh=hs[Math.floor(hs.length/2)]||10;
  const segs=L.map(l=>{
    const ws=(l.words&&l.words.length?l.words:[{text:l.text,bbox:l.bbox}]).filter(w=>String(w.text).trim());
    const out=[];let cur=null;
    for(const w of ws){const t=String(w.text).trim();if(cur&&w.bbox.x0-cur.x1<=mh*1.7){cur.text+=' '+t;cur.x1=w.bbox.x1}else{cur={text:t,x0:w.bbox.x0,x1:w.bbox.x1};out.push(cur)}}
    return out;
  });
  const tabStart=k=>k+1<L.length&&segs[k].length>=2&&segs[k+1].length>=2;
  const blocks=[];let i=0;
  while(i<L.length){
    if(tabStart(i)){let j=i;while(j<L.length&&segs[j].length>=2)j++;blocks.push(tableFrom(segs.slice(i,j),doc.w||1,mh));i=j;continue}
    let j=i;const para=[L[i]];
    while(j+1<L.length&&!tabStart(j+1)&&(L[j+1].bbox.y0-L[j].bbox.y1)<mh*.9){j++;para.push(L[j])}
    let text='';
    para.forEach((l,n)=>{const t=l.text.trim();if(!n)text=t;else if(/[a-z]-$/.test(text)&&/^[a-z]/.test(t))text=text.slice(0,-1)+t;else text+=' '+t});
    const lh=para[0].bbox.y1-para[0].bbox.y0;
    if(para.length===1&&text.length<80&&lh>mh*1.3)blocks.push({t:'h',l:lh>mh*1.8?1:2,x:text});else blocks.push({t:'p',x:text});
    i=j+1;
  }
  return blocks;
}
function tableFrom(rows,pw,mh){
  const starts=rows.flatMap(r=>r.map(s=>s.x0)).sort((a,b)=>a-b),tol=Math.max(mh*2,pw*.03),cl=[];
  for(const x of starts){const c=cl[cl.length-1];if(c&&x-c.sum/c.n<=tol){c.sum+=x;c.n++}else cl.push({sum:x,n:1})}
  const centers=cl.map(c=>c.sum/c.n);
  let out=rows.map(r=>{const cells=Array(centers.length).fill('');for(const s of r){let k=0,best=1e9;centers.forEach((c,idx)=>{const d=Math.abs(c-s.x0);if(d<best){best=d;k=idx}});cells[k]=(cells[k]?cells[k]+' ':'')+s.text}return cells});
  const keep=centers.map((_,j)=>out.some(r=>r[j]));
  out=out.map(r=>r.filter((_,j)=>keep[j]));
  return {t:'table',rows:out};
}
const docsToBlocks=docs=>docs.flatMap((d,i)=>[...(i?[{t:'pb'}]:[]),...docToBlocks(d)]);
function textToBlocks(text){
  const out=[];
  String(text).replace(/\r\n?/g,'\n').split(/\n{2,}/).forEach(ch=>{const t=ch.replace(/\s+$/,'');if(t.trim())out.push({t:'p',x:t.replace(/^\n+/,'')})});
  return out;
}

/* ---------- text-based writers ---------- */
const xe=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const XMLH='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const tableToText=rows=>rows.map(r=>r.join('\t')).join('\n');
function toTxt(blocks){
  return blocks.map(b=>b.t==='pb'?'':b.t==='table'?tableToText(b.rows):b.x).join('\n\n').replace(/\n{3,}/g,'\n\n').trim()+'\n';
}
function toMd(blocks){
  return blocks.map(b=>{
    if(b.t==='pb')return '---';
    if(b.t==='h')return '#'.repeat(Math.min(3,b.l||1))+' '+b.x;
    if(b.t==='table'){const nc=Math.max(...b.rows.map(r=>r.length)),row=r=>'| '+Array.from({length:nc},(_,j)=>String(r[j]||'').replace(/\|/g,'\\|')).join(' | ')+' |';return [row(b.rows[0]),'|'+' --- |'.repeat(nc),...b.rows.slice(1).map(row)].join('\n')}
    return b.x;
  }).join('\n\n')+'\n';
}
function toHtml(blocks,title){
  const body=blocks.map(b=>{
    if(b.t==='pb')return '<hr>';
    if(b.t==='h')return `<h${b.l||1}>${xe(b.x)}</h${b.l||1}>`;
    if(b.t==='table')return '<table>'+b.rows.map(r=>'<tr>'+r.map(c=>`<td>${xe(c)}</td>`).join('')+'</tr>').join('')+'</table>';
    return '<p>'+xe(b.x).replace(/\n/g,'<br>')+'</p>';
  }).join('\n');
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${xe(title||'Document')}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem}table{border-collapse:collapse;margin:1rem 0}td{border:1px solid #bbb;padding:.3rem .6rem}</style></head><body>\n${body}\n</body></html>\n`;
}
function rtfEsc(s){let o='';for(const ch of String(s)){const c=ch.codePointAt(0);if(ch==='\\'||ch==='{'||ch==='}')o+='\\'+ch;else if(ch==='\n')o+='\\line ';else if(ch==='\t')o+='\\tab ';else if(c>126){const u=c>32767?c-65536:c;o+=`\\u${u}?`}else o+=ch}return o}
function toRtf(blocks){
  const body=blocks.map(b=>{
    if(b.t==='pb')return '\\page ';
    if(b.t==='h')return `\\pard\\sa160\\b\\fs${[0,40,32,28][b.l||1]||28} ${rtfEsc(b.x)}\\b0\\fs22\\par`;
    if(b.t==='table')return b.rows.map(r=>`\\pard\\sa40 ${r.map(rtfEsc).join('\\tab ')}\\par`).join('\n')+'\n\\pard\\sa120\\par';
    return `\\pard\\sa160 ${rtfEsc(b.x)}\\par`;
  }).join('\n');
  return `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fswiss Arial;}}\\f0\\fs22\n${body}\n}`;
}
const cell=v=>/[",;\n\r]/.test(v)?'"'+String(v).replace(/"/g,'""')+'"':String(v);
function blocksToSheets(blocks){
  const tabs=blocks.filter(b=>b.t==='table');
  if(tabs.length)return tabs.map((t,i)=>({name:'Table '+(i+1),rows:t.rows}));
  const lines=[];blocks.forEach(b=>{if(b.t==='h'||b.t==='p')String(b.x).split('\n').forEach(l=>lines.push([l]))});
  return [{name:'Text',rows:lines.length?lines:[['']]}];
}
function toCsv(blocks){
  return blocksToSheets(blocks).map(s=>s.rows.map(r=>r.map(cell).join(',')).join('\r\n')).join('\r\n\r\n')+'\r\n';
}
const colName=i=>{let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
function toXlsx(blocks){
  const sheets=blocksToSheets(blocks),used=new Set();
  const names=sheets.map((s,i)=>{let n=s.name.replace(/[\[\]:*?\/\\]/g,' ').slice(0,31)||'Sheet'+(i+1);while(used.has(n.toLowerCase()))n=n.slice(0,28)+' '+(i+1);used.add(n.toLowerCase());return n});
  const num=/^-?(0|[1-9]\d{0,14})(\.\d+)?$/;
  const sheetXml=s=>`${XMLH}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${s.rows.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>{v=String(v==null?'':v);if(v==='')return '';const ref=colName(ci)+(ri+1);return num.test(v.trim())?`<c r="${ref}"><v>${v.trim()}</v></c>`:`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`}).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const files=[
   {name:'[Content_Types].xml',data:enc.encode(XMLH+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`)},
   {name:'_rels/.rels',data:enc.encode(XMLH+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},
   {name:'xl/workbook.xml',data:enc.encode(XMLH+`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n,i)=>`<sheet name="${xe(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`)},
   {name:'xl/_rels/workbook.xml.rels',data:enc.encode(XMLH+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`)},
   {name:'xl/styles.xml',data:enc.encode(XMLH+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')},
   ...sheets.map((s,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,data:enc.encode(sheetXml(s))}))];
  return buildZip(files,MIME.xlsx);
}
const DNS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
function docxZip(body,rels,media){
  const all=[
   {name:'[Content_Types].xml',data:enc.encode(XMLH+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')},
   {name:'_rels/.rels',data:enc.encode(XMLH+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')},
   {name:'word/document.xml',data:enc.encode(XMLH+`<w:document ${DNS}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`)},
   {name:'word/_rels/document.xml.rels',data:enc.encode(XMLH+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`)},
   ...media];
  return buildZip(all,MIME.docx);
}
async function buildDocxImages(canvases,o){
  const media=[],E=914400,maxW=(11906-1440)/1440*E,maxH=(16838-1440)/1440*E;let body='',rels='';
  for(let i=0;i<canvases.length;i++){
    const c=canvases[i];media.push({name:`word/media/image${i+1}.jpg`,data:await u8(await toBlob(c,'image/jpeg',o.quality||.85))});
    const k=Math.min(maxW/c.width,maxH/c.height),cx=Math.round(c.width*k),cy=Math.round(c.height*k);
    rels+=`<Relationship Id="rId${i+10}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${i+1}.jpg"/>`;
    body+=`<w:p>${i?'<w:pPr><w:pageBreakBefore/></w:pPr>':''}<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${i+1}" name="Page ${i+1}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i+1}" name="image${i+1}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${i+10}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }
  return docxZip(body,rels,media);
}
function wRuns(text,rpr){
  return String(text).split('\n').map((ln,i)=>(i?'<w:r><w:br/></w:r>':'')+ln.split('\t').map((seg,j)=>(j?'<w:r><w:tab/></w:r>':'')+`<w:r>${rpr?`<w:rPr>${rpr}</w:rPr>`:''}<w:t xml:space="preserve">${xe(seg)}</w:t></w:r>`).join('')).join('');
}
function buildDocxText(blocks){
  let body='';
  for(const b of blocks){
    if(b.t==='pb')body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    else if(b.t==='h'){const sz=[0,40,32,28][b.l||1]||28;body+=`<w:p><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/></w:pPr>${wRuns(b.x,`<w:b/><w:sz w:val="${sz}"/>`)}</w:p>`}
    else if(b.t==='table'){
      const nc=Math.max(...b.rows.map(r=>r.length),1),gw=Math.floor(9600/nc),bd=['top','left','bottom','right','insideH','insideV'].map(s=>`<w:${s} w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/>`).join('');
      body+=`<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${bd}</w:tblBorders></w:tblPr><w:tblGrid>${Array(nc).fill(`<w:gridCol w:w="${gw}"/>`).join('')}</w:tblGrid>${b.rows.map(r=>`<w:tr>${Array.from({length:nc},(_,j)=>`<w:tc><w:tcPr><w:tcW w:w="${gw}" w:type="dxa"/></w:tcPr><w:p>${wRuns(r[j]||'')}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`;
    }else body+=`<w:p><w:pPr><w:spacing w:after="140"/></w:pPr>${wRuns(b.x)}</w:p>`;
  }
  return docxZip(body||'<w:p/>','',[]);
}

/* ---------- PowerPoint writer ---------- */
const PNS='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const SPT='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const REL=(id,type,target)=>`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;
const RELS=x=>XMLH+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${x}</Relationships>`;
function pptxZip(slides,media){
  const n=slides.length;
  const theme=XMLH+`<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Docket"><a:themeElements><a:clrScheme name="Docket"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F2A37"/></a:dk2><a:lt2><a:srgbClr val="E8EDF4"/></a:lt2><a:accent1><a:srgbClr val="2457F5"/></a:accent1><a:accent2><a:srgbClr val="17794F"/></a:accent2><a:accent3><a:srgbClr val="E5632F"/></a:accent3><a:accent4><a:srgbClr val="8A4F9E"/></a:accent4><a:accent5><a:srgbClr val="C42B3A"/></a:accent5><a:accent6><a:srgbClr val="586577"/></a:accent6><a:hlink><a:srgbClr val="2457F5"/></a:hlink><a:folHlink><a:srgbClr val="8A4F9E"/></a:folHlink></a:clrScheme><a:fontScheme name="Docket"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Docket"><a:fillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${'<a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
  const files=[
   {name:'[Content_Types].xml',data:enc.encode(XMLH+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slides.map((_,i)=>`<Override PartName="/ppt/slides/slide${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}</Types>`)},
   {name:'_rels/.rels',data:enc.encode(RELS(REL('rId1','officeDocument','ppt/presentation.xml')))},
   {name:'ppt/presentation.xml',data:enc.encode(XMLH+`<p:presentation ${PNS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_,i)=>`<p:sldId id="${256+i}" r:id="rId${i+2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`)},
   {name:'ppt/_rels/presentation.xml.rels',data:enc.encode(RELS(REL('rId1','slideMaster','slideMasters/slideMaster1.xml')+slides.map((_,i)=>REL('rId'+(i+2),'slide',`slides/slide${i+1}.xml`)).join('')+REL('rId'+(n+2),'theme','theme/theme1.xml')))},
   {name:'ppt/slideMasters/slideMaster1.xml',data:enc.encode(XMLH+`<p:sldMaster ${PNS}><p:cSld><p:spTree>${SPT}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`)},
   {name:'ppt/slideMasters/_rels/slideMaster1.xml.rels',data:enc.encode(RELS(REL('rId1','slideLayout','../slideLayouts/slideLayout1.xml')+REL('rId2','theme','../theme/theme1.xml')))},
   {name:'ppt/slideLayouts/slideLayout1.xml',data:enc.encode(XMLH+`<p:sldLayout ${PNS} type="blank"><p:cSld name="Blank"><p:spTree>${SPT}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`)},
   {name:'ppt/slideLayouts/_rels/slideLayout1.xml.rels',data:enc.encode(RELS(REL('rId1','slideMaster','../slideMasters/slideMaster1.xml')))},
   {name:'ppt/theme/theme1.xml',data:enc.encode(theme)},
   ...slides.map((s,i)=>({name:`ppt/slides/slide${i+1}.xml`,data:enc.encode(XMLH+`<p:sld ${PNS}><p:cSld><p:spTree>${SPT}${s.xml}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`)})),
   ...slides.map((s,i)=>({name:`ppt/slides/_rels/slide${i+1}.xml.rels`,data:enc.encode(RELS(REL('rId1','slideLayout','../slideLayouts/slideLayout1.xml')+(s.img?REL('rId2','image',`../media/image${s.img}.jpg`):'')))})),
   ...media];
  return buildZip(files,MIME.pptx);
}
async function buildPptxImages(canvases,o){
  const media=[],slides=[],W=12192000,H=6858000;
  for(let i=0;i<canvases.length;i++){
    const c=canvases[i];media.push({name:`ppt/media/image${i+1}.jpg`,data:await u8(await toBlob(c,'image/jpeg',o.quality||.85))});
    const k=Math.min(W/c.width,H/c.height),cx=Math.round(c.width*k),cy=Math.round(c.height*k),x=Math.round((W-cx)/2),y=Math.round((H-cy)/2);
    slides.push({img:i+1,xml:`<p:pic><p:nvPicPr><p:cNvPr id="2" name="Page ${i+1}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`});
  }
  return pptxZip(slides,media);
}
function buildPptxText(blocks){
  // A new slide starts at each page break or heading; long bodies continue on a new slide.
  const groups=[];let cur=null;
  const start=t=>{cur={title:t||'',lines:[]};groups.push(cur)};
  for(const b of blocks){
    if(b.t==='pb'){cur=null;continue}
    if(b.t==='h'&&(b.l||1)<=2){start(b.x);continue}
    if(!cur)start('');
    if(b.t==='table')b.rows.forEach(r=>cur.lines.push(r.filter(Boolean).join('  |  ')));
    else String(b.x).split('\n').forEach(l=>{if(l.trim())cur.lines.push(l.trim())});
  }
  const slides=[];
  for(const g of groups){
    let title=g.title,lines=g.lines.slice();
    if(!title&&lines.length){title=lines.shift();if(title.length>90){lines.unshift(title.slice(90));title=title.slice(0,90)}}
    do{
      const chunk=lines.splice(0,12);
      slides.push({title,lines:chunk});title=title?title+' (cont.)':'';
    }while(lines.length);
  }
  if(!slides.length)slides.push({title:'',lines:[]});
  const tb=(id,name,x,y,w,h,paras)=>`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras}</p:txBody></p:sp>`;
  const para=(t,sz,b)=>`<a:p><a:pPr><a:spcAft><a:spcPts val="600"/></a:spcAft></a:pPr><a:r><a:rPr lang="en-US" sz="${sz}"${b?' b="1"':''}/><a:t>${xe(t)}</a:t></a:r></a:p>`;
  return pptxZip(slides.map(s=>({xml:tb(2,'Title',609600,365760,10972800,1000000,para(s.title||' ',3200,1))+tb(3,'Body',609600,1500000,10972800,4900000,(s.lines.length?s.lines:[' ']).map(l=>para(l,s.lines.length>9?1600:1900,0)).join(''))})),[]);
}

/* ---------- readers for text-like files ---------- */
function parseCsv(text){
  const first=text.split('\n',1)[0],d=[',',';','\t'].map(c=>[c,first.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){if(ch==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=ch}
    else if(ch==='"')q=true;
    else if(ch===d){row.push(f);f=''}
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x!==''))rows.push(row);row=[]}
    else f+=ch;
  }
  row.push(f);if(row.some(x=>x!==''))rows.push(row);
  return rows;
}
function mdToBlocks(text){
  const out=[],lines=text.replace(/\r\n?/g,'\n').split('\n'),clean=s=>s.replace(/!?\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/[*_`~]+/g,'').replace(/^\s*[-*+]\s+/,'• ');
  let para=[],i=0;const flush=()=>{if(para.length){out.push({t:'p',x:para.join('\n')});para=[]}};
  while(i<lines.length){
    const l=lines[i],h=/^(#{1,6})\s+(.*)$/.exec(l);
    if(h){flush();out.push({t:'h',l:Math.min(3,h[1].length),x:clean(h[2])});i++;continue}
    if(/^\s*\|.*\|\s*$/.test(l)){
      flush();const rows=[];
      while(i<lines.length&&/^\s*\|.*\|\s*$/.test(lines[i])){if(!/^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i])||!/-/.test(lines[i]))rows.push(lines[i].trim().replace(/^\||\|$/g,'').split('|').map(c=>clean(c.trim())));i++}
      if(rows.length)out.push({t:'table',rows});continue;
    }
    if(/^\s*(---|\*\*\*)\s*$/.test(l)){flush();out.push({t:'pb'});i++;continue}
    if(!l.trim()){flush();i++;continue}
    para.push(clean(l));i++;
  }
  flush();return out;
}
function htmlToBlocks(html){
  const d=new DOMParser().parseFromString(html,'text/html');d.querySelectorAll('script,style,noscript').forEach(e=>e.remove());
  const out=[],norm=s=>s.replace(/\s+/g,' ').trim();
  d.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,pre,blockquote,table').forEach(el=>{
    const tag=el.tagName.toLowerCase();
    if(tag!=='table'&&el.closest('table'))return;
    if(tag==='table'){const rows=[...el.querySelectorAll('tr')].map(r=>[...r.children].map(c=>norm(c.textContent)));if(rows.length)out.push({t:'table',rows});return}
    if(tag==='blockquote'&&el.querySelector('p'))return;
    const t=tag==='pre'?el.textContent.trim():norm(el.textContent);if(!t)return;
    if(/^h\d$/.test(tag))out.push({t:'h',l:Math.min(3,+tag[1]),x:t});else out.push({t:'p',x:(tag==='li'?'• ':'')+t});
  });
  if(!out.length){const t=norm(d.body.textContent||'');if(t)out.push({t:'p',x:t})}
  return out;
}
async function docxToBlocks(file){
  const z=await readZip(file),xml=await z.text('word/document.xml');if(!xml)throw new Error('No document found in this Word file.');
  const doc=new DOMParser().parseFromString(xml,'application/xml'),body=doc.getElementsByTagName('w:body')[0],out=[];
  const ptext=p=>{let s='';const walk=n=>{for(const c of n.childNodes){if(c.nodeType!==1)continue;const nm=c.nodeName;if(nm==='w:t')s+=c.textContent;else if(nm==='w:tab')s+='\t';else if(nm==='w:br'||nm==='w:cr')s+='\n';else walk(c)}};walk(p);return s};
  for(const el of body.children){
    if(el.nodeName==='w:p'){
      const t=ptext(el);if(!t.trim())continue;
      const st=el.getElementsByTagName('w:pStyle')[0],sv=st?st.getAttribute('w:val')||'':'',m=/^Heading\s*(\d)/i.exec(sv);
      if(m)out.push({t:'h',l:Math.min(3,+m[1]),x:t.trim()});else if(/^title$/i.test(sv))out.push({t:'h',l:1,x:t.trim()});
      else out.push({t:'p',x:(el.getElementsByTagName('w:numPr').length?'• ':'')+t.replace(/^\n+|\n+$/g,'')});
      if(el.getElementsByTagName('w:br').length&&[...el.getElementsByTagName('w:br')].some(b=>b.getAttribute('w:type')==='page'))out.push({t:'pb'});
    }else if(el.nodeName==='w:tbl'){
      const rows=[...el.children].filter(r=>r.nodeName==='w:tr').map(r=>[...r.children].filter(c=>c.nodeName==='w:tc').map(c=>[...c.getElementsByTagName('w:p')].map(ptext).join('\n').trim()));
      if(rows.length)out.push({t:'table',rows});
    }
  }
  return out;
}
async function xlsxToBlocks(file){
  const z=await readZip(file),parse=s=>new DOMParser().parseFromString(s,'application/xml');
  const ss=[],sst=await z.text('xl/sharedStrings.xml');
  if(sst)[...parse(sst).getElementsByTagName('si')].forEach(si=>ss.push([...si.getElementsByTagName('t')].map(t=>t.textContent).join('')));
  const wb=parse(await z.text('xl/workbook.xml')||'<x/>'),rel=parse(await z.text('xl/_rels/workbook.xml.rels')||'<x/>'),map={};
  [...rel.getElementsByTagName('Relationship')].forEach(r=>map[r.getAttribute('Id')]=r.getAttribute('Target'));
  const out=[];
  for(const sh of wb.getElementsByTagName('sheet')){
    const t=map[sh.getAttribute('r:id')]||'',path='xl/'+t.replace(/^\/?(xl\/)?/,''),xml=await z.text(path);if(!xml)continue;
    const rows=[];
    for(const r of parse(xml).getElementsByTagName('row')){
      const row=[];
      for(const c of r.getElementsByTagName('c')){
        const ref=c.getAttribute('r')||'',m=/^([A-Z]+)/.exec(ref);let ci=0;if(m)for(const ch of m[1])ci=ci*26+ch.charCodeAt(0)-64;ci=Math.max(0,ci-1);
        const ty=c.getAttribute('t'),v=c.getElementsByTagName('v')[0];let val='';
        if(ty==='s')val=ss[+(v&&v.textContent)]||'';else if(ty==='inlineStr')val=[...c.getElementsByTagName('t')].map(x=>x.textContent).join('');else if(v)val=v.textContent;
        while(row.length<ci)row.push('');row[ci]=val;
      }
      if(row.some(x=>x!==''))rows.push(row);
    }
    if(rows.length){out.push({t:'h',l:2,x:sh.getAttribute('name')||'Sheet'});out.push({t:'table',rows});}
  }
  if(!out.length)throw new Error('No cells found in this spreadsheet.');
  return out;
}
async function pptxToBlocks(file){
  const z=await readZip(file),names=z.names.filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),out=[];
  for(const n of names){
    const doc=new DOMParser().parseFromString(await z.text(n),'application/xml');
    if(out.length)out.push({t:'pb'});
    for(const sp of doc.getElementsByTagName('p:sp')){
      const ph=sp.getElementsByTagName('p:ph')[0],isTitle=ph&&/title/i.test(ph.getAttribute('type')||'');
      const paras=[...sp.getElementsByTagName('a:p')].map(p=>[...p.getElementsByTagName('a:t')].map(t=>t.textContent).join('')).filter(t=>t.trim());
      if(!paras.length)continue;
      if(isTitle)out.push({t:'h',l:1,x:paras.join(' ')});else paras.forEach(t=>out.push({t:'p',x:t}));
    }
    for(const tb of doc.getElementsByTagName('a:tbl')){
      const rows=[...tb.getElementsByTagName('a:tr')].map(r=>[...r.getElementsByTagName('a:tc')].map(c=>[...c.getElementsByTagName('a:t')].map(t=>t.textContent).join('')));
      if(rows.length)out.push({t:'table',rows});
    }
  }
  if(!out.length)throw new Error('No text found in these slides.');
  return out;
}
async function readTextFile(file,kind){
  if(kind==='docx')return docxToBlocks(file);
  if(kind==='xlsx')return xlsxToBlocks(file);
  if(kind==='pptx')return pptxToBlocks(file);
  const text=await file.text();
  if(kind==='csv'){const rows=parseCsv(text);return rows.length?[{t:'table',rows}]:[]}
  if(kind==='md')return mdToBlocks(text);
  if(kind==='html')return htmlToBlocks(text);
  return textToBlocks(text);
}

/* ---------- text recognition (OCR) ---------- */
let tessP=null,worker=null,workerLang=null,OCRP=null;
function loadTesseract(){
  if(window.Tesseract)return Promise.resolve(window.Tesseract);
  if(tessP)return tessP;
  tessP=new Promise((res,rej)=>{
    const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload=()=>res(window.Tesseract);s.onerror=()=>{tessP=null;rej(new Error('offline'))};document.head.appendChild(s);
  });
  return tessP;
}
async function getWorker(lang){
  const T=await loadTesseract();
  if(worker&&workerLang===lang)return worker;
  if(worker){try{await worker.terminate()}catch(e){}worker=null}
  const mk=T.createWorker(lang,1,{logger:m=>{if(OCRP&&m&&m.status==='recognizing text')OCRP(m.progress)}});
  worker=await Promise.race([mk,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),60000))]);workerLang=lang;return worker;
}
const OCR_FAIL='Text reading could not start. It needs the installed app or hosted version, and an internet connection the first time.';
async function ocrCanvas(c,lang){
  let r;
  try{const w=await getWorker(lang);r=await w.recognize(c)}catch(e){throw new Error(OCR_FAIL)}
  const d=r.data;let lines=d.lines;if(!lines&&d.blocks)lines=d.blocks.flatMap(b=>b.paragraphs.flatMap(p=>p.lines));
  const bb=b=>({x0:b.x0,y0:b.y0,x1:b.x1,y1:b.y1});
  return {w:c.width,h:c.height,lang,src:'ocr',lines:(lines||[]).map(l=>({text:l.text,bbox:bb(l.bbox),words:(l.words||[]).map(x=>({text:x.text,bbox:bb(x.bbox)}))}))};
}
// items: [{canvas?, rec?, textDoc?}] -> LineDoc[]; reuses text already read for a page.
async function readDocs(items,lang,onP){
  const out=[];
  for(let i=0;i<items.length;i++){
    const it=items[i],rec=it.rec;let d=it.textDoc||(rec&&rec.ocr&&(rec.ocr.src==='pdf'||rec.ocr.lang===lang)?rec.ocr:null);
    if(!d){
      OCRP=p=>onP&&onP((i+p)/items.length,`Reading page ${i+1} of ${items.length}`);
      const c=it.canvas||await renderPage(rec,2600);
      try{d=await ocrCanvas(c,lang)}finally{OCRP=null}
      if(rec){rec.ocr=d;DB.put('pages',rec)}
    }
    out.push(d);if(onP)onP((i+1)/items.length,`Read ${i+1} of ${items.length}`);
  }
  return out;
}

/* ---------- formats and encoders ---------- */
const MIME={jpg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',zip:'application/zip',
  txt:'text/plain;charset=utf-8',md:'text/markdown;charset=utf-8',html:'text/html;charset=utf-8',rtf:'application/rtf',csv:'text/csv;charset=utf-8',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
// txt: result is built from recognised text; img: raster image; q: has a quality setting
const FMT={
  jpg:{l:'JPG image',g:'Images',e:'jpg',img:1,q:1},png:{l:'PNG image',g:'Images',e:'png',img:1},webp:{l:'WEBP image',g:'Images',e:'webp',img:1,q:1},
  pdf:{l:'PDF',g:'Documents',e:'pdf',q:1,page:1},pdf_ocr:{l:'Searchable PDF',g:'Documents',e:'pdf',q:1,page:1,ocr:1},
  docx_img:{l:'Word (pages as pictures)',g:'Documents',e:'docx',q:1},docx:{l:'Word (editable text)',g:'Documents',e:'docx',txt:1},rtf:{l:'Rich text (RTF)',g:'Documents',e:'rtf',txt:1},
  txt:{l:'Plain text (TXT)',g:'Text',e:'txt',txt:1},md:{l:'Markdown (MD)',g:'Text',e:'md',txt:1},html:{l:'Web page (HTML)',g:'Text',e:'html',txt:1},
  csv:{l:'CSV table',g:'Data',e:'csv',txt:1},xlsx:{l:'Excel table (XLSX)',g:'Data',e:'xlsx',txt:1},
  pptx_img:{l:'PowerPoint (pages as slides)',g:'Slides',e:'pptx',q:1},pptx:{l:'PowerPoint (editable text)',g:'Slides',e:'pptx',txt:1}
};
function fmtOptions(keys,sel){
  const groups={};keys.forEach(k=>(groups[FMT[k].g]=groups[FMT[k].g]||[]).push(k));
  return Object.entries(groups).map(([g,ks])=>`<optgroup label="${g}">${ks.map(k=>`<option value="${k}"${k===sel?' selected':''}>${FMT[k].l}</option>`).join('')}</optgroup>`).join('');
}
async function encodeCanvases(canvases,fmt,o){
  const base=safeName(o.name),out=[];
  if(fmt==='pdf')out.push({name:base+'.pdf',blob:await buildPDF(canvases,{...o,title:base})});
  else if(fmt==='docx_img')out.push({name:base+'.docx',blob:await buildDocxImages(canvases,o)});
  else if(fmt==='pptx_img')out.push({name:base+'.pptx',blob:await buildPptxImages(canvases,o)});
  else{
    const q=fmt==='png'?undefined:(o.quality||.9),blobs=[];
    for(const c of canvases)blobs.push(await toBlob(c,MIME[fmt],q));
    if(blobs.length===1)out.push({name:base+'.'+fmt,blob:blobs[0]});
    else if(o.multi==='separate')blobs.forEach((b,i)=>out.push({name:`${base} ${i+1}.${fmt}`,blob:b}));
    else out.push({name:base+'.zip',blob:buildZip(await Promise.all(blobs.map(async(b,i)=>({name:`${base} ${String(i+1).padStart(2,'0')}.${fmt}`,data:await u8(b)}))))});
  }
  return out;
}
async function encodeBlocks(blocks,fmt,o){
  const base=safeName(o.name),f=FMT[fmt],file=(data,type)=>[{name:base+'.'+f.e,blob:data instanceof Blob?data:new Blob([data],{type:type||MIME[f.e]})}];
  if(!blocks.length)blocks=[{t:'p',x:'(No text was found.)'}];
  switch(fmt){
    case 'txt':return file(toTxt(blocks));
    case 'md':return file(toMd(blocks));
    case 'html':return file(toHtml(blocks,base));
    case 'rtf':return file(toRtf(blocks));
    case 'csv':return file('﻿'+toCsv(blocks));
    case 'xlsx':return file(toXlsx(blocks));
    case 'docx':return file(buildDocxText(blocks));
    case 'pptx':return file(buildPptxText(blocks));
    case 'pdf':{const PW=o.size==='letter'?612:595.28,PH=o.size==='letter'?792:841.89;return file(layoutToPdf(layoutBlocks(blocks,PW,PH),PW,PH,base))}
    default:if(f.img||fmt==='docx_img'||fmt==='pptx_img'){return encodeCanvases(layoutToCanvases(layoutBlocks(blocks),595.28,841.89),fmt,o)}
  }
  throw new Error('Unsupported format');
}
async function saveToFiles(items){
  const recs=[];
  for(const it of items){
    const rec={id:uid(),t:Date.now(),name:it.name,type:it.blob.type||MIME[it.name.split('.').pop()]||'application/octet-stream',size:it.blob.size,blob:it.blob};
    S.files.unshift(rec);await DB.put('files',rec);recs.push(rec);
    if(rec.type.startsWith('image/'))S.fileThumbs.set(rec.id,URL.createObjectURL(rec.blob));
  }
  renderFiles();updateBadges();return recs;
}

