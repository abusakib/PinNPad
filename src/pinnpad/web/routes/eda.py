# SPDX-License-Identifier: MIT
"""Manage EDA integrations."""
import json
import os
import re

from flask import Blueprint, jsonify, request, send_file

from pinnpad.config import load_cfg
from pinnpad.integrations import allegro as allegro_adapter
from pinnpad.integrations import kicad
from pinnpad.services.library import lib_root


bp = Blueprint("eda", __name__)


@bp.get("/api/allegro")
def allegro_info():
    return jsonify(allegro_adapter.find_tools())


@bp.get("/api/kicad")
def kicad_info():
    cfg = load_cfg()
    root, lib = lib_root(), request.args.get("lib") or cfg.get("lib", "PinNPad")
    return jsonify(folder=root or "", lib=lib, versions=kicad.kicad_status(root, lib))


@bp.post("/api/kicad/register")
def kicad_register():
    body = request.get_json(force=True)
    root = os.path.expanduser(body.get("dir") or lib_root() or "")
    lib = re.sub(r"[^A-Za-z0-9_.\-]", "_", body.get("lib") or load_cfg().get("lib", "PinNPad"))
    if not root or not os.path.isdir(root):
        return jsonify(error="Save a part to your library folder first."), 400
    return jsonify(kicad.register(root, lib))


@bp.post("/api/kicad/pcm")
def kicad_pcm():
    body = request.get_json(force=True)
    root = os.path.expanduser(body.get("dir") or lib_root() or "")
    lib = re.sub(r"[^A-Za-z0-9_.\-]", "_", body.get("lib") or load_cfg().get("lib", "PinNPad"))
    if not root or not os.path.isdir(root):
        return jsonify(error="Save a part to your library folder first."), 400
    try:
        buf, name, info = kicad.build_pcm(root, lib, int(body.get("kicad") or 9))
    except ValueError as e:
        return jsonify(error=str(e)), 400
    r = send_file(buf, mimetype="application/zip", as_attachment=True, download_name=name)
    r.headers["X-PinNPad-Info"] = json.dumps(info)
    return r
