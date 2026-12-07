// SPDX-License-Identifier: MIT
/* PinNPad Studio: STEP AP214 writer */
function stepText(S,name){const E=[];let n=0;const add=s=>{E.push(`#${++n}=${s};`);return'#'+n};
 const R=v=>{let s=(+(+v).toFixed(6)).toString();if(s==='-0')s='0';return/[.eE]/.test(s)?s:s+'.'},q=s=>"'"+String(s).replace(/'/g,"''")+"'";
 const ctx=add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
 add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${ctx})`);
 const pc=add(`PRODUCT_CONTEXT('',${ctx},'mechanical')`),prod=add(`PRODUCT(${q(name)},${q(name)},'',(${pc}))`);
 const pdf=add(`PRODUCT_DEFINITION_FORMATION('','',${prod})`),pdc=add(`PRODUCT_DEFINITION_CONTEXT('part definition',${ctx},'design')`);
 const pd=add(`PRODUCT_DEFINITION('design','',${pdf},${pdc})`),pds=add(`PRODUCT_DEFINITION_SHAPE('','',${pd})`);
 add(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${prod}))`);
 const lu=add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'),au=add('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'),su=add('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
 const un=add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),${lu},'distance_accuracy_value','confusion accuracy')`);
 const gc=add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${un}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${lu},${au},${su}))REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'))`);
 const P=(x,y,z)=>add(`CARTESIAN_POINT('',(${R(x)},${R(y)},${R(z)}))`),D=(x,y,z)=>add(`DIRECTION('',(${R(x)},${R(y)},${R(z)}))`);
 const ax=(o,nz,rx)=>add(`AXIS2_PLACEMENT_3D('',${o},${nz},${rx})`);
 const origin=ax(P(0,0,0),D(0,0,1),D(1,0,0)),solids=[],styled=[],colCache={};
 const colour=(s,brep)=>{const ck=s.col.join(',');if(!colCache[ck]){const rgb=add(`COLOUR_RGB('',${s.col.map(R).join(',')})`),fc=add(`FILL_AREA_STYLE_COLOUR('',${rgb})`),fs=add(`FILL_AREA_STYLE('',(${fc}))`),
   sf=add(`SURFACE_STYLE_FILL_AREA(${fs})`),ss=add(`SURFACE_SIDE_STYLE('',(${sf}))`),su2=add(`SURFACE_STYLE_USAGE(.BOTH.,${ss})`);colCache[ck]=add(`PRESENTATION_STYLE_ASSIGNMENT((${su2}))`)}
  styled.push(add(`STYLED_ITEM('color',(${colCache[ck]}),${brep})`))};
 for(const s of S){
  if(s.mesh){   /* closed faceted shape (round bodies): shared vertices and edges, one plane per face */
   const V=s.mesh.v,pv=V.map(p=>P(...p)),vv=pv.map(p=>add(`VERTEX_POINT('',${p})`)),EC={};
   const edgeOf=(i,j)=>{const a=Math.min(i,j),b=Math.max(i,j),k=a+'_'+b;if(!EC[k]){const[x1,y1,z1]=V[a],[x2,y2,z2]=V[b],dx=x2-x1,dy=y2-y1,dz=z2-z1,l=Math.hypot(dx,dy,dz)||1e-9;
     EC[k]=add(`EDGE_CURVE('',${vv[a]},${vv[b]},${add(`LINE('',${pv[a]},${add(`VECTOR('',${D(dx/l,dy/l,dz/l)},${R(l)})`)})`)},.T.)`)}return add(`ORIENTED_EDGE('',*,*,${EC[k]},${i<j?'.T.':'.F.'})`)};
   const faces=s.mesh.f.map(f=>{let nx=0,ny=0,nz=0;for(let k=0;k<f.length;k++){const[a,b,c]=V[f[k]],[d,e,g]=V[f[(k+1)%f.length]];nx+=(b-e)*(c+g);ny+=(c-g)*(a+d);nz+=(a-d)*(b+e)}
    const nl=Math.hypot(nx,ny,nz)||1,[x1,y1,z1]=V[f[0]],[x2,y2,z2]=V[f[1]],rl=Math.hypot(x2-x1,y2-y1,z2-z1)||1;
    const loop=add(`EDGE_LOOP('',(${f.map((i,k)=>edgeOf(i,f[(k+1)%f.length])).join(',')}))`),bound=add(`FACE_OUTER_BOUND('',${loop},.T.)`);
    const pl=add(`PLANE('',${ax(pv[f[0]],D(nx/nl,ny/nl,nz/nl),D((x2-x1)/rl,(y2-y1)/rl,(z2-z1)/rl))})`);return add(`ADVANCED_FACE('',(${bound}),${pl},.T.)`)});
   const brep=add(`MANIFOLD_SOLID_BREP('',${add(`CLOSED_SHELL('',(${faces.join(',')}))`)})`);solids.push(brep);colour(s,brep);continue}
  const k=s.pts.length,pb=[],pt=[],vb=[],vt=[];
  for(const[x,y]of s.pts){const a=P(x,y,s.z0),b=P(x,y,s.z1);pb.push(a);pt.push(b);vb.push(add(`VERTEX_POINT('',${a})`));vt.push(add(`VERTEX_POINT('',${b})`))}
  const edge=(v1,v2,p1,x1,y1,z1,x2,y2,z2)=>{const dx=x2-x1,dy=y2-y1,dz=z2-z1,l=Math.hypot(dx,dy,dz);const ln=add(`LINE('',${p1},${add(`VECTOR('',${D(dx/l,dy/l,dz/l)},${R(l)})`)})`);return add(`EDGE_CURVE('',${v1},${v2},${ln},.T.)`)};
  const eb=[],et=[],ev=[];
  for(let i=0;i<k;i++){const j=(i+1)%k,[x1,y1]=s.pts[i],[x2,y2]=s.pts[j];eb.push(edge(vb[i],vb[j],pb[i],x1,y1,s.z0,x2,y2,s.z0));et.push(edge(vt[i],vt[j],pt[i],x1,y1,s.z1,x2,y2,s.z1))}
  for(let i=0;i<k;i++){const[x,y]=s.pts[i];ev.push(edge(vb[i],vt[i],pb[i],x,y,s.z0,x,y,s.z1))}
  const oe=(e,f)=>add(`ORIENTED_EDGE('',*,*,${e},${f?'.T.':'.F.'})`);
  const face=(oes,org,nx,ny,nz,rx,ry,rz)=>{const loop=add(`EDGE_LOOP('',(${oes.join(',')}))`),bound=add(`FACE_OUTER_BOUND('',${loop},.T.)`),pl=add(`PLANE('',${ax(org,D(nx,ny,nz),D(rx,ry,rz))})`);return add(`ADVANCED_FACE('',(${bound}),${pl},.T.)`)};
  const faces=[];
  faces.push(face([...eb].reverse().map(e=>oe(e,false)),pb[0],0,0,-1,1,0,0));
  faces.push(face(et.map(e=>oe(e,true)),pt[0],0,0,1,1,0,0));
  for(let i=0;i<k;i++){const j=(i+1)%k,[x1,y1]=s.pts[i],[x2,y2]=s.pts[j],dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy);
   faces.push(face([oe(eb[i],true),oe(ev[j],true),oe(et[i],false),oe(ev[i],false)],pb[i],dy/l,-dx/l,0,dx/l,dy/l,0))}
  const shell=add(`CLOSED_SHELL('',(${faces.join(',')}))`),brep=add(`MANIFOLD_SOLID_BREP('',${shell})`);solids.push(brep);colour(s,brep)}
 const rep=add(`ADVANCED_BREP_SHAPE_REPRESENTATION(${q(name)},(${[origin,...solids].join(',')}),${gc})`);
 add(`SHAPE_DEFINITION_REPRESENTATION(${pds},${rep})`);
 add(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${styled.join(',')}),${gc})`);
 const ts=new Date().toISOString().slice(0,19);
 return`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('PinNPad generic 3D model'),'2;1');\nFILE_NAME(${q(name+'.step')},'${ts}',('PinNPad'),('PinNPad'),'PinNPad','PinNPad','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${E.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`}
