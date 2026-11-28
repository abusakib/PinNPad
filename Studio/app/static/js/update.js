// SPDX-License-Identifier: MIT
/* PinNPad Studio: Checks, measurements and the main update loop */
/* cross-checks: do the extracted numbers agree with each other? */
function crossChecks(fp,pn){const out=[],P=fp.pads.filter(p=>!p.npth);
 // overlapping pads of different pins
 const ov=[];for(let a=0;a<P.length&&ov.length<4;a++)for(let b=a+1;b<P.length&&ov.length<4;b++){const A=P[a],B=P[b];if(A.n===B.n||(A.label&&A.label===B.label))continue;
  if(padGap(A,B)<-.01&&!ov.includes(`${A.n} and ${B.n}`))ov.push(`${A.n} and ${B.n}`)}
 if(ov.length)out.push(`Pads overlap: ${ov.join('; ')}. A pad position or size is wrong.`);
 // a wide pad centred on a narrow pad in the opposite row: often the datasheet aligns an edge instead (SOT-343, SC-70-4)
 if(fam==='custom'){const al=[];for(const A of P)for(const B of P){if(A===B||A.poly||B.poly||A.n===B.n)continue;
   if(Math.sign(A.y)===Math.sign(B.y)||Math.abs(A.y+B.y)>.3*Math.max(Math.abs(A.y),.1))continue;   // opposite rows
   if(A.w>B.w*1.4&&Math.abs(A.x-B.x)<.02&&!al.includes(A.n))al.push(A.n+'/'+B.n)}
  if(al.length)out.push(`Wide pad centred on the narrow pad opposite it (${al.join(', ')}). Check the drawing: datasheets often line up an outer or inner edge of the wide lead instead of its centre. Fix the pad x in the pad list if needed.`)}
 // through-hole copper
 const tiny=P.filter(p=>p.drill&&Math.min(p.w,p.h)-p.drill<.3-1e-6);
 if(tiny.some(p=>Math.min(p.w,p.h)<=p.drill))out.push(`Pad ${tiny.find(p=>Math.min(p.w,p.h)<=p.drill).n}: the hole is as big as the pad. Check the hole or pad size.`);
 else if(tiny.length)out.push(`Annular ring under 0.15 mm on pad ${tiny.map(p=>p.n).slice(0,5).join(', ')}.`);
 // pad pattern against the body (wrong unit, wrong drawing, missing pads)
 if(P.length>3&&fp.bx>0&&fp.by>0){const sx=Math.max(...P.map(p=>p.x+p.w/2))-Math.min(...P.map(p=>p.x-p.w/2)),sy=Math.max(...P.map(p=>p.y+p.h/2))-Math.min(...P.map(p=>p.y-p.h/2));
  if(sx>fp.bx*1.6+2||sy>fp.by*1.6+2)out.push(`The pad pattern (${sx.toFixed(1)} × ${sy.toFixed(1)} mm) is much larger than the body (${fp.bx.toFixed(1)} × ${fp.by.toFixed(1)} mm). Check the units and the body size.`);
  else if(sx<fp.bx*.25&&sy<fp.by*.25)out.push(`The pad pattern (${sx.toFixed(1)} × ${sy.toFixed(1)} mm) is much smaller than the body. Check the units and pad positions.`)}
 // pin 1 / A1
 if(P.length>2&&!P.some(p=>/^(0*1|A0*1)$/i.test(String(p.n).trim())))out.push('No pad 1 or A1: the pin-1 marker is placed at the first pad. Check the pad numbers.');
 // pin names
 const noName=fam==='header'||fam==='testpad'||$('symT').value==='XTAL'?[]:pn.filter(x=>!String(x.nm||'').trim()||String(x.nm).trim()===String(x.n));if(noName.length)out.push(`Pins without a name: ${noName.map(x=>x.n).slice(0,8).join(', ')}.`);
 // same name on different pins that are not supply/ground/NC/shield (often a misread table)
 const byName={};for(const x of pn){const k=String(x.nm||'').toUpperCase();if(!k||/^(NC|DNC|N\/C|GND|AGND|DGND|PGND|VSS|VCC|VDD|VIN|SHIELD|SH|EP|PAD|S|D|G)$/.test(k)||/^(V|GND)/.test(k))continue;(byName[k]=byName[k]||[]).push(x.n)}
 const multi=Object.entries(byName).filter(([k,v])=>v.length>1&&!/^(SW|LX|OUT|IN|NC)/.test(k)&&!(fam==='custom'&&vals.conn));if(multi.length)out.push(`Same name on several pins: ${multi.slice(0,4).map(([k,v])=>`${k} (${v.join(', ')})`).join('; ')}. Correct if the datasheet lists them separately.`);
 // pin count vs pads
 const padNums=new Set(P.map(p=>String(p.n)));if(pn.length&&padNums.size&&Math.abs(new Set(pn.map(x=>String(x.n))).size-padNums.size)>Math.max(2,padNums.size*.2))out.push(`The symbol has ${new Set(pn.map(x=>String(x.n))).size} pins but the footprint has ${padNums.size} pad numbers. The pin table or the package may be from a different variant.`);
 return out}
let autoPinsText=null;
function headerPins(){const r=Math.max(1,Math.min(2,Math.round(+vals.rows||1))),n=Math.max(1,Math.round(+vals.n||1)),o=[];
 for(let k=1;k<=r*n;k++)o.push(`${k} ${k} passive ${r===2&&k%2===0?'R':'L'} CONN`);return o.join('\n')}
function testPins(){const n=Math.max(1,Math.round(+vals.n||1));return n===1?'1 TP passive':Array.from({length:n},(_,k)=>`${k+1} TP${k+1} passive L TEST`).join('\n')}
/* the datasheet-drawing arrangements need a drawing: made by "Draw it like the datasheet" (not by Extract) */
function syncSymModes(){const ok=typeof drawingOk==='function'&&drawingOk(part.drawing),sel=$('symMode');
 for(const o of sel.options)if(o.value==='draw'||o.value==='drawpins'){o.disabled=!ok;o.textContent=(o.value==='draw'?'Datasheet drawing, with the inside graphics':'Datasheet drawing, pins only')+(ok?'':' (Draw it like the datasheet first)')}
 if(!ok&&(sel.value==='draw'||sel.value==='drawpins'))sel.value='ds'}
function update(){syncSymModes();{const k=$('keepout');if(k&&document.activeElement!==k)k.value=(Array.isArray(vals.keepout)?vals.keepout:[]).map(r=>r.join(' ')).join('\n')}if(fam==='testpad'){const cur0=$('pins').value.trim();if(!cur0||cur0===autoPinsText){autoPinsText=testPins();$('pins').value=autoPinsText;$('symT').value=(+vals.n||1)>1?'box':'TP';if(!part.cat){part.cat='Test Points';partToUI()}}}
 if(fam==='custom'&&vals.conPins){const cur0=$('pins').value.trim();if(!cur0||cur0===autoPinsText){autoPinsText=vals.conPins;$('pins').value=autoPinsText;$('symT').value='box';if(!part.cat){part.cat=vals.cat||'Connectors';partToUI()}}}
 if(fam==='header'){const cur0=$('pins').value.trim();if(!cur0||cur0===autoPinsText){autoPinsText=headerPins();$('pins').value=autoPinsText;$('symT').value='box';if(!part.cat){part.cat='Connectors';partToUI()}}}
 cur=build();lay=symLayout();if(document.body.classList.contains('nopart')){$('warn').innerHTML='<div class="info">Open a datasheet, or start a blank part.</div>';$('nums').innerHTML='';showOut();return}drawSym(lay);if(!cur.pads.length||cur.pads.some(p=>!isFinite(p.x+p.y+p.w+p.h)||!(p.w>0&&p.h>0))){$('fp').innerHTML='';$('nums').innerHTML='';$('warn').innerHTML=extraNotes.map(x=>`<div class="info">${esc(x)}</div>`).join('')+(FAMS[fam].fields.some(f=>f.k==='pitch')&&!(+vals.pitch>0)?'<div>⚠ The pitch (e) is missing or 0: enter it under Package › Pitch e (look for "e" in the package drawing).</div>':'')+'<div>⚠ Some package values are missing or invalid. Fill in the highlighted fields to build the footprint.</div>';$('out').textContent='';return}drawFP(cur);if($('v3dv').classList.contains('on'))draw3D();const i=cur.info,p=cur.pads[0];
 const w=cur.w.slice(),pn=pinList();{const sp=new Set(pn.map(x=>String(x.n))),fpn=new Set(cur.pads.filter(x=>!x.npth&&x.n!=='').map(x=>String(x.n)));const a=[...sp].filter(x=>!fpn.has(x)),b=[...fpn].filter(x=>!sp.has(x));
  if(pn.length&&a.length)w.push(`Symbol pins with no pad: ${a.join(', ')}.`);if(pn.length&&b.length)w.push(`Pads with no symbol pin: ${b.join(', ')}.`);if(lay.unmapped&&lay.unmapped.length)w.push(`These pins do not fit the ${$('symT').value} symbol: ${lay.unmapped.join(', ')}. Name them ${lay.stack&&'G/D/S'in lay.stack?'G, D or S':'as the symbol expects'}.`)}
 if(fam!=='testpad'&&!(+vals.H>0))w.push('Package height is missing: the 3D model uses 1 mm. Enter the height (A max) from the datasheet.');
 const dup=pn.map(x=>x.n).filter((x,k,a)=>a.indexOf(x)!==k);if(dup.length)w.push(`Duplicate pin numbers: ${[...new Set(dup)].join(', ')}.`);
 for(const m of crossChecks(cur,pn))w.push(m);
 if(/^draw/.test($('symMode').value)&&$('symT').value==='box'){if(!drawingOk(part.drawing))w.push('This part has no datasheet drawing (older part or none in the datasheet): the pins are arranged by PinNPad. Extract again to get the drawing.');else if(lay.notDrawn&&lay.notDrawn.length)w.push(`Pins not in the datasheet drawing, added at the bottom of the symbol: ${lay.notDrawn.join(', ')}.`)}
 {const lc=leadCheck(cur,part.leads);for(const m of leadMessages(lc))w.push(m);if(lc&&lc.canFix)w.push('\u0001LEADFIX')}
 $('nums').innerHTML=(fam==='testpad'?[['Standard','test point'],['Pads',cur.pads.length],['Pad (mm)',`${vals.tpShape==='square'?'□':'Ø'}${cur.pads[0].w.toFixed(2)}`],['Hole (mm)',cur.pads[0].drill?cur.pads[0].drill.toFixed(2):'SMD'],['Mask opening (mm)',(cur.pads[0].w+2*(cur.pads[0].mask||0)).toFixed(2)],['Paste',cur.pads[0].drill?'— (through-hole)':cur.pads[0].nopaste?'none':'yes'],['Courtyard (mm)',`${(cur.crt[2]-cur.crt[0]).toFixed(2)}×${(cur.crt[3]-cur.crt[1]).toFixed(2)}`]]:fam==='header'?[['Standard','through-hole header'],['Pitch (mm)',(+vals.pitch||0).toFixed(2)],['Pins',cur.pads.length],['Hole / pad (mm)',`${(+vals.drill).toFixed(2)} / ${cur.pads[0].w.toFixed(2)}`],['Courtyard (mm)',`${(cur.crt[2]-cur.crt[0]).toFixed(2)}×${(cur.crt[3]-cur.crt[1]).toFixed(2)}`]]:fam==='custom'?[['Standard','datasheet land pattern'],['Land pattern','datasheet'],['Pads',cur.pads.length],['Pad 1 size (mm)',`${(cur.pads.find(x=>x.n==='1')||p).w.toFixed(2)}×${(cur.pads.find(x=>x.n==='1')||p).h.toFixed(2)}`],['Courtyard (mm)',`${(cur.crt[2]-cur.crt[0]).toFixed(2)}×${(cur.crt[3]-cur.crt[1]).toFixed(2)}`],['Min pad gap (mm)',cur.gap<9?cur.gap.toFixed(3):'n/a']]:[['Standard',`IPC-7351B, density ${dens} (${{A:'most',B:'nominal',C:'least'}[dens]})`],['Outer extent Z (mm)',i.Z],['Inner gap G (mm)',i.G],['Land width X (mm)',i.X],['Pad 1 size (mm)',`${p.w.toFixed(2)}×${p.h.toFixed(2)}`],['Pad 1 centre (mm)',`${p.x.toFixed(2)}, ${p.y.toFixed(2)}`],['Min pad gap (mm)',cur.gap<9?cur.gap.toFixed(3):'n/a']])
  .map(([a,b])=>`<div class="num"><small>${a}</small><b>${esc(b)}</b></div>`).join('');
 $('warn').innerHTML=(extraNotes.map(x=>`<div class="info">${esc(x)}</div>`).join(''))+(w.length?w.map(x=>x==='\u0001LEADFIX'?'<div class="info"><button type="button" id="leadFix">Renumber the pads like the datasheet top view</button></div>':`<div>${esc(x)}</div>`).join(''):'<div class="ok">All checks passed.</div>');
 showOut()}
function showOut(){if(!cur||!cur.pads.length)return;$('out').textContent=files()[tab][1]}
const readme=()=>{const T=targetTools(),a=T.has('altium'),k=T.has('kicad'),g=T.has('allegro');return`PinNPad output for ${part.name}\n\n`+(a?`Altium: open a PcbLib, File > Run Script > GeneratePcbLib.pas > GenerateFootprints,\n        then open a SchLib and run GenerateSchLib.pas > GenerateSymbols.\n        (With "Save to library" the PinNPad Loader in Altium does this for you.)\n`:'')+(k?`KiCad: add ${LIB}.pretty and ${LIB}.kicad_sym to your library tables (the 3D model in ${LIB}.3dshapes is linked).\n`:'')+(g?`Allegro / OrCAD PCB: see allegro/${cur.name}/README.txt (run_padstacks.bat, then load the .il in a new package symbol).\nOrCAD Capture symbol: in Capture, File > Import > Library XML, choose the file in capture/ (see capture/<part>_README.txt).\n`:'')+`\nCheck the part against the datasheet before ordering boards.\n`};
const TOOLFILES={kicad:['mod','sym','step','json'],altium:['pcb','sch','ppart','astep','json'],allegro:['ail','json']};
const TARGETS={kicad:['kicad'],altium:['altium'],allegro:['allegro'],both:['kicad','altium'],all:['kicad','altium','allegro']};
function targetTools(){return new Set(TARGETS[$('target').value]||['kicad'])}
function wanted(){return new Set([...targetTools()].flatMap(t=>TOOLFILES[t]))}
function exportBody(extra){LIB=($('libName').value.trim()||'PinNPad').replace(/[^A-Za-z0-9_.\-]/g,'_');update();const F=files(),fl={},w=wanted();for(const k in F)if(w.has(k)&&k!=='ail')fl[F[k][0]]=F[k][1];if(w.has('ail')){for(const[pth,c]of allegroFiles(cur))fl[pth]=c;for(const[pth,c]of captureFiles(lay,cur))fl[pth]=c}fl['README.txt']=readme();return{files:fl,part:part.name,lib:LIB,...extra}}
const SAVE_LABEL={kicad:'Send to KiCad',altium:'Send to Altium',allegro:'Send to Allegro'};
function applyTarget(){const t=$('target').value,T=targetTools();
 // the library panel shows the options of the chosen tools only; the main button names the tool
 document.querySelectorAll('.toolblk[data-tools]').forEach(e=>{e.hidden=!e.dataset.tools.split(' ').some(x=>T.has(x))});
 const sb=$('saveLib');if(sb)sb.textContent=T.size===1?SAVE_LABEL[[...T][0]]:'Save to library';
 const st=$('status');if(sb&&st)st.textContent=st.textContent.replace(/then (Send to (KiCad|Altium|Allegro)|Save to library)/,'then '+sb.textContent);for(const b of $('tabs').children){const ok=!b.dataset.tool||targetTools().has(b.dataset.tool);b.hidden=!ok}
 const cur_=$('tabs').querySelector('button.on');if(cur_&&cur_.hidden){const f=[...$('tabs').children].find(b=>!b.hidden);if(f){f.click()}}try{localStorage.setItem('lg_target',t)}catch(e){}}
