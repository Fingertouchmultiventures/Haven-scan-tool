/* ---------- auto enhance: levels, white balance, exposure, contrast, colour, sharpness ---------- */
S.autoEnh=true;try{S.autoEnh=localStorage.getItem('haven.auto')!=='0'}catch(e){}
const clamp01=v=>v<0?0:v>1?1:v;
// Look at the picture once and work out a gentle correction for it.
function enhAnalyse(src){
  const sw=src.width,sh=src.height,k=Math.min(1,240/Math.max(sw,sh)),w=Math.max(8,Math.round(sw*k)),h=Math.max(8,Math.round(sh*k));
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(src,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,n=w*h;
  const HC=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)],HL=new Uint32Array(256),pw=[0,0,0];
  let bright=0,lowSat=0;
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2];HC[0][r]++;HC[1][g]++;HC[2][b]++;
    const l=(r*77+g*151+b*28)>>8;HL[l]++;
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b);
    if(l>150)bright++;if(mx-mn<.18*mx)lowSat++;
    pw[0]+=Math.pow(r/255,6);pw[1]+=Math.pow(g/255,6);pw[2]+=Math.pow(b/255,6);
  }
  const pct=(hh,q)=>{const t=n*q;let a=0;for(let i=0;i<256;i++){a+=hh[i];if(a>=t)return i}return 255};
  const doc=bright/n>.45&&lowSat/n>.55;
  let gain,lo,hi,gamma=1;
  if(doc){
    // a page of paper: make the paper neutral white and the ink dark
    const paper=[0,1,2].map(ch=>Math.max(120,pct(HC[ch],.92)));
    const pm=(paper[0]+paper[1]+paper[2])/3;
    gain=paper.map(p=>Math.max(.8,Math.min(1.3,pm/p)));
    const ag=(gain[0]+gain[1]+gain[2])/3;
    lo=Math.min(.3,pct(HL,.01)/255*ag);hi=Math.max(.6,pct(HL,.9)/255*ag*.985);
  }else{
    const m=pw.map(v=>Math.pow(v/n,1/6)),mm=(m[0]+m[1]+m[2])/3;
    gain=m.map(v=>{const g=Math.max(.8,Math.min(1.25,mm/Math.max(.01,v)));return 1+(g-1)*.75});
    const ag=(gain[0]+gain[1]+gain[2])/3;
    lo=Math.min(.22,pct(HL,.005)/255*ag);hi=Math.max(.78,pct(HL,.995)/255*ag);
    if(hi-lo<.5){const mid=(hi+lo)/2;lo=mid-.25;hi=mid+.25}
    // exposure: nudge the middle tones toward a natural brightness, never past it
    let mean=0;for(let i=0;i<256;i++)mean+=HL[i]*clamp01((i/255*ag-lo)/(hi-lo));
    mean=Math.max(.04,Math.min(.96,mean/n));
    const g=Math.log(.44)/Math.log(mean);
    gamma=1+(Math.max(.75,Math.min(1.3,g))-1)*.8;
  }
  return {gain,lo,hi,gamma,contrast:doc?.18:.1,sat:doc?1.04:1.08,sharp:doc?.9:.6,exp:0,warm:0,black:0,doc};
}
function enhLut(p,ch){
  const lut=new Uint8ClampedArray(256);
  const wb=ch===0?1+.12*(p.warm||0):ch===2?1-.12*(p.warm||0):1;
  const g=p.gain[ch]*wb,lo=p.lo+.08*(p.black||0),hi=Math.max(lo+.2,p.hi),ex=Math.pow(2,p.exp||0),ga=p.gamma||1,ct=p.contrast||0,knee=.75;
  for(let i=0;i<256;i++){
    let v=(i/255*g-lo)/(hi-lo);if(v<0)v=0;
    v*=ex;
    if(ex>1.02&&v>knee)v=knee+(v-knee)*(1-knee)/(ex-knee);   // brighten without burning out highlights
    if(v>1)v=1;
    v=Math.pow(v,ga);
    const s=v*v*(3-2*v);v=v+ct*(s-v);
    lut[i]=Math.round(clamp01(v)*255);
  }
  return lut;
}
function boxBlur(src,w,h,r){
  const tmp=new Uint8Array(w*h),out=new Uint8Array(w*h),div=2*r+1;
  for(let y=0;y<h;y++){
    const o=y*w;let s=0;
    for(let x=-r;x<=r;x++)s+=src[o+Math.min(w-1,Math.max(0,x))];
    for(let x=0;x<w;x++){tmp[o+x]=s/div;s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)]}
  }
  for(let x=0;x<w;x++){
    let s=0;
    for(let y=-r;y<=r;y++)s+=tmp[Math.min(h-1,Math.max(0,y))*w+x];
    for(let y=0;y<h;y++){out[y*w+x]=s/div;s+=tmp[Math.min(h-1,y+r+1)*w+x]-tmp[Math.max(0,y-r)*w+x]}
  }
  return out;
}
function applyEnhance(c,p){
  const x=c.getContext('2d',{willReadFrequently:true}),w=c.width,h=c.height;
  const id=x.getImageData(0,0,w,h),d=id.data,L0=enhLut(p,0),L1=enhLut(p,1),L2=enhLut(p,2),sat=p.sat||1,n=w*h;
  const luma=p.sharp>0?new Uint8Array(n):null;
  for(let i=0,j=0;i<d.length;i+=4,j++){
    let r=L0[d[i]],g=L1[d[i+1]],b=L2[d[i+2]];
    if(sat!==1){
      const l=r*.299+g*.587+b*.114;r=l+(r-l)*sat;g=l+(g-l)*sat;b=l+(b-l)*sat;
      r=r<0?0:r>255?255:r;g=g<0?0:g>255?255:g;b=b<0?0:b>255?255:b;
    }
    d[i]=r;d[i+1]=g;d[i+2]=b;
    if(luma)luma[j]=(r*77+g*151+b*28)>>8;
  }
  if(luma){
    // unsharp mask on brightness only, so colour noise is not boosted
    const rad=Math.max(1,Math.min(3,Math.round(Math.max(w,h)/1500)));
    const bl=boxBlur(boxBlur(luma,w,h,rad),w,h,rad),amt=p.sharp*1.1;
    for(let i=0,j=0;i<d.length;i+=4,j++){
      let dt=luma[j]-bl[j];const a=dt<0?-dt:dt;
      if(a<2)dt=dt*a/2;
      const add=dt*amt;
      let r=d[i]+add,g=d[i+1]+add,b=d[i+2]+add;
      d[i]=r<0?0:r>255?255:r;d[i+1]=g<0?0:g>255?255:g;d[i+2]=b<0?0:b>255?255:b;
    }
  }
  x.putImageData(id,0,0);
}
async function enhFromBlob(blob){
  const bm=await loadBitmap(blob);const p=enhAnalyse(bm);if(bm.close)bm.close();return p;
}
async function ensureEnh(rec){if(!rec.enh)rec.enh=await enhFromBlob(rec.blob);return rec.enh}
const TUNE=[['exp','Exposure',-1,1,.05],['contrast','Contrast',-.3,.6,.02],['warm','Warmth',-1,1,.05],['black','Blacks',-1,1,.05],['sat','Colour',.5,1.6,.02],['sharp','Sharpness',0,1.5,.05]];
function tuneHtml(rec){
  const p=rec.enh;
  return `<div class="tp"><div class="row"><button class="btn sm" data-pr="auto">✨ Auto</button><button class="btn sm" data-pr="vivid">Vivid</button><button class="btn sm" data-pr="soft">Soft</button><button class="btn sm" data-pr="fresh">Reset</button></div>
   <div class="tune">${TUNE.map(([k,l,mn,mx,st])=>`<label class="rg2">${l}<input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]==null?0:p[k]}" aria-label="${l}"></label>`).join('')}</div></div>`;
}

/* ---------- sharper camera: focus, exposure, light, zoom, best-of-three ---------- */
S.caps={};S.ic=null;
async function tuneTrack(){
  const tr=S.stream&&S.stream.getVideoTracks()[0];if(!tr)return;
  let caps={};try{caps=tr.getCapabilities?tr.getCapabilities():{}}catch(e){}
  S.caps=caps;
  for(const [k,v] of [['focusMode','continuous'],['exposureMode','continuous'],['whiteBalanceMode','continuous']]){
    if(caps[k]&&caps[k].includes&&caps[k].includes(v)){try{await tr.applyConstraints({advanced:[{[k]:v}]})}catch(e){}}
  }
  S.ic=null;try{if(window.ImageCapture)S.ic=new ImageCapture(tr)}catch(e){}
  S.useStill=true;
  $('#optTorch').hidden=!caps.torch;S.torch=false;$('#optTorch').setAttribute('aria-pressed','false');
  const zw=$('#zoomWrap');
  if(caps.zoom&&caps.zoom.max>caps.zoom.min){zw.hidden=false;const z=$('#zoom');z.min=caps.zoom.min;z.max=Math.min(caps.zoom.max,caps.zoom.min*6);z.step=caps.zoom.step||.1;z.value=(tr.getSettings&&tr.getSettings().zoom)||caps.zoom.min}
  else zw.hidden=true;
}
const camTrack=()=>S.stream&&S.stream.getVideoTracks()[0];
function sharpness(c){
  const w=640,h=Math.max(8,Math.round(640*c.height/c.width)),t=document.createElement('canvas');t.width=w;t.height=h;
  const x=t.getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);
  for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=d[i]*.299+d[i+1]*.587+d[i+2]*.114;
  let s=0,s2=0,n=0;
  for(let y=1;y<h-1;y++)for(let xx=1;xx<w-1;xx++){const k=y*w+xx,l=4*g[k]-g[k-1]-g[k+1]-g[k-w]-g[k+w];s+=l;s2+=l*l;n++}
  const m=s/n;return s2/n-m*m;
}
// Grab three frames a moment apart and keep the one with the least shake blur.
async function sharpestFrame(){
  let best=null,bs=-1;
  for(let i=0;i<3;i++){
    const c=document.createElement('canvas');c.width=vid.videoWidth;c.height=vid.videoHeight;
    c.getContext('2d').drawImage(vid,0,0);
    const s=sharpness(c);if(s>bs){bs=s;best=c}
    if(i<2)await new Promise(r=>setTimeout(r,70));
  }
  return toBlob(best,'image/jpeg',.95);
}
function focusRing(e){
  const f=$('#finder'),r=f.getBoundingClientRect(),el=document.createElement('div');el.className='fring';
  el.style.left=(e.clientX-r.left)+'px';el.style.top=(e.clientY-r.top)+'px';f.appendChild(el);setTimeout(()=>el.remove(),900);
  const tr=camTrack(),caps=S.caps||{};
  if(tr&&caps.focusMode&&caps.focusMode.includes&&caps.focusMode.includes('single-shot')){
    const pt={x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};
    tr.applyConstraints({advanced:[{focusMode:'single-shot',pointsOfInterest:[pt]}]}).then(()=>setTimeout(()=>{
      if(caps.focusMode.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{})},1800)).catch(()=>{});
  }
}
function wireCamOpts(){
  const enh=$('#optEnh');enh.setAttribute('aria-pressed',S.autoEnh);
  enh.onclick=()=>{S.autoEnh=!S.autoEnh;enh.setAttribute('aria-pressed',S.autoEnh);try{localStorage.setItem('haven.auto',S.autoEnh?'1':'0')}catch(e){}toast(S.autoEnh?'Auto enhance is on: new pictures are corrected for you.':'Auto enhance is off: pictures stay as the camera took them.')};
  $('#optGrid').onclick=e=>{const on=!$('#finder').classList.contains('grid');$('#finder').classList.toggle('grid',on);e.currentTarget.setAttribute('aria-pressed',on)};
  $('#optTorch').onclick=async e=>{
    const tr=camTrack();if(!tr)return;
    try{await tr.applyConstraints({advanced:[{torch:!S.torch}]});S.torch=!S.torch}catch(err){toast('The light is not available on this camera.')}
    e.currentTarget.setAttribute('aria-pressed',!!S.torch);
  };
  $('#zoom').oninput=e=>{const tr=camTrack();if(tr)tr.applyConstraints({advanced:[{zoom:+e.target.value}]}).catch(()=>{})};
  $('#finder').addEventListener('pointerup',e=>{if(PN.run||e.target.closest('button,.pnhud,.msg'))return;focusRing(e)});
}

