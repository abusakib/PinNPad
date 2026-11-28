// SPDX-License-Identifier: MIT
/* PinNPad Studio: first-start AI setup (install / sign in to Claude Code or ChatGPT Codex, or skip) */
let aiPoll=null;
async function aiRefresh(){try{const j=await (await fetch('/api/status')).json();
 const st=(id,ok)=>{const e=$(id);e.textContent=ok?'✓ Installed':'Not installed';e.className='aist '+(ok?'ok':'')};
 st('stClaude',j.claude_code);st('stCodex',j.codex);
 if(!j.windows){document.querySelectorAll('[data-ai]').forEach(b=>b.disabled=true);$('aiHint').textContent='Install and sign-in buttons work on Windows. On this system install the tools in a terminal.'}
 return j}catch(e){return null}}
function aiOpen(){$('aiDlg').classList.add('on');aiRefresh();clearInterval(aiPoll);aiPoll=setInterval(aiRefresh,3000)}
async function aiClose(){clearInterval(aiPoll);$('aiDlg').classList.remove('on');
 await fetch('/api/settings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({setup_done:true})});
 const j=await aiRefresh();if(j){if(j.claude_code)$('mode').value='claude_code';else if(j.codex)$('mode').value='codex';else $('mode').value='manual'}
 if(typeof loadStatus==='function')loadStatus()}
