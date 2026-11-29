"""Read-only inspection of PDF typography for representative public notes."""
import io
import os
import re
import google.auth
from google.auth.transport.requests import AuthorizedSession
from pypdf import PdfReader
from audit_notes import read_pdf
from import_notes import list_folder

creds, _ = google.auth.default(scopes=['https://www.googleapis.com/auth/drive.readonly'])
session = AuthorizedSession(creds)
indexed = list_folder(session, os.environ['LEARNING_DRIVE_FOLDER_ID'])
for name in ('Herzinsuffizienz_Neu.pdf', 'Einfach_Herzinsuffizienz_einfach.pdf', 'Pflegeethik_Neu.pdf'):
    print('::notice title=PDF::' + name)
    pdf = PdfReader(io.BytesIO(read_pdf(session, indexed[name])))
    for page in pdf.pages[:2]:
        records = []
        def visitor(text, cm, tm, font, size):
            text = re.sub(r'\s+', ' ', text).strip()
            if text:
                font_name = str(font.get('/BaseFont', 'unknown')) if font else 'unknown'
                records.append((round(size, 1), font_name, text[:100]))
        page.extract_text(visitor_text=visitor)
        for size, font, text in records[:35]:
            safe = f'{size} {font}: {text}'.replace('%', '%25').replace('\n', '%0A').replace('\r', '%0D')
            print('::notice title=Schriftprobe::' + safe)
