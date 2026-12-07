// SPDX-License-Identifier: MIT
/* PinNPad Studio: Cadence Allegro / OrCAD PCB footprint output.
   - pad_<name>.scr : one Padstack Editor script per padstack (Qt Padstack Editor, Allegro 17.4 and later;
                      run with  padstack_editor.exe -s pad_<name>.scr ). The script recording format follows
                      the approach of KiCad-to-Allegro-Footprint-Converter by Kirill Kononenko (MIT, tested with 24.1).
   - <footprint>.il : SKILL script run in a new package symbol: pins, silkscreen, assembly outline,
                      place-bound, pin-1 dot, reference designator. Save afterwards to get .dra and .psm.
   Coordinates are in mm, y up (the same as Allegro). Optional steps are wrapped in errset() so one
   unsupported call does not stop the footprint. */

/* each step runs inside errset: a call this Allegro version rejects is counted, the rest goes on */
const skTry = body => `unless(errset(${body} t) pp_errors = pp_errors + 1)`;
const f3 = v => String(Math.round(v * 1e4) / 1e4);
const a100 = v => Math.round(v * 100);   // 0.01 mm units for names

/* the padstack a pad needs (shape, size, drill, mask) and its file-safe name */
function allegroPadstack(p) {
  const rot = ((p.rot || 0) % 360 + 360) % 360;
  let w = p.pw || p.w, h = p.ph || p.h;
  if (rot === 90 || rot === 270) [w, h] = [h, w];   // quarter turns: swap the size, no pin rotation
  if (p.poly) w = h = Math.max(.05, Math.min(p.asz, .5));   // special shapes: round anchor pad + copper shape
  const shape = p.poly ? 'Circle' : (p.shape === 'circle' && Math.abs(w - h) < 1e-6) ? 'Circle' : (p.shape === 'circle' || p.shape === 'oval') ? 'Oblong' : 'Rectangle';
  const th = p.drill > 0, mask = p.mask > 0 ? p.mask : .05;
  const s = shape === 'Circle' ? 'c' : shape === 'Oblong' ? 'o' : 'r';
  let name = th ? `pp_t${s}${a100(w)}x${a100(h)}d${a100(p.drill)}${p.slot > p.drill ? 'x' + a100(p.slot) : ''}${p.npth ? 'n' : ''}`
                : `pp_s${s}${a100(w)}x${a100(h)}${p.nopaste ? 'np' : ''}`;
  if (p.mask > 0) name += 'm' + a100(p.mask);
  const pe = !th && p.ep && p.paste < 0 ? p.paste : 0;   // exposed pad: smaller paste opening, as in KiCad / Altium
  if (pe) name += 'p' + a100(-pe);
  return {name: name.toLowerCase(), shape, w, h, th, drill: p.drill || 0, slot: p.slot > p.drill ? p.slot : 0, npth: !!p.npth,
    paste: !th && !p.nopaste, pe, mask,
    sx: p.slot > p.drill && w > h ? p.slot : p.drill || 0, sy: p.slot > p.drill && w <= h ? p.slot : p.drill || 0, rot: (rot === 90 || rot === 270) ? 0 : rot};
}

function padstackScr(ps) {
  const L = [`# PinNPad padstack ${ps.name} (Padstack Editor, mm)`];
  const q = 'QtSignal';
  const enter = tab => `${q} GuidedTabsParent ${tab} keyPressEvent 16777220 0 false 1 "\n"`;
  const size = (tab, w, h, shape) => shape === 'Circle'
    ? [`${q} ${tab} PadDiameter editingFinished "${f3(Math.max(w, h))}"`]
    : [`${q} ${tab} PadWidth editingFinished "${f3(w)}"`, enter(tab), `${q} ${tab} PadHeight editingFinished "${f3(h)}"`];
  L.push(`${q} MainWindow Units CurrentIndexChanged Millimeter`, 'QtFillin Yes', `${q} MainWindow New triggered`, 'QtFillin No',
    `${q} fileNewDialog dirPath editingFinished ${ps.name}`, `${q} fileNewDialog dataCombo`,
    `CurrentIndexChanged "${ps.th ? 'Through Pin' : 'SMD Pin'}"`, `${q} fileNewDialog OK clicked`);
  if (!ps.th) L.push(`${q} GuidedTabsParent GuidedTabs currentChanged Start`, `${q} GuidedTabsParent PadstackTypes currentRowChanged 1`,
    `${q} GuidedTabsParent PadstackTypes itemSelectionChanged "SMD Pin"`, `${q} GuidedTabsParent PadstackTypes itemClicked "SMD Pin"`);
  if (ps.th) L.push(`${q} GuidedTabsParent GuidedTabs currentChanged "Drill Offset"`, `${q} GuidedTabsParent GuidedTabs currentChanged "Drill Symbol"`,
    `${q} GuidedDrillSymbol FigureType CurrentIndexChanged Circle`, `${q} GuidedDrillSymbol FigureDiameter editingFinished "${f3(Math.max(ps.drill, ps.slot) + .1)}"`, enter('GuidedDrillSymbol'));
  // copper: top (SMD) or top, inner, bottom (through-hole); a non-plated hole gets no copper
  L.push(`${q} GuidedTabsParent GuidedTabs currentChanged "Design Layers"`);
  if (!ps.npth) for (const row of ps.th ? [0, 1, 2] : [0]) {
    L.push(`${q} GuidedDesignLayersTab LayersTable itemSelectionChanged ${row} "Regular Pad"`, `${q} GuidedDesignLayersTab LayersTable cellClicked ${row} "Regular Pad" ${row} 2`,
      `${q} GuidedDesignLayersTab PadShape CurrentIndexChanged ${ps.shape}`, ...size('GuidedDesignLayersTab', ps.w, ps.h, ps.shape), enter('GuidedDesignLayersTab'));
  }
  // solder mask (top, and bottom for through-hole); paste mask top for SMD (row 2 = PASTEMASK_TOP)
  L.push(`${q} GuidedTabsParent GuidedTabs currentChanged "Mask Layers"`);
  const mw = ps.w + 2 * ps.mask, mh = ps.h + 2 * ps.mask;
  const mrows = ps.th ? [[0, mw, mh], [1, mw, mh]] : [[0, mw, mh], ...(ps.paste ? [[2, Math.max(.05, ps.w + 2 * (ps.pe || 0)), Math.max(.05, ps.h + 2 * (ps.pe || 0))]] : [])];
  for (const [row, w, h] of mrows) L.push(`${q} GuidedMaskLayersTab LayersTable itemSelectionChanged ${row} "Regular Pad"`, `${q} GuidedMaskLayersTab LayersTable cellClicked ${row} "Regular Pad" ${row} 1`,
    `${q} GuidedMaskLayersTab PadShape CurrentIndexChanged ${ps.shape}`, ...size('GuidedMaskLayersTab', w, h, ps.shape), enter('GuidedMaskLayersTab'));
  if (ps.th) {
    L.push(`${q} GuidedTabsParent GuidedTabs currentChanged "Drill"`);
    if (ps.slot) L.push(`${q} GuidedDrillTab DrillShape CurrentIndexChanged Oblong`,
      `${q} GuidedDrillTab actualXSize editingFinished "${f3(ps.sx + (ps.npth ? 0 : .1))}"`, enter('GuidedDrillTab'),
      `${q} GuidedDrillTab actualYSize editingFinished "${f3(ps.sy + (ps.npth ? 0 : .1))}"`, enter('GuidedDrillTab'),
      `${q} GuidedDrillTab holeXSize editingFinished "${f3(ps.sx)}"`, enter('GuidedDrillTab'),
      `${q} GuidedDrillTab holeYSize editingFinished "${f3(ps.sy)}"`, enter('GuidedDrillTab'));
    else L.push(`${q} GuidedDrillTab DrillShape CurrentIndexChanged Circle`,
      `${q} GuidedDrillTab actualXSize editingFinished "${f3(ps.drill + (ps.npth ? 0 : .1))}"`, enter('GuidedDrillTab'),
      `${q} GuidedDrillTab holeXSize editingFinished "${f3(ps.drill)}"`, enter('GuidedDrillTab'));
    L.push(`${q} GuidedDrillTab Plating CurrentIndexChanged ${ps.npth ? 'Non-Plated' : 'Plated'}`);
  }
  L.push(`${q} MainWindow Save triggered`, `${q} pseCheckBrowser Close clicked`, 'QtFillin yes',
    `${q} MainWindow Exit triggered`);   // close the Padstack Editor when the padstack is saved
  return L.join('\r\n') + '\r\n';
}

/* Allegro wants a unique number per pin: a second pad with the same number becomes 2_2, 2_3, ... */
function allegroPinNumbers(fp) {
  if (fp._apn) return fp._apn;
  const seen = {}, m = new Map();
  for (const p of fp.pads) { const k = String(p.n); seen[k] = (seen[k] || 0) + 1; m.set(p, seen[k] > 1 ? `${k}_${seen[k]}` : k) }
  Object.defineProperty(fp, '_apn', {value: m, enumerable: false});
  return m;
}

function allegroIl(fp, pads) {
  const sk = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  const xy = (x, y) => `${f3(x)}:${f3(y)}`;
  const line = (x1, y1, x2, y2, w, layer) => '  ' + skTry(`axlDBCreateLine(list(${xy(x1, y1)} ${xy(x2, y2)}) ${f3(w)} ${sk(layer)})`);
  const shape = (P, layer) => '  ' + skTry(`pp_shape(list(${P.map(q => xy(q[0], q[1])).join(' ')}) ${sk(layer)})`);
  const L = [`; PinNPad footprint ${fp.name} for Allegro / OrCAD PCB (mm)`,
    '; Use: File > New > Package symbol (in the folder of this file), then in the command line:',
    `;      skill load("${fp.name}.il")    then File > Save  (creates ${fp.name}.dra and .psm)`,
    '; The padstacks must exist first: run run_padstacks.bat in this folder, and add the folder to padpath and psmpath.',
    '',
    'axlDBChangeDesignUnits("millimeters" 4)',
    'axlDBChangeDesignExtents(list(-100.0:-100.0 100.0:100.0))',
    'pp_errors = 0',
    'defun( pp_pin (padstack loc num rot)',
    '  let((txt pin)',
    '    txt = make_axlPinText(?number num ?offset 0.0:0.0 ?text make_axlTextOrientation(?textBlock "1" ?justify "center"))',
    '    pin = axlDBCreatePin(padstack loc txt)',
    '    when(and(rot (nequal rot 0)) axlTransformObject(car(pin) ?angle float(rot) ?origin loc))',
    '    pin))',
    'defun( pp_shape (pts layer)',
    '  let((path)',
    '    path = axlPathStart(list(car(pts)))',
    '    foreach(p cdr(pts) axlPathLine(path 0.0 p))',
    '    axlPathLine(path 0.0 car(pts))',
    '    axlDBCreateShape(path t layer)))',
    '', '; --- pins ---'];
  for (const [p, ps] of pads) L.push('  ' + skTry(`pp_pin(${sk(ps.name)} ${xy(p.poly ? p.ax : p.x, p.poly ? p.ay : p.y)} ${sk(allegroPinNumbers(fp).get(p))} ${f3(ps.rot)})`));
  const special = fp.pads.filter(p => p.poly);
  if (special.length) {
    L.push('', '; --- special pad shapes (ring, arc, octagon, polygon): copper, solder mask and paste as shapes ---');
    for (const p of special) {
      L.push(shape(p.poly, 'ETCH/TOP'), shape(p.poly, 'PACKAGE GEOMETRY/SOLDERMASK_TOP'));
      if (!p.nopaste) L.push(shape(p.poly, 'PACKAGE GEOMETRY/PASTEMASK_TOP'));
    }
  }
  if ((fp.keepout || []).length) {
    L.push('', '; --- antenna keep-out: no routing and no vias on any layer ---');
    for (const [a, b, c, d] of fp.keepout) { const P = [[a, b], [c, b], [c, d], [a, d]]; L.push(shape(P, 'ROUTE KEEPOUT/ALL'), shape(P, 'VIA KEEPOUT/ALL')) }
  }
  L.push('', '; --- silkscreen ---');
  for (const [x1, y1, x2, y2] of silk(fp)) L.push(line(x1, y1, x2, y2, SILK_W, 'PACKAGE GEOMETRY/SILKSCREEN_TOP'));
  const d = pin1(fp);
  if (d) {   // pin-1 dot as a small filled shape
    const P = Array.from({length: 12}, (_, k) => { const a = 2 * Math.PI * k / 12; return [d[0] + DOT_R * Math.cos(a), d[1] + DOT_R * Math.sin(a)] });
    L.push(shape(P, 'PACKAGE GEOMETRY/SILKSCREEN_TOP'));
  }
  L.push('', '; --- assembly outline ---');
  const fb = fab(fp);
  for (let i = 0; i < fb.length; i++) {
    const s = fb[i];
    if (s.length === 4) L.push(line(s[0], s[1], s[2], s[3], .1, 'PACKAGE GEOMETRY/ASSEMBLY_TOP'));
    else { const t = fb[(i + 1) % fb.length]; L.push(line(s[0], s[1], t[0], t[1], .1, 'PACKAGE GEOMETRY/ASSEMBLY_TOP')) }
  }
  const [cx1, cy1, cx2, cy2] = fp.crt, H = +vals.H || 1;
  L.push('', '; --- place-bound (courtyard) with the package height ---',
    '  ' + skTry(`let((pb) pb = pp_shape(list(${xy(cx1, cy1)} ${xy(cx2, cy1)} ${xy(cx2, cy2)} ${xy(cx1, cy2)}) "PACKAGE GEOMETRY/PLACE_BOUND_TOP") when(pb axlDBAddProp(car(pb) list("PACKAGE_HEIGHT_MAX" ${f3(H)}))))`),
    '', '; --- reference designator and value ---',
    '  ' + skTry(`axlDBCreateText("${(lay && lay.ref) || 'U'}*" ${xy(cx1, cy2 + .6)} make_axlTextOrientation(?textBlock "3" ?justify "left") "REF DES/SILKSCREEN_TOP")`),
    '  ' + skTry(`axlDBCreateText("${(lay && lay.ref) || 'U'}*" ${xy(0, 0)} make_axlTextOrientation(?textBlock "2" ?justify "center") "REF DES/ASSEMBLY_TOP")`),
    '  ' + skTry(`axlDBCreateText(${sk(part.value || part.name)} ${xy(0, -.8)} make_axlTextOrientation(?textBlock "2" ?justify "center") "COMPONENT VALUE/ASSEMBLY_TOP")`),
    '', `axlMsgPut(${sk(`PinNPad: ${fp.name} created with ${fp.pads.length} pins. Now File > Save.`)})`,
    ...(allegroDupes(fp).length ? [`axlMsgPut(${sk('PinNPad: pads with the same number were renamed ' + allegroDupes(fp).join(', ') + ' (see README.txt).')})`] : []),
    'when(pp_errors > 0 axlMsgPut("PinNPad: %d optional steps were not accepted by this Allegro version (see the footprint)." pp_errors))',
    'axlFlushDisplay()');
  return L.join('\r\n') + '\r\n';
}

function allegroBat(names) {
  return ['@echo off', 'rem PinNPad: build the padstacks of this footprint with the Cadence Padstack Editor.', 'setlocal', 'cd /d "%~dp0"',
    'set PSE=', 'if defined CDSROOT if exist "%CDSROOT%\\tools\\bin\\padstack_editor.exe" set "PSE=%CDSROOT%\\tools\\bin\\padstack_editor.exe"',
    'for /d %%D in ("C:\\Cadence\\SPB_*" "C:\\Cadence\\Cadence_SPB_*" "C:\\Cadence\\*") do if exist "%%~D\\tools\\bin\\padstack_editor.exe" set "PSE=%%~D\\tools\\bin\\padstack_editor.exe"',
    'if not defined PSE (', '  echo padstack_editor.exe not found. Set CDSROOT to your Cadence folder, e.g.  set CDSROOT=C:\\Cadence\\SPB_24.1', '  pause', '  exit /b 1', ')',
    'echo Using %PSE%',
    ...names.map(n => `if not exist "${n}.pad" "%PSE%" -s "pad_${n}.scr"`),
    'echo.', 'echo Padstacks are in %~dp0', 'echo Next: in Allegro add this folder to padpath and psmpath, then follow README.txt.', 'pause', ''].join('\r\n');
}

function allegroReadme(fp) {
  return [`PinNPad: ${fp.name} for Cadence Allegro / OrCAD PCB`, '',
    '1. Double-click run_padstacks.bat (needs the Cadence Padstack Editor, Allegro 17.4 or later).',
    '   It creates one .pad file per pad type in this folder.',
    '2. Allegro: Setup > User Preferences > Paths > Library: add this folder to padpath, psmpath and steppath.',
    '3. File > New > Package symbol, name ' + fp.name + ', in this folder.',
    `4. Command line:  skill load("${fp.name}.il")`,
    '   (use forward slashes for a path, e.g. load("D:/PCB/lib/allegro/' + fp.name + '/' + fp.name + '.il"))',
    `5. File > Save. This writes ${fp.name}.dra and ${fp.name}.psm.`,
    `6. 3D: Setup > Step Package Mapping, select ${fp.name} and map ${fp.name}.step.`, '',
    'Special pad shapes (rings, arcs, polygons) are a small round pin plus copper, solder mask and paste shapes.',
    ...(allegroDupes(fp).length ? [`Pads that share a number get unique pin numbers here (${allegroDupes(fp).join(', ')}):`,
      'Allegro needs one number per pin. Give the schematic symbol those pins too, or connect them to the same net on the board.'] : []),
    'Check the footprint against the datasheet before ordering boards.', ''].join('\r\n');
}

function allegroDupes(fp) { return [...allegroPinNumbers(fp).values()].filter(n => /_\d+$/.test(n)) }

/* Allegro symbol (drawing) name: letters, digits, _ and - only (a dot clashes with the .dra / .psm extension),
   at most 31 characters (older Allegro versions refuse longer names); a shortened name gets a short code so
   two long names stay different */
function allegroName(name) {
  let n = String(name || 'FOOTPRINT').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/_{2,}/g, '_').replace(/^[_-]+|[_-]+$/g, '') || 'FOOTPRINT';
  if (n.length > 31) { let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0; n = n.slice(0, 26).replace(/[_-]+$/, '') + '_' + h.toString(36).toUpperCase().slice(-4) }
  return n;
}

/* all Allegro files: [path, content] */
function allegroFiles(fp) {
  fp = { ...fp, name: allegroName(fp.name) };
  const dir = `allegro/${fp.name}/`, pads = fp.pads.map(p => [p, allegroPadstack(p)]), uniq = new Map();
  for (const [, ps] of pads) if (!uniq.has(ps.name)) uniq.set(ps.name, ps);
  const out = [...uniq.values()].map(ps => [`${dir}pad_${ps.name}.scr`, padstackScr(ps)]);
  out.push([`${dir}${fp.name}.il`, allegroIl(fp, pads)], [`${dir}run_padstacks.bat`, allegroBat([...uniq.keys()])], [`${dir}README.txt`, allegroReadme(fp)]);
  out.push([`${dir}${fp.name}.step`, modelFile('allegro', fp)[1]]);
  return out;
}
