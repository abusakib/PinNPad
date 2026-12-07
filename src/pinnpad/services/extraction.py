# SPDX-License-Identifier: MIT
"""Prepare datasheet evidence for extraction."""
import base64
import json
import os
import re
import uuid

from pinnpad.services.pdf import PDF_LOCK


PKG_WORDS = re.compile(r"package (outline|dimension|drawing|information|mechanical)|mechanical (data|drawing|dimension)|"
                       r"land pattern|footprint|pcb layout|recommended (pad|land|footprint)|ball (map|diameter|assignment)|"
                       r"pin (assignment|description|configuration|diagram|map)|pinout|top view|bottom view", re.I)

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


def parse_json(text):
    text = text.strip()
    m = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if m:
        text = m.group(1)
    a, b = text.find("{"), text.rfind("}")
    if a < 0 or b < a:
        raise ValueError("no JSON object in the answer")
    return json.loads(text[a:b + 1])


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
