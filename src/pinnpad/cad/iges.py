# SPDX-License-Identifier: MIT
"""IGES dimensions and preview conversion."""
import math
import os
import re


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
