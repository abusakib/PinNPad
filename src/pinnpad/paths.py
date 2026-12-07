# SPDX-License-Identifier: MIT
"""Resolve source, installed and writable paths."""
import os
from pathlib import Path
import sys
import tempfile

PACKAGE = Path(__file__).resolve().parent
FROZEN = bool(getattr(sys, "frozen", False))
CHECKOUT = PACKAGE.parents[1]
IN_CHECKOUT = (CHECKOUT / "pyproject.toml").is_file() and (CHECKOUT / "src/pinnpad").is_dir()
if FROZEN:
    ROOT = str(Path(sys.executable).resolve().parent)
elif IN_CHECKOUT:
    ROOT = str(CHECKOUT)
else:
    ROOT = str(Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".config") / "PinNPad")
STATIC = str(PACKAGE / "static")
TOOLS = str(PACKAGE / "resources/ai_setup")
WORK = os.path.join(tempfile.gettempdir(), "pinpad_studio")
CONFIG = str(Path.home() / ".pinpad_studio.json")
INI = os.path.join(ROOT, "PinNPad_config.ini")
ALTIUM = os.path.join(ROOT, "integrations", "altium") if IN_CHECKOUT and not FROZEN else os.path.join(ROOT, "Altium Loader")
ICON = str(PACKAGE / "resources/PinNPad.ico")
