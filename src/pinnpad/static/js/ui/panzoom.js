// SPDX-License-Identifier: MIT
/* PinNPad Studio: Pan and zoom for the footprint and symbol views */
const PZ={fp:{z:1,cx:null,cy:null},sym:{z:1,cx:null,cy:null}};
function applyPZ(id){const s=$(id);if(!s)return;const W=s.clientWidth||600,H=s.clientHeight||400,v=PZ[id];if(v.cx==null){v.cx=W/2;v.cy=H/2}
 s.setAttribute('viewBox',`${v.cx-W/2/v.z} ${v.cy-H/2/v.z} ${W/v.z} ${H/v.z}`);s.style.cursor=v.drag?'grabbing':'grab'}
function fitPZ(id){const s=$(id);PZ[id]={z:1,cx:null,cy:null,w:s?s.clientWidth:0,h:s?s.clientHeight:0};applyPZ(id)}   // remember the size it was fitted at, so a resize does not shift it again
function hookPZ(id){const s=$(id);if(!s)return;const v=()=>PZ[id];
 s.addEventListener('wheel',e=>{e.preventDefault();const r=s.getBoundingClientRect(),W=r.width,H=r.height,p=v();if(p.cx==null){p.cx=W/2;p.cy=H/2}
  const mx=e.clientX-r.left,my=e.clientY-r.top,ux=p.cx-W/2/p.z+mx/p.z,uy=p.cy-H/2/p.z+my/p.z,z2=Math.max(.5,Math.min(40,p.z*wheelZoom(e)));
  p.cx=ux-mx/z2+W/2/z2;p.cy=uy-my/z2+H/2/z2;p.z=z2;applyPZ(id)},{passive:false});
 s.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==1)return;const p=v();if(p.cx==null)applyPZ(id);p.drag=[e.clientX,e.clientY,p.cx,p.cy];s.setPointerCapture(e.pointerId);applyPZ(id)});
 s.addEventListener('pointermove',e=>{const p=v();if(!p.drag)return;p.cx=p.drag[2]-(e.clientX-p.drag[0])/p.z;p.cy=p.drag[3]-(e.clientY-p.drag[1])/p.z;applyPZ(id)});
 s.addEventListener('pointerup',()=>{v().drag=null;applyPZ(id)});s.addEventListener('dblclick',()=>fitPZ(id))}
