// SPDX-License-Identifier: MIT
/* PinNPad Studio: IC symbol drawn like the datasheet's own drawing (functional block diagram).
   The AI returns part.drawing = {w, h, pins:[{n, side, at}], graphics:[...]} in percent of the box
   width (x from the left edge, y from the top edge, y down, as on the page). Studio scales it so the
   closest pins are 100 mil apart, puts every pin on the 100-mil grid, and bends the inside graphics
   with the same mapping so wires still end at their pins. */

/* piecewise-linear map through control points [[from, to], ...] */
function warp1(cp) {
  const P = [...new Map(cp.map(([a, b]) => [Math.round(a * 1e6), [a, b]])).values()].sort((p, q) => p[0] - q[0]);
  return v => {
    if (P.length < 2) return P.length ? v - P[0][0] + P[0][1] : v;
    let i = 1; while (i < P.length - 1 && v > P[i][0]) i++;
    const [a0, b0] = P[i - 1], [a1, b1] = P[i], t = a1 === a0 ? 0 : (v - a0) / (a1 - a0);
    return b0 + t * (b1 - b0);
  };
}

/* place a sorted list of raw positions on the 100 grid, keeping order and at least 100 apart */
function snapRow(raw, lo, hi, dirUp, u = 100, gs = 50) {
  // positions on a 50-mil grid (closer to the datasheet, still a standard EDA grid), at least u apart
  const out = []; let last = null;
  for (const v of raw) {
    let s = Math.round(v / gs) * gs;
    if (last !== null) s = dirUp ? Math.min(s, last - u) : Math.max(s, last + u);
    out.push(s); last = s;
  }
  return out;
}

/* small parts inside block diagrams. The AI may write {"sym":"res","at":[x,y],"size":s,"rot":90} instead
   of drawing every line; shapes are in a unit box (-0.5..0.5, y down as on the page), scaled by size and
   turned by rot (degrees, clockwise on the page). */
const SYMSHAPES = {
  res: [[[0, -.5], [0, -.35], [.14, -.3], [-.14, -.2], [.14, -.1], [-.14, 0], [.14, .1], [-.14, .2], [.14, .3], [0, .35], [0, .5]]],
  cap: [[[0, -.5], [0, -.08]], [[-.3, -.08], [.3, -.08]], [[-.3, .08], [.3, .08]], [[0, .08], [0, .5]]],
  ind: [[[0, -.5], [0, -.4], ...[0, 1, 2, 3].flatMap(k => Array.from({length: 7}, (_, i) => { const a = Math.PI * (i / 6 - .5), c = -.3 + k * .2; return [.1 * Math.cos(a), c + .1 * Math.sin(a)] })), [0, .5]]],
  diode: [[[0, -.5], [0, -.2]], [[-.25, -.2], [.25, -.2], [0, .2], [-.25, -.2]], [[-.25, .2], [.25, .2]], [[0, .2], [0, .5]]],
  zener: [[[0, -.5], [0, -.2]], [[-.25, -.2], [.25, -.2], [0, .2], [-.25, -.2]], [[-.32, .28], [-.25, .2], [.25, .2], [.32, .12]], [[0, .2], [0, .5]]],
  led: [{lens: [[-.25, -.2], [.25, -.2], [0, .2]]}, [[0, -.5], [0, -.2]], [[-.25, -.2], [.25, -.2], [0, .2], [-.25, -.2]], [[-.25, .2], [.25, .2]], [[0, .2], [0, .5]],
    [[.3, -.02], [.44, -.16]], {f: [[.5, -.22], [.37, -.17], [.45, -.09]]}, [[.3, .13], [.44, -.01]], {f: [[.5, -.07], [.37, -.02], [.45, .06]]}],
  gnd: [[[0, -.5], [0, 0]], [[-.4, 0], [.4, 0]], [[-.25, .15], [.25, .15]], [[-.1, .3], [.1, .3]]],
  gndarrow: [[[0, -.5], [0, 0]], {f: [[-.3, 0], [.3, 0], [0, .4]]}],
  nmos: [[[-.5, 0], [-.22, 0]], [[-.22, -.3], [-.22, .3]], [[-.12, -.35], [-.12, -.15]], [[-.12, -.1], [-.12, .1]], [[-.12, .15], [-.12, .35]],
    [[-.12, -.25], [.2, -.25], [.2, -.5]], [[-.12, .25], [.2, .25], [.2, .5]], [[-.12, 0], [.2, 0], [.2, .25]], {f: [[-.12, 0], [.02, -.06], [.02, .06]]}],
  pmos: [[[-.5, 0], [-.22, 0]], [[-.22, -.3], [-.22, .3]], [[-.12, -.35], [-.12, -.15]], [[-.12, -.1], [-.12, .1]], [[-.12, .15], [-.12, .35]],
    [[-.12, -.25], [.2, -.25], [.2, -.5]], [[-.12, .25], [.2, .25], [.2, .5]], [[-.12, 0], [.2, 0], [.2, -.25]], {f: [[.12, 0], [-.02, -.06], [-.02, .06]]}],
  npn: [[[-.5, 0], [-.15, 0]], [[-.15, -.3], [-.15, .3]], [[-.15, -.12], [.2, -.4], [.2, -.5]], [[-.15, .12], [.2, .4], [.2, .5]], {f: [[.2, .4], [.06, .38], [.13, .27]]}],
  pnp: [[[-.5, 0], [-.15, 0]], [[-.15, -.3], [-.15, .3]], [[-.15, -.12], [.2, -.4], [.2, -.5]], [[-.15, .12], [.2, .4], [.2, .5]], {f: [[-.15, .12], [0, .1], [-.06, .22]]}],
  amp: [[[-.5, -.5], [-.5, .5], [.5, 0], [-.5, -.5]]],
  opamp: [[[-.5, -.5], [-.5, .5], [.5, 0], [-.5, -.5]], [[-.44, -.25], [-.24, -.25]], [[-.44, .25], [-.24, .25]], [[-.34, .15], [-.34, .35]]],
  comparator: [[[-.5, -.5], [-.5, .5], [.5, 0], [-.5, -.5]], [[-.44, -.25], [-.24, -.25]], [[-.44, .25], [-.24, .25]], [[-.34, .15], [-.34, .35]]],
  arrow: [[[-.5, 0], [.2, 0]], {f: [[.5, 0], [.2, -.13], [.2, .13]]}],
  arrowhead: [{f: [[.5, 0], [.05, -.2], [.05, .2]]}],
  switch: [[[-.5, 0], [-.2, 0]], [[-.2, 0], [.2, -.25]], [[.2, 0], [.5, 0]]],
  battery: [[[0, -.5], [0, -.1]], [[-.3, -.1], [.3, -.1]], [[-.15, .05], [.15, .05]], [[0, .05], [0, .5]]],
  motor: [{c: [0, 0, .45]}],
  vsrc: [{c: [0, 0, .4]}, [[0, -.5], [0, -.4]], [[0, .4], [0, .5]], [[-.08, -.18], [.08, -.18]], [[0, -.26], [0, -.1]], [[-.08, .18], [.08, .18]]],
  isrc: [{c: [0, 0, .4]}, [[0, -.5], [0, -.4]], [[0, .4], [0, .5]], [[0, .25], [0, -.2]], {f: [[0, -.28], [-.08, -.14], [.08, -.14]]}],
};
// logic gates, pointing right, height 1: built per item (number of inputs, inverted inputs)
const arcPts = (cx, cy, r, a0, a1, n = 14) => Array.from({length: n + 1}, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] });
const quad = (p0, c, p1, n = 12) => Array.from({length: n + 1}, (_, i) => { const t = i / n, m = 1 - t; return [m * m * p0[0] + 2 * m * t * c[0] + t * t * p1[0], m * m * p0[1] + 2 * m * t * c[1] + t * t * p1[1]] });
function gateShape(kind, nIn, inv) {
  const k = kind.replace(/^n(?=and|or)|^x?n(?=or)/, ''), neg = /^(nand|nor|xnor|not|inv|inverter)$/.test(kind), out = [];
  const ys = Array.from({length: nIn}, (_, i) => nIn === 1 ? 0 : -.3 + .6 * i / (nIn - 1));
  let xin = -.32, tip = neg ? .38 : .5;   // x of the input edge, x of the output tip
  if (k === 'and') { const r = .32; out.push([[-.32, -.4], [0, -.4], ...arcPts(0, 0, .4, -90, 90).slice(1), [-.32, .4], [-.32, -.4]]); tip = neg ? .4 : .4 }
  else if (k === 'or' || k === 'xor') {
    const back = quad([-.36, -.4], [-.2, 0], [-.36, .4]);
    out.push([...back, ...quad([-.36, .4], [.12, .4], [.4, 0]).slice(1), ...quad([.4, 0], [.12, -.4], [-.36, -.4]).slice(1)]);
    if (k === 'xor') out.push(quad([-.46, -.4], [-.3, 0], [-.46, .4]));
    xin = -.26; tip = .4;
  } else { out.push([[-.32, -.4], [-.32, .4], [.36, 0], [-.32, -.4]]); xin = -.32; tip = .36 }   // buffer / not
  if (neg) { out.push({c: [tip + .07, 0, .07]}); tip += .14 }
  out.push([[tip, 0], [.5, 0]]);
  ys.forEach((y, i) => { const bub = (inv || []).includes(i); if (bub) out.push({c: [xin - .07, y, .07]}); out.push([[-.5, y], [bub ? xin - .14 : xin, y]]) });
  return out;
}
SYMSHAPES.mosfet = SYMSHAPES.nmos; SYMSHAPES.resistor = SYMSHAPES.res; SYMSHAPES.capacitor = SYMSHAPES.cap; SYMSHAPES.inductor = SYMSHAPES.ind; SYMSHAPES.ground = SYMSHAPES.gnd;
SYMSHAPES.buffer = SYMSHAPES.amp; SYMSHAPES.driver = SYMSHAPES.amp;
// more parts found in block diagrams (unit box, y down, leads up/down or left/right as noted)
const DI = [[0, -.5], [0, -.2]], DT = [[-.25, -.2], [.25, -.2], [0, .2], [-.25, -.2]], DO = [[0, .2], [0, .5]];
const sine = (cx, cy, w, h) => Array.from({length: 17}, (_, i) => [cx - w / 2 + w * i / 16, cy - h / 2 * Math.sin(2 * Math.PI * i / 16)]);
Object.assign(SYMSHAPES, {
  schottky: [DI, DT, [[-.32, .12], [-.32, .2], [.25, .2], [.25, .28]], DO],
  photodiode: [DI, DT, [[-.25, .2], [.25, .2]], DO, [[.5, -.35], [.3, -.15]], {f: [[.3, -.15], [.32, -.25], [.4, -.17]]}, [[.5, -.15], [.3, .05]], {f: [[.3, .05], [.32, -.05], [.4, .03]]}],
  tvs: [[[0, -.5], [0, -.42]], [[-.22, -.42], [.22, -.42], [0, 0], [-.22, -.42]], [[-.22, .42], [.22, .42], [0, 0], [-.22, .42]], [[-.3, .08], [-.22, 0], [.22, 0], [.3, -.08]], [[0, .42], [0, .5]]],
  cappol: [[[0, -.5], [0, -.08]], [[-.3, -.08], [.3, -.08]], arcPts(0, .55, .5, -127, -53, 12), [[0, .05], [0, .5]], [[-.34, -.3], [-.18, -.3]], [[-.26, -.38], [-.26, -.22]]],
  pot: [[[0, -.5], [0, -.35], [.14, -.3], [-.14, -.2], [.14, -.1], [-.14, 0], [.14, .1], [-.14, .2], [.14, .3], [0, .35], [0, .5]], [[.5, 0], [.2, 0]], {f: [[.16, 0], [.3, -.07], [.3, .07]]}],
  varres: [[[0, -.5], [0, -.35], [.14, -.3], [-.14, -.2], [.14, -.1], [-.14, 0], [.14, .1], [-.14, .2], [.14, .3], [0, .35], [0, .5]], [[-.3, .3], [.25, -.25]], {f: [[.3, -.3], [.14, -.24], [.24, -.14]]}],
  thermistor: [[[0, -.5], [0, -.35]], [[-.12, -.35], [.12, -.35], [.12, .35], [-.12, .35], [-.12, -.35]], [[0, .35], [0, .5]], [[-.28, .32], [-.28, .2], [.28, -.3]]],
  fuse: [[[0, -.5], [0, -.3]], [[-.12, -.3], [.12, -.3], [.12, .3], [-.12, .3], [-.12, -.3]], [[0, -.3], [0, .3]], [[0, .3], [0, .5]]],
  crystal: [[[0, -.5], [0, -.2]], [[-.3, -.2], [.3, -.2]], [[-.2, -.12], [.2, -.12], [.2, .12], [-.2, .12], [-.2, -.12]], [[-.3, .2], [.3, .2]], [[0, .2], [0, .5]]],
  transformer: [...[-1, 1].map(sd => [[sd * .35, -.5], [sd * .35, -.4], ...[0, 1, 2, 3].flatMap(k => Array.from({length: 7}, (_, i) => { const a = Math.PI * (i / 6 - .5), c = -.3 + k * .2; return [sd * (.35 - .1 * Math.cos(a)), c + .1 * Math.sin(a)] })), [sd * .35, .5]]), [[-.06, -.4], [-.06, .4]], [[.06, -.4], [.06, .4]]],
  antenna: [[[0, .5], [0, -.3]], [[-.3, -.5], [0, -.2], [.3, -.5]], [[0, -.5], [0, -.2]]],
  earth: [[[0, -.5], [0, 0]], [[-.4, 0], [.4, 0]], [[-.4, 0], [-.55, .2]], [[-.13, 0], [-.28, .2]], [[.14, 0], [-.01, .2]], [[.4, 0], [.25, .2]]],
  vcc: [[[0, .5], [0, 0]], [[-.35, 0], [.35, 0]]],
  supplyarrow: [[[0, .5], [0, -.1]], {f: [[0, -.5], [-.18, -.1], [.18, -.1]]}],
  nc: [[[-.3, -.3], [.3, .3]], [[-.3, .3], [.3, -.3]]],
  osc: [{c: [0, 0, .4]}, [[0, -.5], [0, -.4]], [[0, .4], [0, .5]], sine(0, 0, .5, .3)],
  schmitt: [[[-.5, 0], [-.32, 0]], [[-.32, -.4], [-.32, .4], [.36, 0], [-.32, -.4]], [[.36, 0], [.5, 0]], [[-.2, .1], [-.04, .1], [-.04, -.1]], [[-.12, .1], [-.12, -.1], [.04, -.1]]],
  tristate: [[[-.5, 0], [-.32, 0]], [[-.32, -.4], [-.32, .4], [.36, 0], [-.32, -.4]], [[.36, 0], [.5, 0]], [[0, -.5], [0, -.2]]],
  jfetn: [[[-.5, .15], [-.15, .15]], [[-.15, -.35], [-.15, .35]], [[-.15, -.25], [.2, -.25], [.2, -.5]], [[-.15, .25], [.2, .25], [.2, .5]], {f: [[-.15, .15], [-.3, .08], [-.3, .22]]}],
  jfetp: [[[-.5, .15], [-.15, .15]], [[-.15, -.35], [-.15, .35]], [[-.15, -.25], [.2, -.25], [.2, -.5]], [[-.15, .25], [.2, .25], [.2, .5]], {f: [[-.45, .15], [-.3, .08], [-.3, .22]]}],
  igbt: [[[-.5, 0], [-.25, 0]], [[-.25, -.3], [-.25, .3]], [[-.15, -.3], [-.15, .3]], [[-.15, -.12], [.2, -.4], [.2, -.5]], [[-.15, .12], [.2, .4], [.2, .5]], {f: [[.2, .4], [.06, .38], [.13, .27]]}],
  adc: [[[-.5, -.4], [.2, -.4], [.5, 0], [.2, .4], [-.5, .4], [-.5, -.4]], {t: [-.05, 0, .28, 'ADC']}],
  dac: [[[-.5, 0], [-.2, -.4], [.5, -.4], [.5, .4], [-.2, .4], [-.5, 0]], {t: [.1, 0, .28, 'DAC']}],
  dff: [[[-.4, -.5], [.4, -.5], [.4, .5], [-.4, .5], [-.4, -.5]], [[-.4, .18], [-.28, .25], [-.4, .32]], {t: [-.27, -.25, .2, 'D']}, {t: [.27, -.25, .2, 'Q']}, {t: [.25, .25, .17, '/Q']}],
  latch: [[[-.4, -.5], [.4, -.5], [.4, .5], [-.4, .5], [-.4, -.5]], {t: [-.28, -.25, .2, 'D']}, {t: [.28, -.25, .2, 'Q']}, {t: [-.28, .25, .2, 'EN']}],
  speaker: [[[-.3, -.15], [-.1, -.15], [-.1, .15], [-.3, .15], [-.3, -.15]], [[-.1, -.15], [.2, -.4], [.2, .4], [-.1, .15]]],
  coil: [[[-.5, 0], [-.4, 0], ...[0, 1, 2, 3].flatMap(k => Array.from({length: 7}, (_, i) => { const a = Math.PI * (1 - i / 6), c = -.3 + k * .2; return [c + .1 * Math.cos(a), -.1 * Math.sin(a)] })), [.5, 0]]],
  bidirarrow: [[[-.2, 0], [.2, 0]], {f: [[.5, 0], [.2, -.13], [.2, .13]]}, {f: [[-.5, 0], [-.2, -.13], [-.2, .13]]}],
});
SYMSHAPES.tvs_bi = SYMSHAPES.tvs; SYMSHAPES.fet = SYMSHAPES.nmos; SYMSHAPES.xtal = SYMSHAPES.crystal; SYMSHAPES.chassis = SYMSHAPES.earth; SYMSHAPES.ff = SYMSHAPES.dff;
// a multiplexer: trapezoid with "inputs" on the left
function muxShape(n) { const ys = Array.from({length: n}, (_, i) => n === 1 ? 0 : -.36 + .72 * i / (n - 1)); return [[[-.25, -.5], [.25, -.3], [.25, .3], [-.25, .5], [-.25, -.5]], [[.25, 0], [.5, 0]], ...ys.map(y => [[-.5, y], [-.25, y]]), [[0, .5], [0, .4]]] }

function expandSyms(list) {
  const out = [];
  for (const e0 of list || []) {
    let e = e0;
    // {"arc":[cx,cy,r,a0,a1]}: a circle arc in page coordinates (degrees, clockwise from +x on the page)
    if (e && Array.isArray(e.arc) && e.arc.length === 5 && e.arc.every(v => isFinite(+v))) { const [cx, cy, r, a0, a1] = e.arc.map(Number); out.push({line: arcPts(cx, cy, r, a0, a1, 24)}); continue }
    // "dash":true: a dashed line, cut into short pieces (every EDA tool shows it)
    if (e && e.dash && Array.isArray(e.line) && e.line.length >= 2) {
      const pts = e.line.map(q => [+q[0], +q[1]]), D = +e.dash > 0 && e.dash !== true ? +e.dash : 1.2;
      for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.floor(L / D));
        for (let k = 0; k < n; k += 2) { const t0 = k / n, t1 = Math.min(1, (k + 1) / n); out.push({line: [[x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0], [x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1]]}) } }
      continue;
    }
    if (!e || typeof e !== 'object' || !e.sym) { out.push(e); continue }
    const kind = String(e.sym).toLowerCase(), at = e.at;
    const sh = /^(and|nand|or|nor|xor|xnor|not|inv|inverter|buf|buffer_gate)$/.test(kind)
      ? gateShape(kind === 'buf' || kind === 'buffer_gate' ? 'buf' : kind, Math.max(1, Math.min(8, Math.round(+e.inputs || (/^(not|inv|inverter|buf|buffer_gate)$/.test(kind) ? 1 : 2)))), Array.isArray(e.inv) ? e.inv.map(Number) : [])
      : kind === 'mux' || kind === 'demux' ? muxShape(Math.max(2, Math.min(16, Math.round(+e.inputs || 2))))
      : SYMSHAPES[kind];
    if (!sh || !Array.isArray(at) || !isFinite(+at[0]) || !isFinite(+at[1])) continue;
    const z = +e.size > 0 ? +e.size : 4, r = ((+e.rot || 0) % 360 + 360) % 360 * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), mx = e.mirror ? -1 : 1;
    const tf = ([x, y]) => { x *= mx; return [+at[0] + z * (x * c - y * sn), +at[1] + z * (x * sn + y * c)] };
    // anchor = the end of the first lead (e.g. the top of a resistor): that end stays on its wire
    const f0 = Array.isArray(sh[0]) ? sh[0][0] : [0, 0], rigid = tf(f0);
    for (const part_ of sh) {
      if (Array.isArray(part_)) out.push({line: part_.map(tf), rigid});
      else if (part_.f) out.push({poly: part_.f.map(tf), fill: true, rigid});
      else if (part_.lens) { if (e.color) out.push({poly: part_.lens.map(tf), fill: ledHex(e.color), rigid}) }
      else if (part_.c) out.push({circle: [...tf([part_.c[0], part_.c[1]]), part_.c[2] * z], fill: false, rigid});
      else if (part_.t) out.push({text: part_.t[3], at: tf([part_.t[0], part_.t[1]]), size: part_.t[2] * z, rigid});
    }
    // a MOSFET with its body diode beside it (drain at the top, source at the bottom)
    if (/mos/.test(String(e.sym).toLowerCase()) && e.diode) for (const q of [[[.2, -.4], [.42, -.4], [.42, -.1]], [[.42, .1], [.42, .4], [.2, .4]], [[.32, -.1], [.52, -.1]]]) out.push({line: q.map(tf), rigid});
    if (/mos/.test(String(e.sym).toLowerCase()) && e.diode) out.push({poly: [[.32, .1], [.52, .1], [.42, -.1]].map(tf), fill: true, rigid});
    if (typeof e.label === 'string' && e.label) out.push({text: e.label, at: tf([.75, 0]), size: z * .3, rigid});
  }
  return out;
}

/* LED colours: the fill inside the LED triangle (symbol) and the lens (3D) */
const LED_COLORS = {red: '#E5322D', green: '#2DB34A', blue: '#2F6FE0', yellow: '#F2D21B', orange: '#F38B1F', amber: '#FFB300', white: '#FFFFFF',
  'warm white': '#FFF1CF', 'cool white': '#EEF5FF', pink: '#F06BA8', purple: '#8E44D0', uv: '#7A3FD6', ir: '#7A1F1F', 'yellow-green': '#A6D12A', cyan: '#22C3D6'};
function ledHex(c) { const k = String(c || '').trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(k)) return k.toUpperCase();
  return LED_COLORS[k] || LED_COLORS[k.replace(/^(super|hyper|ultra|bright|deep|true|pure)\s+/, '')] || LED_COLORS[(k.match(/red|green|blue|yellow|orange|amber|white|pink|purple|uv|ir|cyan/) || [])[0]] || null }

function drawingOk(d) {
  return d && Array.isArray(d.pins) && d.pins.length >= 2 && d.pins.every(p => /^[LRTB]$/.test(p.side) && isFinite(+p.at)) && +d.w > 0 && +d.h > 0;
}

/* g: layout object; ps: pin list; gfx: draw the inside graphics too */
/* ---- clean-up of the AI's drawing, so small measuring errors never show (works on any datasheet) ----
   page coordinates (percent of the box width, y down) */
const near = (a, b, t) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= t;
function projSeg(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; if (!l2) return [a, Math.hypot(p[0] - a[0], p[1] - a[1])];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)), q = [a[0] + t * dx, a[1] + t * dy]; return [q, Math.hypot(p[0] - q[0], p[1] - q[1])] }

/* separate arrowheads (an "arrow"/"arrowhead" part or a small filled triangle) next to a wire end become
   that wire's own arrow, so the head always sits on the wire */
function tidyArrows(list) {
  const L = list.map(e => e && typeof e === 'object' ? {...e} : e), lines = L.filter(e => e && Array.isArray(e.line) && e.line.length >= 2 && e.line.every(q => Array.isArray(q) && isFinite(+q[0]) && isFinite(+q[1])));
  const drop = new Set();
  const attach = (pt, tol, src, tip) => {
    let best = null, bd = tol;
    for (const e of lines) for (const w of ['start', 'end']) { const q = w === 'end' ? e.line[e.line.length - 1] : e.line[0], dd = Math.hypot(+q[0] - pt[0], +q[1] - pt[1]); if (dd < bd) { bd = dd; best = [e, w] } }
    if (!best) return false;
    const [e, w] = best; e.line = e.line.map(q => [+q[0], +q[1]]); if (w === 'end') e.line[e.line.length - 1] = tip; else e.line[0] = tip;
    e.arrow = e.arrow && e.arrow !== w ? 'both' : w; drop.add(src); return true;
  };
  for (const e of L) {
    if (!e || typeof e !== 'object') continue;
    const k = String(e.sym || '').toLowerCase();
    if ((k === 'arrow' || k === 'arrowhead') && Array.isArray(e.at)) {
      const z = +e.size > 0 ? +e.size : 4, r = ((+e.rot || 0) % 360) * Math.PI / 180, tip = [+e.at[0] + z * .5 * Math.cos(r), +e.at[1] + z * .5 * Math.sin(r)];
      const base = [+e.at[0] - z * .5 * Math.cos(r), +e.at[1] - z * .5 * Math.sin(r)];
      // a wire ending at the arrow's tail or near its tip takes the arrow (tip = arrow's tip)
      // a wire ending at the arrow's tip or tail takes the arrow; its end moves to the tip
      if (!attach(tip, z * .7, e, tip)) attach(base, z * .7, e, tip);
    } else if (Array.isArray(e.poly) && e.fill && e.poly.length === 3) {
      const P = e.poly.map(q => [+q[0], +q[1]]), c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];
      const size = Math.max(...P.map(q => Math.hypot(q[0] - c[0], q[1] - c[1])));
      if (size > 2.5) continue;   // a real triangle (diode, amplifier), not an arrowhead
      // an arrowhead is a slim triangle: the tip is the corner opposite the clearly shortest side (the base);
      // near-equilateral triangles (diode symbols, small markers) are left alone
      const sd = [0, 1, 2].map(i => Math.hypot(P[(i + 1) % 3][0] - P[(i + 2) % 3][0], P[(i + 1) % 3][1] - P[(i + 2) % 3][1]));
      const ib = sd.indexOf(Math.min(...sd)); if (sd[ib] > .8 * Math.max(...sd)) continue;
      const tip = P[ib], bm = [(P[(ib + 1) % 3][0] + P[(ib + 2) % 3][0]) / 2, (P[(ib + 1) % 3][1] + P[(ib + 2) % 3][1]) / 2], hl = Math.hypot(tip[0] - bm[0], tip[1] - bm[1]);
      // a wire end at the base, running in the direction of the tip
      let best = null, bd = Math.max(.4, hl * .5);
      for (const ln of lines) for (const w of ['start', 'end']) { const q = w === 'end' ? ln.line[ln.line.length - 1] : ln.line[0], dd = Math.hypot(+q[0] - bm[0], +q[1] - bm[1]); if (dd < bd) { bd = dd; best = [ln, w, [+q[0], +q[1]]] } }
      if (!best) continue;
      const [ln, w, q] = best, prev = w === 'end' ? ln.line[ln.line.length - 2] : ln.line[1], v1 = [q[0] - +prev[0], q[1] - +prev[1]], v2 = [tip[0] - bm[0], tip[1] - bm[1]];
      const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1);
      if (cos < .9) continue;
      if (!drop.has(e)) { ln.line = ln.line.map(x => [+x[0], +x[1]]); if (w === 'end') ln.line[ln.line.length - 1] = tip; else ln.line[0] = tip; ln.arrow = ln.arrow && ln.arrow !== w ? 'both' : w; drop.add(e) }
    }
  }
  return L.filter(e => !drop.has(e));
}

/* straighten wires that are almost horizontal / vertical, and join wire ends that almost meet a pin,
   another wire, a junction dot or a part's lead */
function tidyDrawing(items, W, H, dp) {
  const tolS = .45, tolJ = .8;
  const lines = items.filter(e => e && !e.rigid && Array.isArray(e.line) && e.line.length >= 2 && e.line.every(q => isFinite(+q[0]) && isFinite(+q[1])));
  const straighten = L => { for (let i = 1; i < L.length; i++) { const dx = L[i][0] - L[i - 1][0], dy = L[i][1] - L[i - 1][1];
    if (Math.abs(dy) < tolS && Math.abs(dx) > 3 * Math.abs(dy)) L[i][1] = L[i - 1][1]; else if (Math.abs(dx) < tolS && Math.abs(dy) > 3 * Math.abs(dx)) L[i][0] = L[i - 1][0] } };
  for (const e of lines) { e.line = e.line.map(q => [+q[0], +q[1]]); straighten(e.line) }
  // points a wire end may join: pins on the box edge, leads of parts, junction dots, other wires' corners
  const pts = [];
  for (const p of dp) pts.push({p: p.side === 'L' ? [0, p.at] : p.side === 'R' ? [W, p.at] : p.side === 'T' ? [p.at, 0] : [p.at, H]});
  for (const e of items) {
    if (!e) continue;
    if (e.rigid && Array.isArray(e.line) && e.line.length >= 2) for (const q of [e.line[0], e.line[e.line.length - 1]]) pts.push({p: [+q[0], +q[1]]});
    if (!e.rigid && Array.isArray(e.circle) && e.fill) pts.push({p: [+e.circle[0], +e.circle[1]]});
  }
  for (const e of lines) for (const q of e.line) pts.push({p: q, own: e});
  for (const e of lines) for (const end of [0, e.line.length - 1]) {
    const q = e.line[end]; let best = null, bd = tolJ;
    for (const t of pts) { if (t.own === e) continue; const dd = Math.hypot(t.p[0] - q[0], t.p[1] - q[1]); if (dd > 1e-9 && dd < bd) { bd = dd; best = t.p } }
    if (!best) for (const o of lines) { if (o === e) continue; for (let i = 1; i < o.line.length; i++) { const [pr, dd] = projSeg(q, o.line[i - 1], o.line[i]); if (dd > 1e-9 && dd < bd * .7) { bd = dd; best = pr } } }
    if (!best) continue;
    const nb = e.line[end === 0 ? 1 : e.line.length - 2], wasH = Math.abs(nb[1] - q[1]) < 1e-9, wasV = Math.abs(nb[0] - q[0]) < 1e-9, inner = e.line.length > 2;
    q[0] = best[0]; q[1] = best[1]; (e.fixed = e.fixed || new Set()).add(end);
    // keep the joined segment straight: move the next point with it, unless that end is joined too
    const other = end === 0 ? e.line.length - 1 : 0;
    if (inner || !e.fixed.has(other)) { if (wasH) nb[1] = q[1]; if (wasV) nb[0] = q[0] }
  }
  for (const e of lines) delete e.fixed;
  // junction dots sit on a wire
  for (const e of items) {
    if (!e || e.rigid || !Array.isArray(e.circle) || !e.fill) continue;
    const c = [+e.circle[0], +e.circle[1]]; let best = null, bd = tolJ;
    for (const o of lines) for (let i = 1; i < o.line.length; i++) { const [pr, dd] = projSeg(c, o.line[i - 1], o.line[i]); if (dd < bd) { bd = dd; best = pr } }
    if (best) { e.circle = [best[0], best[1], e.circle[2]] }
  }
}

function layDrawing(g, ps, gfx) {
  const d = part.drawing, W = +d.w, H = +d.h, byN = new Map(ps.map(p => [String(p.n), p]));
  const dp = d.pins.map(q => ({...q, n: String(q.n).trim(), at: +q.at})).filter(q => byN.has(q.n));
  // scale: the closest neighbours on one side become 100 mil apart (never smaller than a 600-mil box)
  let gap = Infinity;
  for (const s of 'LRTB') { const a = dp.filter(q => q.side === s).map(q => q.at).sort((x, y) => x - y); for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] > 1e-6) gap = Math.min(gap, a[i] - a[i - 1]) }
  if (!isFinite(gap)) gap = Math.max(W, H) / 4;
  // Drawing size: the closest pins become 100 / 200 / 300 mil apart, so the inside drawing keeps its
  // size next to the (fixed-size) pin names, as on the datasheet page
  const target = +(typeof $ === 'function' && $('drawSize') ? $('drawSize').value : 100) || 100;
  // the layout is made on a grid of 'target' mil, so Compact, Normal and Large are the same symbol
  // at 1x, 2x and 3x (every pin still on the 100-mil grid); only the pin names keep their size
  const u = target;
  // the inside drawing decides too: the box grows until its smallest text is readable (25 mil at Compact)
  // and its smallest part (resistor, transistor ...) is at least 80 mil, so the details stay accurate
  // instead of being squeezed; Normal and Large are 2x and 3x of that
  const gr = Array.isArray(d.graphics) ? d.graphics : [], k1 = target / 100;
  const tMin = Math.min(...gr.filter(e => e && typeof e.text === 'string' && +e.size > 0).map(e => +e.size), Infinity);
  const sMin = Math.min(...gr.filter(e => e && e.sym && +e.size > 0).map(e => +e.size), Infinity);
  let sc = target / gap;
  if (gfx) { if (isFinite(tMin)) sc = Math.max(sc, 25 * k1 / tMin); if (isFinite(sMin)) sc = Math.max(sc, 80 * k1 / sMin) }
  sc = Math.max(sc, 6 * u / Math.max(W, H)); sc = Math.min(sc, 30000 * k1 / Math.max(W, H));
  // raw page coordinates -> mils, centre of the box at 0, y up
  // fine-tune the scale and the offset so the drawn pins fall as close as possible onto the grid:
  // evenly spaced pins on the page stay evenly spaced, and wires need no jog
  let ox = 0, oy = 0;
  {
    const vs = dp.filter(q => q.side === 'L' || q.side === 'R').map(q => H / 2 - q.at), hs = dp.filter(q => q.side === 'T' || q.side === 'B').map(q => q.at - W / 2);
    const GS = 50, res = (arr, s_, o) => arr.reduce((a, v) => { const t = (v * s_ + o) / GS; return a + (t - Math.round(t)) ** 2 }, 0);
    const bestOff = (arr, s_) => { let bo = 0, be = Infinity; for (let k = 0; k < 20; k++) { const o = k * 50 / 20, e = res(arr, s_, o); if (e < be) { be = e; bo = o } } return [bo, be] };
    let best = [Infinity, sc, 0, 0];
    for (let i = 0; i <= 120; i++) {
      const s_ = sc * (.85 + i * .5 / 120);   // 0.85x .. 1.35x of the first guess
      const [o1, e1] = bestOff(vs, s_), [o2, e2] = bestOff(hs, s_), e = e1 + e2 + 1e-4 * Math.abs(s_ / sc - 1);
      if (e < best[0] - 1e-9) best = [e, s_, o1, o2];
    }
    if (isFinite(best[0])) { sc = best[1]; oy = best[2]; ox = best[3] }
  }
  const RX = x => (x - W / 2) * sc + ox, RY = y => (H / 2 - y) * sc + oy;
  // box edges on the grid
  const hw = Math.max(2 * u, Math.ceil(W * sc / 2 / u) * u), hh = Math.max(2 * u, Math.ceil(H * sc / 2 / u) * u);
  // pins: L/R ordered top to bottom (y down on the page), T/B left to right
  const place = {};
  for (const s of 'LR') {
    const l = dp.filter(q => q.side === s).sort((a, b) => a.at - b.at), ys = snapRow(l.map(q => RY(q.at)), -hh, hh, true, u);
    l.forEach((q, i) => place[q.n + s] = {x: s === 'L' ? -hw : hw, y: ys[i], raw: RY(q.at), q});
  }
  for (const s of 'TB') {
    const l = dp.filter(q => q.side === s).sort((a, b) => a.at - b.at), xs = snapRow(l.map(q => RX(q.at)), -hw, hw, false, u);
    l.forEach((q, i) => place[q.n + s] = {x: xs[i], y: s === 'T' ? hh : -hh, raw: RX(q.at), q});
  }
  // the box grows if snapping pushed pins past its corners
  const P = Object.values(place);
  let top = Math.max(hh, ...P.filter(p => p.q.side === 'L' || p.q.side === 'R').map(p => p.y + u)), bot = Math.min(-hh, ...P.filter(p => p.q.side === 'L' || p.q.side === 'R').map(p => p.y - u));
  let rgt = Math.max(hw, ...P.filter(p => p.q.side === 'T' || p.q.side === 'B').map(p => p.x + u)), lft = Math.min(-hw, ...P.filter(p => p.q.side === 'T' || p.q.side === 'B').map(p => p.x - u));
  const gL0 = lft, gR0 = rgt, gT0 = top, gB0 = bot;
  // pin names get their own band along each edge (room for the name in KiCad and Altium default fonts) with pins, outside the area of the inside drawing,
  // so the drawing never runs over a pin name
  const nameLen = n => 50 + base(byN.get(n).nm).length * 70, hasG = gfx && Array.isArray(d.graphics) && d.graphics.length;
  const drawn = new Set(dp.map(q => q.n));
  // a pin the drawing shows once but the part has several times (SW, PGND, VIN on 2-4 pins):
  // the others go right next to the drawn one, on the same side
  const nm = p => String(p.nm || '').trim().toUpperCase(), twinOf = new Map(P.map(p => [nm(byN.get(p.q.n)), p]));
  const taken = new Set(P.map(p => `${p.q.side}${p.q.side === 'L' || p.q.side === 'R' ? p.y : p.x}`));
  for (const pin of ps) {
    const n = String(pin.n), t = twinOf.get(nm(pin));
    if (drawn.has(n) || !t || !nm(pin)) continue;
    const sd = t.q.side, vert = sd === 'L' || sd === 'R', at = vert ? t.y : t.x;
    let pos = null;
    for (let k = 1; k < 200 && pos === null; k++) for (const c of vert ? [at - u * k, at + u * k] : [at + u * k, at - u * k]) if (!taken.has(sd + c)) { pos = c; break }
    taken.add(sd + pos);
    const e = {x: vert ? t.x : pos, y: vert ? pos : t.y, q: {n, side: sd}, twin: 1};
    P.push(e); drawn.add(n);
    if (vert) { top = Math.max(top, pos + u); bot = Math.min(bot, pos - u) } else { rgt = Math.max(rgt, pos + u); lft = Math.min(lft, pos - u) }
  }
  const rest = ps.filter(p => !drawn.has(String(p.n)));
  const band = {L: 0, R: 0, T: 0, B: 0}, r100 = v => Math.ceil(v / 100) * 100;
  if (hasG) {
    for (const p of P) band[p.q.side] = Math.max(band[p.q.side], r100(nameLen(p.q.n) + 40));
    for (const p of rest) band.B = Math.max(band.B, r100(nameLen(String(p.n)) + 40));
  }
  const gL = gL0, gR = gR0, gT = gT0, gB = gB0;   // area of the inside drawing (before twin pins grew the box)
  lft -= band.L; rgt += band.R; top += band.T; bot -= band.B;
  for (const p of P) { if (p.q.side === 'L') p.x = lft; if (p.q.side === 'R') p.x = rgt; if (p.q.side === 'T') p.y = top; if (p.q.side === 'B') p.y = bot }
  g.rects.push([lft, top, rgt, bot, 1]);
  for (const p of P) { const pin = byN.get(p.q.n); g.pins.push({...pin, x: p.x, y: p.y, dir: {L: 'L', R: 'R', T: 'U', B: 'D'}[p.q.side], len: 200}) }
  // pins that are not in the drawing (exposed pad, NC ...): along the bottom, right of the drawn ones
  if (rest.length) {
    const used = new Set(P.filter(p => p.q.side === 'B').map(p => p.x)); let x = lft + 100;
    for (const p of rest) { while (used.has(x)) x += 100; if (x >= rgt) { rgt += 100; g.rects[0][2] = rgt; for (const q of g.pins) if (q.dir === 'R') q.x = rgt } g.pins.push({...p, x, y: bot, dir: 'D', len: 200}); used.add(x); x += 100 }
    g.notDrawn = rest.map(p => p.n);
  }
  if (!gfx || !Array.isArray(d.graphics)) return g;
  // bend the page coordinates the same way the pins moved (wires stay on their pins)
  // the inside drawing keeps the datasheet's proportions exactly (one scale, no bending): every resistor,
  // transistor and text is drawn the same size. A wire that reaches a pin gets a small jog where the
  // pin moved onto the grid.
  const wy = v => v;
  const wx = v => v;
  const T = ([x, y]) => [Math.round(wx(RX(+x))), Math.round(wy(RY(+y)))], ok = a => Array.isArray(a) && a.length >= 2 && isFinite(+a[0]) && isFinite(+a[1]);
  const inside = ([x, y]) => x >= gL - 1 && x <= gR + 1 && y >= gB - 1 && y <= gT + 1, clip = ([x, y]) => [Math.max(gL, Math.min(gR, x)), Math.max(gB, Math.min(gT, y))];
  g.texts = g.texts || []; const boxes = [];
  // a wire that ends on the edge of the drawing at a pin runs on to just after that pin's name
  const eL = RX(0), eR = RX(W), eT = RY(0), eB = RY(H), tolE = Math.max(60, 1.5 * sc), tolP = Math.max(45, 1.2 * sc);
  // path from just after the pin name to a wire end at the drawing edge (null: the end is not at a pin)
  const pinPath = ([x, y]) => {
    for (const p of P) {
      if (p.twin) continue;
      const sd = p.q.side, n = nameLen(p.q.n);
      const st = Math.abs((sd === 'L' || sd === 'R' ? y - p.y : x - p.x)) <= Math.max(26, u * .12);   // off by a hair: straight
      if (sd === 'L' && x - eL < tolE && Math.abs(y - p.raw) < tolP) return st ? [[lft + n, p.y], [x, p.y]] : [[lft + n, p.y], [x, p.y], [x, y]];
      if (sd === 'R' && eR - x < tolE && Math.abs(y - p.raw) < tolP) return st ? [[rgt - n, p.y], [x, p.y]] : [[rgt - n, p.y], [x, p.y], [x, y]];
      if (sd === 'T' && eT - y < tolE && Math.abs(x - p.raw) < tolP) return st ? [[p.x, top - n], [p.x, y]] : [[p.x, top - n], [p.x, y], [x, y]];
      if (sd === 'B' && y - eB < tolE && Math.abs(x - p.raw) < tolP) return st ? [[p.x, bot + n], [p.x, y]] : [[p.x, bot + n], [p.x, y], [x, y]];
    }
    return null;
  };
  const dedup = L => L.filter((q, i) => !i || q[0] !== L[i - 1][0] || q[1] !== L[i - 1][1]);

  // everything that lies exactly on a pin's row (the wire, its arrowhead, the junction dot, the resistor
  // hanging from it) moves with the pin when the pin moved only a hair onto the grid
  const rowsY = P.filter(p => !p.twin && (p.q.side === 'L' || p.q.side === 'R') && Math.abs(p.y - p.raw) <= Math.max(26, u * .12)).map(p => [p.raw, p.y]);
  const rowsX = P.filter(p => !p.twin && (p.q.side === 'T' || p.q.side === 'B') && Math.abs(p.x - p.raw) <= Math.max(26, u * .12)).map(p => [p.raw, p.x]);
  // the wire that runs from a pin into the drawing: its row (and the dot, arrowhead and resistor on it)
  // moves onto the pin's grid row, so the wire stays straight even where the AI's measures disagree a bit
  const items0 = expandSyms(tidyArrows(d.graphics || [])).slice(0, 4000); tidyDrawing(items0, W, H, dp);
  for (const e of items0) {
    if (!e || e.rigid || !Array.isArray(e.line) || e.line.length < 2 || !e.line.every(ok)) continue;
    for (const q of [e.line[0], e.line[e.line.length - 1]]) {
      const x = RX(+q[0]), y = RY(+q[1]);
      for (const p of P) {
        if (p.twin) continue; const sd = p.q.side;
        if ((sd === 'L' && x - eL < tolE || sd === 'R' && eR - x < tolE) && Math.abs(y - p.raw) < tolP && !rowsY.some(r => Math.abs(r[0] - y) < 1.5)) rowsY.push([y, p.y]);
        if ((sd === 'T' && eT - y < tolE || sd === 'B' && y - eB < tolE) && Math.abs(x - p.raw) < tolP && !rowsX.some(r => Math.abs(r[0] - x) < 1.5)) rowsX.push([x, p.x]);
      }
    }
  }
  const T0 = T, Tsnap = q => { let [x, y] = T0(q); const ry = RY(+q[1]), rx = RX(+q[0]);
    for (const [r, v] of rowsY) if (Math.abs(ry - r) < 1.5) { y = Math.round(v); break }
    for (const [r, v] of rowsX) if (Math.abs(rx - r) < 1.5) { x = Math.round(v); break }
    return [x, y] };
  const Tw = Tsnap, items = items0;
  // named parts all get one size: the drawing scale times the tightest squeeze found at any of them,
  // so no resistor is drawn bigger than the room the pins left for it
  const local = ([x, y]) => { const X = RX(+x), Y = RY(+y), dl = 30; return Math.min(Math.abs(wx(X + dl) - wx(X - dl)), Math.abs(wy(Y + dl) - wy(Y - dl))) / (2 * dl) };
  const anchors = [...new Set(items.filter(e => e && e.rigid).map(e => e.rigid))];
  const kPart = Math.max(.4, Math.min(1, ...anchors.map(local))), scP = sc * kPart;
  // a part's lead end that sits on a wire or junction dot is put exactly there
  const hooks = [];
  for (const e of items) { if (!e || e.rigid) continue; if (Array.isArray(e.line)) for (const q of e.line) if (ok(q)) hooks.push([+q[0], +q[1]]); if (Array.isArray(e.circle) && e.fill) hooks.push([+e.circle[0], +e.circle[1]]) }
  const hookAt = ([ax, ay], tol) => { let best = null, bd = tol; for (const h of hooks) { const dd = Math.hypot(h[0] - ax, h[1] - ay); if (dd < bd) { bd = dd; best = h } } return best ? Tw(best) : Tw([ax, ay]) };
  // a wire with "arrow":"end" | "start" | "both" gets a filled head exactly on its end, in line with its
  // last segment (the line stops at the head's base), so arrows always sit straight on their wire
  const AH = Math.max(40, Math.min(140, Math.round(1.6 * sc))), AW = Math.round(AH * .42);
  const addArrows = (L, how) => {
    if (!how) return;
    const ends = how === 'both' ? ['start', 'end'] : [how === 'start' ? 'start' : 'end'];
    for (const w of ends) {
      const i = w === 'end' ? L.length - 1 : 0, j = w === 'end' ? L.length - 2 : 1, [tx, ty] = L[i], [qx, qy] = L[j];
      const len = Math.hypot(tx - qx, ty - qy); if (len < 1) continue;
      const ux = (tx - qx) / len, uy = (ty - qy) / len, h = Math.min(AH, len * .9), bx = tx - ux * h, by = ty - uy * h;
      g.polys.push([[[tx, ty], [Math.round(bx - uy * AW), Math.round(by + ux * AW)], [Math.round(bx + uy * AW), Math.round(by - ux * AW)], [tx, ty]], 1]);
      L[i] = [Math.round(bx), Math.round(by)];
    }
  };
  for (const e of items) {
    if (!e || typeof e !== 'object') continue;
    // a named part (resistor, MOSFET, ...) keeps its shape and size everywhere: only its anchor follows
    // the bending, so all resistors look the same even where pins pulled the drawing together
    let T = Tw;
    if (e.rigid) { const [ax, ay] = e.rigid, A = Tw([ax, ay]), ry = RY(ay), rx = RX(ax), tA = Math.max(20, .9 * sc);
      // a part hanging from a moved row (pull-down resistor under its dot) moves with it
      { const r = rowsY.find(r => Math.abs(ry - r[0]) < tA && Math.abs(ry - r[0]) >= 1.5); if (r) A[1] = Math.round(A[1] + r[1] - r[0]) }
      { const r = rowsX.find(r => Math.abs(rx - r[0]) < tA && Math.abs(rx - r[0]) >= 1.5); if (r) A[0] = Math.round(A[0] + r[1] - r[0]) } T = ([x, y]) => [Math.round(A[0] + (+x - ax) * scP), Math.round(A[1] - (+y - ay) * scP)] }
    if (Array.isArray(e.line) && e.line.length >= 2 && e.line.every(ok)) { let L = e.line.map(T).map(clip); const ps0 = e.rigid ? null : pinPath(L[0]), ps1 = e.rigid ? null : pinPath(L[L.length - 1]); if (ps0) L = [...ps0, ...L.slice(1)]; if (ps1) L = [...L.slice(0, -1), ...ps1.reverse()]; L = dedup(L); if (L.length >= 2) { addArrows(L, e.arrow); g.polys.push([L, 0]) } }
    else if (Array.isArray(e.poly) && e.poly.length >= 3 && e.poly.every(ok)) g.polys.push([[...e.poly.map(T).map(clip), T(e.poly[0])], typeof e.fill === 'string' ? 2 : e.fill ? 1 : 0, typeof e.fill === 'string' ? e.fill : undefined]);
    else if (Array.isArray(e.rect) && e.rect.length === 4 && e.rect.every(v => isFinite(+v))) {
      const [a, b] = clip(T([e.rect[0], e.rect[1]])), [c, f] = clip(T([e.rect[2], e.rect[3]]));   // blocks stay inside the drawing area, out of the pin names
      g.polys.push([[[a, b], [c, b], [c, f], [a, f], [a, b]], 0]); boxes.push([Math.min(a, c), Math.min(b, f), Math.max(a, c), Math.max(b, f)]);
    } else if (Array.isArray(e.circle) && e.circle.length === 3 && e.circle.every(v => isFinite(+v))) {
      const c = T([e.circle[0], e.circle[1]]), r = Math.max(4, Math.round(+e.circle[2] * (e.rigid ? scP : sc)));
      if (inside(c)) (g.dots = g.dots || []).push([c[0], c[1], r, e.fill ? 1 : 0]);
    } else if (typeof e.text === 'string' && ok(e.at)) {
      const c = T(e.at); if (inside(c)) g.texts.push([c[0], c[1], Math.max(12, Math.min(400, Math.round((+e.size || 2.5) * sc))), e.text.slice(0, 40), e.bold ? 1 : 0]);
    }
  }
  // block labels stay inside their block: shrink a text that is wider or taller than the block it sits in
  for (const t of g.texts) {
    const bx = boxes.filter(([x1, y1, x2, y2]) => t[0] > x1 && t[0] < x2 && t[1] > y1 && t[1] < y2).sort((a, b) => (a[2] - a[0]) * (a[3] - a[1]) - (b[2] - b[0]) * (b[3] - b[1]))[0];
    if (!bx) continue;
    const fitW = (bx[2] - bx[0] - 30) / Math.max(1, t[3].length * .62), fitH = (bx[3] - bx[1]) * .6;
    t[2] = Math.max(12, Math.round(Math.min(t[2], fitW, fitH)));
  }
  // texts that now overlap (snapping squeezed the drawing between two pins) shrink together until they fit
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < g.texts.length; i++) for (let j = i + 1; j < g.texts.length; j++) {
    const A = g.texts[i], B = g.texts[j], wa = A[3].length * A[2] * .31, wb = B[3].length * B[2] * .31;
    const dx = Math.abs(A[0] - B[0]), dy = Math.abs(A[1] - B[1]);
    if (dx >= wa + wb || dy >= (A[2] + B[2]) * .55) continue;
    const fy = dy / ((A[2] + B[2]) * .55), fx = dx / (wa + wb), f = Math.max(fy, fx, .3);
    A[2] = Math.max(12, Math.floor(A[2] * f)); B[2] = Math.max(12, Math.floor(B[2] * f));
  }
  return g;
}
