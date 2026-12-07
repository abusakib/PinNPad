# SPDX-License-Identifier: MIT
"""End-to-end test of a running PinNPad Studio (the built exe in GitHub Actions, or the dev server).

    python tests/e2e/smoke_test.py [--url http://127.0.0.1:8765] [--require-step]

Checks the parts that break when something is missing from the exe build:
  status, PDF text (pdfminer + cryptography), page images (pdfium), STEP preview (cascadio),
  saving to a library folder (KiCad + Altium queue files) and the .zip export.
Only the Python standard library is used, so it runs with any Python.
Note: "save to library" stores the temporary test folder as Studio's library folder (fine on a build machine).
"""
import argparse
import io
import json
import os
import sys
import tempfile
import urllib.request
import uuid
import urllib.parse
import zipfile

HERE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fixtures")
failures = []


def check(name, ok, detail=""):
    print(("PASS  " if ok else "FAIL  ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        failures.append(name)


KEY_PORT = "8765"


def studio_key():
    """Studio answers only its own window: the tests send the key of the Studio running on that port."""
    import tempfile
    try:
        with open(os.path.join(tempfile.gettempdir(), "pinpad_studio", f"studio-{KEY_PORT}.key"), encoding="utf-8") as fh:
            return fh.read().strip()
    except OSError:
        return ""


def req(url, data=None, ctype=None, timeout=180):
    h = {"X-PinNPad-Key": studio_key()}
    if ctype:
        h["Content-Type"] = ctype
    r = urllib.request.Request(url, data=data, headers=h)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, resp.headers.get("Content-Type", ""), resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get("Content-Type", ""), e.read()


def upload(url, field, path):
    b = "----pinpad" + uuid.uuid4().hex
    with open(path, "rb") as fh:
        payload = fh.read()
    body = (f"--{b}\r\nContent-Disposition: form-data; name=\"{field}\"; filename=\"{os.path.basename(path)}\"\r\n"
            f"Content-Type: application/octet-stream\r\n\r\n").encode() + payload + f"\r\n--{b}--\r\n".encode()
    return req(url, body, f"multipart/form-data; boundary={b}")


def as_json(raw):
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return {"_raw": raw[:300].decode("utf-8", "replace")}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8765")
    ap.add_argument("--require-step", action="store_true", help="fail if the STEP preview (cascadio) is missing")
    a = ap.parse_args()
    u = a.url.rstrip("/")
    global KEY_PORT
    KEY_PORT = str(urllib.parse.urlparse(u).port or 8765)

    s, _, raw = req(u + "/api/status")
    st = as_json(raw)
    check("status", s == 200 and "build" in st, f"build {st.get('build')}, frozen {st.get('frozen')}")

    s, _, raw = req(u + "/")
    check("page loads", s == 200 and b"js/main.js" in raw)
    for f in ("js/main.js", "css/studio.css", "js/geometry/footprint.js"):
        s, _, _ = req(u + "/" + f)
        check("serves " + f, s == 200)

    # PDF: text extraction goes through pdfminer, which imports cryptography (its Rust DLL)
    s, _, raw = upload(u + "/api/pdf", "file", os.path.join(HERE, "sample.pdf"))
    pdf = as_json(raw)
    text = " ".join(pdf.get("pages") or [])
    check("PDF text (pdfminer/cryptography)", s == 200 and "VCC" in text, pdf.get("error") or pdf.get("_raw", "")[:200])
    if pdf.get("id"):
        s, ctype, raw = req(f"{u}/api/page/{pdf['id']}/0?scale=0.5")
        check("PDF page image (pdfium)", s == 200 and raw[:8] == b"\x89PNG\r\n\x1a\n", ctype)

    # STEP preview
    s, _, raw = upload(u + "/api/step", "file", os.path.join(HERE, "sample.step"))
    stp = as_json(raw)
    check("STEP upload", s == 200 and stp.get("bbox"), stp.get("error", ""))
    if stp.get("id"):
        s, _, raw = req(f"{u}/api/stepmesh/{stp['id']}")
        mesh = as_json(raw)
        if s == 501 and not a.require_step:
            print("SKIP  STEP 3D preview (cascadio not in this build): " + str(mesh.get("detail", "")))
        else:
            check("STEP 3D preview (cascadio)", s == 200 and "error" not in mesh,
                  mesh.get("detail") or mesh.get("error") or "")

    # other 3D formats: OBJ (converted to STEP), IGES (KiCad), Parasolid (Altium)
    s, _, raw = upload(u + "/api/step", "file", os.path.join(HERE, "sample.obj"))
    ob = as_json(raw)
    check("OBJ upload and STEP conversion", s == 200 and ob.get("bbox") and (ob.get("files") or {}).get("altium") == "step", ob.get("error", ""))
    if ob.get("id"):
        s, _, raw = req(f"{u}/api/stepmesh/{ob['id']}")
        check("OBJ 3D preview", s == 200 and "meshes" in as_json(raw))
        s, _, raw = req(f"{u}/api/stepmesh/{ob['id']}?via=step")   # OpenCASCADE reads the converted STEP
        if s == 501 and not a.require_step:
            print("SKIP  converted STEP read back (cascadio not in this build)")
        else:
            check("converted STEP read by OpenCASCADE", s == 200 and "meshes" in as_json(raw), str(as_json(raw).get("error", "")))
    s, _, raw = upload(u + "/api/step", "file", os.path.join(HERE, "sample.igs"))
    ig = as_json(raw)
    check("IGES upload (size from the file)", s == 200 and ig.get("bbox") and abs(ig["bbox"][3] - 1.5) < 1e-6, ig.get("error", ""))
    s, _, raw = upload(u + "/api/step", "file", os.path.join(HERE, "sample.x_t"))
    xt = as_json(raw)
    check("Parasolid upload (for Altium)", s == 200 and (xt.get("files") or {}).get("altium") == "x_t", xt.get("error", ""))

    # export: save into a library folder, and download as .zip
    with open(os.path.join(HERE, "export_body.json"), encoding="utf-8") as fh:
        body = json.load(fh)
    tmp = tempfile.mkdtemp(prefix="pinpad-smoke-")
    s, _, raw = req(u + "/api/export", json.dumps(dict(body, save_dir=tmp)).encode(), "application/json")
    res = as_json(raw)
    found = {ext: any(f.endswith(ext) for _, _, fs in os.walk(tmp) for f in fs)
             for ext in (".kicad_mod", ".kicad_sym", ".step", ".ppart")}
    check("save to library folder", s == 200 and all(found.values()), json.dumps(found))
    s, ctype, raw = req(u + "/api/export", json.dumps(body).encode(), "application/json")
    ok_zip = False
    if s == 200:
        try:
            ok_zip = any(n.endswith(".kicad_mod") for n in zipfile.ZipFile(io.BytesIO(raw)).namelist())
        except zipfile.BadZipFile:
            pass
    check("export .zip", ok_zip, ctype)

    s, _, raw = req(u + "/api/library")
    lib = as_json(raw)
    check("library list", s == 200 and any(p.get("name") == "SMOKE-SOIC8" for p in lib.get("parts", [])),
          f"{len(lib.get('parts', []))} parts")

    print()
    if failures:
        print("FAILED: " + ", ".join(failures))
        sys.exit(1)
    print("All checks passed.")


if __name__ == "__main__":
    main()
