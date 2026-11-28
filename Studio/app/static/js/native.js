// SPDX-License-Identifier: MIT
/* PinNPad Studio in its own window (pywebview) or in a browser: saving files and opening web links */
const inWindow=()=>!!(window.pywebview&&window.pywebview.api);
/* save a Blob: the native "Save as" dialog in the PinNPad window, a normal download in a browser.
   Returns the saved path (window), true (browser) or null (cancelled). */
async function saveBlob(blob,name){
 if(inWindow()&&window.pywebview.api.save_file){
  const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=no;r.readAsDataURL(blob)});
  return await window.pywebview.api.save_file(name,b64)}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true}
/* links to web pages open in the web browser, not inside the PinNPad window */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a||!inWindow())return;
 const u=a.href;if(/^https?:/i.test(u)&&new URL(u).origin!==location.origin){e.preventDefault();window.pywebview.api.open_external(u)}},true);
document.body.classList.toggle('native',inWindow());
window.addEventListener('pywebviewready',()=>document.body.classList.add('native'));

/* Studio's own question and message boxes (the browser's confirm / alert show the page address in their title) */
function askBox(msg,yes='OK',no='Cancel'){return new Promise(res=>{const d=$('askDlg');$('askMsg').textContent=msg;$('askYes').textContent=yes;
 $('askNo').hidden=!no;$('askNo').textContent=no||'';d.classList.add('on');setTimeout(()=>$('askYes').focus(),30);
 const done=v=>{d.classList.remove('on');$('askYes').onclick=$('askNo').onclick=null;removeEventListener('keydown',key,true);res(v)};
 const key=e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();done(false)}else if(e.key==='Enter'){e.preventDefault();done(true)}};
 addEventListener('keydown',key,true);$('askYes').onclick=()=>done(true);$('askNo').onclick=()=>done(false)})}
const msgBox=msg=>askBox(msg,'OK',null);
