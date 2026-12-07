# SPDX-License-Identifier: MIT
"""Expose saved library operations."""
from flask import Blueprint, request

from pinnpad.services.library import library_delete, library_list, library_requeue, library_spec


bp = Blueprint("library", __name__)


bp.get("/api/library")(library_list)
bp.get("/api/library/spec/<name>")(library_spec)

@bp.post("/api/library/requeue")
def requeue():
    return library_requeue(request.get_json(force=True))


@bp.post("/api/library/delete")
def delete():
    return library_delete(request.get_json(force=True))
