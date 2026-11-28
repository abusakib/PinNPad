// SPDX-License-Identifier: MIT
/* PinNPad Studio: Library browser */
let libRows=[];
async function libLoad(){const r=await fetch('/api/library'),j=await r.json();libRows=j.parts||[];
 $('libFolder').textContent=j.folder?`${j.folder} · ${libRows.length} part${libRows.length===1?'':'s'}`:'Set the library folder first (LIBRARY panel), then save a part.';libDraw()}
function libDraw(){const q=$('libSearch').value.trim().toLowerCase(),A=targetTools().has('altium');$('libTable').classList.toggle('noalt',!A);
 const rows=libRows.filter(p=>!q||[p.name,p.mpn,p.manufacturer,p.category,p.footprint,p.description].join(' ').toLowerCase().includes(q));
 $('libTable').tBodies[0].innerHTML=rows.map(p=>`<tr><td title="${esc(p.description)}"><b>${esc(p.name)}</b></td><td>${esc(p.mpn)}</td><td>${esc(p.manufacturer)}</td><td>${esc(p.category)}</td><td>${esc(p.footprint)}</td>
  <td class="altcol">${p.altium==='waiting'?'<span class="tag w">waiting</span>':p.altium==='added'?'<span class="tag a">added</span>':''}</td><td>${new Date(p.saved*1000).toLocaleDateString()}</td>
  <td><button data-a="open" data-f="${esc(p.file)}">Open</button>${A?`<button data-a="queue" data-f="${esc(p.file)}" title="Put it in the Altium Loader list again">To Altium</button>`:''}<button data-a="del" data-f="${esc(p.file)}">Remove</button></td></tr>`).join('')||'<tr><td colspan="8" class="note">No parts.</td></tr>'}
async function libOpen(file){const r=await fetch('/api/library/spec/'+encodeURIComponent(file));if(!r.ok)return msgBox('Could not open this part.');const sp=await r.json();
 const d={...sp,pins:(sp.pins||[]).map(p=>({n:p.number??p.n,name:p.name,type:p.type,side:p.side,group:p.group}))};
 $('libDlg').hidden=true;fitPZ('fp');fitPZ('sym');done(d);
 if(sp.sym_mode)$('symMode').value=sp.sym_mode;if(sp.draw_size)$('drawSize').value=sp.draw_size;if(sp.sym_split)$('symSplit').value=sp.sym_split;
 if(sp.step&&sp.step.id){vstep={id:sp.step.id,name:sp.step.name,bbox:sp.step.bbox||bodyBox(),nobox:!sp.step.bbox,kind:sp.step.kind||'step',files:sp.step.files||null,info:sp.step.info||'',rot:sp.step.rot||[0,0,0],off:sp.step.off||[0,0,0]};$('stepAdj').hidden=false;$('stepClear').hidden=false;syncStep&&syncStep();loadStepMesh(vstep)}
 update();$('status').textContent=`Opened ${sp.name} from the library: change it, then ${$('saveLib').textContent} again`}
/* side by side: footprint and symbol together (remembered) */
let curView='fpv';
/* the settings panel shows only what belongs to the open view; Files shows everything */
function sideCtx(v){const two=splitActive(v),m=two?splitPair().map(x=>VIEW_CTX[x]):{fpv:['fp'],symv:['sym'],v3dv:['3d'],filev:['fp','sym','3d']}[v]||['fp','sym','3d'];
 for(const s of document.querySelectorAll('.sec[data-ctx]'))s.classList.toggle('ctxoff',!s.dataset.ctx.split(' ').some(c=>m.includes(c)))}
function showView(v){curView=v;if(!$('cmp').hidden&&docId)cmpShow(cmpDefault(v),v);const two=splitActive(v),pair=two?splitPair():[v];document.body.classList.toggle('sbs',two);
 for(const b of $('ctabs').children)if(b.dataset.v)b.classList.toggle('on',pair.includes(b.dataset.v));for(const id of['fpv','symv','v3dv','filev'])$(id).classList.toggle('on',pair.includes(id));
 layoutStage();sideCtx(v);if(cur){drawFP(cur);drawSym(lay);if(pair.includes('v3dv'))draw3D()}}
function blankPart(){fitPZ('fp');fitPZ('sym');isDs=false;famUnlocked=false;famMem={};dsFam={};vstep=null;$('stepAdj').hidden=true;$('stepClear').hidden=true;part={name:$('pn').value.trim()||'NEW_PART',desc:'',pkg:$('pkg').value.trim()};part.mpn=part.name;part.value=part.name;partToUI();extraNotes=[];$('pins').value='';$('revT').textContent=part.name;document.body.classList.remove('nopart');setFam('gull2','SOIC-8');showView('fpv');$('status').textContent='Blank part: pick a family and enter the datasheet values'}
