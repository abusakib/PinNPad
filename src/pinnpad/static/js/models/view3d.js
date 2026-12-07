// SPDX-License-Identifier: MIT
/* PinNPad Studio: 3D preview renderer */
let cam={yaw:-35,el:35},m3=null,vstep=null,raf3d=0;
function rotPt([x,y,z],[rx,ry,rz]){const r=Math.PI/180,[a,b,c]=[rx*r,ry*r,rz*r];let p=[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];
 p=[p[0]*Math.cos(b)+p[2]*Math.sin(b),p[1],-p[0]*Math.sin(b)+p[2]*Math.cos(b)];return[p[0]*Math.cos(c)-p[1]*Math.sin(c),p[0]*Math.sin(c)+p[1]*Math.cos(c),p[2]]}
function vCorners(){const[a,b,c,d,e,f]=vstep.bbox,rot=vstep.rot,o=vstep.off,C=[];for(const z of[c,f])for(const y of[b,e])for(const x of[a,d]){const q=rotPt([x,y,z],rot);C.push([q[0]+o[0],q[1]+o[1],q[2]+o[2]])}return C}
function vOrient(){const b=vstep.bbox,ex=b[3]-b[0],ey=b[4]-b[1],ez=b[5]-b[2];
 vstep.rot=ez<=Math.min(ex,ey)*1.05?[0,0,0]:ey<ex?[90,0,0]:[0,90,0]}
function vAuto(){const s0=vstep.off;vstep.off=[0,0,0];const C=vCorners(),mn=i=>Math.min(...C.map(p=>p[i])),mx=i=>Math.max(...C.map(p=>p[i]));vstep.off=[-(mn(0)+mx(0))/2,-(mn(1)+mx(1))/2,-mn(2)].map(v=>Math.round(v*1000)/1000);syncStep()}
function syncStep(){if(!vstep)return;['srx','sry','srz'].forEach((k,i)=>$(k).value=vstep.rot[i]);['sox','soy','soz'].forEach((k,i)=>$(k).value=vstep.off[i]);
 const C=vCorners(),ext=i=>(Math.max(...C.map(p=>p[i]))-Math.min(...C.map(p=>p[i]))).toFixed(2);$('stepInfo').textContent=vstep.nobox?`${vstep.name}: no preview, the package outline is shown. ${vstep.info||''}`:`${vstep.name}: ${ext(0)} × ${ext(1)} × ${ext(2)} mm${vstep.mesh?'':' (outline shown in the 3D tab)'}${vstep.info?'. '+vstep.info:''}`;draw3D();showOut()}
/* silkscreen for the 3D views: every silk line as a thin strip with round ends, plus the pin-1 dot (world mm) */
function silk3d(fp){if(!fp||(typeof $==='function'&&$('silk3d')&&!$('silk3d').checked))return[];const w=SILK_W/2,out=[];
 const cap=(cx,cy,a0,n=6)=>Array.from({length:n+1},(_,k)=>{const a=a0+Math.PI*k/n;return[cx+w*Math.cos(a),cy+w*Math.sin(a)]});
 for(const[x1,y1,x2,y2]of silk(fp)){const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy);if(l<1e-6)continue;const a=Math.atan2(dy,dx);
  out.push([...cap(x2,y2,a-Math.PI/2),...cap(x1,y1,a+Math.PI/2)])}
 const d=pin1(fp);if(d)out.push(Array.from({length:16},(_,k)=>{const a=2*Math.PI*k/16;return[d[0]+DOT_R*Math.cos(a),d[1]+DOT_R*Math.sin(a)]}));
 return out}
const SILK3D_COL=[.93,.93,.9];
/* pad and hole outlines on the board (world mm, z given) */
function stadium(cx,cy,w,h,z,n=24){const r=Math.min(w,h)/2,ax=w>h?(w-h)/2:0,ay=h>w?(h-w)/2:0,P=[];
 for(let k=0;k<n;k++){const a=2*Math.PI*k/n,ex=Math.cos(a),ey=Math.sin(a);P.push([cx+r*ex+(ex>=0?ax:-ax),cy+r*ey+(ey>=0?ay:-ay),z])}return P}
function padOutline(p,z){if(p.poly||p.rot)return padPolygon(p).map(([x,y])=>[x,y,z]);return p.shape==='circle'||p.shape==='oval'||p.npth?stadium(p.x,p.y,p.w,p.h,z):[[p.x-p.w/2,p.y-p.h/2,z],[p.x+p.w/2,p.y-p.h/2,z],[p.x+p.w/2,p.y+p.h/2,z],[p.x-p.w/2,p.y+p.h/2,z]]}
function holeList(fp){const seen=new Set();return fp.pads.filter(p=>p.drill).filter(p=>{const k=p.x+','+p.y;if(seen.has(k))return false;seen.add(k);return true})
 .map(p=>{const L=p.slot>p.drill?p.slot:p.drill;return{x:p.x,y:p.y,w:p.w>p.h?L:p.drill,h:p.w>p.h?p.drill:L,npth:p.npth}})}
function inHole(H,x,y){for(const h of H){const r=Math.min(h.w,h.h)/2,ax=Math.max(0,(h.w-h.h)/2),ay=Math.max(0,(h.h-h.w)/2),dx=Math.max(0,Math.abs(x-h.x)-ax),dy=Math.max(0,Math.abs(y-h.y)-ay);if(dx*dx+dy*dy<=r*r)return true}return false}
/* imported STEP shown as its real triangle mesh (from /api/stepmesh), painted on a canvas */
function draw3DMesh(){const s=$('v3d'),cv=$('v3dc'),W=s.clientWidth||600,Hh=s.clientHeight||400;if(!W)return;
 const dpr=window.devicePixelRatio||1;cv.width=Math.round(W*dpr);cv.height=Math.round(Hh*dpr);cv.style.width=W+'px';cv.style.height=Hh+'px';cv.style.left=s.offsetLeft+'px';cv.style.top=s.offsetTop+'px';cv.hidden=false;
 const yw=cam.yaw*Math.PI/180,el=cam.el*Math.PI/180,cy=Math.cos(yw),sy=Math.sin(yw),ce=Math.cos(el),se=Math.sin(el);
 const prj=(x,y,z)=>{const X=x*cy-y*sy,Y=x*sy+y*cy;return[X,-(Y*se+z*ce),-Y*ce+z*se]};
 const L=(()=>{const v=[-.35,.45,.82],l=Math.hypot(...v);return v.map(a=>a/l)})();
 const Rx=rotPt([1,0,0],vstep.rot),Ry=rotPt([0,1,0],vstep.rot),Rz=rotPt([0,0,1],vstep.rot),o=vstep.off;
 const polys=[],add=(P,col,dep,shade,plane)=>polys.push({p:P,col,dz:P.map(q=>q[2]+dep),shade,plane});const HL=holeList(cur),T=1.6;
 const[x1,y1,x2,y2]=cur.crt;add([[x1-1,y1-1,-.002],[x2+1,y1-1,-.002],[x2+1,y2+1,-.002],[x1-1,y2+1,-.002]].map(a=>prj(...a)),[.07,.25,.17],0,.95,1);
 for(const p of cur.pads)if(!p.npth)add(padOutline(p,0).map(a=>prj(...a)),[.85,.67,.27],0,.95,1);
 for(const P of silk3d(cur))add(P.map(([x,y])=>prj(x,y,.003)),SILK3D_COL,0,.95,1);   // silkscreen
 if(HL.length){add([[x1-1,y1-1,-T],[x2+1,y1-1,-T],[x2+1,y2+1,-T],[x1-1,y2+1,-T]].map(q=>prj(...q)),[.06,.2,.14],0,.9,1);
  for(const p of cur.pads)if(p.drill&&!p.npth)add(padOutline(p,-T-.001).map(q=>prj(...q)),[.85,.67,.27],0,.95,1);
  const B=[[x1-1,y1-1],[x2+1,y1-1],[x2+1,y2+1],[x1-1,y2+1]];for(let k=0;k<4;k++){const a=B[k],b=B[(k+1)%4];add([[a[0],a[1],-.002],[b[0],b[1],-.002],[b[0],b[1],-T],[a[0],a[1],-T]].map(q=>prj(...q)),[.05,.18,.12],0,.8,0)}}   // board edge, so hole walls stay inside
 for(const h of HL){const top=stadium(h.x,h.y,h.w,h.h,0),bot=stadium(h.x,h.y,h.w,h.h,-T);   // hole wall through the 1.6 mm board
  for(let k=0;k<top.length;k++){const k2=(k+1)%top.length;add([top[k],top[k2],bot[k2],bot[k]].map(a=>prj(...a)),h.npth?[.05,.16,.11]:[.62,.47,.18],0,.5+.4*Math.abs(Math.cos(2*Math.PI*k/top.length+cam.yaw*Math.PI/180)),0)}}
 for(const m of vstep.mesh){const P=m.p,n=P.length/3,Wd=new Float64Array(P.length),Pr=new Float64Array(P.length);
  for(let k=0;k<n;k++){const x=P[3*k],y=P[3*k+1],z=P[3*k+2],X=Rx[0]*x+Ry[0]*y+Rz[0]*z+o[0],Y=Rx[1]*x+Ry[1]*y+Rz[1]*z+o[1],Z=Rx[2]*x+Ry[2]*y+Rz[2]*z+o[2];
   Wd[3*k]=X;Wd[3*k+1]=Y;Wd[3*k+2]=Z;const q=prj(X,Y,Z);Pr[3*k]=q[0];Pr[3*k+1]=q[1];Pr[3*k+2]=q[2]}
  const I=m.i;for(let t=0;t+2<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2];
   const ux=Wd[3*b]-Wd[3*a],uy=Wd[3*b+1]-Wd[3*a+1],uz=Wd[3*b+2]-Wd[3*a+2],vx=Wd[3*c]-Wd[3*a],vy=Wd[3*c+1]-Wd[3*a+1],vz=Wd[3*c+2]-Wd[3*a+2];
   let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const nl=Math.hypot(nx,ny,nz);if(nl<1e-12)continue;nx/=nl;ny/=nl;nz/=nl;
   polys.push({p:[[Pr[3*a],Pr[3*a+1]],[Pr[3*b],Pr[3*b+1]],[Pr[3*c],Pr[3*c+1]]],col:m.c,dz:[Pr[3*a+2],Pr[3*b+2],Pr[3*c+2]],shade:.35+.65*Math.abs(nx*L[0]+ny*L[1]+nz*L[2])})}}
 let mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9;for(const g of polys)for(const q of g.p){if(q[0]<mnx)mnx=q[0];if(q[0]>mxx)mxx=q[0];if(q[1]<mny)mny=q[1];if(q[1]>mxy)mxy=q[1]}
 const sc=Math.min((W-40)/(mxx-mnx||1),(Hh-60)/(mxy-mny||1)),ox=W/2-(mnx+mxx)/2*sc,oy=Hh/2-(mny+mxy)/2*sc+10;
 // software z-buffer (exact for overlapping faces), rendered at 2x and scaled down for smooth edges
 const ss=window.__drag3d&&window.__drag3d()?1:(dpr>=2?dpr:2),SW=Math.round(W*ss),SH=Math.round(Hh*ss),zb=new Float32Array(SW*SH).fill(-Infinity),img=new ImageData(SW,SH),px=img.data;
 const cut=HL.length&&Math.abs(se)>.05;   // board and pads get holes: screen pixel -> point on the board plane
 const onBoard=(qx,qy)=>{const X=(qx/ss-ox)/sc,Yr=-((qy/ss-oy)/sc)/se;return[X*cy+Yr*sy,-X*sy+Yr*cy]};
 const tri=(A,B,C,da,db,dc,r,g,b,plane)=>{const ax=(ox+A[0]*sc)*ss,ay=(oy+A[1]*sc)*ss,bx=(ox+B[0]*sc)*ss,by=(oy+B[1]*sc)*ss,cx=(ox+C[0]*sc)*ss,cy=(oy+C[1]*sc)*ss;
  const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(area)<1e-9)return;
  const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(SW-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(SH-1,Math.ceil(Math.max(ay,by,cy)));
  for(let y=y0;y<=y1;y++){const py=y+.5;for(let x=x0;x<=x1;x++){const qx=x+.5;
   let w0=((bx-qx)*(cy-py)-(by-py)*(cx-qx))/area,w1=((cx-qx)*(ay-py)-(cy-py)*(ax-qx))/area,w2=1-w0-w1;
   if(w0<-1e-6||w1<-1e-6||w2<-1e-6)continue;const z=w0*da+w1*db+w2*dc,k=y*SW+x;if(z<=zb[k])continue;if(plane&&cut){const w=onBoard(qx,py);if(inHole(HL,w[0],w[1]))continue}zb[k]=z;const o4=k*4;px[o4]=r;px[o4+1]=g;px[o4+2]=b;px[o4+3]=255}}};
 for(const g of polys){const c=g.col,r=Math.round(255*Math.min(1,c[0]*g.shade+.03)),gg=Math.round(255*Math.min(1,c[1]*g.shade+.03)),b=Math.round(255*Math.min(1,c[2]*g.shade+.03));
  const d=g.dz||[g.dep,g.dep,g.dep,g.dep];for(let k=1;k+1<g.p.length;k++)tri(g.p[0],g.p[k],g.p[k+1],d[0],d[k],d[k+1],r,gg,b,g.plane)}
 const off=document.createElement('canvas');off.width=SW;off.height=SH;off.getContext('2d').putImageData(img,0,0);
 const ctx=cv.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(off,0,0,cv.width,cv.height);
 s.innerHTML=`<text x="${W<620?12:W-12}" y="${W<620?64:22}" text-anchor="${W<620?"start":"end"}" ${W<360?"display=\"none\"":""} fill="#aeb3ba" font-size="12" font-family="Consolas,monospace">Imported STEP: ${esc(vstep.name)} · ${vstep.tris} triangles</text>`}
function draw3D(){const s=$('v3d'),cv=$('v3dc');if(cv&&!(vstep&&vstep.mesh))cv.hidden=true;if(!s||!cur||!cur.pads.length){if(s)s.innerHTML='';return}if(vstep&&vstep.mesh)return draw3DMesh();const W=s.clientWidth||600,Hh=s.clientHeight||400;if(!W)return;
 m3=vstep?[]:model3d(cur);const n3model=m3.length;
 // a pin through the board is drawn as two pieces, above and below it, so the board hides the part under it
 m3=m3.flatMap(s=>!s.mesh&&s.z0<-.001&&s.z1>.001?[Object.assign({},s,{z1:0}),Object.assign({},s,{z0:0})]:[s]);const yw=cam.yaw*Math.PI/180,el=cam.el*Math.PI/180,cy=Math.cos(yw),sy=Math.sin(yw),ce=Math.cos(el),se=Math.sin(el);
 const prj=(x,y,z)=>{const X=x*cy-y*sy,Y=x*sy+y*cy;return[X,-(Y*se+z*ce),-Y*ce+z*se]};
 const L=(()=>{const v=[-.35,.45,.82],l=Math.hypot(...v);return v.map(a=>a/l)})();const faces=[];
 const addF=(pts3,col,n,grp)=>{const r=[n[0]*cy-n[1]*sy,n[0]*sy+n[1]*cy,n[2]];if(-r[1]*ce+r[2]*se<=1e-6)return;const p=pts3.map(a=>prj(...a));const dep=p.reduce((t,a)=>t+a[2],0)/p.length;
  const sh=.38+.62*Math.max(0,n[0]*L[0]+n[1]*L[1]+n[2]*L[2]);faces.push({p,dep,grp:grp??-1,op:grp===9999?.55:1,fill:`rgb(${col.map(c=>Math.round(255*Math.min(1,c*sh+.04))).join(',')})`})};
 const[x1,y1,x2,y2]=cur.crt,pad=1,nb=cam.noBoard&&cam.el<-20;   // Bottom view: no board, so the part's underside shows
 if(!nb){addF([[x1-pad,y1-pad,-.001],[x2+pad,y1-pad,-.001],[x2+pad,y2+pad,-.001],[x1-pad,y2+pad,-.001]],[.07,.25,.17],[0,0,1],-3);   // board: always under everything on it
 for(const p of cur.pads)if(!p.npth)addF(padOutline(p,0),[.85,.67,.27],[0,0,1]);
 for(const P of silk3d(cur))addF(P.map(([x,y])=>[x,y,.002]),SILK3D_COL,[0,0,1]);   // silkscreen
 for(const h of holeList(cur))addF(stadium(h.x,h.y,h.w,h.h,.001),[.02,.03,.03],[0,0,1]);
 // seen from below: board underside, copper rings of through-hole pads, holes
 addF([[x1-pad,y1-pad,-.002],[x1-pad,y2+pad,-.002],[x2+pad,y2+pad,-.002],[x2+pad,y1-pad,-.002]],[.06,.2,.14],[0,0,-1],-2);
 for(const p of cur.pads)if(p.drill&&!p.npth)addF(padOutline(p,-.003).reverse(),[.85,.67,.27],[0,0,-1],-3);
 for(const h of holeList(cur))addF(stadium(h.x,h.y,h.w,h.h,-.004).reverse(),[.02,.03,.03],[0,0,-1],-4)}
 if(vstep){const C=vCorners(),F=[[0,2,3,1,[0,0,-1]],[4,5,7,6,[0,0,1]],[0,1,5,4,[0,-1,0]],[2,6,7,3,[0,1,0]],[0,4,6,2,[-1,0,0]],[1,3,7,5,[1,0,0]]];
  for(const f of F){const n=rotPt(f[4],vstep.rot);addF(f.slice(0,4).map(i=>C[i]),[.25,.5,.95],n,9999)}}
 /* painter order between solids: separating-axis test on the 3D boxes (exact for non-overlapping boxes);
    a small overlap (pads/balls pressed into the body) still counts as separated. Marks always last. */
 const sdep={},n3=m3.length,gx=-sy*ce,gy=-cy*ce,gz=se,EPS=.05;
 const b3=m3.map(solidBox);
 const p2=m3.map((sd,k)=>{const b=b3[k],P=[];for(const x of[b[0],b[3]])for(const y of[b[1],b[4]])for(const z of[b[2],b[5]])P.push(prj(x,y,z));
  return[Math.min(...P.map(q=>q[0])),Math.min(...P.map(q=>q[1])),Math.max(...P.map(q=>q[0])),Math.max(...P.map(q=>q[1])),P.reduce((t,q)=>t+q[2],0)/8]});
 const behind=Array.from({length:n3},()=>[]),indeg=new Array(n3).fill(0),G=[gx,gy,gz];
 for(let a=0;a<n3;a++)for(let b=a+1;b<n3;b++){const A=p2[a],B=p2[b];if(A[2]<=B[0]||B[2]<=A[0]||A[3]<=B[1]||B[3]<=A[1])continue;
  const ba=b3[a],bb=b3[b];let front=-1;
  for(let k=0;k<3&&front<0;k++){if(Math.abs(G[k])<1e-9)continue;
   if(ba[k+3]<=bb[k]+EPS)front=G[k]>0?b:a;else if(bb[k+3]<=ba[k]+EPS)front=G[k]>0?a:b}
  if(front<0){const vol=q=>(q[3]-q[0])*(q[4]-q[1])*(q[5]-q[2]),va=vol(ba),vb=vol(bb);if(Math.abs(va-vb)<1e-9||m3[a].col===C3.mark||m3[b].col===C3.mark)continue;
   const sm=va<vb?a:b,bg=sm===a?b:a;if(b3[sm][5]<=b3[bg][5]+1e-6)continue;front=sm}   // a part laid around a body (colour band) is in front; one tucked under it (QFN terminal) is not
  const back=front===a?b:a;behind[back].push(front);indeg[front]++}
 const done=new Array(n3).fill(false);let rank=0;
 for(let it=0;it<n3;it++){let pick=-1;for(let k=0;k<n3;k++)if(!done[k]&&indeg[k]===0&&(pick<0||p2[k][4]<p2[pick][4]))pick=k;
  if(pick<0)for(let k=0;k<n3;k++)if(!done[k]&&(pick<0||p2[k][4]<p2[pick][4]))pick=k; // cycle: fall back to depth
  done[pick]=true;sdep[pick]=m3[pick].col===C3.mark?1e6+rank:rank;rank++;for(const f of behind[pick])indeg[f]--}
 for(const[gi,sd]of m3.entries()){if(b3[gi][5]<=.001&&cam.el>0)continue;if(cam.el<0&&sd.col===C3.mark)continue; /* leads below the board: hidden by the board when seen from above */
  if(sd.mesh){const V=sd.mesh.v;for(const f of sd.mesh.f){const p=f.map(i=>V[i]);let nx=0,ny=0,nz=0;for(let k=0;k<p.length;k++){const[a,b,c]=p[k],[d,e,g]=p[(k+1)%p.length];nx+=(b-e)*(c+g);ny+=(c-g)*(a+d);nz+=(a-d)*(b+e)}
   const l=Math.hypot(nx,ny,nz)||1;addF(p,sd.col,[nx/l,ny/l,nz/l],gi)}continue}
  const k=sd.pts.length;addF(sd.pts.map(([x,y])=>[x,y,sd.z1]),sd.col,[0,0,1],gi);addF([...sd.pts].reverse().map(([x,y])=>[x,y,sd.z0]),sd.col,[0,0,-1],gi);
  for(let i=0;i<k;i++){const[a,b]=[sd.pts[i],sd.pts[(i+1)%k]],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);addF([[a[0],a[1],sd.z0],[b[0],b[1],sd.z0],[b[0],b[1],sd.z1],[a[0],a[1],sd.z1]],sd.col,[dy/l,-dx/l,0],gi)}}
 const all=faces.flatMap(f=>f.p),mnx=Math.min(...all.map(a=>a[0])),mxx=Math.max(...all.map(a=>a[0])),mny=Math.min(...all.map(a=>a[1])),mxy=Math.max(...all.map(a=>a[1]));
 const sc=Math.min((W-40)/(mxx-mnx||1),(Hh-60)/(mxy-mny||1)),ox=W/2-(mnx+mxx)/2*sc,oy=Hh/2-(mny+mxy)/2*sc+10;
 const below=cam.el<0,under=g=>b3[g]&&b3[g][5]<=.001;   // from below: parts above the board first, then the board, then leads under it
 const key=f=>f.grp<=-2?(below?5e8-f.grp:-2e9):f.grp<0?-1e9+f.dep:f.grp===9999?1e7+f.dep:(below&&under(f.grp)?1e9+sdep[f.grp]:sdep[f.grp]);faces.sort((a,b)=>key(a)-key(b)||a.dep-b.dep);
 s.innerHTML=faces.map(f=>`<polygon points="${f.p.map(a=>(ox+a[0]*sc).toFixed(1)+','+(oy+a[1]*sc).toFixed(1)).join(' ')}" fill="${f.fill}" fill-opacity="${f.op}" stroke="${f.op<1?'#9cc3ff':f.fill}" stroke-width="${f.op<1?1:.6}" stroke-linejoin="round"/>`).join('')+
  `<text x="${W<620?12:W-12}" y="${W<620?64:22}" text-anchor="${W<620?"start":"end"}" ${W<360?"display=\"none\"":""} fill="#aeb3ba" font-size="12" font-family="Consolas,monospace">${vstep?'Imported 3D model: '+esc(vstep.name)+' (blue = its outline)'+(vstep.note?' · '+esc(vstep.note):''):'Generic 3D: '+esc(cur.name)+' · '+n3model+' solids · H '+(+vals.H||1).toFixed(2)+' mm'}</text>`}
/* which 3D file a tool gets: the imported model if that tool can read it, else PinNPad's generic model.
   vstep.files = {kicad, altium, allegro}: 'step' | 'igs' | 'x_t' | 'x_b' | null (older parts: STEP for all) */
/* body box of the current footprint, for models without a readable size (Parasolid) */
function bodyBox(){const H=+vals.H||1;return cur?[-cur.bx/2,-cur.by/2,0,cur.bx/2,cur.by/2,H]:[-1,-1,0,1,1,1]}
function modelFile(tool,fp){const e=vstep?(vstep.files?vstep.files[tool]:'step'):null;
 return e?[e,`__STEPFILE__:${vstep.id}${e==='step'?'':':'+e}`]:['step',stepText(model3d(fp),fp.name)]}
function modelXf(tool){const own=vstep&&(!vstep.files||vstep.files[tool]);return own?{off:vstep.off,rot:vstep.rot}:{off:[0,0,0],rot:[0,0,0]}}
const files=()=>({mod:[`${LIB}.pretty/${cur.name}.kicad_mod`,kicadMod(cur)],sym:[`${LIB}.kicad_sym`,kicadSym(lay,cur)],pcb:['GeneratePcbLib.pas',pcbScript(cur)],sch:['GenerateSchLib.pas',schScript(lay,cur)],json:['spec.json',specJson(cur)],step:(m=>[`${LIB}.3dshapes/${cur.name}.${m[0]}`,m[1]])(modelFile('kicad',cur)),astep:(m=>[`${LIB}.3dshapes/${cur.name}.${m[0]}`,m[1]])(modelFile('altium',cur)),ail:[`allegro/${cur.name}/${cur.name}.il`,allegroIl(cur,cur.pads.map(p=>[p,allegroPadstack(p)]))],ppart:[`altium/queue/${part.name.replace(/[^A-Za-z0-9_.\-]/g,'_')}.ppart`,ppartText(cur,lay)]});
