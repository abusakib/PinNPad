// SPDX-License-Identifier: MIT
/* PinNPad Studio: datasheet overlay in the footprint view.
   Puts a datasheet page under the pads, semi-transparent. "Align by 2 pads": click the centre of pad 1 and of
   the marked far pad on the drawing; the page is then scaled, turned and moved so the drawing sits on the pads.
   The page transform is kept in mm (Y up): mm = z*(u,-v) + t, z = a + i*b (scale and turn), (u,v) = image pixels. */
const OV={move:false,on:false,page:null,op:.5,img:{},T:{},align:0,pts:[],fp:null,doc:null};
function ovReset(){OV.on=false;OV.page=null;OV.img={};OV.T={};OV.align=0;OV.pts=[];OV.doc=docId;ovUI()}
function ovPads(fp){const c=(fp.pads||[]).filter(p=>!p.npth&&isFinite(p.x)&&isFinite(p.y));if(c.length<2)return null;
 const A=c.find(p=>String(p.n)==='1')||c[0];let B=null,d=0;for(const p of c){const q=Math.hypot(p.x-A.x,p.y-A.y);if(q>d+1e-6){d=q;B=p}}return B?[A,B]:null}
function ovUI(){const has=!!docId;$('ovBtn').hidden=!has;if(!has)OV.on=false;$('ovBtn').classList.toggle('on',OV.on);$('ovBar').hidden=!OV.on;
 if(!OV.on)return;const sel=$('ovPage');if(sel.options.length!==numPages){sel.innerHTML=Array.from({length:numPages},(_,i)=>`<option value="${i}">Page ${i+1}</option>`).join('')}
 sel.value=String(OV.page);$('ovOp').value=String(Math.round(OV.op*100));
 const st=$('ovStat'),pp=OV.fp&&ovPads(OV.fp);
 st.textContent=OV.align===1?`Click the centre of pad ${pp?pp[0].n||'1':'1'} on the drawing (green ring).`:OV.align===2?`Now click the centre of pad ${pp?pp[1].n||'':''} on the drawing (green ring).`:OV.T[OV.page]&&OV.T[OV.page].fit?'Aligned. Copper pads should sit on the drawn lands.':'Not aligned yet: use "Align by 2 pads".';
 $('ovAlign').classList.toggle('on',OV.align>0);$('ovMove').classList.toggle('on',OV.move);if(OV.move&&!OV.align)st.textContent='Move page: drag to move it, wheel to scale it, arrow keys to nudge (Shift = 10×). Click Move page again to pan the view.'}
function ovLoad(i){if(OV.img[i])return;const im=new Image();OV.img[i]={src:`/api/page/${docId}/${i}?scale=2`,w:0,h:0};im.onload=()=>{OV.img[i].w=im.naturalWidth;OV.img[i].h=im.naturalHeight;update()};im.src=OV.img[i].src}
function ovStart(){if(OV.doc!==docId)ovReset();OV.on=!OV.on;if(OV.on&&OV.page==null)OV.page=(typeof pkgPages!=='undefined'&&pkgPages.length?pkgPages[0]:0);if(OV.on)ovLoad(OV.page);OV.align=0;ovUI();update()}
// SVG for the page image, drawn first inside the footprint group (so it follows the bottom-view flip and pan/zoom)
function ovImage(fp,W,H,sc,mx,my){OV.fp=fp;OV.view={W,H,sc,mx,my};if(!OV.on||OV.doc!==docId||OV.page==null)return'';const im=OV.img[OV.page];if(!im||!im.w)return'';
 let T=OV.T[OV.page];if(!T){const s0=.95*(W/sc)/im.w;   // whole page across the view at first: zoom in on the drawing, then align
 T=OV.T[OV.page]={a:s0,b:0,tx:mx-s0*im.w/2,ty:my+s0*im.h/2}}
 const A=sc*T.a,B=-sc*T.b,C=sc*T.b,D=sc*T.a,E=W/2+(T.tx-mx)*sc,F=(H-30)/2-(T.ty-my)*sc;
 return`<image id="ovImg" href="${im.src}" x="0" y="0" width="${im.w}" height="${im.h}" opacity="${OV.op}" transform="matrix(${A} ${B} ${C} ${D} ${E} ${F})" style="filter:invert(1) hue-rotate(180deg)" preserveAspectRatio="none"/>`}
// green rings on the two pads to click while aligning
function ovMarks(fp,X,Y,sc){if(!OV.on||!OV.align)return'';const pp=ovPads(fp);if(!pp)return'';const p=pp[OV.align-1];
 return`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${Math.max(8,Math.max(p.w,p.h)/2*sc+4)}" fill="none" stroke="#5dcaa5" stroke-width="2.5" stroke-dasharray="5 3"/>`}
function ovClick(e){if(!OV.on||!OV.align)return;const im=document.getElementById('ovImg');if(!im)return;const m=im.getScreenCTM();if(!m)return;
 const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());OV.pts.push([q.x,-q.y]);
 if(OV.pts.length<2){OV.align=2;ovUI();update();return}
 const pp=ovPads(OV.fp),im2=OV.img[OV.page];OV.align=0;
 if(pp&&im2){const[q1,q2]=OV.pts,dq=[q2[0]-q1[0],q2[1]-q1[1]],dA=[pp[1].x-pp[0].x,pp[1].y-pp[0].y],n=dq[0]*dq[0]+dq[1]*dq[1];
  if(n>4){const a=(dA[0]*dq[0]+dA[1]*dq[1])/n,b=(dA[1]*dq[0]-dA[0]*dq[1])/n;
   OV.T[OV.page]={a,b,tx:pp[0].x-(a*q1[0]-b*q1[1]),ty:pp[0].y-(b*q1[0]+a*q1[1]),fit:1}}
  else msgBox('The two clicks were on the same spot. Click pad 1, then the other marked pad.')}
 OV.pts=[];ovUI();update()}
function ovRotate(){const T=OV.T[OV.page],im=OV.img[OV.page];if(!T||!im||!im.w)return;const qc=[im.w/2,-im.h/2],cx=T.a*qc[0]-T.b*qc[1]+T.tx,cy=T.b*qc[0]+T.a*qc[1]+T.ty;
 const a=-T.b,b=T.a;OV.T[OV.page]={a,b,tx:cx-(a*qc[0]-b*qc[1]),ty:cy-(b*qc[0]+a*qc[1])};ovUI();update()}
function hookOverlay(){$('ovBtn').onclick=ovStart;$('ovOff').onclick=()=>{OV.on=false;OV.align=0;ovUI();update()};
 $('ovPage').onchange=e=>{OV.page=+e.target.value;OV.align=0;OV.pts=[];ovLoad(OV.page);ovUI();update()};
 $('ovOp').oninput=e=>{OV.op=(+e.target.value)/100;const im=document.getElementById('ovImg');if(im)im.setAttribute('opacity',OV.op)};
 $('ovAlign').onclick=()=>{if(!ovPads(OV.fp||{pads:[]})){msgBox('The footprint needs at least two pads to align the page.');return}OV.align=OV.align?0:1;OV.pts=[];ovUI();update()};
 $('ovRot').onclick=ovRotate;hookOverlayMove();
 const s=$('fp');let down=null;s.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]},true);
 s.addEventListener('click',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;ovClick(e)});ovUI()}

/* Move page: drag the page and scale it with the wheel under the fixed pads, for an exact match by eye */
function ovMM(e){const im=document.getElementById('ovImg'),V=OV.view;if(!im||!V)return null;const m=im.parentNode.getScreenCTM();if(!m)return null;
 const u=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return[V.mx+(u.x-V.W/2)/V.sc,V.my-(u.y-(V.H-30)/2)/V.sc]}
function hookOverlayMove(){const s=$('fp');let drag=null;
 s.addEventListener('pointerdown',e=>{if(!OV.on||!OV.move||OV.align||e.button!==0)return;const p=ovMM(e),T=OV.T[OV.page];if(!p||!T)return;
  e.stopImmediatePropagation();e.preventDefault();drag={p,T:{...T}};s.setPointerCapture(e.pointerId)},true);
 s.addEventListener('pointermove',e=>{if(!drag)return;e.stopImmediatePropagation();const p=ovMM(e);if(!p)return;
  OV.T[OV.page]={...drag.T,tx:drag.T.tx+p[0]-drag.p[0],ty:drag.T.ty+p[1]-drag.p[1],fit:drag.T.fit};update()},true);
 s.addEventListener('pointerup',e=>{if(drag){drag=null;e.stopImmediatePropagation()}},true);
 s.addEventListener('wheel',e=>{if(!OV.on||!OV.move)return;const p=ovMM(e),T=OV.T[OV.page];if(!p||!T)return;e.preventDefault();e.stopImmediatePropagation();
  const f=e.deltaY<0?(e.shiftKey?1.003:1.03):(e.shiftKey?1/1.003:1/1.03);OV.T[OV.page]={...T,a:T.a*f,b:T.b*f,tx:f*T.tx+(1-f)*p[0],ty:f*T.ty+(1-f)*p[1]};update()},{capture:true,passive:false});
 document.addEventListener('keydown',e=>{if(!OV.on||!OV.move||!/^Arrow/.test(e.key)||/INPUT|TEXTAREA|SELECT/.test(document.activeElement&&document.activeElement.tagName))return;
  const T=OV.T[OV.page];if(!T)return;e.preventDefault();const d=e.shiftKey?.5:.05,fx=fpView===2?-1:1,fy=fpView===1?-1:1;
  OV.T[OV.page]={...T,tx:T.tx+(e.key==='ArrowRight'?d:e.key==='ArrowLeft'?-d:0)*fx,ty:T.ty+(e.key==='ArrowUp'?d:e.key==='ArrowDown'?-d:0)*fy};update()});
 $('ovMove').onclick=()=>{OV.move=!OV.move;OV.align=0;ovUI()}}
