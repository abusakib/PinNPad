# SPDX-License-Identifier: MIT
"""Run Codex extraction."""
import os
import re
import subprocess

from pinnpad.config import load_cfg
from pinnpad.integrations.tools import NO_WINDOW, codex_cli
from pinnpad.services.extraction import DRAWING_HOW, image_note, parse_json, prepare_datasheet, zoom_images, zoom_note


def run_codex(prompt, pdf, pages, task="part", extra=(), where=None):
    """Headless OpenAI Codex CLI: uses the user's own ChatGPT login (Plus/Pro/Business...)."""
    folder = os.path.dirname(pdf)
    txt, pagedir, n = prepare_datasheet(pdf, pages)
    hint = ", ".join(str(p + 1) for p in pages)
    imgs = [os.path.join(pagedir, f"page_{p + 1}.png") for p in pages[:6]]
    imgs = [i for i in imgs if os.path.exists(i)]
    zoom = zoom_images(pdf, pagedir, pages, where) if task == "drawing" else {"tiles": [], "drawing": []}
    zimgs = zoom["drawing"] or zoom["tiles"][:9]          # attached: the enlarged drawing, else the tiles of the first page
    imgs += zimgs + list(extra)
    full = (prompt + DRAWING_HOW.format(n=n, txt=txt, img=image_note(pagedir, n), hint=hint, zoom=zoom_note(zoom),
                                        attached="The image(s) of page(s) " + hint + " are attached" + (", then enlarged parts of the drawing (" + ", ".join(os.path.basename(z) for z in zimgs) + ")" if zimgs else "") + (", and after them PinNPad's rendering of the current drawing." if extra else "."))) if task == "drawing" else (prompt + f"""

HOW TO WORK (the datasheet has {n} pages):
- Full text with page markers: {txt}
{image_note(pagedir, n)}
- The images of the most likely package / land pattern / block diagram pages ({hint}) are attached.
1. Search the text file (e.g. with findstr or Select-String) for the pin description / pin assignment table
   (it may span many pages), the package outline, the recommended land pattern and the block or pin diagram.
2. Look at the attached page images for dimension values printed inside drawings. Open other page images
   only if you need them.
3. Read the text of every pin-table page so that no pin is missing.
4. Do not change any files. Answer with the JSON object only.""")
    out_file = os.path.join(folder, "_codex_answer.txt")
    if os.path.exists(out_file):
        os.remove(out_file)
    cmd = [codex_cli(), "exec", "--skip-git-repo-check", "--sandbox", "read-only", "-o", out_file]
    model = load_cfg().get("cx_model", "").strip()
    if model:
        cmd += ["--model", model]
    if imgs:
        cmd.append("--image=" + ",".join(imgs))
    cmd.append("-")  # prompt from stdin (too long for a Windows command line)
    proc = subprocess.run(cmd, input=full, capture_output=True, text=True, timeout=1200, cwd=folder,
                          encoding="utf-8", errors="replace", creationflags=NO_WINDOW)
    answer = ""
    if os.path.exists(out_file):
        with open(out_file, encoding="utf-8", errors="replace") as fh:
            answer = fh.read()
    if not answer.strip():
        answer = proc.stdout
    if proc.returncode != 0 or not answer.strip():
        msg = proc.stderr.strip()[-600:] or proc.stdout.strip()[-600:] or "codex exited with an error"
        if re.search(r"login|log in|sign in|auth|unauthori|401|credential", msg, re.I):
            msg = ("Codex is not signed in. In PinNPad Studio: Settings > AI connections > Sign in, and log in with your "
                   "ChatGPT account. " + msg)
        raise RuntimeError(msg[:500])
    return parse_json(answer)
