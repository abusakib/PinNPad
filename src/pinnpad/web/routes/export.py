# SPDX-License-Identifier: MIT
"""Expose library export."""
from flask import Blueprint, request, send_file

from pinnpad.services.export import export


bp = Blueprint("export", __name__)


@bp.post("/api/export")
def export_part():
    result = export(request.get_json(force=True))
    if isinstance(result, tuple):
        content, filename = result
        return send_file(content, mimetype="application/zip", as_attachment=True, download_name=filename)
    return result
