import importlib.util
import tempfile
import unittest
from pathlib import Path
import openpyxl

spec = importlib.util.spec_from_file_location('importer', Path(__file__).resolve().parents[1] / 'scripts/import_questions.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ImportTests(unittest.TestCase):
    def test_roundtrip_and_stable_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'questions.xlsx'
            workbook = openpyxl.Workbook()
            sheet = workbook.active
            sheet.title = 'Interview Questions'
            sheet.append(['Category', 'Question', 'Question ID'])
            sheet.append(['General', "What's new?", 'director-stable'])
            sheet.append(['General Questions', 'Tell me about yourself', None])
            workbook.save(path)
            rows = module.read_rows(path)
            self.assertEqual(len(rows), 2)
            self.assertEqual(rows[0]['id'], 'director-stable')
            self.assertIn("What''s new?", module.sql(rows))
            self.assertEqual(module.identity('Tell me about yourself'), module.identity(' Tell  me about yourself. '))
            sheet.append(['General', '=1+1', None])
            workbook.save(path)
            with self.assertRaises(ValueError):
                module.read_rows(path)


if __name__ == '__main__':
    unittest.main()
