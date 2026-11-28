"""KiCad integration: add the PinNPad library to KiCad's global library tables, and build a
Plugin and Content Manager (PCM) package of the library.

KiCad only shows libraries that are listed in its library tables (sym-lib-table, fp-lib-table in the
user configuration folder of each KiCad version). PinNPad adds its library there once; after that every
part saved to the library folder is in KiCad.
"""
import datetime, io, json, os, re, shutil, sys, zipfile

MARK = "PinNPad generated parts"
MARKS = (MARK, "Pin&Pad generated parts")       # earlier builds wrote the old name


def ours(descr):
    return any(m in (descr or "") for m in MARKS)


# ------------------------------------------------------------------ KiCad configuration folders
def config_roots():
    """Folders that hold one sub-folder per KiCad version (6.0, 7.0, 8.0, 9.0, 10.0 ...)."""
    home = os.path.expanduser("~")
    roots = []
    if os.name == "nt":
        if os.environ.get("APPDATA"):
            roots.append(os.path.join(os.environ["APPDATA"], "kicad"))
    elif sys.platform == "darwin":
        roots.append(os.path.join(home, "Library", "Preferences", "kicad"))
    else:
        roots.append(os.path.join(os.environ.get("XDG_CONFIG_HOME") or os.path.join(home, ".config"), "kicad"))
        roots.append(os.path.join(home, ".var", "app", "org.kicad.KiCad", "config", "kicad"))   # Flatpak
    return roots


def _ver_key(v):
    try:
        return tuple(int(x) for x in v.split("."))
    except ValueError:
        return (0,)


def kicad_versions():
    """[(version, config folder)] for every KiCad 6+ that has been started at least once, newest first.
    A version counts only when its global tables exist: KiCad creates them on the first start (and asks
    whether to copy the default libraries), so PinNPad must not create them itself."""
    out = {}
    env = os.environ.get("KICAD_CONFIG_HOME")
    if env and os.path.isdir(env):
        if os.path.exists(os.path.join(env, "sym-lib-table")):
            out["custom"] = env
    for r in config_roots():
        if not os.path.isdir(r):
            continue
        for v in os.listdir(r):
            d = os.path.join(r, v)
            if re.fullmatch(r"\d+\.\d+", v) and _ver_key(v) >= (6, 0) and os.path.isdir(d) and v not in out:
                if os.path.exists(os.path.join(d, "sym-lib-table")) or os.path.exists(os.path.join(d, "fp-lib-table")):
                    out[v] = d
    return sorted(out.items(), key=lambda kv: _ver_key(kv[0]) if kv[0] != "custom" else (999,), reverse=True)


# ------------------------------------------------------------------ library tables
def _entries(text):
    """(start, end, name, uri, descr) of every (lib ...) entry of a library table."""
    out, i = [], 0
    while True:
        m = re.compile(r"\(lib\b").search(text, i)
        if not m:
            return out
        j, depth, instr = m.start(), 0, False
        while j < len(text):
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
        block = text[m.start():j + 1]
        def field(k):
            f = re.search(r"\(" + k + r'\s+(?:"((?:[^"\\]|\\.)*)"|([^)\s]*))\s*\)', block)
            return (f.group(1) if f.group(1) is not None else f.group(2)) if f else ""
        out.append((m.start(), j + 1, field("name"), field("uri"), field("descr")))
        i = j + 1


def _same(a, b):
    n = lambda p: os.path.normcase(os.path.normpath(p.replace("/", os.sep))) if p else ""
    return n(a) == n(b)


def _qs(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def register_table(table, name, uri):
    """Add (or point at uri) the library `name` in one table file. Returns 'added', 'updated', 'ok'
    or raises ValueError when another library already uses the name."""
    with open(table, encoding="utf-8") as fh:
        text = fh.read()
    for a, b, n, u, d in _entries(text):
        if n != name:
            continue
        if _same(u, uri):
            return "ok"
        if not ours(d):
            raise ValueError(f'KiCad already has a different library called "{name}" ({u}). '
                             "Choose another library name in PinNPad (LIBRARY > Library name).")
        text = text[:a] + re.sub(r'\(uri\s+(?:"(?:[^"\\]|\\.)*"|[^)\s]*)\s*\)', lambda m: "(uri " + _qs(uri) + ")", text[a:b], count=1) + text[b:]
        _write_table(table, text)
        return "updated"
    entry = f"  (lib (name {_qs(name)})(type \"KiCad\")(uri {_qs(uri)})(options \"\")(descr {_qs(MARK)}))\n"
    end = text.rstrip().rfind(")")
    if end < 0:
        raise ValueError(f"{table} is not a KiCad library table")
    text = text[:end].rstrip() + "\n" + entry + text[end:]
    _write_table(table, text)
    return "added"


def _write_table(table, text):
    bak = table + ".before-pinpad"
    if not os.path.exists(bak):          # one backup of the user's table, from before PinNPad changed it
        shutil.copy(table, bak)
    tmp = table + ".pinpad-tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    os.replace(tmp, table)


def lib_paths(root, lib):
    root = os.path.abspath(os.path.expanduser(root)).replace("\\", "/")
    return f"{root}/{lib}.kicad_sym", f"{root}/{lib}.pretty"


def kicad_status(root, lib):
    """Which KiCad versions exist and whether the library is in their tables."""
    sym, fp = lib_paths(root, lib) if root else ("", "")
    vers = []
    for v, d in kicad_versions():
        st = {}
        for kind, uri in (("sym", sym), ("fp", fp)):
            t = os.path.join(d, f"{kind}-lib-table")
            st[kind] = "missing-table"
            if os.path.exists(t):
                st[kind] = "no"
                with open(t, encoding="utf-8", errors="replace") as fh:
                    for _, _, n, u, ds in _entries(fh.read()):
                        if n == lib:
                            st[kind] = "yes" if (uri and _same(u, uri)) else "moved" if ours(ds) else "other"
        vers.append(dict(version=v, folder=d, sym=st["sym"], fp=st["fp"]))
    return vers


def register(root, lib):
    """Add the library (symbols and footprints) to the global tables of every KiCad version found."""
    sym, fp = lib_paths(root, lib)
    done, errors = [], []
    vers = kicad_versions()
    # check every table first: a name clash anywhere changes nothing anywhere
    for v, d in vers:
        for kind, uri in (("sym", sym), ("fp", fp)):
            t = os.path.join(d, f"{kind}-lib-table")
            if os.path.exists(t):
                with open(t, encoding="utf-8", errors="replace") as fh:
                    for _, _, n, u, ds in _entries(fh.read()):
                        if n == lib and not _same(u, uri) and not ours(ds):
                            errors.append(f'KiCad {v} already has a different library called "{lib}" ({u}). '
                                          "Choose another library name in PinNPad (LIBRARY > Library name).")
    if errors:
        return dict(versions=[v for v, _ in vers], changed=[], errors=errors[:1])
    for v, d in vers:
        for kind, uri in (("sym", sym), ("fp", fp)):
            t = os.path.join(d, f"{kind}-lib-table")
            if not os.path.exists(t):
                continue
            try:
                r = register_table(t, lib, uri)
                if r != "ok":
                    done.append(f"KiCad {v} {'symbols' if kind == 'sym' else 'footprints'}: {r}")
            except Exception as e:
                errors.append(f"KiCad {v}: {e}")
    return dict(versions=[v for v, _ in vers], changed=done, errors=errors)


# ------------------------------------------------------------------ PCM package
def pcm_identifier(lib):
    slug = re.sub(r"[^A-Za-z0-9]+", "-", lib).strip("-").lower() or "pinpad"
    return f"io.github.pinpad.{slug}"[:50].rstrip("-.")


def _pcm_icon():
    """64x64 PNG of the app icon (KiCad shows resources/icon.png in the Plugin and Content Manager)."""
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "static", "img", "icon-64.png"), "rb") as fh:
            return fh.read()
    except OSError:
        return None


def build_pcm(root, lib, kicad_major, author="PinNPad user"):
    """A Plugin and Content Manager package (zip bytes) of the library in `root`.
    KiCad installs it with Tools > Plugin and Content Manager > Install from File and adds the libraries to its
    tables as PCM_<lib>. 3D models are referenced through ${KICAD<major>_3RD_PARTY}, so a package is made for
    one KiCad major version."""
    root = os.path.abspath(os.path.expanduser(root))
    sym = os.path.join(root, f"{lib}.kicad_sym")
    pretty = os.path.join(root, f"{lib}.pretty")
    shapes = os.path.join(root, f"{lib}.3dshapes")
    if not os.path.exists(sym) and not os.path.isdir(pretty):
        raise ValueError(f"No KiCad library {lib} in {root} yet. Save a part with Output = KiCad first.")
    ident = pcm_identifier(lib)
    major = int(kicad_major)
    var = "${KICAD%d_3RD_PARTY}" % major
    model_dir = f"{var}/3dmodels/{ident.replace('.', '_')}/{lib}.3dshapes/"
    pcm_lib = "PCM_" + lib
    buf = io.BytesIO()
    n_sym = n_fp = n_3d = 0
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        if os.path.exists(sym):
            with open(sym, encoding="utf-8") as fh:
                t = fh.read()
            # symbols name their footprint as <lib>:<footprint>; KiCad adds PCM libraries as PCM_<lib>
            t = re.sub(r'(\(property\s+"Footprint"\s+")' + re.escape(lib) + ":", lambda m: m.group(1) + pcm_lib + ":", t)
            n_sym = len(re.findall(r'^  \(symbol\s+"', t, re.M))
            z.writestr(f"symbols/{lib}.kicad_sym", t)
        if os.path.isdir(pretty):
            for f in sorted(os.listdir(pretty)):
                if not f.endswith(".kicad_mod"):
                    continue
                with open(os.path.join(pretty, f), encoding="utf-8") as fh:
                    t = fh.read()
                t = re.sub(r'\(model\s+"[^"]*?/' + re.escape(lib) + r'\.3dshapes/', lambda m: '(model "' + model_dir, t)
                z.writestr(f"footprints/{lib}.pretty/{f}", t)
                n_fp += 1
        if os.path.isdir(shapes):
            for f in sorted(os.listdir(shapes)):
                p = os.path.join(shapes, f)
                if os.path.isfile(p):
                    z.write(p, f"3dmodels/{lib}.3dshapes/{f}")
                    n_3d += 1
        icon = _pcm_icon()                               # the PinNPad icon in KiCad's Plugin and Content Manager
        if icon:
            z.writestr("resources/icon.png", icon)
        now = datetime.datetime.now()
        meta = {
            "$schema": "https://go.kicad.org/pcm/schemas/v1",
            "name": f"{lib} (PinNPad)",
            "description": f"Symbols, footprints and 3D models made with PinNPad ({n_fp} footprint{'' if n_fp == 1 else 's'})"[:150],
            "description_full": f"Library {lib} generated by PinNPad from datasheets: {n_sym} symbols, {n_fp} footprints "
                                f"(IPC-7351B), {n_3d} 3D models. Check every part against its datasheet before ordering boards.",
            "identifier": ident,
            "type": "library",
            "author": {"name": author},
            "license": "MIT",
            "versions": [{"version": now.strftime("%Y.%m.%d.%H%M"), "status": "stable",
                          "kicad_version": f"{major}.0", "kicad_version_max": f"{major}.99"}],
        }
        z.writestr("metadata.json", json.dumps(meta, indent=2))
    buf.seek(0)
    return buf, f"{lib}_kicad{major}_pcm.zip", dict(symbols=n_sym, footprints=n_fp, models=n_3d, identifier=ident)
