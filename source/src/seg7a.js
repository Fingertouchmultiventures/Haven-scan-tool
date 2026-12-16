/* ---------- Haven Studio: layered design editor (engine) ---------- */
const STF=[['Sans','system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif',400],['Thin','system-ui,"Helvetica Neue",Arial,sans-serif',200],['Serif','Georgia,"Times New Roman",serif',400],['Slab','Rockwell,"Roboto Slab","Courier New",serif',700],['Mono','ui-monospace,Menlo,Consolas,monospace',400],['Impact','Impact,"Arial Narrow Bold",Haettenschweiler,sans-serif',400],['Script','"Brush Script MT","Segoe Script","Snell Roundhand",cursive',400],['Round','"Arial Rounded MT Bold","Varela Round",system-ui,sans-serif',700],['Fancy','Papyrus,Copperplate,"Palatino Linotype",fantasy',400]];
const STP='#000000 #ffffff #f44336 #ffcdd2 #b71c1c #e91e63 #f8bbd0 #880e4f #9c27b0 #e1bee7 #673ab7 #3f51b5 #2196f3 #03a9f4 #00bcd4 #009688 #4caf50 #c8e6c9 #1b5e20 #8bc34a #cddc39 #ffeb3b #ffc107 #ff9800 #ff5722 #795548 #9e9e9e #eeeeee #bdbdbd #757575 #212121 #607d8b #2f6f73 #d9b382 #f2e6d0'.split(' ');
const STE='📓 🗄️ 🗃️ 📸 📃 📄 📚 📖 ✍️ 📒 💌 🫆 📝 ✒️ ✏️ 🗒️ 📑 📋 📔 📕 📗 📘 📙 📩 📨 🗑️ 📤 📬 📧 😀 😂 😍 😎 🥳 😮 😢 😡 👍 🙏 👏 💪 🔥 ⭐ ❤️ 💯 ✅ ❌ ⚠️ 🎉 🎂 🎁 🙌 ✨ 🌟 🏠 📞 📍 🕒 💡 🛒 🍽️ 🥄 ☕ 🍳 🎶 ⛪ ✝️ 📺 🎥'.split(' ');
const STS={rect:'Rectangle',round:'Rounded',circle:'Circle',ellipse:'Oval',tri:'Triangle',diamond:'Diamond',hex:'Hexagon',star:'Star',heart:'Heart',cross:'Cross'};
const STX=['burst','bubble','badge','ribbon','crown','tick','flag','arrowsq'];
const STT=['None','Stripes','Dots','Grid','Gold','Chrome','Fire','Ocean','Rainbow','Paper'];
const STSIZES=[['Square',1080,1080],['Portrait 4:5',1080,1350],['Story / Status',1080,1920],['Landscape 16:9',1920,1080],['A4 portrait',1240,1754],['A4 landscape',1754,1240],['Facebook cover',1640,624],['Banner 3:1',1800,600]];
const ST={w:1080,h:1080,bg:{t:'color',c:'#2f6f73',img:0},fx:{vig:0,noise:0,stripes:0,bri:0,con:0,hue:0,sat:0},layers:[],sel:null,imgs:new Map(),undo:[],zoom:1,grid:false,nid:1,iid:1,pv:1,tab:'styles',tool:null,draw:null,root:null};
const stGet=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const stSet=(o,p,v)=>{const a=p.split('.'),l=a.pop();let t=o;for(const k of a)t=t[k];t[l]=v};
const stClone=o=>JSON.parse(JSON.stringify(o));
function stText(txt){return {id:ST.nid++,type:'text',text:txt||'New Text',x:ST.w/2,y:ST.h/2,rot:0,s:1,op:1,size:Math.round(Math.min(ST.w,ST.h)*.11),font:0,bold:false,italic:false,under:false,caps:false,color:'#ffffff',align:'center',sp:0,lh:1.15,curve:0,
  stroke:{on:false,w:6,c:'#000000'},sh:{on:false,x:4,y:6,b:10,c:'#000000aa'},inn:{on:false,x:3,y:4,b:6,c:'#000000cc'},emb:false,bgc:{on:false,c:'#000000aa',pad:24,r:16},tex:0,persp:0,rx:0,ry:0,d3:{on:false,depth:16,c:'#555555'},refl:false,fl:false,fillImg:0,hide:false}}
function stShape(kind){const line=kind==='line'||kind==='arrow'||kind==='bezier',m=Math.min(ST.w,ST.h);return {id:ST.nid++,type:'shape',kind,x:ST.w/2,y:ST.h/2,rot:0,s:1,op:1,w:Math.round(m*(line?.5:.34)),h:Math.round(m*(line?.1:.34)),fill:line?'#00000000':'#ffffff',st:{on:line,c:line?'#ffffff':'#000000',w:line?10:6},r:kind==='round'?.2:0,bend:kind==='bezier'?.6:0,sh:{on:false,x:4,y:6,b:10,c:'#000000aa'},hide:false}}
function stSticker(kind,emoji){return {id:ST.nid++,type:'sticker',kind,emoji:emoji||'',x:ST.w/2,y:ST.h/2,rot:0,s:1,op:1,size:Math.round(Math.min(ST.w,ST.h)*.22),fill:'#ffffff',sh:{on:false,x:4,y:6,b:10,c:'#000000aa'},hide:false}}
function stImageLayer(imgId){const c=ST.imgs.get(imgId),k=Math.min(1,ST.w*.6/c.width,ST.h*.6/c.height);return {id:ST.nid++,type:'image',img:imgId,x:ST.w/2,y:ST.h/2,rot:0,s:1,op:1,w:Math.round(c.width*k),h:Math.round(c.height*k),sh:{on:false,x:4,y:6,b:10,c:'#000000aa'},hide:false}}

/* undo */
function stPush(){ST.undo.push(JSON.stringify({w:ST.w,h:ST.h,bg:ST.bg,fx:ST.fx,layers:ST.layers,sel:ST.sel}));if(ST.undo.length>50)ST.undo.shift();stAuto()}
function stUndo(){
  if(!ST.undo.length){toast('Nothing to undo.');return}
  const d=JSON.parse(ST.undo.pop());ST.w=d.w;ST.h=d.h;ST.bg=d.bg;ST.fx=d.fx;ST.layers=d.layers;ST.sel=ST.layers.some(l=>l.id===d.sel)?d.sel:null;
  stFit();stRedraw();stPanel();
}

/* ---------- text layout and rendering ---------- */
let stM=null;const TC=new Map();
function stKey(L){return JSON.stringify([L.text,L.size,L.font,L.bold,L.italic,L.under,L.caps,L.color,L.align,L.sp,L.lh,L.curve,L.stroke,L.sh,L.inn,L.emb,L.bgc,L.tex,L.persp,L.rx,L.ry,L.d3,L.refl,L.fl,L.fillImg])}
function stLayout(L,k){
  const F=STF[L.font]||STF[0],fs=Math.max(4,L.size*k),font=`${L.italic?'italic ':''}${L.bold?700:F[2]} ${fs}px ${F[1]}`;
  stM=stM||document.createElement('canvas').getContext('2d');stM.font=font;
  const txt=L.caps?String(L.text).toUpperCase():String(L.text),lines=txt.split('\n'),sp=L.sp*k,lh=fs*L.lh;
  const curved=Math.abs(L.curve)>1,th=Math.abs(L.curve)*Math.PI/180;
  const lw=lines.map(t=>{const a=[...t].map(ch=>stM.measureText(ch).width+sp),whole=stM.measureText(t).width;return {a,w:(sp===0&&!curved)?whole:Math.max(0,a.reduce((x,y)=>x+y,0)-(a.length?sp:0)),whole}});
  const tw=Math.max(1,...lw.map(l=>l.w)),G=[],U=[];
  const R=curved?Math.max(fs*.8,tw/Math.min(th,Math.PI*2)):0;
  lines.forEach((t,i)=>{
    const y0=(i-(lines.length-1)/2)*lh,w=lw[i].w,a=lw[i].a;
    const x0=L.align==='left'?-tw/2:L.align==='right'?tw/2-w:-w/2;
    if(!curved){
      if(sp===0&&t)G.push({t,x:x0+lw[i].whole/2,y:y0,a:0,w:lw[i].whole});
      else{let c=0;[...t].forEach((ch,j)=>{const cw=a[j]-sp;G.push({t:ch,x:x0+c+cw/2,y:y0,a:0,w:cw});c+=a[j]})}
      if(L.under&&t)U.push({x:x0+w/2,y:y0+fs*.5,w});
    }else{
      const up=L.curve>0,Ri=Math.max(fs*.5,up?R-y0:R+y0);let c=0;
      [...t].forEach((ch,j)=>{
        const cw=a[j]-sp,s=x0+c+cw/2,al=s/Ri;c+=a[j];
        if(up)G.push({t:ch,x:Ri*Math.sin(al),y:R-Ri*Math.cos(al),a:al,w:cw});
        else G.push({t:ch,x:Ri*Math.sin(al),y:-R+Ri*Math.cos(al),a:-al,w:cw});
      });
    }
  });
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const g of G){const r=Math.max(g.w,fs)*.55+(g.a?fs*.3:0),hh=fs*.62+(g.a?g.w*.3:0);x0=Math.min(x0,g.x-r);x1=Math.max(x1,g.x+r);y0=Math.min(y0,g.y-hh);y1=Math.max(y1,g.y+hh)}
  if(!G.length){x0=-fs;x1=fs;y0=-fs/2;y1=fs/2}
  return {font,G,U,fs,minX:x0,maxX:x1,minY:y0,maxY:y1,bw:x1-x0,bh:y1-y0};
}
const stCv=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};
function stTexStyle(c,id,col,b){
  const g=(x0,y0,x1,y1,stops)=>{const q=c.createLinearGradient(x0,y0,x1,y1);stops.forEach(([o,cl])=>q.addColorStop(o,cl));return q};
  const {x0,y0,x1,y1,k}=b;
  switch(id){
    case 4:return g(0,y0,0,y1,[[0,'#fff6bf'],[.35,'#f2c230'],[.55,'#b8860b'],[.75,'#f7d56a'],[1,'#8a6208']]);
    case 5:return g(0,y0,0,y1,[[0,'#ffffff'],[.45,'#9aa3ad'],[.5,'#3c4650'],[.55,'#c9d0d8'],[1,'#ffffff']]);
    case 6:return g(0,y0,0,y1,[[0,'#fff59d'],[.45,'#ffb300'],[1,'#d50000']]);
    case 7:return g(0,y0,0,y1,[[0,'#b2ebf2'],[.5,'#00acc1'],[1,'#0d47a1']]);
    case 8:return g(x0,0,x1,0,[[0,'#f44336'],[.2,'#ff9800'],[.4,'#ffeb3b'],[.6,'#4caf50'],[.8,'#2196f3'],[1,'#9c27b0']]);
    case 1:case 2:case 3:case 9:{
      const t=stCv(24*k,24*k),x=t.getContext('2d');x.fillStyle=col;x.fillRect(0,0,t.width,t.height);x.fillStyle='rgba(0,0,0,.28)';
      const u=t.width;
      if(id===1){x.lineWidth=u*.22;x.strokeStyle='rgba(0,0,0,.28)';x.beginPath();x.moveTo(-u,u);x.lineTo(u,-u);x.moveTo(0,2*u);x.lineTo(2*u,0);x.moveTo(-u*.5,u*.5);x.lineTo(u*.5,-u*.5);x.stroke()}
      else if(id===2){x.beginPath();x.arc(u*.5,u*.5,u*.2,0,7);x.fill()}
      else if(id===3){x.fillRect(0,0,u,u*.1);x.fillRect(0,0,u*.1,u)}
      else{for(let i=0;i<260;i++){x.fillStyle=`rgba(${i%2?0:255},${i%2?0:255},${i%2?0:255},.12)`;x.fillRect(Math.random()*u,Math.random()*u,k+1,k+1)}}
      return c.createPattern(t,'repeat');
    }
  }
  return col;
}
function stRim(M,dx,dy,color){
  const E=stCv(M.width,M.height),x=E.getContext('2d');x.drawImage(M,0,0);x.globalCompositeOperation='destination-out';x.drawImage(M,dx,dy);
  x.globalCompositeOperation='source-in';x.fillStyle=color;x.fillRect(0,0,E.width,E.height);return E;
}
function stWarp(C,py,px){
  if(!py&&!px)return C;
  const W=C.width,H=C.height,O=stCv(W,H),x=O.getContext('2d');let src=C;
  if(py){const T=stCv(W,H),t=T.getContext('2d');for(let i=0;i<W;i++){const f=1+py*(i/W-.5)*1.1,h=H*f;t.drawImage(src,i,0,1,H,i,(H-h)/2,1,h)}src=T}
  if(px){const T=stCv(W,H),t=T.getContext('2d');for(let j=0;j<H;j++){const f=1+px*(j/H-.5)*1.1,w=W*f;t.drawImage(src,0,j,W,1,(W-w)/2,j,w,1)}src=T}
  x.drawImage(src,0,0);return O;
}
function stTextRender(L,k){
  k=Math.min(k,1400/Math.max(10,L.size));
  const key=k.toFixed(3)+'|'+stKey(L),hit=TC.get(key);if(hit)return hit;
  const lay=stLayout(L,k),fs=lay.fs;
  const pad=Math.ceil(Math.max(10*k,L.stroke.on?L.stroke.w*k*1.2:0,L.sh.on?(L.sh.b+Math.max(Math.abs(L.sh.x),Math.abs(L.sh.y)))*k:0,L.d3.on?L.d3.depth*k*1.2:0,L.bgc.on?L.bgc.pad*k+4:0)+fs*.08);
  const botExtra=(L.fl?fs*.7:0),W=lay.bw+2*pad,H=lay.bh+2*pad+botExtra;
  const cx=pad-lay.minX,cy=pad-lay.minY;
  const C=stCv(W,H),c=C.getContext('2d');
  const glyphs=(g,mode)=>{
    g.textAlign='center';g.textBaseline='middle';g.font=lay.font;g.lineJoin='round';g.miterLimit=2;
    for(const q of lay.G){g.save();g.translate(cx+q.x,cy+q.y);if(q.a)g.rotate(q.a);mode==='stroke'?g.strokeText(q.t,0,0):g.fillText(q.t,0,0);g.restore()}
    if(mode!=='stroke')for(const u of lay.U)g.fillRect(cx+u.x-u.w/2,cy+u.y,u.w,Math.max(1,fs*.07));
  };
  const mask=()=>{const M=stCv(C.width,C.height),m=M.getContext('2d');m.fillStyle='#000';glyphs(m,'fill');return M};
  const M=mask();
  const tint=(src,style)=>{const T=stCv(C.width,C.height),t=T.getContext('2d');t.drawImage(src,0,0);t.globalCompositeOperation='source-in';t.fillStyle=style;t.fillRect(0,0,T.width,T.height);return T};
  const bb={x0:cx+lay.minX,x1:cx+lay.maxX,y0:cy+lay.minY,y1:cy+lay.maxY,k};
  // background plate
  if(L.bgc.on){const p=L.bgc.pad*k,r=L.bgc.r*k;c.fillStyle=L.bgc.c;c.beginPath();c.roundRect?c.roundRect(bb.x0-p,bb.y0-p,lay.bw+2*p,lay.bh+2*p,r):c.rect(bb.x0-p,bb.y0-p,lay.bw+2*p,lay.bh+2*p);c.fill()}
  // floor shadow
  if(L.fl){const F=tint(M,'rgba(0,0,0,.5)'),bot=bb.y1;c.save();c.transform(1,0,.6,-.32,-.6*bot,bot*1.32);c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=fs*.06;c.shadowOffsetX=W+300;c.drawImage(F,-W-300,0);c.restore()}
  // 3D depth
  if(L.d3.on){const D=tint(M,L.d3.c),n=Math.round(L.d3.depth*k);for(let i=n;i>=1;i--)c.drawImage(D,i*.7,i*.8)}
  // fill
  let T;
  if(L.fillImg&&ST.imgs.get(L.fillImg)){
    T=stCv(C.width,C.height);const t=T.getContext('2d'),im=ST.imgs.get(L.fillImg),bw=bb.x1-bb.x0,bh=bb.y1-bb.y0,r=Math.max(bw/im.width,bh/im.height);
    t.drawImage(im,bb.x0+(bw-im.width*r)/2,bb.y0+(bh-im.height*r)/2,im.width*r,im.height*r);t.globalCompositeOperation='destination-in';t.drawImage(M,0,0);
  }else if(L.tex){T=tint(M,stTexStyle(c,L.tex,L.color,bb));}
  else T=tint(M,L.color);
  if(L.stroke.on){
    const S=stCv(C.width,C.height),s=S.getContext('2d');s.strokeStyle=L.stroke.c;s.lineWidth=L.stroke.w*2*k;glyphs(s,'stroke');
    if(L.sh.on){c.save();c.shadowColor=L.sh.c;c.shadowBlur=L.sh.b*k;c.shadowOffsetX=L.sh.x*k;c.shadowOffsetY=L.sh.y*k;c.drawImage(S,0,0);c.restore()}else c.drawImage(S,0,0);
    c.drawImage(T,0,0);
  }else if(L.sh.on){c.save();c.shadowColor=L.sh.c;c.shadowBlur=L.sh.b*k;c.shadowOffsetX=L.sh.x*k;c.shadowOffsetY=L.sh.y*k;c.drawImage(T,0,0);c.restore()}
  else c.drawImage(T,0,0);
  // emboss
  if(L.emb){const d=Math.max(1,fs*.025);c.drawImage(stRim(M,d,d,'rgba(255,255,255,.75)'),0,0);c.drawImage(stRim(M,-d,-d,'rgba(0,0,0,.5)'),0,0)}
  // inner shadow
  if(L.inn.on){
    const inv=stCv(C.width,C.height),i=inv.getContext('2d');i.fillStyle='#000';i.fillRect(0,0,inv.width,inv.height);i.globalCompositeOperation='destination-out';i.drawImage(M,0,0);
    const OFF=C.width+300,S=stCv(C.width,C.height),s=S.getContext('2d');s.shadowColor=L.inn.c;s.shadowBlur=L.inn.b*k;s.shadowOffsetX=OFF+L.inn.x*k;s.shadowOffsetY=L.inn.y*k;s.drawImage(inv,-OFF,0);
    s.shadowColor='transparent';s.globalCompositeOperation='destination-in';s.drawImage(M,0,0);c.drawImage(S,0,0);
  }
  let out=stWarp(C,L.persp+L.ry*.8,L.rx*.8);
  let ax=pad+lay.bw/2,ay=pad+lay.bh/2;
  if(L.refl){
    const bot=pad+lay.bh,rh=Math.min(bot*.9,lay.bh*.9+pad),R=stCv(out.width,bot+rh+pad*.3),r=R.getContext('2d');
    r.drawImage(out,0,0);r.save();r.beginPath();r.rect(0,bot,R.width,rh);r.clip();r.translate(0,2*bot);r.scale(1,-1);r.globalAlpha=.45;r.drawImage(out,0,0);r.restore();
    const gr=r.createLinearGradient(0,bot,0,bot+rh);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,1)');
    r.globalCompositeOperation='destination-out';r.fillStyle=gr;r.fillRect(0,bot,R.width,rh);out=R;
  }
  const res={cv:out,ax,ay,bw:lay.bw,bh:lay.bh,k};
  if(TC.size>60)TC.delete(TC.keys().next().value);
  TC.set(key,res);return res;
}
function stBounds(L){
  if(L.type==='text'){const r=stTextRender(L,1);return {w:r.bw,h:r.bh}}
  if(L.type==='sticker')return {w:L.size,h:L.size};
  if(L.type==='draw')return {w:ST.w,h:ST.h};
  if(L.kind==='line'||L.kind==='arrow'||L.kind==='bezier')return {w:L.w,h:Math.max(L.h,L.st.w*2,Math.abs(L.bend)*L.w*.5+L.st.w)};
  return {w:L.w,h:L.h};
}

/* ---------- shapes and stickers ---------- */
function stPath(c,kind,w,h,r){
  const a=w/2,b=h/2;c.beginPath();
  switch(kind){
    case 'rect':c.rect(-a,-b,w,h);break;
    case 'round':{const q=Math.min(w,h)*(r||.2);c.roundRect?c.roundRect(-a,-b,w,h,q):c.rect(-a,-b,w,h);break}
    case 'circle':{const q=Math.min(a,b);c.arc(0,0,q,0,Math.PI*2);break}
    case 'ellipse':c.ellipse(0,0,a,b,0,0,Math.PI*2);break;
    case 'tri':c.moveTo(0,-b);c.lineTo(a,b);c.lineTo(-a,b);c.closePath();break;
    case 'diamond':c.moveTo(0,-b);c.lineTo(a,0);c.lineTo(0,b);c.lineTo(-a,0);c.closePath();break;
    case 'hex':for(let i=0;i<6;i++){const t=Math.PI/3*i-Math.PI/2;i?c.lineTo(a*Math.cos(t),b*Math.sin(t)):c.moveTo(a*Math.cos(t),b*Math.sin(t))}c.closePath();break;
    case 'star':for(let i=0;i<10;i++){const t=Math.PI/5*i-Math.PI/2,q=i%2?.45:1;i?c.lineTo(a*q*Math.cos(t),b*q*Math.sin(t)):c.moveTo(a*q*Math.cos(t),b*q*Math.sin(t))}c.closePath();break;
    case 'heart':c.moveTo(0,b*.9);c.bezierCurveTo(-a*1.3,b*.1,-a*.9,-b*.95,0,-b*.35);c.bezierCurveTo(a*.9,-b*.95,a*1.3,b*.1,0,b*.9);c.closePath();break;
    case 'cross':{const t=Math.min(a,b)*.38;c.moveTo(-t,-b);c.lineTo(t,-b);c.lineTo(t,-t);c.lineTo(a,-t);c.lineTo(a,t);c.lineTo(t,t);c.lineTo(t,b);c.lineTo(-t,b);c.lineTo(-t,t);c.lineTo(-a,t);c.lineTo(-a,-t);c.lineTo(-t,-t);c.closePath();break}
    default:c.rect(-a,-b,w,h);
  }
}
function stDrawShape(c,L,k){
  c.save();c.scale(k,k);
  const line=L.kind==='line'||L.kind==='arrow'||L.kind==='bezier';
  if(L.sh.on){c.shadowColor=L.sh.c;c.shadowBlur=L.sh.b*k;c.shadowOffsetX=L.sh.x*k;c.shadowOffsetY=L.sh.y*k}
  if(line){
    const a=L.w/2,bend=L.bend*L.w*.5;c.lineCap='round';c.lineJoin='round';c.strokeStyle=L.st.c;c.lineWidth=L.st.w;
    c.beginPath();c.moveTo(-a,0);c.quadraticCurveTo(0,-bend*2,a,0);c.stroke();
    if(L.kind==='arrow'){
      const ex=a,ey=0;
      // the tangent at the end of a quadratic curve points from the control point to the end
      const t=Math.atan2(bend*2,a),hl=Math.max(L.st.w*3,26);
      c.beginPath();c.moveTo(ex,ey);c.lineTo(ex-hl*Math.cos(t-.45),ey-hl*Math.sin(t-.45));c.moveTo(ex,ey);c.lineTo(ex-hl*Math.cos(t+.45),ey-hl*Math.sin(t+.45));c.stroke();
    }
  }else{
    stPath(c,L.kind,L.w,L.h,L.r);c.fillStyle=L.fill;c.fill();
    if(L.st.on){c.shadowColor='transparent';c.strokeStyle=L.st.c;c.lineWidth=L.st.w;c.lineJoin='round';c.stroke()}
  }
  c.restore();
}
function stDrawSticker(c,L,k){
  c.save();c.scale(k,k);const z=L.size;
  if(L.sh.on){c.shadowColor=L.sh.c;c.shadowBlur=L.sh.b*k;c.shadowOffsetX=L.sh.x*k;c.shadowOffsetY=L.sh.y*k}
  if(L.emoji){c.font=`${z*.82}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(L.emoji,0,z*.04);c.restore();return}
  const u=z/2;
  switch(L.kind){
    case 'burst':{c.beginPath();for(let i=0;i<24;i++){const t=Math.PI/12*i,q=i%2?.72:1;c.lineTo(u*q*Math.cos(t),u*q*Math.sin(t))}c.closePath();c.fillStyle='#ffd23f';c.fill();c.lineWidth=u*.06;c.strokeStyle='#e4572e';c.stroke();break}
    case 'bubble':{c.beginPath();c.ellipse(0,-u*.1,u,u*.7,0,0,Math.PI*2);c.moveTo(-u*.4,u*.45);c.lineTo(-u*.7,u*.95);c.lineTo(u*.05,u*.5);c.closePath();c.fillStyle='#ffffff';c.fill();c.lineWidth=u*.05;c.strokeStyle='#9aa4b2';c.stroke();break}
    case 'badge':{c.beginPath();c.arc(0,0,u,0,7);c.fillStyle='#d62828';c.fill();c.beginPath();c.arc(0,0,u*.8,0,7);c.lineWidth=u*.08;c.strokeStyle='#fff';c.stroke();c.fillStyle='#fff';c.beginPath();for(let i=0;i<10;i++){const t=Math.PI/5*i-Math.PI/2,q=i%2?.22:.5;c.lineTo(u*q*Math.cos(t),u*q*Math.sin(t))}c.closePath();c.fill();break}
    case 'ribbon':{c.fillStyle='#c1121f';c.beginPath();c.moveTo(-u,-u*.3);c.lineTo(u,-u*.3);c.lineTo(u*.85,0);c.lineTo(u,u*.3);c.lineTo(-u,u*.3);c.lineTo(-u*.85,0);c.closePath();c.fill();c.fillStyle='#fff';c.fillRect(-u*.6,-u*.04,u*1.2,u*.08);break}
    case 'crown':{c.beginPath();c.moveTo(-u,u*.6);c.lineTo(-u,-u*.4);c.lineTo(-u*.5,u*.1);c.lineTo(0,-u*.7);c.lineTo(u*.5,u*.1);c.lineTo(u,-u*.4);c.lineTo(u,u*.6);c.closePath();c.fillStyle='#f2c230';c.fill();c.lineWidth=u*.05;c.strokeStyle='#8a6208';c.stroke();break}
    case 'tick':{c.beginPath();c.arc(0,0,u,0,7);c.fillStyle='#2e9e5b';c.fill();c.lineWidth=u*.2;c.lineCap='round';c.lineJoin='round';c.strokeStyle='#fff';c.beginPath();c.moveTo(-u*.45,u*.02);c.lineTo(-u*.1,u*.38);c.lineTo(u*.5,-u*.34);c.stroke();break}
    case 'flag':{c.fillStyle='#795548';c.fillRect(-u*.8,-u,u*.12,u*2);c.fillStyle='#e63946';c.beginPath();c.moveTo(-u*.68,-u);c.lineTo(u*.9,-u*.6);c.lineTo(-u*.68,-u*.1);c.closePath();c.fill();break}
    case 'arrowsq':{c.fillStyle='#2457f5';c.beginPath();c.roundRect?c.roundRect(-u,-u,z,z,u*.3):c.rect(-u,-u,z,z);c.fill();c.fillStyle='#fff';c.beginPath();c.moveTo(0,-u*.6);c.lineTo(u*.55,0);c.lineTo(u*.2,0);c.lineTo(u*.2,u*.6);c.lineTo(-u*.2,u*.6);c.lineTo(-u*.2,0);c.lineTo(-u*.55,0);c.closePath();c.fill();break}
  }
  c.restore();
}
function stDrawStrokes(c,L,k){
  const T=stCv(ST.w*k,ST.h*k),t=T.getContext('2d');t.lineCap='round';t.lineJoin='round';
  for(const s of L.strokes){
    t.globalCompositeOperation=s.er?'destination-out':'source-over';t.strokeStyle=s.er?'#000':s.c;t.fillStyle=s.er?'#000':s.c;t.lineWidth=s.w*k;
    const p=s.p;if(p.length===1){t.beginPath();t.arc(p[0][0]*k,p[0][1]*k,s.w*k/2,0,7);t.fill();continue}
    t.beginPath();t.moveTo(p[0][0]*k,p[0][1]*k);
    for(let i=1;i<p.length-1;i++){const mx=(p[i][0]+p[i+1][0])/2*k,my=(p[i][1]+p[i+1][1])/2*k;t.quadraticCurveTo(p[i][0]*k,p[i][1]*k,mx,my)}
    const e=p[p.length-1];t.lineTo(e[0]*k,e[1]*k);t.stroke();
  }
  c.drawImage(T,0,0);
}

/* ---------- compose the whole design ---------- */
function stDrawLayer(c,L,sc){
  if(L.hide)return;
  c.save();c.globalAlpha=L.op==null?1:L.op;
  if(L.type==='draw'){stDrawStrokes(c,L,sc);c.restore();return}
  c.translate(L.x*sc,L.y*sc);c.rotate((L.rot||0)*Math.PI/180);
  if(L.type==='text'){const r=stTextRender(L,L.s*sc);c.drawImage(r.cv,-r.ax,-r.ay)}
  else if(L.type==='shape')stDrawShape(c,L,L.s*sc);
  else if(L.type==='sticker')stDrawSticker(c,L,L.s*sc);
  else if(L.type==='image'){
    const im=ST.imgs.get(L.img);if(im){const k=L.s*sc;if(L.sh&&L.sh.on){c.shadowColor=L.sh.c;c.shadowBlur=L.sh.b*k;c.shadowOffsetX=L.sh.x*k;c.shadowOffsetY=L.sh.y*k}c.drawImage(im,-L.w*k/2,-L.h*k/2,L.w*k,L.h*k)}
  }
  c.restore();
}
function stRenderBg(c,sc){
  const W=ST.w*sc,H=ST.h*sc;
  if(ST.bg.t==='color'){c.fillStyle=ST.bg.c;c.fillRect(0,0,W,H)}
  else if(ST.bg.t==='image'&&ST.imgs.get(ST.bg.img)){const im=ST.imgs.get(ST.bg.img),r=Math.max(W/im.width,H/im.height);c.drawImage(im,(W-im.width*r)/2,(H-im.height*r)/2,im.width*r,im.height*r)}
}
function stFx(c,W,H){
  const f=ST.fx;
  if(f.bri||f.con||f.hue||f.sat||f.noise){
    const d=c.getImageData(0,0,W,H),p=d.data,bri=f.bri*2.55,cf=(259*(f.con*2.55+255))/(255*(259-f.con*2.55)),sat=1+f.sat/100,hr=f.hue*Math.PI/180,cs=Math.cos(hr),sn=Math.sin(hr),nz=f.noise*2.2;
    const m=[.213+cs*.787-sn*.213,.715-cs*.715-sn*.715,.072-cs*.072+sn*.928,.213-cs*.213+sn*.143,.715+cs*.285+sn*.140,.072-cs*.072-sn*.283,.213-cs*.213-sn*.787,.715-cs*.715+sn*.715,.072+cs*.928+sn*.072];
    let seed=1234567;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296-.5};
    for(let i=0;i<p.length;i+=4){
      if(!p[i+3])continue;let r=p[i],g=p[i+1],b=p[i+2];
      if(f.hue){const R=r*m[0]+g*m[1]+b*m[2],G=r*m[3]+g*m[4]+b*m[5],B=r*m[6]+g*m[7]+b*m[8];r=R;g=G;b=B}
      if(f.sat){const l=.299*r+.587*g+.114*b;r=l+(r-l)*sat;g=l+(g-l)*sat;b=l+(b-l)*sat}
      if(f.con){r=cf*(r-128)+128;g=cf*(g-128)+128;b=cf*(b-128)+128}
      if(bri){r+=bri;g+=bri;b+=bri}
      if(nz){const n=rnd()*nz;r+=n;g+=n;b+=n}
      p[i]=r<0?0:r>255?255:r;p[i+1]=g<0?0:g>255?255:g;p[i+2]=b<0?0:b>255?255:b;
    }
    c.putImageData(d,0,0);
  }
  if(f.stripes){c.save();c.globalAlpha=Math.min(.6,f.stripes/100*.5);c.strokeStyle='#000';c.lineWidth=Math.max(1,W/160);const gap=Math.max(6,W/48);c.beginPath();for(let x=-H;x<W+H;x+=gap){c.moveTo(x,0);c.lineTo(x+H,H)}c.stroke();c.restore()}
  if(f.vig){const g=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.hypot(W,H)*.52);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${Math.min(.95,f.vig/100)})`);c.save();c.fillStyle=g;c.fillRect(0,0,W,H);c.restore()}
}
function stCompose(sc,withFx=true){
  const cv=stCv(ST.w*sc,ST.h*sc),c=cv.getContext('2d');
  stRenderBg(c,sc);for(const L of ST.layers)stDrawLayer(c,L,sc);
  if(withFx)stFx(c,cv.width,cv.height);
  return cv;
}
