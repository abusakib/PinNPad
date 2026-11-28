// SPDX-License-Identifier: MIT
/* PinNPad Studio: every pad shape a datasheet land pattern can need.
   Native in KiCad and Altium:  rect, roundrect, circle, oval - each with any rotation.
   Polygon pads (KiCad custom pad, Altium pad + copper/mask/paste regions):
     octagon, chamfer (cut corners), trapezoid, ring (annulus, optionally split by gaps), arc (ring sector),
     poly (any outline).
   Every final pad keeps w/h as its axis-aligned bounding box, so silkscreen clearance, courtyard,
   checks and measurements work for all shapes. The real geometry is in:
     rot, pw, ph, rr     native pads (rotation in degrees counter-clockwise, real size, corner ratio)
     poly, ax, ay, asz   polygon pads (absolute outline, anchor point inside the copper, anchor pad size) */

const PAD_SHAPES = ['rect', 'roundrect', 'circle', 'oval', 'octagon', 'chamfer', 'trapezoid', 'ring', 'arc', 'poly'];
const SHAPE_ALIAS = {round: 'circle', circular: 'circle', ball: 'circle', disc: 'circle', square: 'rect', rectangle: 'rect',
  rectangular: 'rect', obround: 'oval', stadium: 'oval', oblong: 'oval', slot: 'oval', rounded: 'roundrect',
  rounded_rect: 'roundrect', roundedrect: 'roundrect', 'rounded-rect': 'roundrect', octagonal: 'octagon', oct: 'octagon',
  chamfered: 'chamfer', chamfered_rect: 'chamfer', annulus: 'ring', annular: 'ring', donut: 'ring', doughnut: 'ring',
  sector: 'arc', ring_segment: 'arc', segment: 'arc', polygon: 'poly', custom: 'poly', outline: 'poly', trapezium: 'trapezoid'};
const POLY_SHAPES = new Set(['octagon', 'chamfer', 'trapezoid', 'ring', 'arc', 'poly']);

function normShape(s) { s = String(s || '').toLowerCase().trim().replace(/\s+/g, '_'); return SHAPE_ALIAS[s] || s }

function padRotPt([x, y], deg) {
  if (!deg) return [x, y];
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}

/* outline of a (rotated) rectangle or stadium, relative to its centre */
function rectPts(w, h, deg) { return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(p => padRotPt(p, deg)) }
function stadiumPts(w, h, deg, n = 24) {
  const r = Math.min(w, h) / 2, ax = w > h ? (w - h) / 2 : 0, ay = h > w ? (h - w) / 2 : 0, P = [];
  for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n, ex = Math.cos(a), ey = Math.sin(a); P.push([r * ex + (ex >= 0 ? ax : -ax), r * ey + (ey >= 0 ? ay : -ay)]) }
  return P.map(p => padRotPt(p, deg));
}

/* corners: tl tr br bl (any combination); default all four */
function chamferPts(w, h, c, corners) {
  const set = new Set(String(corners || 'tl,tr,br,bl').toLowerCase().split(/[\s,;+]+/));
  c = Math.max(0, Math.min(c, Math.min(w, h) / 2 - 1e-4));
  const x = w / 2, y = h / 2, P = [];
  const corner = (key, cx, cy, ax, ay, bx, by) => { if (set.has(key) && c > 0) { P.push([cx + ax * c, cy + ay * c], [cx + bx * c, cy + by * c]) } else P.push([cx, cy]) };
  corner('tl', -x, y, 0, -1, 1, 0);
  corner('tr', x, y, -1, 0, 0, -1);
  corner('br', x, -y, 0, 1, -1, 0);
  corner('bl', -x, -y, 1, 0, 0, 1);
  return P;
}

/* annular sector between radii ri < ro, from angle a0 to a1 (degrees, counter-clockwise); straight gap edges
   of width g/2 cut off each end (gaps are spokes of constant width, as in microphone drawings) */
function sectorPts(ri, ro, a0, a1, cut0 = 0, cut1 = 0) {
  const rad = Math.PI / 180, P = [];
  const o0 = a0 * rad + (cut0 ? Math.asin(Math.min(1, cut0 / ro)) : 0), o1 = a1 * rad - (cut1 ? Math.asin(Math.min(1, cut1 / ro)) : 0);
  const i0 = a0 * rad + (cut0 && ri > 0 ? Math.asin(Math.min(1, cut0 / ri)) : 0), i1 = a1 * rad - (cut1 && ri > 0 ? Math.asin(Math.min(1, cut1 / ri)) : 0);
  const n = Math.max(6, Math.ceil(Math.abs(o1 - o0) / (Math.PI / 24)));
  for (let k = 0; k <= n; k++) { const a = o0 + (o1 - o0) * k / n; P.push([ro * Math.cos(a), ro * Math.sin(a)]) }
  if (ri > 1e-6 && i1 > i0) {
    const m = Math.max(4, Math.ceil(Math.abs(i1 - i0) / (Math.PI / 24)));
    for (let k = m; k >= 0; k--) { const a = i0 + (i1 - i0) * k / m; P.push([ri * Math.cos(a), ri * Math.sin(a)]) }
  } else P.push([0, 0]);
  return P;
}

function pointInPoly(x, y, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distToEdges(x, y, P) {
  let d = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, ay] = P[j], [bx, by] = P[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return d;
}
/* a point well inside the copper and the largest round pad that fits there (the Altium anchor pad) */
function polyAnchor(P, hint) {
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  let best = null;
  const tryPt = (x, y) => { if (pointInPoly(x, y, P)) { const d = distToEdges(x, y, P); if (!best || d > best[2]) best = [x, y, d] } };
  if (hint) tryPt(hint[0], hint[1]);
  tryPt(xs.reduce((a, b) => a + b, 0) / xs.length, ys.reduce((a, b) => a + b, 0) / ys.length);
  const N = 24;
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) tryPt(x1 + (x2 - x1) * i / N, y1 + (y2 - y1) * j / N);
  if (!best) return [P[0][0], P[0][1], 0.05];
  return [best[0], best[1], Math.max(0.05, Math.min(1, best[2] * 2 * 0.9))];
}

/* number from a value that may be missing */
const pnum = (v, d = 0) => { const x = parseFloat(v); return isFinite(x) ? x : d };

/* polygon outlines (relative to the pad position) for a raw pad of a polygon shape; ring gives several */
function rawPolys(p) {
  const shape = normShape(p.shape), w = pnum(p.w), h = pnum(p.h), rot = pnum(p.rot);
  if (shape === 'octagon') { const c = Math.min(w, h) * (1 - 1 / Math.SQRT2); return [{pts: chamferPts(w, h, c).map(q => padRotPt(q, rot))}] }
  if (shape === 'chamfer') { const c = pnum(p.ch ?? p.chamfer, Math.min(w, h) * .25); return [{pts: chamferPts(w, h, c, p.corners).map(q => padRotPt(q, rot))}] }
  if (shape === 'trapezoid') {
    const w2 = pnum(p.w2 ?? p.top, w * .6);   // w = bottom width, w2 = top width
    return [{pts: [[-w / 2, -h / 2], [w / 2, -h / 2], [w2 / 2, h / 2], [-w2 / 2, h / 2]].map(q => padRotPt(q, rot))}];
  }
  if (shape === 'ring' || shape === 'arc') {
    const dout = pnum(p.d_out ?? p.dout ?? p.od, pnum(p.w)), din = pnum(p.d_in ?? p.din ?? p.id, 0), ro = dout / 2, ri = din / 2;
    if (!(ro > ri)) return [];
    if (shape === 'arc') {
      const a0 = pnum(p.a0 ?? p.start, 0), a1 = pnum(p.a1 ?? p.end, a0 + 90);
      const mid = (a0 + a1) / 2 * Math.PI / 180, rm = (ri + ro) / 2;
      return [{pts: sectorPts(ri, ro, a0, a1), hint: [rm * Math.cos(mid), rm * Math.sin(mid)]}];
    }
    const gaps = Math.max(0, Math.round(pnum(p.gaps, 0))), g = pnum(p.gap, 0), start = pnum(p.angle ?? p.gap_angle, 90);
    const n = gaps || 2, out = [];   // a closed ring is made of two halves (one outline cannot have a hole)
    for (let k = 0; k < n; k++) {
      const c0 = start + 360 * k / n, c1 = start + 360 * (k + 1) / n, mid = (c0 + c1) / 2 * Math.PI / 180, rm = (ri + ro) / 2;
      out.push({pts: sectorPts(ri, ro, c0, c1, gaps ? g / 2 : 0, gaps ? g / 2 : 0), hint: [rm * Math.cos(mid), rm * Math.sin(mid)]});
    }
    return out;
  }
  if (shape === 'poly') {
    let pts = p.pts || p.points || p.poly || [];
    if (typeof pts === 'string') pts = pts.split(/;/).map(s => s.split(/[,\s]+/).map(Number)).filter(a => a.length >= 2 && a.every(isFinite));
    pts = (pts || []).map(q => Array.isArray(q) ? [+q[0], +q[1]] : [+q.x, +q.y]).filter(q => isFinite(q[0]) && isFinite(q[1]));
    return pts.length >= 3 ? [{pts: pts.map(q => padRotPt(q, rot))}] : [];
  }
  return [];
}

/* final polygon pads (absolute coordinates) for one raw pad */
function polyPads(p, n, x0, y0, label) {
  return rawPolys(p).map(({pts, hint}) => {
    const A = pts.map(([x, y]) => [Math.round((x + x0) * 1e4) / 1e4, Math.round((y + y0) * 1e4) / 1e4]);
    const xs = A.map(q => q[0]), ys = A.map(q => q[1]), x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
    const [ax, ay, asz] = polyAnchor(A, hint ? [hint[0] + x0, hint[1] + y0] : null);
    return {n, x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: x2 - x1, h: y2 - y1, cust: 1, drill: 0, slot: 0, npth: false, shape: 'poly',
      poly: A, ax, ay, asz, kind: normShape(p.shape), label: label || ''};
  });
}

/* bounding box of a rotated native pad */
function rotatedBox(w, h, deg, shape) {
  const P = (shape === 'circle' || shape === 'oval') ? stadiumPts(w, h, deg, 32) : rectPts(w, h, deg);
  const xs = P.map(q => q[0]), ys = P.map(q => q[1]);
  return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

/* outline of any final pad (absolute), used by the 3D preview and the footprint view */
function padPolygon(p) {
  if (p.poly) return p.poly;
  const w = p.pw || p.w, h = p.ph || p.h, rot = p.rot || 0;
  const P = (p.shape === 'circle' || p.shape === 'oval' || p.npth) ? stadiumPts(w, h, rot) : rectPts(w, h, rot);
  return P.map(([x, y]) => [x + p.x, y + p.y]);
}

/* the pad-list editor: "n x y w h [hole] [shape] [key=value ...]" */
const PAD_KEYS = ['rot', 'r', 'ch', 'corners', 'w2', 'din', 'dout', 'gaps', 'gap', 'angle', 'a0', 'a1', 'pts'];
function padToLine(p) {
  const sizeless = ['ring', 'arc', 'poly'].includes(normShape(p.shape)) && !Number.isFinite(p.w);
  const a = [p.n === '' ? '-' : p.n, p.x, p.y, ...(sizeless ? ['-', '-'] : [Number.isFinite(p.w) ? p.w : '-', Number.isFinite(p.h) ? p.h : '-'])];
  const shape = normShape(p.shape);
  if (p.drill) a.push(p.slot > p.drill ? `${p.drill}x${p.slot}` : p.drill);
  if (p.npth) a.push('npth');
  else if (shape && !(p.drill && !['rect', 'circle', 'oval'].includes(shape))) a.push(shape === 'circle' && !p.drill ? 'round' : shape);
  const kv = {rot: p.rot, r: p.r, ch: p.ch, corners: p.corners, w2: p.w2, din: p.d_in, dout: p.d_out, gaps: p.gaps, gap: p.gap, angle: p.angle, a0: p.a0, a1: p.a1,
    pts: Array.isArray(p.pts) && p.pts.length ? p.pts.map(q => (Array.isArray(q) ? q : [q.x, q.y]).join(',')).join(';') : undefined};
  for (const k of PAD_KEYS) if (kv[k] !== undefined && kv[k] !== '' && !(typeof kv[k] === 'number' && !isFinite(kv[k])) && !(k === 'rot' && !+kv[k])) a.push(`${k}=${kv[k]}`);
  return a.join(' ');
}
function lineToPad(line) {
  const t = line.trim().split(/\s+/);
  if (t.length < 3) return null;
  const [n, x, y] = t, p = {n: n === '-' ? '' : n, x: +x, y: +y, w: NaN, h: NaN, drill: 0, slot: 0, npth: false, shape: ''};
  let pos = [];
  for (const tok of t.slice(3)) {
    const m = tok.match(/^([a-z0-9_]+)=(.*)$/i);
    if (m) {
      const k = m[1].toLowerCase(), v = m[2];
      const map = {din: 'd_in', dout: 'd_out'};
      p[map[k] || k] = k === 'pts' || k === 'corners' ? v : (isFinite(+v) ? +v : v);
    } else pos.push(tok);
  }
  // positional: w h [hole] [shape|npth]
  if (pos.length && (isFinite(+pos[0]) || pos[0] === '-')) { p.w = pos[0] === '-' ? NaN : +pos.shift() ; if (Number.isNaN(p.w) && pos[0] === '-') pos.shift() }
  if (pos.length && (isFinite(+pos[0]) || pos[0] === '-')) { p.h = pos[0] === '-' ? NaN : +pos.shift(); if (Number.isNaN(p.h) && pos[0] === '-') pos.shift() }
  for (const tok of pos) {
    const low = tok.toLowerCase();
    if (low === 'npth') p.npth = true;
    else if (/^\d*\.?\d+(x\d*\.?\d+)?$/i.test(tok)) { const [d, s] = tok.split(/x/i); p.drill = +d || 0; p.slot = +s || 0 }
    else p.shape = normShape(low);
  }
  return isFinite(p.x) && isFinite(p.y) ? p : null;
}

/* the pad list's "Rotate 90° clockwise" button */
function rotatePad90(p) {
  const s = normShape(p.shape), q = {...p, x: Math.round(p.y * 1e3) / 1e3, y: Math.round(-p.x * 1e3) / 1e3};
  if (s === 'ring') q.angle = pnum(p.angle, 90) - 90;
  else if (s === 'arc') { q.a0 = pnum(p.a0, 0) - 90; q.a1 = pnum(p.a1, 90) - 90 }
  else if (s === 'poly') {
    let pts = p.pts || [];
    if (typeof pts === 'string') pts = pts.split(/;/).map(t => t.split(/[,\s]+/).map(Number));
    q.pts = pts.map(a => Array.isArray(a) ? [a[1], -a[0]] : [a.y, -a.x]);
  } else if (POLY_SHAPES.has(s) || pnum(p.rot)) q.rot = pnum(p.rot) - 90;
  else { q.w = p.h; q.h = p.w }
  return q;
}

/* copper gap between two pads in mm (negative = overlap). Boxes for plain pads, real outlines otherwise,
   so a ring around a centre pad is not reported as overlapping it. */
function segCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
function padGap(a, b) {
  if (!a.poly && !b.poly && !a.rot && !b.rot)
    return Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.y - b.y) - (a.h + b.h) / 2);
  // quick reject with the bounding boxes
  const box = Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.y - b.y) - (a.h + b.h) / 2);
  if (box > 1) return box;
  const A = padPolygon(a), B = padPolygon(b);
  if (A.some(p => pointInPoly(p[0], p[1], B)) || B.some(p => pointInPoly(p[0], p[1], A))) return -0.05;
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++)
    if (segCross(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return -0.05;
  return Math.min(Math.min(...A.map(p => distToEdges(p[0], p[1], B))), Math.min(...B.map(p => distToEdges(p[0], p[1], A))));
}
