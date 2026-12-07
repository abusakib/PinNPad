// SPDX-License-Identifier: MIT
var silkMode=(()=>{try{return localStorage.getItem('pp_silk')||'body'}catch(e){return'body'}})();
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
