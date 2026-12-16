/* ---------- marks: pen, highlight, text, signature, cover-up ---------- */
const FONTS={sans:'Arial, Helvetica, sans-serif',serif:'Georgia, "Times New Roman", serif',mono:'"Courier New", Courier, monospace',hand:'"Segoe Print","Bradley Hand","Brush Script MT","Comic Sans MS",cursive'};
const FONT_NAMES=[['sans','Sans'],['serif','Serif'],['mono','Mono'],['hand','Handwriting']];
const INK=['#111A26','#2457F5','#C42B3A','#17794F','#E5632F','#F2C200','#FFFFFF'];
const SIGIMG=new Map();
function sigImage(src){
  let e=SIGIMG.get(src);
  if(!e){const im=new Image();e={im,ok:false};e.p=new Promise(r=>{im.onload=()=>{e.ok=true;r()};im.onerror=()=>r()});im.src=src;SIGIMG.set(src,e)}
  return e;
}
const annImages=anns=>Promise.all((anns||[]).filter(a=>a.t==='sig').map(a=>sigImage(a.src).p));
function textLayout(a,sw){
  const px=Math.max(4,a.fs*sw),font=`${a.i?'italic ':''}${a.b?'bold ':''}${px}px ${FONTS[a.f]||FONTS.sans}`;
  mctx.font=font;
  const lh=px*1.25,maxW=a.w?a.w*sw:0;let lines;
  if(maxW){
    lines=[];
    for(const para of String(a.s).split('\n')){
      let line='';
      for(const w of para.split(/\s+/)){if(!w)continue;const t=line?line+' '+w:w;if(!line||mctx.measureText(t).width<=maxW)line=t;else{lines.push(line);line=w}}
      lines.push(line);
    }
  }else lines=String(a.s).split('\n');
  const wmax=Math.max(px*.6,...lines.map(l=>mctx.measureText(l).width));
  return {px,font,lh,lines,w:maxW||wmax,h:lines.length*lh};
}
function annBox(a,sw,sh){
  if(a.t==='pen'||a.t==='hl'){
    const xs=a.pts.map(p=>p[0]*sw),ys=a.pts.map(p=>p[1]*sh),pad=a.w*sw/2;
    return {x:Math.min(...xs)-pad,y:Math.min(...ys)-pad,w:Math.max(...xs)-Math.min(...xs)+2*pad,h:Math.max(...ys)-Math.min(...ys)+2*pad};
  }
  if(a.t==='box')return {x:a.x*sw,y:a.y*sh,w:a.w*sw,h:a.h*sh};
  if(a.t==='sig')return {x:a.x*sw,y:a.y*sh,w:a.w*sw,h:a.w*sw*a.ar};
  const L=textLayout(a,sw);return {x:a.x*sw,y:a.y*sh,w:L.w,h:L.h};
}
function drawAnns(ctx,anns,sw,sh){
  for(const a of anns){
    ctx.save();
    if(a.t==='pen'||a.t==='hl'){
      ctx.globalAlpha=a.t==='hl'?.6:1;if(a.t==='hl')ctx.globalCompositeOperation='multiply';
      ctx.strokeStyle=a.c;ctx.fillStyle=a.c;ctx.lineWidth=a.w*sw;ctx.lineCap=a.t==='hl'?'butt':'round';ctx.lineJoin='round';
      const P=a.pts;
      if(P.length===1){ctx.beginPath();ctx.arc(P[0][0]*sw,P[0][1]*sh,a.w*sw/2,0,6.2832);ctx.fill()}
      else{ctx.beginPath();ctx.moveTo(P[0][0]*sw,P[0][1]*sh);for(let i=1;i<P.length;i++)ctx.lineTo(P[i][0]*sw,P[i][1]*sh);ctx.stroke()}
    }else if(a.t==='box'){ctx.fillStyle=a.c;ctx.fillRect(a.x*sw,a.y*sh,a.w*sw,a.h*sh)}
    else if(a.t==='sig'){const e=sigImage(a.src);if(e.ok)ctx.drawImage(e.im,a.x*sw,a.y*sh,a.w*sw,a.w*sw*a.ar)}
    else if(a.t==='text'){
      const L=textLayout(a,sw);ctx.font=L.font;ctx.fillStyle=a.c;ctx.textBaseline='top';ctx.globalAlpha=a.op==null?1:a.op;
      if(a.rot){const cx=a.x*sw+L.w/2,cy=a.y*sh+L.h/2;ctx.translate(cx,cy);ctx.rotate(a.rot*Math.PI/180);ctx.translate(-cx,-cy)}
      L.lines.forEach((ln,i)=>{
        const lw=ctx.measureText(ln).width,x=a.x*sw+(a.al==='center'?(L.w-lw)/2:a.al==='right'?L.w-lw:0),y=a.y*sh+i*L.lh;
        ctx.fillText(ln,x,y);if(a.u)ctx.fillRect(x,y+L.px*1.05,lw,Math.max(1,L.px/14));
      });
    }
    ctx.restore();
  }
}
// Marks live in the picture's own (unrotated) frame, so turning the page turns them with it.
function paintAnns(ctx,anns,cw,ch,rot){
  if(!anns||!anns.length)return;
  ctx.save();ctx.translate(cw/2,ch/2);ctx.rotate(rot*Math.PI/180);
  const swap=rot%180!==0,sw=swap?ch:cw,sh=swap?cw:ch;ctx.translate(-sw/2,-sh/2);
  drawAnns(ctx,anns,sw,sh);ctx.restore();
}

/* ---------- signatures ---------- */
S.sigs=[];
try{S.sigs=JSON.parse(localStorage.getItem('docket.sigs')||'[]')}catch(e){S.sigs=[]}
const saveSigs=()=>{try{localStorage.setItem('docket.sigs',JSON.stringify(S.sigs.slice(0,6)))}catch(e){}};
function openSignature(cb){
  const sc=document.createElement('div');sc.className='scrim';sc.style.zIndex=40;
  let mode='draw',ink='#111A26',has=false;
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Signature"><div class="hd"><h2>✍️ Signature</h2><button class="btn sm" id="sgClose" aria-label="Close">${ic('close')}</button></div>
   <div class="bd">
    <div class="seg" id="sgMode"><button data-m="draw" aria-pressed="true">Draw</button><button data-m="type" aria-pressed="false">Type</button></div>
    <div id="sgDraw"><canvas id="sgPad" width="900" height="360" style="width:100%;aspect-ratio:5/2;background:#fff;border:1px solid var(--line);border-radius:12px;touch-action:none;display:block"></canvas><p class="note" style="margin:6px 0 0">Sign with your finger or mouse.</p></div>
    <div id="sgType" hidden><label class="f">Your name<input type="text" id="sgText" placeholder="Type your name"></label><div id="sgPrev" style="margin-top:8px;background:#fff;border:1px solid var(--line);border-radius:12px;min-height:90px;display:grid;place-items:center;font:italic 44px ${FONTS.hand};color:#111A26;padding:8px;overflow:hidden"></div></div>
    <div class="row"><span class="note">Ink</span><div class="sw" id="sgInk">${['#111A26','#2457F5','#C42B3A'].map((c,i)=>`<button data-c="${c}" aria-label="Ink ${c}" aria-pressed="${i===0}" style="--c:${c}"></button>`).join('')}</div><span class="grow"></span><button class="btn sm" id="sgClear">Clear</button></div>
    ${S.sigs.length?`<div><h2 class="h2" style="margin-bottom:6px">Saved</h2><div class="strip" id="sgSaved">${S.sigs.map((s,i)=>`<div class="t" style="width:110px;height:56px;background:#fff"><button style="width:100%;height:100%" data-i="${i}" aria-label="Use saved signature ${i+1}"><img alt="" src="${s.src}" style="object-fit:contain"></button><button class="x" data-del="${i}" aria-label="Delete saved signature">${ic('close')}</button></div>`).join('')}</div></div>`:''}
   </div><div class="ft"><button class="btn primary" id="sgUse">${ic('check')} Use signature</button></div></div>`;
  document.body.appendChild(sc);
  const pad=$('#sgPad',sc),x=pad.getContext('2d');let drawing=false,last=null;
  x.lineCap='round';x.lineJoin='round';x.lineWidth=7;
  const pt=e=>{const r=pad.getBoundingClientRect();return [(e.clientX-r.left)/r.width*pad.width,(e.clientY-r.top)/r.height*pad.height]};
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);drawing=true;last=pt(e);x.strokeStyle=ink;x.beginPath();x.moveTo(...last);x.lineTo(last[0]+.1,last[1]);x.stroke();has=true;e.preventDefault()};
  pad.onpointermove=e=>{if(!drawing)return;const p=pt(e);x.strokeStyle=ink;x.beginPath();x.moveTo(...last);x.lineTo(...p);x.stroke();last=p};
  pad.onpointerup=pad.onpointercancel=()=>{drawing=false};
  const finish=(src,ar)=>{sc.remove();cb(src,ar)};
  const trim=(cv)=>{ // crop transparent margins
    const w=cv.width,h=cv.height,d=cv.getContext('2d').getImageData(0,0,w,h).data;let x0=w,y0=h,x1=0,y1=0;
    for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(d[(yy*w+xx)*4+3]>10){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(yy<y0)y0=yy;if(yy>y1)y1=yy}
    if(x1<x0)return null;const m=8,c=document.createElement('canvas');c.width=x1-x0+1+2*m;c.height=y1-y0+1+2*m;c.getContext('2d').drawImage(cv,x0,y0,x1-x0+1,y1-y0+1,m,m,x1-x0+1,y1-y0+1);return c;
  };
  const typed=()=>{
    const t=$('#sgText',sc).value.trim();$('#sgPrev',sc).textContent=t;$('#sgPrev',sc).style.color=ink;
  };
  $('#sgClose',sc).onclick=()=>sc.remove();
  $('#sgClear',sc).onclick=()=>{x.clearRect(0,0,pad.width,pad.height);has=false;$('#sgText',sc).value='';typed()};
  $('#sgMode',sc).onclick=e=>{const b=e.target.closest('button');if(!b)return;mode=b.dataset.m;[...$('#sgMode',sc).children].forEach(c=>c.setAttribute('aria-pressed',c===b));$('#sgDraw',sc).hidden=mode!=='draw';$('#sgType',sc).hidden=mode!=='type'};
  $('#sgInk',sc).onclick=e=>{const b=e.target.closest('button');if(!b)return;ink=b.dataset.c;[...$('#sgInk',sc).children].forEach(c=>c.setAttribute('aria-pressed',c===b));typed()};
  $('#sgText',sc).oninput=typed;
  const sv=$('#sgSaved',sc);
  if(sv)sv.onclick=e=>{
    const d=e.target.closest('[data-del]');if(d){S.sigs.splice(+d.dataset.del,1);saveSigs();sc.remove();openSignature(cb);return}
    const b=e.target.closest('[data-i]');if(b){const s=S.sigs[+b.dataset.i];finish(s.src,s.ar)}
  };
  $('#sgUse',sc).onclick=()=>{
    let cv;
    if(mode==='draw'){if(!has){toast('Draw your signature first.');return}cv=trim(pad)}
    else{
      const t=$('#sgText',sc).value.trim();if(!t){toast('Type your name first.');return}
      cv=document.createElement('canvas');cv.width=1400;cv.height=360;const c=cv.getContext('2d');c.font=`italic 150px ${FONTS.hand}`;c.fillStyle=ink;c.textBaseline='middle';
      let fs=150;while(c.measureText(t).width>1300&&fs>40){fs-=10;c.font=`italic ${fs}px ${FONTS.hand}`}
      c.fillText(t,40,180);cv=trim(cv);
    }
    if(!cv){toast('Nothing to use yet.');return}
    const src=cv.toDataURL('image/png'),ar=cv.height/cv.width;
    S.sigs.unshift({src,ar});S.sigs=S.sigs.slice(0,6);saveSigs();finish(src,ar);
  };
}

/* ---------- page editor: adjust and mark up ---------- */
let ED=null;
const TOOL_DEFS=[['select','🗒️','Edit'],['pen','✏️','Write'],['hl','✒️','Highlight'],['text','📝','Text'],['sig','✍️','Sign'],['erase','⬜','Erase'],['delete','🗑️','Delete']];
async function openEditor(id,mode){
  const rec=S.pages.find(p=>p.id===id);if(!rec)return;
  rec.ann=rec.ann||[];await annImages(rec.ann);
  ED={rec,mode:mode||'adjust',tool:'select',color:'#2457F5',hlc:'#F2C200',width:.006,fill:'auto',sel:null,undo:[],crop:null,busy:false,dirty:false,drag:null};
  const sc=document.createElement('div');sc.className='scrim';sc.style.alignItems='stretch';
  sc.innerHTML=`<div class="sheet full" role="dialog" aria-label="Edit page">
    <div class="hd"><button class="btn sm" id="edClose">${ic('check')} Done</button><h2 id="edTitle"></h2><button class="btn sm danger" id="edDel" aria-label="Delete page">🗑️</button></div>
    <div class="ed" id="edStage"></div>
    <div id="edPanel"></div>
    <div class="seg tabs" id="edTabs"><button data-m="adjust">Adjust</button><button data-m="mark">Mark up</button></div>
    <div class="tb" id="edTools"></div></div>`;
  document.body.appendChild(sc);ED.root=sc;
  $('#edClose',sc).onclick=()=>closeEditor();
  $('#edDel',sc).onclick=async()=>{const pid=ED.rec.id;closeEditor(true);await deletePages([pid])};
  $('#edTabs',sc).onclick=e=>{const b=e.target.closest('button');if(!b||ED.busy||ED.crop)return;ED.mode=b.dataset.m;ED.sel=null;chrome()};
  sc.addEventListener('keydown',e=>{
    if(e.key==='Escape'){ED.sel=null;chrome();paint()}
    if((e.key==='Delete'||e.key==='Backspace')&&ED.sel&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();delSel()}
  });
  await drawEditor();
}
function edTitle(){const l=ordered(),i=l.findIndex(p=>p.id===ED.rec.id);$('#edTitle',ED.root).textContent=`Page ${i+1} of ${l.length}`}
async function drawEditor(){
  const rec=ED.rec,stage=$('#edStage',ED.root),cropping=!!ED.crop;
  edTitle();
  ED.base=await renderPage(rec,1500,true,cropping?'none':undefined,!cropping);
  stage.innerHTML='<div class="box"></div>';const box=$('.box',stage);
  const cv=document.createElement('canvas');cv.width=ED.base.width;cv.height=ED.base.height;box.appendChild(cv);ED.cv=cv;
  if(cropping){
    ED.crop=ED.crop===true?{x:.06,y:.06,w:.88,h:.88}:ED.crop;
    cv.getContext('2d').drawImage(ED.base,0,0);
    const r=document.createElement('div');r.className='crop';r.innerHTML='<b data-h="nw"></b><b data-h="ne"></b><b data-h="sw"></b><b data-h="se"></b>';box.appendChild(r);ED.cropEl=r;placeCrop();wireCrop(r,box);
  }else{
    const ov=document.createElement('div');ov.className='ov';box.appendChild(ov);ED.ov=ov;wireMarks(ov);paint();
  }
  chrome();
}
function paint(){
  if(!ED||!ED.cv||ED.crop)return;
  const cv=ED.cv,x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.drawImage(ED.base,0,0);
  paintAnns(x,ED.rec.ann,cv.width,cv.height,ED.rec.rot||0);
  if(ED.mode==='mark'&&ED.sel)drawSel(x);
}
const srcDims=()=>{const cv=ED.cv,sw=(ED.rec.rot||0)%180?cv.height:cv.width;return [sw,(ED.rec.rot||0)%180?cv.width:cv.height]};
function toDisp(x,y){const r=ED.rec.rot||0;return r===0?[x,y]:r===90?[1-y,x]:r===180?[1-x,1-y]:[y,1-x]}
function toSrc(e){
  const cv=ED.cv,r=cv.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height,rot=ED.rec.rot||0;
  return rot===0?[u,v]:rot===90?[v,1-u]:rot===180?[1-u,1-v]:[1-v,u];
}
const findAnn=id=>ED.rec.ann.find(a=>a.id===id);
function drawSel(x){
  const a=findAnn(ED.sel);if(!a)return;
  const cv=ED.cv,rot=ED.rec.rot||0,[sw,sh]=srcDims(),b=annBox(a,sw,sh),kp=cv.width/cv.getBoundingClientRect().width;
  x.save();x.translate(cv.width/2,cv.height/2);x.rotate(rot*Math.PI/180);x.translate(-sw/2,-sh/2);
  x.strokeStyle='#2457F5';x.lineWidth=2*kp;x.setLineDash([6*kp,4*kp]);x.strokeRect(b.x-3*kp,b.y-3*kp,b.w+6*kp,b.h+6*kp);x.setLineDash([]);
  if(a.t!=='pen'&&a.t!=='hl'){x.fillStyle='#2457F5';x.strokeStyle='#fff';x.lineWidth=2*kp;x.beginPath();x.arc(b.x+b.w+3*kp,b.y+b.h+3*kp,9*kp,0,6.2832);x.fill();x.stroke()}
  x.restore();
}
function pushUndo(){ED.undo.push(JSON.stringify(ED.rec.ann));if(ED.undo.length>40)ED.undo.shift()}
function changed(){ED.dirty=true;ED.rec.ann=ED.rec.ann;clearTimeout(ED.sv);ED.sv=setTimeout(()=>DB.put('pages',ED.rec),250)}
function undo(){
  if(!ED.undo.length){toast('Nothing to undo.');return}
  ED.rec.ann=JSON.parse(ED.undo.pop());ED.sel=null;changed();annImages(ED.rec.ann).then(()=>{paint();chrome()});
}
function delSel(){
  if(!ED.sel)return;pushUndo();ED.rec.ann=ED.rec.ann.filter(a=>a.id!==ED.sel);ED.sel=null;changed();paint();chrome();
}
function hit(x,y){
  const [sw,sh]=srcDims(),kp=ED.cv.width/ED.cv.getBoundingClientRect().width,px=x*sw,py=y*sh,tol=10*kp;
  for(let i=ED.rec.ann.length-1;i>=0;i--){
    const a=ED.rec.ann[i];
    if(a.t==='pen'||a.t==='hl'){
      const r=a.w*sw/2+tol;
      for(let k=0;k<a.pts.length;k++){
        const p=a.pts[k],q=a.pts[k+1]||p,ax=p[0]*sw,ay=p[1]*sh,bx=q[0]*sw,by=q[1]*sh,dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
        let t=l2?((px-ax)*dx+(py-ay)*dy)/l2:0;t=Math.max(0,Math.min(1,t));
        if(Math.hypot(px-(ax+t*dx),py-(ay+t*dy))<=r)return a;
      }
    }else{const b=annBox(a,sw,sh);if(px>=b.x-tol&&px<=b.x+b.w+tol&&py>=b.y-tol&&py<=b.y+b.h+tol)return a}
  }
  return null;
}
function sampleFill(x0,y0,x1,y1){
  // colour of the paper around a rectangle, so a cover-up blends in
  try{
    const g=ED.base.getContext('2d',{willReadFrequently:true}),W=ED.base.width,H=ED.base.height,P=[];
    const xa=Math.min(x0,x1),xb=Math.max(x0,x1),ya=Math.min(y0,y1),yb=Math.max(y0,y1);
    for(let i=0;i<=4;i++){const t=i/4;P.push([xa+(xb-xa)*t,ya-.006],[xa+(xb-xa)*t,yb+.006],[xa-.006,ya+(yb-ya)*t],[xb+.006,ya+(yb-ya)*t])}
    const R=[],G=[],B=[];
    for(const [sx,sy] of P){const [u,v]=toDisp(Math.min(.999,Math.max(0,sx)),Math.min(.999,Math.max(0,sy))),d=g.getImageData(Math.floor(u*W),Math.floor(v*H),1,1).data;R.push(d[0]);G.push(d[1]);B.push(d[2])}
    const med=a=>a.sort((p,q)=>p-q)[Math.floor(a.length/2)];
    return '#'+[med(R),med(G),med(B)].map(v=>v.toString(16).padStart(2,'0')).join('');
  }catch(e){return '#ffffff'}
}
function wireMarks(ov){
  ov.style.pointerEvents=ED.mode==='mark'?'auto':'none';
  ov.onpointerdown=e=>{
    if(ED.mode!=='mark')return;
    e.preventDefault();ov.setPointerCapture(e.pointerId);
    const [x,y]=toSrc(e),t=ED.tool,[sw,sh]=srcDims();
    if(t==='pen'||t==='hl'){
      pushUndo();const a={id:uid(),t,pts:[[x,y]],c:t==='hl'?ED.hlc:ED.color,w:t==='hl'?.028:ED.width};ED.rec.ann.push(a);ED.drag={k:'draw',a};ED.sel=null;paint();
    }else if(t==='erase'){ED.drag={k:'rect',x0:x,y0:y,x1:x,y1:y};ED.sel=null}
    else if(t==='delete'){const h=hit(x,y);if(h){pushUndo();ED.rec.ann=ED.rec.ann.filter(a=>a!==h);changed();paint()}}
    else if(t==='text'){const h=hit(x,y);if(h&&h.t==='text'){ED.sel=h.id;ED.tool='select';chrome();paint()}else addText(x,y)}
    else if(t==='select'){
      const kp=ED.cv.width/ED.cv.getBoundingClientRect().width;let a=ED.sel?findAnn(ED.sel):null;
      if(a&&a.t!=='pen'&&a.t!=='hl'){const b=annBox(a,sw,sh);if(Math.hypot(x*sw-(b.x+b.w),y*sh-(b.y+b.h))<24*kp){pushUndo();ED.drag={k:'resize',a};return}}
      const h=hit(x,y);ED.sel=h?h.id:null;
      if(h){pushUndo();ED.drag={k:'move',a:h,x0:x,y0:y,o:JSON.parse(JSON.stringify(h))}}
      chrome();paint();
    }
  };
  ov.onpointermove=e=>{
    const d=ED.drag;if(!d)return;const [x,y]=toSrc(e),[sw,sh]=srcDims();
    if(d.k==='draw'){const L=d.a.pts[d.a.pts.length-1];if(Math.hypot((x-L[0])*sw,(y-L[1])*sh)>2){d.a.pts.push([x,y]);paint()}}
    else if(d.k==='rect'){d.x1=x;d.y1=y;paint();const g=ED.cv.getContext('2d');g.save();g.translate(ED.cv.width/2,ED.cv.height/2);g.rotate((ED.rec.rot||0)*Math.PI/180);g.translate(-sw/2,-sh/2);g.fillStyle='rgba(36,87,245,.25)';g.strokeStyle='#2457F5';g.lineWidth=2;g.fillRect(Math.min(d.x0,d.x1)*sw,Math.min(d.y0,d.y1)*sh,Math.abs(d.x1-d.x0)*sw,Math.abs(d.y1-d.y0)*sh);g.strokeRect(Math.min(d.x0,d.x1)*sw,Math.min(d.y0,d.y1)*sh,Math.abs(d.x1-d.x0)*sw,Math.abs(d.y1-d.y0)*sh);g.restore()}
    else if(d.k==='move'){
      const dx=x-d.x0,dy=y-d.y0,a=d.a,o=d.o;
      if(a.pts)a.pts=o.pts.map(p=>[p[0]+dx,p[1]+dy]);else{a.x=o.x+dx;a.y=o.y+dy}
      paint();
    }else if(d.k==='resize'){
      const a=d.a;
      if(a.t==='sig')a.w=Math.max(.04,x-a.x);
      else if(a.t==='box'){a.w=Math.max(.01,x-a.x);a.h=Math.max(.01,y-a.y)}
      else if(a.t==='text')a.w=Math.max(.05,x-a.x);
      paint();
    }
  };
  const end=()=>{
    const d=ED.drag;ED.drag=null;if(!d)return;
    if(d.k==='rect'){
      const x0=Math.min(d.x0,d.x1),y0=Math.min(d.y0,d.y1),w=Math.abs(d.x1-d.x0),h=Math.abs(d.y1-d.y0);
      if(w>.004&&h>.004){pushUndo();const c=ED.fill==='auto'?sampleFill(x0,y0,x0+w,y0+h):ED.fill;ED.rec.ann.push({id:uid(),t:'box',x:x0,y:y0,w,h,c});changed()}
      paint();return;
    }
    changed();if(ED.mode==='mark'){chrome();paint()}
  };
  ov.onpointerup=end;ov.onpointercancel=end;
}
function addText(x,y){
  pushUndo();
  const a={id:uid(),t:'text',x:Math.min(x,.85),y:Math.min(y,.95),s:'Type here',fs:.035,c:ED.color,b:0,i:0,u:0,al:'left',f:'sans',w:0};
  ED.rec.ann.push(a);ED.sel=a.id;ED.tool='select';changed();chrome();paint();
  setTimeout(()=>{const t=$('#tpText',ED.root);if(t){t.focus();t.select()}},50);
}
function addSignature(){
  openSignature(async(src,ar)=>{
    pushUndo();await sigImage(src).p;
    const [sw,sh]=srcDims(),w=.38,a={id:uid(),t:'sig',x:.5-w/2,y:Math.min(.8,.5-(w*sw*ar/sh)/2),w,ar,src};
    ED.rec.ann.push(a);ED.sel=a.id;ED.tool='select';changed();chrome();paint();
  });
}
function setColor(c){
  const a=ED.sel?findAnn(ED.sel):null;
  if(a&&a.t!=='sig'){pushUndo();a.c=c;changed()}
  if(ED.tool==='hl')ED.hlc=c;else if(ED.tool==='erase')ED.fill=c;else ED.color=c;
  chrome();paint();
}
// toolbars and option panels around the page
function chrome(){
  if(!ED||!ED.root)return;
  const R=ED.root,T=$('#edTools',R),P=$('#edPanel',R);
  [...$('#edTabs',R).children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===ED.mode&&!ED.crop));
  if(ED.ov)ED.ov.style.pointerEvents=ED.mode==='mark'?'auto':'none';
  const rec=ED.rec;
  if(ED.crop){
    P.innerHTML='';
    T.innerHTML=`<button data-t="cropCancel">${ic('close')}Cancel</button><button data-t="cropApply" aria-pressed="true">${ic('check')}Apply crop</button>`;
    T.onclick=async e=>{const b=e.target.closest('button');if(!b||ED.busy)return;if(b.dataset.t==='cropCancel'){ED.crop=null;await drawEditor()}else await applyCrop()};
    return;
  }
  if(ED.mode==='adjust'){
    P.innerHTML='';const f=rec.filter||'none';
    T.innerHTML=`<button data-t="rotl">${ic('rotl')}Left</button><button data-t="rotr">${ic('rotr')}Right</button><button data-t="crop">${ic('crop')}Crop</button><button data-t="read"><span class="em">📖</span>Read</button><button data-t="extract"><span class="em">📤</span>Extract</button><span class="sep"></span>
     ${[['none','Original'],['doc','Auto'],['gray','Gray'],['bw','B&W']].map(([k,l])=>`<button data-t="f:${k}" aria-pressed="${f===k}">${ic('filter')}${l}</button>`).join('')}<span class="sep"></span>
     <button data-t="prev">${ic('left')}Earlier</button><button data-t="next">${ic('right')}Later</button>`;
    T.onclick=async e=>{
      const b=e.target.closest('button');if(!b||ED.busy)return;const t=b.dataset.t;
      if(t==='rotl'||t==='rotr'){rec.rot=((rec.rot||0)+(t==='rotr'?90:-90)+360)%360;rec.ocr=null;ED.sel=null;changed();await refreshThumb(rec);await drawEditor();renderAll()}
      else if(t.startsWith('f:')){rec.filter=t.slice(2);changed();await refreshThumb(rec);await drawEditor();renderAll()}
      else if(t==='crop'){if(rec.ann.length){await flatten();toast('Your marks were merged into the page before cropping.')}ED.crop=true;await drawEditor()}
      else if(t==='read'){closeEditor();openReader([rec])}
      else if(t==='extract'){closeEditor();openExport([rec],{extract:true})}
      else if(t==='prev'||t==='next'){const l=ordered(),i=l.findIndex(p=>p.id===rec.id),j=t==='prev'?i-1:i+1;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];await persistOrder(l);renderAll();edTitle()}
    };
    return;
  }
  // mark up
  T.innerHTML=TOOL_DEFS.map(([k,em,l])=>`<button data-t="${k}" aria-pressed="${ED.tool===k}"><span class="em">${em}</span>${l}</button>`).join('')+`<span class="sep"></span><button data-t="undo"><span class="em">↩️</span>Undo</button><button data-t="clear" class="d"><span class="em">🧹</span>Clear</button>`;
  T.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;const t=b.dataset.t;
    if(t==='undo')return undo();
    if(t==='clear'){if(!rec.ann.length)return;pushUndo();rec.ann=[];ED.sel=null;changed();paint();chrome();toast('All marks removed.',undo);return}
    if(t==='sig'){ED.tool='select';chrome();addSignature();return}
    ED.tool=t;if(t!=='select')ED.sel=null;chrome();paint();
  };
  const a=ED.sel?findAnn(ED.sel):null,curC=a&&a.t!=='sig'?a.c:ED.tool==='hl'?ED.hlc:ED.tool==='erase'?ED.fill:ED.color;
  const sw=INK.map(c=>`<button data-c="${c}" aria-label="Colour ${c}" aria-pressed="${curC&&curC.toLowerCase()===c.toLowerCase()}" style="--c:${c}"></button>`).join('')+`<label class="custom" title="Pick any colour"><input type="color" id="mkCustom" value="${/^#[0-9a-f]{6}$/i.test(curC||'')?curC:'#2457F5'}" aria-label="Custom colour"></label>`;
  const hints={select:'Tap a mark to select it. Drag to move. Drag the round handle to resize.',pen:'Draw on the page.',hl:'Drag over text to highlight it.',text:'Tap the page where the text should go.',erase:'Drag a box over what you want to cover up.',delete:'Tap a mark to delete it.'};
  let html='';
  if(a&&a.t==='text'){
    html=`<div class="tp"><textarea id="tpText" rows="2" aria-label="Text">${esc(a.s)}</textarea>
     <div class="row"><select id="tpFont" aria-label="Font">${FONT_NAMES.map(([k,l])=>`<option value="${k}"${a.f===k?' selected':''}>${l}</option>`).join('')}</select>
      <label class="rg">Size<input type="range" id="tpSize" min="12" max="120" value="${Math.round(a.fs*1000)}"></label></div>
     <div class="row"><div class="seg fm"><button data-fm="b" aria-pressed="${!!a.b}" aria-label="Bold"><b>B</b></button><button data-fm="i" aria-pressed="${!!a.i}" aria-label="Italic"><i>I</i></button><button data-fm="u" aria-pressed="${!!a.u}" aria-label="Underline"><u>U</u></button></div>
      <div class="seg fm">${[['left','⇤'],['center','↔'],['right','⇥']].map(([k,s])=>`<button data-al="${k}" aria-pressed="${a.al===k}" aria-label="Align ${k}">${s}</button>`).join('')}</div>
      <button class="btn sm danger" id="tpDel">🗑️ Delete</button></div>
     <div class="sw" id="mkSw">${sw}</div></div>`;
  }else if(a){
    html=`<div class="tp"><div class="row"><span class="note grow">${a.t==='sig'?'Signature':a.t==='box'?'Cover-up':a.t==='hl'?'Highlight':'Pen mark'} selected</span><button class="btn sm danger" id="tpDel">🗑️ Delete</button></div>${a.t!=='sig'?`<div class="sw" id="mkSw">${sw}</div>`:''}</div>`;
  }else{
    const extra=ED.tool==='pen'?`<div class="seg" id="mkW">${[['Thin',.003],['Medium',.006],['Thick',.012]].map(([l,v])=>`<button data-w="${v}" aria-pressed="${ED.width===v}">${l}</button>`).join('')}</div>`:ED.tool==='erase'?`<div class="seg" id="mkF"><button data-f="auto" aria-pressed="${ED.fill==='auto'}">Match paper</button></div>`:'';
    html=`<div class="tp"><div class="note">${hints[ED.tool]}</div>${ED.tool==='delete'?'':`${extra}<div class="sw" id="mkSw">${sw}</div>`}</div>`;
  }
  P.innerHTML=html;
  const swEl=$('#mkSw',P);if(swEl)swEl.onclick=e=>{const b=e.target.closest('button[data-c]');if(b)setColor(b.dataset.c)};
  const cu=$('#mkCustom',P);if(cu)cu.onchange=e=>setColor(e.target.value);
  const w=$('#mkW',P);if(w)w.onclick=e=>{const b=e.target.closest('button');if(b){ED.width=+b.dataset.w;chrome()}};
  const fl=$('#mkF',P);if(fl)fl.onclick=()=>{ED.fill='auto';chrome()};
  const dl=$('#tpDel',P);if(dl)dl.onclick=delSel;
  if(a&&a.t==='text'){
    const ta=$('#tpText',P);
    ta.onfocus=()=>{ED.tUndo=false};
    ta.oninput=()=>{if(!ED.tUndo){pushUndo();ED.tUndo=true}a.s=ta.value||' ';changed();paint()};
    $('#tpFont',P).onchange=e=>{pushUndo();a.f=e.target.value;changed();paint()};
    $('#tpSize',P).oninput=e=>{a.fs=e.target.value/1000;changed();paint()};
    $('#tpSize',P).onpointerdown=()=>pushUndo();
    P.querySelectorAll('[data-fm]').forEach(b=>b.onclick=()=>{pushUndo();const k=b.dataset.fm;a[k]=a[k]?0:1;changed();chrome();paint()});
    P.querySelectorAll('[data-al]').forEach(b=>b.onclick=()=>{pushUndo();a.al=b.dataset.al;if(!a.w&&a.al!=='left'){a.w=Math.max(.2,textLayout(a,srcDims()[0]).w/srcDims()[0])}changed();chrome();paint()});
  }
}
async function flatten(){
  const rec=ED.rec;ED.busy=true;
  const c=await renderPage(rec,0,true,'none'); // everything except the colour filter
  c.getContext('2d');rec.blob=await toBlob(c,'image/jpeg',.93);rec.rot=0;rec.w=c.width;rec.h=c.height;rec.ann=[];rec.ocr=null;ED.undo=[];ED.sel=null;
  await DB.put('pages',rec);ED.busy=false;
}
function placeCrop(){const r=ED.cropEl,c=ED.crop;r.style.left=c.x*100+'%';r.style.top=c.y*100+'%';r.style.width=c.w*100+'%';r.style.height=c.h*100+'%'}
function wireCrop(r,box){
  let drag=null;
  const down=e=>{const h=e.target.dataset.h||'move',b=box.getBoundingClientRect();drag={h,x:e.clientX,y:e.clientY,c:{...ED.crop},w:b.width,hh:b.height};e.target.setPointerCapture(e.pointerId);e.preventDefault()};
  const move=e=>{
    if(!drag)return;const dx=(e.clientX-drag.x)/drag.w,dy=(e.clientY-drag.y)/drag.hh,o=drag.c,min=.08;let {x,y,w,h}=o;
    if(drag.h==='move'){x=Math.min(1-w,Math.max(0,o.x+dx));y=Math.min(1-h,Math.max(0,o.y+dy))}
    else{
      if(drag.h.includes('w')){const nx=Math.min(o.x+o.w-min,Math.max(0,o.x+dx));w=o.w+(o.x-nx);x=nx}
      if(drag.h.includes('e'))w=Math.min(1-o.x,Math.max(min,o.w+dx));
      if(drag.h.includes('n')){const ny=Math.min(o.y+o.h-min,Math.max(0,o.y+dy));h=o.h+(o.y-ny);y=ny}
      if(drag.h.includes('s'))h=Math.min(1-o.y,Math.max(min,o.h+dy));
    }
    ED.crop={x,y,w,h};placeCrop();
  };
  const up=()=>{drag=null};
  r.addEventListener('pointerdown',down);r.addEventListener('pointermove',move);r.addEventListener('pointerup',up);r.addEventListener('pointercancel',up);
}
async function applyCrop(){
  const rec=ED.rec,k=ED.crop;ED.busy=true;
  const full=await renderPage(rec,0,true,'none');
  const sx=Math.round(k.x*full.width),sy=Math.round(k.y*full.height),sw=Math.max(1,Math.round(k.w*full.width)),sh=Math.max(1,Math.round(k.h*full.height));
  const c=document.createElement('canvas');c.width=sw;c.height=sh;c.getContext('2d').drawImage(full,sx,sy,sw,sh,0,0,sw,sh);
  rec.blob=await toBlob(c,'image/jpeg',.93);rec.rot=0;rec.w=sw;rec.h=sh;rec.ann=[];rec.ocr=null;
  ED.crop=null;ED.busy=false;await DB.put('pages',rec);await refreshThumb(rec);renderAll();await drawEditor();
}
async function closeEditor(silent){
  if(!ED)return;const {rec,root,dirty}=ED;clearTimeout(ED.sv);
  root.remove();ED=null;
  if(dirty){await DB.put('pages',rec);try{await refreshThumb(rec)}catch(e){}renderAll()}
}

/* ---------- prepare: batch tools for a whole document ---------- */
function openPrepare(){
  const list=pageRecs();
  if(!list.length){toast('Add a page first.');return}
  const sc=document.createElement('div');sc.className='scrim';
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Prepare document"><div class="hd"><h2>📑 Prepare ${list.length} ${list.length===1?'page':'pages'}</h2><button class="btn sm" id="pvClose" aria-label="Close">${ic('close')}</button></div>
   <div class="bd">
    <div class="row"><label class="f grow">Rotate<select id="pvRot"><option value="0">Leave as is</option><option value="90">90° right</option><option value="180">180°</option><option value="270">90° left</option></select></label>
     <label class="f grow">Colour<select id="pvFilter"><option value="keep">Leave as is</option><option value="none">Original</option><option value="doc">Auto (clean paper)</option><option value="gray">Gray</option><option value="bw">Black and white</option></select></label></div>
    <div class="row"><label class="f grow">Page numbers<select id="pvPn"><option value="">None</option><option value="n">1</option><option value="p">Page 1</option><option value="pn">Page 1 of ${list.length}</option><option value="sl">1 / ${list.length}</option></select></label>
     <label class="f grow">Position<select id="pvPos"><option value="bc">Bottom centre</option><option value="br">Bottom right</option><option value="bl">Bottom left</option><option value="tc">Top centre</option><option value="tr">Top right</option><option value="tl">Top left</option></select></label></div>
    <label class="f">Start numbering at<input type="text" inputmode="numeric" id="pvStart" value="1"></label>
    <label class="f">Header text<input type="text" id="pvHdr" placeholder="Shown at the top of every page"></label>
    <label class="f">Footer text<input type="text" id="pvFtr" placeholder="Shown at the bottom of every page"></label>
    <label class="f">Watermark<input type="text" id="pvWm" placeholder="For example CONFIDENTIAL or COPY"></label>
    <label class="check"><input type="checkbox" id="pvDate"><span>Stamp today's date (${new Date().toLocaleDateString()})</span></label>
    <p class="note" style="margin:0">Numbers, header, footer, watermark and date become marks you can still move or delete. Run this again after reordering pages to renumber.</p>
   </div><div class="ft"><button class="btn primary" id="pvGo">${ic('check')} Apply</button><button class="btn danger" id="pvClean">Remove stamps</button></div></div>`;
  document.body.appendChild(sc);
  $('#pvClose',sc).onclick=()=>sc.remove();
  const AUTO=['pn','hdr','ftr','wm','date'];
  const place=(rec,a,cu,cv)=>{ // put an upright text mark so its centre sits at display position (cu,cv)
    const rot=rec.rot||0,sw=rec.w,sh=rec.h,L=textLayout(a,sw),[x,y]=rot===0?[cu,cv]:rot===90?[cv,1-cu]:rot===180?[1-cu,1-cv]:[1-cv,cu];
    a.x=x-L.w/sw/2;a.y=y-L.h/sh/2;a.rot=a.rot0!=null?((a.rot0-rot)%360+360)%360:((-rot)%360+360)%360;delete a.rot0;
  };
  const make=(rec,auto,s,pos,o={})=>{
    const rot=rec.rot||0,swap=rot%180!==0,dw=swap?rec.h:rec.w,dh=swap?rec.w:rec.h,fsd=o.fs||.022;
    const a={id:uid(),t:'text',auto,s,fs:fsd*dw/rec.w,c:o.c||'#111A26',b:0,i:0,u:0,al:'left',f:'sans',w:0,op:o.op};
    if(o.rot0!=null)a.rot0=o.rot0;
    const L=textLayout(a,rec.w),m=.045,tw_=L.w/dw,th_=L.h/dh;
    let cu=.5,cv=.5;
    if(pos){cu=pos[1]==='l'?m+tw_/2:pos[1]==='r'?1-m-tw_/2:.5;cv=pos[0]==='t'?m*.8+th_/2:1-m*.8-th_/2}
    place(rec,a,cu,cv);return a;
  };
  $('#pvGo',sc).onclick=async()=>{
    const rotD=+$('#pvRot',sc).value,flt=$('#pvFilter',sc).value,pnf=$('#pvPn',sc).value,pos=$('#pvPos',sc).value,start=parseInt($('#pvStart',sc).value,10)||1;
    const hdr=$('#pvHdr',sc).value.trim(),ftr=$('#pvFtr',sc).value.trim(),wm=$('#pvWm',sc).value.trim(),date=$('#pvDate',sc).checked;
    const dstr=new Date().toLocaleDateString();
    for(let i=0;i<list.length;i++){
      const rec=list[i];rec.ann=(rec.ann||[]).filter(a=>!AUTO.includes(a.auto));
      if(rotD){rec.rot=((rec.rot||0)+rotD)%360;rec.ocr=null}
      if(flt!=='keep')rec.filter=flt;
      const n=start+i,tot=start+list.length-1;
      if(pnf)rec.ann.push(make(rec,'pn',{n:String(n),p:'Page '+n,pn:`Page ${n} of ${tot}`,sl:`${n} / ${tot}`}[pnf],pos));
      if(hdr)rec.ann.push(make(rec,'hdr',hdr,'tc',{fs:.026}));
      if(ftr)rec.ann.push(make(rec,'ftr',ftr,pnf&&pos==='bc'?'bl':'bc',{fs:.022}));
      if(date)rec.ann.push(make(rec,'date',dstr,'br',{fs:.02,c:'#586577'}));
      if(wm)rec.ann.push(make(rec,'wm',wm,null,{fs:.11,c:'#8A94A3',op:.22,rot0:-35}));
      await DB.put('pages',rec);await refreshThumb(rec);
    }
    sc.remove();renderAll();toast('Prepared '+list.length+(list.length===1?' page':' pages'));
  };
  $('#pvClean',sc).onclick=async()=>{
    for(const rec of list){rec.ann=(rec.ann||[]).filter(a=>!AUTO.includes(a.auto));await DB.put('pages',rec);await refreshThumb(rec)}
    sc.remove();renderAll();toast('Stamps removed');
  };
}

/* ---------- QR code and barcode reader ---------- */
const QR={stream:null,timer:null,last:'',lastT:0,bd:null,noBd:false,paused:false,cur:null};
S.qr=[];
let jsqrP=null;
function loadJsQr(){
  if(window.jsQR)return Promise.resolve(window.jsQR);
  if(jsqrP)return jsqrP;
  jsqrP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';s.onload=()=>res(window.jsQR);s.onerror=()=>{jsqrP=null;rej(new Error('offline'))};document.head.appendChild(s)});
  return jsqrP;
}
async function decodeCodes(c){
  if(window.BarcodeDetector&&!QR.noBd){
    try{
      if(!QR.bd){
        let f=['qr_code'];
        try{const sf=await BarcodeDetector.getSupportedFormats();f=['qr_code','ean_13','ean_8','upc_a','upc_e','code_128','code_39','data_matrix','pdf417','aztec'].filter(x=>sf.includes(x));if(!f.length)f=['qr_code']}catch(e){}
        QR.bd=new BarcodeDetector({formats:f});
      }
      const r=await QR.bd.detect(c);
      return r.map(x=>x.rawValue).filter(Boolean);
    }catch(e){QR.noBd=true}
  }
  try{
    const js=await loadJsQr(),d=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height);
    const r=js(d.data,d.width,d.height,{inversionAttempts:'attemptBoth'});
    if(r&&r.data)return [r.data];
  }catch(e){}
  return [];
}
function qrFail(text){
  const m=$('#qrMsg');m.hidden=false;
  m.innerHTML=`<span style="font-size:34px">📲</span><div>${esc(text)}</div><div class="row" style="justify-content:center"><button class="btn primary sm" id="qrFromImg">Read from an image</button><button class="btn sm" id="qrRetry">Try camera again</button></div>`;
  $('#qrFromImg').onclick=()=>$('#qrFile').click();$('#qrRetry').onclick=()=>{stopQr();startQr()};
}
async function startQr(){
  if(QR.stream||QR.starting)return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){qrFail('This browser view cannot open the camera. You can still read a QR code from a saved picture.');return}
  QR.starting=true;
  try{
    const st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
    if(S.view!=='qr'){st.getTracks().forEach(t=>t.stop());return}
    QR.stream=st;const v=$('#qrVid');v.srcObject=st;await v.play().catch(()=>{});$('#qrMsg').hidden=true;QR.paused=false;qrLoop();
  }catch(e){qrFail(e&&e.name==='NotAllowedError'?'Camera permission was blocked. Allow it in your browser settings, or read a QR code from a picture.':'No camera could be opened here. You can read a QR code from a picture instead.')}
  finally{QR.starting=false}
}
function stopQr(){clearTimeout(QR.timer);if(QR.stream){QR.stream.getTracks().forEach(t=>t.stop());QR.stream=null}const v=$('#qrVid');if(v)v.srcObject=null}
async function qrLoop(){
  if(!QR.stream)return;
  const v=$('#qrVid');
  if(!QR.paused&&v.videoWidth){
    const k=Math.min(1,800/Math.max(v.videoWidth,v.videoHeight)),c=QR.cv||(QR.cv=document.createElement('canvas'));
    c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);
    c.getContext('2d',{willReadFrequently:true}).drawImage(v,0,0,c.width,c.height);
    try{const r=await decodeCodes(c);if(r.length&&!(r[0]===QR.last&&Date.now()-QR.lastT<2500)){QR.last=r[0];QR.lastT=Date.now();onQr(r[0],true)}}catch(e){}
  }
  QR.timer=setTimeout(qrLoop,170);
}
async function readQrFiles(files){
  let found=0;
  for(const f of files){
    try{
      const bm=await loadBitmap(f),k=Math.min(1,1600/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
      c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);
      const r=await decodeCodes(c);if(r.length){onQr(r[0],false);found++}
    }catch(e){}
  }
  if(!found)toast('No QR code was found in that picture. Try a sharper, closer one.');
}
// work out what the code holds
function parseQr(raw){
  const t=String(raw).trim(),L=t.toLowerCase(),out={type:'Text',fields:[],link:null,secret:false};
  const unesc=s=>s.replace(/\\([\\;,:"])/g,'$1');
  if(/^https?:\/\/\S+$/i.test(t)){
    out.type='Link';
    try{const u=new URL(t);if(/^https?:$/.test(u.protocol)){out.link=u.href;out.fields.push(['Website',u.hostname])}}catch(e){}
  }else if(/^wifi:/i.test(t)){
    out.type='Wi-Fi';const get=k=>{const m=new RegExp('(?:^|;)'+k+':((?:\\\\.|[^;])*)','i').exec(t.replace(/^wifi:/i,''));return m?unesc(m[1]):''};
    out.fields.push(['Network',get('S')],['Password',get('P')||'(none)'],['Security',get('T')||'Open']);out.copy=get('P');out.copyLabel='Copy password';
  }else if(/^mailto:/i.test(t)){
    out.type='Email';try{const u=new URL(t);out.fields.push(['To',decodeURIComponent(u.pathname)]);const s=u.searchParams.get('subject');if(s)out.fields.push(['Subject',s])}catch(e){}
    if(/^mailto:[^\s]+$/i.test(t))out.href=t;
  }else if(/^tel:/i.test(t)){out.type='Phone';out.fields.push(['Number',t.slice(4)]);if(/^tel:[+\d\s()-]+$/i.test(t))out.href=t.replace(/\s/g,'')}
  else if(/^(smsto?|mmsto?):/i.test(t)){out.type='Message';const p=t.split(':');out.fields.push(['To',p[1]||''],['Text',p.slice(2).join(':')])}
  else if(/^geo:/i.test(t)){
    out.type='Location';const m=/^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i.exec(t);
    if(m){out.fields.push(['Latitude',m[1]],['Longitude',m[2]]);out.link=`https://www.openstreetmap.org/?mlat=${m[1]}&mlon=${m[2]}#map=16/${m[1]}/${m[2]}`}
  }else if(/^begin:vcard/i.test(t)){
    out.type='Contact';const g=k=>{const m=new RegExp('^'+k+'[^:\\n]*:(.*)$','im').exec(t);return m?m[1].trim():''};
    [['Name','FN'],['Organisation','ORG'],['Phone','TEL'],['Email','EMAIL'],['Website','URL']].forEach(([l,k])=>{const v=g(k);if(v)out.fields.push([l,v])});
    const tel=g('TEL');if(tel){out.copy=tel;out.copyLabel='Copy number'}
  }else if(/^begin:vevent/i.test(t)){
    out.type='Event';const g=k=>{const m=new RegExp('^'+k+'[^:\\n]*:(.*)$','im').exec(t);return m?m[1].trim():''};
    [['Title','SUMMARY'],['Starts','DTSTART'],['Ends','DTEND'],['Place','LOCATION']].forEach(([l,k])=>{const v=g(k);if(v)out.fields.push([l,v])});
  }else if(/^otpauth:/i.test(t)){out.type='One-time code';out.secret=true;out.fields.push(['Warning','This holds a secret key for logging in. Do not share it.'])}
  else if(/^upi:/i.test(t)||/^(bitcoin|ethereum):/i.test(t)){out.type='Payment';out.fields.push(['Warning','Check the details carefully before paying anyone.'])}
  else if(/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t)&&!/\s/.test(t)){out.type='Link';try{const u=new URL('https://'+t);out.link=u.href;out.fields.push(['Website',u.hostname])}catch(e){}}
  else if(/^[A-Za-z0-9]{8,14}$/.test(t)&&/^\d+$/.test(t)){out.type='Barcode number'}
  return out;
}
function onQr(raw,live){
  if(navigator.vibrate)try{navigator.vibrate(30)}catch(e){}
  const rec={id:uid(),t:Date.now(),text:raw};
  const prev=S.qr[0];if(!prev||prev.text!==raw||rec.t-prev.t>4000){S.qr.unshift(rec);DB.put('qr',rec)}
  QR.cur=S.qr[0];if(live)QR.paused=true;
  renderQr();$('#qrResult').scrollIntoView&&$('#qrResult').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function qrResultHtml(rec){
  const p=parseQr(rec.text);
  return `<div class="panel" id="qrCard"><div class="row"><span class="pill">${esc(p.type)}</span><span class="grow"></span><span class="note">${fmtDate(rec.t)}</span></div>
   <div class="qrtext">${esc(rec.text)}</div>
   ${p.fields.length?`<div class="kv">${p.fields.map(([k,v])=>`<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div>`:''}
   <div class="row">
    ${p.link?`<a class="btn primary" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">${ic('open')} Open link</a>`:''}
    ${p.href?`<a class="btn primary" href="${esc(p.href)}">${ic('open')} Open</a>`:''}
    <button class="btn" data-q="copy">Copy</button>
    ${p.copy?`<button class="btn" data-q="copy2">${esc(p.copyLabel)}</button>`:''}
    <button class="btn" data-q="share">${ic('share')} Share</button>
    <button class="btn" data-q="save">🗄️ Save as text</button>
    <button class="btn" data-q="page">📝 Add to a page</button>
    <button class="btn danger" data-q="del">🗑️ Delete</button>
   </div>
   ${p.link?`<p class="note" style="margin:0">Opens ${esc(new URL(p.link).hostname)}. Only open links from sources you trust.</p>`:''}
   ${QR.stream&&QR.paused?`<button class="btn primary" id="qrAgain">${ic('camera')} Scan next code</button>`:''}</div>`;
}
function renderQr(){
  const r=$('#qrResult');
  r.innerHTML=QR.cur&&S.qr.includes(QR.cur)?qrResultHtml(QR.cur):'';
  $('#qrList').innerHTML=S.qr.map(q=>{const p=parseQr(q.text);return `<div class="item" data-id="${q.id}"><div class="ft" style="font-size:20px">${{Link:'🔗','Wi-Fi':'📶',Email:'📧',Phone:'📞',Contact:'📇',Message:'💬',Location:'📍',Event:'🗓️'}[p.type]||'📃'}</div><div class="meta"><div class="nm">${esc(q.text.split('\n')[0])}</div><div class="sub">${esc(p.type)} · ${fmtDate(q.t)}</div></div><div class="acts"><button data-a="view" aria-label="Show">📖</button><button class="d" data-a="del" aria-label="Delete">🗑️</button></div></div>`}).join('');
  $('#qrHistHead').hidden=!S.qr.length;
}
async function qrAction(a){
  const rec=QR.cur;if(!rec)return;
  if(a==='copy'||a==='copy2'){
    const p=parseQr(rec.text),txt=a==='copy2'?p.copy:rec.text;
    try{await navigator.clipboard.writeText(txt);toast('Copied')}catch(e){toast('Press and hold the text to copy it.')}
  }else if(a==='share'){
    try{if(navigator.share)await navigator.share({text:rec.text});else toast('Sharing is not available here. Use Copy.')}catch(e){}
  }else if(a==='save'){
    const items=[{name:'QR '+stamp()+'.txt',blob:new Blob([rec.text+'\n'],{type:'text/plain;charset=utf-8'})}];
    await saveToFiles(items);toast('Saved under Files');
  }else if(a==='page'){
    // render the text onto a fresh page so it can be edited, exported or printed
    const pages=layoutToCanvases(layoutBlocks([{t:'h',l:2,x:parseQr(rec.text).type},{t:'p',x:rec.text}]),595.28,841.89);
    await addPage(await toBlob(pages[0],'image/jpeg',.92));renderAll();toast('Added to Pages');
  }else if(a==='del')deleteQr(rec.id);
}
async function deleteQr(id){
  const q=S.qr.find(x=>x.id===id);if(!q)return;
  S.qr=S.qr.filter(x=>x.id!==id);await DB.del('qr',id);if(QR.cur===q)QR.cur=null;renderQr();
  toast('Deleted',async()=>{S.qr.push(q);S.qr.sort((a,b)=>b.t-a.t);await DB.put('qr',q);renderQr()});
}
function wireQr(){
  $('#qrImport').innerHTML='📲 Read from a picture';
  $('#qrImport').onclick=()=>$('#qrFile').click();
  $('#qrFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';await readQrFiles(fs)};
  $('#qrResult').onclick=e=>{
    const b=e.target.closest('[data-q]');if(b)return qrAction(b.dataset.q);
    if(e.target.closest('#qrAgain')){QR.paused=false;QR.last='';QR.cur=null;renderQr()}
  };
  $('#qrList').onclick=e=>{
    const b=e.target.closest('button[data-a]');if(!b)return;const id=b.closest('.item').dataset.id;
    if(b.dataset.a==='del')deleteQr(id);else{QR.cur=S.qr.find(x=>x.id===id);renderQr();$('#qrResult').scrollIntoView&&$('#qrResult').scrollIntoView({block:'nearest',behavior:'smooth'})}
  };
}

