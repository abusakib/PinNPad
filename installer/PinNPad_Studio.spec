# SPDX-License-Identifier: MIT
# PyInstaller build for "PinNPad Studio.exe" (folder build: faster start, fewer antivirus false alarms).
# Run from the installer folder:  pyinstaller --noconfirm PinNPad_Studio.spec
# Output: installer\dist\PinNPad Studio\  ("PinNPad Studio.exe" + _internal\)
import os
from PyInstaller.utils.hooks import collect_all

STUDIO = os.path.abspath(os.path.join(SPECPATH, "..", "Studio"))

datas = [(os.path.join(STUDIO, "app", "static"), os.path.join("app", "static")),
         (os.path.join(STUDIO, "app", "tools"), os.path.join("app", "tools")),   # AI setup scripts
         (os.path.join(SPECPATH, "PinNPad.ico"), ".")]                            # window icon
binaries, hidden = [], ["app", "app.server", "app.cad3d", "app.kicad_lib", "app.allegro_build", "app.window", "app.partsearch"]

# PDF reading and page images; the STEP preview (cascadio + numpy) only if it is installed in the build environment
# cryptography: pdfminer imports it for every PDF (encrypted PDFs); its Rust module must be bundled completely
for pkg in ("pypdfium2", "pypdfium2_raw", "pdfplumber", "pdfminer", "cryptography", "cffi", "charset_normalizer",
            "cascadio", "numpy",
            "webview", "clr_loader", "pythonnet", "proxy_tools", "bottle"):   # own window (pywebview + WebView2)
    try:
        d, b, h = collect_all(pkg)
        datas += d; binaries += b; hidden += h
    except Exception:
        pass

# python3.dll: needed by "abi3" extension modules such as cryptography's _rust.pyd. PyInstaller does not
# always copy it, and then Windows reports "DLL load failed while importing _rust".
import sys
for dll in ("python3.dll",):
    for base in (sys.base_prefix, os.path.dirname(sys.executable)):
        p = os.path.join(base, dll)
        if os.path.isfile(p):
            binaries.append((p, "."))
            break

a = Analysis(
    [os.path.join(STUDIO, "PinNPad_Studio.pyw")],
    pathex=[STUDIO],
    binaries=binaries,
    datas=datas,
    hiddenimports=hidden,
    excludes=["tkinter", "matplotlib", "PyQt5", "PySide6", "IPython", "pytest"],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, [],
    exclude_binaries=True,
    name="PinNPad Studio",
    console=False,                 # no black window; messages go to %TEMP%\pinpad_studio\studio.log
    icon=os.path.join(SPECPATH, "PinNPad.ico"),
    version=os.path.join(SPECPATH, "version_info.txt"),
)
coll = COLLECT(exe, a.binaries, a.datas, name="PinNPad Studio")
