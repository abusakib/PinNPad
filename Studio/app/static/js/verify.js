// SPDX-License-Identifier: MIT
/* PinNPad Studio: compare the footprint with the lead positions the AI read from the datasheet TOP VIEW.
   The AI returns "leads": [{n, x, y}] (lead centres, mm, top view, x right, y up). The package
   family builds the pads from rules (pin 1 top left, counter-clockwise, ...). If a package does
   not follow those rules, or the numbers were read from a bottom view, the two disagree.
   The comparison allows any 90° rotation (PinNPad turns parts to IPC zero orientation) but not
   a mirror image: a mirrored match means one of the two is a bottom view. */

function leadXf(k, m) {   // rotate by k*90° counter-clockwise, after an optional mirror (x -> -x)
  return ([x, y]) => { if (m) x = -x; for (let i = 0; i < k; i++) [x, y] = [-y, x]; return [x, y] };
}

function leadCheck(fp, leads) {
  if (!Array.isArray(leads) || leads.length < 2 || !fp || !fp.pads.length) return null;
  const L = leads.map(q => ({n: String(q.n).trim(), x: +q.x, y: +q.y})).filter(q => q.n && isFinite(q.x) && isFinite(q.y) && !/^(EP|E\.?PAD|PAD|THERMAL|EXPOSED)/i.test(q.n));
  const P = fp.pads.filter(p => !p.npth && !p.ep && String(p.n) !== '').map(p => ({n: String(p.n), x: p.poly ? p.ax : p.x, y: p.poly ? p.ay : p.y, ref: p}));
  if (L.length < 2 || !P.length) return null;
  const padNums = new Set(P.map(p => p.n)), missing = [...new Set(L.map(q => q.n))].filter(n => !padNums.has(n));
  const box = A => { const xs = A.map(a => a[0]), ys = A.map(a => a[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] };
  // pads that the leads talk about (a long part may list only pin 1 and the ends of each side)
  const Ps = P.filter(p => L.some(q => q.n === p.n)), ref = Ps.length >= 2 ? Ps : P, [pcx, pcy] = box(ref.map(p => [p.x, p.y]));
  // smallest pad-to-pad distance: how close a lead must land to "its" pad
  let pmin = Infinity;for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const e = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y); if (e > 1e-6) pmin = Math.min(pmin, e) }
  if (!isFinite(pmin)) pmin = 1;
  const trial = (k, m) => {
    const f = leadXf(k, m), T = L.map(q => f([q.x, q.y])), [lcx, lcy] = box(T);
    const res = L.map((q, i) => { const x = T[i][0] - lcx + pcx, y = T[i][1] - lcy + pcy; let nb = null, d = Infinity;
      for (const p of P) { const e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; nb = p } }
      return {n: q.n, at: nb ? nb.n : '', pad: nb, d, ok: !!nb && nb.n === q.n, x, y} });
    // geometry fits when every lead lands near a pad and no two leads land on the same pad
    const fit = res.every(r => r.d < Math.max(.6 * pmin, .35)) && new Set(res.map(r => r.pad)).size === res.length;
    return {score: res.filter(r => r.ok).length, k, m, res, fit};
  };
  const all = [];for (const m of [0, 1]) for (let k = 0; k < 4; k++) all.push(trial(k, m));
  const rank = (a, b) => (b.score - a.score) || (b.fit - a.fit) || (a.m - b.m);
  const best = all.slice().sort(rank)[0], bestPlain = all.filter(t => !t.m).sort(rank)[0];
  // a full lead list (40 or fewer) must cover every pad number (exposed pads are not leads)
  const leadNums = new Set(L.map(q => q.n)), extra = L.length >= .9 * fp.pads.filter(p => !p.npth && !p.ep && String(p.n) !== '').length ? [...new Set(fp.pads.filter(p => !p.npth && !p.ep && String(p.n) !== '').map(p => String(p.n)))].filter(n => !leadNums.has(n)) : [];
  const ok = bestPlain.score === L.length && !missing.length && !extra.length;
  const out = {ok, extra, total: L.length, score: bestPlain.score, mirrored: !ok && best.m === 1 && best.score > bestPlain.score, missing, wrong: bestPlain.res.filter(r => !r.ok), best};
  // a fix is safe when every pad has exactly one datasheet lead (full list, same count, no special shapes)
  // the leads are taken as the truth (top view, no mirror); geometry must line up one to one
  const geo = all.filter(t => !t.m && t.fit).sort(rank)[0];
  out.fixWith = geo || null;
  out.canFix = !ok && !!geo && L.length === P.length && new Set(L.map(q => q.n)).size === L.length && !fp.pads.some(p => p.poly || p.rot);
  return out;
}

function leadMessages(r) {
  if (!r || r.ok) return [];
  const m = [];
  if (r.missing.length) m.push(`The datasheet top view has lead${r.missing.length > 1 ? 's' : ''} ${r.missing.slice(0, 8).join(', ')}, but the footprint has no pad with ${r.missing.length > 1 ? 'these numbers' : 'this number'}. The package type or pin count is probably wrong.`);
  if (r.extra.length && !r.missing.length) m.push(`The footprint has pad${r.extra.length > 1 ? 's' : ''} ${r.extra.slice(0, 8).join(', ')} that the datasheet top view does not show (${r.total} leads). The pin count or package type is probably wrong.`);
  if (r.mirrored) m.push('The pad numbers are a mirror image of the datasheet top view: one of them was read from a BOTTOM view. Compare pin 1 with the top view drawing.');
  else if (r.wrong.length && r.wrong.length > r.missing.length) {
    const w = r.wrong.filter(x => !r.missing.includes(x.n)).slice(0, 6).map(x => `lead ${x.n} is where pad ${x.at} is`);
    if (w.length) m.push(`The pads do not match the datasheet top view (${r.score} of ${r.total} leads agree): ${w.join('; ')}.`);
  }
  return m;
}

/* renumber the pads like the datasheet top view and switch to a datasheet land pattern */
function fixFromLeads() {
  const r = leadCheck(cur, part.leads);
  if (!r || !r.canFix) return;
  const num = new Map();for (const q of r.fixWith.res) num.set(q.pad.ref, q.n);
  const pads = cur.pads.map(p => ({n: p.npth ? '' : (num.get(p) || String(p.n)), x: rnd(p.x, .0001), y: rnd(p.y, .0001), w: rnd(p.pw || p.w, .0001), h: rnd(p.ph || p.h, .0001),
    drill: p.drill || 0, slot: p.slot || 0, npth: !!p.npth, shape: p.shape === 'circle' ? 'circle' : p.shape === 'oval' ? 'oval' : p.shape === 'roundrect' ? 'roundrect' : 'rect',
    ...(p.mask ? {mask: p.mask} : {}), ...(p.nopaste ? {nopaste: true} : {})}));
  const v = {bx: [cur.bx, cur.bx], by: [cur.by, cur.by], H: +vals.H || 1, ox: 0, oy: 0, smdShape: '', bodyShape: '', pads};
  setFam('custom', null, v, false);
  $('status').textContent = 'Pads renumbered like the datasheet top view. Check pin 1 against the drawing.';
}
