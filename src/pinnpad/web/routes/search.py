# SPDX-License-Identifier: MIT
"""Search for datasheets and fetch selected PDFs."""
import os
import re
import subprocess
import time
import uuid
import urllib.error
import urllib.parse
import urllib.request

from flask import Blueprint, jsonify, request

from pinnpad.config import load_cfg
from pinnpad.integrations.tools import claude_cli, codex_cli
from pinnpad.paths import WORK
from pinnpad.services import part_search as partsearch
from pinnpad.services.pdf import PDFReadError, discard_doc, read_pdf


bp = Blueprint("search", __name__)


STOPPED = set()
SEARCH_CACHE = {}


@bp.post("/api/search/stop")
def search_stop():
    """Clear while a search or download runs: end the AI search; a download that finishes later is thrown away."""
    tok = str((request.get_json(force=True) or {}).get("token", ""))[:40]
    if tok:
        STOPPED.add(tok)
    return jsonify(stopped=partsearch.cancel_all())


@bp.post("/api/search")
def part_search():
    """Find datasheets by part number: Mouser + DigiKey (keys set) at the same time, then LCSC, then the AI on the web."""
    body = request.get_json(force=True) or {}
    q = re.sub(r"\s+", " ", str(body.get("q", ""))).strip()[:60]
    if len(q) < 2:
        return jsonify(error="Type a part number."), 400
    cfg, P = load_cfg(), partsearch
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


@bp.post("/api/fetchpdf")
def fetch_datasheet():
    """Download a datasheet into Studio's temporary folder only (deleted after the part is saved)."""
    body = request.get_json(force=True) or {}
    url, mpn = str(body.get("url", "")).strip(), str(body.get("mpn", "")).strip()
    if not url.lower().startswith(("http://", "https://")):
        return jsonify(error="Enter a link that starts with https://"), 400
    P = partsearch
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
    try:
        j = read_pdf(path, name)
    except PDFReadError:
        discard_doc(doc_id)
        raise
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
