/* KiCad: add the library to KiCad's library tables (on save, or with "Send to KiCad"), and a PCM package export */
function kicadSaveText(k){if(!k)return'';
 if(!k.versions.length)return' KiCad: not found on this computer (start KiCad once so it creates its library tables, then save again).';
 if(k.errors.length)return' KiCad: '+k.errors.join(' ');
 return k.changed.length?` KiCad: library added (${k.versions.map(v=>'KiCad '+v).join(', ')}). Restart KiCad once; after that new parts appear in it directly.`:' KiCad: the library is already in KiCad; the new part is there (reopen the symbol or footprint chooser if it is open).'}
async function kicadRefresh(){const n=$('kicadNote');if(!n)return;
 try{const lib=($('libName').value.trim()||'PinNPad').replace(/[^A-Za-z0-9_.\-]/g,'_'),j=await (await fetch('/api/kicad?lib='+encodeURIComponent(lib))).json();
  if(!j.versions.length){n.textContent='KiCad: not found on this computer (start it once, then save).';return}
  const v=j.versions.filter(x=>x.version!=='custom');if(v.length){const m=parseInt(v[0].version);if([...$('pcmVer').options].some(o=>+o.value===m))$('pcmVer').value=String(m)}
  const ok=k=>k==='yes'||k==='missing-table';
  n.textContent=j.versions.map(x=>`${x.version==='custom'?'KiCad':'KiCad '+x.version}: ${ok(x.sym)&&ok(x.fp)?lib+' is added':x.sym==='other'||x.fp==='other'?'a different library is already called '+lib+' (choose another name)':x.sym==='moved'||x.fp==='moved'?lib+' points to another folder (saving updates it)':'not added yet (saving adds it)'}`).join(' · ')}
 catch(e){n.textContent=''}}
try{const a=localStorage.getItem('pp_kicadAuto');if(a!==null)$('kicadAuto').checked=a==='1'}catch(e){}
$('kicadAuto').onchange=()=>{try{localStorage.setItem('pp_kicadAuto',$('kicadAuto').checked?'1':'0')}catch(e){}};
$('libName').addEventListener('change',kicadRefresh);
$('pcmBtn').onclick=async()=>{const dir=$('saveDir').value.trim(),lib=($('libName').value.trim()||'PinNPad').replace(/[^A-Za-z0-9_.\-]/g,'_'),v=$('pcmVer').value;
 const r=await fetch('/api/kicad/pcm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({dir,lib,kicad:+v})});
 if(!r.ok){const j=await r.json().catch(()=>({}));$('dlNote').textContent='KiCad package failed: '+(j.error||r.status);return}
 let info={};try{info=JSON.parse(r.headers.get('X-PinNPad-Info')||'{}')}catch(e){}
 const b=await r.blob(),res=await saveBlob(b,`${lib}_kicad${v}_pcm.zip`);if(res===null){$('dlNote').textContent='KiCad package: cancelled.';return}
 $('dlNote').textContent=`KiCad ${v} package ${typeof res==='string'?'saved: '+res+' ':'downloaded '}(${info.symbols||0} symbols, ${info.footprints||0} footprints, ${info.models||0} 3D models). In KiCad: Tools > Plugin and Content Manager > Install from File, then restart KiCad. The libraries appear as PCM_${lib}.`};
setTimeout(kicadRefresh,300);

/* Allegro: Studio runs the Cadence tools on this computer; the library gets only .pad, .dra, .psm, .step */
function allegroSaveText(a){if(!a)return'';
 if(a.scripts)return' Allegro: Cadence tools not found on this computer, so the scripts were saved instead (allegro/<footprint>/README.txt).';
 const p=[];if(a.footprint)p.push(`${a.footprint}.dra and .psm made`);
 if(a.pads_made.length)p.push(`${a.pads_made.length} new padstack${a.pads_made.length>1?'s':''}`);if(a.pads_reused.length)p.push(`${a.pads_reused.length} existing reused`);
 const prod=a.product||'Allegro';let t=` ${prod} (`+(a.tools.version||'Cadence')+'): '+(p.join(', ')||'nothing made')+'.';
 if(a.kept_open)t+=` ${prod} stays open on the footprint: what you change and save there goes straight into the library.`;
 if(a.errors.length)t+=' Problem: '+a.errors.join('; ')+'.';
 if(a.log_dir)t+=` Cadence's journal and log files are in ${a.log_dir}: send them if you report this.`;
 if(a.kept_il)t+=prod.startsWith('OrCAD')?' The footprint was not finished: the drawing script allegro/<footprint>.il was kept (OrCAD loads it only through allegro.ilinit, see docs/allegro.md).':' The footprint was not finished: open a new package symbol and run skill load("…/allegro/<footprint>.il"), then save (docs/allegro.md).';
 return t}
async function allegroRefresh(){const n=$('allegroNote');if(!n)return;try{const j=await (await fetch('/api/allegro')).json();
 n.textContent=j.pse?`Allegro: ${j.version} found (Padstack Editor${j.pcb?', PCB Editor':', no PCB Editor: only .pad files'}).`:'Allegro: not found on this computer; Allegro output is saved as scripts.'}catch(e){n.textContent=''}}
try{const a=localStorage.getItem('pp_allegroBuild');if(a!==null)$('allegroBuild').checked=a==='1'}catch(e){}
$('allegroBuild').onchange=()=>{try{localStorage.setItem('pp_allegroBuild',$('allegroBuild').checked?'1':'0')}catch(e){}};
try{const k=localStorage.getItem('pp_allegroKeep');if(k!==null)$('allegroKeep').checked=k==='1'}catch(e){}
try{const k=localStorage.getItem('pp_allegroProduct');if(k)$('allegroProduct').value=k}catch(e){}
$('allegroProduct').onchange=()=>{try{localStorage.setItem('pp_allegroProduct',$('allegroProduct').value)}catch(e){}};
$('allegroKeep').onchange=()=>{try{localStorage.setItem('pp_allegroKeep',$('allegroKeep').checked?'1':'0')}catch(e){}};
setTimeout(allegroRefresh,350);

/* 'Keep open' is shown only when Allegro is opened */
function allegroKeepSync(){$('allegroKeepL').hidden=!$('allegroBuild').checked}
$('allegroBuild').addEventListener('change',allegroKeepSync);allegroKeepSync();

/* OrCAD Capture symbol after saving: how to make the .olb (Capture's Library XML import) */
function captureSaveText(j){const x=(j.files||[]).find(f=>/^capture\/.*\.xml$/.test(f));if(!x)return'';
 return` OrCAD Capture symbol: in Capture, File › Import › Library XML, choose ${x} (Capture writes the .olb next to it).`}
