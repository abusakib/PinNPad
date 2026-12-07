# SPDX-License-Identifier: MIT
"""Find a part's datasheet by part number and download it.

Search, fastest first: Mouser and DigiKey at the same time (each only when its free key is set in Settings), then
LCSC through the free community search jlcsearch (no key; unofficial, skipped when it fails), and only when none of
them knows the part, the AI the user already uses (Claude Code or Codex) searches the web. Download: the PDF goes to Studio's temporary folder only; after
the part is saved to the library it is deleted (the link stays in the part's Datasheet URL).
"""
import html, json, os, re, subprocess, threading, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/131.0 Safari/537.36")
MAX_PDF = 80 * 1024 * 1024
NO_WINDOW = 0x08000000 if os.name == "nt" else 0


def _norm(s):
    return re.sub(r"[^a-z0-9]", "", str(s or "").lower())


def _clean(r, source):
    url = str(r.get("datasheet_url") or r.get("DataSheetUrl") or "").strip()
    if url.startswith("//"):
        url = "https:" + url
    return {
        "mpn": str(r.get("mpn") or r.get("ManufacturerPartNumber") or "").strip()[:80],
        "manufacturer": str(r.get("manufacturer") or r.get("Manufacturer") or "").strip()[:80],
        "description": str(r.get("description") or r.get("Description") or "").strip()[:200],
        "package": str(r.get("package") or "").strip()[:60],
        "datasheet_url": url if url.lower().startswith(("http://", "https://")) else "",
        "product_url": str(r.get("product_url") or r.get("ProductDetailUrl") or "").strip(),
        "source": source,
    }


def _dedupe(rows, q):
    seen, out = set(), []
    for r in rows:
        k = (_norm(r["mpn"]), r["datasheet_url"].lower())
        if k in seen or not (r["mpn"] or r["datasheet_url"]):
            continue
        seen.add(k)
        out.append(r)
    nq = _norm(q)
    # exact part number first, then the ones that start with it, then the ones with a datasheet
    out.sort(key=lambda r: (_norm(r["mpn"]) != nq, not _norm(r["mpn"]).startswith(nq), not r["datasheet_url"]))
    return out[:12]


# ------------------------------------------------------------------ Mouser
def mouser_search(q, key, timeout=20, opener=None):
    """Mouser Search API (free key from mouser.com/api-hub). Part number search, then keyword search."""
    op = opener or urllib.request.urlopen
    def call(path, body):
        req = urllib.request.Request("https://api.mouser.com/api/v1/search/" + path + "?apiKey=" + urllib.parse.quote(key),
                                     data=json.dumps(body).encode(), method="POST",
                                     headers={"Content-Type": "application/json", "Accept": "application/json", "User-Agent": UA})
        with op(req, timeout=timeout) as resp:
            j = json.loads(resp.read().decode("utf-8", "replace"))
        errs = j.get("Errors") or []
        if errs:
            raise RuntimeError("Mouser: " + "; ".join(str(e.get("Message", e)) for e in errs)[:300])
        return (j.get("SearchResults") or {}).get("Parts") or []
    parts = call("partnumber", {"SearchByPartRequest": {"mouserPartNumber": q, "partSearchOptions": "BeginsWith"}})
    if not parts:
        parts = call("keyword", {"SearchByKeywordRequest": {"keyword": q, "records": 20, "startingRecord": 0, "searchOptions": "None"}})
    return _dedupe([_clean(p, "Mouser") for p in parts], q)


# ------------------------------------------------------------------ DigiKey
_DK_TOKEN = {}     # client id -> (access token, expiry time): a token lasts about 10 minutes


def _digikey_token(cid, secret, timeout, op):
    t = _DK_TOKEN.get(cid)
    if t and t[1] > time.time() + 30:
        return t[0]
    req = urllib.request.Request("https://api.digikey.com/v1/oauth2/token", method="POST",
                                 data=urllib.parse.urlencode({"client_id": cid, "client_secret": secret,
                                                              "grant_type": "client_credentials"}).encode(),
                                 headers={"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json", "User-Agent": UA})
    try:
        with op(req, timeout=timeout) as resp:
            j = json.loads(resp.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"DigiKey: sign-in refused (HTTP {e.code}): check the client ID and secret in Settings")
    tok = j.get("access_token")
    if not tok:
        raise RuntimeError("DigiKey: no access token: check the client ID and secret in Settings")
    _DK_TOKEN[cid] = (tok, time.time() + int(j.get("expires_in") or 600))
    return tok


def digikey_search(q, cid, secret, timeout=20, opener=None):
    """DigiKey Product Information API v4, keyword search (free app on developer.digikey.com, client credentials)."""
    op = opener or urllib.request.urlopen
    tok = _digikey_token(cid, secret, timeout, op)
    req = urllib.request.Request("https://api.digikey.com/products/v4/search/keyword", method="POST",
                                 data=json.dumps({"Keywords": q, "Limit": 20}).encode(),
                                 headers={"Authorization": "Bearer " + tok, "X-DIGIKEY-Client-Id": cid,
                                          "Content-Type": "application/json", "Accept": "application/json", "User-Agent": UA})
    try:
        with op(req, timeout=timeout) as resp:
            j = json.loads(resp.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as e:
        if e.code == 401:
            _DK_TOKEN.pop(cid, None)
            raise RuntimeError("DigiKey: not allowed (HTTP 401): in your DigiKey app, add the API product 'Product Information V4'")
        raise RuntimeError(f"DigiKey: HTTP {e.code}")
    rows = []
    for p in (j.get("ExactMatches") or []) + (j.get("Products") or []):
        par = {str(x.get("ParameterText", "")): str(x.get("ValueText", "")) for x in (p.get("Parameters") or []) if isinstance(x, dict)}
        d = p.get("Description") or {}
        rows.append(_clean({"mpn": p.get("ManufacturerProductNumber"),
                            "manufacturer": (p.get("Manufacturer") or {}).get("Name") if isinstance(p.get("Manufacturer"), dict) else p.get("Manufacturer"),
                            "description": d.get("ProductDescription") if isinstance(d, dict) else d,
                            "package": par.get("Supplier Device Package") or par.get("Package / Case") or "",
                            "datasheet_url": p.get("DatasheetUrl"), "product_url": p.get("ProductUrl")}, "DigiKey"))
    return _dedupe(rows, q)


# ------------------------------------------------------------------ LCSC (community search, no key)
def lcsc_search(q, timeout=12, opener=None):
    """LCSC / JLCPCB parts through jlcsearch.tscircuit.com (free, unofficial). Only parts whose number matches the
    query are kept (the search also matches descriptions). Without a datasheet link, the LCSC product page is
    given: the download follows the PDF link on it."""
    op = opener or urllib.request.urlopen
    url = "https://jlcsearch.tscircuit.com/components/list.json?" + urllib.parse.urlencode({"search": q, "full": "true"})
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": UA})
    with op(req, timeout=timeout) as resp:
        j = json.loads(resp.read().decode("utf-8", "replace"))
    nq, rows = _norm(q), []
    for c in (j.get("components") or [])[:60]:
        mpn = str(c.get("mfr") or c.get("mpn") or "")
        if not mpn or nq not in _norm(mpn):
            continue
        code = str(c.get("lcsc") or "").strip()
        code = code if code.upper().startswith("C") else ("C" + code if code else "")
        ds = c.get("datasheet") or c.get("datasheet_url") or c.get("datasheetUrl") or ""
        rows.append(_clean({"mpn": mpn, "manufacturer": c.get("manufacturer") or c.get("brand") or "",
                            "description": c.get("description") or "", "package": c.get("package") or "",
                            "datasheet_url": ds, "product_url": f"https://www.lcsc.com/product-detail/{code}.html" if code else ""},
                           "LCSC" + (f" {code}" if code else "")))
    return _dedupe(rows, q)


def distributor_search(q, cfg, opener=None):
    """Mouser and DigiKey at the same time (those with keys), then LCSC. Returns (results, source, notes)."""
    jobs = {}
    if cfg.get("mouser_key"):
        jobs["Mouser"] = lambda: mouser_search(q, cfg["mouser_key"], opener=opener)
    if cfg.get("digikey_id") and cfg.get("digikey_secret"):
        jobs["DigiKey"] = lambda: digikey_search(q, cfg["digikey_id"], cfg["digikey_secret"], opener=opener)
    res, srcs, notes = [], [], []
    if jobs:
        with ThreadPoolExecutor(len(jobs)) as ex:
            futs = {n: ex.submit(f) for n, f in jobs.items()}
            for n, f in futs.items():
                try:
                    r = [x for x in f.result() if x["datasheet_url"]]
                    if r:
                        res += r
                        srcs.append(n)
                    else:
                        notes.append(f"{n} found nothing.")
                except Exception as e:
                    notes.append(str(e)[:200] if str(e).startswith(n) else f"{n}: {str(e)[:180]}")
    if not res and cfg.get("lcsc_search", True):
        try:
            r = [x for x in lcsc_search(q, opener=opener) if x["datasheet_url"]]
            if r:
                res, srcs = r, ["LCSC"]
            else:
                notes.append("LCSC has no datasheet link for it.")
        except Exception as e:
            notes.append(f"LCSC search not reachable ({str(e)[:80]}).")
    res = _dedupe([r for r in res if r["datasheet_url"]], q)
    return res, " + ".join(srcs) if res else "", notes


# ------------------------------------------------------------------ stopping a running search
class Cancelled(Exception):
    """The user stopped the search (Clear while it was running)."""


_PROCS, _PLOCK = set(), threading.Lock()


def _run_stoppable(cmd, input=None, timeout=None, cwd=None, encoding="utf-8", errors="replace", **_):
    """subprocess.run for the AI search, but cancel_all() can end it (with the programs it started)."""
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, cwd=cwd,
                         text=True, encoding=encoding, errors=errors, creationflags=NO_WINDOW,
                         **({} if os.name == "nt" else {"start_new_session": True}))   # its own group: stop it whole
    p.stopped = False
    with _PLOCK:
        _PROCS.add(p)
    try:
        out, err = p.communicate(input, timeout=timeout)
    except subprocess.TimeoutExpired:
        _kill(p)
        p.communicate()
        raise
    finally:
        with _PLOCK:
            _PROCS.discard(p)
    if p.stopped:
        raise Cancelled()
    return subprocess.CompletedProcess(cmd, p.returncode, out, err)


def _kill(p):
    try:
        if os.name == "nt":      # claude / codex are .cmd shims that start node: end the whole tree
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True, creationflags=NO_WINDOW)
        else:
            import signal
            os.killpg(p.pid, signal.SIGKILL)
    except Exception:
        pass


def cancel_all():
    with _PLOCK:
        procs = list(_PROCS)
    for p in procs:
        p.stopped = True
        _kill(p)
    return len(procs)


# ------------------------------------------------------------------ AI web search
SEARCH_PROMPT = """Find the datasheet of the electronic component "{q}".

Be quick: do one web search (a second only if the first finds nothing useful). Open a page with WebFetch only
when the search results show no PDF link for a likely part. Prefer the manufacturer's own website (ti.com, st.com, analog.com, nxp.com, infineon.com,
microchip.com, onsemi.com, renesas.com, rohm.com, vishay.com, diodes.com, ...); a distributor link (Mouser,
DigiKey, LCSC) only if the manufacturer has none. The link must be the PDF itself, or a page that directly
offers that PDF. Never invent or guess a link: give only links you found.
If "{q}" matches several parts (other manufacturers, packages, suffixes or variants), list each one.

Reply with ONE JSON object only, at most 6 results, the most likely first:
{{"results":[{{"mpn":"<full part number>","manufacturer":"...","description":"<what it is, under 12 words>",
"package":"<package name(s), e.g. VQFN-16>","datasheet_url":"https://...","product_url":"<manufacturer product page or empty>"}}]}}"""


def _parse(text):
    m = re.search(r"\{[\s\S]*\}", text or "")
    if not m:
        raise RuntimeError("the AI gave no result")
    try:
        return json.loads(m.group(0))
    except Exception:
        raise RuntimeError("the AI's answer could not be read")


def ai_search(q, mode, claude_cli, codex_cli, model_cc="sonnet", model_cx="", workdir=None, timeout=300, run=None):
    """Let Claude Code (WebSearch + WebFetch) or Codex (web search) find the datasheet links."""
    run = run or _run_stoppable
    prompt = SEARCH_PROMPT.format(q=q.replace('"', "'"))
    workdir = workdir or os.getcwd()
    if mode == "codex":
        exe = codex_cli()
        if not exe:
            raise RuntimeError("Codex CLI is not installed (Settings > AI connections)")
        out_file = os.path.join(workdir, "_codex_search.txt")
        if os.path.exists(out_file):
            os.remove(out_file)
        cmd = [exe, "exec", "--skip-git-repo-check", "--sandbox", "read-only", "-c", "tools.web_search=true", "-o", out_file]
        if model_cx:
            cmd += ["--model", model_cx]
        cmd.append("-")
        p = run(cmd, input=prompt, capture_output=True, text=True, timeout=timeout, cwd=workdir,
                encoding="utf-8", errors="replace", creationflags=NO_WINDOW)
        text = ""
        if os.path.exists(out_file):
            with open(out_file, encoding="utf-8", errors="replace") as fh:
                text = fh.read()
            os.remove(out_file)
        if not text.strip():
            raise RuntimeError(((p.stderr or p.stdout or "Codex gave no answer").strip())[-300:])
        src = "ChatGPT (Codex) web search"
    else:
        exe = claude_cli()
        if not exe:
            raise RuntimeError("Claude Code is not installed (Settings > AI connections)")
        # searching is a simple job: the fast model (Haiku) unless the user chose another for searching
        cmd = [exe, "-p", "--output-format", "json", "--model", model_cc or "haiku", "--max-turns", "8",
               "--allowedTools", "WebSearch", "WebFetch"]
        p = run(cmd, input=prompt, capture_output=True, text=True, timeout=timeout, cwd=workdir,
                encoding="utf-8", errors="replace", creationflags=NO_WINDOW)
        try:
            out = json.loads(p.stdout)
        except Exception:
            out = None
        if out is None or p.returncode != 0 or out.get("is_error"):
            msg = (out or {}).get("result") or p.stderr or p.stdout or "Claude Code exited with an error"
            if re.search(r"login|api key|auth|credential", str(msg), re.I):
                msg = "Claude Code is not signed in (Settings > AI connections > Sign in). " + str(msg)
            raise RuntimeError(str(msg).strip()[:300])
        text = out.get("result", "")
        src = "Claude web search"
    rows = (_parse(text).get("results") or [])
    return _dedupe([x for x in (_clean(r, src) for r in rows if isinstance(r, dict)) if x["datasheet_url"]], q)


# ------------------------------------------------------------------ download
def _get(url, timeout=40, opener=None, referer=None):
    op = opener or urllib.request.urlopen
    h = {"User-Agent": UA, "Accept": "application/pdf,text/html;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.8"}
    if referer:
        h["Referer"] = referer
    req = urllib.request.Request(url, headers=h)
    with op(req, timeout=timeout) as resp:
        final = resp.geturl() if hasattr(resp, "geturl") else url
        ctype = (resp.headers.get("Content-Type") or "").lower() if getattr(resp, "headers", None) else ""
        data = resp.read(MAX_PDF + 1)
    if len(data) > MAX_PDF:
        raise RuntimeError("the file is larger than 80 MB")
    return data, final, ctype


def is_pdf(data):
    return data[:1024].lstrip().startswith(b"%PDF")


NOT_DATASHEET = re.compile(r"certif|[^a-z]cert[^a-z]|rohs|reach|declaration|conformit|[^a-z]coc[^a-z]|msds|[^a-z]sds[^a-z]|conflict|"
                           r"compliance|test.?report|warranty|[^a-z]pcn[^a-z]|qualification|reliability|tape|reel|packing|"
                           r"halogen|ul.?file|ul.?listing|statement")


def is_certificate(pages_text):
    """The downloaded PDF is a certificate or declaration rather than a datasheet (its first pages say so)."""
    head = " ".join(pages_text[:2]).lower()
    cert = re.search(r"certificate|declaration of conformity|rohs (compliance|declaration)|reach (declaration|statement)|"
                     r"test report|material declaration|conflict minerals", head)
    sheet = re.search(r"data ?sheet|absolute maximum|electrical characteristics|pin (configuration|description)|"
                      r"features|applications|outline dimensions|package (outline|dimensions)", head)
    return bool(cert) and not sheet


def _pdf_links(page, base, mpn):
    """Links in an HTML page that may lead to the datasheet PDF, the most likely first."""
    text = page.decode("utf-8", "replace")
    links = set()
    for m in re.finditer(r"""(?:href|src|data-href|data-url)\s*=\s*["']([^"'#]+)["']""", text, re.I):
        links.add(html.unescape(m.group(1)))
    for m in re.finditer(r"""https?://[^\s"'<>]+?\.pdf(?:\?[^\s"'<>]*)?""", text, re.I):
        links.add(html.unescape(m.group(0)))
    nm = _norm(mpn)
    scored = []
    for l in links:
        u = urllib.parse.urljoin(base, l)
        if not u.lower().startswith(("http://", "https://")):
            continue
        ul = u.lower()
        if NOT_DATASHEET.search(ul) and "datasheet" not in ul:
            continue
        s = 0
        if ".pdf" in ul:
            s += 4
        if "datasheet" in ul or "/ds/" in ul or "data-sheet" in ul or "/lit/" in ul:
            s += 3
        if nm and nm[:6] in _norm(ul):
            s += 3
        if s >= 4:
            scored.append((-s, u))
    return [u for _, u in sorted(scored)][:5]


def fetch_pdf(url, mpn="", opener=None):
    """Download the datasheet PDF from url. If url is a web page, follow the most likely PDF link on it.
    Returns (pdf bytes, final url)."""
    tried, errors = set(), []
    queue = [(url, None, 0)]
    while queue:
        u, ref, depth = queue.pop(0)
        if u in tried or len(tried) >= 8:
            continue
        tried.add(u)
        try:
            data, final, ctype = _get(u, opener=opener, referer=ref)
        except urllib.error.HTTPError as e:
            errors.append(f"{u}: HTTP {e.code}")
            continue
        except Exception as e:
            errors.append(f"{u}: {e}")
            continue
        if is_pdf(data):
            return data, final
        if depth < 2 and ("html" in ctype or data[:2048].lstrip().lower().startswith((b"<!doctype", b"<html"))):
            queue += [(l, final, depth + 1) for l in _pdf_links(data, final, mpn)]
        else:
            errors.append(f"{u}: not a PDF")
    raise RuntimeError("Could not download the datasheet PDF. " + (errors[-1] if errors else ""))


def pdf_mentions(pages_text, mpn):
    """Does the datasheet text contain the part number (or its base, without the order suffix)?"""
    if not mpn:
        return True
    t = _norm(" ".join(pages_text[:6]))
    n = _norm(mpn)
    return n in t or (len(n) > 6 and n[:max(5, len(n) - 4)] in t)
