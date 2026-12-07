# SPDX-License-Identifier: MIT
from pathlib import Path
import unittest

from pinnpad.cad.iges import iges_bbox
from pinnpad.cad.mesh import mesh_step, obj_scale, read_obj

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"


class CadTests(unittest.TestCase):
    def test_obj_scale_uses_package_dimensions_for_inch_models(self):
        vertices = [(0, 0, 0), (0.25, 0.1, 0.05)]
        self.assertAlmostEqual(obj_scale(vertices, [6.35, 2.54]), 25.4)

    def test_step_distinguishes_closed_solid_from_open_surface(self):
        vertices, triangles = read_obj(FIXTURES / "sample.obj")
        solid, is_closed, count = mesh_step(vertices, triangles, "closed")
        surface, is_open_closed, open_count = mesh_step(vertices, triangles[:-1], "open")

        self.assertTrue(is_closed)
        self.assertEqual(count, 12)
        self.assertIn("MANIFOLD_SOLID_BREP", solid)
        self.assertFalse(is_open_closed)
        self.assertEqual(open_count, 11)
        self.assertNotIn("MANIFOLD_SOLID_BREP", surface)

    def test_iges_bounds_are_reported_in_millimetres(self):
        bounds, _ = iges_bbox(FIXTURES / "sample.igs")
        self.assertEqual(bounds, [-1.5, -1.5, 0.0, 1.5, 1.5, 1.0])
