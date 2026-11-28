// SPDX-License-Identifier: MIT
/* PinNPad Studio: split view. Right-click a view tab (or inside a view) to split it with another view or to tile
   all three; right-click a split pane and choose Merge to keep only that view. Panes are separated by draggable
   dividers; the datasheet panel has a draggable edge too. Layout and sizes are remembered. */
const VIEW_CTX={fpv:'fp',symv:'sym',v3dv:'3d'},VIEW_NAME={fpv:'Footprint',symv:'Symbol',v3dv:'3D'},SPLIT_VIEWS=['fpv','symv','v3dv'];
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
/* panes: the views shown side by side, left to right ([] = single view) */
let panes=(()=>{const s=lsGet('pp_split',lsGet('pp_sbs','0')==='1'?'fpv,symv':'off');
 const p=s==='off'?[]:s.split(',').filter((v,i,a)=>SPLIT_VIEWS.includes(v)&&a.indexOf(v)===i);return p.length>1?p:[]})();
const defBounds=n=>n===3?[1/3,2/3]:[.5];
let bounds=(()=>{try{const b=JSON.parse(lsGet('pp_splitb','null'));if(Array.isArray(b)&&b.length===Math.max(0,panes.length-1))return b}catch(e){}return defBounds(panes.length)})(),
 cmpFrac=clamp(+lsGet('pp_cmpf',.46)||.46,.2,.75);
function saveSplit(){lsSet('pp_split',panes.length>1?panes.join(','):'off');lsSet('pp_splitb',JSON.stringify(bounds))}
const splitPair=()=>panes.length>1?panes:null;
function splitActive(v){return panes.length>1&&panes.includes(v||curView)}
const narrowLayout=()=>matchMedia('(max-width:780px)').matches;

/* place the views, the dividers and the datasheet panel (inline styles; the narrow layout keeps the datasheet below) */
function layoutStage(){
 const on=splitActive(),cmpOn=!$('cmp').hidden,nar=narrowLayout(),R=cmpOn&&!nar?cmpFrac:0,pc=v=>(v*100).toFixed(3)+'%';
 for(const id of['fpv','symv','v3dv','filev','empty']){const e=$(id);if(!e)continue;e.style.left='';e.style.right=nar?'':pc(R);e.style.display='';e.style.borderLeft=''}
 $('cmp').style.width=cmpOn&&!nar?pc(cmpFrac):'';
 const bars=[$('splitBar'),$('splitBar2')],avail=1-R;
 bars.forEach(b=>b.hidden=true);
 if(on){const edges=[0,...bounds.map(b=>b*avail),avail];
  panes.forEach((v,i)=>Object.assign($(v).style,{display:'block',left:pc(edges[i]),right:pc(1-edges[i+1]),borderLeft:i?'1px solid var(--line)':''}));
  bounds.forEach((b,i)=>{bars[i].hidden=false;bars[i].style.left=pc(b*avail)})}
 $('cmpBar').hidden=!(cmpOn&&!nar);$('cmpBar').style.left=pc(1-R);
 for(const b of $('ctabs').querySelectorAll('button[data-v]'))b.classList.toggle('inSplit',on&&panes.includes(b.dataset.v))}

function setPanes(p,show){panes=p.length>1?p:[];bounds=defBounds(panes.length);saveSplit();showView(show||panes[0]||curView);
 for(const id of['fp','sym'])if(typeof fitPZ==='function')fitPZ(id)}

/* dragging a divider: the drawings follow through the ResizeObserver (main.js) */
function dragBar(bar,onMove,save,reset){
 bar.addEventListener('pointerdown',e=>{e.preventDefault();bar.setPointerCapture(e.pointerId);bar.classList.add('drag');document.body.classList.add('resizing');
  const mv=ev=>{const r=document.querySelector('.stage').getBoundingClientRect();onMove((ev.clientX-r.left)/r.width);layoutStage()};
  const up=()=>{bar.releasePointerCapture(e.pointerId);bar.classList.remove('drag');document.body.classList.remove('resizing');bar.removeEventListener('pointermove',mv);bar.removeEventListener('pointerup',up);bar.removeEventListener('pointercancel',up);save()};
  bar.addEventListener('pointermove',mv);bar.addEventListener('pointerup',up);bar.addEventListener('pointercancel',up)});
 bar.addEventListener('dblclick',()=>{reset();layoutStage();save()})}
const availNow=()=>1-(!$('cmp').hidden&&!narrowLayout()?cmpFrac:0);
[$('splitBar'),$('splitBar2')].forEach((bar,i)=>dragBar(bar,x=>{const a=availNow(),lo=i?bounds[0]+.12:.12,hi=i||bounds.length<2?.88:bounds[1]-.12;bounds[i]=clamp(x/a,lo,hi)},saveSplit,()=>{bounds=defBounds(panes.length)}));
dragBar($('cmpBar'),x=>{cmpFrac=clamp(1-x,.2,.75)},()=>lsSet('pp_cmpf',cmpFrac),()=>{cmpFrac=.46});
addEventListener('resize',()=>layoutStage());

/* the right-click menu */
function menuItems(v){const others=SPLIT_VIEWS.filter(x=>x!==v),N=VIEW_NAME;
 if(splitActive(v)){const it=[{t:`Merge: keep ${N[v]} only`,f:()=>setPanes([],v)}];
  if(panes.length===2){const third=SPLIT_VIEWS.find(x=>!panes.includes(x));it.push({t:`Add ${N[third]} pane`,f:()=>setPanes([...panes,third],v)})}
  else it.push({t:`Close the ${N[v]} pane`,f:()=>{const rest=panes.filter(x=>x!==v);setPanes(rest,rest[0])}});
  if(panes.indexOf(v)>0)it.push({t:`Move ${N[v]} to the left`,f:()=>{const p=[...panes],i=p.indexOf(v);[p[i-1],p[i]]=[p[i],p[i-1]];panes=p;saveSplit();layoutStage();sideCtx(curView)}});
  if(panes.indexOf(v)<panes.length-1)it.push({t:`Move ${N[v]} to the right`,f:()=>{const p=[...panes],i=p.indexOf(v);[p[i+1],p[i]]=[p[i],p[i+1]];panes=p;saveSplit();layoutStage();sideCtx(curView)}});
  return it}
 return[...others.map(o=>({t:`Split with ${N[o]}`,f:()=>setPanes([v,o],v)})),{t:'Tile all views',f:()=>setPanes([v,...others],v)}]}
function openViewMenu(v,x,y){const m=$('viewMenu');m.innerHTML='';
 const head=document.createElement('div');head.className='vmhead';head.textContent=VIEW_NAME[v];m.appendChild(head);
 for(const it of menuItems(v)){const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=it.t;b.onclick=()=>{closeViewMenu();it.f()};m.appendChild(b)}
 m.hidden=false;const r=m.getBoundingClientRect();m.style.left=Math.min(x,innerWidth-r.width-6)+'px';m.style.top=Math.min(y,innerHeight-r.height-6)+'px';
 m.querySelector('button').focus()}
function closeViewMenu(){$('viewMenu').hidden=true}
for(const b of $('ctabs').querySelectorAll('button[data-v]')){const v=b.dataset.v;if(!SPLIT_VIEWS.includes(v))continue;
 b.title='Right-click: split or merge views';
 b.addEventListener('contextmenu',e=>{e.preventDefault();openViewMenu(v,e.clientX,e.clientY)});
 b.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();const r=b.getBoundingClientRect();openViewMenu(v,r.left,r.bottom+2)}})}
for(const v of SPLIT_VIEWS)$(v).addEventListener('contextmenu',e=>{if(e.target.closest('input,select,textarea'))return;e.preventDefault();openViewMenu(v,e.clientX,e.clientY)});
document.addEventListener('pointerdown',e=>{if(!$('viewMenu').hidden&&!e.target.closest('#viewMenu'))closeViewMenu()},true);
document.addEventListener('keydown',e=>{if($('viewMenu').hidden)return;if(e.key==='Escape')closeViewMenu();
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const bs=[...$('viewMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);bs[(i+(e.key==='ArrowDown'?1:bs.length-1))%bs.length].focus()}});
addEventListener('blur',closeViewMenu);
