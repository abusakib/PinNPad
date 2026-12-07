// SPDX-License-Identifier: MIT
/* PinNPad Studio: start-up. Runs after every other file is loaded: settings, event handlers, first render. */
const STUDIO_BUILD='2026-12-07.66';   // must match BUILD in pinnpad/__init__.py
// an old server.py still running after an update (the Studio window was not restarted) gives wrong results
fetch('/api/status').then(r=>r.json()).then(j=>{if(j.build!==STUDIO_BUILD){const b=document.createElement('div');b.id='oldServer';
 b.textContent='PinNPad Studio was updated, but the old Studio program is still running. Close the Studio window (PowerShell / command window) and start "scripts/start_studio.bat" again.';
 b.style.cssText='position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:99;background:#8a2a1f;color:#fff;padding:10px 16px;border-radius:6px;font-weight:600;box-shadow:0 4px 16px #0008;max-width:90vw';document.body.appendChild(b)}}).catch(()=>{});

// util-ipc

// families
{const used=new Set(FAM_GROUPS.flatMap(g=>g[1])),rest=Object.keys(FAMS).filter(k=>!used.has(k));
 $('fam').innerHTML=[...FAM_GROUPS,...(rest.length?[['Other',rest]]:[])].map(([g,ks])=>`<optgroup label="${g}">${ks.filter(k=>FAMS[k]).map(k=>`<option value="${k}">${FAMS[k].name}</option>`).join('')}</optgroup>`).join('')}
$('fields').addEventListener('click',e=>{if(e.target.id!=='rot')return;vals.pads=(vals.pads||[]).map(rotatePad90);[vals.bx,vals.by]=[vals.by,vals.bx];if(Array.isArray(vals.keepout))vals.keepout=vals.keepout.map(([a,b,c,d])=>[b,-c,d,-a]);drawFields();update()});
$('fields').addEventListener('input',onField);
$('fields').addEventListener('change',onField);
$('fam').onchange=e=>setFam(e.target.value,null,null,false);
$('famUnlock').onclick=async()=>{if(!await askBox('Change the package type?\n\nOnly do this if the extraction picked the wrong type (e.g. QFN instead of SON). A different type starts from typical values, and you must enter the datasheet dimensions again. Choosing the original type again brings the datasheet values back.','Change type'))return;famUnlocked=true;famUI();$('fam').focus()};
$('preset').onchange=e=>{const k=e.target.value;if(k==='__blank')vals=JSON.parse(JSON.stringify(FAMS[fam].blank));else if(k==='__ds'&&dsFam[fam])vals=JSON.parse(JSON.stringify(dsFam[fam]));else if(FAMS[fam].presets[k]){vals=JSON.parse(JSON.stringify(FAMS[fam].presets[k]));if(vals.pkgName){part.pkg=vals.pkgName;partToUI()}if(vals.sym)$('symT').value=vals.sym}else return;drawFields();update()};
$('dens').onclick=e=>{const b=e.target.closest('button');if(!b)return;dens=b.dataset.d;[...$('dens').children].forEach(x=>x.classList.toggle('on',x===b));update()};
$('pins').oninput=update;
$('symT').addEventListener('change',()=>{if(fam!=='two')return;vals.style='auto';if(vals.size)applyChip(vals.size);drawFields();update()});
$('bodyDiode').onchange=update;
{const sh=()=>{$('bdWrap').style.display=/MOS$/.test($('symT').value)?'flex':'none';$('ledWrap').style.display=$('symT').value==='LED'?'':'none'};$('symT').addEventListener('change',sh);setTimeout(sh,0);window.__bdShow=sh}
$('silkMode').value=silkMode;
$('silkMode').onchange=()=>{silkMode=$('silkMode').value;try{localStorage.setItem('pp_silk',silkMode)}catch(e){}update()};
$('naming').onchange=()=>{try{localStorage.setItem('lg_naming',$('naming').value)}catch(e){}update()};
{let n=null;try{n=localStorage.getItem('lg_naming')}catch(e){}if(n)$('naming').value=n}
$('viewsw').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='fpFit'){fitPZ('fp');return}if(!b.dataset.v)return;fpView=+b.dataset.v;[...$('viewsw').children].forEach(x=>{if(x.dataset.v)x.classList.toggle('on',x===b)});if(cur)drawFP(cur)};
$('symMode').onchange=update;
$('drawSize').onchange=update;
$('symSplit').onchange=update;
$('unitTabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;unitSel=+b.dataset.u;drawSym(lay)};
$('symT').onchange=update;

// panzoom
{const _fp=drawFP,_sym=drawSym;drawFP=function(fp){_fp(fp);applyPZ('fp')};drawSym=function(g){_sym(g);applyPZ('sym')};hookPZ('fp');hookPZ('sym');hookOverlay()}

// update
$('tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;tab=b.dataset.t;[...$('tabs').children].forEach(x=>x.classList.toggle('on',x===b));showOut()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('out').textContent);$('copy').textContent='Copied'}catch(e){$('copy').textContent='Select the text to copy'}setTimeout(()=>$('copy').textContent='Copy this file',1500)};
$('target').onchange=applyTarget;
{let t=null;try{t=localStorage.getItem('lg_target')}catch(e){}if(t)$('target').value=t;applyTarget()}
$('zip').onclick=async()=>{if(!cur||!cur.pads.length){$('dlNote').textContent='Fix the missing package values first.';return}
 const r=await fetch('/api/export',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(exportBody({}))});
 if(!r.ok){$('dlNote').textContent='Export failed.';return}const b=await r.blob(),res=await saveBlob(b,part.name.replace(/[^A-Za-z0-9_.\-]/g,'_')+'_library.zip');$('dlNote').textContent=res===null?'Export cancelled.':typeof res==='string'?'Zip saved: '+res:'Zip downloaded.';};
$('saveLib').onclick=async()=>{if(!cur||!cur.pads.length){$('dlNote').textContent='Fix the missing package values first.';return}const dir=$('saveDir').value.trim();if(!dir){$('saveDir').focus();$('dlNote').textContent='Enter your library folder first.';return}
 const r=await fetch('/api/export',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(exportBody({save_dir:dir,kicad_register:$('kicadAuto').checked,allegro_build:$('allegroBuild').checked,allegro_keep:$('allegroKeep').checked,allegro_product:$('allegroProduct').value}))}),j=await r.json().catch(()=>({}));
 $('dlNote').textContent=r.ok?`Saved to ${j.saved}: ${j.files.join(' · ')}.`+(targetTools().has('altium')?' In Altium, the part appears in the PinNPad Loader: select it and click ADD TO DESIGN.':'')+kicadSaveText(j.kicad)+allegroSaveText(j.allegro)+captureSaveText(j)+(targetTools().has('allegro')&&!$('allegroBuild').checked?' Allegro / OrCAD was not opened ("Open my Allegro / OrCAD" is off): only the scripts were saved; tick it to make the .pad, .dra and .psm.':''):'Save failed: '+(j.error||r.status);if(r.ok){kicadRefresh()}
 // Allegro / OrCAD: the footprint is made automatically, the Capture symbol by hand (XML import in Capture)
 if(r.ok&&(j.files||[]).some(f=>/^capture\/.*\.xml$/.test(f))){const x=j.files.find(f=>/^capture\/.*\.xml$/.test(f)),fp=(j.allegro&&j.allegro.footprint)||'';
  msgBox(`Allegro / OrCAD: done.\n\nFootprint: ${fp?`${fp}.dra and .psm made by Allegro`:'scripts saved (Allegro was not opened)'} in ${j.saved}${(j.saved||'').includes('\\')?'\\':'/'}allegro.\n\nSchematic symbol: make it in OrCAD Capture yourself:\n1. File › Import › Library XML\n2. Browse to ${x} in ${j.saved}, OK\n3. Capture writes the .olb next to it: open it with File › Open › Library, or Place › Part › Add Library.`)}};

// pdf
const zone=$('zone');
zone.onclick=()=>$('file').click();
zone.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}};
zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};
zone.ondragleave=()=>zone.classList.remove('over');
zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');const f=e.dataTransfer.files[0];if(f)readPDF(f)};
$('file').onchange=e=>{const f=e.target.files[0];if(f)readPDF(f)};
for(const[id,k]of Object.entries(PF))$(id).addEventListener('input',()=>{part[k]=$(id).value.trim();showOut()});
$('pkg').onchange=()=>{if(pdf)findPages()};

// extract
$('pn').addEventListener('input',()=>{if($('pn').value.trim()){part.name=$('pn').value.trim();update()}});
$('mode').onchange=()=>{const m=$('mode').value;$('manual').hidden=m!=='manual';$('goAI').textContent=m==='manual'?'Prepare prompt':'Extract';try{localStorage.setItem('lg_mode',m)}catch(e){}};
$('goAI').onclick=async()=>{const m=$('mode').value;if(m==='offline'){$('goOff').click();return}
 if(m==='manual'){$('manual').hidden=false;$('live').textContent='Prompt ready. Paste it into claude.ai or chatgpt.com together with the PDF, then paste the JSON answer below.';return}
 setStep(3,'run');setStep(4,'');$('goAI').disabled=true;$('stop').hidden=false;$('live').textContent=(m==='codex'?'ChatGPT':'Claude')+' is reading the datasheet… (usually 1–3 minutes)';ctl=new AbortController();
 try{const r=await fetch('/api/extract',{method:'POST',signal:ctl.signal,headers:{'content-type':'application/json'},body:JSON.stringify({id:docId,mode:m,prompt:buildPrompt(),pages:userPages.length?userPages.slice(0,8):[...new Set([...pkgPages.slice(0,3),...diagPages])]})}),j=await r.json();
  if(!r.ok)throw new Error(j.error||r.status);done(j.data);await askMissing(m,j.data)}
 catch(e){setStep(3,'err');$('live').textContent=e.name==='AbortError'?'Stopped.':/fetch|NetworkError|Load failed/i.test(e.message)?'Extraction failed: lost the connection to PinNPad Studio. The Studio server stopped or restarted. Start scripts/start_studio.bat again and check its console window for an error message.':/JSON|Unexpected token/i.test(e.message)?'Extraction failed: PinNPad Studio had an internal error. Check its console window for the message.':'Extraction failed: '+e.message}
 finally{$('goAI').disabled=false;$('stop').hidden=true}};
$('stop').onclick=()=>ctl&&ctl.abort();
$('copyPrompt').onclick=async()=>{try{await navigator.clipboard.writeText(buildPrompt());$('copyPrompt').textContent='Copied'}catch(e){$('pasteJson').value=buildPrompt();$('copyPrompt').textContent='Prompt placed in the box'}setTimeout(()=>$('copyPrompt').textContent='Copy prompt',2000)};
$('applyJson').onclick=()=>{let j;try{j=parseLooseJson($('pasteJson').value)}catch(e){$('live').textContent='Could not read the pasted answer as JSON: '+e.message+'. Paste the whole answer, from the first { to the last }.';return}if(j&&j.drawing&&!j.pins){try{applyDrawing(j);$('live').textContent='Drawing applied to the symbol.'}catch(e){$('live').textContent='Could not use this drawing: '+e.message}return}try{done(j)}catch(e){console.error(e);$('live').textContent='Could not use this JSON: '+e.message}};
$('setBtn').onclick=()=>$('settings').classList.add('on');
$('closeSet').onclick=()=>$('settings').classList.remove('on');
$('saveSet').onclick=async()=>{const body={model:$('model').value.trim()};if($('apikey').value.trim())body.api_key=$('apikey').value.trim();if($('mouserKey').value.trim())body.mouser_key=$('mouserKey').value.trim()==='-'?'':$('mouserKey').value.trim();$('mouserKey').value='';if($('dkId').value.trim())body.digikey_id=$('dkId').value.trim()==='-'?'':$('dkId').value.trim();if($('dkSecret').value.trim())body.digikey_secret=$('dkSecret').value.trim()==='-'?'':$('dkSecret').value.trim();$('dkId').value='';$('dkSecret').value='';body.search_model=$('findAI').value;await fetch('/api/settings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});$('apikey').value='';$('settings').classList.remove('on');loadStatus()};
loadStatus();
{const q=new URLSearchParams(location.search).get('pdf');if(q){loadLocal(q);try{history.replaceState(null,'','/')}catch(e){}}}

// offline
$('goOff').onclick=()=>{setStep(3,'run');try{
 const pins=[],seen=new Set();for(const i of pinPages)for(const l of pageText[i].split('\n')){const m=l.match(/^(\d{1,3})\s+([A-Z][A-Z0-9_/+\-]{0,15})\b(.*)$/);if(!m||seen.has(m[1]))continue;
  const r=m[3].toLowerCase(),tk={p:'power',s:'power',i:'input',o:'output',g:'gnd','i/o':'bidir',io:'bidir',od:'oc'}[r.trim().split(/\s+/)[0]],t=tk?tk:/\bground\b/.test(r)?'gnd':/\b(power|supply)\b/.test(r)?'power':/\bi\/o\b/.test(r)?'bidir':/\boutput\b|\bo\b/.test(r)?'output':/\binput\b|\bi\b/.test(r)?'input':'';seen.add(m[1]);pins.push({n:m[1],name:m[2],type:t})}
 pins.sort((a,b)=>a.n-b.n);const D={};
 for(const i of pkgPages)for(const l of pageText[i].split('\n')){const m=l.match(/^(A1|A2|A|b|c|D1|D2|D|E1|E2|E|e|L1|L|H)\s+([\d.]+)(?:\s+([\d.]+))?(?:\s+([\d.]+))?/);if(!m||D[m[1]])continue;
  const nums=[m[2],m[3],m[4]].filter(Boolean).map(Number);D[m[1]]=nums.length>=3?[nums[0],nums[2]]:nums.length===2?[nums[0],nums[1]]:[nums[0],nums[0]]}
 const conv=Object.values(D).some(r=>r[1]>40);if(conv)for(const k in D)D[k]=D[k].map(x=>rnd(x*.0254,.001));
 const all=pageText.join(' ').toLowerCase(),pk=($('pkg').value||'').toLowerCase(),N=pins.length,mid=k=>D[k]?rnd((D[k][0]+D[k][1])/2,.001):NaN;
 let family='gull2';if(/qfn|dfn|son\b|lga/.test(pk)||(!pk&&D.D2))family='nolead';else if(/qfp/.test(pk)||(!pk&&D.D1&&!D.E1))family='gull4';
 const e=mid('e'),dims={};
 if(family==='gull2')Object.assign(dims,{pins:N||null,pitch:e||null,span:D.E||null,T:D.L||null,W:D.b||null,bx:D.E1||null,by:D.D||null,H:D.A?D.A[1]:1});
 if(family==='gull4')Object.assign(dims,{n:N?N/4:null,pitch:e||null,span:D.D||D.E||null,T:D.L||null,W:D.b||null,bx:D.D1||D.E1||null,H:D.A?D.A[1]:1.6});
 if(family==='nolead'){const np=pins.filter(p=>!/^EP/i.test(p.name)).length;if(D.D2&&!pins.some(p=>/^EP/i.test(p.name)))pins.push({n:String(np+1),name:'EP',type:'gnd'});Object.assign(dims,{nx:np%4===0&&!/dfn|son/.test(pk)?np/4:0,ny:np%4===0&&!/dfn|son/.test(pk)?np/4:np/2,pitch:e||null,bx:D.D||null,by:D.E||null,T:D.L||null,W:D.b||null,epx:D.D2?mid('D2'):0,epy:D.E2?mid('E2'):0,H:D.A?D.A[1]:1})}
 const missing=Object.entries(dims).filter(([k,v])=>v==null||(typeof v==='number'&&!isFinite(v))).map(([k])=>k);
 apply({name:$('pn').value||'PART',description:'',package:$('pkg').value,family,dims,pins,missing,pages:{pinout:pinPages[0]+1,package:pkgPages[0]+1},
  notes:`Offline mode found ${pins.length} pins and ${Object.keys(D).length} dimension rows${conv?' (converted from inches)':''}. Check every value, offline parsing is a best guess.`});
 setStep(3,'done');setStep(4,'done');$('live').textContent='Offline extraction finished. Review the values below.'}
 catch(err){setStep(3,'err');$('live').textContent='Offline extraction failed: '+err.message}};
$('pins').value='';
$('cmpBtn').onclick=()=>cmpToggle($('cmp').hidden);
$('cmpClose').onclick=()=>cmpToggle(false);
$('cmpPrev').onclick=()=>cmpShow(cmpPage-1);
$('cmpNext').onclick=()=>cmpShow(cmpPage+1);
$('cmpPage').onchange=()=>cmpShow((+$('cmpPage').value||1)-1);
$('cmpIn').onclick=()=>cmpZoomTo(cmpZoom*1.25);
$('cmpOut').onclick=()=>cmpZoomTo(cmpZoom/1.25);
$('cmpFit').onclick=()=>cmpZoomTo(1);
/* datasheet wheel: "pages" scrolls the page and turns to the next / previous page at its end (Ctrl+wheel zooms),
   "zoom" zooms with the wheel alone. Remembered. */
try{const w=localStorage.getItem('pp_cmpWheel');if(w)$('cmpWheel').value=w}catch(e){}
$('cmpWheel').onchange=()=>{try{localStorage.setItem('pp_cmpWheel',$('cmpWheel').value)}catch(e){}};
{let lastTurn=0,edgeT=0;
 $('cmpBody').addEventListener('wheel',e=>{const b=$('cmpBody'),zoom=e.ctrlKey||$('cmpWheel').value==='zoom';
  if(zoom){e.preventDefault();const r=b.getBoundingClientRect(),fx=(b.scrollLeft+e.clientX-r.left)/b.scrollWidth,fy=(b.scrollTop+e.clientY-r.top)/b.scrollHeight;
   cmpZoomTo(cmpZoom*wheelZoom(e));b.scrollLeft=fx*b.scrollWidth-(e.clientX-r.left);b.scrollTop=fy*b.scrollHeight-(e.clientY-r.top);return}
  if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;            // sideways: normal scrolling
  const down=e.deltaY>0,atEnd=down?b.scrollTop+b.clientHeight>=b.scrollHeight-2:b.scrollTop<=1,now=performance.now();
  if(!atEnd){edgeT=0;return}                                               // inside the page: normal scrolling
  e.preventDefault();
  if(!edgeT){edgeT=now;if(b.scrollHeight>b.clientHeight+2)return}         // reached the end: the next wheel turns the page
  if(now-lastTurn<350)return;
  const nxt=cmpPage+(down?1:-1);if(nxt<0||nxt>=numPages)return;lastTurn=now;edgeT=0;
  cmpShow(nxt).then(()=>{const im=$('cmpImg'),go=()=>{b.scrollTop=down?0:b.scrollHeight};if(im.complete)requestAnimationFrame(go);else im.addEventListener('load',()=>requestAnimationFrame(go),{once:true})})},{passive:false})}
{let dr=null;const b=$('cmpBody');b.onpointerdown=e=>{dr={x:e.clientX,y:e.clientY,l:b.scrollLeft,t:b.scrollTop};b.setPointerCapture(e.pointerId);b.style.cursor='grabbing'};
 b.onpointermove=e=>{if(!dr)return;b.scrollLeft=dr.l-(e.clientX-dr.x);b.scrollTop=dr.t-(e.clientY-dr.y)};b.onpointerup=()=>{dr=null;b.style.cursor='grab'}}

// library
$('libBtn').onclick=()=>{$('libDlg').hidden=false;$('libSearch').value='';libLoad();setTimeout(()=>$('libSearch').focus(),50)};
$('libClose').onclick=()=>$('libDlg').hidden=true;
$('libDlg').addEventListener('click',e=>{if(e.target.id==='libDlg')$('libDlg').hidden=true});
$('libSearch').oninput=libDraw;
$('libTable').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const f=b.dataset.f;
 if(b.dataset.a==='open')return libOpen(f);
 if(b.dataset.a==='queue'){const r=await fetch('/api/library/requeue',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({file:f})}),j=await r.json().catch(()=>({}));if(!r.ok)msgBox(j.error||'Failed');libLoad();return}
 if(b.dataset.a==='del'&&await askBox('Remove this part from the list? Your libraries are not changed.','Remove')){await fetch('/api/library/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({file:f})});libLoad()}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('libDlg').hidden)$('libDlg').hidden=true});
$('ctabs').onclick=e=>{const b=e.target.closest('button');if(b&&b.dataset.v)showView(b.dataset.v)};
const card=$('emptyCard');
card.onclick=e=>{if(e.target.id!=='emptyBlank')$('file').click()};
card.onkeydown=e=>{if(e.key==='Enter')$('file').click()};
card.ondragover=e=>{e.preventDefault();card.classList.add('over')};
card.ondragleave=()=>card.classList.remove('over');
card.ondrop=e=>{e.preventDefault();card.classList.remove('over');const f=e.dataTransfer.files[0];if(f)readPDF(f)};
document.body.ondragover=e=>e.preventDefault();
document.body.ondrop=e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f&&/\.pdf$/i.test(f.name))readPDF(f)};
$('emptyBlank').onclick=e=>{e.stopPropagation();blankPart()};
$('newPart').onclick=blankPart;
const ro=new ResizeObserver(()=>{for(const id of['fp','sym']){const s=$(id),v=PZ[id],W=s.clientWidth,H=s.clientHeight;if(!W||!H)continue;   // keep the drawing centred when the window size changes
  if(v.w&&v.cx!=null){v.cx+=(W-v.w)/2;v.cy+=(H-v.h)/2}v.w=W;v.h=H}
 if(cur){drawFP(cur);drawSym(lay);if($('v3dv').classList.contains('on'))draw3D()}});
ro.observe($('fp'));
ro.observe($('sym'));
ro.observe($('v3d'));
{let drag=null;const sv=$('v3d');window.__drag3d=()=>!!drag;sv.onpointerdown=e=>{drag=[e.clientX,e.clientY];sv.setPointerCapture(e.pointerId);sv.style.cursor='grabbing'};
 sv.onpointermove=e=>{if(!drag)return;cam.yaw+=(e.clientX-drag[0])*.5;cam.el=Math.max(-90,Math.min(90,cam.el+(e.clientY-drag[1])*.4));if(cam.el>-20)cam.noBoard=false;drag=[e.clientX,e.clientY];[...$('camsw').children].forEach(b=>b.classList.remove('on'));if(vstep&&vstep.mesh){if(!raf3d)raf3d=requestAnimationFrame(()=>{raf3d=0;draw3D()})}else draw3D()};
 sv.onpointerup=()=>{drag=null;sv.style.cursor='grab';if(vstep&&vstep.mesh)draw3D()};
 $('camsw').onclick=e=>{const b=e.target.closest('button');if(!b)return;cam={iso:{yaw:-35,el:35},top:{yaw:0,el:90},front:{yaw:0,el:2},side:{yaw:-90,el:2},bottom:{yaw:0,el:-90,noBoard:true}}[b.dataset.c];[...$('camsw').children].forEach(x=>x.classList.toggle('on',x===b));draw3D()};
 $('t3c').oninput=()=>{draw3D();showOut()};
 $('stepPick').onclick=()=>$('stepFile').click();
 $('stepFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;const fd=new FormData();fd.append('file',f);if(cur)fd.append('body',`${cur.bx},${cur.by}`);$('status').textContent='Reading the 3D model…';
  try{const r=await fetch('/api/step',{method:'POST',body:fd}),j=await r.json();if(!r.ok)throw new Error(j.error||r.status);vstep={id:j.id,name:j.name,bbox:j.bbox||bodyBox(),nobox:!j.bbox,kind:j.kind||'step',files:j.files||null,info:j.note||'',rot:[0,0,0],off:[0,0,0]};if(!vstep.nobox)vOrient();
   $('stepAdj').hidden=false;$('stepClear').hidden=false;vAuto();showView('v3dv');$('status').textContent='3D model imported: align it to the pads, then save';loadStepMesh(vstep)}
  catch(err){$('status').textContent='3D file not usable: '+err.message}e.target.value=''};
 async function loadStepMesh(v){const auto0=JSON.stringify(v.off);v.rot0=v.rot.join();$('status').textContent='3D model imported · building the 3D preview…';
  try{const r=await fetch('/api/stepmesh/'+v.id),j=await r.json().catch(()=>({}));if(vstep!==v)return;
   $('viewerBox').hidden=!(j.error==='nocascadio');if(j.error==='nocascadio')$('viewerMsg').textContent=/No module named/.test(j.detail||'')||!j.detail?'Only the outline is shown: the STEP viewer is not installed yet.':'Only the outline is shown: the STEP viewer is installed but does not load ('+j.detail+').';if(r.ok&&j.meshes&&j.meshes.length){v.mesh=j.meshes;v.tris=j.tris;v.bbox=j.bbox;if(JSON.stringify(v.off)===auto0){if(v.rot.join()===v.rot0)vOrient();vAuto()}else syncStep();$('status').textContent='3D model imported: align it to the pads, then save'}
   else if(j.error==='nopreview'){v.note=j.detail||'outline only';draw3D();syncStep();$('status').textContent='3D model imported: '+(v.info||'no preview')}
   else{v.detail=j.detail||'';v.note=j.error==='nocascadio'?'outline only (STEP viewer not installed)':'outline only: '+(j.error||('error '+r.status));draw3D();$('status').textContent=j.error==='nocascadio'?'STEP 3D imported (outline only). Install the STEP viewer to see the real model.':'STEP 3D imported, but the 3D preview failed: '+(j.error||r.status)}}
  catch(e){if(vstep===v){v.note='outline only: '+e.message;draw3D();$('status').textContent='STEP 3D imported, but the 3D preview failed: '+e.message}}}
 $('viewerInstall').onclick=async()=>{const b=$('viewerInstall');b.disabled=true;b.textContent='Installing… (can take a minute)';$('status').textContent='Installing the STEP viewer (cascadio)…';
  try{const r=await fetch('/api/install_step_viewer',{method:'POST'}),j=await r.json();
   if(j.ok&&j.restart){$('status').textContent='STEP viewer installed. Close PinNPad Studio and start it again to use it.';msgBox('The STEP viewer is installed. Close PinNPad Studio (the console window) and start it again.')}
   else if(j.ok){$('viewerBox').hidden=true;if(vstep){vstep.note='';loadStepMesh(vstep)}}
   else{const dll=/DLL load failed|specified module could not be found/i.test(j.log||'');$('status').textContent='STEP viewer does not load: '+(j.log||'unknown error');
    msgBox('The STEP viewer is installed but does not load (Python '+(j.python||'?')+'):\n\n'+(j.log||'unknown error')+'\n\n'+(dll?'Install the "Microsoft Visual C++ Redistributable 2015-2022 (x64)" from Microsoft (vc_redist.x64.exe), then restart PinNPad Studio.':'Python 3.12 (64-bit) is the safest choice for the STEP viewer.'))}}
  catch(e){$('status').textContent='Install failed: '+e.message}b.disabled=false;b.textContent='Install STEP viewer (one time, ~16 MB)'};
 $('stepClear').onclick=()=>{vstep=null;$('stepAdj').hidden=true;$('stepClear').hidden=true;draw3D();showOut()};
 $('stepAuto').onclick=()=>vstep&&vAuto();
 $('stepRz').onclick=()=>{if(!vstep)return;vstep.rot[2]=(vstep.rot[2]+90)%360;vAuto()};
 for(const id of['srx','sry','srz','sox','soy','soz'])$(id).oninput=()=>{if(!vstep)return;vstep.rot=['srx','sry','srz'].map(k=>+$(k).value||0);vstep.off=['sox','soy','soz'].map(k=>+$(k).value||0);
  const C=vCorners(),ext=i=>(Math.max(...C.map(p=>p[i]))-Math.min(...C.map(p=>p[i]))).toFixed(2);$('stepInfo').textContent=`${vstep.name}: ${ext(0)} × ${ext(1)} × ${ext(2)} mm`;draw3D();showOut()}}
setFam('gull2','SOIC-8');

// responsive: side panels as drawers on narrow windows
{const hdr=document.querySelector('header'),setH=()=>document.documentElement.style.setProperty('--hdr',hdr.offsetHeight+'px');new ResizeObserver(setH).observe(hdr);setH();
 const tg=(side)=>{const on=!document.body.classList.contains('show'+side);document.body.classList.remove('showL','showR');if(on)document.body.classList.add('show'+side);
  $('tglL').setAttribute('aria-expanded',document.body.classList.contains('showL'));$('tglR').setAttribute('aria-expanded',document.body.classList.contains('showR'))};
 $('tglL').onclick=()=>tg('L');$('tglR').onclick=()=>tg('R');$('scrim').onclick=()=>{document.body.classList.remove('showL','showR')};
 addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('showL','showR')})}

// AI setup: first start, and Settings > AI connections
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ai]');if(!b)return;b.disabled=true;
 try{const r=await fetch('/api/ai/'+b.dataset.ai,{method:'POST'}),j=await r.json().catch(()=>({}));if(!r.ok)msgBox(j.error||'Could not open the window.')}finally{setTimeout(()=>b.disabled=false,2500)}});
$('aiSetupBtn').onclick=()=>{$('settings').classList.remove('on');aiOpen()};
$('aiSkip').onclick=aiClose;$('aiDone').onclick=aiClose;
 /* About & licences opens inside Studio (in its own window too), not in a browser */
$('aboutBtn').onclick=()=>{$('aboutFrame').src='/about';$('aboutDlg').classList.add('on');$('aboutClose').focus()};
$('aboutClose').onclick=()=>$('aboutDlg').classList.remove('on');
$('aboutDlg').addEventListener('click',e=>{if(e.target===$('aboutDlg'))$('aboutDlg').classList.remove('on')});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('aboutDlg').classList.contains('on'))$('aboutDlg').classList.remove('on')});
$('quitBtn').onclick=async()=>{if(!await askBox('Quit PinNPad Studio? Start it again from the Start menu, the exe or the Altium Loader.','Quit'))return;try{await fetch('/api/quit',{method:'POST'})}catch(e){}document.body.innerHTML='<p style="padding:40px;font:15px system-ui;color:#ccc">PinNPad Studio has stopped. You can close this tab.</p>'};
fetch('/api/status').then(r=>r.json()).then(j=>{if(!j.setup_done&&!(j.claude_code&&j.codex))aiOpen()}).catch(()=>{});

// part parameters (params.js)
$('pExtra').addEventListener('input',e=>{const n=e.target.dataset&&e.target.dataset.xp;if(!n)return;part.extra=part.extra||{};part.extra[n]=e.target.value.trim();showOut()});
$('pExtra').addEventListener('click',e=>{const n=e.target.dataset&&e.target.dataset.xdel;if(!n)return;if(part.extra)delete part.extra[n];renderExtras();showOut()});
$('pAddBtn').onclick=()=>{addParamName($('pAddName').value);$('pAddName').value=''};
$('pAddName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('pAddBtn').onclick()}});
$('paramBtn').onclick=paramDlgOpen;
$('paramClose').onclick=()=>{$('paramDlg').hidden=true};
$('paramAdd').onclick=()=>{const n=$('paramNew').value.trim();if(!n)return;const t=paramDlgRead();if(!t.extra.includes(n))t.extra.push(n);PT=t;$('paramNew').value='';paramDlgOpen()};
$('paramNew').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('paramAdd').onclick()}});
$('paramRows').addEventListener('click',e=>{const i=e.target.dataset&&e.target.dataset.xrm;if(i===undefined)return;const t=paramDlgRead();t.extra.splice(+i,1);PT=t;paramDlgOpen()});
$('paramSave').onclick=()=>{const old=PT.extra,t=paramDlgRead();
 // a renamed parameter keeps this part's value
 document.querySelectorAll('#paramRows [data-xname]').forEach(inp=>{const was=old[+inp.dataset.xname],now=inp.value.trim();if(was&&now&&was!==now&&part.extra&&part.extra[was]!==undefined){part.extra[now]=part.extra[was];delete part.extra[was]}});
 setParamTemplate(t);saveParamTemplate();$('paramDlg').hidden=true;showOut()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('paramDlg').hidden)$('paramDlg').hidden=true});

// silkscreen in the 3D view (remembered)
try{const s=localStorage.getItem('pp_silk3d');if(s!==null)$('silk3d').checked=s==='1'}catch(e){}
$('silk3d').onchange=()=>{try{localStorage.setItem('pp_silk3d',$('silk3d').checked?'1':'0')}catch(e){}draw3D()};
$('warn').addEventListener('click',e=>{if(e.target.id==='leadFix')fixFromLeads()});
$('drawAI').onclick=async()=>{const m=$('mode').value,b=$('drawAI'),note=$('drawNote');
 if(!docId){note.textContent='Open the datasheet PDF first (the AI needs the page with the drawing).';return}
 const pg=Math.round(+$('drawPage').value||0),pages=pg>0&&pg<=numPages?[pg-1]:[...new Set([...(srcPages.pinout?[srcPages.pinout-1]:[]),...diagPages.slice(0,2)])];
 if(m==='manual'||m==='offline'){const pr=drawingPrompt(pages);try{await navigator.clipboard.writeText(pr)}catch(e){$('pasteJson').value=pr}$('manual').hidden=false;
  note.textContent='Prompt copied. Paste it into claude.ai or chatgpt.com with the PDF, then paste the answer into the JSON box (Extraction panel) and press Apply.';return}
 b.disabled=true;note.textContent=(m==='codex'?'ChatGPT':'Claude')+' is studying the drawing… (usually 1–4 minutes)';$('status').textContent='Drawing the symbol like the datasheet…';
 try{const r=await fetch('/api/extract',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:docId,mode:m,task:'drawing',prompt:drawingPrompt(pages),pages})}),j=await r.json();
  if(!r.ok)throw new Error(j.error||r.status);applyDrawing(j.data);
  // second look: show the AI PinNPad's picture of its drawing next to the datasheet, and let it correct the differences
  if($('drawCheck').checked){const first=part.drawing;note.textContent='Second look: comparing the drawing with the datasheet and correcting it…';
   try{showView('symv');await new Promise(r=>setTimeout(r,200));const png=await symPng();
    const r2=await fetch('/api/extract',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:docId,mode:m,task:'drawing',prompt:drawingCheckPrompt(pages),pages,images:png?[png]:[],zoom:(first&&first.where)||null})}),j2=await r2.json();
    if(!r2.ok)throw new Error(j2.error||r2.status);applyDrawing(j2.data);note.textContent+=' Checked and corrected against the datasheet.'}
   catch(e){part.drawing=first;update();note.textContent='Drawing applied; the second look failed ('+e.message+'), the first drawing is kept.'}}}
 catch(e){note.textContent='Drawing failed: '+e.message;$('status').textContent='Drawing the symbol failed'}
 finally{b.disabled=false}};
$('ledColor').onchange=()=>{part.ledColor=$('ledColor').value;update()};
/* fold / unfold the panel sections by their title (remembered per section) */
{let folded={};try{folded=JSON.parse(localStorage.getItem('pp_folded')||'{}')}catch(e){}
 for(const sec of document.querySelectorAll('aside .sec')){const h=sec.querySelector(':scope>h3');if(!h)continue;const key=h.textContent.trim();
  h.classList.add('fold');h.tabIndex=0;h.setAttribute('role','button');h.title='Fold or unfold this section';
  const set=f=>{sec.classList.toggle('folded',f);h.setAttribute('aria-expanded',!f);if(f)folded[key]=1;else delete folded[key];try{localStorage.setItem('pp_folded',JSON.stringify(folded))}catch(e){}};
  set(!!folded[key]);
  h.onclick=()=>set(!sec.classList.contains('folded'));
  h.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();h.onclick()}}}}
/* minimize / restore the side panels (remembered) */
for(const[side,btn,open,closed]of[['L','colL','«','»'],['R','colR','»','«']]){
 const set=c=>{document.body.classList.toggle('col'+side,c);$(btn).textContent=c?closed:open;$(btn).title=c?'Show this panel':'Minimize this panel';$(btn).setAttribute('aria-expanded',!c);try{localStorage.setItem('pp_col'+side,c?'1':'0')}catch(e){}};
 $(btn).onclick=()=>set(!document.body.classList.contains('col'+side));
 try{set(localStorage.getItem('pp_col'+side)==='1')}catch(e){}}
showView('fpv');
// Escape closes the AI connections dialog first, then Settings (the other dialogs have their own handlers)
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;
 if($('aiDlg').classList.contains('on')){$('aiDlg').classList.remove('on');return}
 if($('settings').classList.contains('on'))$('settings').classList.remove('on')});

/* keep-out areas (antenna clearance): one rectangle per line, x1 y1 x2 y2 in the pad coordinates */
function parseKeepText(t){return String(t||'').split('\n').map(l=>l.trim().split(/[\s,;]+/).map(Number)).filter(a=>a.length>=4&&a.slice(0,4).every(isFinite)&&a[0]!==a[2]&&a[1]!==a[3])
 .map(([a,b,c,d])=>[Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)])}
$('keepout').addEventListener('input',e=>{vals.keepout=parseKeepText(e.target.value);update()});
