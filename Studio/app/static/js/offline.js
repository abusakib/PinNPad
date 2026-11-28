// SPDX-License-Identifier: MIT
/* PinNPad Studio: Offline extraction */
/* datasheet page next to the footprint / symbol / 3D view */
let srcPages={},cmpPage=0,cmpZoom=1;
const cmpCache={};
function cmpDefault(v){const pk=srcPages.package?srcPages.package-1:pkgPages[0],pi=srcPages.pinout?srcPages.pinout-1:(diagPages[0]??pinPages[0]);return v==='symv'?(pi??0):(pk??0)}
async function cmpShow(i,view){if(!docId)return;i=Math.max(0,Math.min(numPages-1,i));cmpPage=i;$('cmpPage').value=i+1;
 const v=view||[...$('ctabs').children].find(b=>b.dataset.v&&b.classList.contains('on'))?.dataset.v;
 $('cmpLab').textContent=`Datasheet page ${i+1} of ${numPages}`+(i===cmpDefault('fpv')&&v!=='symv'?' · package / land pattern':i===cmpDefault('symv')&&v==='symv'?' · pinout / diagram':'');
 const key=docId+':'+i;if(!cmpCache[key]){const b=await renderPage(i,2.5);if(!b)return;cmpCache[key]=URL.createObjectURL(b)}if(cmpPage===i)$('cmpImg').src=cmpCache[key]}
function cmpZoomTo(z){cmpZoom=Math.max(.5,Math.min(6,z));$('cmpImg').style.width=cmpZoom*100+'%'}
function cmpToggle(on){document.body.classList.toggle('cmp',on);$('cmp').hidden=!on;$('cmpBtn').classList.toggle('on',on);layoutStage();
 if(on){const v=[...$('ctabs').children].find(b=>b.dataset.v&&b.classList.contains('on'))?.dataset.v;cmpShow(cmpDefault(v))}
 setTimeout(()=>{if(cur&&cur.pads.length){drawFP(cur);drawSym(lay);if($('v3dv').classList.contains('on'))draw3D()}},0)}
