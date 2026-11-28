# SPDX-License-Identifier: MIT
"""Write THIRD_PARTY_LICENSES.txt: the licence of every Python package bundled into PinNPad Studio.exe.

Run with the Python of the build environment (the one PyInstaller used), so the versions match the exe:
    .build-venv\\Scripts\\python.exe collect_licenses.py "dist\\PinNPad Studio\\THIRD_PARTY_LICENSES.txt"
Only the standard library is used.
"""
import os
import re
import sys
from importlib import metadata

# build tools: in the environment, but not inside the exe
NOT_BUNDLED = {"pip", "setuptools", "wheel", "pyinstaller", "pyinstaller-hooks-contrib", "altgraph", "pefile",
               "pywin32-ctypes", "packaging"}
LICENSE_FILE = re.compile(r"(^|/)(LICEN[CS]E|COPYING|NOTICE|AUTHORS|COPYRIGHT)[^/]*$|(^|/)licen[cs]es?/", re.I)

EXTRA = """\
================================================================================
Open CASCADE Technology (inside cascadio, used for the STEP 3D preview)
================================================================================
PinNPad Studio uses Open CASCADE Technology (OCCT) through the cascadio package to show
imported STEP models. Open CASCADE Technology is a trademark of OPEN CASCADE SAS.
License: GNU Lesser General Public License version 2.1 with the Open CASCADE Exception 1.0
         (SPDX: LGPL-2.1-only WITH OCCT-exception-1.0)
  License text:   https://dev.opencascade.org/resources/licensing
  OCCT source:    https://github.com/Open-Cascade-SAS/OCCT
  cascadio source (build of OCCT used in the wheel): https://github.com/mikedh/cascadio
PinNPad is open source (MIT); its complete source and build scripts are at the project's GitHub
repository, so the exe can be rebuilt with a modified OCCT / cascadio. On request, the PinNPad
maintainer provides the exact OCCT and cascadio source used for a release, for at least three
years after that release (open an issue on the GitHub repository).

================================================================================
Python
================================================================================
PinNPad Studio.exe contains the Python runtime (PSF License Agreement, SPDX: PSF-2.0).
https://docs.python.org/3/license.html
The exe is made with PyInstaller (GPL-2.0 with the PyInstaller bootloader exception, which allows
distributing the result under any licence). https://pyinstaller.org/en/stable/license.html
"""


def dist_licence(d):
    m = d.metadata
    lic = m.get("License-Expression") or ""
    if not lic:
        lic = (m.get("License") or "").strip()
        if len(lic) > 80 or "\n" in lic:   # some packages put the whole licence text here
            lic = ""
    if not lic:
        lic = ", ".join(c.split("::")[-1].strip() for c in (m.get_all("Classifier") or []) if c.startswith("License ::"))
    return lic or "see licence text below"


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "THIRD_PARTY_LICENSES.txt"
    dists = sorted({d.metadata["Name"].lower(): d for d in metadata.distributions() if d.metadata["Name"]}.values(),
                   key=lambda d: d.metadata["Name"].lower())
    dists = [d for d in dists if d.metadata["Name"].lower() not in NOT_BUNDLED]
    parts = ["Third-party software in PinNPad Studio.exe",
             "=" * 41,
             "PinNPad itself is MIT licensed (see LICENSE.txt). PinNPad Studio.exe also contains the",
             "software below. Each package is used under its own licence, reproduced in full.",
             "", "Summary", "-------"]
    for d in dists:
        parts.append(f"  {d.metadata['Name']} {d.version}  -  {dist_licence(d)}")
    parts += ["", EXTRA]
    for d in dists:
        name = f"{d.metadata['Name']} {d.version}"
        parts += ["=" * 80, name, "=" * 80, "License: " + dist_licence(d)]
        home = d.metadata.get("Home-page") or next((u.split(",", 1)[-1].strip() for u in d.metadata.get_all("Project-URL") or []), "")
        if home:
            parts.append("Project: " + home)
        texts = []
        for f in d.files or []:
            if LICENSE_FILE.search(str(f).replace("\\", "/")):
                try:
                    with open(f.locate(), encoding="utf-8", errors="replace") as fh:
                        txt = fh.read().strip()
                except OSError:
                    continue
                if txt and txt not in texts:
                    texts.append(txt)
                    parts += ["", f"--- {f} ---", txt]
        if not texts:
            body = (d.metadata.get("License") or "").strip()
            parts += ["", body if len(body) > 80 else "(no licence file in the package; see the project page)"]
        parts.append("")
    # Python's own licence file, when it exists
    for p in (os.path.join(sys.base_prefix, "LICENSE.txt"), os.path.join(sys.base_prefix, "LICENSE")):
        if os.path.isfile(p):
            with open(p, encoding="utf-8", errors="replace") as fh:
                parts += ["=" * 80, "Python " + sys.version.split()[0], "=" * 80, fh.read().strip(), ""]
            break
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\r\n") as fh:
        fh.write("\n".join(parts) + "\n")
    print(f"Wrote {out}: {len(dists)} packages")


if __name__ == "__main__":
    main()
