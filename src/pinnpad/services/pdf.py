# SPDX-License-Identifier: MIT
"""Read and clean up datasheets."""
import io
import os
import re
import shutil
import threading

from pinnpad.paths import WORK


PDF_LOCK = threading.RLock()


class InvalidDocumentID(ValueError):
    pass


class DocumentNotFound(FileNotFoundError):
    pass


class PDFReadError(ValueError):
    pass


def pdf_path(doc_id):
    if not re.fullmatch(r"[0-9a-f]{32}", doc_id or ""):
        raise InvalidDocumentID()
    p = os.path.join(WORK, doc_id + ".pdf")
    if not os.path.exists(p):
        raise DocumentNotFound(doc_id)
    return p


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


def read_pdf(path, name):
    try:
        import pdfplumber
        texts = []
        with PDF_LOCK, pdfplumber.open(path) as pdf:
            for page in pdf.pages:
                texts.append(page.extract_text(layout=False) or "")
    except Exception as e:
        raise PDFReadError(f"could not read PDF: {e}") from e
    return dict(id=os.path.basename(path)[:32], name=name, pages=texts)


def render_page(doc_id, index, scale):
    import pypdfium2 as pdfium
    with PDF_LOCK:
        doc = pdfium.PdfDocument(pdf_path(doc_id))
        try:
            if not 0 <= index < len(doc):
                raise DocumentNotFound(index)
            img = doc[index].render(scale=scale).to_pil()
        finally:
            doc.close()
    buf = io.BytesIO()
    img.save(buf, "PNG")
    buf.seek(0)
    return buf
