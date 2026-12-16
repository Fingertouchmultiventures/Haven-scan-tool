/* ---------- panorama ---------- */
const PN={mode:'photo',run:false,keys:[],pend:[],loop:0,ref:null,o:{x:0,y:0},pos:{x:0,y:0},bad:0,t0:0,tc:null};
const PN_TW=96,PN_MAXKEYS=22,PN_STEP=.33;
function pnGray(src,w,h){
  const c=PN.tc||(PN.tc=document.createElement('canvas'));
  c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(src,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,g=new Uint8Array(w*h);
  for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=(d[i]*77+d[i+1]*151+d[i+2]*28)>>8;
  return {w,h,g};
}
// Find o so that B(q) is about A(q+o): where the new picture sits against the older one.
function pnMatch(A,B,gx,gy,rx,ry,step,minFrac){
  const w=A.w,h=A.h,ag=A.g,bg=B.g;let best=Infinity,bx=gx,by=gy;
  for(let oy=gy-ry;oy<=gy+ry;oy++){
    const y0=Math.max(0,-oy),y1=Math.min(h,h-oy);if(y1-y0<h*minFrac)continue;
    for(let ox=gx-rx;ox<=gx+rx;ox++){
      const x0=Math.max(0,-ox),x1=Math.min(w,w-ox);if(x1-x0<w*minFrac)continue;
      let s=0,n=0;
      for(let y=y0;y<y1;y+=step){const rb=y*w,ra=(y+oy)*w+ox;for(let x=x0;x<x1;x+=step){const d=bg[rb+x]-ag[ra+x];s+=d*d;n++}}
      s/=n;if(s<best){best=s;bx=ox;by=oy}
    }
  }
  const x0=Math.max(0,-bx),x1=Math.min(w,w-bx),y0=Math.max(0,-by),y1=Math.min(h,h-by);
  let m=0,n=0;
  for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){m+=bg[y*w+x];n++}
  if(!n||!isFinite(best))return {x:bx,y:by,err:Infinity,v:0,conf:Infinity};
  m/=n;let v=0;
  for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){const d=bg[y*w+x]-m;v+=d*d}
  v/=n;
  return {x:bx,y:by,err:best,v,conf:best/(v+1)};
}
const pnGood=r=>r.conf<=.7&&r.v>=25;
function pnHud(msg){const m=$('#pnMsg');if(m)m.textContent=msg}
function setCamMode(m){
  PN.mode=m;
  [...$('#camMode').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  $('#finder').classList.toggle('pano',m==='pano');
  $('#pnHint').hidden=m!=='pano';
  $('#btnShutter').setAttribute('aria-label',m==='pano'?'Start panorama':'Take picture');
}
function panoUi(running){
  $('#btnShutter').classList.toggle('rec',running);
  $('#btnShutter').setAttribute('aria-label',running?'Finish panorama':'Start panorama');
  $('#pnHud').hidden=!running;
  [...$('#camMode').children].forEach(b=>b.disabled=running);
  $('#btnFlip').disabled=running;$('#btnImport').disabled=running;
}
function panoToggle(){
  if(PN.run)return panoFinish();
  if(!S.stream||!vid.videoWidth){toast('Panorama needs the live camera. Open the installed app to use it.');return}
  PN.run=true;PN.keys=[];PN.pend=[];PN.ref=null;PN.o={x:0,y:0};PN.pos={x:0,y:0};PN.bad=0;PN.t0=Date.now();
  panoUi(true);pnHud('Hold steady for a moment, then move slowly.');pnDraw();
  clearTimeout(PN.loop);panoTick();
}
function panoCancel(silent){
  if(!PN.run&&!PN.stitching)return;
  PN.run=false;PN.cancelled=true;clearTimeout(PN.loop);PN.keys=[];PN.pend=[];panoUi(false);
  if(!silent)toast('Panorama cancelled');
}
function panoTick(){
  if(!PN.run)return;
  const v=vid;
  if(v.videoWidth){
    const th=Math.round(PN_TW*v.videoHeight/v.videoWidth),B=pnGray(v,PN_TW,th);
    if(!PN.ref)panoKey(B,{x:0,y:0});
    else{
      let r=pnMatch(PN.ref,B,PN.o.x,PN.o.y,14,14,2,.4);
      if(!pnGood(r)){const r2=pnMatch(PN.ref,B,0,0,Math.round(PN_TW*.5),Math.round(th*.25),2,.35);if(r2.conf<r.conf)r=r2}
      if(pnGood(r)){
        PN.o={x:r.x,y:r.y};PN.bad=0;
        const p=Math.max(Math.abs(r.x)/PN_TW,Math.abs(r.y)/th);
        if(p>=PN_STEP)panoKey(B,{x:r.x,y:r.y});
        else if(PN.keys.length<2&&p<.04)pnHud('Now move the phone slowly in one direction.');
      }else{PN.bad++;if(PN.bad>6)pnHud('Slow down and aim at something with detail.')}
    }
  }
  if(PN.keys.length>=PN_MAXKEYS||Date.now()-PN.t0>70000){panoFinish();return}
  PN.loop=setTimeout(panoTick,110);
}
function panoKey(B,o){
  const v=vid,k=Math.min(1,1600/Math.max(v.videoWidth,v.videoHeight));
  const c=document.createElement('canvas');c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);
  c.getContext('2d').drawImage(v,0,0,c.width,c.height);
  const pv=document.createElement('canvas');pv.width=B.w;pv.height=B.h;pv.getContext('2d').drawImage(v,0,0,B.w,B.h);
  const key={gx:o.x*c.width/PN_TW,gy:o.y*c.width/PN_TW,pv};
  if(PN.keys.length){PN.pos={x:PN.pos.x+o.x,y:PN.pos.y+o.y}}
  key.pos={...PN.pos};
  PN.keys.push(key);PN.ref=B;PN.o={x:0,y:0};
  PN.pend.push(toBlob(c,'image/jpeg',.9).then(b=>{key.blob=b}));
  if(navigator.vibrate)try{navigator.vibrate(10)}catch(e){}
  const f=$('#flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');
  if(PN.keys.length>1)pnHud(PN.keys.length+' pictures so far. Keep moving, or tap the red button to finish.');
  pnDraw();
}
function pnDraw(){
  const cv=$('#pnMini');if(!cv)return;const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);
  if(!PN.keys.length)return;
  const th=PN.keys[0].pv.height;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  PN.keys.forEach(k=>{x0=Math.min(x0,k.pos.x);y0=Math.min(y0,k.pos.y);x1=Math.max(x1,k.pos.x+PN_TW);y1=Math.max(y1,k.pos.y+th)});
  const sc=Math.min(cv.width/(x1-x0),cv.height/(y1-y0)),ox=(cv.width-(x1-x0)*sc)/2,oy=(cv.height-(y1-y0)*sc)/2;
  PN.keys.forEach(k=>x.drawImage(k.pv,ox+(k.pos.x-x0)*sc,oy+(k.pos.y-y0)*sc,PN_TW*sc,th*sc));
  x.strokeStyle='#fff';x.lineWidth=1;PN.keys.forEach(k=>x.strokeRect(ox+(k.pos.x-x0)*sc+.5,oy+(k.pos.y-y0)*sc+.5,PN_TW*sc,th*sc));
}
async function panoFinish(){
  if(!PN.run)return;
  PN.run=false;clearTimeout(PN.loop);PN.cancelled=false;
  const n=PN.keys.length;
  if(n<2){panoUi(false);PN.keys=[];toast('Move the phone while recording, so there is something to join.');return}
  PN.stitching=true;pnHud('Joining '+n+' pictures…');
  try{
    await Promise.all(PN.pend);
    const cv=await stitchKeys(PN.keys,i=>pnHud('Joining pictures '+i+' of '+n+'…'));
    if(PN.cancelled)return;
    const blob=await toBlob(cv,'image/jpeg',.92);
    const rec=await addPage(blob,{recent:true});S.justAdded=rec.id;renderAll();
    toast('Panorama added to Pages');
  }catch(e){console.error(e);toast('The panorama could not be joined. Try a slower, steadier sweep.')}
  finally{PN.stitching=false;PN.keys=[];PN.pend=[];panoUi(false)}
}
function pnMeans(A,B,ox,oy){
  const w=A.w,x0=Math.max(0,-ox),x1=Math.min(w,w-ox),y0=Math.max(0,-oy),y1=Math.min(A.h,A.h-oy);
  let sa=0,sb=0,n=0;
  for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){sb+=B.g[y*w+x];sa+=A.g[(y+oy)*w+x+ox];n++}
  return n?[sa/n,sb/n]:[1,1];
}
// Join the saved pictures: refine each offset on bigger copies, then blend the seams.
async function stitchKeys(keys,onProg){
  const bms=[];
  for(const k of keys)bms.push(await loadBitmap(k.blob));
  const W=bms[0].width,H=bms[0].height,n=bms.length;
  const dim=(w)=>[w,Math.round(w*H/W)];
  const g1=[],g2=[];
  for(const b of bms){g1.push(pnGray(b,...dim(320)));g2.push(pnGray(b,...dim(960)))}
  const offs=[{x:0,y:0}],gains=[1];let G=1;
  for(let i=1;i<n;i++){
    if(onProg)onProg(i,n);
    await new Promise(r=>setTimeout(r,0));
    const gx=keys[i].gx,gy=keys[i].gy;
    const s1=320/W,s2=960/W;
    const r1=pnMatch(g1[i-1],g1[i],Math.round(gx*s1),Math.round(gy*s1),5,5,1,.3);
    const r2=pnMatch(g2[i-1],g2[i],r1.x*3,r1.y*3,3,3,2,.3);
    let o;
    if(r2.conf<.9&&isFinite(r2.conf))o={x:Math.round(r2.x/s2),y:Math.round(r2.y/s2)};
    else if(r1.conf<.9&&isFinite(r1.conf))o={x:Math.round(r1.x/s1),y:Math.round(r1.y/s1)};
    else o={x:Math.round(gx),y:Math.round(gy)};
    offs.push(o);
    const [ma,mb]=pnMeans(g1[i-1],g1[i],Math.round(o.x*s1),Math.round(o.y*s1));
    const r=Math.max(.85,Math.min(1.18,ma/Math.max(1,mb)));
    G=Math.max(.7,Math.min(1.4,G*r));gains.push(G);
  }
  const O=[{x:0,y:0}];
  for(let i=1;i<n;i++)O.push({x:O[i-1].x+offs[i].x,y:O[i-1].y+offs[i].y});
  let minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;
  O.forEach(p=>{minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x+W);maxY=Math.max(maxY,p.y+H)});
  const bw=maxX-minX,bh=maxY-minY,sc=Math.min(1,12000/Math.max(bw,bh),Math.sqrt(36e6/(bw*bh)));
  const pano=document.createElement('canvas');pano.width=Math.max(1,Math.round(bw*sc));pano.height=Math.max(1,Math.round(bh*sc));
  const px=pano.getContext('2d');px.imageSmoothingQuality='high';
  const tc=document.createElement('canvas');tc.width=W;tc.height=H;const tx=tc.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<n;i++){
    tx.globalCompositeOperation='source-over';tx.clearRect(0,0,W,H);tx.drawImage(bms[i],0,0);
    const gi=gains[i];
    if(Math.abs(gi-1)>.015){const id=tx.getImageData(0,0,W,H),d=id.data;for(let k=0;k<d.length;k+=4){d[k]=Math.min(255,d[k]*gi);d[k+1]=Math.min(255,d[k+1]*gi);d[k+2]=Math.min(255,d[k+2]*gi)}tx.putImageData(id,0,0)}
    if(i>0){
      const rel=offs[i],horiz=Math.abs(rel.x)/W>=Math.abs(rel.y)/H;
      const ov=horiz?W-Math.abs(rel.x):H-Math.abs(rel.y);
      if(ov>8){
        let gr;
        if(horiz)gr=rel.x>0?tx.createLinearGradient(0,0,ov,0):tx.createLinearGradient(W,0,W-ov,0);
        else gr=rel.y>0?tx.createLinearGradient(0,0,0,ov):tx.createLinearGradient(0,H,0,H-ov);
        gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.4,'rgba(0,0,0,0)');gr.addColorStop(.6,'rgba(0,0,0,1)');gr.addColorStop(1,'rgba(0,0,0,1)');
        tx.globalCompositeOperation='destination-in';tx.fillStyle=gr;tx.fillRect(0,0,W,H);tx.globalCompositeOperation='source-over';
      }
    }
    px.drawImage(tc,(O[i].x-minX)*sc,(O[i].y-minY)*sc,W*sc,H*sc);
  }
  // trim to the area every picture covers across the sweep, so there are no empty edges
  const spanX=Math.max(...O.map(p=>p.x))-Math.min(...O.map(p=>p.x)),spanY=Math.max(...O.map(p=>p.y))-Math.min(...O.map(p=>p.y));
  let cx0=minX,cy0=minY,cx1=maxX,cy1=maxY;
  if(spanX>=spanY){cy0=Math.max(...O.map(p=>p.y));cy1=Math.min(...O.map(p=>p.y+H))}
  else{cx0=Math.max(...O.map(p=>p.x));cx1=Math.min(...O.map(p=>p.x+W))}
  if(cx1-cx0<W*.3||cy1-cy0<H*.3){cx0=minX;cy0=minY;cx1=maxX;cy1=maxY}
  const out=document.createElement('canvas');out.width=Math.max(1,Math.round((cx1-cx0)*sc));out.height=Math.max(1,Math.round((cy1-cy0)*sc));
  out.getContext('2d').drawImage(pano,Math.round((cx0-minX)*sc),Math.round((cy0-minY)*sc),out.width,out.height,0,0,out.width,out.height);
  return out;
}

