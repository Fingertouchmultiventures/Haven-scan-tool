// synthetic "photo of a page on a desk" generator, used inside the browser page
window.makeScene=function(o){
  let seed=o.seed||7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const W=o.w||1600,H=o.h||1200,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const bg=o.bg||'wood';
  if(bg==='wood'){const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#8a5a34');g.addColorStop(1,'#6b4226');x.fillStyle=g;x.fillRect(0,0,W,H);
    for(let i=0;i<260;i++){x.strokeStyle=`rgba(${40+rnd()*40|0},${25+rnd()*20|0},10,${.1+rnd()*.25})`;x.lineWidth=1+rnd()*3;const y=rnd()*H;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(W*.3,y+rnd()*30-15,W*.7,y+rnd()*30-15,W,y+rnd()*40-20);x.stroke()}}
  else if(bg==='gray'){x.fillStyle='#b9bcc0';x.fillRect(0,0,W,H);for(let i=0;i<4000;i++){x.fillStyle=`rgba(0,0,0,${rnd()*.05})`;x.fillRect(rnd()*W,rnd()*H,3,3)}}
  else if(bg==='dark'){x.fillStyle='#1d222a';x.fillRect(0,0,W,H);for(let i=0;i<3000;i++){x.fillStyle=`rgba(255,255,255,${rnd()*.04})`;x.fillRect(rnd()*W,rnd()*H,3,3)}}
  else if(bg==='white'){x.fillStyle='#e6e3dc';x.fillRect(0,0,W,H)}
  else if(bg==='none'){x.fillStyle='#fff';x.fillRect(0,0,W,H)}
  const q=o.quad.map(p=>[p[0]*W,p[1]*H]);
  const path=()=>{x.beginPath();x.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)x.lineTo(q[i][0],q[i][1]);x.closePath()};
  if(bg!=='none'){x.save();x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=o.shadow==null?28:o.shadow;x.shadowOffsetX=10;x.shadowOffsetY=14;x.fillStyle=o.paper||'#f6f4ec';path();x.fill();x.restore()}
  // paper with gentle lighting gradient
  const gg=x.createLinearGradient(q[0][0],q[0][1],q[2][0],q[2][1]);gg.addColorStop(0,o.paper||'#faf8f0');gg.addColorStop(1,o.paper2||'#e9e6dc');x.fillStyle=gg;path();x.fill();
  // text lines inside, mapped through a bilinear map of the quad
  const P=(u,v)=>{const a=[q[0][0]+(q[1][0]-q[0][0])*u,q[0][1]+(q[1][1]-q[0][1])*u],b=[q[3][0]+(q[2][0]-q[3][0])*u,q[3][1]+(q[2][1]-q[3][1])*u];return [a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v]};
  x.strokeStyle='#2a2f3a';x.lineCap='round';
  for(let r=0;r<26;r++){const v=.1+r*.032;let u=.08;while(u<.9){const len=.03+rnd()*.09;if(u+len>.92)break;const a=P(u,v),b=P(u+len,v);x.lineWidth=Math.max(2,(q[1][0]-q[0][0])*.006);x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();u+=len+.025}}
  return c;
};
