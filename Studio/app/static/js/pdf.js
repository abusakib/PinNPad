// SPDX-License-Identifier: MIT
/* PinNPad Studio: Datasheet PDF reading and page ranking */
let pdf=null,pageText=[],extraNotes=[];
const step=(id,st)=>{$(id).className=st||'';if(st==='run')$('status').textContent=$(id).textContent+'…';if(st==='err')$('status').textContent=$(id).textContent+' failed'},setStep=(n,st)=>step('s'+n,st);
const PF={pMpn:'mpn',pMfr:'mfr',pVal:'value',pDesc:'desc',pUrl:'url',pCat:'cat'};
const CATS=["Resistors", "Capacitors", "Inductors", "Ferrites", "Diodes", "Schottky Diodes", "Zener Diodes", "TVS Diodes", "LEDs", "MOSFET N-Channel", "MOSFET P-Channel", "BJT", "MCU", "MPU", "Power", "Analog", "Interface", "Memory", "Sensors", "RF and Modules", "Connectors", "Test Points", "Crystals and Oscillators", "Protection", "Logic", "Other"];
/* category from the AI, else from the symbol type and description */
function guessCat(d){const t=String(d.symbol||$('symT').value||''),x=(String(d.description||'')+' '+String(d.name||'')).toLowerCase();
 if(t==='XTAL'||t==='XTAL4'||/crystal|resonator|oscillator/.test(x))return'Crystals and Oscillators';
 if(/ferrite|bead/.test(x))return'Ferrites';if(t==='R'||/resistor/.test(x))return'Resistors';if(t==='C'||t==='C_pol'||/capacitor/.test(x))return'Capacitors';
 if(t==='L'||/inductor/.test(x))return'Inductors';if(t==='LED'||/\bled\b/.test(x))return'LEDs';if(t==='NMOS'||/n-channel/.test(x))return'MOSFET N-Channel';
 {const C={MOV:'Varistors',GDT:'Protection',FB:'Ferrite Beads',POT:'Potentiometers',CMC:'Common Mode Chokes',XFMR:'Transformers',D_PHOTO:'Photodiodes',BRIDGE:'Bridge Rectifiers',NJFET:'JFET',PJFET:'JFET',IGBT:'IGBT',SCR:'Thyristors',TRIAC:'Thyristors',OPTO:'Optocouplers',SW_PUSH:'Switches',BAT:'Batteries',BUZZER:'Buzzers'};if(C[t])return C[t]}if(t==='NTC'||(t==='PTC'&&/thermistor/.test(x)&&!/resettable|polyfuse|polyswitch|pptc|fuse/.test(x)))return'Thermistors';if(t==='FUSE'||t==='PTC')return'Fuses';if(t==='PMOS'||/p-channel/.test(x))return'MOSFET P-Channel';if(t==='NPN'||t==='PNP')return'BJT';if(t==='D_TVS'||t==='D_TVS_BI'||(/\btvs\b|transient voltage suppress/.test(x)&&isDiodeSym(t)))return'TVS Diodes';if(t==='D_Z'||/zener/.test(x))return'Zener Diodes';if(t==='D_SCH'||/schottky/.test(x))return'Schottky Diodes';if(/tvs|esd|fuse/.test(x))return'Protection';if(t==='D'||/diode/.test(x))return'Diodes';
 if(/microcontroller|\bmcu\b/.test(x))return'MCU';if(/microprocessor|\bmpu\b|application processor/.test(x))return'MPU';
 if(/regulator|converter|ldo|buck|boost|pmic|charger/.test(x))return'Power';if(/connector|header|jack|rj45|socket|receptacle|plug|terminal block/.test(x))return'Connectors';if(/crystal|oscillator/.test(x))return'Crystals and Oscillators';
 if(/sensor|accelerometer|gyro/.test(x))return'Sensors';if(/module|bluetooth|wi-?fi|\brf\b/.test(x))return'RF and Modules';if(/flash|eeprom|sram|dram|memory/.test(x))return'Memory';
 if(/transceiver|\bcan\b|usb|rs-?485|interface/.test(x))return'Interface';if(/op-?amp|amplifier|adc|dac|comparator/.test(x))return'Analog';if(/gate|buffer|flip|logic/.test(x))return'Logic';return'Other'}
function partToUI(){for(const[id,k]of Object.entries(PF))$(id).value=part[k]||'';if(typeof renderExtras==='function')renderExtras()}
/* params(): see params.js (names, hidden and extra parameters come from your template) */
let docId=null,numPages=0;
function resetForNewPdf(){if($('pkgPick'))$('pkgPick').hidden=true;fitPZ('fp');fitPZ('sym');srcPages={};if(typeof cmpToggle==='function'&&!$('cmp').hidden)cmpToggle(false);part={name:'',desc:'',pkg:''};partToUI();extraNotes=[];isDs=false;famUnlocked=false;famMem={};dsFam={};vstep=null;
 $('stepAdj').hidden=true;$('stepClear').hidden=true;$('pn').value='';$('pkg').value='';$('pins').value='';$('pasteJson').value='';$('live').textContent='';
 $('revT').textContent='No part loaded';unitSel=0;fpView=0;[...$('viewsw').children].forEach((b,i)=>b.classList.toggle('on',i===0));
 $('emptyH').textContent='Reading the datasheet…';$('emptyP').textContent='';document.body.classList.add('nopart');pinPages=[];pkgPages=[];diagPages=[];autoPages=null;userPages=[];$('usePages').value='';$('usePagesNote').hidden=true;setFam('gull2','SOIC-8');showView('fpv');$('status').textContent='New datasheet: previous part cleared'}
async function readPDF(file){resetForNewPdf();[1,2,3,4].forEach(n=>setStep(n,''));setStep(1,'run');$('live').textContent='';$('pages').innerHTML='';
 $('zoneT').textContent=file.name;$('zoneS').textContent='Reading…';
 try{const fd=new FormData();fd.append('file',file);const r=await fetch('/api/pdf',{method:'POST',body:fd}),j=await r.json();if(!r.ok)throw new Error(j.error||r.status);
  docId=j.id;pageText=j.pages;numPages=j.pages.length;pdf={numPages};ovReset();$('cmpBtn').disabled=false;
  setStep(1,'done');$('zoneS').textContent=`${numPages} pages read. Click to choose a different file.`;
  if(!pageText.join('').trim()){$('live').textContent='This PDF has no text layer (scanned). Claude can still read the page images.'}
  await findPages();$('goAI').disabled=false;$('emptyH').textContent='Datasheet ready';$('emptyP').textContent='Check the part number and package in the toolbar, then press Extract. Or drop a different PDF here.'}
 catch(e){setStep(1,'err');$('zoneS').textContent='Could not read this PDF: '+e.message}}
let pinPages=[],pkgPages=[],diagPages=[],autoPages=null,userPages=[],pageScores=[];
async function findPages(){setStep(2,'run');const pk=$('pkg').value.trim().toLowerCase();
 const sc=pageText.map((t,i)=>{const lo=t.toLowerCase(),pinRows=(t.match(/^\d{1,3}\s+[A-Z][A-Z0-9_/+\-]{0,15}\b/gm)||[]).length,dimRows=(t.match(/^(A1|A2|A|b|c|D1|D2|D|E1|E2|E|e|L1|L|H|K)\s+[\d.]+/gm)||[]).length;
  return{i,pin:pinRows+(/pin (configuration|description|functions?|assignment)/.test(lo)?8:0)+(/pin\s*(no|name|#)/.test(lo)?4:0),
   pkg:dimRows*2+(/(package|mechanical) (outline|drawing|dimensions|information|data)/.test(lo)?6:0)+(/(example board layout|land pattern|suggested pad|recommended (pad|land|footprint|pcb)|pcb (layout|pattern)|solder ?mask (opening|defined))/.test(lo)?10:0)+(/\bmin\b.*\bmax\b|\bmin\.?\s+nom\.?\s+max/i.test(t)?4:0)+(pk&&lo.includes(pk)?3:0)}});
 diagPages=pageText.map((t,i)=>({i,v:(/functional block diagram/i.test(t)?6:0)+(/block diagram/i.test(t)?3:0)+(/typical application|simplified schematic|application circuit/i.test(t)?2:0)+(/pin (configuration|functions)/i.test(t)?1:0)})).filter(x=>x.v>=2).sort((a,b)=>b.v-a.v||a.i-b.i).slice(0,2).map(x=>x.i);
 pinPages=sc.filter(s=>s.pin>3).sort((a,b)=>b.pin-a.pin).slice(0,3).map(s=>s.i);pkgPages=sc.filter(s=>s.pkg>5).sort((a,b)=>b.pkg-a.pkg).slice(0,3).map(s=>s.i);
 {const lp=sc.filter(s=>/(example board layout|land pattern|suggested pad|recommended (pad|land|footprint))/.test(pageText[s.i].toLowerCase())).map(s=>s.i);pkgPages=[...new Set([...lp,...pkgPages])].slice(0,4)}
 if(!pkgPages.length)pkgPages=[pdf.numPages-1];if(!pinPages.length)pinPages=[Math.min(1,pdf.numPages-1)];
 pageScores=sc;autoPages={pin:[...pinPages],pkg:[...pkgPages],diag:[...diagPages]};if(userPages.length){useUserPages();setStep(2,'done');return}pkgPickUI();
 $('live').textContent=`Pin table: page ${pinPages.map(i=>i+1).join(', ')}  ·  Package / land pattern: page ${pkgPages.map(i=>i+1).join(', ')}${diagPages.length?'  ·  Block diagram: page '+diagPages.map(i=>i+1).join(', '):''}`;
 await showThumbs([...new Set([...pinPages.slice(0,1),...pkgPages.slice(0,2)])]);
 setStep(2,'done')}
async function showThumbs(list){$('pages').innerHTML='';for(const i of list){const b=await renderPage(i,.35);if(b){const f=document.createElement('figure'),im=document.createElement('img'),c=document.createElement('figcaption');
  im.src=URL.createObjectURL(b);im.alt='Page '+(i+1);c.textContent='p. '+(i+1)+(pkgPages.includes(i)?' package':' pins');f.append(im,c);$('pages').append(f)}}}
async function renderPage(i,scale){try{const r=await fetch(`/api/page/${docId}/${i}?scale=${scale}`);return r.ok?await r.blob():null}catch(e){return null}}

/* "Pages to use": the user picks the pages (datasheets with several packages or versions). They replace the pages
   found automatically for the pin table and the package; empty = automatic again. */
function parsePages(t){const out=[];for(const part of String(t).split(/[,;\s]+/)){const m=part.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);if(!m)continue;
 let a=+m[1],b=+(m[2]||m[1]);if(b<a)[a,b]=[b,a];for(let p=a;p<=b&&p-a<40;p++)if(p>=1&&p<=numPages)out.push(p-1)}return[...new Set(out)].slice(0,12)}
let lastPagesKey=null;
function useUserPages(e){const np=parsePages($('usePages').value),key=np.join(',')+'|'+!!autoPages;if(e&&e.type==='change'&&key===lastPagesKey)return;lastPagesKey=key;   // a blur without a change must not redraw the panel (a click on a chip would miss)
 userPages=np;const n=$('usePagesNote');
 if(!autoPages)return;
 if(!userPages.length){pinPages=[...autoPages.pin];pkgPages=[...autoPages.pkg];diagPages=[...autoPages.diag];n.hidden=true}
 else{const sc=i=>pageScores[i]||{pin:0,pkg:0},pin=userPages.filter(i=>sc(i).pin>3),pkg=userPages.filter(i=>sc(i).pkg>0);
  pinPages=pin.length?pin:[...userPages];pkgPages=pkg.length?pkg:[...userPages];diagPages=diagPages.filter(i=>userPages.includes(i));
  n.hidden=false;n.textContent=`Only page${userPages.length>1?'s':''} ${userPages.map(i=>i+1).join(', ')} will be read. Press Extract again.`}
 $('live').textContent=`Pin table: page ${pinPages.map(i=>i+1).join(', ')}  ·  Package / land pattern: page ${pkgPages.map(i=>i+1).join(', ')}`+(userPages.length?'  (your choice)':'');
 pkgPickUI();showThumbs(userPages.length?userPages.slice(0,4):[...new Set([...pinPages.slice(0,1),...pkgPages.slice(0,2)])])}
$('usePages').addEventListener('change',useUserPages);$('usePages').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();useUserPages()}});

/* Several packages on the chosen pages (WLCSP49 ballout and LQFP64 pinout on one page, QFN and SOIC in one datasheet):
   list the package names found, the user picks one; the AI then reads only that package's pins, drawing and land pattern */
const PKG_RE=/\b(LQFP|TQFP|[UVW]?FQFPN|[UVWXT]?QFN|[UVWXT]?DFN|WLCSP|[UTLV]?F?BGA|HTSSOP|TSSOP|SSOP|MSOP|SOIC|SOP|SO|SOT|SC|PDIP|DIP|LGA|WSON|VSON|USON|SON|TO)(?:[ -]?)(\d{1,3})([A-Z]{0,2})\b/g;
function pkgFind(idx){const n=new Map();for(const i of idx)for(const m of String(pageText[i]||'').matchAll(PKG_RE)){if(/^(SO|SC|TO)$/.test(m[1])&&+m[2]<3)continue;const k=m[1]+m[2]+m[3];n.set(k,(n.get(k)||0)+1)}
 return[...n].sort((a,b)=>b[1]-a[1]).map(a=>a[0])}
const pkgRe=k=>{const m=k.match(/^([A-Z]+?)(\d+)([A-Z]*)$/);return m?new RegExp(`\\b${m[1]}[ -]?${m[2]}${m[3]}\\b`):new RegExp(`\\b${k}\\b`)};
function pkgPickUI(){const box=$('pkgPick');if(!box||!pageText||!pageText.length){if(box)box.hidden=true;return}
 const idx=userPages.length?userPages:[...new Set([...pinPages,...pkgPages])],found=pkgFind(idx).slice(0,8),cur=$('pkg').value.trim().toUpperCase().replace(/[ -]/g,'');
 if(found.length<2){box.hidden=true;return}box.hidden=false;
 {const C=$('pkgChips'),have=[...C.children].map(b=>b.dataset.k).join('|');   // keep the buttons when the list is the same (a click must not lose its button)
  if(have!==found.join('|'))C.innerHTML=found.map(k=>`<button type="button" data-k="${esc(k)}">${esc(k)}</button>`).join('');[...C.children].forEach(b=>b.classList.toggle('on',b.dataset.k===cur))}
 const note=$('pkgPickNote');if(!found.includes(cur)){note.hidden=false;note.textContent=`These pages show ${found.length} packages. Choose the one to build, or the AI takes the first.`;return}
 // pages with this package's drawing / land pattern that are not chosen yet
 const re=pkgRe(cur),draw=pageText.map((t,i)=>({i,t:String(t||'')})).filter(o=>re.test(o.t)&&/(mechanical data|package (outline|information|dimensions|drawing)|land pattern|footprint|recommended (pcb|pad|land))/i.test(o.t)).map(o=>o.i).filter(i=>!idx.includes(i)).slice(0,4);
 note.hidden=false;note.innerHTML=`Only <b>${esc(cur)}</b> is extracted: its pins, drawing and land pattern.`+(draw.length&&userPages.length?` Its drawing / land pattern ${draw.length>1?'is probably on pages':'is probably on page'} ${draw.map(i=>i+1).join(', ')}, not in your pages. <button type="button" id="pkgAddPages">Add ${draw.length>1?'them':'it'}</button>`:'');
 const add=$('pkgAddPages');if(add)add.onclick=()=>{$('usePages').value=[...new Set([...userPages,...draw])].sort((a,b)=>a-b).map(i=>i+1).join(', ');useUserPages()}}
$('pkgChips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$('pkg').value=b.dataset.k;part.pkg=b.dataset.k;pkgPickUI()});
$('pkg').addEventListener('change',()=>pkgPickUI());
