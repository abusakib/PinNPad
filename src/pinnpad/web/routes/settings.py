# SPDX-License-Identifier: MIT
"""Manage Studio settings and setup."""
import os
import threading

from flask import Blueprint, abort, jsonify, request

from pinnpad import BUILD
from pinnpad.config import load_cfg, save_cfg
from pinnpad.integrations.tools import SETUP_SCRIPT, claude_cli, codex_cli, open_console
from pinnpad.paths import FROZEN, ROOT, TOOLS
from pinnpad.services.pdf import discard_all


bp = Blueprint("settings", __name__)


@bp.post("/api/ai/<tool>/<action>")
def ai_setup(tool, action):
    if tool not in SETUP_SCRIPT or action not in ("install", "login"):
        abort(404)
    script = os.path.join(TOOLS, SETUP_SCRIPT[tool])
    if not os.path.isfile(script):
        return jsonify(ok=False, error=f"Setup script missing: {script}"), 500
    try:
        open_console(script, *([] if action == "install" else ["-LoginOnly"]))
    except Exception as e:
        return jsonify(ok=False, error=str(e)), 500
    return jsonify(ok=True)


@bp.get("/about")
def about():
    """Version, licence and third-party licences (works in the exe and from source)."""
    from html import escape
    from importlib.metadata import PackageNotFoundError, distribution
    from pinnpad import __version__
    def read(*names):
        for n in names:
            for base in (ROOT, os.path.dirname(ROOT), os.path.join(ROOT, "_internal")):
                p = os.path.join(base, n)
                if os.path.isfile(p):
                    with open(p, encoding="utf-8", errors="replace") as fh:
                        return fh.read()
        if not FROZEN:
            try:
                packaged = distribution("pinnpad")
            except PackageNotFoundError:
                return ""
            for entry in packaged.files or ():
                if entry.name in names and "licenses" in entry.parts:
                    return entry.locate().read_text(encoding="utf-8")
        return ""
    own = read("LICENSE.txt", "LICENSE")
    notices = read("THIRD_PARTY_NOTICES.md")
    third = read("THIRD_PARTY_LICENSES.txt") or ("(THIRD_PARTY_LICENSES.txt is created when the exe is built. "
                                                  "When running from source, each package's licence is in its own folder.)")
    page = f"""<!doctype html><html><head><meta charset="utf-8"><title>About PinNPad</title><link rel="icon" type="image/svg+xml" href="/img/logo.svg">
<style>body{{font:14px/1.5 system-ui,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#222}}
pre{{white-space:pre-wrap;background:#f5f5f5;padding:12px;border-radius:6px;font-size:12px}}h2{{margin-top:28px}}</style></head><body>
<h1 style="display:flex;align-items:center;gap:12px"><img src="/img/logo.svg" alt="" width="40" height="40">PinNPad Studio {escape(__version__)}</h1>
<p>Datasheet to KiCad, Altium and Allegro library parts. Open source under the MIT License.
Parts you make with PinNPad are yours; the licence does not apply to them.</p>
<p>Made by <b>Md. Abu Sakib Mozumder</b> · <a href="https://github.com/abusakib" target="_blank" rel="noopener">GitHub</a> · <a href="https://www.linkedin.com/in/this-is-sakib/" target="_blank" rel="noopener">LinkedIn</a>.
Source code, releases and bug reports: <a href="https://github.com/abusakib/PinNPad" target="_blank" rel="noopener">github.com/abusakib/PinNPad</a>.</p>
<script>/* links open in the normal web browser (Studio's window is the parent page) */
document.addEventListener('click',e=>{{const a=e.target.closest('a[href^="http"]');if(!a)return;e.preventDefault();
 try{{const w=window.parent;if(w&&w.pywebview&&w.pywebview.api){{w.pywebview.api.open_external(a.href);return}}}}catch(_){{}}window.open(a.href,'_blank','noopener')}});</script>
<h2>License</h2><pre>{escape(own)}</pre>
<h2>Notices</h2><pre>{escape(notices)}</pre>
<h2>Third-party licences</h2><pre>{escape(third)}</pre></body></html>"""
    return page


@bp.post("/api/quit")
def quit_studio():
    discard_all()
    threading.Timer(0.4, lambda: os._exit(0)).start()
    return jsonify(ok=True)


@bp.get("/api/status")
def status():
    cfg = load_cfg()
    return jsonify(claude_code=bool(claude_cli()), codex=bool(codex_cli()),
                   api_key=bool(os.environ.get("ANTHROPIC_API_KEY") or cfg.get("api_key")),
                   save_dir=cfg.get("save_dir", ""), lib=cfg.get("lib", "PinNPad"),
                   model=cfg.get("model", "claude-sonnet-5-5"), build=BUILD, frozen=FROZEN,
                   setup_done=bool(cfg.get("setup_done")), windows=os.name == "nt",
                   param_template=cfg.get("param_template") or {}, mouser=bool(cfg.get("mouser_key")), digikey=bool(cfg.get("digikey_id") and cfg.get("digikey_secret")),
                   lcsc_search=cfg.get("lcsc_search", True), search_model=cfg.get("search_model", "haiku"),
                   window=bool(os.environ.get("PINPAD_WINDOW")))


@bp.post("/api/settings")
def settings():
    cfg = load_cfg()
    body = request.get_json(force=True)
    for k in ("save_dir", "lib", "model", "api_key", "cc_model", "cx_model", "setup_done", "param_template", "mouser_key",
              "digikey_id", "digikey_secret", "lcsc_search", "search_model"):
        if k in body:
            cfg[k] = body[k]
    save_cfg(cfg)
    return jsonify(ok=True)
