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


# ------------------------------------------------------------------ IGES

IGES_UNITS = {1: 25.4, 2: 1.0, 3: 1.0, 4: 304.8, 5: 1609344.0, 6: 1000.0, 7: 1e6, 8: 0.0254, 9: 0.001, 10: 10.0, 11: 2.54e-5}


def iges_bbox(path):
    """Bounding box (mm) of an IGES file from its points, lines, arcs and spline control points.
    Spline control points enclose the curve or surface, so the box can be slightly large."""
    with open(path, "r", errors="ignore") as fh:
        lines = [l.rstrip("\r\n") for l in fh]
    sec = {"S": [], "G": [], "D": [], "P": []}
    for l in lines:
        if len(l) >= 73 and l[72] in sec:
            sec[l[72]].append(l)
    if not sec["D"] or not sec["P"]:
        raise ValueError("no IGES directory or parameter section - is this an IGES file?")
    g = "".join(l[:72] for l in sec["G"])
    pd, rd = ",", ";"
    if g.startswith("1H"):
        pd = g[2]
        if g[3:5] == "1H" or g[4:6] == "1H":
            i = g.index("1H", 3); rd = g[i + 2]
    gp = _iges_split(g, pd, rd)
    try:
        scale = float(gp[12].replace("D", "E")) if len(gp) > 12 and gp[12].strip() else 1.0
    except ValueError:
        scale = 1.0
    try:
        unit = IGES_UNITS.get(int(float(gp[13])), 1.0) if len(gp) > 13 and gp[13].strip() else 1.0
    except ValueError:
        unit = 1.0
    k = unit / (scale or 1.0)
    # directory entries: two lines each
    de = {}
    D = sec["D"]
    for i in range(0, len(D) - 1, 2):
        a, b = D[i], D[i + 1]
        f = lambda s, j: s[8 * j:8 * j + 8].strip()
        try:
            de[i + 1] = {"type": int(f(a, 0)), "par": int(f(a, 1)), "xf": int(f(a, 6) or 0), "status": f(a, 8).rjust(8, "0")}
        except ValueError:
            continue
    # parameter data grouped by the DE pointer in columns 66-72
    pdata = {}
    for l in sec["P"]:
        try:
            ptr = int(l[64:72])
        except ValueError:
            continue
        pdata.setdefault(ptr, []).append(l[:64])
    params = {p: _iges_split("".join(v), pd, rd) for p, v in pdata.items()}
    num = lambda s: float(s.replace("D", "E")) if s.strip() else 0.0

    def xform(ptr, pts):
        e = de.get(ptr)
        if not e or not e["xf"] or e["xf"] not in params:
            return pts
        m = [num(x) for x in params[e["xf"]][1:13]]
        if len(m) < 12:
            return pts
        return [(m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]) for x, y, z in pts]

    P = []
    for ptr, e in de.items():
        if e["status"][4:6] == "05":   # 2D parametric (curves on a surface): not model space
            continue
        p = params.get(ptr)
        if not p:
            continue
        try:
            t, v = e["type"], [num(x) for x in p[1:]]
            pts = []
            if t == 116:
                pts = [tuple(v[0:3])]
            elif t == 110:
                pts = [tuple(v[0:3]), tuple(v[3:6])]
            elif t == 100:   # arc in a plane at z = v0: centre, start, end; add the full circle box
                zt, cx, cy, sx, sy = v[0], v[1], v[2], v[3], v[4]
                r = math.hypot(sx - cx, sy - cy)
                pts = [(cx - r, cy - r, zt), (cx + r, cy + r, zt)]
            elif t == 126:
                K, M = int(v[0]), int(v[1]); a = 6 + (K + M + 2) + (K + 1)
                pts = [tuple(v[a + 3 * i:a + 3 * i + 3]) for i in range(K + 1)]
            elif t == 128:
                K1, K2, M1, M2 = int(v[0]), int(v[1]), int(v[2]), int(v[3]); n_ = (K1 + 1) * (K2 + 1)
                a = 9 + (K1 + M1 + 2) + (K2 + M2 + 2) + n_
                pts = [tuple(v[a + 3 * i:a + 3 * i + 3]) for i in range(n_)]
            pts = [q for q in pts if len(q) == 3]
            P += xform(ptr, pts)
        except (ValueError, IndexError):
            continue
    if not P:
        raise ValueError("no 3D geometry found in this IGES file")
    xs = [q[0] * k for q in P]; ys = [q[1] * k for q in P]; zs = [q[2] * k for q in P]
    return [min(xs), min(ys), min(zs), max(xs), max(ys), max(zs)], len(P)


def _iges_split(s, pd, rd):
    """Split IGES free-format parameters, honouring nHstrings."""
    out, cur, i = [], "", 0
    while i < len(s):
        c = s[i]
        m = re.match(r"(\d+)H", s[i:]) if cur.strip() == "" else None
        if m:
            n_ = int(m.group(1)); j = i + len(m.group(0))
            cur = s[j:j + n_]; i = j + n_; continue
        if c == pd:
            out.append(cur); cur = ""
        elif c == rd:
            out.append(cur); break
        else:
            cur += c
        i += 1
    return [x.strip() for x in out]


def cascadio_iges(path, glb):
    """Preview/convert IGES with cascadio when this version can do it (newer builds may)."""
    try:
        import cascadio
    except Exception:
        return False
    for fn in ("iges_to_glb", "load_iges_to_glb"):
        f = getattr(cascadio, fn, None)
        if f:
            try:
                f(path, glb)
                return os.path.exists(glb)
            except Exception:
                return False
    return False
