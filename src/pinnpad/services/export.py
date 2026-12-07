# SPDX-License-Identifier: MIT
"""Write or archive generated library files."""
import io
import os
import re
import shutil
import zipfile

from pinnpad.config import load_cfg, save_cfg
from pinnpad.integrations import allegro as allegro_adapter
from pinnpad.integrations import kicad as kicad_adapter
from pinnpad.services.models import MODEL_FILE_EXT, step_source


def split_symbols(text):
    """Top-level (symbol ...) blocks of a .kicad_sym file -> {name: block}."""
    out, i, n = {}, 0, len(text)
    start = text.find("(", 1)
    i = start
    while 0 <= i < n:
        m = re.match(r'\(symbol\s+"((?:[^"\\]|\\.)*)"', text[i:])
        depth, j, instr = 0, i, False
        while j < n:
            c = text[j]
            if instr:
                if c == "\\":
                    j += 1
                elif c == '"':
                    instr = False
            elif c == '"':
                instr = True
            elif c == "(":
                depth += 1
            elif c == ")":
                depth -= 1
                if depth == 0:
                    break
            j += 1
        if m:
            out[m.group(1)] = text[i:j + 1]
        nxt = text.find("(", j + 1)
        i = nxt
    return out


def merge_symbol(lib_path, new_lib_text):
    new = split_symbols(new_lib_text)
    if os.path.exists(lib_path):
        with open(lib_path, encoding="utf-8") as fh:
            old_text = fh.read()
        head = re.match(r"\(kicad_symbol_lib(?:\s*\((?:version|generator|generator_version)[^)]*\))*", old_text)
        old = split_symbols(old_text)
        old.update(new)
        prefix = head.group(0) if head else "(kicad_symbol_lib (version 20220914) (generator pinpad)"
    else:
        old, prefix = new, "(kicad_symbol_lib (version 20220914) (generator pinpad)"
    body = "\n".join("  " + b.strip() for b in old.values())
    with open(lib_path, "w", encoding="utf-8") as fh:
        fh.write(prefix + "\n" + body + "\n)\n")
    return len(old)


def capture_olb_dir():
    """Folder for the .olb that OrCAD Capture makes from a Library XML in an Export .zip: the library folder's
    capture folder (made now, so Capture finds it); without a library folder only the file name, which Capture
    puts next to the XML."""
    d = load_cfg().get("save_dir") or ""
    if d:
        try:
            p = os.path.join(os.path.abspath(os.path.expanduser(d)), "capture", "")
            os.makedirs(p, exist_ok=True)
            return p
        except OSError:
            pass
    return ""


def export(body):
    files, part, lib = body["files"], body.get("part", "part"), body.get("lib", "PinNPad")
    safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", part) or "part"
    if body.get("save_dir"):
        root = os.path.expanduser(body["save_dir"])
        os.makedirs(root, exist_ok=True)
        written = []
        allegro = None
        if body.get("allegro_build") and any(k.startswith("allegro/") for k in files):
            # build .pad / .dra / .psm with the Cadence tools on this computer; only the finished files are kept
            tools = allegro_adapter.find_tools()
            if tools["pse"]:
                afiles = {k: v for k, v in files.items() if k.startswith("allegro/")}
                files = {k: v for k, v in files.items() if not k.startswith("allegro/")}
                allegro = allegro_adapter.build(root, afiles, step_source, tools, bool(body.get("allegro_keep")),
                                         "orcad" if body.get("allegro_product") == "orcad" else "allegro")
                if allegro["footprint"]:
                    written += [f"allegro/{allegro['footprint']}.dra", f"allegro/{allegro['footprint']}.psm"]
                written += [f"allegro/{p}.pad" for p in allegro["pads_made"]]
            else:
                allegro = dict(tools=tools, errors=["Cadence Padstack Editor not found"], footprint=None, pads_made=[], pads_reused=[], kept_il=False, scripts=True)
        for rel, content in files.items():
            if ".." in rel.replace("\\", "/").split("/"):
                continue
            if rel.endswith(".pas") or rel == "README.txt":
                continue  # library folder: Altium parts go through the loader queue (.ppart) instead
            if rel.endswith(".ppart"):
                content = content.replace("__LIBROOT__", os.path.abspath(root))
            if rel.endswith(".kicad_mod"):
                content = content.replace("__LIBROOT__", os.path.abspath(root).replace("\\", "/"))
            if rel.startswith("capture/") and rel.endswith(".xml"):
                content = content.replace("__OLBDIR__", os.path.join(os.path.abspath(root), "capture", ""))   # Capture writes the .olb next to the XML
            if rel.endswith(".kicad_sym"):
                p = os.path.join(root, f"{lib}.kicad_sym")
                count = merge_symbol(p, content)
                written.append(f"{lib}.kicad_sym ({count} symbols)")
                continue
            if rel.endswith(".json"):
                stem, ext = os.path.splitext(os.path.basename(rel))
                rel = os.path.join("specs", f"{stem}_{safe}{ext}")
            p = os.path.join(root, rel)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            src = step_source(content) if rel.lower().endswith(MODEL_FILE_EXT) else None
            if src:
                shutil.copy(src, p)
            else:
                # newline="": keep the line endings as generated (.ppart already uses CRLF)
                with open(p, "w", encoding="utf-8", newline="") as fh:
                    fh.write(content)
            written.append(rel)
        cfg = load_cfg(); cfg["save_dir"] = body["save_dir"]; cfg["lib"] = lib; save_cfg(cfg)
        kicad = None
        if body.get("kicad_register") and any(w.endswith(".kicad_sym") or w.endswith(".kicad_mod") or ".kicad_sym " in w for w in written):
            try:
                kicad = kicad_adapter.register(root, lib)
            except Exception as e:
                kicad = dict(versions=[], changed=[], errors=[str(e)])
        return dict(saved=root, files=written, kicad=kicad, allegro=allegro)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for rel, content in files.items():
            if rel.endswith(".ppart"):
                continue  # needs an absolute library path: only written by "Save into library folder"
            if rel.endswith(".kicad_mod"):
                content = content.replace("__LIBROOT__/", "${KIPRJMOD}/")
            if rel.startswith("capture/") and rel.endswith(".xml"):
                content = content.replace("__OLBDIR__", capture_olb_dir())
            src = step_source(content) if rel.lower().endswith(MODEL_FILE_EXT) else None
            if src:
                z.write(src, f"{safe}/{rel}")
                continue
            z.writestr(f"{safe}/{rel}", content)
    buf.seek(0)
    return buf, f"{safe}_library.zip"
