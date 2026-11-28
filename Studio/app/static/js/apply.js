// SPDX-License-Identifier: MIT
/* PinNPad Studio: Apply extracted JSON to the part */
// "d" is a hole only when it sits inside a given pad size; otherwise it is the diameter of a round SMD pad
const isD=p=>p.d!=null&&+p.w>0&&+p.h>0&&+p.d<Math.min(+p.w,+p.h);
/* keep-out areas from the AI: [[x1,y1,x2,y2]] or [{x1,y1,x2,y2}] or [{x,y,w,h}] (centre and size) */
function parseKeepout(k){if(!Array.isArray(k))return[];return k.map(r=>Array.isArray(r)?r.map(Number):r&&r.x1!=null?[r.x1,r.y1,r.x2,r.y2].map(Number):r&&r.w!=null?[+r.x-r.w/2,+r.y-r.h/2,+r.x+r.w/2,+r.y+r.h/2]:null)
 .filter(r=>r&&r.length===4&&r.every(isFinite)&&Math.abs(r[2]-r[0])>.01&&Math.abs(r[3]-r[1])>.01).map(([a,b,c,d])=>[Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)])}
/* Tolerant number reading for answers pasted from a chat: 0.5, "0.5", "0.5 mm", "20 mil", "0.02 in", "0,5",
   "0.4-0.6", "0.5 ± 0.05", {"min":..,"nom":..,"max":..}, [min,max], [min,nom,max]. */
function unitNum(s){s=String(s).replace(/[−–—]/g,'-').replace(/(\d),(\d)/g,'$1.$2').trim();const m=s.match(/^[+]?(-?\d*\.?\d+(?:e-?\d+)?)\s*(mm|mil|mils|in|inch|inches|"|°|deg)?\b/i);if(!m)return NaN;
 const v=+m[1],u=(m[2]||'').toLowerCase();return u.startsWith('mil')?v*.0254:/^(in|")/.test(u)?v*25.4:v}
function rangeOf(x){if(x==null||x==='')return[NaN,NaN];if(typeof x==='number')return[x,x];
 if(Array.isArray(x)){const a=x.map(q=>typeof q==='number'?q:unitNum(q));if(a.length>=3)return[a[0],a[a.length-1]];if(a.length===1)return[a[0],a[0]];
  return[isFinite(a[0])?a[0]:a[1],isFinite(a[1])?a[1]:a[0]]}
 if(typeof x==='object'){const g=k=>x[k]==null?NaN:unitNum(x[k]),n=[g('nom'),g('typ'),g('nominal'),g('value')].find(isFinite),lo=g('min'),hi=g('max');
  return[isFinite(lo)?lo:isFinite(n)?n:hi,isFinite(hi)?hi:isFinite(n)?n:lo]}
 const s=String(x).replace(/[−–—]/g,'-').replace(/(\d),(\d)/g,'$1.$2');
 let m=s.match(/^\s*(-?\d*\.?\d+)\s*(?:±|\+\/-|\+-)\s*(\d*\.?\d+)/);if(m){const a=unitNum(m[1]+s.slice(m[0].length)),t=+m[2]*(a/(+m[1]||1)||1);return[a-Math.abs(t),a+Math.abs(t)]}
 m=s.match(/^\s*(-?\d*\.?\d+)\s*(?:-|~|to|\.\.|…)\s*(-?\d*\.?\d+)\s*(.*)$/i);if(m)return[unitNum(m[1]+' '+m[3]),unitNum(m[2]+' '+m[3])];
 const v=unitNum(s);return[v,v]}
const numOf=(x,useMax)=>{const[a,b]=rangeOf(x);return isFinite(a)&&isFinite(b)?(useMax?Math.max(a,b):(a+b)/2):isFinite(a)?a:b};
function apply(d){const f=FAMS[d.family]?d.family:null;if(!f)throw new Error('Unknown package family: '+d.family);srcPages={package:+(d.pages&&d.pages.package)||0,pinout:+(d.pages&&d.pages.pinout)||0};
 const v={};for(const fd of FAMS[f].fields){let x=d.dims?.[fd.k];if(fd.list){v[fd.k]=Array.isArray(x)?x.map(String):[];continue}
  if(fd.k==='dipBody'){const s=String(x??d.dims?.body??'').toLowerCase().replace(/[\s_-]/g,'');v.dipBody=BODY3D.dip.opts.some(o=>o[0]===s)?s:/disc/.test(s)?'disc':/axial/.test(s)?'axial':/radial|can|cyl/.test(s)?'can':'box';continue}
  if(fd.k==='bgaLayout'){const s=String(x??'').toLowerCase().trim();v.bgaLayout=['full','ring','ringc','stagger'].includes(s)?s:/stag|checker|interleav/.test(s)?'stagger':/centre|center|thermal/.test(s)&&/ring|perim/.test(s)?'ringc':/ring|perim/.test(s)?'ring':'full';continue}
  if(fd.k==='style'){const s=String(x??'').toLowerCase().trim();v.style=BODY3D.two.opts.some(o=>o[0]===s)?s:'auto';continue}
  if(fd.k==='kind'){const s=String(x??'').toLowerCase();v.kind=/mold/.test(s)?'molded':/chip/.test(s)?'chip':/(SMA|SMB|SMC|SOD|MELF|DO-?2|tant|elec|polymer|power ind)/i.test(`${d.package||''} ${d.description||''}`)?'molded':'chip';continue}
  if(fd.k==='size'){const s=String(x??'').trim();v.size=/^\d{4,5}$/.test(s)?s:'';continue}
  if(fd.k==='mount'){const s=String(x??'').toLowerCase();v.mount=['smd2','smd4','tht'].includes(s)?s:/tht|through|lead/.test(s)?'tht':/2/.test(s)?'smd2':'smd4';continue}
  if(['tpShape','tpPaste','tpSilk'].includes(fd.k)){v[fd.k]=x==null?FAMS[f].presets[Object.keys(FAMS[f].presets)[0]][fd.k]:String(x);continue}
  if(fd.k==='fromPins'){v.fromPins=x==='grid'?'grid':'pins';continue}
  if(fd.k==='bodyShape'){const s=String(x??d.dims?.body_shape??'').toLowerCase();v.bodyShape=/disc|radial/.test(s)?'disc':/round|circ|cyl/.test(s)?'round':'';continue}
  if(fd.k==='smdShape'){v.smdShape='';continue}
  if(fd.pads){v.pads=Array.isArray(x)?x.map(p=>({...p,n:String(p.n??p.number??''),x:numOf(p.x),y:numOf(p.y),w:numOf(p.w),h:numOf(p.h),drill:numOf(p.drill??p.hole??(isD(p)?p.d:0)??0)||0,dia:isD(p)?0:numOf(p.dia??p.diameter??p.d??0)||0,slot:numOf(p.slot??0)||0,npth:p.npth===true||p.plated===false||String(p.type||'').toLowerCase()==='npth',shape:normShape(p.shape)})).map(p=>p.dia>0&&!p.drill&&!POLY_SHAPES.has(p.shape)?{...p,w:p.dia,h:p.dia,shape:p.shape||'circle'}:p).map(p=>!p.shape&&!p.drill&&/^(circle|round)$/i.test(String(d.dims?.pad_shape||''))?{...p,shape:'circle'}:p).filter(p=>isFinite(p.x)&&isFinite(p.y)&&(p.drill>0||POLY_SHAPES.has(p.shape)||isFinite(p.w)&&isFinite(p.h))):[];continue}if(fd.k==='kind'){v.kind=x==='molded'?'molded':'chip';continue}if(fd.k==='size'){v.size=String(x||'');continue}if(fd.k==='style'){v.style=String(x||'auto');continue}
  if(fd.r){v[fd.k]=rangeOf(x)}else{
  if(x==null&&fd.k==='land')x=d.dims?.pad??d.dims?.land_diameter??d.dims?.pad_diameter;if(x==null&&fd.k==='maskOpen')x=d.dims?.solder_mask_opening??d.dims?.mask_opening;
  if(x!=null&&typeof x!=='number'){const q=numOf(x,fd.k==='H');x=isFinite(q)?q:null}/* one value given as text or [min,max]: nominal, height = max */if(x==null&&fd.k==='ox')x=d.dims?.body_cx;if(x==null&&fd.k==='oy')x=d.dims?.body_cy;v[fd.k]=x==null?(['epx','epy','nx','ox','oy','skip'].includes(fd.k)?0:['land','maskOpen'].includes(fd.k)?'':NaN):Number(x)}}
 if(!isFinite(v.H))v.H=1;
 v.keepout=parseKeepout(d.keepout??d.dims?.keepout);
 for(const fd of FAMS[f].fields)if(fd.opt&&(Array.isArray(v[fd.k])?v[fd.k].every(n=>!isFinite(n)):!isFinite(v[fd.k])))delete v[fd.k];
 // gull-wing: datasheets swap E and E1; the lead span is always wider than the plastic body
 if((f==='gull2'||f==='gull4')&&Array.isArray(v.span)&&Array.isArray(v.bx)){const m=a=>(a[0]+a[1])/2;if(m(v.bx)>m(v.span))[v.span,v.bx]=[v.bx,v.span]}
 part={name:String(d.name||$('pn').value||'PART').slice(0,60),desc:String(d.description||'').slice(0,120),pkg:String(d.package||$('pkg').value||'').slice(0,40)};
 part.cat=String(d.category||'').slice(0,40)||guessCat(d);part.mpn=String(d.mpn||part.name).slice(0,60);part.mfr=String(d.manufacturer||'').slice(0,60);part.value=String(d.value||part.mpn).slice(0,40);part.url=(typeof dlDoc!=='undefined'&&dlDoc&&dlDoc.url)||(/^https?:\/\//.test(d.datasheet_url||d.datasheet||'')?String(d.datasheet_url||d.datasheet).slice(0,300):'');
 part.drawing=drawingOk(d.drawing)?d.drawing:null;
 part.leads=Array.isArray(d.leads)?d.leads.filter(q=>q&&q.n!=null&&isFinite(+q.x)&&isFinite(+q.y)).map(q=>({n:String(q.n).trim(),x:+q.x,y:+q.y})).slice(0,400):[];
 part.ledColor=typeof d.led_color==='string'?d.led_color.trim().toLowerCase():'';if($('ledColor')){$('ledColor').value=[...$('ledColor').options].some(o=>o.value===part.ledColor)?part.ledColor:(ledHex(part.ledColor)?'':'');if(part.ledColor&&!$('ledColor').value){const o=new Option(part.ledColor,part.ledColor);$('ledColor').add(o);$('ledColor').value=part.ledColor}}
 part.extra={};if(d.extra_params&&typeof d.extra_params==='object')for(const[k,x]of Object.entries(d.extra_params)){const n=String(k).trim().slice(0,40),v=x==null?'':String(x).trim().slice(0,120);if(n&&v)part.extra[n]=v}partToUI();
 if(Array.isArray(d.pins)){const cl=x=>String(x??'').replace(/\s+/g,'_');$('pins').value=d.pins.map(p=>[cl(p.n??p.number),cl(p.name||p.n),cl(p.type),/^[LRTB]$/.test(p.side||'')?p.side:'',cl(p.group)].filter(Boolean).join(' ')).join('\n');
  // default: the datasheet's pin sides with PinNPad's spacing (the datasheet drawing stays available in the list)
  $('symMode').value=drawingOk(d.drawing)||d.pins.some(p=>/^[LRTB]$/.test(p.side||''))?'ds':(f==='bga'?'func':'pkg')}
 $('symT').value=['box','TP','R','POT','C','C_pol','L','FB','CMC','XFMR','D','D_SCH','D_Z','D_TVS','D_TVS_BI','D_PHOTO','BRIDGE','LED','FUSE','PTC','NTC','MOV','GDT','XTAL','XTAL4','NMOS','PMOS','NPN','PNP','NJFET','PJFET','IGBT','SCR','TRIAC','OPTO','SW_PUSH','BAT','BUZZER'].includes(d.symbol)?d.symbol:(f==='two'?'R':'box');$('bodyDiode').checked=d.body_diode!==false;window.__bdShow&&window.__bdShow();
 extraNotes=[];if(d.pages)extraNotes.push(`Values read from page ${d.pages.package??'?'} (package) and page ${d.pages.pinout??'?'} (pins). Compare them with the PDF before using the part.`);
 if(Array.isArray(d.missing)&&d.missing.length)extraNotes.push('Not found in the datasheet, please fill in: '+d.missing.join(', '));if(d.notes)extraNotes.push(String(d.notes).slice(0,300));
 $('revT').textContent=`${part.name}${part.pkg?' · '+part.pkg:''}`;document.body.classList.remove('nopart');isDs=true;famUnlocked=false;{const txt=`${d.package||''} ${d.description||''} ${part.desc||''}`,thtPads=(v.pads||[]).filter(q=>+q.drill>0);if(f==='custom'&&!v.bodyShape&&['MOV','NTC','PTC'].includes(d.symbol)&&thtPads.length===2&&/disc|radial/i.test(txt))v.bodyShape='disc';if(f==='dip'&&v.dipBody!=='disc'&&['MOV','NTC','PTC'].includes(d.symbol)&&+v.rows===1&&+v.n===2&&/disc|radial/i.test(txt))v.dipBody='disc'}setFam(f,null,v)}

/* A JSON answer pasted from a chat: code fences, smart quotes, backslashes that JSON does not allow (\_ \Omega
   C:\path), line breaks inside texts and trailing commas are repaired before reading it. */
function parseLooseJson(t){t=String(t||'').replace(/```(?:json)?/gi,'');const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw new Error('no { … } found');t=t.slice(a,b+1);
 try{return JSON.parse(t)}catch(e){}
 let o='',inS=false,q='';
 for(let i=0;i<t.length;i++){let c=t[i];
  if(!inS){if(c==='\u201c'||c==='\u201d')c='"';if(c==='"'){inS=true;o+=c;continue}o+=c;continue}
  if(c==='\\'){const n=t[i+1]||'';if('"\\/bfnrt'.includes(n)&&n){o+=c+n;i++}else if(n==='u'&&/^[0-9a-fA-F]{4}$/.test(t.slice(i+2,i+6))){o+=t.slice(i,i+6);i+=5}else o+='\\\\';continue}
  if(c==='"'){inS=false;o+=c;continue}
  if(c==='\n'){o+='\\n';continue}if(c==='\r')continue;if(c==='\t'){o+='\\t';continue}
  o+=c}
 o=o.replace(/,(\s*[}\]])/g,'$1');
 return JSON.parse(o)}
