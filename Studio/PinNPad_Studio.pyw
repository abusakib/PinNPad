# SPDX-License-Identifier: MIT
# Windowless launcher. Messages and errors go to %TEMP%\pinpad_studio\studio.log
import os, sys, tempfile
if sys.stdout is None or sys.stderr is None:
    d = os.path.join(tempfile.gettempdir(), "pinpad_studio")
    os.makedirs(d, exist_ok=True)
    sys.stdout = sys.stderr = open(os.path.join(d, "studio.log"), "a", encoding="utf-8", buffering=1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app.server import main
main()
