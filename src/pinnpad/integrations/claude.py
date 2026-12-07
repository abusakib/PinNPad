# SPDX-License-Identifier: MIT
"""Run Claude Code extraction."""
import json
import os
import re
import subprocess

from pinnpad.config import load_cfg
from pinnpad.integrations.tools import NO_WINDOW, claude_cli
from pinnpad.services.extraction import DRAWING_HOW, image_note, parse_json, prepare_datasheet, zoom_images, zoom_note


def run_claude_code(prompt, pdf, pages, task="part", extra=(), where=None):
    """Headless Claude Code: uses the user's own Claude login (Pro/Max)."""
    folder = os.path.dirname(pdf)
    txt, pagedir, n = prepare_datasheet(pdf, pages)
    hint = ", ".join(str(p + 1) for p in pages)
    zoom = zoom_images(pdf, pagedir, pages, where) if task == "drawing" else {"tiles": [], "drawing": []}
    full = (prompt + DRAWING_HOW.format(n=n, txt=txt, img=image_note(pagedir, n), hint=hint, zoom=zoom_note(zoom),
                                        attached=("PinNPad's rendering of the current drawing (open it and compare): " + ", ".join(extra)) if extra else "")) if task == "drawing" else (prompt + f"""

HOW TO WORK (the datasheet has {n} pages):
- Full text with page markers: {txt}
{image_note(pagedir, n)}
1. Use Grep on the text file to find the pin description / pin assignment table (it may span many pages),
   the package outline / mechanical drawing, the recommended land pattern / PCB layout, and the
   functional block diagram or pin diagram. Likely pages (detected automatically): {hint}.
2. Read only the page images you need: the package drawing, the land pattern and the block or pin
   diagram. Dimension values are often only printed inside the drawing.
3. Read the text of every pin-table page so that no pin is missing.
4. Answer with the JSON object only.""")
    cmd = [claude_cli(), "-p", "--output-format", "json", "--model", load_cfg().get("cc_model", "sonnet"),
           "--add-dir", folder, "--allowedTools", "Read", "Grep", "Glob"]
    # prompt goes through stdin: datasheet text is too long for a Windows command line
    proc = subprocess.run(cmd, input=full, capture_output=True, text=True, timeout=1200, cwd=folder,
                          encoding="utf-8", errors="replace", creationflags=NO_WINDOW)
    try:
        out = json.loads(proc.stdout)
    except Exception:
        out = None
    if out is None or proc.returncode != 0 or out.get("is_error"):
        msg = (out or {}).get("result") or proc.stderr or proc.stdout or "claude exited with an error"
        if re.search(r"git-bash|git bash", str(msg), re.I):
            msg = ("This Claude Code version needs Git for Windows (https://git-scm.com/downloads/win). Install it, or update "
                   "Claude Code (Settings > AI connections > Install), then try again. " + str(msg))
        elif re.search(r"login|api key|auth|credential", str(msg), re.I):
            msg = ("Claude Code is not signed in. In PinNPad Studio: Settings > AI connections > Sign in, and log in with "
                   "your Claude account. " + str(msg))
        raise RuntimeError(str(msg).strip()[:400])
    return parse_json(out.get("result", ""))
