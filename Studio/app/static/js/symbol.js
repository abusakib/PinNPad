// SPDX-License-Identifier: MIT
/* every diode-like 2-pin symbol (reference D, cathode band on the 3D model) */
const DIODE_SYMS=['D','D_SCH','D_Z','D_TVS','D_TVS_BI','D_PHOTO'];
function isDiodeSym(t){return DIODE_SYMS.includes(t)}
/* PinNPad Studio: Schematic symbol layout and preview */
/* ---- symbols whose pins are found by name (A, K, G, +, ~ ...) ----
   defs: [role, name regex, x, y, dir]. A pin goes to the first matching role that is still free (two pins named AC
   fill AC1 and AC2); more pins of a role are stacked on it (hidden). Pins whose names say nothing take the free roles
   in list order, so the order of defs is the most common pin numbering of that part. */
function rolePins(g,ps,defs){const got=new Map(defs.map(d=>[d[0],[]])),free=[];
 for(const p of ps){const u=String(p.nm).trim().toUpperCase(),m=defs.filter(d=>d[1]&&d[1].test(u));if(!m.length){free.push(p);continue}
  const d=m.find(d=>!got.get(d[0]).length)||m[0];got.get(d[0]).push(p)}
 for(const d of defs)if(!got.get(d[0]).length&&free.length)got.get(d[0]).push(free.shift());
 defs.forEach((d,i)=>{let l=got.get(d[0]);if(!l.length&&!ps.length)l=[{n:String(i+1),nm:d[0]}];
  l.forEach((p,k)=>g.pins.push({n:p.n,nm:p.nm,t:'passive',x:d[2],y:d[3],dir:d[4],len:100,hide:k>0}))});
 if(free.length)g.unmapped=free.map(p=>p.n);return g}
const arrowTo=(g,x0,y0,x1,y1,h=16)=>{const L=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/L,uy=(y1-y0)/L,bx=x1-ux*h,by=y1-uy*h,px=-uy*h/2,py=ux*h/2,r=Math.round;
 g.polys.push([[[x0,y0],[r(bx),r(by)]],0],[[[x1,y1],[r(bx+px),r(by+py)],[r(bx-px),r(by-py)],[x1,y1]],1])};
/* diode on a segment P -> Q (conducts from P to Q): triangle and bar at the middle */
const diodeOn=(g,P,Q,s=16)=>{const L=Math.hypot(Q[0]-P[0],Q[1]-P[1]),u=[(Q[0]-P[0])/L,(Q[1]-P[1])/L],v=[-u[1],u[0]],M=[(P[0]+Q[0])/2,(P[1]+Q[1])/2],r=Math.round;
 const b=[M[0]-u[0]*s,M[1]-u[1]*s],t=[M[0]+u[0]*s,M[1]+u[1]*s];
 g.polys.push([[[r(b[0]+v[0]*s),r(b[1]+v[1]*s)],[r(b[0]-v[0]*s),r(b[1]-v[1]*s)],[r(t[0]),r(t[1])],[r(b[0]+v[0]*s),r(b[1]+v[1]*s)]],1],
  [[[r(t[0]+v[0]*s),r(t[1]+v[1]*s)],[r(t[0]-v[0]*s),r(t[1]-v[1]*s)]],0])};
const MULTI_SYMS=['POT','NJFET','PJFET','IGBT','SCR','TRIAC','BRIDGE','CMC','XFMR','OPTO','SW_PUSH','BAT','BUZZER'];
const PLUS=/^(\+|POS|POSITIVE|PLUS|BAT\+|VBAT\+?|V\+)$/,MINUS=/^(-|−|NEG|NEGATIVE|MINUS|BAT-|V-|GND)$/;
function multiSym(g,t){const ps=pinList();g.texts=g.texts||[];
 if(t==='POT'){g.ref='RV';   // potentiometer / trimmer: zigzag, wiper arrow from the right
  g.polys.push([[[0,100],[0,60],[25,50],[-25,30],[25,10],[-25,-10],[25,-30],[-25,-50],[0,-60],[0,-100]],0]);arrowTo(g,100,0,32,0);
  return rolePins(g,ps,[['1',/^(CW|END1|A|E1|T1)$/,0,100,'U'],['W',/^(W|WIPER|S|SLIDER|WIP)$/,100,0,'R'],['3',/^(CCW|END2|B|E2|T2)$/,0,-100,'D']])}
 if(t==='NJFET'||t==='PJFET'){g.ref='Q';g.circles.push([10,0,115]);
  g.polys.push([[[-10,-60],[-10,60]],0],[[[-10,40],[50,40],[50,100]],0],[[[-10,-40],[50,-40],[50,-100]],0]);
  if(t==='NJFET')arrowTo(g,-100,-40,-12,-40);else arrowTo(g,-12,-40,-100,-40);
  return rolePins(g,ps,[['D',/^(D|DRAIN)$/,50,100,'U'],['S',/^(S|SOURCE)$/,50,-100,'D'],['G',/^(G|GATE)$/,-100,-40,'L']])}
 if(t==='IGBT'){g.ref='Q';g.circles.push([10,0,115]);
  g.polys.push([[[-50,-60],[-50,60]],0],[[[-25,-60],[-25,60]],0],[[[-25,30],[50,75],[50,100]],0],[[[-25,-30],[50,-75],[50,-100]],0],[[[40,-69],[22,-44],[10,-65],[40,-69]],1]);
  return rolePins(g,ps,[['G',/^(G|GATE)$/,-50,0,'L'],['C',/^(C|COLLECTOR)$/,50,100,'U'],['E',/^(E|EMITTER)$/,50,-100,'D']])}
 if(t==='SCR'){g.ref='Q';   // thyristor: anode on top, gate from the cathode side
  g.polys.push([[[0,100],[0,40]],0],[[[0,-30],[0,-100]],0],[[[-40,40],[40,40],[0,-30],[-40,40]],1],[[[-40,-30],[40,-30]],0],[[[15,-30],[55,-70],[100,-70]],0]);
  return rolePins(g,ps,[['K',/^(K|CATHODE|KA)$/,0,-100,'D'],['A',/^(A|ANODE)$/,0,100,'U'],['G',/^(G|GATE)$/,100,-70,'R']])}
 if(t==='TRIAC'){g.ref='Q';
  g.polys.push([[[0,100],[0,40]],0],[[[0,-40],[0,-100]],0],[[[-50,40],[50,40]],0],[[[-50,-40],[50,-40]],0],
   [[[-45,40],[-5,40],[-25,-40],[-45,40]],1],[[[5,-40],[45,-40],[25,40],[5,-40]],1],[[[40,-40],[70,-70],[100,-70]],0]);
  return rolePins(g,ps,[['MT1',/^(MT1|A1|T1)$/,0,-100,'D'],['MT2',/^(MT2|A2|T2)$/,0,100,'U'],['G',/^(G|GATE)$/,100,-70,'R']])}
 if(t==='BRIDGE'){g.ref='D';const T=[0,100],B=[0,-100],Lf=[-100,0],Rt=[100,0];
  g.polys.push([[Lf,T,Rt,B,Lf],0]);diodeOn(g,Lf,T);diodeOn(g,Rt,T);diodeOn(g,B,Lf);diodeOn(g,B,Rt);
  g.texts.push([28,130,30,'+',0],[28,-130,30,'−',0]);
  const AC=/^(AC\d?|~\d?|AC[12]?|IN\d?)$/;
  return rolePins(g,ps,[['+',/^(\+|DC\+|POS|V\+|OUT\+|\+DC)$/,0,100,'U'],['~1',AC,-100,0,'L'],['~2',AC,100,0,'R'],['-',/^(-|−|DC-|NEG|V-|OUT-|-DC)$/,0,-100,'D']])}
 if(t==='CMC'||t==='XFMR'){g.ref=t==='CMC'?'L':'T';   // winding 1 = the first two pins of the list, winding 2 = the next two
  for(let i=0;i<4;i++){g.arcs.push([-45+i*30,30,15,0,180]);g.arcs.push([-45+i*30,-30,15,180,360])}
  g.polys.push([[[-100,30],[-60,30]],0],[[[60,30],[100,30]],0],[[[-100,-30],[-60,-30]],0],[[[60,-30],[100,-30]],0],[[[-60,6],[60,6]],0],[[[-60,-6],[60,-6]],0]);
  g.circles.push([-72,50,5],[-72,-50,5]);
  return rolePins(g,ps,[['1',null,-100,30,'L'],['2',null,100,30,'R'],['3',null,-100,-30,'L'],['4',null,100,-30,'R']])}
 if(t==='OPTO'){g.ref='U';g.rects.push([-100,80,100,-80]);   // LED left (anode top), phototransistor right (collector top)
  g.polys.push([[[-100,50],[-50,50],[-50,20]],0],[[[-70,20],[-30,20],[-50,-15],[-70,20]],1],[[[-70,-15],[-30,-15]],0],[[[-50,-15],[-50,-50],[-100,-50]],0],
   [[[25,-30],[25,30]],0],[[[25,15],[60,40],[60,50],[100,50]],0],[[[25,-15],[60,-40],[60,-50],[100,-50]],0],[[[57,-38],[43,-22],[36,-37],[57,-38]],1]);
  arrowTo(g,-22,12,10,12,12);arrowTo(g,-22,-12,10,-12,12);
  return rolePins(g,ps,[['A',/^(A|ANODE|AN)$/,-100,50,'L'],['K',/^(K|CATHODE|KA)$/,-100,-50,'L'],['E',/^(E|EMITTER)$/,100,-50,'R'],['C',/^(C|COLLECTOR|COL)$/,100,50,'R']])}
 if(t==='SW_PUSH'){g.ref='SW';   // push-button; 4 pins: the first two on the left (connected), the next two on the right
  g.circles.push([-60,0,10],[60,0,10]);g.polys.push([[[-70,30],[70,30]],0],[[[0,30],[0,70]],0],[[[-25,70],[25,70]],0]);
  if(ps.length>=4){g.polys.push([[[-100,50],[-60,50],[-60,10]],0],[[[-100,-50],[-60,-50],[-60,-10]],0],[[[100,50],[60,50],[60,10]],0],[[[100,-50],[60,-50],[60,-10]],0]);
   return rolePins(g,ps,[['1',null,-100,50,'L'],['2',null,-100,-50,'L'],['3',null,100,50,'R'],['4',null,100,-50,'R']])}
  g.polys.push([[[-100,0],[-70,0]],0],[[[70,0],[100,0]],0]);
  return rolePins(g,ps,[['1',null,-100,0,'L'],['2',null,100,0,'R']])}
 if(t==='BAT'){g.ref='BT';   // two cells, + on top
  g.polys.push([[[0,100],[0,30]],0],[[[-40,30],[40,30]],0],[[[-20,12],[20,12]],0],[[[-40,-12],[40,-12]],0],[[[-20,-30],[20,-30]],0],[[[0,-30],[0,-100]],0]);
  g.texts.push([45,62,30,'+',0]);return rolePins(g,ps,[['+',PLUS,0,100,'U'],['-',MINUS,0,-100,'D']])}
 if(t==='BUZZER'){g.ref='BZ';   // buzzer: D-shaped body, + on top
  g.polys.push([[[-100,30],[0,30]],0],[[[-100,-30],[0,-30]],0],[[[0,55],[0,-55]],0]);g.arcs.push([0,0,55,270,450]);
  g.texts.push([-55,55,30,'+',0]);return rolePins(g,ps,[['+',PLUS,-100,30,'L'],['-',MINUS,-100,-30,'L']])}
 return g}

const PWR=/^([APDS]?V(CC|DD|IN|BAT|BUS|IO|CORE|CAP|PP|M)\w*|\+\d\w*|3V3|5V)$/i,GND=/^([ADPES])?(GND|VSS)\w*$|^EP(AD)?$/i,TYPES=['input','output','bidir','power','gnd','passive','oc','tristate','nc'];
function pinList(){return $('pins').value.split('\n').map(l=>l.trim().split(/\s+/)).filter(a=>a[0]&&!a[0].startsWith('#')).map(([n,nm,...rest])=>{nm=nm||n;let t='',side='',group='';
 for(const tk of rest){const lo=tk.toLowerCase();if(!t&&TYPES.includes(lo))t=lo;else if(!side&&/^[LRTB]$/.test(tk))side=tk;else if(!group)group=tk}
 if(!t)t=GND.test(nm)?'gnd':PWR.test(nm)?'power':/^N\/?C$/i.test(nm)?'nc':'bidir';return{n,nm,t,side,group}})}
const bar=nm=>/[#*]$/.test(nm)&&nm.length>1,base=nm=>bar(nm)?nm.slice(0,-1):nm;
function symLayout(){const t=$('symT').value,g={rects:[],polys:[],arcs:[],circles:[],pins:[],box:t==='box'};$('symModeWrap').hidden=!g.box;
 // options that belong to one symbol type follow the type on every update (also when a preset or the AI sets it)
 $('ledWrap').style.display=t==='LED'?'':'none';$('bdWrap').style.display=/MOS$/.test(t)?'flex':'none';
 if(t==='TP'){const ps=pinList(),p1=ps[0]||{n:'1',nm:'TP'};g.ref='TP';g.circles.push([0,30,30]);
  g.pins.push({n:p1.n,nm:p1.nm,t:'passive',x:0,y:0,dir:'D',len:100});if(ps.length>1)g.unmapped=ps.slice(1).map(p=>p.n);return g}
 if(['NMOS','PMOS','NPN','PNP'].includes(t)){const mos=t.endsWith('MOS'),ps=pinList();g.ref='Q';
  const role=nm=>{const u=nm.toUpperCase();return mos?(/^(G|GATE)\b|^G\d*$/.test(u)?'G':/^(D|DRAIN)\b|^D\d*$/.test(u)?'D':/^(S|SOURCE)\b|^S\d*$/.test(u)?'S':null):(/^(B|BASE)\b|^B\d*$/.test(u)?'B':/^(C|COLLECTOR)\b|^C\d*$/.test(u)?'C':/^(E|EMITTER)\b|^E\d*$/.test(u)?'E':null)};
  const pos=mos?{G:[-50,0,'L'],D:[50,100,'U'],S:[50,-100,'D']}:{B:[-25,0,'L'],C:[50,100,'U'],E:[50,-100,'D']};g.stack={};
  for(const p of ps){const r=role(p.nm);if(!r)continue;const[x,y,dir]=pos[r];g.pins.push({n:p.n,nm:r,t:'passive',x,y,dir,len:100,hide:!!g.stack[r]});(g.stack[r]=g.stack[r]||[]).push(p.n)}
  g.unmapped=ps.filter(p=>!role(p.nm)).map(p=>p.n);g.circles.push([10,0,115]);
  if(mos){g.polys.push([[[-50,-60],[-50,60]],0],[[[-25,45],[-25,85]],0],[[[-25,-20],[-25,20]],0],[[[-25,-85],[-25,-45]],0],[[[-25,65],[50,65],[50,100]],0],[[[-25,-65],[50,-65],[50,-100]],0],[[[-25,0],[50,0],[50,-65]],0]);
   g.polys.push(t==='NMOS'?[[[-25,0],[5,15],[5,-15],[-25,0]],1]:[[[20,0],[-10,15],[-10,-15],[20,0]],1]);
   if($('bodyDiode').checked){const X=90;   // drain/source tap -> diode at x=90 -> back; NMOS: anode at source, PMOS: anode at drain
    g.polys.push([[[50,65],[X,65],[X,14]],0],[[[50,-65],[X,-65],[X,-14]],0]);
    if(t==='NMOS')g.polys.push([[[X-14,-14],[X+14,-14],[X,12],[X-14,-14]],1],[[[X-14,12],[X+14,12]],0]);
    else g.polys.push([[[X-14,14],[X+14,14],[X,-12],[X-14,14]],1],[[[X-14,-12],[X+14,-12]],0])}}
  else{g.polys.push([[[-25,-60],[-25,60]],0],[[[-25,30],[50,75],[50,100]],0],[[[-25,-30],[50,-75],[50,-100]],0]);
   g.polys.push(t==='NPN'?[[[40,-69],[22,-44],[10,-65],[40,-69]],1]:[[[-10,-39],[20,-43],[8,-64],[-10,-39]],1])}
  return g}
 if(t==='XTAL4'){   // crystal with two case / ground pins: crystal left-right, case pins top and bottom
  const ps=pinList(),gnd=q=>/^(GND|VSS|CASE|SHIELD|NC|N\.C\.?|DNC)\w*$/i.test(String(q.nm).trim());let xs=ps.filter(q=>!gnd(q)),gs=ps.filter(gnd);
  if(!ps.length){xs=[{n:'1',nm:'1'},{n:'3',nm:'3'}];gs=[{n:'2',nm:'GND'},{n:'4',nm:'GND'}]}else if(xs.length<2){xs=[ps[0],ps[2]||ps[1]].filter(Boolean);gs=ps.filter(q=>!xs.includes(q))}
  g.ref='Y';g.pins=[];const[a,b]=xs;if(a)g.pins.push({n:a.n,nm:a.nm,t:'passive',x:-100,y:0,dir:'L',len:100});if(b)g.pins.push({n:b.n,nm:b.nm,t:'passive',x:100,y:0,dir:'R',len:100});
  if(gs[0])g.pins.push({n:gs[0].n,nm:gs[0].nm,t:'passive',x:0,y:-80,dir:'D',len:100});if(gs[1])g.pins.push({n:gs[1].n,nm:gs[1].nm,t:'passive',x:0,y:80,dir:'U',len:100});
  const used=new Set(g.pins.map(q=>q.n));const rest=ps.filter(q=>!used.has(q.n));if(rest.length)g.unmapped=rest.map(q=>q.n);
  g.polys.push([[[-100,0],[-40,0]],0],[[[40,0],[100,0]],0],[[[-40,40],[-40,-40]],0],[[[40,40],[40,-40]],0],[[[-25,50],[25,50],[25,-50],[-25,-50],[-25,50]],0],
   [[[-70,80],[70,80],[70,-80],[-70,-80],[-70,80]],0]);return g}
 if(MULTI_SYMS.includes(t))return multiSym(g,t);
 if(t!=='box'){const ps=pinList();let p1=ps[0]||{n:'1',nm:'1'},p2=ps[1]||{n:'2',nm:'2'};
  // diodes: the cathode goes to the bar (left); a pin named A / ANODE listed first is swapped
  if(isDiodeSym(t)&&t!=='D_TVS_BI'){const an=q=>/^(A|ANODE|AN|\+)$/i.test(String(q.nm).trim()),ka=q=>/^(K|C|CATHODE|KA|-)$/i.test(String(q.nm).trim());if(an(p1)||ka(p2))[p1,p2]=[p2,p1]}
  const vert=t==='R'||t==='C'||t==='FUSE'||t==='PTC'||t==='NTC'||t==='MOV'||t==='GDT';   // resistor and MLCC drawn vertically like common Altium libraries (pin 1 on top)
  g.pins=vert?[{n:p1.n,nm:p1.nm,t:'passive',x:0,y:100,dir:'U',len:100},{n:p2.n,nm:p2.nm,t:'passive',x:0,y:-100,dir:'D',len:100}]
   :[{n:p1.n,nm:p1.nm,t:'passive',x:-100,y:0,dir:'L',len:100},{n:p2.n,nm:p2.nm,t:'passive',x:100,y:0,dir:'R',len:100}];g.ref=isDiodeSym(t)||t==='LED'?'D':t==='XTAL'?'Y':t==='FUSE'||t==='PTC'?'F':t==='NTC'?'TH':t==='MOV'?'RV':t==='GDT'?'GDT':t==='FB'?'FB':t[0];if(ps.length>2)g.unmapped=ps.slice(2).map(p=>p.n);
  if(t==='FUSE')g.polys.push([[[0,100],[0,-100]],0],[[[-22,55],[22,55],[22,-55],[-22,-55],[-22,55]],0]);   // fuse: box with the lead running through (IEC)
  else if(t==='MOV'){g.texts=g.texts||[];   // varistor (VDR): resistor box, diagonal with a short tail, U
   g.polys.push([[[0,100],[0,55]],0],[[[0,-55],[0,-100]],0],[[[-22,55],[22,55],[22,-55],[-22,-55],[-22,55]],0],[[[-62,-62],[-45,-62],[45,62]],0]);
   g.texts.push([-55,48,32,'U',0])}
  else if(t==='GDT'){g.polys.push([[[0,100],[0,22]],0],[[[0,-22],[0,-100]],0],[[[-30,22],[30,22]],0],[[[-30,-22],[30,-22]],0]);g.circles.push([0,0,50]);g.circles.push([0,0,4])}   // gas discharge tube
  else if(t==='FB'){g.polys.push([[[-100,0],[-28,0]],0],[[[28,0],[100,0]],0],[[[-38,-8],[-8,-38],[38,8],[8,38],[-38,-8]],1])}   // ferrite bead: tilted filled block
  else if(t==='PTC'||t==='NTC'){g.texts=g.texts||[];   // thermistor: resistor box, diagonal with a short tail, +t° / -t°
   g.polys.push([[[0,100],[0,55]],0],[[[0,-55],[0,-100]],0],[[[-22,55],[22,55],[22,-55],[-22,-55],[-22,55]],0],[[[-62,-62],[-45,-62],[45,62]],0]);
   g.texts.push([-62,48,32,(t==='PTC'?'+':'-')+'t°',0])}
  else if(t==='R')g.polys.push([[[0,100],[0,60],[25,50],[-25,30],[25,10],[-25,-10],[25,-30],[-25,-50],[0,-60],[0,-100]],0]);   // zigzag resistor
  else if(t==='C')g.polys.push([[[0,100],[0,15]],0],[[[0,-15],[0,-100]],0],[[[-60,15],[60,15]],0],[[[-60,-15],[60,-15]],0]);  // two plates
  else if(t==='C_pol'){g.polys.push([[[-100,0],[-20,0]],0],[[[20,0],[100,0]],0],[[[-20,70],[-20,-70]],0]);g.arcs.push([90,0,70,135,225]);g.polys.push([[[-70,50],[-40,50]],0],[[[-55,65],[-55,35]],0])}
  else if(t==='L'){for(let i=0;i<4;i++)g.arcs.push([-75+i*50,0,25,0,180])}
  else if(t==='XTAL')g.polys.push([[[-100,0],[-40,0]],0],[[[40,0],[100,0]],0],[[[-40,40],[-40,-40]],0],[[[40,40],[40,-40]],0],[[[-25,50],[25,50],[25,-50],[-25,-50],[-25,50]],0]);   // crystal: plates and quartz
  else if(t==='D_TVS_BI'){   // bidirectional TVS: two triangles meeting at a Z-shaped bar
   g.polys.push([[[-100,0],[-80,0]],0],[[[80,0],[100,0]],0],[[[-80,50],[-80,-50],[0,0],[-80,50]],1],[[[80,50],[80,-50],[0,0],[80,50]],1],[[[-20,60],[0,50],[0,-50],[20,-60]],0])}
  else{g.polys.push([[[-100,0],[-40,0]],0],[[[40,0],[100,0]],0],[[[40,50],[40,-50],[-40,0],[40,50]],1]);   // leads stop at the triangle (no line through it)
   // cathode bar: plain diode |, Schottky S-hook, Zener Z-tails, unidirectional TVS tails bent both towards the cathode
   g.polys.push(t==='D_SCH'?[[[-20,35],[-20,50],[-40,50],[-40,-50],[-60,-50],[-60,-35]],0]:t==='D_Z'?[[[-60,60],[-40,50],[-40,-50],[-20,-60]],0]:
    t==='D_TVS'?[[[-60,62],[-40,50],[-40,-50],[-60,-62]],0]:[[[-40,50],[-40,-50]],0]);if(t==='LED'){const c=ledHex(part.ledColor);if(c){const tri=q=>q[1]===1&&q[0].length===4&&q[0][2][0]===-40;g.polys=g.polys.map(q=>tri(q)?[q[0],0]:q);g.polys.unshift([[[40,50],[40,-50],[-40,0],[40,50]],2,c])}}if(t==='D_PHOTO')for(const dx of[0,38])arrowTo(g,26+dx,100,-4+dx,62,18);if(t==='LED')for(const dx of[0,38]){   // two light arrows pointing out, each a shaft plus a closed, filled head
   const x0=-8+dx,y0=58,x1=26+dx,y1=100,L=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/L,uy=(y1-y0)/L,bx=x1-ux*18,by=y1-uy*18,px=-uy*8,py=ux*8,r=Math.round;
   g.polys.push([[[x0,y0],[r(bx),r(by)]],0],[[[x1,y1],[r(bx+px),r(by+py)],[r(bx-px),r(by-py)],[x1,y1]],1])}}
  return g}
 g.ref=fam==='header'||(fam==='custom'&&vals.conn)||/^connector/i.test(part.cat||'')?'J':fam==='testpad'?'TP':'U';const all=pinList(),mode0=$('symMode').value,mode=mode0==='draw'||mode0==='drawpins'?'ds':mode0;
 if((mode0==='draw'||mode0==='drawpins')&&drawingOk(part.drawing)){layDrawing(g,all,mode0==='draw');return g}
 const parts=splitUnits(all);
 g.units=parts.map((u,k)=>{const gu=k===0?g:{rects:[],polys:[],arcs:[],circles:[],pins:[],box:true,ref:'U'};gu.title=u.title;layBox(gu,u.pins,parts.length>1&&mode==='pkg'?'func':mode,u.power,parts.length>1);return gu});
 return g}
function splitUnits(ps){const sp=$('symSplit').value,lim=sp==='off'?1e9:+sp;if(ps.length<=lim)return[{title:'',pins:ps}];
 const max=40,isP=p=>p.t==='power'||p.t==='gnd',pw=ps.filter(isP),sig=ps.filter(p=>!isP(p)),key=p=>p.group||(p.nm.match(/^([A-Za-z_]+?)\d/)||[,p.nm])[1],grp=new Map();
 for(const p of sig){const k=key(p);if(!grp.has(k))grp.set(k,[]);grp.get(k).push(p)}
 const units=[];let small=null;for(const[k,l]of grp){const nat=(a,b)=>a.nm.localeCompare(b.nm,undefined,{numeric:true});l.sort(nat);
  if(l.length>=10){for(let i=0;i<l.length;i+=max)units.push({pins:l.slice(i,i+max),names:[k]})}
  else{if(!small||small.pins.length+l.length>max){small={pins:[],names:[]};units.push(small)}small.names.push(k);small.pins.push(...l)}}
 for(let i=0;i<pw.length;i+=60)units.push({pins:pw.slice(i,i+60),power:true,names:['POWER']});
 units.forEach(u=>u.title=u.names.slice(0,3).join(' / ')+(u.names.length>3?' …':''));return units.length?units:[{title:'',pins:ps}]}
function layBox(g,ps,mode,powerUnit,big){let side={L:[],R:[],T:[],B:[]},grouped=ps.some(p=>p.group);
 const pre=x=>(x.nm.match(/^([A-Za-z_]+?)\d/)||[,x.nm])[1],gk=p=>p.group||pre(p),ord=new Map();ps.forEach(p=>{if(!ord.has(gk(p)))ord.set(gk(p),ord.size)});
 const nat=(a,b)=>a.nm.localeCompare(b.nm,undefined,{numeric:true}),srt=l=>l.sort((a,b)=>(ord.get(gk(a))-ord.get(gk(b)))||nat(a,b));
 if(powerUnit){for(const p of ps)(p.t==='gnd'?side.R:side.L).push(p);srt(side.L);srt(side.R)}
 else if(mode==='ds'&&ps.some(p=>p.side)){for(const p of ps)side[p.side||(p.t==='power'?'T':p.t==='gnd'?'B':p.t==='input'?'L':'R')].push(p);
  if(big)for(const k of 'LRTB')side[k]=side[k].map((p,i)=>[p,i]).sort((a,b)=>(ord.get(gk(a[0]))-ord.get(gk(b[0])))||a[1]-b[1]).map(a=>a[0])
  // pins with the same name (SW on 3 pins, PGND on 2) stay next to each other
  for(const k of 'LRTB'){const out=[],by=new Map();for(const p of side[k]){const n=String(p.nm).trim().toUpperCase();if(by.has(n))by.get(n).push(p);else{const a=[p];by.set(n,a);out.push(a)}}side[k]=out.flat()}}
 else if(mode==='pkg'&&cur&&cur.pads.length){const pos={};for(const d of cur.pads)pos[String(d.n)]=d;const tmp={L:[],R:[],T:[],B:[]};
  for(const p of ps){const d=pos[p.n];let k='R';if(d){if(d.ep||(Math.abs(d.x)<1e-6&&Math.abs(d.y)<1e-6))k='B';else if(Math.abs(d.x)>=Math.abs(d.y))k=d.x<0?'L':'R';else k=d.y>0?'T':'B'}tmp[k].push([p,d||{x:0,y:-1e3}])}
  side.L=tmp.L.sort((a,b)=>b[1].y-a[1].y).map(a=>a[0]);side.R=tmp.R.sort((a,b)=>b[1].y-a[1].y).map(a=>a[0]);
  side.T=tmp.T.sort((a,b)=>a[1].x-b[1].x).map(a=>a[0]);side.B=tmp.B.sort((a,b)=>a[1].x-b[1].x).map(a=>a[0])}
 else{const rest=[],grp={};for(const p of ps){if(p.t==='power')side.T.push(p);else if(p.t==='gnd')side.B.push(p);else if(p.t==='input')side.L.push(p);else if(['output','oc','tristate'].includes(p.t))side.R.push(p);else rest.push(p)}
  srt(side.L);srt(side.R);srt(side.T);srt(side.B);const gm=new Map();srt(rest).forEach(p=>{const k=gk(p);if(!gm.has(k))gm.set(k,[]);gm.get(k).push(p)});
  [...gm.values()].sort((a,b)=>b.length-a.length).forEach(gp=>(side.L.length<=side.R.length?side.L:side.R).push(...gp))}
 const key=gk;
 if((big||mode!=='ds')&&mode!=='pkg'&&!side.T.length&&!side.B.length&&(!side.L.length||!side.R.length)){const one=side.L.length?side.L:side.R;if(one.length>12){let cut=Math.ceil(one.length/2),best=cut;for(let d=0;d<=cut;d++){for(const c of[cut-d,cut+d])if(c>0&&c<one.length&&gk(one[c-1])!==gk(one[c])){best=c;d=1e9;break}}const a=one.slice(0,best),b=one.slice(best);side.L=a;side.R=b}}
 const gaps=l=>{if(mode==='pkg')return l;const sz={};l.forEach(p=>sz[key(p)]=(sz[key(p)]||0)+1);const o=[];let last=null;for(const p of l){const k=key(p);if(last!==null&&k!==last&&(grouped||Math.max(sz[k],sz[last])>=3))o.push(null);o.push(p);last=k}return o};
 const L=gaps(side.L),Rr=gaps(side.R),T=gaps(side.T),B=gaps(side.B),ch=55,mx=l=>Math.max(0,...l.filter(Boolean).map(p=>base(p.nm).length));
 let width=Math.max((mx(side.L)+mx(side.R))*ch+300,(Math.max(T.length,B.length)+1)*100,400);width=Math.ceil(width/200)*200;
 const rows=Math.max(L.length,Rr.length,1),tb=(T.length||B.length)?mx(side.T.concat(side.B))*ch+100:0;
 let height=(rows+1)*100+(T.length?tb:0)+(B.length?tb:0);height=Math.ceil(height/200)*200;
 const hw=width/2,hh=height/2;g.rects.push([-hw,hh,hw,-hh,1]);
 const yTop=Math.floor(((rows-1)*100/2+((B.length?tb:0)-(T.length?tb:0))/2)/100)*100;
 const col=(l,x,d)=>{let y=yTop;for(const p of l){if(p)g.pins.push({...p,x,y,dir:d,len:200});y-=100}};
 const row=(l,y,d)=>{let x=Math.floor(-((l.length-1)*100/2)/100)*100;for(const p of l){if(p)g.pins.push({...p,x,y,dir:d,len:200});x+=100}};
 col(L,-hw,'L');col(Rr,hw,'R');row(T,hh,'U');row(B,-hh,'D');return g}
const DV={L:[-1,0],R:[1,0],U:[0,1],D:[0,-1]};
let unitSel=0;
/* symbol colours as in Altium's own libraries: IC boxes dark red on yellow, discrete symbols blue */
const SC=g=>g.box?'#800000':'#0000ff';
/* big datasheet drawings are drawn at true text size (zoom in to read), so pin names never look overlapped */
function drawSym(g0){const U=g0.units||[g0];if(unitSel>=U.length)unitSel=0;const g=U[unitSel];
 $('unitTabs').innerHTML=U.length>1?U.map((u,k)=>`<button data-u="${k}" class="${k===unitSel?'on':''}">Part ${k+1}${u.title?': '+esc(u.title):''}</button>`).join(''):'';
 const s=$('sym'),W=s.clientWidth||500,H=s.clientHeight||360,pts=[];
 g.rects.forEach(r=>pts.push([r[0],r[1]],[r[2],r[3]]));g.pins.forEach(p=>pts.push([p.x+DV[p.dir][0]*p.len,p.y+DV[p.dir][1]*p.len]));g.polys.forEach(q=>pts.push(...q[0]));(g.circles||[]).forEach(([cx,cy,r])=>pts.push([cx-r,cy-r],[cx+r,cy+r]));
 if(!pts.length){s.innerHTML='';return}const m=120,xa=Math.min(...pts.map(p=>p[0]))-m,xb=Math.max(...pts.map(p=>p[0]))+m,ya=Math.min(...pts.map(p=>p[1]))-m,yb=Math.max(...pts.map(p=>p[1]))+m;
 const sc=Math.min(W/(xb-xa),(H-30)/(yb-ya),.8),X=x=>W/2+(x-(xa+xb)/2)*sc,Y=y=>H/2+15-(y-(ya+yb)/2)*sc,fs=50*sc<7&&g.texts?50*sc:Math.max(7,50*sc);let h='';
 for(const[cx,cy,r]of g.circles||[])h+=`<circle cx="${X(cx)}" cy="${Y(cy)}" r="${r*sc}" fill="none" stroke="${SC(g)}" stroke-width="2"/>`;
 for(const[r,nums]of Object.entries(g.stack||{})){const p=g.pins.find(q=>q.nm===r),[dx,dy]=DV[p.dir],hx=p.x+dx*p.len,hy=p.y+dy*p.len;
  h+=`<text x="${X(hx)+(dy?8:0)}" y="${Y(hy)+(dy?(dy>0?4:fs*.8):-6)}" font-size="${fs*.8}" text-anchor="${dy?'start':'middle'}"><tspan font-weight="700">${esc(r)}</tspan> <tspan fill="#666">${esc(nums.join(','))}</tspan></text>`}
 for(const r of g.rects)h+=`<rect x="${X(r[0])}" y="${Y(r[1])}" width="${(r[2]-r[0])*sc}" height="${(r[1]-r[3])*sc}" fill="${r[4]?'#ffffb0':'none'}" stroke="${SC(g)}" stroke-width="2"/>`;
 for(const[cx,cy,r,f]of g.dots||[])h+=`<circle cx="${X(cx)}" cy="${Y(cy)}" r="${Math.max(2,r*sc)}" fill="${f?SC(g):'none'}" stroke="${SC(g)}" stroke-width="1.5"/>`;
 for(const[tx,ty,ts,str,bd]of g.texts||[])h+=`<text x="${X(tx)}" y="${Y(ty)+ts*sc*.35}" font-size="${g.texts&&50*sc<7?ts*sc:Math.max(7,ts*sc)}"${bd?' font-weight="bold"':''} text-anchor="middle" fill="${SC(g)}">${esc(str)}</text>`;
 for(const[q,f,col]of g.polys)h+=`<polyline points="${q.map(p=>X(p[0])+','+Y(p[1])).join(' ')}" fill="${f===2?col:f?SC(g):'none'}" stroke="${SC(g)}" stroke-width="${g.rects.length&&g.texts?1.4:2}" stroke-linejoin="round" stroke-linecap="round"/>`;
 for(const[cx,cy,r,a0,a1]of g.arcs){const P=a=>[cx+r*Math.cos(a*Math.PI/180),cy+r*Math.sin(a*Math.PI/180)],s0=P(a0),s1=P(a1);h+=`<path d="M${X(s0[0])},${Y(s0[1])} A${r*sc},${r*sc} 0 0 0 ${X(s1[0])},${Y(s1[1])}" fill="none" stroke="${SC(g)}" stroke-width="2"/>`}
 for(const p of g.pins){const[dx,dy]=DV[p.dir],hx=p.x+dx*p.len,hy=p.y+dy*p.len;h+=`<line x1="${X(p.x)}" y1="${Y(p.y)}" x2="${X(hx)}" y2="${Y(hy)}" stroke="#000" stroke-width="1.5"/>`;
  if(!g.box)continue;
  if(dy===0){h+=`<text x="${X(p.x-dx*30)}" y="${Y(p.y)+fs*.35}" font-size="${fs}" text-anchor="${dx<0?'start':'end'}"${bar(p.nm)?' text-decoration="overline"':''}>${esc(base(p.nm))}</text><text x="${X(p.x+dx*p.len/2)}" y="${Y(p.y)-3}" font-size="${fs*.75}" fill="#666" text-anchor="middle">${esc(p.n)}</text>`}
  else{const ny=p.y-dy*30;h+=`<text transform="rotate(-90 ${X(p.x)+fs*.35} ${Y(ny)})" x="${X(p.x)+fs*.35}" y="${Y(ny)}" font-size="${fs}" text-anchor="${dy>0?'end':'start'}"${bar(p.nm)?' text-decoration="overline"':''}>${esc(base(p.nm))}</text><text x="${X(p.x)+3}" y="${Y(p.y+dy*p.len/2)}" font-size="${fs*.75}" fill="#666">${esc(p.n)}</text>`}}
 s.innerHTML=h+`<text x="12" y="24" font-weight="700" font-size="15">${esc(g.ref)}?  ${esc(part.name)}${U.length>1?'  (part '+(unitSel+1)+' of '+U.length+')':''}</text>`}
/* gentle wheel zoom: about 8 % per mouse-wheel notch, smooth on touchpads */
const wheelZoom=e=>Math.exp(-Math.max(-300,Math.min(300,e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1)))*.0008);
