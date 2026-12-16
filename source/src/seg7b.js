/* ---------- Haven Studio: interface ---------- */
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const stSel=()=>ST.layers.find(l=>l.id===ST.sel)||null;
let stRaf=0,stAutoT=0;
function stRedraw(){if(stRaf)return;stRaf=requestAnimationFrame(()=>{stRaf=0;stPaint()})}
function stAuto(){
  clearTimeout(stAutoT);
  stAutoT=setTimeout(async()=>{try{if(ST.layers.length||ST.bg.t==='image')localStorage.setItem('haven.studio.auto',await stProject(true))}catch(e){}},1500);
}
function stFit(){
  const v=ST.root&&$('#stView',ST.root),cv=ST.cv;if(!v||!cv)return;
  const vw=Math.max(80,v.clientWidth-24),vh=Math.max(80,v.clientHeight-24),f=Math.min(vw/ST.w,vh/ST.h),cssW=Math.max(40,ST.w*f*ST.zoom),dpr=Math.min(window.devicePixelRatio||1,2);
  const iw=Math.min(ST.w,Math.round(cssW*dpr));
  cv.style.width=cssW+'px';cv.style.height=(cssW*ST.h/ST.w)+'px';
  const nw=Math.max(8,iw),nh=Math.max(8,Math.round(iw*ST.h/ST.w));
  if(cv.width!==nw)cv.width=nw;if(cv.height!==nh)cv.height=nh;ST.pv=cv.width/ST.w;
  cv.style.touchAction=(ST.zoom>1&&!ST.sel&&!ST.draw)?'pan-x pan-y':'none';stRedraw();
}
function stHandlePos(L){
  const b=stBounds(L),pad=10/ST.pv,hw=b.w*L.s/2+pad,hh=b.h*L.s/2+pad,a=(L.rot||0)*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
  const at=(x,y)=>({x:L.x+x*co-y*si,y:L.y+x*si+y*co});
  return {c:{x:L.x,y:L.y},br:at(hw,hh),rot:at(0,-hh-28/ST.pv),hw,hh,a};
}
function stPaint(){
  const cv=ST.cv;if(!cv)return;const c=cv.getContext('2d'),sc=ST.pv;
  c.clearRect(0,0,cv.width,cv.height);c.drawImage(stCompose(sc),0,0);
  if(ST.grid){c.save();c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1;c.beginPath();for(let i=1;i<8;i++){c.moveTo(cv.width*i/8,0);c.lineTo(cv.width*i/8,cv.height);c.moveTo(0,cv.height*i/8);c.lineTo(cv.width,cv.height*i/8)}c.stroke();c.strokeStyle='rgba(0,0,0,.35)';c.beginPath();for(let i=1;i<8;i++){c.moveTo(cv.width*i/8+1,0);c.lineTo(cv.width*i/8+1,cv.height);c.moveTo(0,cv.height*i/8+1);c.lineTo(cv.width,cv.height*i/8+1)}c.stroke();c.restore()}
  if(ST.guide){c.save();c.strokeStyle='#ff2d95';c.lineWidth=1.5;c.beginPath();if(ST.guide.v){c.moveTo(cv.width/2,0);c.lineTo(cv.width/2,cv.height)}if(ST.guide.h){c.moveTo(0,cv.height/2);c.lineTo(cv.width,cv.height/2)}c.stroke();c.restore()}
  const L=stSel();
  if(L&&!ST.draw&&L.type!=='draw'&&!L.hide){
    const hp=stHandlePos(L);c.save();c.translate(L.x*sc,L.y*sc);c.rotate(hp.a);
    c.lineWidth=2;c.setLineDash([6,4]);c.strokeStyle='rgba(0,0,0,.7)';c.strokeRect(-hp.hw*sc,-hp.hh*sc,hp.hw*2*sc,hp.hh*2*sc);
    c.strokeStyle='#fff';c.lineDashOffset=5;c.strokeRect(-hp.hw*sc,-hp.hh*sc,hp.hw*2*sc,hp.hh*2*sc);c.setLineDash([]);
    const dot=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,7);c.fillStyle='#fff';c.fill();c.lineWidth=2;c.strokeStyle='#2457f5';c.stroke()};
    dot(hp.hw*sc,hp.hh*sc,10);dot(0,(-hp.hh-28/sc)*sc,9);
    c.beginPath();c.moveTo(0,-hp.hh*sc);c.lineTo(0,(-hp.hh-28/sc)*sc);c.strokeStyle='#2457f5';c.lineWidth=1.5;c.stroke();
    c.restore();
  }
  const e=$('#stEdit',ST.root),d=$('#stDel',ST.root);if(e){e.hidden=!(L&&L.type==='text');d.hidden=!L}
}
const stPt=ev=>{const r=ST.cv.getBoundingClientRect();return {x:(ev.clientX-r.left)/r.width*ST.w,y:(ev.clientY-r.top)/r.height*ST.h}};
function stHit(p){
  for(let i=ST.layers.length-1;i>=0;i--){
    const L=ST.layers[i];if(L.hide||L.type==='draw')continue;
    const b=stBounds(L),a=-(L.rot||0)*Math.PI/180,dx=p.x-L.x,dy=p.y-L.y,lx=(dx*Math.cos(a)-dy*Math.sin(a))/L.s,ly=(dx*Math.sin(a)+dy*Math.cos(a))/L.s,pad=12/ST.pv/L.s;
    if(Math.abs(lx)<=b.w/2+pad&&Math.abs(ly)<=b.h/2+pad)return L;
  }
  return null;
}
function stWirePointer(){
  const cv=ST.cv,ptrs=new Map();let mode=null,st0=null,last=0,lastId=0,pinch=null,moved=false;
  const begin=()=>{if(!moved){stPush();moved=true}};
  cv.onpointerdown=ev=>{
    cv.setPointerCapture&&cv.setPointerCapture(ev.pointerId);ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    const p=stPt(ev);
    if(ST.draw){
      if(ptrs.size>1)return;const D=ST.draw;D.cur={c:D.color,w:D.size,er:D.er,p:[[p.x,p.y]]};D.layer.strokes.push(D.cur);stRedraw();mode='draw';return;
    }
    if(ptrs.size===2){const [a,b]=[...ptrs.values()],L=stSel();if(L){begin();pinch={d:Math.hypot(a.x-b.x,a.y-b.y),an:Math.atan2(b.y-a.y,b.x-a.x),s:L.s,rot:L.rot||0};mode='pinch'}return}
    const L=stSel();moved=false;
    if(L&&L.type!=='draw'){
      const hp=stHandlePos(L),r=22/ST.pv;
      if(Math.hypot(p.x-hp.br.x,p.y-hp.br.y)<r){mode='scale';st0={p,s:L.s,d:Math.hypot(p.x-L.x,p.y-L.y)};return}
      if(Math.hypot(p.x-hp.rot.x,p.y-hp.rot.y)<r){mode='rot';st0={p,rot:L.rot||0,an:Math.atan2(p.y-L.y,p.x-L.x)};return}
    }
    const h=stHit(p);
    if(h){
      if(ST.sel!==h.id){ST.sel=h.id;ST.tool=null;stPanel()}
      mode='move';st0={p,x:h.x,y:h.y};
      const now=Date.now();if(h.type==='text'&&now-last<320&&lastId===h.id){stEditText(h);mode=null}last=now;lastId=h.id;
    }else{mode=null;if(ST.sel){ST.sel=null;ST.tool=null;stFit();stPanel()}}
    stRedraw();
  };
  cv.onpointermove=ev=>{
    if(!ptrs.has(ev.pointerId))return;ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    const L=stSel();
    if(mode==='draw'&&ST.draw&&ST.draw.cur){const p=stPt(ev);ST.draw.cur.p.push([p.x,p.y]);stRedraw();return}
    if(mode==='pinch'&&pinch&&L&&ptrs.size>=2){const [a,b]=[...ptrs.values()];L.s=Math.max(.05,Math.min(20,pinch.s*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d));L.rot=pinch.rot+(Math.atan2(b.y-a.y,b.x-a.x)-pinch.an)*180/Math.PI;stRedraw();return}
    if(!L||!mode)return;const p=stPt(ev);
    if(mode==='move'){
      const dx=p.x-st0.p.x,dy=p.y-st0.p.y;if(!moved&&Math.hypot(dx,dy)*ST.pv<3)return;begin();
      let x=st0.x+dx,y=st0.y+dy;const g=6/ST.pv;ST.guide={};
      if(Math.abs(x-ST.w/2)<g){x=ST.w/2;ST.guide.v=true}if(Math.abs(y-ST.h/2)<g){y=ST.h/2;ST.guide.h=true}
      L.x=x;L.y=y;
    }else if(mode==='scale'){begin();L.s=Math.max(.05,Math.min(20,st0.s*Math.hypot(p.x-L.x,p.y-L.y)/Math.max(1,st0.d)))}
    else if(mode==='rot'){begin();let r=st0.rot+(Math.atan2(p.y-L.y,p.x-L.x)-st0.an)*180/Math.PI;const q=Math.round(r/15)*15;if(Math.abs(r-q)<3)r=q;L.rot=r}
    stRedraw();
  };
  const up=ev=>{
    ptrs.delete(ev.pointerId);
    if(mode==='draw'&&ST.draw){ST.draw.cur=null}
    if(ptrs.size<2&&mode==='pinch')mode=null;
    if(!ptrs.size){if(mode&&mode!=='draw'&&moved){stPanel()}mode=null;ST.guide=null;stRedraw()}
  };
  cv.onpointerup=up;cv.onpointercancel=up;
}

/* ---------- colour picker ---------- */
function stHsv2Rgb(h,s,v){const f=(n,k=(n+h/60)%6)=>v-v*s*Math.max(Math.min(k,4-k,1),0);return [f(5),f(3),f(1)].map(x=>Math.round(x*255))}
function stRgb2Hsv(r,g,b){r/=255;g/=255;b/=255;const m=Math.max(r,g,b),n=Math.min(r,g,b),d=m-n;let h=0;if(d){h=m===r?((g-b)/d)%6:m===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360}return [h,m?d/m:0,m]}
function stParseColor(s){
  s=String(s||'#000000').trim();let m=/^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if(!m&&(m=/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s)))return [parseInt(m[1]+m[1],16),parseInt(m[2]+m[2],16),parseInt(m[3]+m[3],16),1];
  if(!m)return [0,0,0,1];const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255,m[2]?parseInt(m[2],16)/255:1];
}
const stHex=(r,g,b,a)=>'#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('')+(a<1?Math.round(a*255).toString(16).padStart(2,'0'):'');
function stPickColor(init,cb){
  const [r0,g0,b0,a0]=stParseColor(init);let [h,s,v]=stRgb2Hsv(r0,g0,b0),a=a0;
  const sc=document.createElement('div');sc.className='scrim';sc.style.zIndex=60;
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Pick a colour"><div class="hd"><h2>Pick a colour</h2><button class="btn sm" id="pcX" aria-label="Close">${ic('close')}</button></div>
  <div class="bd stwheel"><div class="row" style="justify-content:center"><canvas id="pcW" width="240" height="240" style="touch-action:none;border-radius:50%;max-width:100%"></canvas></div>
  <label class="rg2"><span>Brightness</span><input type="range" id="pcV" min="0" max="100" value="${Math.round(v*100)}"></label>
  <label class="rg2"><span>Transparency</span><input type="range" id="pcA" min="0" max="100" value="${Math.round(a*100)}"></label>
  <div class="row"><span id="pcS" style="width:44px;height:44px;border-radius:10px;border:1px solid var(--line)"></span><input type="text" id="pcH" style="flex:1" aria-label="Hex colour" spellcheck="false"><button class="btn sm" id="pcE" hidden>Pick from screen</button></div></div>
  <div class="ft"><button class="btn" id="pcC">Cancel</button><button class="btn primary" id="pcO">OK</button></div></div>`;
  document.body.appendChild(sc);
  const cvw=$('#pcW',sc),x=cvw.getContext('2d');
  const wheel=()=>{const W=240,d=x.createImageData(W,W),R=W/2;for(let j=0;j<W;j++)for(let i=0;i<W;i++){const dx=i-R+.5,dy=j-R+.5,r=Math.hypot(dx,dy),o=(j*W+i)*4;if(r>R){d.data[o+3]=0;continue}const hh=(Math.atan2(dy,dx)*180/Math.PI+360)%360,[rr,gg,bb]=stHsv2Rgb(hh,r/R,v);d.data[o]=rr;d.data[o+1]=gg;d.data[o+2]=bb;d.data[o+3]=255}x.putImageData(d,0,0);const ang=h*Math.PI/180,px=R+Math.cos(ang)*s*R,py=R+Math.sin(ang)*s*R;x.beginPath();x.arc(px,py,8,0,7);x.lineWidth=3;x.strokeStyle='#fff';x.stroke();x.lineWidth=1;x.strokeStyle='#000';x.stroke()};
  const cur=()=>{const [r,g,b]=stHsv2Rgb(h,s,v);return stHex(r,g,b,a)};
  const sync=(skipHex)=>{wheel();$('#pcS',sc).style.background=cur();if(!skipHex)$('#pcH',sc).value=cur()};
  const pick=ev=>{const rc=cvw.getBoundingClientRect(),px=(ev.clientX-rc.left)/rc.width*240-120,py=(ev.clientY-rc.top)/rc.height*240-120;h=(Math.atan2(py,px)*180/Math.PI+360)%360;s=Math.min(1,Math.hypot(px,py)/120);sync()};
  let dn=false;cvw.onpointerdown=e=>{dn=true;cvw.setPointerCapture(e.pointerId);pick(e)};cvw.onpointermove=e=>{if(dn)pick(e)};cvw.onpointerup=()=>dn=false;
  $('#pcV',sc).oninput=e=>{v=e.target.value/100;sync()};$('#pcA',sc).oninput=e=>{a=e.target.value/100;sync()};
  $('#pcH',sc).oninput=e=>{const t=e.target.value;if(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(t)){const [r,g,b,aa]=stParseColor(t);[h,s,v]=stRgb2Hsv(r,g,b);a=aa;$('#pcV',sc).value=Math.round(v*100);$('#pcA',sc).value=Math.round(a*100);sync(true)}};
  if(window.EyeDropper){const b=$('#pcE',sc);b.hidden=false;b.onclick=async()=>{try{const r=await new EyeDropper().open(),[rr,gg,bb]=stParseColor(r.sRGBHex);[h,s,v]=stRgb2Hsv(rr,gg,bb);$('#pcV',sc).value=Math.round(v*100);sync()}catch(e){}}}
  const close=()=>sc.remove();$('#pcX',sc).onclick=close;$('#pcC',sc).onclick=close;$('#pcO',sc).onclick=()=>{cb(cur());close()};
  sync();
}

/* ---------- controls ---------- */
const stPct=v=>Math.round(v*100)+'%';
const stDeg=v=>Math.round(v)+'°';
const stNum=(o,k)=>({t:'range',k});
const TT={
  edit:['✏️','edit',L=>stEditText(L)],del:['🗑️','delete',()=>stDelete()],copy:['📄','copy',()=>stDup()],front:['⬆️','to front',()=>stOrder(1)],back:['⬇️','to back',()=>stOrder(-1)],
  pos:['✥','position',null,()=>[{t:'btns',items:[['◀ Left',L=>{stPush();L.x-=ST.w*.01;stRedraw()}],['Right ▶',L=>{stPush();L.x+=ST.w*.01;stRedraw()}],['▲ Up',L=>{stPush();L.y-=ST.h*.01;stRedraw()}],['Down ▼',L=>{stPush();L.y+=ST.h*.01;stRedraw()}]]},{t:'btns',items:[['Centre across',L=>{stPush();L.x=ST.w/2;stRedraw()}],['Centre down',L=>{stPush();L.y=ST.h/2;stRedraw()}]]}]],
  rel:['⊹','relative position',null,()=>[{t:'btns',items:[['Left',L=>stAlign(L,'l')],['Middle',L=>stAlign(L,'c')],['Right',L=>stAlign(L,'r')],['Top',L=>stAlign(L,'t')],['Centre',L=>stAlign(L,'m')],['Bottom',L=>stAlign(L,'b')]]}]],
  size:['🔠','size',null,()=>[{t:'range',k:'size',l:'Size',min:10,max:500,step:1,f:v=>Math.round(v)}]],
  padd:['▭','padding',null,()=>[{t:'range',k:'bgc.pad',l:'Padding',min:0,max:120,step:1,f:v=>Math.round(v)}]],
  color:['🎨','color',null,()=>[{t:'color',k:'color'}]],
  tex:['🧱','texture',null,()=>[{t:'choice',k:'tex',opts:STT.map((n,i)=>[i,n])},{t:'color',k:'color'}]],
  opacity:['◐','opacity',null,()=>[{t:'range',k:'op',l:'Opacity',min:0,max:1,step:.01,f:stPct}]],
  rotate:['⟳','rotate',null,()=>[{t:'range',k:'rot',l:'Rotate',min:-180,max:180,step:1,f:stDeg},{t:'btns',items:[['−90°',L=>{stPush();L.rot=(L.rot||0)-90;stRedraw()}],['Reset',L=>{stPush();L.rot=0;stRedraw();stPanel()}],['+90°',L=>{stPush();L.rot=(L.rot||0)+90;stRedraw()}]]}]],
  mask:['🖼️','mask',null,()=>[{t:'btns',items:[['Fill letters with a picture',L=>stPickImage(async c=>{stPush();const id=stAddImg(c);L.fillImg=id;stRedraw()})],['Remove picture',L=>{stPush();L.fillImg=0;stRedraw()}]]}]],
  font:['Ab','font',null,()=>[{t:'choice',k:'font',opts:STF.map((f,i)=>[i,f[0]])}]],
  style:['B','style',null,()=>[{t:'toggle',k:'bold',l:'Bold'},{t:'toggle',k:'italic',l:'Italic'},{t:'toggle',k:'under',l:'Underline'},{t:'toggle',k:'caps',l:'ALL CAPITALS'}]],
  curve:['⌒','curve',null,()=>[{t:'range',k:'curve',l:'Curve',min:-360,max:360,step:1,f:stDeg}]],
  bgc:['🅣','background',null,()=>[{t:'toggle',k:'bgc.on',l:'Show a plate behind the text'},{t:'color',k:'bgc.c'},{t:'range',k:'bgc.pad',l:'Padding',min:0,max:120,step:1,f:v=>Math.round(v)},{t:'range',k:'bgc.r',l:'Corner',min:0,max:100,step:1,f:v=>Math.round(v)}]],
  align:['≡','align',null,()=>[{t:'choice',k:'align',opts:[['left','Left'],['center','Centre'],['right','Right']]}]],
  spacing:['↔','spacing',null,()=>[{t:'range',k:'sp',l:'Letter spacing',min:-10,max:80,step:1,f:v=>Math.round(v)}]],
  lh:['↕','line spacing',null,()=>[{t:'range',k:'lh',l:'Line spacing',min:.6,max:3,step:.05,f:v=>v.toFixed(2)}]],
  stroke:['◯','stroke',null,()=>[{t:'toggle',k:'stroke.on',l:'Outline'},{t:'color',k:'stroke.c'},{t:'range',k:'stroke.w',l:'Width',min:1,max:40,step:1,f:v=>Math.round(v)}]],
  shadow:['◍','shadow',null,()=>[{t:'toggle',k:'sh.on',l:'Shadow'},{t:'color',k:'sh.c'},{t:'range',k:'sh.x',l:'Across',min:-40,max:40,step:1,f:v=>Math.round(v)},{t:'range',k:'sh.y',l:'Down',min:-40,max:40,step:1,f:v=>Math.round(v)},{t:'range',k:'sh.b',l:'Blur',min:0,max:60,step:1,f:v=>Math.round(v)}]],
  inner:['◉','inner shadow',null,()=>[{t:'toggle',k:'inn.on',l:'Inner shadow'},{t:'color',k:'inn.c'},{t:'range',k:'inn.x',l:'Across',min:-20,max:20,step:1,f:v=>Math.round(v)},{t:'range',k:'inn.y',l:'Down',min:-20,max:20,step:1,f:v=>Math.round(v)},{t:'range',k:'inn.b',l:'Blur',min:0,max:40,step:1,f:v=>Math.round(v)}]],
  emboss:['⬤','emboss',null,()=>[{t:'toggle',k:'emb',l:'Emboss (raised edges)'}]],
  persp:['▱','perspective',null,()=>[{t:'range',k:'persp',l:'Perspective',min:-1,max:1,step:.02,f:v=>v.toFixed(2)}]],
  rot3:['🧊','3d rotate',null,()=>[{t:'range',k:'ry',l:'Turn sideways',min:-1,max:1,step:.02,f:v=>v.toFixed(2)},{t:'range',k:'rx',l:'Tilt',min:-1,max:1,step:.02,f:v=>v.toFixed(2)}]],
  d3:['🔳','3d text',null,()=>[{t:'toggle',k:'d3.on',l:'3D depth'},{t:'color',k:'d3.c'},{t:'range',k:'d3.depth',l:'Depth',min:2,max:60,step:1,f:v=>Math.round(v)}]],
  fl:['🪞','3d shadow',null,()=>[{t:'toggle',k:'fl',l:'Shadow on the floor'},{t:'toggle',k:'refl',l:'Mirror reflection'}]]
};
const TEXT_TOOLS=['edit','del','copy','front','back','pos','rel','size','padd','color','tex','opacity','rotate','mask','font','style','curve','bgc','align','spacing','lh','stroke','shadow','inner','emboss','persp','rot3','d3','fl'];
const OBJ_TOOLS={
  fill:['🎨','fill',null,L=>L.type==='shape'&&!/^(line|arrow|bezier)$/.test(L.kind)?[{t:'color',k:'fill'}]:null],
  line:['✒️','line',null,L=>L.type==='shape'?[{t:'toggle',k:'st.on',l:'Outline'},{t:'color',k:'st.c'},{t:'range',k:'st.w',l:'Thickness',min:1,max:60,step:1,f:v=>Math.round(v)}]:null],
  w:['↔','width',null,L=>L.type==='shape'||L.type==='image'?[{t:'range',k:'w',l:'Width',min:20,max:2000,step:1,f:v=>Math.round(v)}].concat(/^(line|arrow|bezier)$/.test(L.kind||'')?[]:[{t:'range',k:'h',l:'Height',min:20,max:2000,step:1,f:v=>Math.round(v)}]):null],
  scale:['🔠','size',null,L=>[{t:'range',k:'s',l:'Size',min:.1,max:6,step:.02,f:v=>v.toFixed(2)+'×'}]],
  corner:['⌜','corner',null,L=>L.type==='shape'&&L.kind==='round'?[{t:'range',k:'r',l:'Corner',min:0,max:.5,step:.01,f:v=>Math.round(v*200)+'%'}]:null],
  bend:['〰️','bend',null,L=>L.type==='shape'&&/^(line|arrow|bezier)$/.test(L.kind)?[{t:'range',k:'bend',l:'Bend',min:-2,max:2,step:.05,f:v=>v.toFixed(2)}]:null],
  shadow:['◍','shadow',null,L=>L.sh?TT.shadow[3]().filter(x=>x.k!=='sh.on'||true):null]
};
function stToolsFor(L,tab){
  if(tab==='text')return L&&L.type==='text'?TEXT_TOOLS:[];
  return null;
}
function stCtlHtml(specs,tgt){
  return specs.map((s,i)=>{
    const v=s.k?stGet(tgt,s.k):null;
    if(s.t==='range')return `<label class="rg2"><span>${esc(s.l||'')} <b>${s.f?s.f(+v):Math.round(v*100)/100}</b></span><input type="range" data-c="${i}" min="${s.min}" max="${s.max}" step="${s.step||1}" value="${v}"></label>`;
    if(s.t==='toggle')return `<label class="check"><input type="checkbox" data-c="${i}"${v?' checked':''}><span>${esc(s.l)}</span></label>`;
    if(s.t==='color')return `<div class="stsw" data-c="${i}">${STP.map(c=>`<button class="sw${String(v).toLowerCase()===c?' on':''}" data-col="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}<button class="sw plus" data-pick="1" aria-label="More colours">+</button></div>`;
    if(s.t==='choice')return `<div class="seg" data-c="${i}">${s.opts.map(([o,l])=>`<button data-o="${o}" aria-pressed="${String(v)===String(o)}">${esc(l)}</button>`).join('')}</div>`;
    if(s.t==='btns')return `<div class="seg">${s.items.map((it,j)=>`<button data-b="${i}.${j}">${esc(it[0])}</button>`).join('')}</div>`;
    if(s.t==='html')return s.h;
    return '';
  }).join('');
}
function stCtlBind(box,specs,tgt,after){
  let hot=false;
  const setv=(s,v)=>{if(s.set)s.set(tgt,v);else stSet(tgt,s.k,v)};
  box.oninput=e=>{
    const el=e.target;if(el.type!=='range'||el.dataset.c==null)return;const s=specs[+el.dataset.c];if(!s)return;
    if(!hot){stPush();hot=true}setv(s,+el.value);const b=el.closest('label').querySelector('b');if(b)b.textContent=s.f?s.f(+el.value):Math.round(el.value*100)/100;stRedraw();
  };
  box.onchange=e=>{
    const el=e.target;if(el.type==='range'){hot=false;stAuto();return}
    if(el.type==='checkbox'&&el.dataset.c!=null){const s=specs[+el.dataset.c];stPush();setv(s,el.checked);stRedraw();if(after)after()}
  };
  box.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.col){const g=b.closest('[data-c]'),s=specs[+g.dataset.c];stPush();setv(s,b.dataset.col);if(after)after('keep');stRedraw();return}
    if(b.dataset.pick){const g=b.closest('[data-c]'),s=specs[+g.dataset.c];stPickColor(stGet(tgt,s.k),c=>{stPush();setv(s,c);if(after)after('keep');stRedraw()});return}
    if(b.dataset.o!=null){const g=b.closest('[data-c]'),s=specs[+g.dataset.c];let o=b.dataset.o;if(!isNaN(+o)&&o!=='')o=+o;stPush();setv(s,o);stRedraw();if(after)after();return}
    if(b.dataset.b){const [i,j]=b.dataset.b.split('.').map(Number);specs[i].items[j][1](tgt)}
  };
}
function stToolBtns(list,cur){return list.map(k=>{const t=TT[k]||OBJ_TOOLS[k];return `<button data-tool="${k}" aria-pressed="${cur===k}"><span class="em">${t[0]}</span>${esc(t[1])}</button>`}).join('')}
function stPanel(){
  const root=ST.root;if(!root)return;
  const L=stSel(),tools=$('#stTools',root),ctl=$('#stCtl',root);
  $$('#stTabs button',root).forEach(b=>b.setAttribute('aria-current',String(b.dataset.t===ST.tab)));
  stFit();
  if(ST.draw){tools.innerHTML='';stDrawUi(ctl);return}
  ctl.innerHTML='';ctl.onclick=ctl.oninput=ctl.onchange=null;
  let list=[],tgtFn=null;
  const tab=ST.tab;
  if(tab==='styles'){tools.innerHTML='';ctl.innerHTML=stPresetHtml();ctl.onclick=e=>{const b=e.target.closest('[data-pre]');if(b)stApplyPreset(+b.dataset.pre)};return}
  if(tab==='text'){
    if(!L||L.type!=='text'){tools.innerHTML='';ctl.innerHTML=`<p class="note" style="margin:0">Tap + then Text to add some words, or tap text on the picture to change it.</p><button class="btn primary" id="stNewText">Add text</button>`;$('#stNewText',ctl).onclick=()=>stAddText();return}
    list=TEXT_TOOLS;
  }else if(tab==='shapes'){
    list=['__stickers','__import','__draw','__shapes','__bezier','__arrow'];
    if(L&&L.type!=='text'&&L.type!=='draw')list=list.concat(['|','fill','line','w','scale','corner','bend','shadow','del','copy','front','back','opacity','rotate'].filter(k=>k==='|'||!OBJ_TOOLS[k]||OBJ_TOOLS[k][3](L)||false||TT[k]));
  }else if(tab==='bg')list=['__bgcolor','__transparent','__size','__crop','__bgimage','__camera','__pages'];
  else if(tab==='fx')list=['__rotate','__vig','__noise','__stripes','__bri','__con','__hue','__sat'];
  const META={__stickers:['🌟','stickers'],__import:['🖼️','import'],__draw:['🖌️','draw'],__shapes:['🔷','shapes'],__bezier:['〰️','bezier'],__arrow:['➡️','arrow'],
    __bgcolor:['🎨','color'],__transparent:['🏁','transparent'],__size:['📐','image size'],__crop:['✂️','crop'],__bgimage:['🖼️','image'],__camera:['📸','from camera'],__pages:['📃','my pages'],
    __rotate:['🔄','rotate'],__vig:['⚫','vignette'],__noise:['▒','noise'],__stripes:['▨','stripes'],__bri:['☀️','brightness'],__con:['◐','contrast'],__hue:['🌈','hue'],__sat:['💧','saturation']};
  tools.innerHTML=list.map(k=>{
    if(k==='|')return '<i class="stsep"></i>';
    const t=META[k]||TT[k]||OBJ_TOOLS[k];return `<button data-tool="${k}" aria-pressed="${ST.tool===k}"><span class="em">${t[0]}</span>${esc(t[1])}</button>`}).join('');
  tools.onclick=e=>{const b=e.target.closest('button[data-tool]');if(b)stTool(b.dataset.tool)};
  stToolPanel();
}
const FXK={__vig:['vig','Vignette'],__noise:['noise','Noise'],__stripes:['stripes','Stripes'],__bri:['bri','Brightness'],__con:['con','Contrast'],__hue:['hue','Hue'],__sat:['sat','Saturation']};
function stTool(k){
  const L=stSel();
  if(k==='__rotate'){stRotateAll();return}
  if(k==='__transparent'){stPush();ST.bg.t='transparent';stRedraw();toast('Transparent background. Export as PNG to keep it.');return}
  if(k==='__import'){stPickImage(c=>{stPush();const l=stImageLayer(stAddImg(c));ST.layers.push(l);ST.sel=l.id;stPanel();stRedraw()});return}
  if(k==='__draw'){stDrawStart();return}
  if(k==='__bezier'||k==='__arrow'){stPush();const l=stShape(k==='__bezier'?'bezier':'arrow');ST.layers.push(l);ST.sel=l.id;ST.tool=null;stPanel();stRedraw();return}
  if(k==='__bgimage'){stPickImage(c=>stSetBgImage(c,true));return}
  if(k==='__camera'){stPickImage(c=>stSetBgImage(c,true),true);return}
  if(TT[k]&&TT[k][2]){TT[k][2](L);return}
  ST.tool=ST.tool===k?null:k;stPanel();
}
function stToolPanel(){
  const root=ST.root,ctl=$('#stCtl',root),L=stSel(),k=ST.tool;
  $$('#stTools button',root).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===k)));
  if(!k){
    if(ST.tab==='shapes'&&!L)ctl.innerHTML='<p class="note" style="margin:0">Pick stickers, shapes, bezier or arrow to add one. Tap an object on the picture to change its colour, size and outline.</p>';
    else if(ST.tab==='bg')ctl.innerHTML='<p class="note" style="margin:0">Choose a colour, a size, or a picture for the background. "My pages" uses one of your scans.</p>';
    else if(ST.tab==='fx')ctl.innerHTML='<p class="note" style="margin:0">Effects apply to the whole picture.</p>';
    else if(ST.tab==='text')ctl.innerHTML='<p class="note" style="margin:0">Pick a tool below to change the selected text.</p>';
    return;
  }
  if(k==='__stickers'){stStickerUi(ctl);return}
  if(k==='__shapes'){ctl.innerHTML=`<div class="stgal">${Object.entries(STS).map(([id,n])=>`<button data-shape="${id}" aria-label="${n}"><canvas width="56" height="56" data-sh="${id}"></canvas></button>`).join('')}</div>`;
    $$('canvas[data-sh]',ctl).forEach(cv=>{const c=cv.getContext('2d');c.translate(28,28);stPath(c,cv.dataset.sh,40,40,.2);c.fillStyle='#8aa4ff';c.fill()});
    ctl.onclick=e=>{const b=e.target.closest('[data-shape]');if(!b)return;stPush();const l=stShape(b.dataset.shape);ST.layers.push(l);ST.sel=l.id;ST.tool=null;stPanel();stRedraw()};return}
  if(k==='__bgcolor'){const specs=[{t:'color',k:'c'}];ctl.innerHTML=stCtlHtml(specs,ST.bg);stCtlBind(ctl,specs,ST.bg,()=>{ST.bg.t='color';stPanel0()});return}
  if(FXK[k]){const [key,lab]=FXK[k],specs=[{t:'range',k:key,l:lab,min:key==='vig'||key==='noise'||key==='stripes'?0:-100,max:key==='hue'?180:100,step:1,f:v=>Math.round(v)}];
    if(key==='hue')specs[0].min=-180;ctl.innerHTML=stCtlHtml(specs,ST.fx);stCtlBind(ctl,specs,ST.fx);return}
  if(k==='__size'){stSizeUi(ctl);return}
  if(k==='__crop'){stCropUi(ctl);return}
  if(k==='__pages'){
    const pg=ordered();ctl.innerHTML=pg.length?`<div class="stgal">${pg.map((p,i)=>`<button data-pg="${p.id}" aria-label="Page ${i+1}"><img alt="" src="${S.thumbs.get(p.id)||''}"></button>`).join('')}</div>`:'<p class="note" style="margin:0">No scanned pages yet. Take or import some first.</p>';
    ctl.onclick=async e=>{const b=e.target.closest('[data-pg]');if(!b)return;const rec=S.pages.find(p=>p.id===b.dataset.pg);if(!rec)return;stSetBgImage(await renderPage(rec,2400),true)};return}
  // layer tools
  if(!L){ctl.innerHTML='';return}
  const t=TT[k]||OBJ_TOOLS[k];let specs=null;
  if(TT[k])specs=t[3]?t[3](L):null;else specs=t[3](L);
  if(!specs){ctl.innerHTML='<p class="note" style="margin:0">Not available for this object.</p>';return}
  ctl.innerHTML=stCtlHtml(specs,L);stCtlBind(ctl,specs,L,m=>{if(m==='keep'){$$('.stsw .sw',ctl).forEach(()=>{});}stToolPanelKeep()});
}
function stPanel0(){stToolPanel()}
function stToolPanelKeep(){
  // refresh highlighted swatch and slider labels without losing focus
  const root=ST.root,ctl=$('#stCtl',root),k=ST.tool,L=stSel();if(!k)return;
  const t=TT[k]||OBJ_TOOLS[k];if(!t||!L)return;
  const specs=TT[k]?(t[3]?t[3](L):null):t[3](L);if(!specs)return;
  $$('.stsw',ctl).forEach(g=>{const s=specs[+g.dataset.c];if(!s)return;const v=String(stGet(L,s.k)).toLowerCase();$$('.sw',g).forEach(b=>b.classList.toggle('on',b.dataset.col===v))});
  $$('.seg[data-c]',ctl).forEach(g=>{const s=specs[+g.dataset.c];if(!s)return;const v=String(stGet(L,s.k));$$('button',g).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.o===v)))});
}
function stStickerUi(ctl){
  const sub=ST.stk||'stickers';
  ctl.innerHTML=`<div class="seg" id="stSub"><button data-s="stickers" aria-pressed="${sub==='stickers'}">Stickers</button><button data-s="emojis" aria-pressed="${sub==='emojis'}">Emojis</button></div><div class="stgal" id="stGal"></div>`;
  const gal=$('#stGal',ctl);
  if(sub==='emojis')gal.innerHTML=STE.map(e=>`<button data-e="${e}" aria-label="Emoji ${e}">${e}</button>`).join('');
  else{gal.innerHTML=STX.map(k=>`<button data-k="${k}"><canvas width="64" height="64" data-sk="${k}"></canvas></button>`).join('');
    $$('canvas[data-sk]',gal).forEach(cv=>{const c=cv.getContext('2d');c.translate(32,32);stDrawSticker(c,{kind:cv.dataset.sk,size:56,sh:{on:false}},1)})}
  ctl.onclick=e=>{
    const sb=e.target.closest('#stSub button');if(sb){ST.stk=sb.dataset.s;stStickerUi(ctl);return}
    const b=e.target.closest('[data-e],[data-k]');if(!b)return;stPush();
    const l=b.dataset.e?stSticker('',b.dataset.e):stSticker(b.dataset.k);ST.layers.push(l);ST.sel=l.id;ST.tool=null;stPanel();stRedraw();
  };
}
function stSizeUi(ctl){
  ctl.innerHTML=`<div class="stgal wide">${STSIZES.map((s,i)=>`<button data-sz="${i}"><b>${s[0]}</b><small>${s[1]}×${s[2]}</small></button>`).join('')}</div>
  <div class="row"><label class="f grow">Width<input type="text" inputmode="numeric" id="stW" value="${ST.w}"></label><label class="f grow">Height<input type="text" inputmode="numeric" id="stH" value="${ST.h}"></label><button class="btn primary" id="stSz" style="align-self:end">Apply</button></div>`;
  ctl.onclick=e=>{
    const b=e.target.closest('[data-sz]');if(b){const s=STSIZES[+b.dataset.sz];stResize(s[1],s[2]);stSizeUi(ctl);return}
    if(e.target.id==='stSz'){const w=Math.max(100,Math.min(4000,parseInt($('#stW',ctl).value)||ST.w)),h=Math.max(100,Math.min(4000,parseInt($('#stH',ctl).value)||ST.h));stResize(w,h);stSizeUi(ctl)}
  };
}
function stResize(nw,nh){
  stPush();const kx=nw/ST.w,ky=nh/ST.h,k=Math.min(kx,ky);
  for(const L of ST.layers){if(L.type==='draw'){L.strokes.forEach(s=>{s.p=s.p.map(q=>[q[0]*kx,q[1]*ky]);s.w*=k});continue}L.x*=kx;L.y*=ky;L.s*=k}
  ST.w=nw;ST.h=nh;stFit();stRedraw();
}
function stCropUi(ctl){
  const cr={l:0,r:0,t:0,b:0};
  const specs=[{t:'range',k:'l',l:'Cut from left',min:0,max:60,step:1,f:v=>v+'%'},{t:'range',k:'r',l:'Cut from right',min:0,max:60,step:1,f:v=>v+'%'},{t:'range',k:'t',l:'Cut from top',min:0,max:60,step:1,f:v=>v+'%'},{t:'range',k:'b',l:'Cut from bottom',min:0,max:60,step:1,f:v=>v+'%'},{t:'btns',items:[['Apply crop',()=>{
    if(!(cr.l||cr.r||cr.t||cr.b)){toast('Move a slider first.');return}
    stPush();const full=stCv(ST.w,ST.h),c=full.getContext('2d');stRenderBg(c,1);
    const x0=Math.round(ST.w*cr.l/100),y0=Math.round(ST.h*cr.t/100),nw=Math.round(ST.w*(1-(cr.l+cr.r)/100)),nh=Math.round(ST.h*(1-(cr.t+cr.b)/100));
    const nb=stCv(nw,nh);nb.getContext('2d').drawImage(full,x0,y0,nw,nh,0,0,nw,nh);
    if(ST.bg.t!=='transparent'){const id=stAddImg(nb);ST.bg={t:'image',c:ST.bg.c,img:id}}
    for(const L of ST.layers){if(L.type==='draw'){L.strokes.forEach(s=>{s.p=s.p.map(q=>[q[0]-x0,q[1]-y0])});continue}L.x-=x0;L.y-=y0}
    ST.w=nw;ST.h=nh;ST.sel=null;stFit();stRedraw();stPanel();toast('Cropped')}]]}];
  ctl.innerHTML=stCtlHtml(specs,cr);stCtlBind(ctl,specs,cr);
}
function stRotateAll(){
  stPush();const ow=ST.w,oh=ST.h;
  if(ST.bg.t==='image'&&ST.imgs.get(ST.bg.img)){const im=ST.imgs.get(ST.bg.img),r=stCv(im.height,im.width),x=r.getContext('2d');x.translate(im.height,0);x.rotate(Math.PI/2);x.drawImage(im,0,0);ST.bg={...ST.bg,img:stAddImg(r)}}
  for(const L of ST.layers){
    if(L.type==='draw'){L.strokes.forEach(s=>{s.p=s.p.map(q=>[oh-q[1],q[0]])});continue}
    const x=L.x,y=L.y;L.x=oh-y;L.y=x;L.rot=(L.rot||0)+90;
  }
  ST.w=oh;ST.h=ow;stFit();stRedraw();
}
function stAlign(L,m){
  stPush();const b=stBounds(L),hw=b.w*L.s/2,hh=b.h*L.s/2;
  if(m==='l')L.x=hw+ST.w*.03;if(m==='r')L.x=ST.w-hw-ST.w*.03;if(m==='c')L.x=ST.w/2;
  if(m==='t')L.y=hh+ST.h*.03;if(m==='b')L.y=ST.h-hh-ST.h*.03;if(m==='m')L.y=ST.h/2;
  stRedraw();
}

/* ---------- layer operations ---------- */
function stAddImg(c){const id=ST.iid++;ST.imgs.set(id,c);return id}
function stAddText(txt){stPush();const l=stText(txt);ST.layers.push(l);ST.sel=l.id;ST.tab='text';ST.tool=null;stPanel();stRedraw();return l}
function stDelete(){const L=stSel();if(!L)return;stPush();ST.layers=ST.layers.filter(l=>l!==L);ST.sel=null;ST.tool=null;stFit();stPanel();stRedraw()}
function stDup(){const L=stSel();if(!L)return;stPush();const n=stClone(L);n.id=ST.nid++;n.x+=ST.w*.04;n.y+=ST.h*.04;ST.layers.splice(ST.layers.indexOf(L)+1,0,n);ST.sel=n.id;stRedraw();stPanel()}
function stOrder(d){const L=stSel();if(!L)return;stPush();const i=ST.layers.indexOf(L);ST.layers.splice(i,1);if(d>0)ST.layers.push(L);else ST.layers.unshift(L);stRedraw();toast(d>0?'Moved to the front':'Moved to the back')}
function stPickImage(cb,camera){
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';if(camera)inp.setAttribute('capture','environment');
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;try{cb(await stBlobToCanvas(f,2400))}catch(e){toast('That picture could not be read.')}};inp.click();
}
function stBlobToCanvas(blob,max){
  return new Promise((res,rej)=>{const u=URL.createObjectURL(blob),im=new Image();
    im.onload=()=>{const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=stCv(im.naturalWidth*k,im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c)};
    im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('bad image'))};im.src=u});
}
function stSetBgImage(c,resize){
  stPush();const id=stAddImg(c);ST.bg={t:'image',c:ST.bg.c,img:id};
  if(resize){const k=Math.min(1,2000/Math.max(c.width,c.height));const nw=Math.round(c.width*k),nh=Math.round(c.height*k);if(!ST.layers.length){ST.w=nw;ST.h=nh}else stResize(nw,nh)}
  stFit();stRedraw();
}
function stEditText(L){
  if(!L||L.type!=='text')return;stPush();
  const sc=document.createElement('div');sc.className='scrim';sc.style.zIndex=60;
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Edit text"><div class="hd"><h2>Edit text</h2></div><div class="bd"><textarea id="etT" rows="4" style="width:100%;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);padding:12px;font:16px/1.4 var(--font)"></textarea></div><div class="ft"><button class="btn primary" id="etO">Done</button></div></div>`;
  document.body.appendChild(sc);const t=$('#etT',sc);t.value=L.text;t.focus();t.select();
  t.oninput=()=>{L.text=t.value||' ';stRedraw()};$('#etO',sc).onclick=()=>{sc.remove();stPanel()};
}

/* ---------- drawing ---------- */
function stDrawStart(){
  stPush();let L=stSel();if(!L||L.type!=='draw'){L={id:ST.nid++,type:'draw',strokes:[],op:1,hide:false};ST.layers.push(L)}
  ST.sel=null;ST.draw={layer:L,color:'#ffffff',size:Math.round(ST.w*.012),er:false,cur:null};ST.tool=null;stPanel();stRedraw();
}
function stDrawUi(ctl){
  const D=ST.draw;
  ctl.innerHTML=`<div class="row"><button class="btn sm" data-d="undo">↩ Undo stroke</button><button class="btn sm" data-d="reset">⟲ Clear</button><button class="btn sm" data-d="er" aria-pressed="${D.er}">🧽 Eraser</button><span class="grow"></span><button class="btn sm" data-d="cancel">${ic('close')} Cancel</button><button class="btn sm primary" data-d="ok">${ic('check')} Done</button></div>
  <div class="stsw">${STP.map(c=>`<button class="sw${D.color===c&&!D.er?' on':''}" data-col="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}<button class="sw plus" data-pick="1" aria-label="More colours">+</button></div>
  <label class="rg2"><span>Pen size <b>${D.size}</b></span><input type="range" id="stPen" min="2" max="${Math.round(ST.w*.08)}" step="1" value="${D.size}"></label>`;
  ctl.oninput=e=>{if(e.target.id==='stPen'){D.size=+e.target.value;e.target.closest('label').querySelector('b').textContent=D.size}};
  ctl.onchange=null;
  ctl.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.col){D.color=b.dataset.col;D.er=false;stDrawUi(ctl);return}
    if(b.dataset.pick){stPickColor(D.color,c=>{D.color=c;D.er=false;stDrawUi(ctl)});return}
    const a=b.dataset.d;
    if(a==='undo'){D.layer.strokes.pop();stRedraw()}
    else if(a==='reset'){D.layer.strokes.length=0;stRedraw()}
    else if(a==='er'){D.er=!D.er;stDrawUi(ctl)}
    else if(a==='ok'){if(!D.layer.strokes.length)ST.layers=ST.layers.filter(l=>l!==D.layer);ST.draw=null;stFit();stPanel();stRedraw()}
    else if(a==='cancel'){ST.draw=null;stUndo()}
  };
}

/* ---------- text style presets ---------- */
const STPRE=[
 ['Default',L=>{}],['THIN',L=>{L.font=1;L.caps=true;L.sp=8;L.size*=.8}],['Ink',L=>{L.font=1;L.caps=true;L.sp=8;L.color='#111111';L.size*=.8}],
 ['Calm',L=>{L.font=5;L.caps=true;L.bgc.on=true;L.bgc.c='#c4262e';L.bgc.pad=26;L.bgc.r=8}],
 ['MEME',L=>{L.font=5;L.caps=true;L.stroke.on=true;L.stroke.w=8;L.stroke.c='#000000'}],
 ['3D',L=>{L.font=7;L.bold=true;L.d3.on=true;L.d3.depth=14;L.d3.c='#6b6b6b';L.sh.on=true}],
 ['Curved',L=>{L.font=1;L.curve=150;L.sp=6;L.caps=true}],
 ['Vivid',L=>{L.font=6;L.tex=6;L.size*=1.3;L.sh.on=true;L.sh.c='#00000099'}],
 ['Old',L=>{L.font=8;L.caps=true;L.color='#c0392b';L.sh.on=true;L.sh.x=2;L.sh.y=3;L.sh.b=4;L.emb=true}],
 ['Reflect',L=>{L.font=7;L.bold=true;L.caps=true;L.tex=5;L.refl=true}],
 ['Shiny',L=>{L.font=7;L.bold=true;L.caps=true;L.tex=4;L.stroke.on=true;L.stroke.w=2;L.stroke.c='#5a3d00'}],
 ['Inner',L=>{L.font=5;L.caps=true;L.color='#ffffff';L.inn.on=true}],
 ['Neon',L=>{L.font=7;L.color='#ffffff';L.stroke.on=true;L.stroke.w=2;L.stroke.c='#00e5ff';L.sh.on=true;L.sh.x=0;L.sh.y=0;L.sh.b=26;L.sh.c='#00e5ff'}],
 ['Rainbow',L=>{L.font=7;L.bold=true;L.tex=8;L.sh.on=true}],
 ['Floor',L=>{L.font=7;L.bold=true;L.fl=true;L.color='#ffeb3b'}]
];
let stThumbs=null;
function stPresetHtml(){
  if(!stThumbs){
    stThumbs=STPRE.map(([n,fn])=>{
      const L=stText('Aa');L.size=40;L.x=0;L.y=0;fn(L);L.size=Math.min(L.size,46);
      const r=stTextRender(L,1),cv=stCv(88,88),c=cv.getContext('2d');c.fillStyle=n==='Ink'?'#e8e8e8':'#2c3a47';c.fillRect(0,0,88,88);
      const k=Math.min(1,76/r.cv.width,76/r.cv.height);c.drawImage(r.cv,44-r.ax*k,44-r.ay*k,r.cv.width*k,r.cv.height*k);return cv.toDataURL()});
  }
  return `<div class="stgal">${STPRE.map(([n],i)=>`<button data-pre="${i}" aria-label="${n}" style="padding:0"><img alt="${n}" src="${stThumbs[i]}"></button>`).join('')}</div><p class="note" style="margin:0">Tap a style to use it on the selected text, or to add new text with that style.</p>`;
}
function stApplyPreset(i){
  stPush();let L=stSel();
  if(!L||L.type!=='text'){L=stText();ST.layers.push(L);ST.sel=L.id}
  const n=stText(L.text);n.size=L.size;['x','y','rot','s','op','id'].forEach(k=>n[k]=L[k]);STPRE[i][1](n);Object.assign(L,n);
  stRedraw();stPanel();
}

/* ---------- layers sheet, menus, export, projects ---------- */
function stLayersSheet(){
  const sc=document.createElement('div');sc.className='scrim';sc.style.zIndex=55;
  const draw=()=>{
    const rows=ST.layers.slice().reverse().map(L=>`<div class="item" data-id="${L.id}" style="${L.id===ST.sel?'outline:2px solid var(--accent)':''}"><button class="grow" data-a="sel" style="text-align:left;display:flex;gap:10px;align-items:center"><span class="em">${L.type==='text'?'🔤':L.type==='shape'?'🔷':L.type==='sticker'?(L.emoji||'🌟'):L.type==='image'?'🖼️':'🖌️'}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(L.type==='text'?L.text.replace(/\n/g,' '):L.type==='shape'?STS[L.kind]||L.kind:L.type==='draw'?'Drawing':L.type==='image'?'Picture':'Sticker')}</span></button>
      <button class="btn sm" data-a="eye" aria-label="Show or hide">${L.hide?'🙈':'👁️'}</button><button class="btn sm" data-a="up" aria-label="Move up">▲</button><button class="btn sm" data-a="dn" aria-label="Move down">▼</button><button class="btn sm danger" data-a="del" aria-label="Delete layer">${ic('trash')}</button></div>`).join('');
    sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Layers"><div class="hd"><h2>🗂️ Layers</h2><button class="btn sm" id="lyX" aria-label="Close">${ic('close')}</button></div><div class="bd"><div class="list">${rows||'<p class="note">Nothing on the picture yet. Tap + to add text, a sticker or a shape.</p>'}</div></div></div>`;
    $('#lyX',sc).onclick=()=>sc.remove();
    $$('.item',sc).forEach(it=>it.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;const L=ST.layers.find(l=>l.id===+it.dataset.id);if(!L)return;const a=b.dataset.a;
      if(a==='sel'){if(L.type!=='draw'){ST.sel=L.id;ST.tool=null}sc.remove();stFit();stPanel();stRedraw();return}
      stPush();const i=ST.layers.indexOf(L);
      if(a==='eye')L.hide=!L.hide;
      else if(a==='up'&&i<ST.layers.length-1){ST.layers.splice(i,1);ST.layers.splice(i+1,0,L)}
      else if(a==='dn'&&i>0){ST.layers.splice(i,1);ST.layers.splice(i-1,0,L)}
      else if(a==='del'){ST.layers.splice(i,1);if(ST.sel===L.id)ST.sel=null}
      stRedraw();stPanel();draw();
    });
  };
  document.body.appendChild(sc);draw();
}
function stAddMenu(){
  const sc=document.createElement('div');sc.className='scrim';sc.style.zIndex=55;
  const it=[['🔤','Text',()=>stAddText()],['📅','Current date',()=>{const d=new Date(),l=stAddText(d.toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}));l.size=Math.round(ST.w*.06)}],['🌟','Sticker',()=>{ST.tab='shapes';ST.tool='__stickers';ST.sel=null;stPanel()}],['🔷','Shape',()=>{ST.tab='shapes';ST.tool='__shapes';ST.sel=null;stPanel()}],['🖼️','Picture from gallery',()=>stTool('__import')],['🖌️','Draw',()=>stDrawStart()]];
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Add"><div class="hd"><h2>Add to picture</h2><button class="btn sm" id="amX" aria-label="Close">${ic('close')}</button></div><div class="bd"><div class="htools">${it.map((x,i)=>`<button data-i="${i}"><span class="em">${x[0]}</span><b>${x[1]}</b></button>`).join('')}</div></div></div>`;
  document.body.appendChild(sc);$('#amX',sc).onclick=()=>sc.remove();
  sc.onclick=e=>{const b=e.target.closest('[data-i]');if(b){sc.remove();it[+b.dataset.i][2]()}else if(e.target===sc)sc.remove()};
}
function stMenu(){
  const sc=document.createElement('div');sc.className='scrim';sc.style.zIndex=55;
  const it=[['📸','Use picture from camera',()=>stTool('__camera')],['🖼️','Use picture from gallery',()=>stTool('__bgimage')],['📃','Use one of my pages',()=>{ST.tab='bg';ST.tool='__pages';stPanel()}],['📐','Image size',()=>{ST.tab='bg';ST.tool='__size';stPanel()}],['📤','Export picture',()=>stExport()],['💾','Save as project',()=>stSaveProject()],['📂','Open project',()=>stOpenProject()],['♻️','Recover autosave',()=>stRecover()],['⛶','Fullscreen',()=>{try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}catch(e){toast('Fullscreen is not available here.')}}],['🆕','Start a new picture',()=>stNew()]];
  sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Menu"><div class="hd"><h2>Studio menu</h2><button class="btn sm" id="mnX" aria-label="Close">${ic('close')}</button></div><div class="bd"><div class="list">${it.map((x,i)=>`<button class="item" data-i="${i}" style="text-align:left;display:flex;gap:12px;align-items:center;min-height:48px"><span class="em">${x[0]}</span><b>${x[1]}</b></button>`).join('')}</div></div></div>`;
  document.body.appendChild(sc);$('#mnX',sc).onclick=()=>sc.remove();
  sc.onclick=e=>{const b=e.target.closest('[data-i]');if(b){sc.remove();it[+b.dataset.i][2]()}else if(e.target===sc)sc.remove()};
}
function stNew(){
  stPush();ST.layers=[];ST.sel=null;ST.bg={t:'color',c:'#2f6f73',img:0};ST.fx={vig:0,noise:0,stripes:0,bri:0,con:0,hue:0,sat:0};ST.w=1080;ST.h=1080;ST.tool=null;stFit();stPanel();stRedraw();toast('New picture');
}
const STX2={fmt:'png',q:.9,scale:1,name:''};
function stExport(){
  ST.sel=null;stRedraw();
  const sc=document.createElement('div');sc.className='scrim';sc.style.zIndex=60;STX2.name=STX2.name||('Studio '+stamp());
  const draw=()=>{
    sc.innerHTML=`<div class="sheet" role="dialog" aria-label="Export picture"><div class="hd"><h2>📤 Export picture</h2><button class="btn sm" id="sxX" aria-label="Close">${ic('close')}</button></div><div class="bd">
    <label class="f">File name<input type="text" id="sxN" value="${esc(STX2.name)}"></label>
    <label class="f">Format<select id="sxF"><option value="png"${STX2.fmt==='png'?' selected':''}>PNG (keeps transparency)</option><option value="jpg"${STX2.fmt==='jpg'?' selected':''}>JPG (smaller)</option><option value="webp"${STX2.fmt==='webp'?' selected':''}>WEBP</option><option value="pdf"${STX2.fmt==='pdf'?' selected':''}>PDF (one page)</option></select></label>
    ${STX2.fmt==='jpg'||STX2.fmt==='webp'?`<label class="f">Quality: ${Math.round(STX2.q*100)}%<input type="range" id="sxQ" min="50" max="100" value="${Math.round(STX2.q*100)}" style="width:100%;accent-color:var(--accent)"></label>`:''}
    <label class="f">Size<select id="sxS">${[[.5,'Small (half)'],[1,'Default'],[1.5,'Large (1.5×)'],[2,'Extra large (2×)']].map(([v,l])=>`<option value="${v}"${STX2.scale===v?' selected':''}>${l}: ${Math.round(ST.w*v)}×${Math.round(ST.h*v)}</option>`).join('')}</select></label>
    ${ST.bg.t==='transparent'&&STX2.fmt!=='png'&&STX2.fmt!=='webp'?'<p class="note" style="margin:0">Transparent areas turn white in this format. Use PNG to keep them clear.</p>':''}
    <div class="prog" id="sxP" hidden><i></i></div></div>
    <div class="ft"><button class="btn primary" id="sxSave">${ic('save')} Save</button><button class="btn" id="sxShare">${ic('share')} Share</button><button class="btn" id="sxPage">📃 Add to my pages</button></div></div>`;
    $('#sxX',sc).onclick=()=>sc.remove();$('#sxN',sc).oninput=e=>STX2.name=e.target.value;
    $('#sxF',sc).onchange=e=>{STX2.fmt=e.target.value;draw()};$('#sxS',sc).onchange=e=>STX2.scale=+e.target.value;
    const q=$('#sxQ',sc);if(q)q.oninput=e=>{STX2.q=e.target.value/100;e.target.parentElement.firstChild.textContent='Quality: '+e.target.value+'%'};
    const make=async()=>{
      const k=Math.min(STX2.scale,4000*2/Math.max(ST.w,ST.h)),cv=stCompose(k);
      if(STX2.fmt==='jpg'||STX2.fmt==='pdf'){const w=stCv(cv.width,cv.height),x=w.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w.width,w.height);x.drawImage(cv,0,0);return encodeCanvases([w],STX2.fmt,{name:STX2.name,quality:STX2.q,size:'a4',margin:0,multi:'zip'})}
      return encodeCanvases([cv],STX2.fmt,{name:STX2.name,quality:STX2.q,size:'a4',margin:0,multi:'zip'});
    };
    const busy=on=>{$$('.ft .btn',sc).forEach(b=>b.disabled=on);$('#sxP',sc).hidden=!on;if(on)$('#sxP i',sc).style.width='60%'};
    $('#sxSave',sc).onclick=async()=>{busy(true);try{const items=await make(),recs=await saveToFiles(items);sc.remove();showResult(items,recs,'Picture ready')}catch(e){busy(false);toast('Export failed. '+(e.message||''))}};
    $('#sxShare',sc).onclick=async()=>{busy(true);try{const items=await make();await saveToFiles(items);busy(false);await shareItems(items)}catch(e){busy(false);toast('Export failed. '+(e.message||''))}};
    $('#sxPage',sc).onclick=async()=>{busy(true);try{const cv=stCompose(Math.min(1,2400/Math.max(ST.w,ST.h))),w=stCv(cv.width,cv.height),x=w.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w.width,w.height);x.drawImage(cv,0,0);const blob=await toBlob(w,'image/jpeg',.92);const rec=await addPage(blob,{recent:true,enhance:false});S.justAdded=rec.id;renderAll();sc.remove();toast('Added to your pages')}catch(e){busy(false);toast('Could not add it. '+(e.message||''))}};
  };
  document.body.appendChild(sc);draw();
}
async function stProject(light){
  const used=new Set();if(ST.bg.t==='image')used.add(ST.bg.img);ST.layers.forEach(l=>{if(l.img)used.add(l.img);if(l.fillImg)used.add(l.fillImg)});
  const imgs={};for(const id of used){const c=ST.imgs.get(id);if(!c)continue;const big=c.width*c.height>1.2e6||light;imgs[id]=big?shrinkCanvas(c,light?1400:2400).toDataURL('image/jpeg',.85):c.toDataURL('image/png')}
  return JSON.stringify({v:1,app:'Haven Scan Tool',w:ST.w,h:ST.h,bg:ST.bg,fx:ST.fx,layers:ST.layers,imgs,nid:ST.nid,iid:ST.iid});
}
async function stLoad(json){
  const d=JSON.parse(json);if(!d||d.v!==1||!Array.isArray(d.layers))throw new Error('This is not a Haven project file.');
  ST.imgs.clear();let mx=0;
  for(const [id,url] of Object.entries(d.imgs||{})){const c=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>{const k=stCv(im.naturalWidth,im.naturalHeight);k.getContext('2d').drawImage(im,0,0);res(k)};im.onerror=()=>rej(new Error('A picture in the project could not be read.'));im.src=url});ST.imgs.set(+id,c);mx=Math.max(mx,+id)}
  ST.w=d.w;ST.h=d.h;ST.bg=d.bg;ST.fx=Object.assign({vig:0,noise:0,stripes:0,bri:0,con:0,hue:0,sat:0},d.fx);ST.layers=d.layers;ST.nid=d.nid||100;ST.iid=Math.max(d.iid||1,mx+1);ST.sel=null;ST.tool=null;ST.undo=[];TC.clear();
  stFit();stPanel();stRedraw();
}
async function stSaveProject(){try{const blob=new Blob([await stProject(false)],{type:'application/json'});const recs=await saveToFiles([{name:'Studio '+stamp()+'.haven',blob}]);showResult([{name:recs[0].name,blob}],recs,'Project saved')}catch(e){toast('Could not save the project. '+(e.message||''))}}
function stOpenProject(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.haven,.json,application/json';
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;try{await stLoad(await f.text());toast('Project opened')}catch(e){toast(e.message||'Could not open that project.')}};inp.click();
}
async function stRecover(){let j=null;try{j=localStorage.getItem('haven.studio.auto')}catch(e){}if(!j){toast('There is no autosave to recover.');return}try{await stLoad(j);toast('Autosave recovered')}catch(e){toast('The autosave could not be opened.')}}

/* ---------- open the studio ---------- */
function openStudio(opts){
  opts=opts||{};if(ST.root)return;
  const sc=document.createElement('div');sc.className='scrim stu';sc.style.alignItems='stretch';sc.style.zIndex=40;
  sc.innerHTML=`<div class="sheet full stsh" role="dialog" aria-label="Haven Studio">
   <div class="sthd"><button class="btn sm" id="stX" aria-label="Close studio">${ic('close')}</button><h2>🎨 Studio</h2><button class="btn sm primary" id="stExp">${ic('export')} Export</button><button class="btn sm" id="stMenu" aria-label="Menu">⋮</button></div>
   <div class="stbar"><button id="stAdd" aria-label="Add">${ic('plus')}</button><button id="stUn" aria-label="Undo">↩</button><button id="stZm" aria-label="Zoom">🔍</button><button id="stGr" aria-label="Grid">▦</button><button id="stLy" aria-label="Layers">🗂️</button><span class="grow"></span><button id="stEdit" aria-label="Edit text" hidden>✏️</button><button id="stDel" aria-label="Delete selected" hidden>🗑️</button></div>
   <div class="stview" id="stView"><canvas id="stCv" aria-label="Picture canvas"></canvas></div>
   <div class="stctl" id="stCtl"></div><div class="sttools" id="stTools"></div>
   <div class="sttabs" id="stTabs"><button data-t="styles">🎨<span>Styles</span></button><button data-t="text">🔤<span>Text</span></button><button data-t="shapes">🔷<span>Shapes</span></button><button data-t="bg">🖼️<span>Background</span></button><button data-t="fx">🪄<span>Effects</span></button></div></div>`;
  document.body.appendChild(sc);ST.root=sc;ST.cv=$('#stCv',sc);
  $('#stX',sc).onclick=stClose;$('#stExp',sc).onclick=stExport;$('#stMenu',sc).onclick=stMenu;$('#stAdd',sc).onclick=stAddMenu;$('#stUn',sc).onclick=stUndo;
  $('#stZm',sc).onclick=()=>{ST.zoom=ST.zoom>=3?1:ST.zoom+1;$('#stZm',sc).textContent=ST.zoom>1?ST.zoom+'×':'🔍';stFit();stRedraw()};
  $('#stGr',sc).onclick=()=>{ST.grid=!ST.grid;stRedraw()};$('#stLy',sc).onclick=stLayersSheet;
  $('#stEdit',sc).onclick=()=>stEditText(stSel());$('#stDel',sc).onclick=stDelete;
  $('#stTabs',sc).onclick=e=>{const b=e.target.closest('button');if(!b)return;ST.tab=b.dataset.t;ST.tool=null;if(ST.tab!=='text'&&ST.tab!=='shapes'){}stPanel();stRedraw()};
  stWirePointer();
  window.addEventListener('resize',stOnResize);
  requestAnimationFrame(()=>{
    stFit();stPanel();
    if(opts.page)stRenderPageBg(opts.page);
    if(opts.text){const l=stAddText(opts.text);if(opts.style!=null)stApplyPreset(opts.style)}
    stFit();stRedraw();
  });
}
async function stRenderPageBg(rec){stSetBgImage(await renderPage(rec,2400),true)}
function stOnResize(){if(!ST.root)return;stFit();stRedraw()}
function stClose(){
  if(ST.draw)ST.draw=null;stAuto();window.removeEventListener('resize',stOnResize);
  if(ST.root){ST.root.remove();ST.root=null;ST.cv=null}
}
