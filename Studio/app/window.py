# SPDX-License-Identifier: MIT
"""PinNPad Studio in its own window (no web browser).

Uses pywebview: on Windows the Edge WebView2 engine that is part of Windows 10/11, on macOS WebKit, on Linux
GTK or Qt. The Studio server runs in the background of the same program; closing the window stops it.
If pywebview or WebView2 is not available, Studio falls back to the web browser.
"""
import base64, os, sys, threading, time, webbrowser


def _data_dir():
    base = os.environ.get("LOCALAPPDATA") or os.environ.get("XDG_DATA_HOME") or os.path.join(os.path.expanduser("~"), ".local", "share")
    d = os.path.join(base, "PinNPad", "window")
    os.makedirs(d, exist_ok=True)
    return d


class Api:
    """Called from the page as window.pywebview.api.<name>(...)."""

    def __init__(self):
        # leading underscore: pywebview exposes every public attribute of this object to the page and walks into
        # it at start; a public reference to the window made the window hang ("not responding") while starting
        self._window = None

    def save_file(self, name, b64):
        """Native 'Save as' dialog; returns the chosen path, or None when cancelled."""
        import webview
        kind = getattr(getattr(webview, "FileDialog", None), "SAVE", None) or webview.SAVE_DIALOG
        ext = os.path.splitext(name)[1].lstrip(".")
        types = (f"{ext.upper()} file (*.{ext})", "All files (*.*)") if ext else ("All files (*.*)",)
        try:
            res = self._window.create_file_dialog(kind, save_filename=name, file_types=types)
        except TypeError:                      # older pywebview: no file_types for save dialogs
            res = self._window.create_file_dialog(kind, save_filename=name)
        if not res:
            return None
        path = res if isinstance(res, str) else res[0]
        with open(path, "wb") as fh:
            fh.write(base64.b64decode(b64))
        return path

    def open_external(self, url):
        """Links to web pages (datasheets, sign-in, docs) open in the normal web browser."""
        if isinstance(url, str) and url.lower().startswith(("http://", "https://")):
            webbrowser.open(url)
            return True
        return False

    def open_folder(self, path):
        if path and os.path.exists(path):
            if os.name == "nt":
                os.startfile(path if os.path.isdir(path) else os.path.dirname(path))
            else:
                webbrowser.open("file://" + (path if os.path.isdir(path) else os.path.dirname(path)))
            return True
        return False


def available():
    try:
        import webview  # noqa: F401
        return True
    except Exception:
        return False


def wait_for(port, seconds=20):
    import socket
    t = time.time()
    while time.time() - t < seconds:
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                return True
        time.sleep(0.1)
    return False


def run(url, icon=None):
    """Open url in a PinNPad window and wait until it is closed. Returns False if no window could be opened
    (the caller then uses the web browser)."""
    try:
        import webview
    except Exception:
        return False
    if os.name == "nt":
        # Studio's own taskbar identity (the installer's shortcuts carry the same id): the taskbar groups the
        # window under PinNPad Studio with its icon, not under a generic Python or WebView2 host
        try:
            import ctypes
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("PinNPad.Studio")
        except Exception:
            pass
    api = Api()
    try:
        win = webview.create_window("PinNPad Studio", url, js_api=api, width=1500, height=950,
                                    min_size=(560, 420), text_select=True, background_color="#16181b")
        api._window = win
        try:
            webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = True
            webview.settings["ALLOW_DOWNLOADS"] = True
        except Exception:
            pass
        kw = dict(private_mode=False, storage_path=_data_dir())   # keeps the page's settings between starts
        if icon and os.path.exists(icon):
            kw["icon"] = icon
        try:
            webview.start(**kw)
        except TypeError:                       # older pywebview without icon / storage options
            kw.pop("icon", None)
            webview.start(**kw)
    except Exception as e:                      # e.g. WebView2 missing: let the caller fall back to the browser
        print("Could not open the PinNPad window:", e, file=sys.stderr)
        return False
    return True
