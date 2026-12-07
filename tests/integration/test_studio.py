# SPDX-License-Identifier: MIT
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zipfile

from pinnpad import config
from pinnpad.paths import ICON, STATIC, TOOLS
from pinnpad.web import create_app
from pinnpad.web.routes import models, pdf
from pinnpad.web.security import KEY

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"


class StudioHTTPTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        for module, name, value in (
            (config, "CONFIG", self.root / "private.json"),
            (config, "INI", self.root / "PinNPad_config.ini"),
            (pdf, "WORK", self.root),
            (models, "WORK", self.root),
        ):
            patcher = patch.object(module, name, str(value))
            patcher.start()
            self.addCleanup(patcher.stop)
        self.app = create_app({"TESTING": True})
        self.client = self.app.test_client()
        self.headers = {"X-PinNPad-Key": KEY}

    def test_routes_and_session(self):
        methods = {"GET", "POST"}
        actual = sorted([method, rule.rule] for rule in self.app.url_map.iter_rules()
                        for method in rule.methods & methods)
        self.assertEqual(actual, json.loads((FIXTURES / "routes.json").read_text()))
        self.assertEqual(self.client.get("/api/status").status_code, 403)
        self.assertEqual(self.client.get("/api/status", headers=self.headers).status_code, 200)
        response = self.client.get("/", query_string={"k": KEY}, follow_redirects=True)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("k=", response.request.url)
        response.close()

    def test_bundled_assets(self):
        import re
        html = (Path(STATIC) / "index.html").read_text(encoding="utf-8")
        for path in re.findall(r'<script src="([^"]+)"', html):
            response = self.client.get("/" + path, headers=self.headers)
            self.assertEqual(response.status_code, 200, path)
            response.close()
        self.assertTrue((Path(TOOLS) / "install-codex.ps1").is_file())
        self.assertTrue(Path(ICON).is_file())
        self.assertEqual(self.client.get("/about", headers=self.headers).status_code, 200)

    def test_read_and_render_pdf(self):
        sample = (FIXTURES / "sample.pdf").read_bytes()
        response = self.client.post("/api/pdf", headers=self.headers,
                                    data={"file": (io.BytesIO(sample), "sample.pdf")})
        self.assertEqual(response.status_code, 200)
        self.assertIn("VCC", " ".join(response.json["pages"]))
        # The preview resolves the document through the shared PDF service.
        from pinnpad.services import pdf as pdf_service
        with patch.object(pdf_service, "WORK", str(self.root)):
            image = self.client.get(f"/api/page/{response.json['id']}/0", headers=self.headers)
        self.assertTrue(image.data.startswith(b"\x89PNG"))

    def test_save_merge_reopen_and_archive(self):
        body = json.loads((FIXTURES / "export_body.json").read_text(encoding="utf-8"))
        library = self.root / "library"
        for _ in range(2):
            saved = self.client.post("/api/export", headers=self.headers,
                                     json=dict(body, save_dir=str(library)))
            self.assertEqual(saved.status_code, 200)
        for extension in (".kicad_sym", ".kicad_mod", ".step", ".ppart"):
            self.assertTrue(list(library.rglob("*" + extension)), extension)
        listing = self.client.get("/api/library", headers=self.headers).json
        self.assertEqual(len(listing["parts"]), 1)
        spec = self.client.get("/api/library/spec/" + listing["parts"][0]["file"], headers=self.headers)
        self.assertEqual(spec.json["name"], "SMOKE-SOIC8")
        text = next(library.glob("*.kicad_sym")).read_text(encoding="utf-8")
        self.assertEqual(text.count('(symbol "SMOKE-SOIC8"'), 1)
        archive = self.client.post("/api/export", json=body, headers=self.headers)
        with zipfile.ZipFile(io.BytesIO(archive.data)) as z:
            self.assertTrue(any(name.endswith(".kicad_mod") for name in z.namelist()))
            self.assertFalse(any(name.endswith(".ppart") for name in z.namelist()))

    def test_import_models(self):
        for name in ("sample.step", "sample.obj", "sample.igs", "sample.x_t"):
            with self.subTest(name=name):
                data = {"file": (io.BytesIO((FIXTURES / name).read_bytes()), name)}
                result = self.client.post("/api/step", headers=self.headers, data=data)
                self.assertEqual(result.status_code, 200, result.text)
                self.assertIn("id", result.json)
                if name == "sample.obj":
                    preview = self.client.get(f"/api/stepmesh/{result.json['id']}", headers=self.headers)
                    self.assertEqual(preview.status_code, 200)
                    self.assertEqual(preview.json["tris"], 12)
