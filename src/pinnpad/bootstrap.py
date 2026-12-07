# SPDX-License-Identifier: MIT
"""Start and manage the Studio process."""
import json
import os
import re
import sys
import threading
import time
import webbrowser
import urllib.error
import urllib.parse
import urllib.request

from pinnpad import BUILD
from pinnpad.config import migrate_legacy_settings, read_ini, write_ini
from pinnpad.paths import ALTIUM, FROZEN, ICON, INI, ROOT, WORK
from pinnpad.services.pdf import discard_all
from pinnpad.web.security import KEY, KEY_FILE, key_url, running_key


def write_altium_tools():
    """Point the Altium loader at this PinNPad folder (updates the PINPAD_DIR line only)."""
    configured_loader = read_ini().get("altium_loader")
    out = configured_loader or ALTIUM
    vbs = os.path.join(out, "PinNPadLoader.vbs")
    if (configured_loader or FROZEN) and os.path.exists(vbs):
        with open(vbs, encoding="utf-8", newline="") as fh:
            old = fh.read()
        line = 'Const PINPAD_DIR = "' + ROOT.replace('"', '""') + '"'
        new = re.sub(r'(?m)^Const PINPAD_DIR = ".*"(?=\r?$)', lambda m: line, old, count=1)
        if new != old:
            with open(vbs, "w", encoding="utf-8", newline="") as fh:
                fh.write(new)
    if not os.path.exists(INI):
        write_ini(read_ini())
    return out


def port_in_use(port):
    import socket
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", port)) == 0


def replace_older(url, port):
    """A Studio that is already running: if it is another build (an update was installed while it ran), stop it so
    this one starts; the same build is just shown. Returns True when the port is free now."""
    try:
        hdr = {"X-PinNPad-Key": running_key()}
        with urllib.request.urlopen(urllib.request.Request(url + "/api/status", headers=hdr), timeout=3) as r:
            running = json.loads(r.read().decode("utf-8", "replace")).get("build")
    except Exception:
        return False
    if running == BUILD:
        return False
    print(f"Stopping the running Studio (build {running}) to start build {BUILD}")
    try:
        urllib.request.urlopen(urllib.request.Request(url + "/api/quit", data=b"{}", method="POST",
                                                      headers={"Content-Type": "application/json", **hdr}), timeout=3).close()
    except Exception:
        pass
    for _ in range(50):
        if not port_in_use(port):
            return True
        time.sleep(0.1)
    return False


def main():
    import faulthandler
    from pinnpad.web import create_app

    os.makedirs(ROOT, exist_ok=True)
    migrate_legacy_settings()
    app = create_app()
    try:
        faulthandler.enable()   # a crash inside a native library prints where it happened
    except Exception:
        pass
    port = int(os.environ.get("PINPAD_PORT", 8765))
    url = f"http://127.0.0.1:{port}"
    base, extra = url, {}
    if "--open" in sys.argv:
        i = sys.argv.index("--open")
        if i + 1 < len(sys.argv):
            extra["pdf"] = os.path.abspath(sys.argv[i + 1])
    from pinnpad import window as W
    # own window (no browser) unless --browser; --no-browser = server only (tests, Altium button)
    use_window = "--browser" not in sys.argv and "--no-browser" not in sys.argv and \
        os.environ.get("PINPAD_BROWSER") != "1" and W.available()
    icon = ICON if os.path.isfile(ICON) else None
    if port_in_use(port) and not replace_older(base, port):   # already running: just show it (with its key)
        url = key_url(base, running_key(), **extra)
        if not (use_window and W.run(url, icon=icon)):
            webbrowser.open(url)
        return
    url = key_url(base, **extra)
    os.makedirs(WORK, exist_ok=True)
    with open(KEY_FILE, "w", encoding="utf-8") as fh:
        fh.write(KEY)
    discard_all()                  # datasheets downloaded in an earlier session that ended without closing normally
    try:
        print("Altium Loader folder:", write_altium_tools())
    except Exception as e:
        print("Could not write Altium tools:", e)
    from pinnpad import __version__
    print(f"PinNPad Studio {__version__} running at {base}" + ("" if use_window else "  (Ctrl+C to stop)"))
    if use_window:
        os.environ["PINPAD_WINDOW"] = "1"
        srv = threading.Thread(target=lambda: app.run(host="127.0.0.1", port=port, debug=False, use_reloader=False, threaded=True), daemon=True)
        srv.start()
        if W.wait_for(port) and W.run(url, icon=icon):
            discard_all()                     # window closed: downloaded datasheets go, then stop Studio
            os._exit(0)
        webbrowser.open(url)                  # no window possible (e.g. WebView2 missing): use the browser
        srv.join()
        return
    if "--no-browser" not in sys.argv:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    app.run(host="127.0.0.1", port=port, debug=False)
