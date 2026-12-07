# SPDX-License-Identifier: MIT
"""Prepare imported CAD preview geometry."""
import json
import os
import re

from pinnpad.paths import WORK


MODEL_EXT = {"step": "step", "stp": "step", "obj": "obj", "igs": "igs", "iges": "igs", "x_t": "x_t", "x_b": "x_b"}
MODEL_FILE_EXT = (".step", ".igs", ".x_t", ".x_b")


def step_bbox(path):
    """Approximate bounding box of a STEP model (mm) from its CARTESIAN_POINTs."""
    with open(path, "r", errors="ignore") as fh:
        txt = fh.read()
    scale = 1.0
    if re.search(r"CONVERSION_BASED_UNIT\s*\(\s*'INCH'", txt, re.I):
        scale = 25.4
    elif re.search(r"SI_UNIT\s*\(\s*\$\s*,\s*\.METRE\.\s*\)", txt) and not re.search(r"\.MILLI\.", txt):
        scale = 1000.0
    pts = re.findall(r"CARTESIAN_POINT\s*\(\s*'[^']*'\s*,\s*\(\s*([-+0-9.Ee]+)\s*,\s*([-+0-9.Ee]+)\s*,\s*([-+0-9.Ee]+)\s*\)", txt)
    if not pts:
        raise ValueError("no geometry found - is this a STEP file?")
    xs, ys, zs = ([float(p[i]) * scale for p in pts] for i in range(3))
    return [min(xs), min(ys), min(zs), max(xs), max(ys), max(zs)], len(pts)


def _glb_triangles(path):
    """Read a .glb (as written by OpenCASCADE) into [(rgba, positions[x,y,z..], indices[..])], world transforms applied."""
    import struct
    with open(path, "rb") as fh:
        data = fh.read()
    if data[:4] != b"glTF":
        raise ValueError("not a GLB file")
    off, js, binc = 12, None, b""
    while off < len(data):
        ln, typ = struct.unpack_from("<I4s", data, off)
        chunk = data[off + 8: off + 8 + ln]
        if typ == b"JSON":
            js = json.loads(chunk.decode("utf-8"))
        elif typ == b"BIN\x00":
            binc = chunk
        off += 8 + ln
    acc, bvs = js.get("accessors", []), js.get("bufferViews", [])
    CT = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}
    NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

    def read(i):
        a = acc[i]
        bv = bvs[a["bufferView"]]
        fmt, n = CT[a["componentType"]], NC[a["type"]]
        size = struct.calcsize("<" + fmt)
        stride = bv.get("byteStride") or size * n
        base = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        out = []
        for k in range(a["count"]):
            out.extend(struct.unpack_from("<" + fmt * n, binc, base + k * stride))
        return out

    def mat_mul(A, B):
        return [sum(A[k * 4 + r] * B[c * 4 + k] for k in range(4)) for c in range(4) for r in range(4)]

    def local(nd):  # column-major 4x4
        if "matrix" in nd:
            return list(nd["matrix"])
        t = nd.get("translation", [0, 0, 0]); q = nd.get("rotation", [0, 0, 0, 1]); sc = nd.get("scale", [1, 1, 1])
        x, y, z, w = q
        R = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
             2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
             2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]
        return [R[0] * sc[0], R[1] * sc[0], R[2] * sc[0], 0, R[3] * sc[1], R[4] * sc[1], R[5] * sc[1], 0,
                R[6] * sc[2], R[7] * sc[2], R[8] * sc[2], 0, t[0], t[1], t[2], 1]

    mats = js.get("materials", [])
    out = []

    def walk(ni, M):
        nd = js["nodes"][ni]
        W = mat_mul(M, local(nd))
        if "mesh" in nd:
            for pr in js["meshes"][nd["mesh"]].get("primitives", []):
                if pr.get("mode", 4) != 4 or "POSITION" not in pr.get("attributes", {}):
                    continue
                P = read(pr["attributes"]["POSITION"])
                T = []
                for k in range(0, len(P), 3):
                    x, y, z = P[k:k + 3]
                    T += [W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13],
                          W[2] * x + W[6] * y + W[10] * z + W[14]]
                I = read(pr["indices"]) if "indices" in pr else list(range(len(P) // 3))
                col = [0.7, 0.7, 0.72, 1]
                if "material" in pr and pr["material"] < len(mats):
                    col = mats[pr["material"]].get("pbrMetallicRoughness", {}).get("baseColorFactor", col)
                out.append((col, T, I))
        for c in nd.get("children", []):
            walk(c, W)

    I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    sc = js.get("scenes", [{}])[js.get("scene", 0)] if js.get("scenes") else {"nodes": list(range(len(js.get("nodes", []))))}
    for n in sc.get("nodes", []):
        walk(n, I4)
    return out


def _fit_frame(meshes, ref):
    """glTF is usually Y-up in metres; STEP is Z-up in mm. Pick the axis mapping and scale that fit the STEP bbox."""
    X = [v for m in meshes for v in m[1][0::3]]; Y = [v for m in meshes for v in m[1][1::3]]; Z = [v for m in meshes for v in m[1][2::3]]
    gb = [min(X), min(Y), min(Z), max(X), max(Y), max(Z)]
    maps = {"yup": lambda x, y, z: (x, -z, y), "zup": lambda x, y, z: (x, y, z)}
    best = None
    for mk, fn in maps.items():
        a = fn(gb[0], gb[1], gb[2]); b = fn(gb[3], gb[4], gb[5])
        lo = [min(a[i], b[i]) for i in range(3)]; hi = [max(a[i], b[i]) for i in range(3)]
        for s in (1000.0, 1.0, 25.4, 0.001):
            err = 0.0
            for i in range(3):
                e1, e2 = (hi[i] - lo[i]) * s, ref[i + 3] - ref[i]
                err += abs(e1 - e2) / max(e2, 0.05) + abs(lo[i] * s - ref[i]) / max(e2, 0.05) * 0.2
            pref = (0 if mk == "yup" else 0.01) + (0 if s == 1000.0 else 0.02)
            if best is None or err + pref < best[0]:
                best = (err + pref, mk, s)
    return maps[best[1]], best[2]


def step_source(content):
    """__STEPFILE__:<id>[:<ext>] -> the imported (or converted) model file in the work folder."""
    m = re.fullmatch(r"__STEPFILE__:([0-9a-f]{32})(?::(step|igs|x_t|x_b))?", content.strip())
    return os.path.join(WORK, f"step_{m.group(1)}.{m.group(2) or 'step'}") if m else None
