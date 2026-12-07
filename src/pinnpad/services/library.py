# SPDX-License-Identifier: MIT
"""Manage saved part specifications."""
import json
import os
import re
import shutil
import uuid

from pinnpad import cad
from pinnpad.config import load_cfg
from pinnpad.paths import WORK
from pinnpad.services.models import MODEL_EXT, step_bbox


class PartNotFound(FileNotFoundError):
    pass


def lib_root():
    cfg = load_cfg()
    d = os.path.expanduser(cfg.get("save_dir") or "")
    return d if d and os.path.isdir(d) else None


def _spec_path(name):
    root = lib_root()
    if not root or not re.fullmatch(r"[A-Za-z0-9_.\-]+\.json", name or ""):
        raise PartNotFound(name)
    p = os.path.join(root, "specs", name)
    if not os.path.exists(p):
        raise PartNotFound(name)
    return root, p


def library_list():
    root = lib_root()
    if not root:
        return dict(folder="", parts=[])
    out = []
    sd = os.path.join(root, "specs")
    for fn in sorted(os.listdir(sd)) if os.path.isdir(sd) else []:
        if not fn.endswith(".json"):
            continue
        try:
            with open(os.path.join(sd, fn), encoding="utf-8") as fh:
                p = (json.load(fh).get("parts") or [{}])[0]
        except Exception:
            continue
        safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", p.get("name", "")) or "part"
        q = os.path.join(root, "altium", "queue")
        altium = "waiting" if os.path.exists(os.path.join(q, safe + ".ppart")) else \
                 "added" if os.path.exists(os.path.join(q, "done", safe + ".ppart")) else ""
        out.append(dict(file=fn, name=p.get("name", ""), mpn=p.get("mpn", ""), manufacturer=p.get("manufacturer", ""),
                        category=p.get("category", ""), description=p.get("description", ""),
                        footprint=p.get("footprint_name", ""), saved=os.path.getmtime(os.path.join(sd, fn)), altium=altium))
    out.sort(key=lambda r: -r["saved"])
    return dict(folder=root, parts=out)


def library_spec(name):
    root, p = _spec_path(name)
    with open(p, encoding="utf-8") as fh:
        spec = (json.load(fh).get("parts") or [{}])[0]
    step = spec.get("step") or {}
    if step.get("file"):   # an imported STEP model saved with the part: register it again for the 3D view
        src = os.path.join(root, step["file"])
        if os.path.exists(src):
            sid = uuid.uuid4().hex
            ext = os.path.splitext(src)[1].lower().lstrip(".")
            ext = MODEL_EXT.get(ext, "step")
            dst = os.path.join(WORK, f"step_{sid}.{ext}")
            shutil.copy(src, dst)
            try:
                if ext == "step":
                    bbox, _ = step_bbox(dst)
                elif ext == "igs":
                    bbox, _ = cad.iges_bbox(dst)
                    cad.cascadio_iges(dst, os.path.join(WORK, f"step_{sid}.glb"))
                else:
                    bbox = None
                step.update(id=sid, bbox=bbox, name=step.get("name") or os.path.basename(src))
                if ext == "step" and step.get("kind") == "obj":   # the OBJ was saved as STEP: every tool uses it
                    step.update(kind="step", files={"kicad": "step", "altium": "step", "allegro": "step"})
            except Exception:
                step.clear()
    return spec


def library_requeue(body):
    """Put a part back into the Altium queue (after an update, or to add it again)."""
    root, p = _spec_path(body.get("file"))
    with open(p, encoding="utf-8") as fh:
        name = ((json.load(fh).get("parts") or [{}])[0]).get("name", "")
    safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", name) or "part"
    q = os.path.join(root, "altium", "queue")
    done = os.path.join(q, "done", safe + ".ppart")
    if not os.path.exists(done):
        return dict(error="No Altium part file for this part. Open it and press Save to library."), 404
    shutil.copy(done, os.path.join(q, safe + ".ppart"))
    return dict(ok=True)


def library_delete(body):
    """Remove a part from PinNPad's list (spec and Altium part files). Library files are not changed."""
    root, p = _spec_path(body.get("file"))
    with open(p, encoding="utf-8") as fh:
        name = ((json.load(fh).get("parts") or [{}])[0]).get("name", "")
    safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", name) or "part"
    os.remove(p)
    for f in (os.path.join(root, "altium", "queue", safe + ".ppart"), os.path.join(root, "altium", "queue", "done", safe + ".ppart")):
        if os.path.exists(f):
            os.remove(f)
    return dict(ok=True)
