// SPDX-License-Identifier: MIT
/* PinNPad Studio: Generic 3D model (solids) */
const CHIP={"01005": [[0.38, 0.42], [0.18, 0.22], [0.07, 0.13], [0.13, 0.2, 0.2]], "0201": [[0.57, 0.63], [0.27, 0.33], [0.1, 0.2], [0.23, 0.3, 0.3]], "0402": [[0.95, 1.05], [0.45, 0.55], [0.15, 0.35], [0.35, 0.5, 0.5]], "0603": [[1.5, 1.7], [0.7, 0.9], [0.2, 0.5], [0.45, 0.8, 0.8]], "0805": [[1.8, 2.2], [1.05, 1.45], [0.25, 0.75], [0.5, 1.25, 0.9]], "1206": [[3, 3.4], [1.4, 1.8], [0.25, 0.75], [0.55, 1.6, 1.1]], "1210": [[3, 3.4], [2.3, 2.7], [0.25, 0.75], [0.55, 2.5, 1.6]], "1806": [[4.3, 4.7], [1.4, 1.8], [0.25, 0.75], [0.6, 1.6, 1.6]], "1812": [[4.3, 4.7], [3, 3.4], [0.25, 0.75], [0.6, 2.5, 2]], "2010": [[4.8, 5.2], [2.3, 2.7], [0.35, 0.85], [0.55, 1.6, 1.6]], "2220": [[5.4, 6], [4.7, 5.3], [0.25, 0.75], [0.6, 2.5, 2.5]], "2512": [[6.2, 6.5], [3.05, 3.35], [0.45, 0.75], [0.55, 1.6, 1.6]]},CHIPM={"01005": "0402", "0201": "0603", "0402": "1005", "0603": "1608", "0805": "2012", "1206": "3216", "1210": "3225", "1806": "4516", "1812": "4532", "2010": "5025", "2220": "5750", "2512": "6332"};
/* apply an EIA chip size to the 2-terminal values; the height depends on the part type */
function applyChip(sz){const c=CHIP[sz];if(!c)return;const sy=style3d(),hi=sy==='res'?0:sy==='mlcc'?1:2;
 vals.size=sz;vals.kind='chip';vals.L=c[0].slice();vals.W=c[1].slice();vals.T=c[2].slice();vals.Wt=c[1].slice();vals.H=c[3][hi]}
function style3d(){const v=vals,st=$('symT').value,x=((part.desc||'')+' '+(part.cat||'')+' '+(part.name||'')+' '+(part.pkg||'')).toLowerCase();
 if(v.style&&v.style!=='auto')return v.style;if(/melf|sod-?80\b|do-?213/.test(x))return'melf';
 if(st==='R'||st==='FUSE'||st==='PTC'||st==='NTC')return'res';if(st==='FB')return'ferrite';if(st==='MOV'||st==='GDT')return'mlcc';if(st==='D_PHOTO')return'led';if(st==='LED')return'led';if(isDiodeSym(st))return'diode';
 if(st==='L')return/ferrite|bead/.test(x)?'ferrite':v.kind==='molded'?'pind':'ind';
 if(st==='C_pol')return/electrolytic|alumin/.test(x)?'elco':/polymer/.test(x)?'poly':v.kind==='molded'?'tant':'mlcc';
 if(st==='C')return'mlcc';return v.kind==='molded'?'diode':'res'}
/* the predefined 3D bodies: package family -> the bodies it can draw (the field that selects it, its options) */
const BODY3D={
 two:{k:'style',opts:[['auto','Automatic (from symbol / category)'],['res','Chip resistor'],['mlcc','Ceramic capacitor (MLCC)'],['ferrite','Ferrite bead'],['ind','Chip inductor'],
  ['pind','Molded power inductor'],['tant','Tantalum capacitor'],['poly','Polymer capacitor'],['elco','Aluminium electrolytic (SMD can)'],['diode','Diode (molded, SOD / SMA)'],['led','LED'],['melf','MELF / MiniMELF (cylinder)']]},
 dip:{k:'dipBody',opts:[['box','Block (DIP, SIP, relay, film capacitor)'],['to92','TO-92'],['to220','TO-220 (tab)'],['to247','TO-247 / TO-3P (tab)'],['disc','Disc, standing (varistor, disc capacitor, NTC / PTC)'],
  ['axial','Axial, lying (resistor, diode DO-41 / DO-35)'],['can','Cylinder, standing (radial electrolytic, buzzer, radial inductor)'],['led','LED 3 / 5 mm (dome)'],['switch','Tactile switch (block + round button)']]},
 custom:{k:'bodyShape',opts:[['','Rectangular'],['round','Round (Ø = Body D)'],['disc','Disc, standing (Ø = Body D, thickness = Body E)'],['usbc','USB-C receptacle, lying (opening at the front edge, −Y)'],['usbcv','USB-C receptacle, vertical'],['wtb','Wire-to-board housing, top entry'],['wtbs','Wire-to-board housing, side entry (opening at −Y)'],['sma','SMA jack, vertical']]}};
const C3={ceram:[.93,.92,.88],black:[.07,.07,.08],ferr:[.27,.27,.29],ind:[.42,.38,.33],tant:[.86,.63,.12],alu:[.80,.81,.84],sleeve:[.18,.2,.26],led:[.94,.93,.9],lens:[.98,.93,.62],body:[.13,.13,.14],metal:[.80,.80,.82],ball:[.85,.85,.87],cap:[.72,.58,.40],mark:[.82,.82,.80],epad:[.75,.75,.77]};
/* a lead points the way its pad is long (a long row's end pads are further out in y than in x, so position alone
   misjudges them); a square pad: by its position */
function leadHor(p){const w=p.pw||p.w,h=p.ph||p.h;return Math.abs(w-h)>.05*Math.max(w,h)?w>h:Math.abs(p.x)>=Math.abs(p.y)}
/* 3D pieces: a prism (pts in x-y, from z0 to z1) or a closed faceted shape {mesh:{v:[[x,y,z]…],f:[[i,j,k…]…]}} whose
   faces run counter-clockwise seen from outside. Round bodies lying or standing sideways are meshes. */
function solidBox(s){if(s.mesh){const V=s.mesh.v,r=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const p of V)for(let k=0;k<3;k++){if(p[k]<r[k])r[k]=p[k];if(p[k]>r[k+3])r[k+3]=p[k]}return r}
 const xs=s.pts.map(p=>p[0]),ys=s.pts.map(p=>p[1]);return[Math.min(...xs),Math.min(...ys),s.z0,Math.max(...xs),Math.max(...ys),s.z1]}
/* a prism along another axis: map(u,v,w) must be a rotation (axis x: [w,u,v]; axis y: [v,w,u]); pts counter-clockwise in u-v */
function prismMesh(pts,w0,w1,map,col){const n=pts.length,v=[...pts.map(([u,q])=>map(u,q,w0)),...pts.map(([u,q])=>map(u,q,w1))],f=[];
 f.push([...Array(n).keys()].reverse());f.push([...Array(n).keys()].map(i=>i+n));for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n,i+n])}return{mesh:{v,f},col}}
const circ2=(a,b,r,n=40)=>Array.from({length:n},(_,i)=>{const t=2*Math.PI*i/n;return[a+r*Math.cos(t),b+r*Math.sin(t)]});
/* cylinder lying along x (centre y, z) and a disc standing in the x-z plane (thickness along y) */
const cylX=(x0,x1,yc,zc,r,col,n=40)=>prismMesh(circ2(yc,zc,r,n),x0,x1,(u,v,w)=>[w,u,v],col);
const cylY=(y0,y1,xc,zc,r,col,n=48)=>prismMesh(circ2(zc,xc,r,n),y0,y1,(u,v,w)=>[v,w,u],col);
/* dome: half sphere of radius R standing on z0 (centre xc, yc) */
function domeMesh(xc,yc,z0,R,col,nt=36,np=9){const v=[],f=[];
 for(let k=0;k<np;k++){const a=Math.PI/2*k/np,r=R*Math.cos(a),z=z0+R*Math.sin(a);for(let i=0;i<nt;i++){const t=2*Math.PI*i/nt;v.push([xc+r*Math.cos(t),yc+r*Math.sin(t),z])}}
 const top=v.length;v.push([xc,yc,z0+R]);f.push([...Array(nt).keys()].reverse());
 for(let k=0;k<np-1;k++)for(let i=0;i<nt;i++){const j=(i+1)%nt,a=k*nt;f.push([a+i,a+j,a+nt+j,a+nt+i])}
 const a=(np-1)*nt;for(let i=0;i<nt;i++)f.push([a+i,a+(i+1)%nt,top]);return{mesh:{v,f},col}}
function model3d(fp){const S=[],v=vals,H=+v.H||1,c=+$('t3c').value||.2,mid=a=>Array.isArray(a)?(a[0]+a[1])/2:+a;
 const box=(x0,y0,x1,y1,z0,z1,col)=>{const[a,b]=[Math.min(x0,x1),Math.max(x0,x1)],[d,e]=[Math.min(y0,y1),Math.max(y0,y1)];S.push({pts:[[a,d],[b,d],[b,e],[a,e]],z0,z1,col})};
 const oct=(cx,cy,dia,z0,z1,col)=>{const r=dia/2/Math.cos(Math.PI/8),pts=[];for(let i=0;i<8;i++){const t=Math.PI/8+i*Math.PI/4;pts.push([cx+r*Math.cos(t)*.92,cy+r*Math.sin(t)*.92])}S.push({pts,z0,z1,col})};
 const bx=fp.bx,by=fp.by,mark=(top)=>{const p1=p1pad(fp);if(!p1)return;const d=Math.min(bx,by),sx=Math.sign(p1.x)||-1,sy=Math.sign(p1.y)||1;
  oct(sx*(bx/2-d*.18),sy*(by/2-d*.18),d*.12,top,top+.01,C3.mark)};
 if(fam==='gull2'||fam==='gull4'||fam==='gulltab'){const tip=mid(v.span)/2,tipY=fam==='gull4'&&+v.n2>0&&Array.isArray(v.span2)&&v.span2.every(isFinite)?mid(v.span2)/2:tip,T=mid(v.T),W=mid(v.W),zA=Math.min(H*.45,H-.1),so=.1,BS=fam==='gulltab'&&fp.info&&fp.info.bs||0;
  box(-bx/2,-by/2,bx/2,by/2,so,H,C3.body);
  for(const p of fp.pads){if(p.tab){const s=Math.sign(p.x)||1,tw=mid(v.tabW),tt=mid(v.tabT),x0=bx/2;   // heat-sink tab: only the part beyond the body (the rest is under it, never seen), so it never covers the body
    box(s*x0,p.y-tw/2,s*(tip-s*BS),p.y+tw/2,0,c,C3.metal);continue}
   const hor=fam==='gulltab'||fam==='gull2'||leadHor(p),s=Math.sign(hor?p.x:p.y)||1,a=hor?p.y:p.x,edge=(hor?bx:by)/2,lw=Math.max(hor?p.h:p.w,0)>2*W?(hor?p.h:p.w)*.95:W,ft=hor?tip+(fam==='gulltab'?s*-BS:0):tipY;
   const seg=(r0,r1,z0,z1)=>hor?box(s*r0,a-lw/2,s*r1,a+lw/2,z0,z1,C3.metal):box(a-lw/2,s*r0,a+lw/2,s*r1,z0,z1,C3.metal);
   if(ft-T-c<edge+.05){seg(Math.max(0,edge-.2),ft,0,c);continue}   // short flat lead (SOT-89, power packages)
   seg(ft-T,ft,0,c);seg(ft-T-c,ft-T,0,zA+c/2);seg(edge,ft-T-c,zA-c/2,zA+c/2)}
  mark(H)}
 else if(fam==='nolead'){const T=mid(v.T),W=mid(v.W),tz=.2,zb=.05;box(-bx/2,-by/2,bx/2,by/2,zb,H,C3.body);   // body on a thin standoff: terminals under it never cover it
  for(const p of fp.pads){if(p.ep){box(p.x-p.w/2,p.y-p.h/2,p.x+p.w/2,p.y+p.h/2,0,.02,C3.epad);continue}const hor=leadHor(p),s=Math.sign(hor?p.x:p.y)||1,a=hor?p.y:p.x,e=(hor?bx:by)/2;
   // terminal: the contact under the body, and its flank on the body edge (wettable side)
   if(hor){box(s*(e-T),a-W/2,s*e,a+W/2,0,zb,C3.metal);box(s*e,a-W/2,s*(e+.05),a+W/2,0,Math.min(tz,H*.5),C3.metal)}
   else{box(a-W/2,s*(e-T),a+W/2,s*e,0,zb,C3.metal);box(a-W/2,s*e,a+W/2,s*(e+.05),0,Math.min(tz,H*.5),C3.metal)}}
  mark(H)}
 else if(fam==='bga'){const d=fp.pads.length?fp.pads[0].w/.8:mid(v.ball),so=Math.min(d*.75,H*.4);box(-bx/2,-by/2,bx/2,by/2,so,H,C3.body);for(const p of fp.pads)oct(p.x,p.y,d,0,so+.03,C3.ball);mark(H)}
 else if(fam==='two'&&style3d()==='melf'){const L=mid(v.L),D=Math.min(mid(v.W),H||mid(v.W)),R=D/2,T=mid(v.T)||L*.18,st=$('symT').value;   // MELF: lying cylinder, metal caps
  const lying=(x0,x1,col)=>{if(x1-x0>1e-3)S.push(cylX(x0,x1,0,R,R,col))};
  lying(-L/2,-L/2+T,C3.metal);lying(L/2-T,L/2,C3.metal);
  if(isDiodeSym(st)){const kq=fp.pads.find(p=>/^(K|C|CATHODE|-)$/i.test(((pinList().find(q=>String(q.n)===String(p.n))||{}).nm)||'')),s=kq?Math.sign(kq.x)||-1:-1,bw=Math.min(.5,L*.12);
   const b0=s<0?-L/2+T:L/2-T-bw;lying(-L/2+T,s<0?b0:b0,[.55,.12,.1]);lying(b0,b0+bw,[.08,.08,.08]);lying(b0+bw,L/2-T,[.55,.12,.1])}
  else lying(-L/2+T,L/2-T,st==='R'?[.45,.62,.8]:[.75,.72,.62])}
 else if(fam==='two'){const L=mid(v.L),W=mid(v.W),T=mid(v.T),h=H,Wt=mid(v.Wt)||W,sty=style3d();
  // which end is pin 1 (+ for polarised caps; the band side for diodes = the cathode pin)
  const pins=pinList(),kpin=(pins.find(q=>/^(K|C|CATHODE|-)$/i.test(q.nm))||{}).n,ppin=(pins.find(q=>/^(A|ANODE|\+)$/i.test(q.nm))||{}).n;
  const padX=n=>{const q=fp.pads.find(p=>String(p.n)===String(n));return q?Math.sign(q.x)||-1:0};
  const kSide=padX(kpin)||-padX(ppin)||-1,plusSide=padX(ppin)||-padX(kpin)||(padX(1)||-1);
  const ngon=(cx,cy,d,z0,z1,col,n=20,a0=0,a1=2*Math.PI)=>{const pts=[];const full=a1-a0>=2*Math.PI-1e-6;if(!full)pts.push([cx,cy]);
   for(let k=0;k<=(full?n-1:n);k++){const t=a0+(a1-a0)*k/n;pts.push([cx+d/2*Math.cos(t),cy+d/2*Math.sin(t)])}S.push({pts,z0,z1,col})};
  const ends=(z1)=>{box(-L/2,-W/2,-L/2+T,W/2,0,z1,C3.metal);box(L/2-T,-W/2,L/2,W/2,0,z1,C3.metal)};
  if(sty==='res'){box(-L/2+T,-W/2,L/2-T,W/2,0,h*.82,C3.ceram);box(-L/2+T,-W/2*.96,L/2-T,W/2*.96,h*.82,h,C3.black);ends(h)}
  else if(sty==='mlcc')
   {box(-L/2+T,-W/2,L/2-T,W/2,0,h,C3.cap);ends(h)}
  else if(sty==='ferrite'){box(-L/2+T,-W/2,L/2-T,W/2,0,h,C3.ferr);ends(h)}
  else if(sty==='ind'){box(-L/2+T,-W/2,L/2-T,W/2,0,h,C3.ind);ends(h)}
  else if(sty==='led'){box(-L/2+T,-W/2,L/2-T,W/2,0,h*.45,C3.led);box(-L/2+T*1.2,-W/2*.85,L/2-T*1.2,W/2*.85,h*.45,h,(c=>c?[1,3,5].map(i=>.35+.65*parseInt(c.slice(i,i+2),16)/255):C3.lens)(ledHex(part.ledColor)));ends(h*.45);
   box(kSide*(L/2-T-.12)-.06,-W/2*.85,kSide*(L/2-T-.12)+.06,W/2*.85,h,h+.01,[.2,.6,.3])}
  else if(sty==='pind'){box(-L/2,-W/2,L/2,W/2,.07,h,C3.ferr);box(-L/2,-Wt/2,-L/2+T,Wt/2,0,.06,C3.metal);box(L/2-T,-Wt/2,L/2,Wt/2,0,.06,C3.metal)}
  else if(sty==='elco'){const base=Math.min(W,L-.2),hb=Math.min(.5,h*.12),dc=base*.94,lw=Wt;
   box(-base/2,-base/2,base/2,base/2,.05,hb,C3.black);                              // plastic base
   ngon(0,0,dc,hb,h,C3.alu,28);                                                      // aluminium can
   const a=plusSide>0?Math.PI*.62:-Math.PI*.38;ngon(0,0,dc*.999,h,h+.01,C3.sleeve,14,a,a+Math.PI*.76);  // minus-side mark on top
   box(-L/2,-lw/2,-base/2+T*.6,lw/2,0,.1,C3.metal);box(base/2-T*.6,-lw/2,L/2,lw/2,0,.1,C3.metal)}
  else{ // molded: tantalum / polymer / diode with J-leads
   const col=sty==='tant'?C3.tant:C3.black;box(-L/2+T*.5,-W/2,L/2-T*.5,W/2,.08,h,col);
   box(-L/2,-Wt/2,-L/2+T,Wt/2,0,.12,C3.metal);box(L/2-T,-Wt/2,L/2,Wt/2,0,.12,C3.metal);
   box(-L/2+T*.5-.08,-Wt/2,-L/2+T*.5,Wt/2,0,h*.45,C3.metal);box(L/2-T*.5,-Wt/2,L/2-T*.5+.08,Wt/2,0,h*.45,C3.metal);
   const side=sty==='diode'?kSide:plusSide,bw=Math.max(.15,L*.08),x0=side*(L/2-T*.5-bw*.4);
   if(!(sty==='diode'&&$('symT').value==='D_TVS_BI'))box(x0-bw/2,-W/2+.05,x0+bw/2,W/2-.05,h,h+.01,sty==='diode'?C3.mark:sty==='tant'?[.45,.3,.05]:C3.mark)}}
 else if(fam==='testpad'){const cu=[.86,.72,.32];for(const q of fp.pads){
   if(q.shape==='rect')box(q.x-q.w/2,q.y-q.h/2,q.x+q.w/2,q.y+q.h/2,0,.035,cu);else oct(q.x,q.y,q.w,0,.035,cu);
   if(q.drill&&v.loop){const wr=Math.min(.25,q.drill*.3),hh=+v.H>0?+v.H:5,lw=.9,red=[.85,.15,.12];   // Keystone 5000-style wire loop
    box(q.x-wr,q.y-wr,q.x+wr,q.y+wr,-1.6,hh*.5-wr,C3.metal);box(q.x-lw,q.y-wr,q.x+lw,q.y+wr,hh*.5-wr,hh*.5+wr,red);
    box(q.x-lw,q.y-wr,q.x-lw+2*wr,q.y+wr,hh*.5,hh,red);box(q.x+lw-2*wr,q.y-wr,q.x+lw,q.y+wr,hh*.5,hh,red);box(q.x-lw,q.y-wr,q.x+lw,q.y+wr,hh-2*wr,hh,red)}}}
 else if(fam==='dip'){const r=+v.rows===1?1:2,so=r===2?.5:.3,pin=Math.min(.5,(+v.drill||.8)*.6),P=fp.pads,st=$('symT').value;
  const nm=r===1?sipBase(P.length,part.pkg,$('preset')?.value):'',body=v.dipBody&&v.dipBody!=='box'?v.dipBody:/TO-?92/i.test(nm)?'to92':/TO-?(247|3P)/i.test(nm)?'to247':/TO-?220/i.test(nm)?'to220':'box';
  const lead=(p,top)=>box(p.x-pin/2,p.y-pin/4,p.x+pin/2,p.y+pin/4,-3,top,C3.metal);
  const cylZ=(D,z0,z1,col)=>S.push({pts:stadiumPts(D,D,0,36),z0,z1,col});                // standing cylinder
  const lying=(x0,x1,zc,R,col)=>{if(x1-x0>1e-3)S.push(cylX(x0,x1,0,zc,R,col))};
  if(body==='disc'){const D=bx,T=by,R=D/2,zc=Math.max(H-R,R+.8),N=28,col=[.16,.33,.62];   // standing disc: thin slices of the circle
   S.push(cylY(-T/2,T/2,0,zc,R,col));
   for(const p of P)lead(p,Math.max(.5,zc-Math.sqrt(Math.max(0,R*R-p.x*p.x))+.3))}
  else if(body==='axial'){const L=bx,R=by/2,zc=Math.max(R+.4,H-R),diode=isDiodeSym(st),x0=-L/2,x1=L/2;   // lying cylinder, leads bent down
   const col=diode?[.12,.12,.13]:st==='R'?[.82,.72,.55]:[.3,.45,.7];
   const kq=diode?P.find(p=>/^(K|C|CATHODE|-)$/i.test(((pinList().find(q=>String(q.n)===String(p.n))||{}).nm)||'')):null,ks=kq?Math.sign(kq.x)||-1:-1;
   if(diode){const bw=Math.min(.8,L*.15),bx0=ks<0?x0+L*.08:x1-L*.08-bw;lying(x0,bx0,zc,R,col);lying(bx0,bx0+bw,zc,R*1.01,[.85,.85,.85]);lying(bx0+bw,x1,zc,R,col)}
   else if(st==='R'){const e=L*.12;lying(x0,x0+e,zc,R,col);lying(x0+e,x1-e,zc,R*.88,col);lying(x1-e,x1,zc,R,col);   // resistor: caps and colour bands
    [[.18,[.55,.3,.1]],[.3,[.05,.05,.05]],[.42,[.85,.1,.1]],[.75,[.85,.7,.2]]].forEach(([f,c])=>{const xb=x0+L*f;lying(xb,xb+L*.06,zc,R*.9,c)})}
   else lying(x0,x1,zc,R,col);
   for(const p of P){lead(p,zc);const s=Math.sign(p.x)||1,xe=s>0?x1:x0;box(Math.min(p.x,xe),-pin/4,Math.max(p.x,xe),pin/4,zc-pin/2,zc+pin/2,C3.metal)}}
  else if(body==='can'){const D=bx,top=Math.max(so+1,H);cylZ(D,so,top-.4,st==='C_pol'?C3.sleeve:C3.body);cylZ(D*.9,top-.4,top,C3.alu);
   if(st==='C_pol'){const s=-1;box(s*D/2*.98,-D*.22,s*D/2*.75,D*.22,so,top-.45,[.75,.78,.82])}   // minus stripe
   for(const p of P)lead(p,so+.05)}
  else if(body==='led'){const D=bx,R=D/2,col=(c=>c?[1,3,5].map(i=>.35+.65*parseInt(c.slice(i,i+2),16)/255):C3.lens)(ledHex(part.ledColor)),zt=Math.max(so+1.5,H-R);
   cylZ(D+.8,so+1,so+2,col);cylZ(D,so+2,zt,col);S.push(domeMesh(0,0,zt,R*.995,col))
   for(const p of P)lead(p,so+1.05)}
  else if(body==='switch'){const hb=Math.max(1,Math.min(H-1.2,3.5));box(-bx/2,-by/2,bx/2,by/2,so,so+hb,C3.body);box(-bx/2*.9,-by/2*.9,bx/2*.9,by/2*.9,so+hb,so+hb+.25,C3.metal);
   cylZ(Math.min(bx,by)*.55,so+hb+.25,Math.max(H,so+hb+.6),[.15,.15,.16])}
  else if(body==='to92'){const ry=by*.75,yc=by/2-ry,Q=[[-bx/2,-by/2],[bx/2,-by/2]];for(let i=0;i<=16;i++){const t=Math.PI*i/16;Q.push([bx/2*Math.cos(t),yc+ry*Math.sin(t)])}
   S.push({pts:Q,z0:so,z1:H,col:C3.body})}                                  // TO-92: flat front, round back
  else if(body==='to220'||body==='to247'){const hb=Math.min(H*.58,body==='to247'?20.5:9.2);box(-bx/2,-by/2,bx/2,by/2,so,so+hb,C3.body);   // plastic body, metal tab above and behind
   box(-bx/2,by/2-(body==='to247'?2:1.3),bx/2,by/2,so+hb,H,C3.metal)}
  else box(-bx/2,-by/2,bx/2,by/2,so,H,C3.body);
  if(!['disc','axial','can','led'].includes(body))for(const p of P){lead(p,so+.05);
   if(r===2&&body!=='switch'){const s=Math.sign(p.x)||1;box(Math.min(p.x,s*bx/2),p.y-pin,Math.max(p.x,s*bx/2),p.y+pin,so,so+.3,C3.metal)}}
  if(!['disc','axial','can','led','switch'].includes(body))mark(H)}
 else if(fam==='crystal'){const m=v.mount||'smd4';
  if(m==='tht'){S.push({pts:stadiumPts(bx,by,0,28),z0:.4,z1:H,col:C3.alu});box(-bx/2-.1,-by/2-.1,bx/2+.1,by/2+.1,.25,.4,C3.alu);   // can with a rim
   for(const p of fp.pads)box(p.x-.22,p.y-.22,p.x+.22,p.y+.22,-3,.3,C3.metal)}
  else if(m==='smd2'){box(-bx/2,-by/2,bx/2,by/2,.04,H,C3.black);for(const p of fp.pads)box(p.x-p.w*.4,p.y-p.h*.4,p.x+p.w*.4,p.y+p.h*.4,0,.04,C3.metal)}
  else{const hb=Math.min(H*.45,.4);box(-bx/2,-by/2,bx/2,by/2,.04,hb,C3.ceram);box(-bx/2+.12,-by/2+.12,bx/2-.12,by/2-.12,hb,H,C3.alu);   // ceramic base, metal lid
   for(const p of fp.pads)box(p.x-p.w*.4,p.y-p.h*.4,p.x+p.w*.4,p.y+p.h*.4,0,.04,C3.metal)}}
 else if(fam==='header'){const p=+v.pitch||2.54,bh=+v.bh||2.5,tb=fp.bx>(+v.rows||1)*p+.5,pin=Math.min(.64,p*.25);
  if(tb){box(-bx/2,-by/2,bx/2,by/2,0,bh,[.12,.48,.27]);for(const q of fp.pads){box(-bx/2,q.y-p*.3,-bx/2+.05,q.y+p*.3,bh*.25,bh*.6,[.03,.05,.04]);S.push({pts:Array.from({length:12},(_,k)=>[bx*.15+Math.cos(k*Math.PI/6)*p*.28,q.y+Math.sin(k*Math.PI/6)*p*.28]),z0:bh,z1:bh+.01,col:[.55,.56,.58]});oct(q.x,q.y,pin*1.2,-3,0,C3.metal)}}
  else{box(-bx/2+.05,-by/2+.05,bx/2-.05,by/2-.05,0,bh,C3.black);for(const q of fp.pads){box(q.x-pin/2,q.y-pin/2,q.x+pin/2,q.y+pin/2,0,H,[.86,.72,.32]);box(q.x-pin/2,q.y-pin/2,q.x+pin/2,q.y+pin/2,-3,0,[.86,.72,.32])}}}
 else if(fam==='custom'){const tht=fp.pads.some(p=>p.drill),round=v.bodyShape==='round';
  // the body starts above the pads (no overlap), so the 3D view always draws it in front of the pads under it
  if(v.bodyShape==='disc'){const R=bx/2,T=by,zc=Math.max(H-R,R+.8),N=28,col=[.16,.33,.62],P=fp.pads,
    along=P.length<2||Math.abs(P[1].x-P[0].x)>=Math.abs(P[1].y-P[0].y);   // disc plane through the leads
   S.push(along?cylY(-T/2,T/2,0,zc,R,col):cylX(-T/2,T/2,0,zc,R,col));
   for(const p of P){const off=along?p.x:p.y,top=zc-Math.sqrt(Math.max(0,R*R-off*off))+.3;if(p.drill)oct(p.x,p.y,p.drill*.75,-3,Math.max(.5,top),p.npth?C3.body:C3.metal)}
   return S}
  if(['usbc','usbcv','wtb','wtbs','sma'].includes(v.bodyShape)){const sh=v.bodyShape,MET=C3.metal,BLK=C3.black,NAT=[.93,.9,.82],GOLD=[.86,.72,.38],WHT=[.95,.95,.93];
   // copper and leads first: pads, plated pins through the board, holes
   for(const p of fp.pads){if(p.drill)oct(p.x,p.y,p.drill*(p.npth?.9:.75),-3,p.npth?0:.4,p.npth?C3.body:MET);
    else if(p.poly||p.rot)S.push({pts:padPolygon(p),z0:0,z1:.05,col:MET});else box(p.x-p.w*.47,p.y-p.h*.47,p.x+p.w*.47,p.y+p.h*.47,0,.05,MET)}
   // stadium in the x-z plane (lying shell), as (z, x) pairs counter-clockwise for prismMesh along y
   const stadXZ=(xc,zc,W,T,n=12)=>{const r=T/2,a=Math.max(0,W/2-r),o=[];for(let i=0;i<=n;i++){const t=Math.PI*i/n;o.push([zc+r*Math.cos(t),xc+a+r*Math.sin(t)])}
     for(let i=0;i<=n;i++){const t=Math.PI+Math.PI*i/n;o.push([zc+r*Math.cos(t),xc-a+r*Math.sin(t)])}return o};
   const alongY=(pts,y0,y1,col)=>S.push(prismMesh(pts,y0,y1,(u,q,w)=>[q,w,u],col));
   if(sh==='usbc'){const W=Math.min(bx,8.94),T=Math.min(H,3.26),zc=T/2+.02,y0=-by/2,y1=by/2;
    alongY(stadXZ(0,zc,W,T),y0,y1,MET);                                     // shell
    alongY(stadXZ(0,zc,W-.5,T-.5),y0-.02,y0+.01,BLK);                         // opening
    box(-W/2+1.6,y0-.04,W/2-1.6,y0+.01,zc-.35,zc+.35,[.22,.22,.24]);           // tongue with the contacts
    for(let i=0;i<12;i++){const x=(i-5.5)*.5;box(x-.12,y0-.06,x+.12,y0+.01,zc+.35,zc+.36,GOLD)}
    return S}
   if(sh==='usbcv'){const W=8.94,T=3.26,pts=stadiumPts(W,T,0,24),ip=stadiumPts(W-.5,T-.5,0,24);
    box(-bx/2+.3,-by/2+.3,bx/2-.3,by/2-.3,.06,.6,C3.body);                   // plastic base with the pins
    S.push({pts,z0:.6,z1:H,col:MET});S.push({pts:ip,z0:H,z1:H+.02,col:BLK});box(-W/2+1.6,-.35,W/2-1.6,.35,H+.02,H+.03,[.22,.22,.24]);return S}
   if(sh==='sma'){const B=Math.min(bx,by),Hb=Math.min(1.6,H/3);box(-B/2,-B/2,B/2,B/2,.4,.4+Hb,GOLD);
    S.push({pts:circ2(0,0,3.175,40),z0:.4+Hb,z1:H,col:GOLD});S.push({pts:circ2(0,0,2.05,32),z0:H,z1:H+.02,col:WHT});S.push({pts:circ2(0,0,.45,16),z0:H+.02,z1:H+.04,col:GOLD});return S}
   // wire-to-board housing (natural nylon) with its opening and contacts
   const sig=fp.pads.filter(p=>p.n!==''&&!p.npth&&/^\d+$/.test(String(p.n))),z0=tht?.4:.07;
   box(-bx/2,-by/2,bx/2,by/2,z0,H,NAT);
   if(sh==='wtb'){box(-bx/2+.45,-by/2+.45,bx/2-.45,by/2-.6,H,H+.02,BLK);
    for(const p of sig){const q=.32;box(p.x-q,p.y-q,p.x+q,p.y+q,H+.02,H+.05,MET)}}
   else{box(-bx/2+.4,-by/2-.02,bx/2-.4,-by/2+.01,z0+.3,H-.3,BLK);
    for(const p of sig){box(p.x-.12,-by/2-.05,p.x+.12,-by/2+.01,(z0+H)/2-.1,(z0+H)/2+.1,MET);   // contacts seen in the opening
     const e=p.y>0?by/2:-by/2;box(p.x-p.w*.35,Math.min(p.y,e),p.x+p.w*.35,Math.max(p.y,e),.05,.2,MET)}   // lead from the pad into the body
    for(const p of fp.pads.filter(q=>q.n===''&&!q.drill))box(p.x-p.w*.45,p.y-p.h*.45,p.x+p.w*.45,p.y+p.h*.45,.05,Math.min(H*.6,1.6),MET)}   // mounting tabs
   mark(H+.05);return S}
  const z0=tht?0:.07;if(round)S.push({pts:stadiumPts(bx,by,0,40),z0,z1:H,col:C3.body});else box(-bx/2,-by/2,bx/2,by/2,z0,H,C3.body);
  for(const p of fp.pads){if(p.drill)oct(p.x,p.y,p.drill*(p.npth?.9:.75),-3,tht?0:.06,p.npth?C3.body:C3.metal);
   else if(p.poly||p.rot)S.push({pts:padPolygon(p),z0:0,z1:.05,col:C3.metal});
   else if(p.shape==='circle')oct(p.x,p.y,p.w*.94,0,.05,C3.metal);else box(p.x-p.w*.47,p.y-p.h*.47,p.x+p.w*.47,p.y+p.h*.47,0,.05,C3.metal)}mark(H)}
 return S}
