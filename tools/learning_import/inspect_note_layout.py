"""Read-only inspection of typography for representative public notes."""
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
for name in ('Herzinsuffizienz_Neu.pdf', 'Einfach_Herzinsuffizienz_einfach.pdf', 'Pflegeethik_Neu.pdf', 'Reanimation_Neu.pdf'):
    pdf = PdfReader(io.BytesIO(read_pdf(session, indexed[name])))
    records = []
    for page in pdf.pages:
        def visitor(text, cm, tm, font, size):
            text = re.sub(r'\s+', ' ', text).strip()
            font_name = str(font.get('/BaseFont', 'unknown')) if font else 'unknown'
            if text and ('Bold' in font_name or size >= 11):
                records.append(f'{round(size,1)} {font_name}: {text[:100]}')
        page.extract_text(visitor_text=visitor)
    safe = (name + ' | ' + ' | '.join(records[:45])).replace('%', '%25').replace('\n', '%0A').replace('\r', '%0D')
    print('::notice title=Schriftprobe::' + safe)
