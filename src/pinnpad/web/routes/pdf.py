# SPDX-License-Identifier: MIT
"""Accept and preview datasheets."""
import os
import shutil
import uuid

from flask import Blueprint, jsonify, request, send_file

from pinnpad.paths import WORK
from pinnpad.services.pdf import discard_doc, read_pdf, render_page


bp = Blueprint("pdf", __name__)


@bp.post("/api/discard")
def discard():
    """Called after the part was saved: only downloaded datasheets are deleted, never the user's own files."""
    return jsonify(deleted=discard_doc((request.get_json(force=True) or {}).get("id", "")))


@bp.post("/api/localpdf")
def local_pdf():
    """Load a PDF by path (used by the Altium 'New from datasheet' button)."""
    src = (request.get_json(force=True) or {}).get("path", "")
    if not src.lower().endswith(".pdf") or not os.path.isfile(src):
        return jsonify(error="PDF not found: " + src), 404
    doc_id = uuid.uuid4().hex
    path = os.path.join(WORK, doc_id + ".pdf")
    shutil.copy(src, path)
    return read_pdf(path, os.path.basename(src))


@bp.post("/api/pdf")
def upload_pdf():
    f = request.files.get("file")
    if not f:
        return jsonify(error="no file"), 400
    doc_id = uuid.uuid4().hex
    path = os.path.join(WORK, doc_id + ".pdf")
    f.save(path)
    return read_pdf(path, f.filename)


@bp.get("/api/page/<doc_id>/<int:index>")
def page_png(doc_id, index):
    scale = min(max(float(request.args.get("scale", 1.5)), 0.2), 4)
    buf = render_page(doc_id, index, scale)
    return send_file(buf, mimetype="image/png")
