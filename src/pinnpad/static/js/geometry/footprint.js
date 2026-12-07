// SPDX-License-Identifier: MIT
/* PinNPad Studio: Footprint geometry: pads, silkscreen, courtyard, pin-1 mark, footprint view */
function ipcName({fam, vals: v, dens, symbol, style, pads}){const d={A:'M',B:'N',C:'L'}[dens],h=x=>Math.round(x*100),t=x=>String(Math.round(x*10)).padStart(2,'0'),md=a=>Array.isArray(a)?(a[0]+a[1])/2:+a,H=h(+v.H||1);
 if(fam==='gull2'){const n=v.pins,pre=n<=6&&v.pitch>=.65&&md(v.span)<3.5?'SOT':v.pitch>=1.27?'SOIC':'SOP';return`${pre}${h(v.pitch)}P${h(md(v.span))}X${H}-${n}${d}`}
 if(fam==='gull4'){const rc=+v.n2>0&&Array.isArray(v.span2)&&v.span2.every(isFinite);return`QFP${h(v.pitch)}P${h(md(v.span))}X${h(md(rc?v.span2:v.span))}X${H}-${rc?2*(v.n+ +v.n2):4*v.n}${d}`}
 if(fam==='gulltab')return`${md(v.span)>8?'TO':'SOT'}${h(v.pitch)}P${h(md(v.span))}X${H}-${pads.length}${d}`;
 if(fam==='nolead')return`${v.nx?'QFN':'SON'}${h(v.pitch)}P${h(md(v.bx))}X${h(md(v.by))}X${H}-${2*(v.nx+v.ny)+(v.epx>0?1:0)}${v.epx>0?`T${h(v.epx)}X${h(v.epy)}`:''}${d}`;
 if(fam==='bga')return`BGA${pads.length}C${h(v.pitch)}P${v.cols}X${v.rows}_${h(md(v.bx))}X${h(md(v.by))}X${H}`;
 if(fam==='two'){const st=symbol,sy=style;if(sy==='elco')return`CAPAE${h(md(v.W))}X${H}${d}`;
  const pre=sy==='pind'?'INDM':v.kind==='molded'?(st==='C'||st==='C_pol'?'CAPMP':st==='LED'?'LEDM':st==='R'||st==='NTC'||st==='MOV'?'RESM':st==='FUSE'||st==='PTC'?'FUSM':'DIOM'):({R:'RESC',C:'CAPC',C_pol:'CAPC',L:'INDC',D:'DIOC',D_SCH:'DIOC',D_Z:'DIOC',D_TVS:'DIOC',D_TVS_BI:'DIOC',LED:'LEDC',FUSE:'FUSC',PTC:'FUSC',NTC:'RESC',MOV:'RESC',GDT:'RESC',FB:'INDC',D_PHOTO:'DIOC'}[st]||'RESC');
  return`${pre}${t(md(v.L))}${t(md(v.W))}X${H}${d}`}
 return null}
/* single-row through-hole name: the datasheet package if it is a single-row one (TO-92, TO-220, SIP), else the preset, else SIP-n */
function sipBase(n, pkg, pre){const pk=String(pkg||'');
 if(/\b(TO|SIP|SIL|ZIP)[-\s]?\d*/i.test(pk))return pk;
 if(pre&&FAMS.dip.presets[pre])return pre.replace(/\s*\(.*?\)\s*/g,' ').trim();
 return 'SIP-'+n}
/* KiCad-style names for the through-hole bodies that have their own look */
function dipName(v,r,n,p,st){const mid=a=>Array.isArray(a)?(a[0]+a[1])/2:+a,D=+mid(v.bx).toFixed(2),W=+mid(v.by).toFixed(2),b=v.dipBody;
 const pre=({R:'R',C:'C',C_pol:'CP',L:'L',MOV:'RV',NTC:'TH',PTC:'TH',LED:'LED',BUZZER:'Buzzer',FUSE:'Fuse'}[st])||(isDiodeSym(st)?'D':'');
 if(b==='disc'&&r===1)return`${pre==='CP'?'C':pre||'Disc'}_Disc_D${D}mm_W${W}mm_P${p}mm`;
 if(b==='axial')return`${pre||'Axial'}_Axial_L${D}mm_D${W}mm_P${p}mm_Horizontal`;
 if(b==='can')return`${pre||'Radial'}_Radial_D${D}mm_P${p}mm`;
 if(b==='led')return`LED_D${D}mm_P${p}mm`;
 if(b==='switch')return`SW_Push_${D}x${W}mm`;
 return''}
function build(){
 return buildFootprint({
  fam, vals, dens, part, pins: pinList(), style: fam==='two'?style3d():null,
  naming: $('naming').value, symbol: $('symT').value, preset: $('preset')?.value, silkMode
 });
}

function buildFootprint({fam, vals: v, dens, part, pins, style, naming, symbol, preset, silkMode}){const pads=[],info={},w=[];let bx,by,name;
 const pz=(Z,G)=>[rnd((Z-G)/2),rnd((Z+G)/4)],clamp=(X,p)=>X>p-.2?rnd(p-.2):X,mid=a=>(a[0]+a[1])/2;
 const ring=(nx,ny,p,lx,cx,ly,cy,X)=>{let n=1;for(let i=0;i<ny;i++)pads.push({n:n++,x:-cx,y:(ny-1)/2*p-i*p,w:lx,h:X});
  for(let i=0;i<nx;i++)pads.push({n:n++,x:-(nx-1)/2*p+i*p,y:-cy,w:X,h:ly});for(let i=0;i<ny;i++)pads.push({n:n++,x:cx,y:-(ny-1)/2*p+i*p,w:lx,h:X});
  for(let i=0;i<nx;i++)pads.push({n:n++,x:(nx-1)/2*p-i*p,y:cy,w:X,h:ly})};
 const optK=new Set((FAMS[fam].fields||[]).filter(f=>f.opt).map(f=>f.k));
 for(const k of Object.keys(v)){const x=v[k];if(optK.has(k)&&Array.isArray(x)&&x.every(n=>!isFinite(n)))continue;if(fam==='bga'&&k==='ball'&&Array.isArray(x)&&x.every(n=>!isFinite(n)))continue;   // empty ball: typical size for the pitch (below)
if(Array.isArray(x)&&k!=='pads'&&k!=='depop'&&k!=='keepout'){if(x.some(n=>!isFinite(n)))w.push(`${k}: a value is empty.`);else{if(x[0]>x[1])w.push(`${k}: the min value is larger than the max.`);if(x[1]>60)w.push(`${k}: looks like mils or inches. PinNPad expects mm.`)}}}
 if(fam==='two'){const key=v.kind==='molded'?'molded':(mid(v.L)<1.6?'chips':'chip');const r=lands(v.L,v.T,v.Wt,FIL[key][dens]);{const sy=style,Smin=v.L[0]-2*v.T[1];if((sy==='tant'||sy==='poly')&&isFinite(Smin)&&r.G<Smin)r.G=rnd(Smin,.05);if(r.G<.2&&r.Z>.6)r.G=.2}const[l,c]=pz(r.Z,r.G);
  pads.push({n:1,x:-c,y:0,w:l,h:r.X},{n:2,x:c,y:0,w:l,h:r.X});Object.assign(info,r);bx=mid(v.L);by=mid(v.W);name=`${part.pkg||'2T'}_${bx.toFixed(1)}x${by.toFixed(1)}mm`}
 if(fam==='gull2'){const r=lands(v.span,v.T,v.W,FIL[v.pitch<=.625?'gullf':'gull'][dens]);const X=clamp(r.X,v.pitch),[l,c]=pz(r.Z,r.G),n=Math.floor(v.pins/2);
  if(v.pins%2===0)for(let i=0;i<n;i++){const y=(n-1)/2*v.pitch-i*v.pitch;pads.push({n:i+1,x:-c,y,w:l,h:X},{n:v.pins-i,x:c,y,w:l,h:X})}
  else for(const[k,side,y]of gullOdd(v.pins,v.pitch,mid(v.by)))pads.push({n:k,x:side*c,y,w:l,h:X});
  pads.sort((a,b)=>a.n-b.n);
  Object.assign(info,r,{X});bx=mid(v.bx);by=mid(v.by);name=`SOP-${v.pins}_${bx.toFixed(1)}x${by.toFixed(1)}mm_P${v.pitch}mm`;
  if(v.span[0]<=v.bx[1])w.push('The lead span is not larger than the body width. E and E1 may be swapped.');if((n-1)*v.pitch>v.by[1])w.push('The pins do not fit along the body length. Check the pitch and D.')}
 if(fam==='gull4'){const r=lands(v.span,v.T,v.W,FIL[v.pitch<=.625?'gullf':'gull'][dens]);const X=clamp(r.X,v.pitch),[l,c]=pz(r.Z,r.G);
  // rectangular QFP: n2 pins on top/bottom with their own span and body size; empty = square
  const rect=+v.n2>0&&Array.isArray(v.span2)&&v.span2.every(isFinite),n2=rect?+v.n2:v.n,r2=rect?lands(v.span2,v.T,v.W,FIL[v.pitch<=.625?'gullf':'gull'][dens]):r,[l2,c2]=pz(r2.Z,r2.G);
  ring(n2,v.n,v.pitch,l,c,l2,c2,X);Object.assign(info,r,{X});bx=mid(v.bx);by=Array.isArray(v.by)&&v.by.every(isFinite)?mid(v.by):bx;
  name=`QFP-${2*(v.n+n2)}_${bx}x${by}mm_P${v.pitch}mm`;if(+v.n2>0&&!rect)w.push('Rectangular QFP: enter the lead span top to bottom too.')}
 if(fam==='gulltab'){const n=Math.max(1,Math.round(+v.pins||3)),F=FIL[v.pitch<=.625?'gullf':'gull'][dens],r=lands(v.span,v.T,v.W,F),X=clamp(r.X,v.pitch),[l,c]=pz(r.Z,r.G);
  const rt=lands(v.span,v.tabT,v.tabW,F),[lt,ct]=pz(rt.Z,rt.G),skip=Math.round(+v.skip||0),tn=+v.tabN>0?Math.round(+v.tabN):n+1;
  // leads on the left (pin 1 at the top), tab on the right; the tab pad keeps the same outer edge as the leads
  for(let i=0;i<n;i++){if(i+1===skip)continue;pads.push({n:i+1,x:-c,y:rnd((n-1)/2*v.pitch-i*v.pitch,.001),w:l,h:X})}
  pads.push({n:tn,x:ct,y:0,w:lt,h:rt.X,tab:1});
  Object.assign(info,r,{X});bx=mid(v.bx);by=mid(v.by);
  // DPAK / D2PAK: the body sits towards the tab (only tabOut of the tab shows); origin = body centre
  {const to=+v.tabOut,bs=to>0?rnd(mid(v.span)/2-to-bx/2,.001):0;if(bs){for(const p of pads)p.x=rnd(p.x-bs,.001);info.bs=bs;if(bs<0)w.push('The tab beyond the body plus the body length is more than the span. Check the tab and body values.')}}name=`${part.pkg||'TAB'}`.replace(/[^A-Za-z0-9.\-]+/g,'_')+`_${n+1-(skip?1:0)}`;
  if(mid(v.tabW)<mid(v.W))w.push('The tab is narrower than a lead. Check the tab width.');if((n-1)*v.pitch>by)w.push('The leads do not fit along the body. Check the pitch.')}
 if(fam==='dip'){const r=+v.rows===1?1:2,n=Math.max(1,Math.round(+v.n||8)),p=+v.pitch||2.54,e=+v.rowSpan||7.62,d=+v.drill||.8,half=r===2?Math.ceil(n/2):n;
  let pd=Math.max(+v.pad||d+.6,d+.3),pw=pd;if(pd>p-.25)pw=Math.max(d+.3,p-.25);   // tight pitch (TO-92 1.27 mm): oval pads, narrow across the row
  // 2 rows: pins 1..n/2 down the left side, then up the right side (top view); 1 row: left to right
  for(let k=0;k<n;k++){let x,y;if(r===1){x=-(n-1)/2*p+k*p;y=0}else if(k<half){x=-e/2;y=(half-1)/2*p-k*p}else{x=e/2;y=-(half-1)/2*p+(k-half)*p}
   pads.push({n:k+1,x:rnd(x,.001),y:rnd(y,.001),w:r===1?pw:pd,h:pd,cust:1,drill:d,npth:false,shape:k===0?'rect':(r===1&&pw<pd?'oval':'circle')})}
  bx=mid(v.bx)||(r===2?e-1.3:(n-1)*p+2);by=mid(v.by)||(r===2?half*p:3);Object.assign(info,{Z:'—',G:'—',X:'—'});
  name=dipName(v,r,n,p,symbol)||(r===2?`DIP-${n}_W${e}mm`:`${sipBase(n,part.pkg,preset).replace(/[^A-Za-z0-9.\-]+/g,'_').replace(/^_+|_+$/g,'')}_P${p}mm`);
  if(pd-d<.3)w.push(`Annular ring under 0.15 mm (pad ${pd} mm, hole ${d} mm).`);if(r===2&&e<bx)w.push('The row spacing is smaller than the body width. Check e1 and E1.')}
 if(fam==='testpad'){const d=Math.max(.2,+v.d||1),dr=Math.max(0,+v.drill||0),n=Math.max(1,Math.round(+v.n||1)),p=+v.pitch||2.54,sq=v.tpShape==='square',mk=+v.mask>0?+v.mask:d,np=v.tpPaste!=='yes';
  for(let k=0;k<n;k++)pads.push({n:String(k+1),x:rnd(-(n-1)/2*p+k*p,.001),y:0,w:d,h:d,cust:1,drill:dr||0,npth:false,shape:sq?'rect':'circle',tp:1,
   mask:rnd((mk-d)/2,.001),nopaste:!dr&&np,paste:!dr&&np?-rnd(d/2+.05,.001):0});
  bx=rnd((n-1)*p+d+.6,.001);by=rnd(d+.6,.001);Object.assign(info,{Z:'—',G:'—',X:'—'});
  const ds=String(+d.toFixed(2));name=(dr?`TestPoint_THTPad_${sq?`${ds}x${ds}mm`:`D${ds}mm`}_Drill${+dr.toFixed(2)}mm`:`TestPoint_Pad_${sq?`${ds}x${ds}mm`:`D${ds}mm`}`)+(n>1?`_1x${String(n).padStart(2,'0')}_P${p}mm`:'')+(+v.mask>0&&+v.mask!==d?`_Mask${+mk.toFixed(2)}mm`:'')+(v.loop?'_Loop':'');
  if(dr&&d-dr<.3)w.push(`Annular ring under 0.15 mm (pad ${d} mm, hole ${dr} mm).`);if(n>1&&p<d+.15)w.push('The pads overlap or are closer than 0.15 mm. Increase the pitch.');
  if(!dr&&d<.8)w.push('Pads smaller than Ø0.8 mm are hard to probe reliably; flying-probe testers often accept Ø0.6 mm, bed-of-nails fixtures usually want Ø0.9–1.0 mm.')}
 if(fam==='header'){const r=Math.max(1,Math.min(2,Math.round(+v.rows||1))),n=Math.max(1,Math.round(+v.n||1)),p=+v.pitch||2.54,d=+v.drill||1,pd=Math.max(+v.pad||d+.6,d+.3),tb=r===1&&p>=3.5;
  for(let k=0;k<r*n;k++){const row=r===2?k%2:0,i=r===2?Math.floor(k/2):k;pads.push({n:String(k+1),x:r===2?rnd((row-.5)*p,.001):0,y:rnd((n-1)/2*p-i*p,.001),w:pd,h:pd,cust:1,drill:d,npth:false,shape:k===0?'rect':'circle'})}
  bx=tb?Math.max(7.5,p*1.6):r*p;by=n*p;Object.assign(info,{Z:'—',G:'—',X:'—'});
  name=tb?`TerminalBlock_1x${String(n).padStart(2,'0')}_P${p}mm`:`PinHeader_${r}x${String(n).padStart(2,'0')}_P${p}mm_Vertical`;
  if(pd-d<.3)w.push(`Annular ring under 0.15 mm (pad ${pd} mm, hole ${d} mm).`)}
 if(fam==='crystal'){const m=v.mount||'smd4',px=+v.px||2.2,py=+v.py||1.6,pw=+v.padW||1,ph=+v.padH||1,n=m==='smd4'?4:2;
  if(m==='tht'){const d=+v.drill||.8,pd=Math.max(+v.pad||d+.7,d+.3);for(const[k,x]of[[1,-px/2],[2,px/2]])pads.push({n:k,x:rnd(x,.001),y:0,w:pd,h:pd,cust:1,drill:d,npth:false,shape:'circle'});
   if(pd-d<.3)w.push(`Annular ring under 0.15 mm (pad ${pd} mm, hole ${d} mm).`)}
  else if(m==='smd2')for(const[k,x]of[[1,-px/2],[2,px/2]])pads.push({n:k,x:rnd(x,.001),y:0,w:pw,h:ph,cust:1});
  // 4 pads as in crystal datasheets and KiCad: 1 bottom left, 2 bottom right, 3 top right, 4 top left
  else for(const[k,x,y]of[[1,-1,-1],[2,1,-1],[3,1,1],[4,-1,1]])pads.push({n:k,x:rnd(x*px/2,.001),y:rnd(y*py/2,.001),w:pw,h:ph,cust:1});
  bx=mid(v.bx);by=mid(v.by);Object.assign(info,{Z:'—',G:'—',X:'—'});
  const f1=x=>+(+x).toFixed(1);name=m==='tht'?(H=>`Crystal_HC49-${H>5?'U':'4H'}_Vertical`)(+v.H||1):`Crystal_SMD_${Math.round(bx*10)}${Math.round(by*10)}-${n}Pin_${f1(bx)}x${f1(by)}mm`;
  if(m!=='tht'&&px<pw+.15)w.push('The pads overlap or are closer than 0.15 mm in x. Check the pad pitch.');if(m==='smd4'&&py<ph+.15)w.push('The pads overlap or are closer than 0.15 mm in y. Check the pad pitch.')}
 if(fam==='custom'){const ox=isFinite(+v.ox)?+v.ox:0,oy=isFinite(+v.oy)?+v.oy:0; // footprint origin = body centre
  for(const p of v.pads||[]){const sl=+(p.slot||0)||0,dr=+(p.drill||0)||0,np=dr>0&&(p.npth===true||p.plated===false||String(p.type||'').toLowerCase()==='npth');
   let w=+p.w,h=+p.h,shape=normShape(p.shape);
   // polygon pads (octagon, chamfer, trapezoid, ring, arc, any outline): copper drawn as an outline, see padshapes.js
   if(!dr&&POLY_SHAPES.has(shape)&&v.smdShape!=='round'&&v.smdShape!=='rect'){const nums=String(p.n).split(/[\/,;+&]/).map(t=>t.trim()).filter(Boolean),lab=nums.length>1?nums.join('/'):'';
    const made=[];for(const nn of(nums.length?nums:[String(p.n)]))made.push(...polyPads(p,nn,+p.x-ox,+p.y-oy,lab));
    if(!made.length)w.push(`Pad ${p.n}: the ${shape} shape needs more values (${shape==='ring'||shape==='arc'?'din, dout':shape==='poly'?'at least 3 points':'width and height'}).`);
    pads.push(...made);continue}
   const rr=pnum(p.r,NaN),rot=((pnum(p.rot)%360)+360)%360;
   const dia=+(p.dia||p.diameter||p.d||0);if(!dr&&dia>0){w=h=dia;if(!shape)shape='circle'}     // SMD round land given as a diameter
   if(dr>0){if(np){const hz=+p.w>+p.h;w=h=dr;if(sl>dr){if(hz)w=sl;else h=sl}}else{if(!(w>0))w=h>0?h:dr+.6;if(!(h>0))h=w}   // through hole: annular ring 0.3 mm when the datasheet gives only the hole
    if(!['rect','circle','oval'].includes(shape))shape=np?'circle':w!==h?'oval':(String(p.n)==='1'?'rect':'circle')}
   else{if(v.smdShape==='round'){shape='circle';h=w=Math.min(w,h)}else if(v.smdShape==='rect')shape='';else if(!['circle','oval','roundrect'].includes(shape))shape=''}
   if(dr>0&&sl>dr&&!np){const lw=Math.max(w,h);if(lw<sl+.3){if(h>=w)h=Math.max(h,sl+.6);else w=Math.max(w,sl+.6)}if(!['rect','oval'].includes(shape))shape='oval'}
   if(np&&sl>dr){if(h>=w)h=sl;else w=sl}
   // one copper pad shared by several pins (USB-C A1/B12 ...): stacked pads with each number
   const nums=np?['']:String(p.n).split(/[\/,;+&]/).map(t=>t.trim()).filter(Boolean);
   if(shape==='roundrect'&&!dr)shape='roundrect';else if(!['rect','circle','oval','roundrect'].includes(shape))shape=dr?shape:'';
   // rotated pads: w/h become the bounding box, the real size is pw/ph
   let ext={};if(rot){const[bw,bh]=rotatedBox(w,h,rot,shape);ext={rot,pw:w,ph:h};w=bw;h=bh}
   if(shape==='roundrect')ext.rr=isFinite(rr)?Math.max(0,Math.min(.5,rr)):.25;
   for(const nn of(nums.length?nums:[String(p.n)]))pads.push({n:nn,x:Math.round((+p.x-ox)*1e4)/1e4,y:Math.round((+p.y-oy)*1e4)/1e4,w,h,cust:1,drill:dr,slot:sl>dr?sl:0,npth:np,shape,label:nums.length>1?nums.join('/'):'',...ext})}bx=mid(v.bx);by=mid(v.by);
  if(pads.length&&bx>0&&by>0){const L=Math.min(...pads.map(p=>p.x-p.w/2)),R=Math.max(...pads.map(p=>p.x+p.w/2)),B=Math.min(...pads.map(p=>p.y-p.h/2)),T=Math.max(...pads.map(p=>p.y+p.h/2));
   const out=[['right',R-bx/2],['left',-bx/2-L],['top',T-by/2],['bottom',-by/2-B]].filter(a=>a[1]>.05);
   const sx=(R+L)/2,sy=(T+B)/2;if(out.length&&Math.hypot(sx,sy)>.1&&!v.conn&&!v.src){w.push(`Pads stick out of the body outline (${out.map(a=>a[0]+' '+a[1].toFixed(2)+' mm').join(', ')}). If the body is not centred on the pad pattern, set Body centre X/Y (in pad coordinates). Centring the body on the pads would need X ${(ox+sx).toFixed(2)}, Y ${(oy+sy).toFixed(2)}; check the datasheet edge-to-pad distances.`)}}
  Object.assign(info,{Z:'datasheet',G:'datasheet',X:'datasheet'});name=(part.pkg||v.pkgName||'CUSTOM').replace(/\s+/g,'_')+(part.pkg||v.pkgName?'':`_${pads.length}pads`);if(v.conn||v.src)w.push(connNote(v));
  if(!pads.length)w.push('No pads yet. Enter the land pattern from the datasheet.')}
 if(fam==='bga'){const RL='ABCDEFGHJKLMNPRTUVWY',rn=i=>i<20?RL[i]:RL[Math.floor(i/20)-1]+RL[i%20],ri=t=>{for(let i=0;i<60;i++)if(rn(i)===t)return i;return -1};
  const dep=new Set();for(const tok of(v.depop||[])){const m=String(tok).toUpperCase().match(/^([A-Z]+)(\d+)(?:[-:]([A-Z]+)(\d+))?$/);if(!m)continue;
   if(!m[3]){dep.add(m[1]+m[2]);continue}const r0=ri(m[1]),r1=ri(m[3]),c0=+m[2],c1=+m[4];for(let r=Math.min(r0,r1);r<=Math.max(r0,r1);r++)for(let c=Math.min(c0,c1);c<=Math.max(c0,c1);c++)dep.add(rn(r)+c)}
  const named=new Set(pins.map(p=>String(p.n).toUpperCase()).filter(n=>/^[A-Z]{1,2}\d{1,3}$/.test(n))),usePins=v.fromPins!=='grid'&&named.size>0;
  let bd=Array.isArray(v.ball)?mid(v.ball):+v.ball;
  if(!(bd>0)){bd=rnd(+v.pitch>=1?.5:+v.pitch>=.8?.4:+v.pitch>=.65?.3:+v.pitch>=.5?.25:.2,.01);    // typical JEDEC ball for the pitch
   w.push(`Ball diameter (b) is missing. Using ${bd} mm, typical for ${v.pitch} mm pitch, so the lands are not empty. Enter b from the package drawing.`)}
  const lay=v.bgaLayout||'full',R=Math.max(1,Math.round(+v.rings||2)),C=Math.max(0,Math.round(+v.centre||0)),rr=+v.rows,cc=+v.cols;
  const inRing=(r,c)=>r<R||r>=rr-R||c<R||c>=cc-R,inCentre=(r,c)=>C>0&&Math.abs(r-(rr-1)/2)<=(C-1)/2+.01&&Math.abs(c-(cc-1)/2)<=(C-1)/2+.01;
  const keep=(r,c)=>lay==='ring'?inRing(r,c):lay==='ringc'?inRing(r,c)||inCentre(r,c):lay==='stagger'?(r+c)%2===0:true;
  if((lay==='ring'||lay==='ringc')&&2*R>=Math.min(rr,cc))w.push(`${R} rings fill the whole ${rr}x${cc} grid: this is a full grid.`);
  const ld=+v.land,mo=+v.maskOpen,land=ld>0?rnd(ld,.001):rnd(.8*bd),mk=mo>0?rnd((mo-land)/2,.001):0;   // datasheet land / mask opening, else IPC: land 80 % of the ball
  if(ld>0&&ld>=v.pitch)w.push('The land diameter is not smaller than the pitch. Check it.');if(mo>0&&mo<land)w.push('The solder mask opening is smaller than the land: solder-mask-defined pads. Check it.');
  for(let r=0;r<v.rows;r++)for(let c=0;c<v.cols;c++){const n=rn(r)+(c+1);if(usePins?named.has(n):keep(r,c)&&!dep.has(n))pads.push({n,x:rnd((c-(v.cols-1)/2)*v.pitch,.001),y:rnd(((v.rows-1)/2-r)*v.pitch,.001),w:land,h:land,shape:'circle',...(mk?{mask:mk}:{})})}
  Object.assign(info,{Z:'BGA',G:'-',X:land});bx=mid(v.bx);by=mid(v.by);name=`BGA-${pads.length}_${bx}x${by}mm_P${v.pitch}mm`;
  if(bd>=v.pitch)w.push('The ball diameter is not smaller than the pitch. Check b and e.');
  if(usePins){const grid=new Set(pads.map(p=>p.n)),out=[...named].filter(n=>!grid.has(n));if(out.length)w.push(`Balls in the pin list outside the ${v.rows}×${v.cols} grid: ${out.slice(0,10).join(', ')}${out.length>10?' …':''}. Check rows and columns.`)}}
 if(fam==='nolead'){const f=FIL.nolead[dens],rx=lands(v.bx,v.T,v.W,f),ry=lands(v.by,v.T,v.W,f);let Gx=rx.G,Gy=ry.G;
  if(v.epx>0){Gx=Math.max(Gx,v.epx+.4);Gy=Math.max(Gy,v.epy+.4)}const X=clamp(rx.X,v.pitch),[lx,cx]=pz(rx.Z,Gx),[ly,cy]=pz(ry.Z,Gy);
  ring(v.nx,v.ny,v.pitch,lx,cx,ly,cy,X);const Nn=2*(v.nx+v.ny);if(v.epx>0)pads.push({n:Nn+1,x:0,y:0,w:v.epx,h:v.epy,ep:1,paste:-rnd(.146*Math.min(v.epx,v.epy),.001)});
  Object.assign(info,rx,{G:Gx,X});bx=mid(v.bx);by=mid(v.by);name=`${v.nx?'QFN':'DFN'}-${Nn}${v.epx>0?'-1EP':''}_${bx}x${by}mm_P${v.pitch}mm`}
 const net={};pins.forEach(p=>net[p.n]=p.nm.toUpperCase());const sm=pads.filter(p=>!p.ep);let gap=9;for(let i=0;i<sm.length;i++)for(let j=i+1;j<sm.length;j++){const a=sm[i],b=sm[j];if(String(a.n)===String(b.n)||(net[a.n]&&net[a.n]===net[b.n]))continue;gap=Math.min(gap,padGap(a,b))}
 if(gap<.15)w.push(`The smallest pad-to-pad gap is ${gap.toFixed(3)} mm, which is below 0.15 mm.`);
 const ex=CY[dens],xs=pads.flatMap(p=>[p.x-p.w/2,p.x+p.w/2]).concat([-bx/2,bx/2]),ys=pads.flatMap(p=>[p.y-p.h/2,p.y+p.h/2]).concat([-by/2,by/2]);
 const g=(q,u)=>Math.round((u?Math.ceil:Math.floor)(q/.05)*.05*1e3)/1e3;
 if(naming==='ipc'&&fam!=='testpad'&&pads.length&&pads.every(p=>isFinite(p.x))){const n=ipcName({fam, vals: v, dens, symbol, style, pads});if(n&&!/NaN|undefined/.test(n))name=n}
 if(fam==='custom'&&v.bodyShape==='disc'&&pads.length>=2){const P=+Math.hypot(pads[1].x-pads[0].x,pads[1].y-pads[0].y).toFixed(2);
  name=`${({MOV:'RV',C:'C',NTC:'TH',PTC:'TH'}[symbol]||'Disc')}_Disc_D${+bx.toFixed(1)}mm_W${+by.toFixed(1)}mm_P${P}mm`}
 name=name.replace(/\s*\([^)]*\)/g,'').replace(/[^A-Za-z0-9_.\-]/g,'_').replace(/_+/g,'_').replace(/^_|_$/g,'').slice(0,64).replace(/_$/,'')||'PART';
 const o={pads,bx,by,crt:[g(Math.min(...xs)-ex,0),g(Math.min(...ys)-ex,0),g(Math.max(...xs)+ex,1),g(Math.max(...ys)+ex,1)],info,w,name,gap};
 // keep-out areas (antenna clearance): given in the pad coordinates, so they move with the pads (custom: body centre ox/oy)
 {const kx=fam==='custom'&&isFinite(+v.ox)?+v.ox:0,ky=fam==='custom'&&isFinite(+v.oy)?+v.oy:0;
  o.keepout=(Array.isArray(v.keepout)?v.keepout:[]).filter(r=>r&&r.length===4&&r.every(isFinite)).map(([a,b,c,d])=>[rnd(Math.min(a,c)-kx,.001),rnd(Math.min(b,d)-ky,.001),rnd(Math.max(a,c)-kx,.001),rnd(Math.max(b,d)-ky,.001)]);
  if(o.keepout.length){const cu=pads.filter(p=>!p.npth&&o.keepout.some(([a,b,c,d])=>p.x+p.w/2>a&&p.x-p.w/2<c&&p.y+p.h/2>b&&p.y-p.h/2<d));
   if(cu.length)w.push(`Pads inside the keep-out area: ${cu.slice(0,6).map(p=>p.n||'(unnamed)').join(', ')}${cu.length>6?' …':''}. Check the keep-out corners (same coordinates as the pads).`)}}
 if(silkMode==='all'&&pads.length&&bx>0&&by>0){const[a,b2,c,d]=silkAll({pads,bx,by}),e=.06+.1;o.crt=[Math.min(o.crt[0],g(a-e,0)),Math.min(o.crt[1],g(b2-e,0)),Math.max(o.crt[2],g(c+e,1)),Math.max(o.crt[3],g(d+e,1))]}
 if(fam==='testpad'&&v.tpSilk!=='none'){const r=tpSilkR(pads[0])+SILK_W/2+.05;o.crt=[g(pads[0].x-r,0),g(-r,0),g(pads[pads.length-1].x+r,1),g(r,1)]}
 // keep the pin-1 dot inside the courtyard
 const d=pads.length?pin1(o,{fam,vals:v,silkMode}):null;if(d){const r=DOT_R+.1;o.crt=[Math.min(o.crt[0],g(d[0]-r,0)),Math.min(o.crt[1],g(d[1]-r,0)),Math.max(o.crt[2],g(d[0]+r,1)),Math.max(o.crt[3],g(d[1]+r,1))]}
 return o}
function silkAll(fp){const P=fp.pads,c=.3,xs=[-fp.bx/2,fp.bx/2,...P.map(p=>p.x-p.w/2-c),...P.map(p=>p.x+p.w/2+c)],ys=[-fp.by/2,fp.by/2,...P.map(p=>p.y-p.h/2-c),...P.map(p=>p.y+p.h/2+c)];
 return[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]}
const circ=(x,y,r,n=32)=>Array.from({length:n},(_,k)=>{const a=k/n*2*Math.PI,b=(k+1)/n*2*Math.PI;return[x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b)]});
function tpSilkR(q){return Math.hypot(q.w,q.h)/2*(q.shape==='rect'?1:.7072)+Math.max(0,q.mask||0)+.2+SILK_W/2}
function silk(fp, options={fam,vals,silkMode}){const {fam,vals,silkMode}=options;if(fam==='testpad')return vals.tpSilk==='none'?[]:fp.pads.flatMap(q=>circ(q.x,q.y,tpSilkR(q)));
 if(((fam==='custom'&&vals.bodyShape==='round')||(fam==='dip'&&['can','led'].includes(vals.dipBody)))&&silkMode!=='all'){// round body: circle, gaps at pads
  const outl=fp.pads.map(padPolygon),cl=.26+SILK_W/2;   // keep 0.26 mm from the real copper outline
  return circ(0,0,fp.bx/2,96).filter(([a,b,c,d])=>{const mx=(a+c)/2,my=(b+d)/2;return!outl.some(P=>pointInPoly(mx,my,P)||distToEdges(mx,my,P)<cl)})}
 if(silkMode==='all'&&fp.pads.length){const[a,b,c,d]=silkAll(fp);return[[a,d,c,d],[c,d,c,b],[c,b,a,b],[a,b,a,d]]}
 const hx=fp.bx/2,hy=fp.by/2,boxes=fp.pads.map(p=>[p.x-p.w/2-.26,p.y-p.h/2-.26,p.x+p.w/2+.26,p.y+p.h/2+.26]),out=[];
 const seg=(a,b,c,hor)=>{const cuts=boxes.filter(([x1,y1,x2,y2])=>hor?(c>=y1&&c<=y2):(c>=x1&&c<=x2)).map(([x1,y1,x2,y2])=>hor?[x1,x2]:[y1,y2]).sort((p,q)=>p[0]-q[0]);
  let cur=a;for(const[lo,hi]of cuts){if(hi<=cur||lo>=b)continue;if(lo-cur>.15)out.push(hor?[cur,c,lo,c]:[c,cur,c,lo]);cur=Math.max(cur,hi)}if(b-cur>.15)out.push(hor?[cur,c,b,c]:[c,cur,c,b])};
 seg(-hx,hx,hy,1);seg(-hx,hx,-hy,1);seg(-hy,hy,-hx,0);seg(-hy,hy,hx,0);return out}
/* odd pin counts, top view, pin 1 top left, numbers counter-clockwise:
   SOT-23 / SC-70-3 / SOT-323: pins 1, 2 left at +e and -e (e1 = 2e apart), pin 3 right in the middle.
   SOT-23-5 / SC-70-5: pins 1, 2, 3 left; 4 right at the bottom, 5 right at the top (no middle pin).
   Other odd counts: the left side is full, the right side leaves out the middle position. */
function gullOdd(n,pitch,by){if(n===3&&by>0&&2*pitch>by*.95)pitch/=2;   // pitch given as e1 (pin 1 to pin 2)
 if(n===3)return[[1,-1,pitch],[2,-1,-pitch],[3,1,0]];
 const m=(n+1)/2,out=[],ys=Array.from({length:m},(_,i)=>(m-1)/2*pitch-i*pitch);
 ys.forEach((y,i)=>out.push([i+1,-1,y]));let k=m+1;for(let i=m-1;i>=0;i--){if(i===(m-1)/2)continue;out.push([k++,1,ys[i]])}return out}
/* pin 1 / A1 pad: tolerant of "01", "a1", "A01", spaces */
function p1pad(fp){const nz=v=>String(v).trim().toUpperCase().replace(/^([A-Z]*)0+(\d)/,'$1$2');
 return fp.pads.find(q=>nz(q.n)==='1')||fp.pads.find(q=>nz(q.n)==='A1')||fp.pads[0]}
function fab(fp){if(fam==='testpad')return fp.pads.flatMap(q=>circ(q.x,q.y,q.w/2,24));if((fam==='custom'&&vals.bodyShape==='round')||(fam==='dip'&&['can','led'].includes(vals.dipBody)))return circ(0,0,fp.bx/2,48);const hx=fp.bx/2,hy=fp.by/2,c=fam==='two'?0:Math.min(1,.25*Math.min(fp.bx,fp.by)),R=[[-hx,hy],[hx,hy],[hx,-hy],[-hx,-hy]];
 const p1=p1pad(fp);let k=0;
 if(c&&p1){const sx=p1.x<-1e-6?-1:p1.x>1e-6?1:-1,sy=p1.y>1e-6?1:p1.y<-1e-6?-1:1;k=R.findIndex(([x,y])=>Math.sign(x)===sx&&Math.sign(y)===sy);if(k<0)k=0}
 const p=[];R.forEach(([x,y],i)=>{if(c&&i===k){const[px,py]=R[(i+3)%4],[nx,ny]=R[(i+1)%4],d=(ax,ay)=>{const l=Math.hypot(ax-x,ay-y);return[x+(ax-x)/l*c,y+(ay-y)/l*c]};p.push(d(px,py),d(nx,ny))}else p.push([x,y])});
 return p.map((q,i)=>[...q,...p[(i+1)%p.length]])}
/* pin-1 dot (r 0.15 mm on silk): searched so it never touches the silk outline or any pad.
   Clearance: dot edge >= 0.15 mm from silk line edge and >= 0.2 mm from copper. */
const DOT_R=.15,SILK_W=.12;
function pin1(fp, options={fam,vals,silkMode}){const {fam}=options;if(fam==='two'||fam==='testpad')return null;const p=p1pad(fp);if(!p)return null;
 const hx=fp.bx/2,hy=fp.by/2,S=silk(fp,options),pads=fp.pads;
 const dseg=(x,y,[a,b,c,d])=>{const vx=c-a,vy=d-b,l=vx*vx+vy*vy,t=l?Math.max(0,Math.min(1,((x-a)*vx+(y-b)*vy)/l)):0;return Math.hypot(x-a-t*vx,y-b-t*vy)};
 const dpad=(x,y,q)=>Math.hypot(Math.max(0,Math.abs(x-q.x)-q.w/2),Math.max(0,Math.abs(y-q.y)-q.h/2));
 const ok=(x,y)=>S.every(sg=>dseg(x,y,sg)>=DOT_R+SILK_W/2+.15)&&pads.every(q=>dpad(x,y,q)>=DOT_R+.2)&&(Math.abs(x)>hx||Math.abs(y)>hy);
 const sx=p.x>1e-6?1:-1,sy=p.y<-1e-6?-1:1;
 const side=Math.abs(p.x)/(fp.bx||1)>=Math.abs(p.y)/(fp.by||1);
 // preferred directions: straight out of the nearest body edge, then the other edge, then the corner diagonal
 const dirs=side?[[sx,0],[0,sy],[sx*.7071,sy*.7071]]:[[0,sy],[sx,0],[sx*.7071,sy*.7071]];
 if(fam==='bga')dirs.unshift([sx*.7071,sy*.7071]);
 for(const[dx,dy]of dirs)for(let t=0;t<=4;t+=.025){
  const x=(dx?sx*Math.max(Math.abs(p.x),0)+dx*0:p.x)+dx*t,y=(dy?p.y:p.y)+dy*t;
  // start from the pad centre for straight moves, from the pad corner for the diagonal
  const X=dx&&dy?sx*(Math.abs(p.x)+p.w/2)+dx*t:x,Y=dx&&dy?sy*(Math.abs(p.y)+p.h/2)+dy*t:y;
  if(ok(X,Y))return[Math.round(X*100)/100,Math.round(Y*100)/100]}
 return[sx*(hx+.5),sy*(hy+.5)]}
let fpView=0;
function drawFP(fp){const s=$('fp'),W=s.clientWidth||600,H=s.clientHeight||470,K=fp.keepout||[],x1=Math.min(fp.crt[0],...K.map(k=>k[0])),y1=Math.min(fp.crt[1],...K.map(k=>k[1])),x2=Math.max(fp.crt[2],...K.map(k=>k[2])),y2=Math.max(fp.crt[3],...K.map(k=>k[3])),m=.5;
 const sc=Math.min(W/(x2-x1+2*m),(H-30)/(y2-y1+2*m)),mx=(x1+x2)/2,my=(y1+y2)/2,X=x=>W/2+(x-mx)*sc,Y=y=>(H-30)/2-(y-my)*sc;let h='';h+=`<g transform="${fpView===1?`translate(0,${H-30}) scale(1,-1)`:fpView===2?`translate(${W},0) scale(-1,1)`:''}">`;h+=ovImage(fp,W,H,sc,mx,my);
 if(fam==='testpad')for(const q of fp.pads){h+=`<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="${(q.w/2+Math.max(0,q.mask||0))*sc}" fill="#0a2f21"${OV.on?' fill-opacity=".25"':''} stroke="#9fb7aa" stroke-width="1.2" stroke-dasharray="4 3"/>`}
 else h+=`<polygon points="${fab(fp).map(l=>X(l[0])+','+Y(l[1])).join(' ')}" fill="#0a2f21"${OV.on?' fill-opacity=".25"':''} stroke="#9fb7aa" stroke-width="1.2" stroke-dasharray="4 3"/>`;
 {const[c1,d1,c2,d2]=fp.crt;h+=`<rect x="${X(c1)}" y="${Y(d2)}" width="${(c2-c1)*sc}" height="${(d2-d1)*sc}" fill="none" stroke="#e04bd6" stroke-width="1.2"/>`}
 for(const p of fp.pads){const r=p.shape==='circle'||p.shape==='oval'?Math.min(p.w,p.h)/2*sc:p.ep||p.cust?0:Math.min(.25*Math.min(p.w,p.h),.25)*sc;
  if(p.npth){h+=`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.drill/2*sc}" fill="#0b0d10" stroke="#8a94a3" stroke-width="1.2"><title>Non-plated hole Ø${p.drill.toFixed(2)} mm</title></circle>`;continue}
  if(p.poly){h+=`<polygon points="${p.poly.map(q=>X(q[0])+','+Y(q[1])).join(' ')}" fill="#d9ac45"><title>Pad ${p.n}: ${p.kind} (${p.w.toFixed(2)} × ${p.h.toFixed(2)} mm)</title></polygon>`}
  else if(p.rot){const pw=p.pw,ph=p.ph,rr=p.shape==='circle'||p.shape==='oval'?Math.min(pw,ph)/2*sc:p.shape==='roundrect'?p.rr*Math.min(pw,ph)*sc:0;
   h+=`<rect x="${X(p.x)-pw*sc/2}" y="${Y(p.y)-ph*sc/2}" width="${pw*sc}" height="${ph*sc}" rx="${rr}" transform="rotate(${-p.rot} ${X(p.x)} ${Y(p.y)})" fill="#d9ac45"><title>Pad ${p.n}: ${pw.toFixed(2)} × ${ph.toFixed(2)} mm, rotated ${p.rot}°${p.drill?`, hole Ø${p.drill.toFixed(2)} mm`:''}</title></rect>`}
  else{const rx=p.shape==='roundrect'?p.rr*Math.min(p.w,p.h)*sc:r;h+=`<rect x="${X(p.x-p.w/2)}" y="${Y(p.y+p.h/2)}" width="${p.w*sc}" height="${p.h*sc}" rx="${rx}" fill="#d9ac45"><title>Pad ${p.n}: ${p.w.toFixed(2)} × ${p.h.toFixed(2)} mm${p.drill?`, hole Ø${p.drill.toFixed(2)} mm`:''}</title></rect>`}
  if(p.drill){const sw=(p.slot&&p.w>p.h?p.slot:p.drill)*sc,sh=(p.slot&&p.h>=p.w?p.slot:p.drill)*sc;h+=`<rect x="${X(p.x)-sw/2}" y="${Y(p.y)-sh/2}" width="${sw}" height="${sh}" rx="${p.drill/2*sc}" fill="#0b0d10"/>`}
  if(p.ep)h+=`<rect x="${X(p.x-p.w/2-p.paste)}" y="${Y(p.y+p.h/2+p.paste)}" width="${(p.w+2*p.paste)*sc}" height="${(p.h+2*p.paste)*sc}" fill="none" stroke="#7a5a12" stroke-dasharray="3 3"/>`;
  const tx=p.poly?p.ax:p.x,ty=p.poly?p.ay:p.y,fs=Math.max(9,Math.min(16,(p.poly?p.asz:Math.min(p.w,p.h))*sc*.55));if(!fpView&&(p.poly?p.asz:Math.min(p.w,p.h))*sc>(p.shape==='circle'?16:9))h+=`<text x="${X(tx)}" y="${Y(ty)+fs*.35}" font-size="${fs}" text-anchor="middle" fill="#3b2a05" font-family="JetBrains Mono" font-weight="600"${p.label&&p.h>p.w*1.6?` transform="rotate(-90 ${X(tx)} ${Y(ty)})"`:''}>${p.label||p.n}</text>`}
 for(const[a,b,c,d]of silk(fp))h+=`<line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(d)}" stroke="#f4f4ef" stroke-width="${Math.max(1.5,.12*sc)}" stroke-linecap="round"/>`;
 const d1=pin1(fp);if(d1)h+=`<circle cx="${X(d1[0])}" cy="${Y(d1[1])}" r="${Math.max(3,.15*sc)}" fill="#f4f4ef"/>`;
 for(const[a,b,c,d]of K){h+=`<defs><pattern id="koh" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#e5484d" stroke-width="1.2" opacity=".55"/></pattern></defs><rect x="${X(a)}" y="${Y(d)}" width="${(c-a)*sc}" height="${(d-b)*sc}" fill="url(#koh)" stroke="#e5484d" stroke-width="1.5" stroke-dasharray="6 3"><title>Keep-out: no copper, tracks or vias on any layer</title></rect><text x="${(X(a)+X(c))/2}" y="${(Y(b)+Y(d))/2}" text-anchor="middle" dominant-baseline="middle" fill="#ff8f92" font-size="12" font-family="JetBrains Mono">KEEP-OUT</text>`}
 h+=ovMarks(fp,X,Y,sc);h+='</g>';h+=`<text x="${W-12}" y="${W<760?54:22}" text-anchor="end" fill="#dfe9e3" font-size="14" font-family="JetBrains Mono">${esc(fp.name)}${fpView?' · BOTTOM VIEW (preview only)':''}</text>`;
 const bar=[.5,1,2,5,10,20].find(b=>b*sc>=50)||20;h+=`<line x1="${W-12-bar*sc}" y1="${H-16}" x2="${W-12}" y2="${H-16}" stroke="#dfe9e3" stroke-width="2"/><text x="${W-12}" y="${H-22}" text-anchor="end" fill="#dfe9e3" font-size="12">${bar} mm</text>`;
 s.innerHTML=h}
