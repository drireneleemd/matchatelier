"""Offline XLSX -> reviewable SQL. Never connects to a database."""
import argparse
import hashlib
import json
import re
from pathlib import Path
import openpyxl


def read_rows(path):
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=False)
    try:
        sheet = workbook['Interview Questions']
        sheet.reset_dimensions()
        rows = sheet.iter_rows(values_only=True)
        header = next(rows)
        columns = {str(v).strip(): i for i, v in enumerate(header) if v is not None}
        if not {'Category', 'Question'} <= columns.keys():
            raise ValueError('Category and Question headers required')
        result = []
        for number, row in enumerate(rows, 2):
            if not any(v is not None for v in row):
                continue
            item = {}
            for label, key in [('Category', 'category'), ('Question', 'question'), ('Question ID', 'id')]:
                index = columns.get(label)
                value = row[index] if index is not None and index < len(row) else None
                if key == 'id' and value is None:
                    continue
                if not isinstance(value, str) or not value.strip() or value.startswith('='):
                    raise ValueError(f'Invalid {label} at row {number}')
                item[key] = value.strip()
            result.append(item)
        if not result:
            raise ValueError('No question rows')
        return result
    finally:
        workbook.close()


def identity(question):
    canonical = re.sub(r'[?.!]+$', '', re.sub(r'\s+', ' ', question.strip())).lower()
    return 'director-' + hashlib.md5(canonical.encode()).hexdigest()


def sql(rows):
    payload = json.dumps(rows, ensure_ascii=False, separators=(',', ':')).replace("'", "''")
    return "-- Reviewed spreadsheet import; transaction is all-or-nothing.\nBEGIN;\nselect public.import_director_questions('" + payload + "'::jsonb);\nCOMMIT;\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workbook')
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    rows = read_rows(args.workbook)
    Path(args.output).write_text(sql(rows), encoding='utf-8')
    manifest = [{'row': i, 'id': r.get('id') or identity(r['question']), **r} for i, r in enumerate(rows, 2)]
    Path(args.output + '.manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'rows': len(rows), 'unique_ids': len({r['id'] for r in manifest}), 'source_sha256': hashlib.sha256(Path(args.workbook).read_bytes()).hexdigest()}))


if __name__ == '__main__':
    main()
