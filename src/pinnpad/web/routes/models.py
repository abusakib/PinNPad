# SPDX-License-Identifier: MIT
"""Upload and preview imported models."""
import json
import os
import re
import subprocess
import sys
import uuid

from flask import Blueprint, abort, jsonify, request

from pinnpad import cad
from pinnpad.paths import FROZEN, WORK
from pinnpad.services.models import MODEL_EXT, _fit_frame, _glb_triangles, step_bbox


bp = Blueprint("models", __name__)


_MESH = {}


@bp.post("/api/step")
def upload_step():
    """Import a 3D model: STEP, OBJ, IGES or Parasolid. Reports which file each tool gets
    (null = that tool uses PinNPad's generic 3D model)."""
    f = request.files.get("file")
    m = re.search(r"\.(step|stp|obj|igs|iges|x_t|x_b)$", f.filename or "", re.I) if f else None
    if not m:
        return jsonify(error="choose a .step, .stp, .obj, .igs, .iges, .x_t or .x_b file"), 400
    ext = MODEL_EXT[m.group(1).lower()]
    sid = uuid.uuid4().hex
    path = os.path.join(WORK, f"step_{sid}.{ext}")
    f.save(path)
    C = cad
    try:
        if ext == "step":
            bbox, n = step_bbox(path)
            return jsonify(id=sid, name=f.filename, kind="step", bbox=bbox, points=n,
                           files={"kicad": "step", "altium": "step", "allegro": "step"})
        if ext == "obj":
            try:
                body = [float(x) for x in (request.form.get("body") or "").split(",") if x.strip()]
            except ValueError:
                body = []
            V, T, scale = C.obj_mesh(path, body)
            name = os.path.splitext(f.filename)[0]
            text, closed, nt = C.mesh_step(V, T, name)
            with open(os.path.join(WORK, f"step_{sid}.step"), "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
            with open(os.path.join(WORK, f"step_{sid}.json"), "w") as fh:
                json.dump({"scale": scale}, fh)
            unit = {1.0: "mm", 25.4: "inch", 1000.0: "m", 10.0: "cm"}.get(scale, f"x{scale}")
            note = f"OBJ read as {unit}, {nt} triangles" + ("" if closed else ", open mesh") + "; saved as STEP for all tools"
            return jsonify(id=sid, name=f.filename, kind="obj", bbox=C.bbox(V), points=len(V), note=note,
                           files={"kicad": "step", "altium": "step", "allegro": "step"})
        if ext == "igs":
            bbox, n = C.iges_bbox(path)
            glb = os.path.join(WORK, f"step_{sid}.glb")
            conv = C.cascadio_iges(path, glb)
            note = "IGES: used by KiCad as is" + ("" if conv else "; Altium and Allegro cannot read IGES, they get the generic 3D model (use a STEP or Parasolid file for them)")
            return jsonify(id=sid, name=f.filename, kind="igs", bbox=bbox, points=n, note=note,
                           files={"kicad": "igs", "altium": None, "allegro": None})
        # Parasolid: Altium reads it; there is no free reader for a preview or for KiCad
        with open(path, "rb") as fh:
            head = fh.read(4096)
        if ext == "x_t" and not re.search(rb"PARASOLID|TRANSMIT|\*\*\*\*", head, re.I):
            raise ValueError("this does not look like a Parasolid text file")
        return jsonify(id=sid, name=f.filename, kind=ext, bbox=None, points=0,
                       note="Parasolid: used by Altium as is. No preview (no free Parasolid reader); KiCad and Allegro get the generic 3D model",
                       files={"kicad": None, "altium": ext, "allegro": None})
    except Exception as e:
        return jsonify(error=str(e)), 400


@bp.post("/api/install_step_viewer")
def install_step_viewer():
    """pip install cascadio into the Python that runs Studio (one time, ~16 MB)."""
    if FROZEN:
        return jsonify(ok=False, log="The STEP viewer is part of PinNPad Studio.exe. If it does not load, download the latest release."), 500
    try:
        r = subprocess.run([sys.executable.replace("pythonw.exe", "python.exe"), "-m", "pip", "install", "--disable-pip-version-check", "--retries", "1", "--timeout", "30", "cascadio", "numpy"],
                           capture_output=True, text=True, timeout=900,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except Exception as e:
        return jsonify(ok=False, log=str(e)), 500
    import importlib
    importlib.invalidate_caches()
    try:
        import cascadio  # noqa: F401
        return jsonify(ok=True)
    except Exception as e:
        # pip may have succeeded while the module still fails to load: report the real import error
        chk = subprocess.run([sys.executable.replace("pythonw.exe", "python.exe"), "-c", "import cascadio"],
                             capture_output=True, text=True, timeout=120,
                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        if chk.returncode == 0:
            return jsonify(ok=True, restart=True)
        err = (chk.stderr.strip().splitlines() or [f"{type(e).__name__}: {e}"])[-1]
        pip = (r.stdout + "\n" + r.stderr).strip().splitlines()[-2:]
        return jsonify(ok=False, log=err, pip="\n".join(pip), python=sys.version.split()[0]), 500


@bp.get("/api/stepmesh/<sid>")
def step_mesh(sid):
    if not re.fullmatch(r"[0-9a-f]{32}", sid):
        abort(404)
    via = request.args.get("via") == "step"
    ck = sid + (":step" if via else "")
    if ck in _MESH:
        return jsonify(_MESH[ck])
    obj = os.path.join(WORK, f"step_{sid}.obj")
    if os.path.exists(obj) and not via:   # OBJ: the mesh itself, no OpenCASCADE needed
                                                                   # (?via=step reads the converted STEP instead: a test that CAD tools can read it)
        C = cad
        try:
            with open(os.path.join(WORK, f"step_{sid}.json")) as fh:
                sc = json.load(fh)["scale"]
        except Exception:
            sc = 1.0
        V, T = C.read_obj(obj)
        V, T = C.simplify([(x * sc, y * sc, z * sc) for x, y, z in V], T)
        P = [round(c, 4) for v in V for c in v]
        _MESH[ck] = {"meshes": [{"c": [0.62, 0.63, 0.66, 1], "p": P, "i": [i for t in T for i in t]}], "bbox": C.bbox(V), "tris": len(T)}
        return jsonify(_MESH[ck])
    igs = os.path.join(WORK, f"step_{sid}.igs")
    if os.path.exists(igs):
        glb = os.path.join(WORK, f"step_{sid}.glb")
        if not os.path.exists(glb):
            return jsonify(error="nopreview", detail="This cascadio version cannot read IGES: the outline is shown."), 501
        ref, _ = cad.iges_bbox(igs)
        meshes = _glb_triangles(glb)
        fn, s = _fit_frame(meshes, ref)
        res = [{"c": [round(float(c), 3) for c in col[:4]], "p": [round(t, 4) for k in range(0, len(P), 3) for t in fn(P[k] * s, P[k + 1] * s, P[k + 2] * s)], "i": I} for col, P, I in meshes]
        _MESH[ck] = {"meshes": res, "bbox": ref, "tris": sum(len(m["i"]) for m in res) // 3}
        return jsonify(_MESH[ck])
    path = os.path.join(WORK, f"step_{sid}.step")
    if not os.path.exists(path):
        if any(os.path.exists(os.path.join(WORK, f"step_{sid}.{e}")) for e in ("x_t", "x_b")):
            return jsonify(error="nopreview", detail="Parasolid files cannot be previewed: the package outline is shown."), 501
        abort(404)
    try:
        import cascadio
    except Exception as e:  # not installed, or installed but its DLLs do not load
        return jsonify(error="nocascadio", detail=f"{type(e).__name__}: {e}"), 501
    ref, _ = step_bbox(path)
    size = max(ref[3] - ref[0], ref[4] - ref[1], ref[5] - ref[2], 1.0)
    meshes = None
    for tol in (size / 400, size / 120, size / 40):
        glb = os.path.join(WORK, f"step_{sid}.glb")
        try:
            rc = cascadio.step_to_glb(path, glb, tol_linear=tol, tol_angular=0.5)
        except TypeError:
            rc = cascadio.step_to_glb(path, glb)
        if not os.path.exists(glb):
            return jsonify(error=f"STEP conversion failed ({rc})"), 500
        meshes = _glb_triangles(glb)
        if sum(len(m[2]) for m in meshes) // 3 <= 120000:
            break
    if not meshes:
        return jsonify(error="no surfaces in this STEP file"), 500
    fn, s = _fit_frame(meshes, ref)
    res, lo, hi = [], [1e9] * 3, [-1e9] * 3
    for col, P, I in meshes:
        Q = []
        for k in range(0, len(P), 3):
            v = fn(P[k] * s, P[k + 1] * s, P[k + 2] * s)
            for i in range(3):
                lo[i] = min(lo[i], v[i]); hi[i] = max(hi[i], v[i])
            Q += [round(v[0], 4), round(v[1], 4), round(v[2], 4)]
        res.append({"c": [round(float(c), 3) for c in col[:4]], "p": Q, "i": I})
    _MESH[ck] = {"meshes": res, "bbox": lo + hi, "tris": sum(len(m["i"]) for m in res) // 3}
    return jsonify(_MESH[ck])
