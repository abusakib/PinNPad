// SPDX-License-Identifier: MIT
/* PinNPad Studio: OrCAD Capture schematic symbol (for Allegro / OrCAD PCB users)
   Written as Capture's Library XML: in OrCAD Capture 17.2 or newer, File › Import › Library XML turns it into an
   .olb library (the path of the .olb is in the file). Units: 1/100 inch, Y down (Studio's symbol: mil, Y up).
   The part's PCB Footprint is the Allegro footprint Studio makes (same name). */
const CAP_TYPE={input:0,bidir:1,output:2,oc:3,passive:4,tristate:5,power:7,gnd:7,nc:4};
function capXmlEsc(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
/* active low: Capture draws a bar over each letter followed by a backslash (R\E\S\E\T\) */
function capPinName(nm){return bar(nm)?base(nm).split('').map(c=>c+'\\').join(''):nm}
function captureXml(g,fp,olbPath){
 const C=v=>Math.round(v/10),U=g.units||[g];
 // Capture connects wires on its 0.1 inch grid: each unit is moved so that most pin ends land on it
 const gridShift=vals=>{const m=new Map();for(const v of vals){const r=((-Math.round(v))%100+100)%100;m.set(r,(m.get(r)||0)+1)}let best=0,bn=-1;for(const[r,n]of m)if(n>bn||(n===bn&&r<best)){best=r;bn=n}return best};
 const D=(tag,attrs,inner='')=>`<${tag}><Defn ${Object.entries(attrs).map(([k,v])=>`${k}="${capXmlEsc(v)}"`).join(' ')}/>${inner}</${tag}>`;
 const flag=(tag,v)=>`<${tag}><Defn val="${v}"/></${tag}>`;
 const font='<PropFont><Defn escapement="0" height="-9" italic="0" name="Arial" orientation="0" weight="400" width="4"/></PropFont>';
 const disp=(nm,x,y)=>`<SymbolDisplayProp><Defn locX="${x}" locY="${y}" name="${nm}" rotation="0"/>${font}<PropColor><Defn val="48"/></PropColor><PropDispType><Defn val="1"/></PropDispType></SymbolDisplayProp>`;
 const name=String(part.name||fp.name).replace(/[^A-Za-z0-9_.+\-]/g,'_'),fpName=allegroName(fp.name),val=part.value||name,ref=g.ref||'U';
 const props=params().filter(([k,v])=>v&&!/^(value|package)$/i.test(k));
 const LS={lineStyle:0,lineWidth:0},HOLLOW={fillStyle:1,hatchStyle:0,...LS},SOLID={fillStyle:0,hatchStyle:0,...LS};
 // one Capture section per unit: a single unit is a normal part, several units a heterogeneous package (sections A, B, C …)
 const libParts=U.map(gg=>{const shapes=[],pins=[],pts=[];
  const tips=gg.pins.map(p=>{const[ddx,ddy]=DV[p.dir],len=g.box?100:p.len;return[p.x+ddx*len,p.y+ddy*len]}),gx=gridShift(tips.map(t=>t[0])),gy=gridShift(tips.map(t=>t[1]));
  const X=x=>C(x+gx),Y=y=>C(-(y+gy)),P=(x,y)=>{const q=[X(x),Y(y)];pts.push(q);return q};
  for(const r of gg.rects){const a=P(r[0],r[1]),b=P(r[2],r[3]);shapes.push(D('Rect',{...HOLLOW,x1:Math.min(a[0],b[0]),x2:Math.max(a[0],b[0]),y1:Math.min(a[1],b[1]),y2:Math.max(a[1],b[1])}))}
  const ell=(cx,cy,r,st)=>{const a=P(cx-r,cy+r),b=P(cx+r,cy-r);if(b[0]-a[0]<1)return;shapes.push(D('Ellipse',{...st,x1:a[0],x2:b[0],y1:a[1],y2:b[1]}))};
  for(const[cx,cy,r]of gg.circles||[])ell(cx,cy,r,HOLLOW);
  for(const[cx,cy,r,f]of gg.dots||[])ell(cx,cy,r,f?SOLID:HOLLOW);
  for(const[cx,cy,r,a0,a1]of gg.arcs||[]){const a=P(cx-r,cy+r),b=P(cx+r,cy-r),rad=t=>t*Math.PI/180,s0=P(cx+r*Math.cos(rad(a0)),cy+r*Math.sin(rad(a0))),e0=P(cx+r*Math.cos(rad(a1)),cy+r*Math.sin(rad(a1)));
   shapes.push(D('Arc',{...LS,startX:s0[0],startY:s0[1],endX:e0[0],endY:e0[1],x1:a[0],x2:b[0],y1:a[1],y2:b[1]}))}   // counter-clockwise (seen with Y up) from start to end
  for(const[pp,f]of gg.polys){const q=pp.map(p=>P(p[0],p[1])).filter((p,k,A)=>k===0||p[0]!==A[k-1][0]||p[1]!==A[k-1][1]);if(q.length<2)continue;
   if(f&&q.length>2)shapes.push(D('Polygon',SOLID,q.map(p=>`<PolygonPoint><Defn x="${p[0]}" y="${p[1]}"/></PolygonPoint>`).join('')));
   else shapes.push(D('Polyline',LS,q.map(p=>`<PolylinePoint><Defn x="${p[0]}" y="${p[1]}"/></PolylinePoint>`).join('')))}
  for(const p of gg.pins){const[ddx,ddy]=DV[p.dir],len=g.box?100:p.len;
   let sx=X(p.x),sy=Y(p.y),hx=X(p.x+ddx*len),hy=Y(p.y+ddy*len);if(ddx)hx=Math.round(hx/10)*10;else hy=Math.round(hy/10)*10;   // along the pin: lengthen or shorten it to the grid
   if(ddx&&hy%10){const ny=Math.round(hy/10)*10;shapes.push(D('Line',{...LS,x1:sx,x2:sx,y1:sy,y2:ny}));sy=hy=ny}   // across the pin: move it onto the grid, a short line joins it
   if(ddy&&hx%10){const nx=Math.round(hx/10)*10;shapes.push(D('Line',{...LS,x1:sx,x2:nx,y1:sy,y2:sy}));sx=hx=nx}
   pins.push({n:String(p.n),nm:capPinName(p.nm),t:CAP_TYPE[p.t]??4,sx,sy,hx,hy,vis:p.hide?0:1})}
  // SymbolBBox = the body only (as in Capture's own libraries): Capture sees from it on which side each pin is,
  // and turns the names of pins on the top and bottom edges
  const bp=pts.length?pts:pins.flatMap(p=>[[p.sx,p.sy]]),bb=[Math.min(...bp.map(p=>p[0])),Math.min(...bp.map(p=>p[1])),Math.max(...bp.map(p=>p[0])),Math.max(...bp.map(p=>p[1]))];
  return['<LibPart>','<Defn/>','<NormalView>','<Defn suffix=".Normal"/>',
   disp('Part Reference',bb[0],Math.min(bb[1],...pins.map(p=>p.hy))-12),disp('Value',bb[0],Math.max(bb[3],...pins.map(p=>p.hy))+12),   // outside the pins
   ...props.map(([k,v])=>`<SymbolUserProp><Defn name="${capXmlEsc(k)}" val="${capXmlEsc(v)}"/></SymbolUserProp>`),
   '<SymbolColor><Defn val="48"/></SymbolColor>',`<SymbolBBox><Defn x1="${bb[0]}" x2="${bb[2]}" y1="${bb[1]}" y2="${bb[3]}"/></SymbolBBox>`,
   flag('IsPinNumbersVisible',g.box?1:0),flag('IsPinNamesRotated',1),flag('IsPinNamesVisible',g.box?1:0),
   '<ContentsLibName><Defn name=""/></ContentsLibName>','<ContentsViewName><Defn name=""/></ContentsViewName>','<ContentsViewType><Defn type="0"/></ContentsViewType>',
   `<PartValue><Defn name="${capXmlEsc(val)}"/></PartValue>`,`<Reference><Defn name="${capXmlEsc(ref)}"/></Reference>`,
   ...shapes,
   ...pins.map((p,k)=>`<SymbolPinScalar><Defn hotptX="${p.hx}" hotptY="${p.hy}" name="${capXmlEsc(p.nm)}" position="${k}" startX="${p.sx}" startY="${p.sy}" type="${p.t}" visible="${p.vis}"/>${flag('IsLong',0)}${flag('IsClock',0)}${flag('IsDot',0)}${flag('IsLeftPointing',0)}${flag('IsRightPointing',0)}${flag('IsNetStyle',0)}${flag('IsNoConnect',0)}${flag('IsGlobal',0)}${flag('IsNumberVisible',g.box?1:0)}</SymbolPinScalar>`),
   '</NormalView>','<PhysicalPart>','<Defn/>',...pins.map((p,k)=>`<PinNumber><Defn number="${capXmlEsc(p.n)}" position="${k}"/></PinNumber>`),'</PhysicalPart>','</LibPart>'].join('\r\n')});
 const o=['<?xml version="1.0" encoding="UTF-8" standalone="no" ?>','<Lib xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="olb.xsd">',
  `<Defn name="${capXmlEsc(olbPath)}"/>`,
  '<Package>',`<Defn alphabeticNumbering="1" isHomogeneous="${U.length>1?0:1}" name="${capXmlEsc(name)}" pcbFootprint="${capXmlEsc(fpName)}" pcbLib="" refdesPrefix="${capXmlEsc(ref)}"/>`,
  ...libParts,'</Package>','</Lib>',''];
 return o.join('\r\n')}
/* files for the Capture symbol: the XML and how to turn it into an .olb in Capture */
function captureFiles(g,fp){const name=String(part.name||fp.name).replace(/[^A-Za-z0-9_.+\-]/g,'_'),CR='\r\n';
 return[[`capture/${name}.xml`,captureXml(g,fp,`__OLBDIR__${name}.olb`)],
  [`capture/${name}_README.txt`,[`OrCAD Capture symbol for ${part.name}`,'',
   `Make the library ${name}.olb in OrCAD X Capture 23.1 or newer (also 17.2 and later):`,
   '  1. File > Import > Library XML',
   `  2. Browse, choose ${name}.xml (this folder), OK.`,
   `  3. Capture writes ${name}.olb (path in line 3 of the XML: the capture folder of your PinNPad library).`,
   '  4. File > Open > Library to look at it, or add it to a design: Place > Part > Add Library.','',
   `The part's PCB Footprint property is ${allegroName(fp.name)}: the Allegro / OrCAD PCB footprint made by PinNPad`,
   '(allegro folder). Check the symbol against the datasheet before using it.',''].join(CR)]]}
