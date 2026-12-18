/* ---------- page detection, perspective crop, manual crop, live outline ---------- */
S.autoCrop=true;try{S.autoCrop=localStorage.getItem('haven.crop')!=='0'}catch(e){}
S.autoShoot=false;try{S.autoShoot=localStorage.getItem('haven.autoshoot')==='1'}catch(e){}

function ddGrayOf(src,maxS){
  const sw=src.videoWidth||src.width,sh=src.videoHeight||src.height;
  const k=Math.min(1,maxS/Math.max(sw,sh)),w=Math.max(8,Math.round(sw*k)),h=Math.max(8,Math.round(sh*k));
  const c=ddGrayOf.c||(ddGrayOf.c=document.createElement('canvas'));c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='medium';x.drawImage(src,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,g=new Uint8Array(w*h);
  for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=(d[i]*77+d[i+1]*151+d[i+2]*28)>>8;
  return {w,h,g};
}
function ddBlur(g,w,h){
  const t=new Uint8Array(g.length),o=new Uint8Array(g.length);
  for(let y=0;y<h;y++){const r=y*w;for(let x=0;x<w;x++){t[r+x]=(g[r+Math.max(0,x-1)]+2*g[r+x]+g[r+Math.min(w-1,x+1)])>>2}}
  for(let y=0;y<h;y++){const a=Math.max(0,y-1)*w,b=y*w,c=Math.min(h-1,y+1)*w;for(let x=0;x<w;x++)o[b+x]=(t[a+x]+2*t[b+x]+t[c+x])>>2}
  return o;
}
function ddEdges(g,w,h,pct){
  const m=new Uint16Array(w*h),hist=new Uint32Array(2048);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x;
    const gx=g[i-w+1]+2*g[i+1]+g[i+w+1]-g[i-w-1]-2*g[i-1]-g[i+w-1];
    const gy=g[i+w-1]+2*g[i+w]+g[i+w+1]-g[i-w-1]-2*g[i-w]-g[i-w+1];
    const v=Math.min(2047,Math.abs(gx)+Math.abs(gy));m[i]=v;hist[v]++;
  }
  const tot=(w-2)*(h-2);let acc=0,t=2047;
  for(let v=2047;v>=0;v--){acc+=hist[v];if(acc>tot*pct){t=v;break}}
  t=Math.max(40,t);
  const e=new Uint8Array(w*h);for(let i=0;i<e.length;i++)e[i]=m[i]>=t?1:0;
  return e;
}
function ddDil(m,w,h,r){
  let a=m;
  for(let n=0;n<r;n++){
    const o=new Uint8Array(a.length);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x;if(a[i]){o[i]=1;continue}
      if((x>0&&a[i-1])||(x<w-1&&a[i+1])||(y>0&&a[i-w])||(y<h-1&&a[i+w])||(x>0&&y>0&&a[i-w-1])||(x<w-1&&y>0&&a[i-w+1])||(x>0&&y<h-1&&a[i+w-1])||(x<w-1&&y<h-1&&a[i+w+1]))o[i]=1;
    }
    a=o;
  }
  return a;
}
function ddOtsu(g){
  const hist=new Uint32Array(256);for(let i=0;i<g.length;i++)hist[g[i]]++;
  let sum=0;for(let i=0;i<256;i++)sum+=i*hist[i];
  let wB=0,sB=0,best=0,t=128;const tot=g.length;
  for(let i=0;i<256;i++){wB+=hist[i];if(!wB)continue;const wF=tot-wB;if(!wF)break;sB+=i*hist[i];const mB=sB/wB,mF=(sum-sB)/wF,v=wB*wF*(mB-mF)*(mB-mF);if(v>best){best=v;t=i}}
  return t;
}
// pixels that cannot be reached from the picture border without crossing the mask
function ddFg(mask,w,h){
  const out=new Uint8Array(w*h).fill(1),st=new Int32Array(w*h);let sp=0;
  const push=i=>{if(!mask[i]&&out[i]){out[i]=0;st[sp++]=i}};
  for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}
  for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
  while(sp){const i=st[--sp],x=i%w,y=(i/w)|0;if(x>0)push(i-1);if(x<w-1)push(i+1);if(y>0)push(i-w);if(y<h-1)push(i+w)}
  return out;
}
function ddComps(fg,w,h,minA){
  const lab=new Int32Array(w*h),st=new Int32Array(w*h),res=[];let id=0;
  for(let s=0;s<fg.length;s++){
    if(!fg[s]||lab[s])continue;id++;let sp=0,area=0;st[sp++]=s;lab[s]=id;const pts=[];
    while(sp){
      const i=st[--sp];area++;const x=i%w,y=(i/w)|0;let edge=false;
      if(x>0){const j=i-1;if(!fg[j])edge=true;else if(!lab[j]){lab[j]=id;st[sp++]=j}}else edge=true;
      if(x<w-1){const j=i+1;if(!fg[j])edge=true;else if(!lab[j]){lab[j]=id;st[sp++]=j}}else edge=true;
      if(y>0){const j=i-w;if(!fg[j])edge=true;else if(!lab[j]){lab[j]=id;st[sp++]=j}}else edge=true;
      if(y<h-1){const j=i+w;if(!fg[j])edge=true;else if(!lab[j]){lab[j]=id;st[sp++]=j}}else edge=true;
      if(edge)pts.push([x,y]);
    }
    if(area>=minA)res.push({area,pts});
  }
  return res.sort((a,b)=>b.area-a.area).slice(0,3);
}
function ddHull(P){
  P=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lo=[],up=[];
  for(const p of P){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
  for(let i=P.length-1;i>=0;i--){const p=P[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
  lo.pop();up.pop();return lo.concat(up);
}
function ddArea(P){let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-b[0]*a[1]}return Math.abs(s)/2}
function ddRdp(C,eps){
  if(C.length<3)return C;
  let dm=0,k=0;const a=C[0],b=C[C.length-1],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;
  for(let i=1;i<C.length-1;i++){const d=Math.abs((C[i][0]-a[0])*dy-(C[i][1]-a[1])*dx)/L;if(d>dm){dm=d;k=i}}
  if(dm<=eps)return [a,b];
  const l=ddRdp(C.slice(0,k+1),eps),r=ddRdp(C.slice(k),eps);
  return l.slice(0,-1).concat(r);
}
function ddPoly(H,eps){
  let bi=0,bd=0;for(let i=1;i<H.length;i++){const d=Math.hypot(H[i][0]-H[0][0],H[i][1]-H[0][1]);if(d>bd){bd=d;bi=i}}
  const a=ddRdp(H.slice(0,bi+1),eps),b=ddRdp(H.slice(bi).concat([H[0]]),eps);
  return a.slice(0,-1).concat(b.slice(0,-1));
}
// order four points as top-left, top-right, bottom-right, bottom-left
function ddOrder(P){
  const cx=P.reduce((s,p)=>s+p[0],0)/4,cy=P.reduce((s,p)=>s+p[1],0)/4;
  const s=P.slice().sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
  let k=0;for(let i=1;i<4;i++)if(s[i][0]+s[i][1]<s[k][0]+s[k][1])k=i;
  return [s[k],s[(k+1)%4],s[(k+2)%4],s[(k+3)%4]];
}
function ddConvex(Q){
  let sg=0;
  for(let i=0;i<4;i++){
    const a=Q[i],b=Q[(i+1)%4],c=Q[(i+2)%4],cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    if(Math.abs(cr)<1e-9)return false;const s=cr>0?1:-1;if(sg&&s!==sg)return false;sg=s;
  }
  return true;
}
function ddQuadOk(Q,asp){
  if(!ddConvex(Q))return false;
  for(let i=0;i<4;i++){
    const a=Q[(i+3)%4],b=Q[i],c=Q[(i+1)%4];
    const v1=[(a[0]-b[0])*asp,a[1]-b[1]],v2=[(c[0]-b[0])*asp,c[1]-b[1]];
    const ang=Math.acos(Math.max(-1,Math.min(1,(v1[0]*v2[0]+v1[1]*v2[1])/((Math.hypot(...v1)*Math.hypot(...v2))||1))))*180/Math.PI;
    if(ang<50||ang>130)return false;
  }
  const L=(a,b)=>Math.hypot((a[0]-b[0])*asp,a[1]-b[1]);
  const r1=L(Q[0],Q[1])/(L(Q[3],Q[2])||1e-9),r2=L(Q[0],Q[3])/(L(Q[1],Q[2])||1e-9);
  return r1>.45&&r1<2.2&&r2>.45&&r2<2.2;
}
// Finds the page (or card, receipt, sheet) in a photo or a video frame. Returns {quad:[[x,y]x4 in 0..1],score} or null.
function docDetect(src,maxS,minScore){
  const G=ddGrayOf(src,maxS||300),w=G.w,h=G.h,g=ddBlur(ddBlur(G.g,w,h),w,h),asp=w/h;
  const t=ddOtsu(g),b=new Uint8Array(g.length),d=new Uint8Array(g.length);
  for(let i=0;i<g.length;i++){b[i]=g[i]>t?1:0;d[i]=1-b[i]}
  const masks=[ddDil(ddEdges(g,w,h,.06),w,h,2),ddDil(ddEdges(g,w,h,.13),w,h,1),b,d];
  let best=null;
  for(let mi=0;mi<masks.length;mi++){
    const comps=ddComps(ddFg(masks[mi],w,h),w,h,w*h*.08);
    for(const c of comps){
      const H=ddHull(c.pts);if(H.length<4)continue;
      const ha=ddArea(H);if(ha<w*h*.08)continue;
      let q=null,qa=0,last=null;
      for(const f of [.008,.014,.022,.032,.045,.065,.09,.12]){
        const p=ddPoly(H,f*Math.sqrt(ha));
        if(p.length===4){q=ddOrder(p);qa=ddArea(q);break}
        if(p.length<4)break;
        last=p;
      }
      if(!q&&last&&last.length<=10){ // a few extra corners (shadow, curled edge): drop the least important ones
        let p=last.slice();
        while(p.length>4){let bi=0,ba=1e18;for(let i=0;i<p.length;i++){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],t=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;if(t<ba){ba=t;bi=i}}p.splice(bi,1)}
        q=ddOrder(p);qa=ddArea(q);
      }
      if(!q)continue;
      const af=qa/(w*h);if(af<.1||af>.985)continue;
      const qn=q.map(p=>[p[0]/w,p[1]/h]);
      if(!ddQuadOk(qn,asp))continue;
      const sol=Math.min(1,c.area/ha),fit=Math.min(ha,qa)/Math.max(ha,qa);
      const score=sol*fit*(.88+.12*Math.sqrt(af));
      if(!best||score>best.score)best={quad:qn,score,af,mask:mi};
    }
  }
  return best&&best.score>=(minScore==null?.8:minScore)?best:null;
}
function ddHomography(src,dst){
  const A=[];
  for(let i=0;i<4;i++){
    const [x,y]=src[i],[u,v]=dst[i];
    A.push([x,y,1,0,0,0,-u*x,-u*y,u]);A.push([0,0,0,x,y,1,-v*x,-v*y,v]);
  }
  const n=8;
  for(let c=0;c<n;c++){
    let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;
    [A[c],A[p]]=[A[p],A[c]];const dv=A[c][c]||1e-12;
    for(let k=c;k<=n;k++)A[c][k]/=dv;
    for(let r=0;r<n;r++){if(r===c)continue;const f=A[r][c];if(!f)continue;for(let k=c;k<=n;k++)A[r][k]-=f*A[c][k]}
  }
  return A.map(r=>r[n]);
}
// Straightens the four-sided area q (corners as 0..1 fractions) into a flat, upright page.
function docWarp(sc,q,maxLong){
  const W=sc.width,H=sc.height,P=q.map(p=>[p[0]*W,p[1]*H]),L=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  let ow=Math.round((L(P[0],P[1])+L(P[3],P[2]))/2),oh=Math.round((L(P[0],P[3])+L(P[1],P[2]))/2);
  const k=Math.min(1,(maxLong||3000)/Math.max(ow,oh,1));ow=Math.max(8,Math.round(ow*k));oh=Math.max(8,Math.round(oh*k));
  const m=ddHomography([[0,0],[ow,0],[ow,oh],[0,oh]],P);
  const sd=sc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;
  const out=document.createElement('canvas');out.width=ow;out.height=oh;
  const ox=out.getContext('2d'),od=ox.createImageData(ow,oh),o=od.data;
  const [a,b,c,d,e,f,g,hh]=m;
  for(let v=0;v<oh;v++){
    for(let u=0;u<ow;u++){
      const uu=u+.5,vv=v+.5,den=g*uu+hh*vv+1;
      let x=(a*uu+b*vv+c)/den-.5,y=(d*uu+e*vv+f)/den-.5;
      if(x<0)x=0;else if(x>W-1.001)x=W-1.001;if(y<0)y=0;else if(y>H-1.001)y=H-1.001;
      const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i0=(y0*W+x0)*4,i1=i0+4,i2=i0+W*4,i3=i2+4,p=(v*ow+u)*4;
      const w0=(1-fx)*(1-fy),w1=fx*(1-fy),w2=(1-fx)*fy,w3=fx*fy;
      o[p]=sd[i0]*w0+sd[i1]*w1+sd[i2]*w2+sd[i3]*w3;
      o[p+1]=sd[i0+1]*w0+sd[i1+1]*w1+sd[i2+1]*w2+sd[i3+1]*w3;
      o[p+2]=sd[i0+2]*w0+sd[i1+2]*w1+sd[i2+2]*w2+sd[i3+2]*w3;
      o[p+3]=255;
    }
  }
  ox.putImageData(od,0,0);return out;
}
function ddToCanvas(bm){const c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);if(bm.close)bm.close();return c}
const ddIsFull=q=>q.every((p,i)=>Math.abs(p[0]-[0,1,1,0][i])<.006&&Math.abs(p[1]-[0,0,1,1][i])<.006);

// used when a picture is added: finds the page and crops to it, keeping the untouched original for later
async function autoCropRec(rec,srcBlob){
  const c=ddToCanvas(await loadBitmap(srcBlob)),r=docDetect(c,300,.88);
  if(!r)return false;
  const out=docWarp(c,r.quad,3000);
  if(out.width<300||out.height<300)return false;
  rec.orig=srcBlob;rec.quad=r.quad;rec.blob=await toBlob(out,'image/jpeg',.93);rec.w=out.width;rec.h=out.height;
  return true;
}

/* ---------- manual crop and straighten ---------- */
const CT={root:null};
async function ctSource(rec){
  const hasAnn=rec.ann&&rec.ann.length;
  if(rec.orig&&!hasAnn){
    const t={...rec,blob:rec.orig,ann:[]};
    const c=await renderPage(t,0,false,'none',true);
    const blob=rec.rot?await toBlob(c,'image/jpeg',.93):rec.orig;
    let q=rec.quad||null;
    if(q&&rec.rot){for(let n=0;n<rec.rot/90;n++)q=ddOrder(q.map(p=>[1-p[1],p[0]]))}
    return {canvas:c,blob,quad:q,flat:false};
  }
  const c=await renderPage(rec,0,true,'none');
  return {canvas:c,blob:await toBlob(c,'image/jpeg',.93),quad:null,flat:!!hasAnn};
}
async function openCrop(id,opts={}){
  const rec=S.pages.find(p=>p.id===id);if(!rec||CT.root)return;
  let src;try{src=await ctSource(rec)}catch(e){toast('That page could not be opened.');return}
  const sc=document.createElement('div');sc.className='ctool';sc.setAttribute('role','dialog');sc.setAttribute('aria-label','Crop and straighten');
  sc.innerHTML=`<div class="cthd"><button class="btn sm" id="ctX">${ic('close')}Cancel</button><b>✂️ Crop &amp; straighten</b><button class="btn primary sm" id="ctOk">${ic('check')}Apply</button></div>
  <div class="ctstage" id="ctStage"><div class="ctbox" id="ctBox"><canvas id="ctImg"></canvas><canvas id="ctOv"></canvas><canvas id="ctLoupe" width="240" height="240" hidden></canvas></div></div>
  <div class="ctinfo" id="ctInfo" aria-live="polite"></div>
  <div class="ctbar"><button class="btn sm" id="ctAuto">✨ Auto-detect</button><button class="btn sm" id="ctFull">⬜ Whole page</button><button class="btn sm" id="ctRot">⟳ Rotate</button></div>`;
  document.body.appendChild(sc);CT.root=sc;
  const box=$('#ctBox',sc),img=$('#ctImg',sc),ov=$('#ctOv',sc),lp=$('#ctLoupe',sc),info=t=>{$('#ctInfo',sc).textContent=t};
  const st={q:null,drag:null,rotated:false,busy:false};
  const FULL=()=>[[0,0],[1,0],[1,1],[0,1]];
  const det=()=>{try{return docDetect(src.canvas)}catch(e){return null}};
  if(src.quad)st.q=src.quad.map(p=>p.slice());
  else{const r=det();st.q=r?r.quad:[[.05,.05],[.95,.05],[.95,.95],[.05,.95]];info(r?'Page edges found. Drag a corner to fine-tune, then tap Apply.':'No clear page edges found. Drag the corners onto the page, then tap Apply.')}
  if(src.quad)info('Drag the corners or the edge dots, then tap Apply.');
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const draw=()=>{
    const W=ov.width,H=ov.height,x=ov.getContext('2d'),q=st.q.map(p=>[p[0]*W,p[1]*H]);
    x.clearRect(0,0,W,H);
    x.fillStyle='rgba(5,9,14,.62)';x.beginPath();x.rect(0,0,W,H);x.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)x.lineTo(q[i][0],q[i][1]);x.closePath();x.fill('evenodd');
    x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=2*dpr;x.beginPath();x.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)x.lineTo(q[i][0],q[i][1]);x.closePath();x.stroke();
    x.strokeStyle='rgba(255,255,255,.32)';x.lineWidth=1*dpr;
    const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    for(const t of [1/3,2/3]){
      let a=lerp(q[0],q[1],t),b=lerp(q[3],q[2],t);x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();
      a=lerp(q[0],q[3],t);b=lerp(q[1],q[2],t);x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();
    }
    const acc=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#2457F5';
    for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      x.fillStyle='#fff';x.beginPath();x.arc(m[0],m[1],7*dpr,0,7);x.fill();x.strokeStyle=acc;x.lineWidth=2*dpr;x.stroke()}
    for(let i=0;i<4;i++){x.fillStyle=acc;x.strokeStyle='#fff';x.lineWidth=3*dpr;x.beginPath();x.arc(q[i][0],q[i][1],12*dpr,0,7);x.fill();x.stroke()}
  };
  const lay=()=>{
    const r=$('#ctStage',sc).getBoundingClientRect(),cw0=src.canvas.width,ch0=src.canvas.height,pad=16;
    const k=Math.min((r.width-pad*2)/cw0,(r.height-pad*2)/ch0),cw=Math.max(60,Math.floor(cw0*k)),ch=Math.max(60,Math.floor(ch0*k));
    box.style.width=cw+'px';box.style.height=ch+'px';
    for(const c of [img,ov]){c.width=Math.round(cw*dpr);c.height=Math.round(ch*dpr);c.style.width=cw+'px';c.style.height=ch+'px'}
    const x=img.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src.canvas,0,0,img.width,img.height);draw();
  };
  const handles=()=>{const q=st.q;return [...q.map((p,i)=>({k:'c',i,p})),...[0,1,2,3].map(i=>({k:'e',i,p:[(q[i][0]+q[(i+1)%4][0])/2,(q[i][1]+q[(i+1)%4][1])/2]}))]};
  const loupe=()=>{
    const d=st.drag;if(!d){lp.hidden=true;return}
    const P=d.h.k==='c'?st.q[d.h.i]:handles().find(h=>h.k==='e'&&h.i===d.h.i).p;
    const cw=src.canvas.width,ch=src.canvas.height,s=Math.max(cw,ch)*.13,x=lp.getContext('2d');
    x.fillStyle='#000';x.fillRect(0,0,240,240);
    x.drawImage(src.canvas,P[0]*cw-s/2,P[1]*ch-s/2,s,s,0,0,240,240);
    x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=2;x.beginPath();x.moveTo(120,96);x.lineTo(120,144);x.moveTo(96,120);x.lineTo(144,120);x.stroke();
    lp.hidden=false;lp.style.left=P[0]<.5?'auto':'8px';lp.style.right=P[0]<.5?'8px':'auto';
  };
  ov.onpointerdown=e=>{
    if(st.busy)return;
    const r=ov.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;let best=null,bd=1e9;
    for(const h of handles()){const dd=Math.hypot(h.p[0]*r.width-px,h.p[1]*r.height-py),lim=h.k==='c'?42:34;if(dd<lim&&dd<bd){bd=dd;best=h}}
    if(!best)return;
    st.drag={h:best,ox:best.p[0]*r.width-px,oy:best.p[1]*r.height-py,q0:st.q.map(p=>p.slice()),sx:px,sy:py};
    ov.setPointerCapture(e.pointerId);e.preventDefault();loupe();
  };
  ov.onpointermove=e=>{
    const d=st.drag;if(!d)return;
    const r=ov.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,cl=v=>Math.min(1,Math.max(0,v));
    if(d.h.k==='c')st.q[d.h.i]=[cl((px+d.ox)/r.width),cl((py+d.oy)/r.height)];
    else{
      const a=d.h.i,b=(a+1)%4,A=[d.q0[a][0]*r.width,d.q0[a][1]*r.height],B=[d.q0[b][0]*r.width,d.q0[b][1]*r.height];
      const ex=B[0]-A[0],ey=B[1]-A[1],el=Math.hypot(ex,ey)||1,nx=-ey/el,ny=ex/el;
      let t=(px-d.sx)*nx+(py-d.sy)*ny;
      for(const j of [a,b]){ // keep both corners on the picture
        const X=d.q0[j][0]*r.width,Y=d.q0[j][1]*r.height;
        if(nx>1e-6)t=Math.min(t,(r.width-X)/nx);else if(nx<-1e-6)t=Math.min(t,(0-X)/nx);
        if(ny>1e-6)t=Math.min(t,(r.height-Y)/ny);else if(ny<-1e-6)t=Math.min(t,(0-Y)/ny);
        if(nx>1e-6)t=Math.max(t,(0-X)/nx);else if(nx<-1e-6)t=Math.max(t,(r.width-X)/nx);
        if(ny>1e-6)t=Math.max(t,(0-Y)/ny);else if(ny<-1e-6)t=Math.max(t,(r.height-Y)/ny);
      }
      st.q[a]=[(A[0]+nx*t)/r.width,(A[1]+ny*t)/r.height];st.q[b]=[(B[0]+nx*t)/r.width,(B[1]+ny*t)/r.height];
    }
    draw();loupe();
  };
  const up=()=>{st.drag=null;lp.hidden=true;draw()};
  ov.onpointerup=up;ov.onpointercancel=up;
  $('#ctAuto',sc).onclick=()=>{const r=det();if(r){st.q=r.quad;draw();info('Page edges found. Drag a corner to fine-tune, then tap Apply.')}else info('No clear page edges found. Drag the corners onto the page.')};
  $('#ctFull',sc).onclick=()=>{st.q=FULL();draw();info('Whole page selected. Tap Apply to restore the full picture.')};
  $('#ctRot',sc).onclick=()=>{
    const c=document.createElement('canvas');c.width=src.canvas.height;c.height=src.canvas.width;
    const x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(src.canvas,0,0);
    src.canvas=c;st.q=ddOrder(st.q.map(p=>[1-p[1],p[0]]));st.rotated=true;lay();
  };
  const close=()=>{window.removeEventListener('resize',lay);sc.remove();CT.root=null};
  $('#ctX',sc).onclick=()=>{close();if(opts.back)opts.back()};
  $('#ctOk',sc).onclick=async()=>{
    if(st.busy)return;
    if(!ddConvex(st.q)){info('The corners cross over. Drag them so they outline a four-sided shape.');return}
    st.busy=true;const ok=$('#ctOk',sc);ok.disabled=true;info('Cropping…');
    await new Promise(r=>setTimeout(r,30));
    try{
      let ob=src.blob;if(st.rotated||!ob)ob=await toBlob(src.canvas,'image/jpeg',.93);
      if(ddIsFull(st.q)){rec.blob=ob;rec.w=src.canvas.width;rec.h=src.canvas.height;rec.orig=null;rec.quad=null}
      else{
        const out=docWarp(src.canvas,st.q,3000);
        rec.blob=await toBlob(out,'image/jpeg',.93);rec.w=out.width;rec.h=out.height;rec.orig=ob;rec.quad=st.q.map(p=>p.slice());
      }
      rec.rot=0;rec.ann=[];rec.ocr=null;
      if(rec.enh||rec.filter==='enh'){try{rec.enh=await enhFromBlob(rec.blob)}catch(e){}}
      await DB.put('pages',rec);await refreshThumb(rec);close();renderAll();
      toast(src.flat?'Cropped. Your marks were merged into the page first.':'Cropped. Open Crop again to adjust it, or pick Whole page to undo.');
      if(opts.back)opts.back();
    }catch(e){st.busy=false;ok.disabled=false;info('That crop could not be made. Try again.')}
  };
  window.addEventListener('resize',lay);
  requestAnimationFrame(lay);
}
async function autoCropAll(list){
  list=list&&list.length?list:ordered();if(!list.length){toast('Add a page first.');go('scan');return}
  const ps=progressSheet('Finding the page edges');let ok=0,miss=0,marks=0;
  for(let i=0;i<list.length;i++){
    const rec=list[i];ps.set(i/list.length,`Page ${i+1} of ${list.length}`);await new Promise(r=>setTimeout(r,30));
    if(rec.ann&&rec.ann.length){marks++;continue}
    try{
      const useOrig=rec.orig&&!rec.rot;
      const c=useOrig?ddToCanvas(await loadBitmap(rec.orig)):await renderPage(rec,0,false,'none',true);
      const r=docDetect(c,300,.88);if(!r){miss++;continue}
      const out=docWarp(c,r.quad,3000);if(out.width<300||out.height<300){miss++;continue}
      const ob=useOrig?rec.orig:await toBlob(c,'image/jpeg',.93);
      rec.orig=ob;rec.quad=r.quad;rec.blob=await toBlob(out,'image/jpeg',.93);rec.w=out.width;rec.h=out.height;rec.rot=0;rec.ocr=null;
      if(rec.enh||rec.filter==='enh'){try{rec.enh=await enhFromBlob(rec.blob)}catch(e){}}
      await DB.put('pages',rec);await refreshThumb(rec);ok++;
    }catch(e){miss++}
  }
  ps.close();renderAll();
  toast(`Cropped ${ok} of ${list.length} pages.${miss?` ${miss} had no clear edges.`:''}${marks?` ${marks} with marks were skipped.`:''}`);
}

/* ---------- live outline in the camera, optional auto-shoot ---------- */
const LV={q:null,raw:null,steady:0,last:0,cool:0,tm:0,miss:0};
function liveMap(q){
  const f=$('#finder'),fw=f.clientWidth,fh=f.clientHeight,vw=vid.videoWidth,vh=vid.videoHeight;
  const s=Math.max(fw/vw,fh/vh),dw=vw*s,dh=vh*s,ox=(fw-dw)/2,oy=(fh-dh)/2;
  return q.map(p=>[ox+p[0]*dw,oy+p[1]*dh]);
}
function liveDraw(){
  const cv=$('#detCv'),f=$('#finder'),dpr=Math.min(2,window.devicePixelRatio||1);
  const W=Math.round(f.clientWidth*dpr),H=Math.round(f.clientHeight*dpr);
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const x=cv.getContext('2d');x.clearRect(0,0,W,H);
  if(!LV.q)return;
  const q=liveMap(LV.q).map(p=>[p[0]*dpr,p[1]*dpr]);
  x.fillStyle='rgba(36,200,120,.16)';x.strokeStyle='rgba(52,230,140,.95)';x.lineWidth=3*dpr;x.lineJoin='round';
  x.beginPath();x.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)x.lineTo(q[i][0],q[i][1]);x.closePath();x.fill();x.stroke();
  x.fillStyle='#fff';for(const p of q){x.beginPath();x.arc(p[0],p[1],5*dpr,0,7);x.fill()}
}
function liveChip(t,ok){const c=$('#detChip');if(!t){c.hidden=true;return}c.hidden=false;c.textContent=t;c.classList.toggle('ok',!!ok)}
function liveTick(){
  const f=$('#finder');
  if(!S.stream||!vid.videoWidth||S.view!=='scan'||document.hidden||PN.mode==='pano'||!S.autoCrop){LV.q=null;LV.raw=null;if(f)try{liveDraw()}catch(e){}liveChip('');return}
  let r=null;try{r=docDetect(vid,200,.88)}catch(e){}
  const now=performance.now(),dt=Math.min(800,now-(LV.last||now));LV.last=now;
  if(r){
    LV.miss=0;const q=r.quad;
    const dist=LV.raw?Math.max(...q.map((p,i)=>Math.hypot(p[0]-LV.raw[i][0],p[1]-LV.raw[i][1]))):1;
    LV.steady=dist<.02?LV.steady+dt:0;LV.raw=q;
    LV.q=(LV.q&&dist<.1)?LV.q.map((p,i)=>[p[0]*.5+q[i][0]*.5,p[1]*.5+q[i][1]*.5]):q;
    const big=r.af>.22;
    if(S.autoShoot&&big){
      if(now<LV.cool)liveChip('📄 Page found',true);
      else if(LV.steady>=1100){LV.cool=now+3200;LV.steady=0;liveChip('📸 Captured',true);shoot().catch(()=>{})}
      else liveChip('📄 Hold still…',true);
    }else liveChip('📄 Page found',true);
  }else{
    LV.miss++;LV.steady=0;LV.raw=null;if(LV.miss>=2)LV.q=null;
    liveChip(S.autoShoot?'Point at a page':'');
  }
  liveDraw();
}
function liveStart(){if(LV.tm)return;LV.tm=setInterval(liveTick,340)}
function liveStop(){clearInterval(LV.tm);LV.tm=0;LV.q=null;LV.raw=null;const c=$('#detCv');if(c&&c.width)c.getContext('2d').clearRect(0,0,c.width,c.height);liveChip('')}
function wireDet(){
  const oc=$('#optCrop'),os=$('#optShoot');
  oc.setAttribute('aria-pressed',S.autoCrop);os.setAttribute('aria-pressed',S.autoShoot);
  oc.onclick=()=>{S.autoCrop=!S.autoCrop;oc.setAttribute('aria-pressed',S.autoCrop);try{localStorage.setItem('haven.crop',S.autoCrop?'1':'0')}catch(e){}toast(S.autoCrop?'Auto-crop is on: each picture is cut to the page edges. You can still adjust it with Crop.':'Auto-crop is off: pictures keep the whole view.')};
  os.onclick=()=>{S.autoShoot=!S.autoShoot;os.setAttribute('aria-pressed',S.autoShoot);try{localStorage.setItem('haven.autoshoot',S.autoShoot?'1':'0')}catch(e){}
    if(S.autoShoot&&!S.autoCrop){S.autoCrop=true;oc.setAttribute('aria-pressed',true);try{localStorage.setItem('haven.crop','1')}catch(e){}}
    toast(S.autoShoot?'Auto-shoot is on: hold the phone steady over a page and it takes the picture.':'Auto-shoot is off.')};
}
