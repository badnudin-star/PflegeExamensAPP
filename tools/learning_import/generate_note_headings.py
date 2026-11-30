#!/usr/bin/env python3
"""Index headings from PDF font metadata, tied to the exact bundled text."""
import hashlib
import io
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile


def extract_headings(reader, expected_digest):
    if reader.is_encrypted or not 1 <= len(reader.pages) <= 100:
        raise ValueError('unsupported PDF')
    page_texts, candidates = [], []
    for page in reader.pages:
        titles = []
        def visitor(text, cm, tm, font, size):
            if not font or not 11 <= size <= 13 or 'bold' not in str(font.get('/BaseFont', '')).lower():
                return
            value = text.strip()
            if value and '\n' not in value and '\r' not in value and len(value) <= 160:
                titles.append(value)
        page_texts.append(page.extract_text(visitor_text=visitor) or '')
        candidates.append(titles)
    raw = '\n\n'.join(page_texts).strip()
    digest = hashlib.sha256(raw.encode('utf-8')).hexdigest()
    if digest != expected_digest:
        raise ValueError('PDF text does not match bundle manifest')
    headings, page_ends = [], []
    cursor = 0
    for page_number, (text, titles) in enumerate(zip(page_texts, candidates, strict=True)):
        stripped = text.strip()
        if not stripped:
            # A picture-only page cannot be aligned to text. Attach it at the
            # preceding boundary (or at the first line) instead of omitting it.
            page_ends.append(raw[:cursor].count('\n'))
            continue
        start = raw.find(stripped, cursor)
        if start < 0: raise ValueError('cannot align PDF page with extracted text')
        start_line = raw[:start].count('\n')
        lines = stripped.split('\n')
        for title in titles:
            matches = [i for i, line in enumerate(lines) if line.strip() == title]
            # Refuse ambiguous or wrapped headings rather than promote prose.
            if len(matches) == 1:
                headings.append({'line': start_line + matches[0], 'page': page_number, 'text': title})
        cursor = start + len(stripped)
        page_ends.append(raw[:cursor].count('\n'))
    # PDF visitors may emit a fragment more than once: only keep unique positions.
    return {'digest': digest, 'headings': sorted({h['line']: h for h in headings}.values(), key=lambda h: h['line']),
            'pageEnds': page_ends}


def generate(directory, output):
    from pypdf import PdfReader
    directory, output = Path(directory), Path(output)
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    result = {}
    for name, digest in sorted(manifest.items()):
        if not re.fullmatch(r'[A-Za-z0-9_]+\.pdf', name) or not re.fullmatch(r'[0-9a-f]{64}', digest):
            raise ValueError('invalid manifest')
        result[name] = extract_headings(PdfReader(io.BytesIO((directory / name).read_bytes()), strict=True), digest)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    return len(result), sum(len(v['headings']) for v in result.values())


def verify(apk, index):
    with ZipFile(apk) as archive:
        if archive.read('assets/private/note_headings.json') != Path(index).read_bytes():
            raise ValueError('heading index differs in APK')


if __name__ == '__main__':
    if sys.argv[1] == 'generate':
        count, headings = generate(sys.argv[2], sys.argv[3])
        print(f'PDF-Überschriftenindex: {count} Dateien, {headings} Überschriften anhand der Schrift geprüft.')
    elif sys.argv[1] == 'verify':
        verify(sys.argv[2], sys.argv[3])
    else:
        raise SystemExit('unknown operation')
