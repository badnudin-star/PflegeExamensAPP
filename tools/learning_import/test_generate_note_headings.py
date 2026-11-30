import hashlib
import unittest
from generate_note_headings import extract_headings


class Page:
    def __init__(self, rows): self.rows = rows
    def extract_text(self, visitor_text):
        for text, font, size in self.rows:
            visitor_text(text, None, None, {'/BaseFont': font}, size)
        return ''.join(row[0] for row in self.rows)

class Reader:
    is_encrypted = False
    def __init__(self, pages): self.pages = pages

class HeadingIndexTest(unittest.TestCase):
    def test_font_headings_match_full_lines_and_keep_page_numbers(self):
        first = Page([('Kopf\n', 'Regular', 7.5), ('Definition und Anatomie\n', 'Example-Bold', 11.5),
                      ('Ein Satz besteht aus\n', 'Regular', 9.2), ('ZUSTAND\n', 'Regular', 9.2),
                      ('und enthält [Quelle].\n', 'Regular', 9.2), ('Tabellentitel\n', 'Example-Bold', 8.5)])
        second = Page([('Kopf\n', 'Regular', 7.5), ('Warnzeichen und Beratung\n', 'Example-Bold', 11.5),
                       ('Quelle\n', 'Regular', 9.2)])
        raw = '\n\n'.join(''.join(r[0] for r in p.rows) for p in [first, second]).strip()
        digest = hashlib.sha256(raw.encode()).hexdigest()
        index = extract_headings(Reader([first, second]), digest)
        lines = raw.split('\n')
        self.assertEqual([(h['text'], h['page']) for h in index['headings']],
                         [('Definition und Anatomie', 0), ('Warnzeichen und Beratung', 1)])
        self.assertTrue(all(lines[h['line']].strip() == h['text'] for h in index['headings']))
        self.assertEqual(index['pageEnds'], [5, len(lines) - 1])
        with self.assertRaises(ValueError): extract_headings(Reader([first, second]), '0' * 64)

    def test_picture_only_pages_are_not_omitted(self):
        pages = [Page([]), Page([('Text\n', 'Regular', 9)]), Page([])]
        raw = '\n\n'.join(''.join(r[0] for r in page.rows) for page in pages).strip()
        index = extract_headings(Reader(pages), hashlib.sha256(raw.encode()).hexdigest())
        self.assertEqual(index['pageEnds'], [0, 0, 0])

    def test_ambiguous_and_split_bold_lines_are_not_promoted(self):
        page = Page([('Definition\n', 'Bold', 11.5), ('Definition\n', 'Regular', 9.2),
                     ('Unvollständiger ', 'Bold', 11.5), ('Satz\n', 'Regular', 9.2)])
        raw = ''.join(r[0] for r in page.rows).strip()
        index = extract_headings(Reader([page]), hashlib.sha256(raw.encode()).hexdigest())
        self.assertEqual(index['headings'], [])

if __name__ == '__main__': unittest.main()
