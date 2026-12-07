# SPDX-License-Identifier: MIT
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from pinnpad.services.export import merge_symbol


class SymbolMergeTests(unittest.TestCase):
    def test_replaces_matching_symbol_and_preserves_unrelated_symbol(self):
        header = '(kicad_symbol_lib (version 20231120) (generator kicad_symbol_editor)'
        original = header + '\n  (symbol "Keep" (property "Value" "Keep (A)"))\n  (symbol "Replace" (property "Value" "Before"))\n)\n'
        replacement = '(kicad_symbol_lib (version 20220914) (generator pinpad)\n  (symbol "Replace" (property "Value" "After"))\n)\n'

        with TemporaryDirectory() as directory:
            library = Path(directory) / "existing.kicad_sym"
            library.write_text(original, encoding="utf-8")
            count = merge_symbol(library, replacement)
            result = library.read_text(encoding="utf-8")

        self.assertEqual(count, 2)
        self.assertTrue(result.startswith(header))
        self.assertIn('(symbol "Keep" (property "Value" "Keep (A)"))', result)
        self.assertIn('(symbol "Replace" (property "Value" "After"))', result)
        self.assertNotIn('"Before"', result)
