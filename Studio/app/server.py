"""PinNPad Studio - local web app (Flask) that turns datasheets into PCB library parts.

Run:  python -m app            (from the Studio folder; or use "Start PinNPad Studio.bat")
Runs on this computer only, in its own window (a browser that is not opened by Studio gets nothing).

AI extraction (optional, chosen in the app):
  * Claude Code  - the `claude` CLI, signed in with a Claude account
  * Codex CLI    - the `codex` CLI, signed in with a ChatGPT account
  * Claude API   - ANTHROPIC_API_KEY (pay-per-use)
  * Copy/paste   - copy the prompt into claude.ai or chatgpt.com, paste the JSON back
  * Offline      - text tables only

SPDX-License-Identifier: MIT
"""
import base64, io, json, os, re, secrets, shutil, subprocess, sys, tempfile, threading, time, urllib.parse, uuid, webbrowser, zipfile
import urllib.request, urllib.error

from flask import Flask, Response, jsonify, redirect, request, send_file, send_from_directory, abort

HERE = os.path.dirname(os.path.abspath(__file__))
FROZEN = bool(getattr(sys, "frozen", False))   # running as "PinNPad Studio.exe" (PyInstaller)
STATIC = os.path.join(sys._MEIPASS, "app", "static") if FROZEN else os.path.join(HERE, "static")
BUILD = "2026-11-28.65"   # must match STUDIO_BUILD in static/js/main.js; tells the page when an old server is still running
WORK = os.path.join(tempfile.gettempdir(), "pinpad_studio")
os.makedirs(WORK, exist_ok=True)
CONFIG = os.path.join(os.path.expanduser("~"), ".pinpad_studio.json")

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 80 * 1024 * 1024


# PinNPad folder: PinNPad_config.ini, Altium Loader\ and Studio\ (source) or "PinNPad Studio.exe" (exe build)
ROOT = os.path.dirname(os.path.abspath(sys.executable)) if FROZEN else os.path.dirname(os.path.dirname(HERE))
INI = os.path.join(ROOT, "PinNPad_config.ini")
for _old in ("PinPad_config.ini", "pinpad_config.ini"):   # earlier names of the same file: take it over
    _old = os.path.join(ROOT, _old)
    if os.path.exists(_old) and not os.path.exists(INI):
        try:
            os.replace(_old, INI)
        except OSError:
            pass

# upgrade from "libgen" (the earlier name): keep the user's settings
_OLD_INI = os.path.join(ROOT, "libgen_config.ini")
if not os.path.exists(INI) and os.path.exists(_OLD_INI):
    shutil.copyfile(_OLD_INI, INI)
_OLD_CONFIG = os.path.join(os.path.expanduser("~"), ".libgen_studio.json")
if not os.path.exists(CONFIG) and os.path.exists(_OLD_CONFIG):
    shutil.copyfile(_OLD_CONFIG, CONFIG)
INI_KEYS = {"folder": "save_dir", "name": "lib", "altium_schlib": "altium_schlib",
            "altium_pcblib": "altium_pcblib", "place_on_schematic": "place_on_schematic"}
INI_TEMPLATE = """; PinNPad configuration - shared by PinNPad Studio and the PinNPad Loader for Altium.
; Edit with any text editor, then restart PinNPad Studio / reopen the loader.

[library]
; Library folder: footprints, symbols, 3D models and the Altium queue are stored here
folder = {folder}
; Library name: <folder>\\<name>.pretty / .kicad_sym / .SchLib / .PcbLib
name = {name}
; Optional: existing Altium libraries to add parts to (empty = <folder>\\<name>.SchLib/.PcbLib)
altium_schlib = {altium_schlib}
altium_pcblib = {altium_pcblib}
; Place the part on the open schematic after adding it (true/false)
place_on_schematic = {place_on_schematic}

[altium]
; Folder with the PinNPad Loader for Altium (PinNPad_Loader.PrjScr). Empty = "Altium Loader" next to this file
altium_loader = {altium_loader}
"""


def read_ini():
    vals = {"folder": "", "name": "PinNPad", "altium_schlib": "", "altium_pcblib": "", "place_on_schematic": "true",
            "altium_loader": ""}
    if os.path.exists(INI):
        with open(INI, encoding="utf-8-sig") as fh:
            for line in fh:
                line = line.strip()
                if not line or line[0] in ";#[" or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                if k.strip() in vals:
                    vals[k.strip()] = v.strip()
    return vals


def write_ini(vals):
    with open(INI, "w", encoding="utf-8", newline="\r\n") as fh:
        fh.write(INI_TEMPLATE.format(**vals))


def load_cfg():
    try:
        with open(CONFIG) as fh:
            cfg = json.load(fh)
    except Exception:
        cfg = {}
    ini = read_ini()
    for k, ck in INI_KEYS.items():
        if ini.get(k):
            cfg[ck] = ini[k]
    return cfg


def save_cfg(cfg):
    ini = read_ini()
    for k, ck in INI_KEYS.items():
        if ck in cfg and cfg[ck] is not None:
            ini[k] = str(cfg[ck])
    write_ini(ini)
    private = {k: v for k, v in cfg.items() if k not in INI_KEYS.values()}
    with open(CONFIG, "w") as fh:
        json.dump(private, fh, indent=1)


def pdf_path(doc_id):
    if not re.fullmatch(r"[0-9a-f]{32}", doc_id or ""):
        abort(400)
    p = os.path.join(WORK, doc_id + ".pdf")
    if not os.path.exists(p):
        abort(404)
    return p


# ------------------------------------------------------------------ only Studio's own window
# Every start makes a new secret key. Studio opens its window with it once (?k=...), the page keeps it as a cookie,
# and every request without it is refused: typing http://127.0.0.1:8765 into a browser shows nothing.
KEY = secrets.token_urlsafe(24)
KEY_FILE = os.path.join(WORK, f"studio-{os.environ.get('PINPAD_PORT', 8765)}.key")   # one per port: second start, tests


def key_url(url, key=None, **params):
    q = urllib.parse.urlencode({"k": key or KEY, **params})
    return url.rstrip("/") + "/?" + q


def running_key():
    try:
        with open(KEY_FILE, encoding="utf-8") as fh:
            return fh.read().strip()
    except OSError:
        return ""


NOT_HERE = ("<!doctype html><meta charset=utf-8><title>PinNPad Studio</title><body style=\"font:15px system-ui;background:#16181c;"
            "color:#ddd;display:flex;align-items:center;justify-content:center;height:90vh\"><div style=\"max-width:440px;text-align:center\">"
            "<h2 style=\"color:#fff\">PinNPad Studio</h2><p>PinNPad Studio runs in its own window. Start it from the Start menu or the "
            "desktop icon.</p></div>")


@app.before_request
def only_studio_window():
    k = request.cookies.get("pp_key") or request.headers.get("X-PinNPad-Key") or ""
    if k and secrets.compare_digest(k, KEY):
        return None
    q = request.args.get("k", "")
    if request.path == "/" and q and secrets.compare_digest(q, KEY):      # the window's first load: keep the key, hide it
        rest = {a: b for a, b in request.args.items() if a != "k"}
        r = redirect("/" + ("?" + urllib.parse.urlencode(rest) if rest else ""))
        r.set_cookie("pp_key", KEY, httponly=True, samesite="Strict")
        return r
    if request.path.startswith("/api/"):
        return jsonify(error="PinNPad Studio only answers its own window."), 403
    return Response(NOT_HERE, 403, mimetype="text/html")


# ------------------------------------------------------------------ pages
@app.get("/")
def index():
    r = send_from_directory(STATIC, "index.html", max_age=0)
    r.headers["Cache-Control"] = "no-store"   # always load the newest UI after an update
    return r


@app.get("/<any(css, js, img):kind>/<path:name>")
def static_file(kind, name):
    r = send_from_directory(os.path.join(STATIC, kind), name, max_age=0)
    r.headers["Cache-Control"] = "no-store"
    return r


# PDFium (pypdfium2) is not thread-safe: two pages rendered at the same time (page previews in the
# browser while an extraction renders the datasheet) can crash the whole Python process.
PDF_LOCK = threading.RLock()


def _partsearch():
    try:
        from . import partsearch
    except ImportError:
        import partsearch
    return partsearch


STOPPED = set()     # download tokens the user stopped (Clear while downloading)


@app.post("/api/search/stop")
def search_stop():
    """Clear while a search or download runs: end the AI search; a download that finishes later is thrown away."""
    tok = str((request.get_json(force=True) or {}).get("token", ""))[:40]
    if tok:
        STOPPED.add(tok)
    return jsonify(stopped=_partsearch().cancel_all())


SEARCH_CACHE = {}     # (mode, part number) -> (time, results, source): repeated searches are instant


@app.post("/api/search")
def part_search():
    """Find datasheets by part number: Mouser + DigiKey (keys set) at the same time, then LCSC, then the AI on the web."""
    body = request.get_json(force=True) or {}
    q = re.sub(r"\s+", " ", str(body.get("q", ""))).strip()[:60]
    if len(q) < 2:
        return jsonify(error="Type a part number."), 400
    cfg, P = load_cfg(), _partsearch()
    # 1. distributors (fast): Mouser + DigiKey at the same time when their keys are set, then LCSC
    dkey = ("dist", q.lower())
    hit = SEARCH_CACHE.get(dkey)
    if hit and time.time() - hit[0] < 86400:
        return jsonify(results=hit[1], source=hit[2] + " (remembered)", note="")
    res, src, notes = P.distributor_search(q, cfg)
    if res:
        SEARCH_CACHE[dkey] = (time.time(), res, src)
        return jsonify(results=res, source=src, note=" ".join(n for n in notes if "found nothing" not in n))
    # 2. nobody sells it under that number: the AI searches the web
    # which AI searches: chosen in the search window (Claude fast / Claude Sonnet / ChatGPT), else the saved choice
    ai = body.get("ai") or cfg.get("search_model", "haiku")
    mode = "codex" if ai == "codex" else "claude_code"
    if mode == "codex" and not codex_cli():
        return jsonify(error=" ".join(notes + ["ChatGPT search needs the Codex CLI: Settings > AI connections > Install."])), 400
    if mode == "claude_code" and not claude_cli():
        return jsonify(error=" ".join(notes + ["Claude search needs Claude Code: Settings > AI connections. Or choose ChatGPT."])), 400
    if not mode:
        return jsonify(error=" ".join(notes + ["Searching the web needs Claude Code or Codex (Settings > AI connections); free Mouser or DigiKey keys (Settings) search the distributors."])), 400
    try:
        key = (ai, q.lower())
        hit = SEARCH_CACHE.get(key)
        if hit and time.time() - hit[0] < 86400:               # same part number today: answer at once
            return jsonify(results=hit[1], source=hit[2] + " (remembered)", note=" ".join(notes))
        fast = ai if ai in ("haiku", "sonnet") else "haiku"
        res = P.ai_search(q, mode, claude_cli, codex_cli, fast, cfg.get("cx_model", "").strip(), WORK)
        if not res and mode == "claude_code" and fast == "haiku":   # the fast model found nothing:
            res = P.ai_search(q, mode, claude_cli, codex_cli, "sonnet", "", WORK)   # one deeper try
    except P.Cancelled:
        return jsonify(error="stopped", cancelled=True), 499
    except subprocess.TimeoutExpired:
        return jsonify(error="The search took too long. Try again, or paste the datasheet link below."), 504
    except Exception as e:
        return jsonify(error=" ".join(notes + [str(e)])[:400]), 502
    src = ("Claude " + fast.capitalize()) if mode == "claude_code" else "ChatGPT (Codex)"
    if res:
        SEARCH_CACHE[key] = (time.time(), res, src)
    return jsonify(results=res, source=src, note=" ".join(notes))


@app.post("/api/fetchpdf")
def fetch_datasheet():
    """Download a datasheet into Studio's temporary folder only (deleted after the part is saved)."""
    body = request.get_json(force=True) or {}
    url, mpn = str(body.get("url", "")).strip(), str(body.get("mpn", "")).strip()
    if not url.lower().startswith(("http://", "https://")):
        return jsonify(error="Enter a link that starts with https://"), 400
    P = _partsearch()
    try:
        data, final = P.fetch_pdf(url, mpn)
    except Exception as e:
        return jsonify(error=str(e)[:400], url=url), 502
    doc_id = uuid.uuid4().hex
    path = os.path.join(WORK, doc_id + ".pdf")
    with open(path, "wb") as fh:
        fh.write(data)
    with open(os.path.join(WORK, doc_id + ".downloaded"), "w", encoding="utf-8") as fh:
        fh.write(final)
    name = re.sub(r"[^A-Za-z0-9_.\-]+", "_", mpn or os.path.basename(urllib.parse.urlparse(final).path) or "datasheet")
    if not name.lower().endswith(".pdf"):
        name += ".pdf"
    r = read_pdf(path, name)
    j = r.get_json() if hasattr(r, "get_json") else None
    if not j or "pages" not in j:
        discard_doc(doc_id)
        return r
    tok = str(body.get("token", ""))[:40]
    if tok and tok in STOPPED:                       # stopped while downloading: throw it away
        STOPPED.discard(tok)
        discard_doc(doc_id)
        return jsonify(error="stopped", cancelled=True), 499
    if P.is_certificate(j["pages"]):
        discard_doc(doc_id)
        return jsonify(error="this link gives a certificate or declaration, not the datasheet. Try another result, or paste the datasheet link"), 422
    j.update(downloaded=True, url=final, size=len(data),
             warning="" if P.pdf_mentions(j["pages"], mpn) else f"The PDF does not mention {mpn} on its first pages: check that it is the right datasheet.")
    return jsonify(j)


def discard_doc(doc_id):
    """Delete a downloaded datasheet and everything made from it (page images, text, zoom tiles)."""
    doc_id = re.sub(r"[^0-9a-f]", "", doc_id or "")[:32]
    if not doc_id or not os.path.exists(os.path.join(WORK, doc_id + ".downloaded")):
        return False
    stem = os.path.join(WORK, doc_id)
    for f in (stem + ".pdf", stem + "_text.txt", stem + ".downloaded"):
        try:
            os.remove(f)
        except OSError:
            pass
    shutil.rmtree(stem + "_pages", ignore_errors=True)
    return True


def discard_all():
    """Delete every downloaded datasheet (closing Studio, or at start after an abrupt end)."""
    n = 0
    try:
        for f in os.listdir(WORK):
            if f.endswith(".downloaded"):
                n += discard_doc(f[:-len(".downloaded")])
    except OSError:
        pass
    return n


@app.post("/api/discard")
def discard():
    """Called after the part was saved: only downloaded datasheets are deleted, never the user's own files."""
    return jsonify(deleted=discard_doc((request.get_json(force=True) or {}).get("id", "")))


def read_pdf(path, name):
    try:
        import pdfplumber
        texts = []
        with PDF_LOCK, pdfplumber.open(path) as pdf:
            for page in pdf.pages:
                texts.append(page.extract_text(layout=False) or "")
    except Exception as e:
        return jsonify(error=f"could not read PDF: {e}"), 400
    return jsonify(id=os.path.basename(path)[:32], name=name, pages=texts)


@app.post("/api/localpdf")
def local_pdf():
    """Load a PDF by path (used by the Altium 'New from datasheet' button)."""
    src = (request.get_json(force=True) or {}).get("path", "")
    if not src.lower().endswith(".pdf") or not os.path.isfile(src):
        return jsonify(error="PDF not found: " + src), 404
    doc_id = uuid.uuid4().hex
    path = os.path.join(WORK, doc_id + ".pdf")
    shutil.copy(src, path)
    return read_pdf(path, os.path.basename(src))


@app.post("/api/pdf")
def upload_pdf():
    f = request.files.get("file")
    if not f:
        return jsonify(error="no file"), 400
    doc_id = uuid.uuid4().hex
    path = os.path.join(WORK, doc_id + ".pdf")
    f.save(path)
    return read_pdf(path, f.filename)


def step_bbox(path):
    """Approximate bounding box of a STEP model (mm) from its CARTESIAN_POINTs."""
    with open(path, "r", errors="ignore") as fh:
        txt = fh.read()
    scale = 1.0
    if re.search(r"CONVERSION_BASED_UNIT\s*\(\s*'INCH'", txt, re.I):
        scale = 25.4
    elif re.search(r"SI_UNIT\s*\(\s*\$\s*,\s*\.METRE\.\s*\)", txt) and not re.search(r"\.MILLI\.", txt):
        scale = 1000.0
    pts = re.findall(r"CARTESIAN_POINT\s*\(\s*'[^']*'\s*,\s*\(\s*([-+0-9.Ee]+)\s*,\s*([-+0-9.Ee]+)\s*,\s*([-+0-9.Ee]+)\s*\)", txt)
    if not pts:
        raise ValueError("no geometry found - is this a STEP file?")
    xs, ys, zs = ([float(p[i]) * scale for p in pts] for i in range(3))
    return [min(xs), min(ys), min(zs), max(xs), max(ys), max(zs)], len(pts)


MODEL_EXT = {"step": "step", "stp": "step", "obj": "obj", "igs": "igs", "iges": "igs", "x_t": "x_t", "x_b": "x_b"}


def _allegro():
    try:
        from . import allegro_build
    except ImportError:
        import allegro_build
    return allegro_build


def _kicad():
    try:
        from . import kicad_lib
    except ImportError:
        import kicad_lib
    return kicad_lib


def _cad3d():
    try:
        from . import cad3d
    except ImportError:
        import cad3d
    return cad3d


@app.post("/api/step")
def upload_step():
    """Import a 3D model: STEP, OBJ, IGES or Parasolid. Reports which file each tool gets
    (null = that tool uses PinNPad's generic 3D model)."""
    f = request.files.get("file")
    m = re.search(r"\.(step|stp|obj|igs|iges|x_t|x_b)$", f.filename or "", re.I) if f else None
    if not m:
        return jsonify(error="choose a .step, .stp, .obj, .igs, .iges, .x_t or .x_b file"), 400
    ext = MODEL_EXT[m.group(1).lower()]
    sid = uuid.uuid4().hex
    path = os.path.join(WORK, f"step_{sid}.{ext}")
    f.save(path)
    C = _cad3d()
    try:
        if ext == "step":
            bbox, n = step_bbox(path)
            return jsonify(id=sid, name=f.filename, kind="step", bbox=bbox, points=n,
                           files={"kicad": "step", "altium": "step", "allegro": "step"})
        if ext == "obj":
            try:
                body = [float(x) for x in (request.form.get("body") or "").split(",") if x.strip()]
            except ValueError:
                body = []
            V, T, scale = C.obj_mesh(path, body)
            name = os.path.splitext(f.filename)[0]
            text, closed, nt = C.mesh_step(V, T, name)
            with open(os.path.join(WORK, f"step_{sid}.step"), "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
            with open(os.path.join(WORK, f"step_{sid}.json"), "w") as fh:
                json.dump({"scale": scale}, fh)
            unit = {1.0: "mm", 25.4: "inch", 1000.0: "m", 10.0: "cm"}.get(scale, f"x{scale}")
            note = f"OBJ read as {unit}, {nt} triangles" + ("" if closed else ", open mesh") + "; saved as STEP for all tools"
            return jsonify(id=sid, name=f.filename, kind="obj", bbox=C.bbox(V), points=len(V), note=note,
                           files={"kicad": "step", "altium": "step", "allegro": "step"})
        if ext == "igs":
            bbox, n = C.iges_bbox(path)
            glb = os.path.join(WORK, f"step_{sid}.glb")
            conv = C.cascadio_iges(path, glb)
            note = "IGES: used by KiCad as is" + ("" if conv else "; Altium and Allegro cannot read IGES, they get the generic 3D model (use a STEP or Parasolid file for them)")
            return jsonify(id=sid, name=f.filename, kind="igs", bbox=bbox, points=n, note=note,
                           files={"kicad": "igs", "altium": None, "allegro": None})
        # Parasolid: Altium reads it; there is no free reader for a preview or for KiCad
        with open(path, "rb") as fh:
            head = fh.read(4096)
        if ext == "x_t" and not re.search(rb"PARASOLID|TRANSMIT|\*\*\*\*", head, re.I):
            raise ValueError("this does not look like a Parasolid text file")
        return jsonify(id=sid, name=f.filename, kind=ext, bbox=None, points=0,
                       note="Parasolid: used by Altium as is. No preview (no free Parasolid reader); KiCad and Allegro get the generic 3D model",
                       files={"kicad": None, "altium": ext, "allegro": None})
    except Exception as e:
        return jsonify(error=str(e)), 400


# ---------- vendor STEP -> triangle mesh for the 3D preview (optional: needs "cascadio") ----------
_MESH = {}


def _glb_triangles(path):
    """Read a .glb (as written by OpenCASCADE) into [(rgba, positions[x,y,z..], indices[..])], world transforms applied."""
    import struct
    with open(path, "rb") as fh:
        data = fh.read()
    if data[:4] != b"glTF":
        raise ValueError("not a GLB file")
    off, js, binc = 12, None, b""
    while off < len(data):
        ln, typ = struct.unpack_from("<I4s", data, off)
        chunk = data[off + 8: off + 8 + ln]
        if typ == b"JSON":
            js = json.loads(chunk.decode("utf-8"))
        elif typ == b"BIN\x00":
            binc = chunk
        off += 8 + ln
    acc, bvs = js.get("accessors", []), js.get("bufferViews", [])
    CT = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}
    NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

    def read(i):
        a = acc[i]
        bv = bvs[a["bufferView"]]
        fmt, n = CT[a["componentType"]], NC[a["type"]]
        size = struct.calcsize("<" + fmt)
        stride = bv.get("byteStride") or size * n
        base = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        out = []
        for k in range(a["count"]):
            out.extend(struct.unpack_from("<" + fmt * n, binc, base + k * stride))
        return out

    def mat_mul(A, B):
        return [sum(A[k * 4 + r] * B[c * 4 + k] for k in range(4)) for c in range(4) for r in range(4)]

    def local(nd):  # column-major 4x4
        if "matrix" in nd:
            return list(nd["matrix"])
        t = nd.get("translation", [0, 0, 0]); q = nd.get("rotation", [0, 0, 0, 1]); sc = nd.get("scale", [1, 1, 1])
        x, y, z, w = q
        R = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
             2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
             2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]
        return [R[0] * sc[0], R[1] * sc[0], R[2] * sc[0], 0, R[3] * sc[1], R[4] * sc[1], R[5] * sc[1], 0,
                R[6] * sc[2], R[7] * sc[2], R[8] * sc[2], 0, t[0], t[1], t[2], 1]

    mats = js.get("materials", [])
    out = []

    def walk(ni, M):
        nd = js["nodes"][ni]
        W = mat_mul(M, local(nd))
        if "mesh" in nd:
            for pr in js["meshes"][nd["mesh"]].get("primitives", []):
                if pr.get("mode", 4) != 4 or "POSITION" not in pr.get("attributes", {}):
                    continue
                P = read(pr["attributes"]["POSITION"])
                T = []
                for k in range(0, len(P), 3):
                    x, y, z = P[k:k + 3]
                    T += [W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13],
                          W[2] * x + W[6] * y + W[10] * z + W[14]]
                I = read(pr["indices"]) if "indices" in pr else list(range(len(P) // 3))
                col = [0.7, 0.7, 0.72, 1]
                if "material" in pr and pr["material"] < len(mats):
                    col = mats[pr["material"]].get("pbrMetallicRoughness", {}).get("baseColorFactor", col)
                out.append((col, T, I))
        for c in nd.get("children", []):
            walk(c, W)

    I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    sc = js.get("scenes", [{}])[js.get("scene", 0)] if js.get("scenes") else {"nodes": list(range(len(js.get("nodes", []))))}
    for n in sc.get("nodes", []):
        walk(n, I4)
    return out


def _fit_frame(meshes, ref):
    """glTF is usually Y-up in metres; STEP is Z-up in mm. Pick the axis mapping and scale that fit the STEP bbox."""
    X = [v for m in meshes for v in m[1][0::3]]; Y = [v for m in meshes for v in m[1][1::3]]; Z = [v for m in meshes for v in m[1][2::3]]
    gb = [min(X), min(Y), min(Z), max(X), max(Y), max(Z)]
    maps = {"yup": lambda x, y, z: (x, -z, y), "zup": lambda x, y, z: (x, y, z)}
    best = None
    for mk, fn in maps.items():
        a = fn(gb[0], gb[1], gb[2]); b = fn(gb[3], gb[4], gb[5])
        lo = [min(a[i], b[i]) for i in range(3)]; hi = [max(a[i], b[i]) for i in range(3)]
        for s in (1000.0, 1.0, 25.4, 0.001):
            err = 0.0
            for i in range(3):
                e1, e2 = (hi[i] - lo[i]) * s, ref[i + 3] - ref[i]
                err += abs(e1 - e2) / max(e2, 0.05) + abs(lo[i] * s - ref[i]) / max(e2, 0.05) * 0.2
            pref = (0 if mk == "yup" else 0.01) + (0 if s == 1000.0 else 0.02)
            if best is None or err + pref < best[0]:
                best = (err + pref, mk, s)
    return maps[best[1]], best[2]


@app.post("/api/install_step_viewer")
def install_step_viewer():
    """pip install cascadio into the Python that runs Studio (one time, ~16 MB)."""
    if FROZEN:
        return jsonify(ok=False, log="The STEP viewer is part of PinNPad Studio.exe. If it does not load, download the latest release."), 500
    try:
        r = subprocess.run([sys.executable.replace("pythonw.exe", "python.exe"), "-m", "pip", "install", "--disable-pip-version-check", "--retries", "1", "--timeout", "30", "cascadio", "numpy"],
                           capture_output=True, text=True, timeout=900,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except Exception as e:
        return jsonify(ok=False, log=str(e)), 500
    import importlib
    importlib.invalidate_caches()
    try:
        import cascadio  # noqa: F401
        return jsonify(ok=True)
    except Exception as e:
        # pip may have succeeded while the module still fails to load: report the real import error
        chk = subprocess.run([sys.executable.replace("pythonw.exe", "python.exe"), "-c", "import cascadio"],
                             capture_output=True, text=True, timeout=120,
                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        if chk.returncode == 0:
            return jsonify(ok=True, restart=True)
        err = (chk.stderr.strip().splitlines() or [f"{type(e).__name__}: {e}"])[-1]
        pip = (r.stdout + "\n" + r.stderr).strip().splitlines()[-2:]
        return jsonify(ok=False, log=err, pip="\n".join(pip), python=sys.version.split()[0]), 500


@app.get("/api/stepmesh/<sid>")
def step_mesh(sid):
    if not re.fullmatch(r"[0-9a-f]{32}", sid):
        abort(404)
    via = request.args.get("via") == "step"
    ck = sid + (":step" if via else "")
    if ck in _MESH:
        return jsonify(_MESH[ck])
    obj = os.path.join(WORK, f"step_{sid}.obj")
    if os.path.exists(obj) and not via:   # OBJ: the mesh itself, no OpenCASCADE needed
                                                                   # (?via=step reads the converted STEP instead: a test that CAD tools can read it)
        C = _cad3d()
        try:
            with open(os.path.join(WORK, f"step_{sid}.json")) as fh:
                sc = json.load(fh)["scale"]
        except Exception:
            sc = 1.0
        V, T = C.read_obj(obj)
        V, T = C.simplify([(x * sc, y * sc, z * sc) for x, y, z in V], T)
        P = [round(c, 4) for v in V for c in v]
        _MESH[ck] = {"meshes": [{"c": [0.62, 0.63, 0.66, 1], "p": P, "i": [i for t in T for i in t]}], "bbox": C.bbox(V), "tris": len(T)}
        return jsonify(_MESH[ck])
    igs = os.path.join(WORK, f"step_{sid}.igs")
    if os.path.exists(igs):
        glb = os.path.join(WORK, f"step_{sid}.glb")
        if not os.path.exists(glb):
            return jsonify(error="nopreview", detail="This cascadio version cannot read IGES: the outline is shown."), 501
        ref, _ = _cad3d().iges_bbox(igs)
        meshes = _glb_triangles(glb)
        fn, s = _fit_frame(meshes, ref)
        res = [{"c": [round(float(c), 3) for c in col[:4]], "p": [round(t, 4) for k in range(0, len(P), 3) for t in fn(P[k] * s, P[k + 1] * s, P[k + 2] * s)], "i": I} for col, P, I in meshes]
        _MESH[ck] = {"meshes": res, "bbox": ref, "tris": sum(len(m["i"]) for m in res) // 3}
        return jsonify(_MESH[ck])
    path = os.path.join(WORK, f"step_{sid}.step")
    if not os.path.exists(path):
        if any(os.path.exists(os.path.join(WORK, f"step_{sid}.{e}")) for e in ("x_t", "x_b")):
            return jsonify(error="nopreview", detail="Parasolid files cannot be previewed: the package outline is shown."), 501
        abort(404)
    try:
        import cascadio
    except Exception as e:  # not installed, or installed but its DLLs do not load
        return jsonify(error="nocascadio", detail=f"{type(e).__name__}: {e}"), 501
    ref, _ = step_bbox(path)
    size = max(ref[3] - ref[0], ref[4] - ref[1], ref[5] - ref[2], 1.0)
    meshes = None
    for tol in (size / 400, size / 120, size / 40):
        glb = os.path.join(WORK, f"step_{sid}.glb")
        try:
            rc = cascadio.step_to_glb(path, glb, tol_linear=tol, tol_angular=0.5)
        except TypeError:
            rc = cascadio.step_to_glb(path, glb)
        if not os.path.exists(glb):
            return jsonify(error=f"STEP conversion failed ({rc})"), 500
        meshes = _glb_triangles(glb)
        if sum(len(m[2]) for m in meshes) // 3 <= 120000:
            break
    if not meshes:
        return jsonify(error="no surfaces in this STEP file"), 500
    fn, s = _fit_frame(meshes, ref)
    res, lo, hi = [], [1e9] * 3, [-1e9] * 3
    for col, P, I in meshes:
        Q = []
        for k in range(0, len(P), 3):
            v = fn(P[k] * s, P[k + 1] * s, P[k + 2] * s)
            for i in range(3):
                lo[i] = min(lo[i], v[i]); hi[i] = max(hi[i], v[i])
            Q += [round(v[0], 4), round(v[1], 4), round(v[2], 4)]
        res.append({"c": [round(float(c), 3) for c in col[:4]], "p": Q, "i": I})
    _MESH[ck] = {"meshes": res, "bbox": lo + hi, "tris": sum(len(m["i"]) for m in res) // 3}
    return jsonify(_MESH[ck])


MODEL_FILE_EXT = (".step", ".igs", ".x_t", ".x_b")


def step_source(content):
    """__STEPFILE__:<id>[:<ext>] -> the imported (or converted) model file in the work folder."""
    m = re.fullmatch(r"__STEPFILE__:([0-9a-f]{32})(?::(step|igs|x_t|x_b))?", content.strip())
    return os.path.join(WORK, f"step_{m.group(1)}.{m.group(2) or 'step'}") if m else None


@app.get("/api/page/<doc_id>/<int:index>")
def page_png(doc_id, index):
    import pypdfium2 as pdfium
    scale = min(max(float(request.args.get("scale", 1.5)), 0.2), 4)
    with PDF_LOCK:
        doc = pdfium.PdfDocument(pdf_path(doc_id))
        try:
            if not 0 <= index < len(doc):
                abort(404)
            img = doc[index].render(scale=scale).to_pil()
        finally:
            doc.close()
    buf = io.BytesIO()
    img.save(buf, "PNG")
    buf.seek(0)
    return send_file(buf, mimetype="image/png")


# ------------------------------------------------------------------ AI
def fresh_path():
    """PATH as Windows has it now. A tool installed while Studio runs is not in Studio's own PATH yet."""
    parts = os.environ.get("PATH", "").split(os.pathsep)
    if os.name == "nt":
        # where the official installers and PinNPad's setup scripts put claude.exe / codex.exe
        # (some PCs have a HOME variable that differs from the user folder; Claude's installer follows HOME)
        parts += [os.path.join(os.path.expanduser("~"), ".local", "bin"),
                  os.path.join(os.environ.get("HOME", os.path.expanduser("~")), ".local", "bin"),
                  os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "Codex"),
                  os.path.join(os.environ.get("APPDATA", ""), "npm")]
        try:
            import winreg
            for root, key in ((winreg.HKEY_CURRENT_USER, r"Environment"),
                              (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment")):
                try:
                    with winreg.OpenKey(root, key) as k:
                        parts += os.path.expandvars(winreg.QueryValueEx(k, "Path")[0]).split(os.pathsep)
                except OSError:
                    pass
        except ImportError:
            pass
    home = os.path.expanduser("~")
    parts += [os.path.join(home, ".local", "bin"),                        # Claude Code native installer
              os.path.join(os.environ.get("APPDATA", ""), "npm"),         # npm -g
              os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "OpenAI", "Codex", "bin"),
              os.path.join(home, ".codex", "bin")]
    seen, out = set(), []
    for d in parts:
        if d and d.lower() not in seen:
            seen.add(d.lower()); out.append(d)
    return os.pathsep.join(out)


def _tool(name):
    p = shutil.which(name) or shutil.which(name, path=fresh_path())
    if p and os.name == "nt":
        os.environ["PATH"] = fresh_path()   # so the tool itself finds node / git installed meanwhile
    return p


def claude_cli():
    return _tool("claude")


def codex_cli():
    return _tool("codex")


# ------------------------------------------------------------------ AI setup (install / sign in)
# The install and sign-in steps are PowerShell scripts in app/tools. They run in the Windows PowerShell 5.1 that
# every Windows 10/11 PC has, so no Node.js, npm or PowerShell 7 is needed. The installer runs the same scripts.
TOOLS = os.path.join(os.path.dirname(STATIC), "tools")
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)   # no black window flashing up for each extraction
SETUP_SCRIPT = {"claude": "install-claude.ps1", "codex": "install-codex.ps1"}


def open_console(script, *args):
    """Show a PowerShell window the user can watch (installers and sign-in need the user)."""
    if os.name != "nt":
        raise RuntimeError("Only available on Windows.")
    subprocess.Popen(["powershell", "-NoProfile", "-NoExit", "-ExecutionPolicy", "Bypass", "-File", script, *args],
                     cwd=os.path.expanduser("~"), creationflags=getattr(subprocess, "CREATE_NEW_CONSOLE", 0))


@app.post("/api/ai/<tool>/<action>")
def ai_setup(tool, action):
    if tool not in SETUP_SCRIPT or action not in ("install", "login"):
        abort(404)
    script = os.path.join(TOOLS, SETUP_SCRIPT[tool])
    if not os.path.isfile(script):
        return jsonify(ok=False, error=f"Setup script missing: {script}"), 500
    try:
        open_console(script, *([] if action == "install" else ["-LoginOnly"]))
    except Exception as e:
        return jsonify(ok=False, error=str(e)), 500
    return jsonify(ok=True)


@app.get("/about")
def about():
    """Version, licence and third-party licences (works in the exe and from source)."""
    from html import escape
    from . import __version__
    def read(*names):
        for n in names:
            for base in (ROOT, os.path.dirname(ROOT), os.path.join(ROOT, "_internal")):
                p = os.path.join(base, n)
                if os.path.isfile(p):
                    with open(p, encoding="utf-8", errors="replace") as fh:
                        return fh.read()
        return ""
    own = read("LICENSE.txt", "LICENSE")
    notices = read("THIRD_PARTY_NOTICES.md")
    third = read("THIRD_PARTY_LICENSES.txt") or ("(THIRD_PARTY_LICENSES.txt is created when the exe is built. "
                                                  "When running from source, each package's licence is in its own folder.)")
    page = f"""<!doctype html><html><head><meta charset="utf-8"><title>About PinNPad</title><link rel="icon" type="image/svg+xml" href="/img/logo.svg">
<style>body{{font:14px/1.5 system-ui,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#222}}
pre{{white-space:pre-wrap;background:#f5f5f5;padding:12px;border-radius:6px;font-size:12px}}h2{{margin-top:28px}}</style></head><body>
<h1 style="display:flex;align-items:center;gap:12px"><img src="/img/logo.svg" alt="" width="40" height="40">PinNPad Studio {escape(__version__)}</h1>
<p>Datasheet to KiCad, Altium and Allegro library parts. Open source under the MIT License.
Parts you make with PinNPad are yours; the licence does not apply to them.</p>
<p>Made by <b>Md. Abu Sakib Mozumder</b> · <a href="https://github.com/abusakib" target="_blank" rel="noopener">GitHub</a> · <a href="https://www.linkedin.com/in/this-is-sakib/" target="_blank" rel="noopener">LinkedIn</a>.
Source code, releases and bug reports: <a href="https://github.com/abusakib/PinNPad" target="_blank" rel="noopener">github.com/abusakib/PinNPad</a>.</p>
<script>/* links open in the normal web browser (Studio's window is the parent page) */
document.addEventListener('click',e=>{{const a=e.target.closest('a[href^="http"]');if(!a)return;e.preventDefault();
 try{{const w=window.parent;if(w&&w.pywebview&&w.pywebview.api){{w.pywebview.api.open_external(a.href);return}}}}catch(_){{}}window.open(a.href,'_blank','noopener')}});</script>
<h2>License</h2><pre>{escape(own)}</pre>
<h2>Notices</h2><pre>{escape(notices)}</pre>
<h2>Third-party licences</h2><pre>{escape(third)}</pre></body></html>"""
    return page


@app.post("/api/quit")
def quit_studio():
    discard_all()
    threading.Timer(0.4, lambda: os._exit(0)).start()
    return jsonify(ok=True)


@app.get("/api/status")
def status():
    cfg = load_cfg()
    return jsonify(claude_code=bool(claude_cli()), codex=bool(codex_cli()),
                   api_key=bool(os.environ.get("ANTHROPIC_API_KEY") or cfg.get("api_key")),
                   save_dir=cfg.get("save_dir", ""), lib=cfg.get("lib", "PinNPad"),
                   model=cfg.get("model", "claude-sonnet-5-5"), build=BUILD, frozen=FROZEN,
                   setup_done=bool(cfg.get("setup_done")), windows=os.name == "nt",
                   param_template=cfg.get("param_template") or {}, mouser=bool(cfg.get("mouser_key")), digikey=bool(cfg.get("digikey_id") and cfg.get("digikey_secret")),
                   lcsc_search=cfg.get("lcsc_search", True), search_model=cfg.get("search_model", "haiku"),
                   window=bool(os.environ.get("PINPAD_WINDOW")))


@app.post("/api/settings")
def settings():
    cfg = load_cfg()
    body = request.get_json(force=True)
    for k in ("save_dir", "lib", "model", "api_key", "cc_model", "cx_model", "setup_done", "param_template", "mouser_key",
              "digikey_id", "digikey_secret", "lcsc_search", "search_model"):
        if k in body:
            cfg[k] = body[k]
    save_cfg(cfg)
    return jsonify(ok=True)


def parse_json(text):
    text = text.strip()
    m = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if m:
        text = m.group(1)
    a, b = text.find("{"), text.rfind("}")
    if a < 0 or b < a:
        raise ValueError("no JSON object in the answer")
    return json.loads(text[a:b + 1])


PKG_WORDS = re.compile(r"package (outline|dimension|drawing|information|mechanical)|mechanical (data|drawing|dimension)|"
                       r"land pattern|footprint|pcb layout|recommended (pad|land|footprint)|ball (map|diameter|assignment)|"
                       r"pin (assignment|description|configuration|diagram|map)|pinout|top view|bottom view", re.I)


def page_render_order(txt, n, pages, budget=300):
    """Pages to render as images. Long datasheets (hundreds of pages) put the package drawing near the end,
    so render the chosen pages first, then pages that mention packages / pins, then the end, then the rest."""
    if n <= budget:
        return list(range(n))
    order, seen = [], set()
    def add(i):
        if 0 <= i < n and i not in seen:
            seen.add(i); order.append(i)
    for i in pages:
        add(i)
    try:
        with open(txt, encoding="utf-8") as fh:
            parts = fh.read().split("===== PAGE ")[1:]
        for k, part in enumerate(parts):
            if PKG_WORDS.search(part[:4000]):
                add(k)
    except OSError:
        pass
    for i in range(max(0, n - 20), n):
        add(i)
    for i in range(n):
        add(i)
    return order[:budget]


def prepare_datasheet(pdf, pages):
    """Full text file with page markers + one PNG per page, for the AI command-line tools."""
    stem = os.path.splitext(pdf)[0]
    pagedir = stem + "_pages"
    os.makedirs(pagedir, exist_ok=True)
    # 1. full text with page markers, so Claude can search it (Grep) instead of reading it all
    txt = stem + "_text.txt"
    if not os.path.exists(txt):
        import pdfplumber
        with PDF_LOCK, pdfplumber.open(pdf) as doc, open(txt, "w", encoding="utf-8") as fh:
            for i, page in enumerate(doc.pages):
                fh.write(f"\n===== PAGE {i + 1} =====\n{page.extract_text() or ''}\n")
    # 2. an image of every page (drawings, dimension tables printed as pictures, block diagrams)
    try:
        import pypdfium2 as pdfium
        with PDF_LOCK:
            doc = pdfium.PdfDocument(pdf)
            try:
                n = len(doc)
                for i in page_render_order(txt, n, pages):
                    out = os.path.join(pagedir, f"page_{i + 1}.png")
                    if not os.path.exists(out):
                        doc[i].render(scale=2.0 if i in pages else 1.6).to_pil().save(out)
            finally:
                doc.close()
    except Exception:
        n = 0
    return txt, pagedir, n


def image_note(pagedir, n):
    """Tell the AI which page images exist, so it does not try to render pages itself."""
    have = sorted(int(m.group(1)) for f in os.listdir(pagedir) if (m := re.fullmatch(r"page_(\d+)\.png", f)))
    if len(have) >= n:
        return f"- One image per page: {pagedir}{os.sep}page_<N>.png (all {n} pages)"
    runs, a = [], None
    for k, p in enumerate(have):
        if a is None:
            a = p
        if k + 1 == len(have) or have[k + 1] != p + 1:
            runs.append(f"{a}" if a == p else f"{a}-{p}")
            a = None
    return (f"- Page images: {pagedir}{os.sep}page_<N>.png, available for pages {', '.join(runs)}. "
            "These include the package, pin and land pattern pages. Do not try to render PDF pages yourself.")


DRAWING_HOW = """

HOW TO WORK (the datasheet has {n} pages; this is ONLY about the schematic symbol drawing):
- Full text with page markers: {txt}
{img}
{zoom}
{attached}
1. Open the page image(s) {hint} and find the drawing of the chip as a box with its pins on the edges
   (functional block diagram, simplified schematic, pin diagram). If it is not there, search the text for
   "block diagram" or "simplified schematic" and open that page image.
2. Measure carefully, using the zoomed images for small things: the box corners first, then every pin position along its edge, then each element
   inside the box (wires, blocks, transistors, diodes, resistors, capacitors, inductors, amplifiers,
   junction dots, labels).
3. Check your work before answering: look at the image again and compare every coordinate; every pin of the
   drawing is listed once with the right side; every wire that touches a pin ends exactly at that pin on the
   box edge; wires that cross without a dot are not joined; nothing is drawn outside the box; every
   transistor, diode and gate was judged on its own (nmos / pmos by the arrow, diode direction, bubbles),
   not copied from a similar one.
4. Answer with the JSON object only."""


def save_extra_images(urls, folder):
    """PNG images sent by Studio (e.g. its rendering of a symbol drawing) -> files the AI can open."""
    out = []
    for k, u in enumerate(urls[:3]):
        m = re.match(r"data:image/png;base64,(.+)", str(u), re.S)
        if not m:
            continue
        path = os.path.join(folder, f"render_{uuid.uuid4().hex[:8]}_{k}.png")   # next to the PDF: the AI may read there
        with open(path, "wb") as fh:
            fh.write(base64.b64decode(m.group(1)))
        out.append(path)
    return out


def zoom_images(pdf, pagedir, pages, where=None):
    """Zoomed-in images of the drawing page(s), so the AI can read small text, dots, arrows and tiny parts.
    Every page gets 3 x 3 overlapping tiles (zoom_<N>_r<row>c<col>.png, about 2.5x the page image). When the
    AI said where the drawing is (page + box in percent of the page), that region is also rendered on its own
    (zoom_<N>_drawing.png) and, if it is big, in four overlapping quarters (zoom_<N>_drawing_<1-4>.png)."""
    made = {"tiles": [], "drawing": []}
    try:
        import pypdfium2 as pdfium
        wp = None
        if isinstance(where, dict):
            try:
                wp = int(where.get("page")) - 1
                bx = [min(max(float(v), 0.0), 100.0) / 100 for v in where.get("box")][:4]
                if len(bx) < 4 or bx[2] - bx[0] < .03 or bx[3] - bx[1] < .03:
                    wp = None
            except Exception:
                wp = None
        todo = list(dict.fromkeys(([wp] if wp is not None else []) + list(pages)))[:2]
        with PDF_LOCK:
            doc = pdfium.PdfDocument(pdf)
            try:
                for i in todo:
                    if not 0 <= i < len(doc):
                        continue
                    big = None
                    for r in range(3):
                        for c in range(3):
                            out = os.path.join(pagedir, f"zoom_{i + 1}_r{r + 1}c{c + 1}.png")
                            if not os.path.exists(out):
                                if big is None:
                                    big = doc[i].render(scale=5.0).to_pil()
                                W, H = big.size
                                x0, y0 = int(c * .3 * W), int(r * .3 * H)
                                big.crop((x0, y0, min(W, x0 + int(.4 * W)), min(H, y0 + int(.4 * H)))).save(out)
                            made["tiles"].append(out)
                    if i == wp:
                        pw, ph = doc[i].get_size()
                        l, t, rr, b = bx[0] - .02, bx[1] - .02, bx[2] + .02, bx[3] + .02
                        l, t, rr, b = max(0, l), max(0, t), min(1, rr), min(1, b)
                        sc = min(8.0, max(2.0, 2400 / max((rr - l) * pw, (b - t) * ph)))
                        img = doc[i].render(scale=sc).to_pil()
                        W, H = img.size
                        crop = img.crop((int(l * W), int(t * H), int(rr * W), int(b * H)))
                        out = os.path.join(pagedir, f"zoom_{i + 1}_drawing.png")
                        crop.save(out)
                        made["drawing"].append(out)
                        if max((rr - l) * pw, (b - t) * ph) > 250:       # big drawing: quarters as well
                            cw, ch = crop.size
                            for k, (qx, qy) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
                                x0, y0 = int(qx * .45 * cw), int(qy * .45 * ch)
                                q = os.path.join(pagedir, f"zoom_{i + 1}_drawing_{k + 1}.png")
                                crop.crop((x0, y0, min(cw, x0 + int(.55 * cw)), min(ch, y0 + int(.55 * ch)))).save(q)
                                made["drawing"].append(q)
            finally:
                doc.close()
    except Exception:
        pass
    return made


def zoom_note(made):
    if not made["tiles"] and not made["drawing"]:
        return ""
    s = "- ZOOM IN when details are small (thin wires, dots, arrowheads, small resistors, tiny text):"
    if made["drawing"]:
        s += "\n  the drawing region, enlarged: " + ", ".join(made["drawing"][:1])
        if len(made["drawing"]) > 1:
            s += "\n  and its four overlapping quarters (top-left, top-right, bottom-left, bottom-right), enlarged more: " + ", ".join(made["drawing"][1:])
    if made["tiles"]:
        d = os.path.dirname(made["tiles"][0])
        pgs = sorted({re.search(r"zoom_(\d+)_", os.path.basename(f)).group(1) for f in made["tiles"]}, key=int)
        s += (f"\n  page(s) {', '.join(pgs)} as 3 x 3 overlapping tiles, about 2.5x larger: {d}{os.sep}zoom_<N>_r<row>c<col>.png "
              "(row 1-3 from the top, column 1-3 from the left; each tile covers 40 % of the page width and height, "
              "tiles start at 0, 30 and 60 %)")
    return s + "\n  Open the page image for the overview and the zoomed images for every small detail; convert positions back to the whole drawing."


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


def run_api(prompt, pdf, pages, model):
    key = os.environ.get("ANTHROPIC_API_KEY") or load_cfg().get("api_key")
    if not key:
        raise RuntimeError("No API key. Set ANTHROPIC_API_KEY or enter a key in Settings.")
    with open(pdf, "rb") as fh:
        data = base64.b64encode(fh.read()).decode()
    body = {"model": model, "max_tokens": 8000,
            "messages": [{"role": "user", "content": [
                {"type": "document", "source": {"type": "base64", "media_type": "application/pdf", "data": data}},
                {"type": "text", "text": prompt + "\n\nThe full datasheet PDF is attached."}]}]}
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(body).encode(),
                                 headers={"x-api-key": key, "anthropic-version": "2023-06-01",
                                          "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"API error {e.code}: {e.read().decode()[:300]}")
    text = "".join(b.get("text", "") for b in out.get("content", []) if b.get("type") == "text")
    return parse_json(text)


@app.post("/api/extract")
def extract():
    body = request.get_json(force=True)
    pdf = pdf_path(body.get("id"))
    mode = body.get("mode", "claude_code")
    extra = save_extra_images(body.get("images") or [], os.path.dirname(pdf) if pdf else WORK)
    try:
        if mode == "claude_code":
            if not claude_cli():
                return jsonify(error="Claude Code is not installed. In PinNPad Studio: Settings > AI connections > Install."), 400
            data = run_claude_code(body["prompt"], pdf, body.get("pages", []), body.get("task", "part"), extra, body.get("zoom"))
        elif mode == "codex":
            if not codex_cli():
                return jsonify(error="Codex CLI is not installed. In PinNPad Studio: Settings > AI connections > Install (no npm needed)."), 400
            data = run_codex(body["prompt"], pdf, body.get("pages", []), body.get("task", "part"), extra, body.get("zoom"))
        else:
            data = run_api(body["prompt"], pdf, body.get("pages", []),
                           load_cfg().get("model", "claude-sonnet-5-5"))
        return jsonify(data=data)
    except subprocess.TimeoutExpired:
        return jsonify(error="The AI took longer than 20 minutes."), 504
    except Exception as e:
        return jsonify(error=str(e)), 500


# ------------------------------------------------------------------ export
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


# ---------- library browser: parts saved with "Save to library" (their specs/*.json) ----------
def lib_root():
    cfg = load_cfg()
    d = os.path.expanduser(cfg.get("save_dir") or "")
    return d if d and os.path.isdir(d) else None


def _spec_path(name):
    root = lib_root()
    if not root or not re.fullmatch(r"[A-Za-z0-9_.\-]+\.json", name or ""):
        abort(404)
    p = os.path.join(root, "specs", name)
    if not os.path.exists(p):
        abort(404)
    return root, p


@app.get("/api/library")
def library_list():
    root = lib_root()
    if not root:
        return jsonify(folder="", parts=[])
    out = []
    sd = os.path.join(root, "specs")
    for fn in sorted(os.listdir(sd)) if os.path.isdir(sd) else []:
        if not fn.endswith(".json"):
            continue
        try:
            with open(os.path.join(sd, fn), encoding="utf-8") as fh:
                p = (json.load(fh).get("parts") or [{}])[0]
        except Exception:
            continue
        safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", p.get("name", "")) or "part"
        q = os.path.join(root, "altium", "queue")
        altium = "waiting" if os.path.exists(os.path.join(q, safe + ".ppart")) else \
                 "added" if os.path.exists(os.path.join(q, "done", safe + ".ppart")) else ""
        out.append(dict(file=fn, name=p.get("name", ""), mpn=p.get("mpn", ""), manufacturer=p.get("manufacturer", ""),
                        category=p.get("category", ""), description=p.get("description", ""),
                        footprint=p.get("footprint_name", ""), saved=os.path.getmtime(os.path.join(sd, fn)), altium=altium))
    out.sort(key=lambda r: -r["saved"])
    return jsonify(folder=root, parts=out)


@app.get("/api/library/spec/<name>")
def library_spec(name):
    root, p = _spec_path(name)
    with open(p, encoding="utf-8") as fh:
        spec = (json.load(fh).get("parts") or [{}])[0]
    step = spec.get("step") or {}
    if step.get("file"):   # an imported STEP model saved with the part: register it again for the 3D view
        src = os.path.join(root, step["file"])
        if os.path.exists(src):
            sid = uuid.uuid4().hex
            ext = os.path.splitext(src)[1].lower().lstrip(".")
            ext = MODEL_EXT.get(ext, "step")
            dst = os.path.join(WORK, f"step_{sid}.{ext}")
            shutil.copy(src, dst)
            try:
                if ext == "step":
                    bbox, _ = step_bbox(dst)
                elif ext == "igs":
                    bbox, _ = _cad3d().iges_bbox(dst)
                    _cad3d().cascadio_iges(dst, os.path.join(WORK, f"step_{sid}.glb"))
                else:
                    bbox = None
                step.update(id=sid, bbox=bbox, name=step.get("name") or os.path.basename(src))
                if ext == "step" and step.get("kind") == "obj":   # the OBJ was saved as STEP: every tool uses it
                    step.update(kind="step", files={"kicad": "step", "altium": "step", "allegro": "step"})
            except Exception:
                step.clear()
    return jsonify(spec)


@app.post("/api/library/requeue")
def library_requeue():
    """Put a part back into the Altium queue (after an update, or to add it again)."""
    body = request.get_json(force=True)
    root, p = _spec_path(body.get("file"))
    with open(p, encoding="utf-8") as fh:
        name = ((json.load(fh).get("parts") or [{}])[0]).get("name", "")
    safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", name) or "part"
    q = os.path.join(root, "altium", "queue")
    done = os.path.join(q, "done", safe + ".ppart")
    if not os.path.exists(done):
        return jsonify(error="No Altium part file for this part. Open it and press Save to library."), 404
    shutil.copy(done, os.path.join(q, safe + ".ppart"))
    return jsonify(ok=True)


@app.post("/api/library/delete")
def library_delete():
    """Remove a part from PinNPad's list (spec and Altium part files). Library files are not changed."""
    body = request.get_json(force=True)
    root, p = _spec_path(body.get("file"))
    with open(p, encoding="utf-8") as fh:
        name = ((json.load(fh).get("parts") or [{}])[0]).get("name", "")
    safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", name) or "part"
    os.remove(p)
    for f in (os.path.join(root, "altium", "queue", safe + ".ppart"), os.path.join(root, "altium", "queue", "done", safe + ".ppart")):
        if os.path.exists(f):
            os.remove(f)
    return jsonify(ok=True)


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


@app.post("/api/export")
def export():
    body = request.get_json(force=True)
    files, part, lib = body["files"], body.get("part", "part"), body.get("lib", "PinNPad")
    safe = re.sub(r"[^A-Za-z0-9_.\-]", "_", part) or "part"
    if body.get("save_dir"):
        root = os.path.expanduser(body["save_dir"])
        os.makedirs(root, exist_ok=True)
        written = []
        allegro = None
        if body.get("allegro_build") and any(k.startswith("allegro/") for k in files):
            # build .pad / .dra / .psm with the Cadence tools on this computer; only the finished files are kept
            tools = _allegro().find_tools()
            if tools["pse"]:
                afiles = {k: v for k, v in files.items() if k.startswith("allegro/")}
                files = {k: v for k, v in files.items() if not k.startswith("allegro/")}
                allegro = _allegro().build(root, afiles, step_source, tools, bool(body.get("allegro_keep")),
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
                kicad = _kicad().register(root, lib)
            except Exception as e:
                kicad = dict(versions=[], changed=[], errors=[str(e)])
        return jsonify(saved=root, files=written, kicad=kicad, allegro=allegro)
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
    return send_file(buf, mimetype="application/zip", as_attachment=True, download_name=f"{safe}_library.zip")



@app.get("/api/allegro")
def allegro_info():
    return jsonify(_allegro().find_tools())


# ---------- KiCad: library tables and PCM package
@app.get("/api/kicad")
def kicad_info():
    cfg = load_cfg()
    root, lib = lib_root(), request.args.get("lib") or cfg.get("lib", "PinNPad")
    return jsonify(folder=root or "", lib=lib, versions=_kicad().kicad_status(root, lib))


@app.post("/api/kicad/register")
def kicad_register():
    body = request.get_json(force=True)
    root = os.path.expanduser(body.get("dir") or lib_root() or "")
    lib = re.sub(r"[^A-Za-z0-9_.\-]", "_", body.get("lib") or load_cfg().get("lib", "PinNPad"))
    if not root or not os.path.isdir(root):
        return jsonify(error="Save a part to your library folder first."), 400
    return jsonify(_kicad().register(root, lib))


@app.post("/api/kicad/pcm")
def kicad_pcm():
    body = request.get_json(force=True)
    root = os.path.expanduser(body.get("dir") or lib_root() or "")
    lib = re.sub(r"[^A-Za-z0-9_.\-]", "_", body.get("lib") or load_cfg().get("lib", "PinNPad"))
    if not root or not os.path.isdir(root):
        return jsonify(error="Save a part to your library folder first."), 400
    try:
        buf, name, info = _kicad().build_pcm(root, lib, int(body.get("kicad") or 9))
    except ValueError as e:
        return jsonify(error=str(e)), 400
    r = send_file(buf, mimetype="application/zip", as_attachment=True, download_name=name)
    r.headers["X-PinNPad-Info"] = json.dumps(info)
    return r


def write_altium_tools():
    """Point the Altium loader at this PinNPad folder (updates the PINPAD_DIR line only)."""
    out = read_ini().get("altium_loader") or os.path.join(ROOT, "Altium Loader")
    vbs = os.path.join(out, "PinNPadLoader.vbs")
    if os.path.exists(vbs):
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
    try:
        from . import window as W
    except ImportError:
        import window as W
    # own window (no browser) unless --browser; --no-browser = server only (tests, Altium button)
    use_window = "--browser" not in sys.argv and "--no-browser" not in sys.argv and \
        os.environ.get("PINPAD_BROWSER") != "1" and W.available()
    icon = next((p for p in (os.path.join(getattr(sys, "_MEIPASS", ROOT), "PinNPad.ico"), os.path.join(ROOT, "PinNPad.ico"),
                              os.path.join(ROOT, "installer", "PinNPad.ico")) if os.path.exists(p)), None)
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
    from . import __version__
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


if __name__ == "__main__":
    main()
