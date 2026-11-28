// SPDX-License-Identifier: MIT
/* Find datasheet: search by part number, download the PDF into Studio's temporary folder, read and extract it.
   A downloaded datasheet stays while you work on the part and is deleted when you move on: another PDF, a new blank
   part, a part opened from the Library, or closing Studio (and at the next start, if Studio was closed abruptly).
   Its link stays in the part's Datasheet URL. */
let dlDoc=null,findRows=[],findLastQ='',findCtl=null,findTok='';
const esc2=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

async function dropDownloaded(quiet){if(!dlDoc)return false;const id=dlDoc.id;dlDoc=null;
 try{await fetch('/api/discard',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id})})}catch(e){}
 if(docId===id&&!quiet){docId=null;ovReset();$('cmpBtn').disabled=true;if(!$('cmp').hidden)cmpToggle(false);$('goAI').disabled=true;$('drawAI')&&($('drawAI').disabled=true);setStep(1,'');
  $('zoneS').textContent='The downloaded datasheet was deleted (its link is in Datasheet URL). Drop a PDF or use Find datasheet.';
}
 return true}
/* opening another PDF: the previous download is no longer needed */
{const _reset=resetForNewPdf;resetForNewPdf=function(){if(dlDoc)dropDownloaded(true);return _reset.apply(this,arguments)}}

function openFind(){$('findDlg').classList.add('on');if(!$('findQ').value||!findRows.length)$('findQ').value=$('pn').value.trim()||$('findQ').value;setTimeout(()=>$('findQ').focus(),50)}
function closeFind(){$('findDlg').classList.remove('on')}
function findBusy(b){for(const id of['findGo','findUrlGo','findQ','findUrl'])$(id).disabled=b;$('findRes').querySelectorAll('button').forEach(x=>x.disabled=b)}

async function doFind(){const q=$('findQ').value.trim();if(q.length<2){$('findNote').textContent='Type a part number.';return}
 findBusy(true);$('findRes').innerHTML='';const t0=performance.now();
 $('findNote').textContent=`Searching for ${q}…`+' (distributors first; the AI on the web only if they don\'t have it)';
 const tick=setInterval(()=>{$('findNote').textContent=`Searching for ${q}… ${Math.round((performance.now()-t0)/1000)} s`},1000);
 findCtl=new AbortController();try{const r=await fetch('/api/search',{method:'POST',signal:findCtl.signal,headers:{'content-type':'application/json'},body:JSON.stringify({q,ai:$('findAI').value})}),j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(j.error||r.status);findRows=j.results||[];findLastQ=q;
  $('findNote').textContent=findRows.length?`${findRows.length} result${findRows.length>1?'s':''} from ${j.source}.`+(j.note?' '+j.note:''):`Nothing found${j.source?` (${j.source})`:''}. Check the part number, or paste a datasheet link below.`;
  $('findRes').innerHTML=findRows.map((x,i)=>`<div class="fr"><div><b>${esc2(x.mpn||q)}</b> · ${esc2(x.manufacturer||'?')}</div>
   <div class="m">${esc2([x.description,x.package].filter(Boolean).join(' · '))}${x.datasheet_url?` · <a href="${esc2(x.datasheet_url)}" target="_blank" rel="noopener">${esc2(new URL(x.datasheet_url).hostname)}</a>`:' · no datasheet link'}</div>
   <div class="acts"><button class="primary" data-i="${i}" ${x.datasheet_url||x.product_url?'':'disabled'}>Download</button></div></div>`).join('');
  $('findRes').querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{const x=findRows[+b.dataset.i];getDatasheet(x.datasheet_url||x.product_url,x)})}
 catch(e){$('findNote').textContent=e.name==='AbortError'||/stopped/.test(e.message)?'Search stopped.':'Search failed: '+e.message}
 finally{clearInterval(tick);findBusy(false);findCtl=null}}

async function getDatasheet(url,row){row=row||{};findBusy(true);$('findNote').textContent='Downloading the datasheet…';findCtl=new AbortController();findTok=Math.random().toString(36).slice(2);
 try{const r=await fetch('/api/fetchpdf',{method:'POST',signal:findCtl.signal,headers:{'content-type':'application/json'},body:JSON.stringify({token:findTok,url,mpn:row.fromLink?'':(row.mpn||$('findQ').value.trim())})}),j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(j.error||r.status);
  resetForNewPdf();[1,2,3,4].forEach(n=>setStep(n,''));
  $('pn').value=row.fromLink?'':($('findQ').value.trim()||$('pn').value);if(row.fromLink){$('pkg').value='';$('findQ').value=''}
  if(row.package&&!/[,/;]| or /i.test(row.package))$('pkg').value=row.package;
  $('zoneT').textContent=j.name;await docReady(j);
  dlDoc={id:j.id,url:j.url,mpn:row.fromLink?'':(row.mpn||'')};part.url=j.url;if(row.manufacturer)part.mfr=row.manufacturer;if(row.mpn)part.mpn=row.mpn;partToUI();
  closeFind();$('dlNote').textContent='';
  if(j.warning)$('zoneS').textContent+=' Note: '+j.warning;
  if($('findAuto').checked&&!$('goAI').disabled)$('goAI').click()}
 catch(e){if(e.name==='AbortError'||/^stopped/.test(e.message)){$('findNote').textContent='Download stopped.';return}$('findNote').innerHTML=`Download failed: ${esc2(e.message)}. <a href="${esc2(url)}" target="_blank" rel="noopener">Open the link</a>, save the PDF and drop it into Studio.`}
 finally{findBusy(false);findCtl=null}}

$('findBtn').onclick=()=>{const q=$('pn').value.trim();openFind();if(q.length>=2&&q.toLowerCase()!==findLastQ.toLowerCase()){$('findQ').value=q;doFind()}};$('findClose').onclick=closeFind;$('findGo').onclick=doFind;
$('findQ').onkeydown=e=>{if(e.key==='Enter')doFind();if(e.key==='Escape')closeFind()};
$('findUrlGo').onclick=()=>{const u=$('findUrl').value.trim();if(!/^https?:\/\//i.test(u)){$('findNote').textContent='Enter a link that starts with https://';return}findRows=[];$('findRes').innerHTML='';getDatasheet(u,{fromLink:true})};
$('findUrl').onkeydown=e=>{if(e.key==='Enter')$('findUrlGo').click()};
$('findDlg').addEventListener('click',e=>{if(e.target===$('findDlg'))closeFind()});
/* Enter in the Part field: search for that part number (the last results again if it was just searched) */
$('pn').addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();const q=$('pn').value.trim();if(q.length<2)return;
 $('findDlg').classList.add('on');$('findQ').value=q;if(q.toLowerCase()===findLastQ.toLowerCase()&&findRows.length){$('findQ').focus();return}doFind()});

/* moving on to another part: a new blank part or a part opened from the Library */
{const _blank=blankPart;blankPart=function(){if(dlDoc)dropDownloaded(false);return _blank.apply(this,arguments)};$('newPart').onclick=()=>blankPart()}
{const _lib=libOpen;libOpen=function(){if(dlDoc)dropDownloaded(false);return _lib.apply(this,arguments)}}
/* closing Studio */
addEventListener('pagehide',()=>{if(dlDoc)try{navigator.sendBeacon('/api/discard',new Blob([JSON.stringify({id:dlDoc.id})],{type:'application/json'}))}catch(e){}});

/* clicking the PinNPad logo starts over: an empty window, as after starting Studio */
async function startOver(){if(!document.body.classList.contains('nopart')&&!await askBox('Start over with an empty window? The current part is kept only if you saved it.','Start over'))return;
 const go=()=>location.reload();if(dlDoc){const id=dlDoc.id;dlDoc=null;fetch('/api/discard',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id})}).finally(go)}else go()}
$('brand').onclick=startOver;$('brand').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();startOver()}};
/* the search window's Clear button: an empty search */
function findStop(){if(!findCtl)return false;findCtl.abort();fetch('/api/search/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:findTok})}).catch(()=>{});findCtl=null;findBusy(false);return true}
function findClear(){const was=findStop();$('findQ').value='';findRows=[];findLastQ='';$('findRes').innerHTML='';$('findNote').textContent=was?'Stopped.':FIND_NOTE;$('findQ').focus()}
const FIND_NOTE=$('findNote').textContent;$('findClear').onclick=findClear;
$('findUrlClear').onclick=()=>{const was=findStop();$('findUrl').value='';if(was)$('findNote').textContent='Stopped.';$('findUrl').focus()};
