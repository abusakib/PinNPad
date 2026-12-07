# SPDX-License-Identifier: MIT
"""Authenticate Studio requests."""
import os
import secrets
import urllib.error
import urllib.parse
import urllib.request

from flask import Response, jsonify, redirect, request

from pinnpad.paths import WORK


KEY = secrets.token_urlsafe(24)
KEY_FILE = os.path.join(WORK, f"studio-{os.environ.get('PINPAD_PORT', 8765)}.key")   # one per port: second start, tests
NOT_HERE = ("<!doctype html><meta charset=utf-8><title>PinNPad Studio</title><body style=\"font:15px system-ui;background:#16181c;"
            "color:#ddd;display:flex;align-items:center;justify-content:center;height:90vh\"><div style=\"max-width:440px;text-align:center\">"
            "<h2 style=\"color:#fff\">PinNPad Studio</h2><p>PinNPad Studio runs in its own window. Start it from the Start menu or the "
            "desktop icon.</p></div>")


def key_url(url, key=None, **params):
    q = urllib.parse.urlencode({"k": key or KEY, **params})
    return url.rstrip("/") + "/?" + q


def running_key():
    try:
        with open(KEY_FILE, encoding="utf-8") as fh:
            return fh.read().strip()
    except OSError:
        return ""


def only_studio_window():
    k = request.cookies.get("pp_key") or request.headers.get("X-PinNPad-Key") or ""
    if k and secrets.compare_digest(k, KEY):
        return None
    q = request.args.get("k", "")
    if request.path == "/" and q and secrets.compare_digest(q, KEY):      # the window's first load: keep the key, hide it
        rest = {a: b for a, b in request.args.items() if a != "k"}
        r = redirect("/" + ("?" + urllib.parse.urlencode(rest) if rest else ""))
        r.set_cookie("pp_key", KEY, httponly=True, samesite="Strict")
        return r
    if request.path.startswith("/api/"):
        return jsonify(error="PinNPad Studio only answers its own window."), 403
    return Response(NOT_HERE, 403, mimetype="text/html")
