# SPDX-License-Identifier: MIT
"""PinNPad Studio: 3D CAD files other than STEP.

  .obj        Wavefront mesh. Read here (no extra packages): preview, size, and a STEP copy
              (planar triangle faces) for Altium, KiCad and Allegro.
  .igs/.iges  IGES. KiCad uses the file directly. Size from the geometry in the file.
              Preview and a STEP copy only if the installed cascadio can read IGES.
  .x_t/.x_b   Parasolid. Altium uses the file directly. No free reader exists, so there is no
              preview and no size; Studio shows the package body outline instead.
"""
import math
import os
import re

# ------------------------------------------------------------------ OBJ

def read_obj(path):
    """Vertices [(x,y,z)] and triangles [(i,j,k)] of a Wavefront .obj (polygons are fanned)."""
    V, T = [], []
    with open(path, "r", errors="ignore") as fh:
        for line in fh:
            if line.startswith("v "):
                p = line.split()
                if len(p) >= 4:
                    V.append((float(p[1]), float(p[2]), float(p[3])))
            elif line.startswith("f "):
                idx = []
                for tok in line.split()[1:]:
                    s = tok.split("/")[0]
                    if not s:
                        continue
                    i = int(s)
                    idx.append(i - 1 if i > 0 else len(V) + i)
                for k in range(1, len(idx) - 1):
                    T.append((idx[0], idx[k], idx[k + 1]))
    T = [t for t in T if all(0 <= i < len(V) for i in t) and len(set(t)) == 3]
    if not V or not T:
        raise ValueError("no faces found - is this a 3D .obj mesh?")
    return V, T


def obj_scale(V, body):
    """OBJ has no units. Pick mm / inch / m / cm so the model's footprint is closest to the package body."""
    xs = [v[0] for v in V]; ys = [v[1] for v in V]; zs = [v[2] for v in V]
    ext = sorted([max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)], reverse=True)
    big = ext[0] or 1.0
    target = max(body) if body and max(body) > 0 else None
    if not target:
        return 1000.0 if big < 0.1 else 1.0          # under 0.1 units is almost surely metres
    best = min((1.0, 25.4, 1000.0, 10.0), key=lambda s: abs(math.log(big * s / target)))
    return best


def simplify(V, T, limit=60000):
    """Vertex clustering until the triangle count fits (keeps the shape, drops fine detail)."""
    if len(T) <= limit:
        return V, T
    xs = [v[0] for v in V]; ys = [v[1] for v in V]; zs = [v[2] for v in V]
    lo = (min(xs), min(ys), min(zs)); size = max(max(xs) - lo[0], max(ys) - lo[1], max(zs) - lo[2]) or 1.0
    n = 400
    while True:
        g = size / n
        key, NV, remap = {}, [], []
        for v in V:
            k = (int((v[0] - lo[0]) / g), int((v[1] - lo[1]) / g), int((v[2] - lo[2]) / g))
            if k not in key:
                key[k] = len(NV); NV.append(v)
            remap.append(key[k])
        seen, NT = set(), []
        for a, b, c in T:
            t = (remap[a], remap[b], remap[c])
            k = tuple(sorted(t))
            if len(set(t)) == 3 and k not in seen:
                seen.add(k); NT.append(t)
        if len(NT) <= limit or n < 20:
            return NV, NT
        n = int(n * 0.75)


def obj_mesh(path, body=None):
    V, T = read_obj(path)
    s = obj_scale(V, body)
    V = [(x * s, y * s, z * s) for x, y, z in V]
    V, T = simplify(V, T, 20000)   # about 15 MB of STEP; more makes Altium slow
    return V, T, s


def bbox(V):
    xs = [v[0] for v in V]; ys = [v[1] for v in V]; zs = [v[2] for v in V]
    return [min(xs), min(ys), min(zs), max(xs), max(ys), max(zs)]


def mesh_step(V, T, name, colour=(0.55, 0.56, 0.6)):
    """STEP AP214 of a triangle mesh: one planar ADVANCED_FACE per triangle with shared edges.
    A closed mesh becomes a solid, an open one a surface model; Altium, KiCad and Allegro read both."""
    E, n = [], [0]

    def add(s):
        n[0] += 1; E.append(f"#{n[0]}={s};"); return f"#{n[0]}"

    def F(v):
        s = repr(round(float(v), 6))
        if "e" in s or "E" in s:
            s = f"{float(v):.6E}"
        if "." not in s and "E" not in s:
            s += "."
        return "0." if s in ("-0.0", "-0.") else s

    q = lambda s: "'" + str(s).replace("'", "''") + "'"
    ctx = add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')")
    add(f"APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,{ctx})")
    pc = add(f"PRODUCT_CONTEXT('',{ctx},'mechanical')"); prod = add(f"PRODUCT({q(name)},{q(name)},'',({pc}))")
    pdf = add(f"PRODUCT_DEFINITION_FORMATION('','',{prod})"); pdc = add(f"PRODUCT_DEFINITION_CONTEXT('part definition',{ctx},'design')")
    pd = add(f"PRODUCT_DEFINITION('design','',{pdf},{pdc})"); pds = add(f"PRODUCT_DEFINITION_SHAPE('','',{pd})")
    lu = add("(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))"); au = add("(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))")
    su = add("(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())")
    un = add(f"UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-06),{lu},'distance_accuracy_value','confusion accuracy')")
    gc = add(f"(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(({un}))GLOBAL_UNIT_ASSIGNED_CONTEXT(({lu},{au},{su}))REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'))")
    P = lambda v: add(f"CARTESIAN_POINT('',({F(v[0])},{F(v[1])},{F(v[2])}))")
    D = lambda v: add(f"DIRECTION('',({F(v[0])},{F(v[1])},{F(v[2])}))")
    origin = add(f"AXIS2_PLACEMENT_3D('',{P((0, 0, 0))},{D((0, 0, 1))},{D((1, 0, 0))})")
    # drop zero-area triangles and merge identical vertices
    key, NV, rm = {}, [], []
    for v in V:
        k = (round(v[0], 6), round(v[1], 6), round(v[2], 6))
        if k not in key:
            key[k] = len(NV); NV.append(v)
        rm.append(key[k])
    tris = []
    for a, b, c in T:
        a, b, c = rm[a], rm[b], rm[c]
        if len({a, b, c}) < 3:
            continue
        A, B, C = NV[a], NV[b], NV[c]
        u = (B[0] - A[0], B[1] - A[1], B[2] - A[2]); w = (C[0] - A[0], C[1] - A[1], C[2] - A[2])
        nx, ny, nz = u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]
        l = math.sqrt(nx * nx + ny * ny + nz * nz)
        if l < 1e-12:
            continue
        lu_ = math.sqrt(u[0] ** 2 + u[1] ** 2 + u[2] ** 2)
        tris.append(((a, b, c), (nx / l, ny / l, nz / l), (u[0] / lu_, u[1] / lu_, u[2] / lu_)))
    if not tris:
        raise ValueError("the mesh has no usable faces")
    vp, cp = {}, {}

    def vert(i):
        if i not in vp:
            cp[i] = P(NV[i]); vp[i] = add(f"VERTEX_POINT('',{cp[i]})")
        return vp[i]

    def pt(i):
        vert(i); return cp[i]

    edges, use = {}, {}
    for (a, b, c), _, _ in tris:
        for x, y in ((a, b), (b, c), (c, a)):
            k = (min(x, y), max(x, y)); use[k] = use.get(k, 0) + 1
    closed = all(v == 2 for v in use.values())

    def edge(x, y):
        k = (min(x, y), max(x, y))
        if k not in edges:
            s, e = NV[k[0]], NV[k[1]]
            d = (e[0] - s[0], e[1] - s[1], e[2] - s[2]); l = math.sqrt(sum(t * t for t in d))
            ln = add(f"LINE('',{pt(k[0])},{add(f'VECTOR({chr(39)}{chr(39)},{D((d[0] / l, d[1] / l, d[2] / l))},{F(l)})')})")
            edges[k] = add(f"EDGE_CURVE('',{vert(k[0])},{vert(k[1])},{ln},.T.)")
        return add(f"ORIENTED_EDGE('',*,*,{edges[k]},{'.T.' if x < y else '.F.'})")

    faces = []
    for (a, b, c), nrm, ref in tris:
        loop = add(f"EDGE_LOOP('',({edge(a, b)},{edge(b, c)},{edge(c, a)}))")
        bound = add(f"FACE_OUTER_BOUND('',{loop},.T.)")
        pl = add(f"PLANE('',{add(f'AXIS2_PLACEMENT_3D({chr(39)}{chr(39)},{pt(a)},{D(nrm)},{D(ref)})')})")
        faces.append(add(f"ADVANCED_FACE('',({bound}),{pl},.T.)"))
    if closed:
        shell = add(f"CLOSED_SHELL('',({','.join(faces)}))"); item = add(f"MANIFOLD_SOLID_BREP('',{shell})")
        rep = add(f"ADVANCED_BREP_SHAPE_REPRESENTATION({q(name)},({origin},{item}),{gc})")
    else:
        shell = add(f"OPEN_SHELL('',({','.join(faces)}))"); item = add(f"SHELL_BASED_SURFACE_MODEL('',({shell}))")
        rep = add(f"MANIFOLD_SURFACE_SHAPE_REPRESENTATION({q(name)},({origin},{item}),{gc})")
    add(f"SHAPE_DEFINITION_REPRESENTATION({pds},{rep})")
    rgb = add(f"COLOUR_RGB('',{F(colour[0])},{F(colour[1])},{F(colour[2])})")
    fs = add(f"FILL_AREA_STYLE('',({add(f'FILL_AREA_STYLE_COLOUR({chr(39)}{chr(39)},{rgb})')}))")
    ss = add(f"SURFACE_SIDE_STYLE('',({add(f'SURFACE_STYLE_FILL_AREA({fs})')}))")
    psa = add(f"PRESENTATION_STYLE_ASSIGNMENT(({add(f'SURFACE_STYLE_USAGE(.BOTH.,{ss})')}))")
    sty = add(f"STYLED_ITEM('color',({psa}),{item})")
    add(f"MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',({sty}),{gc})")
    return ("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('PinNPad: mesh converted to STEP'),'2;1');\n"
            f"FILE_NAME({q(name + '.step')},'2026-01-01T00:00:00',('PinNPad'),('PinNPad'),'PinNPad','PinNPad','');\n"
            "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n"
            + "\n".join(E) + "\nENDSEC;\nEND-ISO-10303-21;\n"), closed, len(tris)
