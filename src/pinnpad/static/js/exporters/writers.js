/* Altium colour: BGR integer */
const bgr=h=>parseInt(h.slice(5,7),16)*65536+parseInt(h.slice(3,5),16)*256+parseInt(h.slice(1,3),16);
// SPDX-License-Identifier: MIT
/* PinNPad Studio: KiCad, Altium script and .ppart writers */
const f4=v=>{const s=(+(+v).toFixed(4)).toString();return s==='-0'?'0':s},q=s=>'"'+String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"',sq=s=>"'"+String(s).replace(/'/g,"''")+"'";
let LIB='PinNPad';
function kicadMod(fp){const L=[`(footprint ${q(fp.name)} (version 20221018) (generator pinpad) (layer "F.Cu")`,`  (descr ${q(part.desc+' | IPC-7351B density '+dens)})`,fp.pads.some(p=>p.drill)?'  (attr through_hole)':'  (attr smd)',
 `  (fp_text reference "REF**" (at 0 ${f4(-(fp.crt[3]+1))}) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))`,
 `  (fp_text value ${q(fp.name)} (at 0 ${f4(-(fp.crt[1]-1))}) (layer "F.Fab") (effects (font (size 1 1) (thickness 0.15))))`,
 `  (fp_text user "\${REFERENCE}" (at 0 0) (layer "F.Fab") (effects (font (size 0.5 0.5) (thickness 0.08))))`];
 const ln=(a,b,c,d,w,l)=>L.push(`  (fp_line (start ${f4(a)} ${f4(-b)}) (end ${f4(c)} ${f4(-d)}) (stroke (width ${w}) (type solid)) (layer ${q(l)}))`);
 const[x1,y1,x2,y2]=fp.crt;[[x1,y1,x2,y1],[x2,y1,x2,y2],[x2,y2,x1,y2],[x1,y2,x1,y1]].forEach(s=>ln(...s,0.05,'F.CrtYd'));
 fab(fp).forEach(s=>ln(...s,0.1,'F.Fab'));silk(fp).forEach(s=>ln(...s,0.12,'F.SilkS'));
 const d=pin1(fp);if(d)L.push(`  (fp_circle (center ${f4(d[0])} ${f4(-d[1])}) (end ${f4(d[0]+.075)} ${f4(-d[1])}) (stroke (width 0.15) (type solid)) (fill solid) (layer "F.SilkS"))`);
 for(const p of fp.pads)if(p.drill){const sh=p.npth?'circle':p.shape==='rect'?'rect':p.shape==='oval'?'oval':'circle';
  L.push(`  (pad "${p.n}" ${p.npth?'np_thru_hole':'thru_hole'} ${sh} (at ${f4(p.x)} ${f4(-p.y)}${p.rot?' '+f4(p.rot):''}) (size ${f4(p.pw||p.w)} ${f4(p.ph||p.h)}) (drill ${p.slot?`oval ${f4(p.w>p.h?p.slot:p.drill)} ${f4(p.w>p.h?p.drill:p.slot)}`:f4(p.drill)}) (layers "*.Cu" "*.Mask")${p.mask?` (solder_mask_margin ${f4(p.mask)})`:''})`)}
 else if(p.poly){const a=Math.max(.05,Math.min(p.asz,.5));   // custom pad: small round anchor + the copper outline as a primitive
  L.push(`  (pad "${p.n}" smd custom (at ${f4(p.ax)} ${f4(-p.ay)}) (size ${f4(a)} ${f4(a)}) (layers "F.Cu"${p.nopaste?'':' "F.Paste"'} "F.Mask")${p.mask?` (solder_mask_margin ${f4(p.mask)})`:''} (options (clearance outline) (anchor circle)) (primitives (gr_poly (pts ${p.poly.map(q=>`(xy ${f4(q[0]-p.ax)} ${f4(-(q[1]-p.ay))})`).join(' ')}) (width 0) (fill yes))))`)}
 else if(p.rot)L.push(`  (pad "${p.n}" smd ${p.shape==='circle'?'circle':p.shape==='oval'?'oval':p.shape==='roundrect'||!(p.ep||p.cust)?'roundrect':'rect'} (at ${f4(p.x)} ${f4(-p.y)} ${f4(p.rot)}) (size ${f4(p.pw)} ${f4(p.ph)}) (layers "F.Cu"${p.nopaste?'':' "F.Paste"'} "F.Mask")${p.mask?` (solder_mask_margin ${f4(p.mask)})`:''}${p.shape==='roundrect'?` (roundrect_rratio ${f4(p.rr)})`:!(p.ep||p.cust)&&p.shape!=='circle'&&p.shape!=='oval'?` (roundrect_rratio ${f4(Math.min(.25,.25/Math.min(p.pw,p.ph)))})`:''}${p.ep?` (solder_paste_margin ${f4(p.paste)})`:''})`);
 else L.push(`  (pad "${p.n}" smd ${p.shape==='circle'?'circle':p.shape==='oval'?'oval':p.shape==='roundrect'?'roundrect':p.ep||p.cust?'rect':'roundrect'} (at ${f4(p.x)} ${f4(-p.y)}) (size ${f4(p.w)} ${f4(p.h)}) (layers "F.Cu"${p.nopaste?'':' "F.Paste"'} "F.Mask")${p.mask?` (solder_mask_margin ${f4(p.mask)})`:''}${p.ep?` (solder_paste_margin ${f4(p.paste)})`:p.shape==='roundrect'?` (roundrect_rratio ${f4(p.rr)})`:p.cust||p.shape==='circle'||p.shape==='oval'?'':` (roundrect_rratio ${f4(Math.min(.25,.25/Math.min(p.w,p.h)))})`})`);
 for(const[a,b,c,d]of fp.keepout||[]){const P=[[a,b],[c,b],[c,d],[a,d]];   // antenna keep-out: rule area on all copper layers
  L.push(`  (zone (net 0) (net_name "") (layers "*.Cu") (name "Antenna keep-out") (hatch edge 0.5) (connect_pads (clearance 0)) (min_thickness 0.25) (filled_areas_thickness no)`,
   `    (keepout (tracks not_allowed) (vias not_allowed) (pads allowed) (copperpour not_allowed) (footprints allowed))`,`    (fill (thermal_gap 0.5) (thermal_bridge_width 0.5))`,
   `    (polygon (pts ${P.map(([x,y])=>`(xy ${f4(x)} ${f4(-y)})`).join(' ')})))`);
  P.forEach((p,i)=>{const t=P[(i+1)%4];ln(p[0],p[1],t[0],t[1],0.1,'Cmts.User')});
  L.push(`  (fp_text user "ANTENNA KEEP-OUT" (at ${f4((a+c)/2)} ${f4(-(b+d)/2)}) (layer "Cmts.User") (effects (font (size 0.8 0.8) (thickness 0.1))))`)}
 const{off:vo,rot:vr}=modelXf('kicad');L.push(`  (model "__LIBROOT__/${LIB}.3dshapes/${fp.name}.${modelFile('kicad',fp)[0]}" (offset (xyz ${vo.map(f4).join(" ")})) (scale (xyz 1 1 1)) (rotate (xyz ${vr.map(f4).join(" ")})))`);
 return L.join('\n')+'\n)\n'}
const KT={input:'input',output:'output',bidir:'bidirectional',power:'power_in',gnd:'power_in',passive:'passive',oc:'open_collector',tristate:'tri_state',nc:'no_connect'},KA={L:0,R:180,U:270,D:90},MIL=.0254;
function kicadSym(g,fp){const E='(effects (font (size 1.27 1.27)))',n=part.name,st='(stroke (width 0.254) (type default))',plen=g.box?100:100;
 const ys=g.rects.flatMap(r=>[r[1],r[3]]).concat(g.pins.map(p=>p.y+DV[p.dir][1]*plen)),ymax=Math.max(100,...ys),ymin=Math.min(-100,...ys);
 const o=[`(kicad_symbol_lib (version 20220914) (generator pinpad)`,`  (symbol ${q(n)}${g.box?'':' (pin_numbers hide)'} (pin_names (offset 0.254)${g.box?'':' hide'}) (in_bom yes) (on_board yes)`,
 `    (property "Reference" ${q(g.ref)} (at 0 ${f4((ymax+70)*MIL)} 0) ${E})`,`    (property "Value" ${q(part.value||n)} (at 0 ${f4((ymin-70)*MIL)} 0) ${E})`,
 `    (property "Footprint" ${q(LIB+':'+fp.name)} (at 0 0 0) (effects (font (size 1.27 1.27)) hide))`,`    (property "Datasheet" ${q(stdHidden('url')?'':part.url||'')} (at 0 0 0) (effects (font (size 1.27 1.27)) hide))`,
 `    (property "Description" ${q(stdHidden('desc')?'':part.desc)} (at 0 0 0) (effects (font (size 1.27 1.27)) hide))`,
 ...kicadExtraProps().filter(([k])=>!['Reference','Value','Footprint','Datasheet','Description'].includes(k)).map(([k,v])=>`    (property ${q(k)} ${q(v)} (at 0 0 0) (effects (font (size 1.27 1.27)) hide))`)];
 const U=g.units||[g];U.forEach((gg,k)=>{o.push(`    (symbol ${q(n+'_'+(k+1)+'_1')}`);
 for(const r of gg.rects)o.push(`      (rectangle (start ${f4(r[0]*MIL)} ${f4(r[1]*MIL)}) (end ${f4(r[2]*MIL)} ${f4(r[3]*MIL)}) ${st} (fill (type ${r[4]?'background':'none'})))`);
 for(const[cx,cy,r]of gg.circles||[])o.push(`      (circle (center ${f4(cx*MIL)} ${f4(cy*MIL)}) (radius ${f4(r*MIL)}) ${st} (fill (type none)))`);
 for(const[cx,cy,r,f]of gg.dots||[])o.push(`      (circle (center ${f4(cx*MIL)} ${f4(cy*MIL)}) (radius ${f4(r*MIL)}) ${st} (fill (type ${f?'outline':'none'})))`);
 // KiCad's stroke font is larger than Studio's preview font at the same size (capitals as tall as the size,
 // letters about 0.9 x the size wide): scale it so the text has the size it has in the preview and stays inside its block
 for(const[tx,ty,ts,str,bd]of gg.texts||[])o.push(`      (text ${q(str)} (at ${f4(tx*MIL)} ${f4(ty*MIL)} 0) (effects (font (size ${f4(ts*MIL*.72)} ${f4(ts*MIL*.64)})${bd?' bold':''})))`);
 for(const[pp,f,col]of gg.polys)o.push(`      (polyline (pts ${pp.map(p=>`(xy ${f4(p[0]*MIL)} ${f4(p[1]*MIL)})`).join(' ')}) ${st} (fill (type ${f===2?`color) (color ${parseInt(col.slice(1,3),16)} ${parseInt(col.slice(3,5),16)} ${parseInt(col.slice(5,7),16)} 1`:f?'outline':'none'})))`);
 for(const[cx,cy,r,a0,a1]of gg.arcs){const P=a=>[(cx+r*Math.cos(a*Math.PI/180))*MIL,(cy+r*Math.sin(a*Math.PI/180))*MIL],[s,m,e]=[P(a0),P((a0+a1)/2),P(a1)];
  o.push(`      (arc (start ${f4(s[0])} ${f4(s[1])}) (mid ${f4(m[0])} ${f4(m[1])}) (end ${f4(e[0])} ${f4(e[1])}) ${st} (fill (type none)))`)}
 for(const p of gg.pins){const[dx,dy]=DV[p.dir],len=g.box?plen:p.len;o.push(`      (pin ${KT[p.t]||'passive'} line (at ${f4((p.x+dx*len)*MIL)} ${f4((p.y+dy*len)*MIL)} ${KA[p.dir]}) (length ${f4(len*MIL)})${p.hide?' hide':''} (name ${q(bar(p.nm)?'~{'+base(p.nm)+'}':p.nm)} ${E}) (number ${q(p.n)} ${E}))`)}
 o.push('    )')});
 o.push('  )',')');return o.join('\n')+'\n'}
/* Altium pad shape: 0 rectangle, 1 round (circle and oval), 2 rounded rectangle */
/* Altium arcs run counter-clockwise between 0 and 360 degrees: 270..450 becomes 270..90 */
const altArc=([cx,cy,r,a0,a1])=>a1>360?[cx,cy,r,a0,a1-360]:[cx,cy,r,a0,a1];
function altShape(p){return p.shape==='circle'||p.shape==='oval'?1:p.shape==='roundrect'?2:p.ep||p.cust?0:2}
function altCR(p){return p.shape==='roundrect'?Math.round(Math.min(100,p.rr*200)):50}
function pcbScript(fp){const o=[PCBH,'Procedure GenerateFootprints;','Begin','  Lib := PCBServer.GetCurrentPCBLibrary;',"  If Lib = Nil Then Begin ShowMessage('Open a PcbLib first'); Exit; End;",
 '  XO := Lib.Board.XOrigin;  YO := Lib.Board.YOrigin;','  PCBServer.PreProcess;',`  If NewComp(${sq(fp.name)}, ${sq(part.desc+' | IPC-7351B '+dens)}, ${f4(vals.H||1)}) Then`,'  Begin'];
 for(const p of fp.pads){if(p.poly){o.push(`    AddPolyPad('${p.n}', ${f4(p.ax)}, ${f4(p.ay)}, ${f4(Math.max(.05,Math.min(p.asz,.5)))}, ${p.nopaste?1:0}, '${p.poly.map(q=>Math.round(q[0]*1000)+' '+Math.round(q[1]*1000)).join(';')}');`);continue}
  o.push(`    AddPad('${p.n}', ${f4(p.x)}, ${f4(p.y)}, ${f4(p.pw||p.w)}, ${f4(p.ph||p.h)}, ${altShape(p)}, ${p.drill?f4(p.npth?-p.drill:p.drill):0}, ${p.ep||p.nopaste?f4(p.paste):0}, ${f4(p.slot||0)}, ${f4(p.mask||0)}, ${f4(p.rot||0)}, ${altCR(p)});`)}
 silk(fp).forEach(s=>o.push(`    AddLine(${s.map(f4).join(', ')}, 0.12, eTopOverlay);`));fab(fp).forEach(s=>o.push(`    AddLine(${s.map(f4).join(', ')}, 0.1, eMechanical13);`));
 const[x1,y1,x2,y2]=fp.crt;[[x1,y1,x2,y1],[x2,y1,x2,y2],[x2,y2,x1,y2],[x1,y2,x1,y1]].forEach(s=>o.push(`    AddLine(${s.map(f4).join(', ')}, 0.05, eMechanical15);`));
 const d=pin1(fp);if(d)o.push(`    AddCircle(${f4(d[0])}, ${f4(d[1])}, 0.075, 0.15, eTopOverlay);`);
 for(const k of fp.keepout||[])o.push(`    AddKeepout(${k.map(f4).join(', ')});`);
 o.push('  End;','  PCBServer.PostProcess;','  Lib.Board.ViewManager_FullUpdate;',"  ShowMessage('PinNPad: footprint processed');",'End;','');return o.join('\n')}
const EL={input:'eElectricInput',output:'eElectricOutput',bidir:'eElectricIO',power:'eElectricPower',gnd:'eElectricPower',passive:'eElectricPassive',oc:'eElectricOpenCollector',tristate:'eElectricHiZ',nc:'eElectricPassive'},AD={R:0,U:1,L:2,D:3};
function schScript(g,fp){const o=[SCHH,'Procedure GenerateSymbols;','Begin','  SchLib := SchServer.GetCurrentSchDocument;','  If (SchLib = Nil) Or (SchLib.ObjectID <> eSchLib) Then',"  Begin ShowMessage('Open a SchLib first'); Exit; End;",
 "  SchServer.ProcessControl.PreProcess(SchLib, '');",`  NewComp(${sq(part.name)}, ${sq(part.desc)}, ${sq(g.ref)}, ${sq(fp.name)});`,`  SymCol := ${g.box?'$000080':'$FF0000'};`,...params().filter(p=>p[1]).map(([k,v])=>`  AddParam(${sq(k)}, ${sq(v)});`),`  Comp.Comment.Text := ${sq(part.value||part.name)};`];
 const U=g.units||[g];U.forEach((gg,k)=>{if(U.length>1)o.push(`  SetPart(${k+1}, ${U.length});`);
 for(const r of gg.rects)o.push(`  AddRect(${r[0]}, ${r[1]}, ${r[2]}, ${r[3]}, ${r[4]?'True':'False'});`);
 for(const[pp,f,col]of gg.polys){if(f===2&&pp.length>=3)o.push(`  AddTriC(${pp.slice(0,3).flat().join(', ')}, ${bgr(col)});`);else if(f&&pp.length>=3)o.push(`  AddTri(${pp.slice(0,3).flat().join(', ')});`);else for(let i=0;i<pp.length-1;i++)o.push(`  AddLine(${pp[i][0]}, ${pp[i][1]}, ${pp[i+1][0]}, ${pp[i+1][1]});`)}
 for(const a of gg.arcs)o.push(`  AddArc(${altArc(a).join(', ')});`);
 for(const[cx,cy,r]of gg.circles||[])o.push(`  AddArc(${cx}, ${cy}, ${r}, 0, 360);`);
 for(const[cx,cy,r,f]of gg.dots||[])o.push(f===0?`  AddArc(${cx}, ${cy}, ${r}, 0, 360);`:`  AddDot(${cx}, ${cy}, ${r});`);
 for(const[tx,ty,ts,str,bd]of gg.texts||[])o.push(`  AddTextC(${Math.round(tx)}, ${Math.round(ty)}, ${sq(str)}, ${Math.max(1,Math.round(ts/10))}, ${bd?'True':'False'});`);
 for(const p of gg.pins)o.push(`  AddPin(${sq(p.n)}, ${sq(altName(p.nm))}, ${p.x}, ${p.y}, ${AD[p.dir]}, ${p.len}, ${EL[p.t]||'eElectricPassive'}, ${g.box?'False':'True'});`);
 });
 o.push('  Done;',"  SchServer.ProcessControl.PostProcess(SchLib, '');",'  SchLib.GraphicallyInvalidate;',"  ShowMessage('PinNPad: symbol created');",'End;','');return o.join('\n')}
function specJson(fp){return JSON.stringify({parts:[{name:part.name,mpn:part.mpn,manufacturer:part.mfr,category:part.cat,value:part.value,datasheet_url:part.url,description:part.desc,package:part.pkg,extra_params:part.extra||{},led_color:part.ledColor||'',leads:part.leads||[],drawing:part.drawing||null,density:dens,family:fam,dims:vals,footprint_name:fp.name,
 symbol:$('symT').value,body_diode:$('bodyDiode').checked,sym_mode:$('symMode').value,draw_size:$('drawSize').value,sym_split:$('symSplit').value,
 step:vstep?{file:`${LIB}.3dshapes/${fp.name}.${(vstep.files&&(vstep.files.kicad||vstep.files.altium||vstep.files.allegro))||'step'}`,name:vstep.name,rot:vstep.rot,off:vstep.off,kind:vstep.kind||'step',files:vstep.files||null,info:vstep.info||''}:null,
 pins:pinList().map(p=>({number:p.n,name:p.nm,type:p.t,side:p.side,group:p.group}))}]},null,1)}
/* Altium pin name: a backslash after a character draws an overbar over it, so active-low NAME# becomes N\A\M\E\
   and a literal backslash from the datasheet (STBY\RESET, EN\FAULT) becomes a slash */
function altName(nm){return bar(nm)?base(nm).replace(/\\/g,'/').split('').join('\\')+'\\':String(nm).replace(/\\/g,'/')}
function ppartText(fp,g){const um=v=>Math.round(v*1000),cl=x=>String(x??'').replace(/[|\r\n]/g,' '),o=['PINPAD|1',`LIB|${cl(LIB)}|__LIBROOT__`];
 o.push(`FP|${cl(fp.name)}|${cl(part.desc+' | IPC-7351B '+dens)}|${um(vals.H||1)}`);
 for(const p of fp.pads){
  // PADPOLY|n|anchor x|anchor y|anchor size|no paste|mask|points|x1|y1|x2|y2 ...   (polygon pads: pad + copper/mask/paste regions)
  if(p.poly){o.push(`PADPOLY|${cl(p.n)}|${um(p.ax)}|${um(p.ay)}|${um(Math.max(.05,Math.min(p.asz,.5)))}|${p.nopaste?1:0}|${um(p.mask||0)}|${p.poly.length}|${p.poly.map(q=>um(q[0])+'|'+um(q[1])).join('|')}`);continue}
  // PAD ... |rotation (millidegrees)|corner radius (% of half the short side)
  o.push(`PAD|${cl(p.n)}|${um(p.x)}|${um(p.y)}|${um(p.pw||p.w)}|${um(p.ph||p.h)}|${altShape(p)}|${um(p.drill||0)}|${p.ep||p.nopaste?um(p.paste):0}|${p.npth?0:1}|${um(p.slot||0)}|${um(p.mask||0)}|${Math.round((p.rot||0)*1000)}|${altCR(p)}`)}
 silk(fp).forEach(s=>o.push(`LINE|${s.map(um).join('|')}|120|silk`));fab(fp).forEach(s=>o.push(`LINE|${s.map(um).join('|')}|100|fab`));
 const[x1,y1,x2,y2]=fp.crt;[[x1,y1,x2,y1],[x2,y1,x2,y2],[x2,y2,x1,y2],[x1,y2,x1,y1]].forEach(s=>o.push(`LINE|${s.map(um).join('|')}|50|crt`));
 const d=pin1(fp);if(d)o.push(`CIRC|${um(d[0])}|${um(d[1])}|75|150|silk`);
 for(const k of fp.keepout||[])o.push(`KEEP|${k.map(um).join('|')}`);   // keep-out fill on the Keep-Out layer
 {const{off:vo,rot:vr}=modelXf('altium');o.push(`STEP|${cl(LIB)}.3dshapes\\${cl(fp.name)}.${modelFile('altium',fp)[0]}|${vr.map(Math.round).join('|')}|${vo.map(um).join('|')}`)}
 o.push(`SYM|${cl(part.name)}|${cl(part.desc)}|${cl(g.ref)}|${cl(fp.name)}`);o.push(g.box?'SCOLOR|128|0|0':'SCOLOR|0|0|255');for(const[k,v]of params())if(v)o.push(`PARAM|${cl(k)}|${cl(v)}`);
 const U=g.units||[g];U.forEach((gg,k)=>{if(U.length>1)o.push(`SPART|${k+1}|${U.length}`);
 for(const r of gg.rects)o.push(`SRECT|${r[0]}|${r[1]}|${r[2]}|${r[3]}|${r[4]?1:0}`);
 for(const[pp,f,col]of gg.polys){if(f&&pp.length>=3)o.push(`STRI|${pp.slice(0,3).flat().map(Math.round).join('|')}${f===2?'|'+bgr(col):''}`);else for(let i=0;i<pp.length-1;i++)o.push(`SLINE|${[pp[i][0],pp[i][1],pp[i+1][0],pp[i+1][1]].map(Math.round).join('|')}`)}
 for(const a of gg.arcs)o.push(`SARC|${altArc(a).map(Math.round).join('|')}`);for(const[cx,cy,r]of gg.circles||[])o.push(`SARC|${cx}|${cy}|${r}|0|360`);
 for(const[cx,cy,r,f]of gg.dots||[])o.push(f===0?`SARC|${cx}|${cy}|${r}|0|360`:`SDOT|${cx}|${cy}|${r}`);for(const[tx,ty,ts,str,bd]of gg.texts||[])o.push(`STEXT|${Math.round(tx)}|${Math.round(ty)}|${cl(str)}|${Math.round(ts)}|${bd?1:0}`);
 for(const p of gg.pins)o.push(`SPIN|${cl(p.n)}|${cl(altName(p.nm))}|${p.x}|${p.y}|${AD[p.dir]}|${p.len}|${p.t}|${g.box?0:1}`);
 });
 return o.join('\r\n')+'\r\n'}
