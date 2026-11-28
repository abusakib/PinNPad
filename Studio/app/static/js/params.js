// SPDX-License-Identifier: MIT
/* PinNPad Studio: part parameters you can rename, hide and extend.
   The template (names, hidden standard parameters, your own parameter names) is saved in the user's settings
   and used for every part; the values are saved with each part (spec JSON "extra_params"). */

/* standard parameters: [key in `part`, default name, input id] */
const STD_PARAMS = [['value', 'Value', 'pVal'], ['mfr', 'Manufacturer', 'pMfr'], ['mpn', 'MPN', 'pMpn'],
  ['url', 'Datasheet', 'pUrl'], ['cat', 'Category', 'pCat'], ['pkg', 'Package', ''], ['desc', 'Description', 'pDesc']];
/* KiCad keeps these as its own fields (they cannot be renamed there) */
const KICAD_RESERVED = {value: 'Value', url: 'Datasheet', desc: 'Description'};
const PARAM_SUGGEST = ['Voltage', 'Current', 'Power', 'Tolerance', 'Temperature range', 'Supplier', 'Supplier PN',
  'Manufacturer 2', 'MPN 2', 'Lifecycle', 'RoHS', 'Height', 'Mounting', 'Notes'];

let PT = {rename: {}, hide: [], extra: []};   // parameter template, loaded from /api/status

function setParamTemplate(t) {
  t = t && typeof t === 'object' ? t : {};
  PT = {rename: t.rename && typeof t.rename === 'object' ? t.rename : {}, hide: Array.isArray(t.hide) ? t.hide : [],
    extra: Array.isArray(t.extra) ? t.extra.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim()) : []};
  paramLabels();
  renderExtras();
}
async function saveParamTemplate() {
  try {
    await fetch('/api/settings', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({param_template: PT})});
  } catch (e) {}
}

const stdName = k => (PT.rename[k] || '').trim() || STD_PARAMS.find(s => s[0] === k)[1];
const stdHidden = k => PT.hide.includes(k);
function stdValue(k) {
  if (k === 'value') return part.value || part.name;
  if (k === 'mpn') return part.mpn || part.name;
  if (k === 'pkg') return typeof cur !== 'undefined' && cur ? cur.name : '';
  return part[k] || '';
}
/* every parameter to write: [key, name, value]; key is '' for your own parameters */
function paramList() {
  const out = [];
  for (const [k] of STD_PARAMS) if (!stdHidden(k)) out.push([k, stdName(k), stdValue(k)]);
  const extra = part.extra || {}, names = [...PT.extra];
  for (const n of Object.keys(extra)) if (!names.includes(n)) names.push(n);
  for (const n of names) out.push(['', n, extra[n] || '']);
  return out;
}
/* [name, value] for Altium and the .ppart file */
function params() { return paramList().map(([, n, v]) => [n, v]) }
/* KiCad symbol properties after Reference/Value/Footprint/Datasheet/Description */
function kicadExtraProps() { return paramList().filter(([k]) => !KICAD_RESERVED[k]).map(([, n, v]) => [n, v]) }

/* PART panel: labels follow the template; hidden standard parameters are greyed out */
function paramLabels() {
  for (const [k, def, id] of STD_PARAMS) {
    if (!id || !$(id)) continue;
    const lab = document.querySelector(`label[for="${id}"]`);
    if (lab) {
      if (!lab.dataset.def) lab.dataset.def = lab.textContent;
      const nm = stdName(k);
      lab.textContent = nm === def ? lab.dataset.def : `${nm} (${lab.dataset.def})`;
      lab.classList.toggle('phide', stdHidden(k));
      lab.title = stdHidden(k) ? 'Not written to the library (Parameters…)' : '';
    }
  }
}
function renderExtras() {
  const box = $('pExtra');
  if (!box) return;
  const extra = part.extra || {}, names = [...PT.extra];
  for (const n of Object.keys(extra)) if (!names.includes(n)) names.push(n);
  box.innerHTML = names.map(n => `<div class="xrow"><label>${esc(n)}</label><div class="xin"><input data-xp="${esc(n)}" value="${esc(extra[n] || '')}" autocomplete="off">` +
    (PT.extra.includes(n) ? '' : `<button class="link" data-xdel="${esc(n)}" title="Remove from this part">✕</button>`) + '</div></div>').join('');
}

function paramDlgOpen() {
  const rows = STD_PARAMS.map(([k, def]) => `<tr><td>${def}</td><td><input data-ren="${k}" value="${esc(PT.rename[k] || '')}" placeholder="${def}"></td>` +
    `<td style="text-align:center"><input type="checkbox" data-show="${k}"${stdHidden(k) ? '' : ' checked'}></td><td></td></tr>`).join('') +
    PT.extra.map((n, i) => `<tr><td><i>your parameter</i></td><td><input data-xname="${i}" value="${esc(n)}"></td><td style="text-align:center">✓</td>` +
      `<td><button class="link" data-xrm="${i}" title="Delete this parameter">✕</button></td></tr>`).join('');
  $('paramRows').innerHTML = rows;
  $('paramDlg').hidden = false;
}
function paramDlgRead() {
  const rename = {}, hide = [], extra = [];
  document.querySelectorAll('#paramRows [data-ren]').forEach(i => { const v = i.value.trim(); if (v) rename[i.dataset.ren] = v });
  document.querySelectorAll('#paramRows [data-show]').forEach(c => { if (!c.checked) hide.push(c.dataset.show) });
  document.querySelectorAll('#paramRows [data-xname]').forEach(i => { const v = i.value.trim(); if (v && !extra.includes(v)) extra.push(v) });
  return {rename, hide, extra};
}
/* a new name typed into the add box: add it to the template (every part) */
function addParamName(name) {
  name = String(name || '').trim();
  if (!name) return;
  if (STD_PARAMS.some(([k, def]) => def.toLowerCase() === name.toLowerCase() || stdName(k).toLowerCase() === name.toLowerCase()))
    return msgBox(`"${name}" is already a standard parameter. Rename or show it in Parameters….`);
  if (!PT.extra.includes(name)) { PT.extra.push(name); saveParamTemplate() }
  renderExtras(); showOut();
  const inp = document.querySelector(`#pExtra [data-xp="${CSS.escape(name)}"]`);
  if (inp) inp.focus();
}
/* AI prompt: ask for the values of your own parameters */
function extraParamPrompt() {
  if (!PT.extra.length) return '';
  return '\nEXTRA PARAMETERS: also return "extra_params": {' + PT.extra.map(n => JSON.stringify(n) + ': "..."').join(', ') +
    '} with short values and units taken from the datasheet (for example "75 V", "±20 %"). Leave out a parameter the datasheet does not state; do not guess.';
}
