# SPDX-License-Identifier: MIT
"""Serve the interface and bundled assets."""
import os

from flask import Blueprint, send_from_directory

from pinnpad.paths import STATIC


bp = Blueprint("assets", __name__)


@bp.get("/")
def index():
    r = send_from_directory(STATIC, "index.html", max_age=0)
    r.headers["Cache-Control"] = "no-store"   # always load the newest UI after an update
    return r


@bp.get("/<any(css, js, img):kind>/<path:name>")
def static_file(kind, name):
    r = send_from_directory(os.path.join(STATIC, kind), name, max_age=0)
    r.headers["Cache-Control"] = "no-store"
    return r
