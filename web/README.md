# Pflege-Examen · HTML-Version

Browser-Fassung der Lernapp: dieselben 42 Themen, Lernzettel, 523 Karteikarten,
30 Fallbeispiele und Quizfragen wie in der Android-App – ohne Installation und
ohne Framework, Build-Schritt oder CDN. Der Inhaltsstand aktualisiert sich über
denselben Veröffentlichungskanal wie die App.

```sh
# im Repository-Wurzelverzeichnis
cd web
python3 -m http.server 8080
# http://localhost:8080/#/home
```

Es gibt keinen Build. `index.html` lädt die Skripte direkt; der mitgelieferte
Katalog liegt in `assets/js/data-bundled.js` (erzeugt, nicht von Hand pflegen).

Die Datei lässt sich auch per Doppelklick (`file://`) öffnen; Inhalte und
Lernfortschritt funktionieren dann, das automatische Update nicht, weil Browser
`fetch` auf lokalen Dateien blockieren. Für Updates über einen statischen
HTTPS-Host ausliefern.

## Aufbau

| Datei | Aufgabe | Entspricht in der App |
| --- | --- | --- |
| `assets/js/content.js` | Katalogmodell, strikte Validierung, Update-Entscheidung, Persistenz | `LearningCatalog.kt`, `CatalogUpdatePolicy.kt`, `PublishedContentStore.kt` |
| `assets/js/notes.js` | Lernzettel-Aufbereitung: Blöcke, Überschriften, Listen, Tabellen, Seitenmarken, Suche | `NotePresentation.kt`, `NoteSearchIndex.kt` |
| `assets/js/progress.js` | Gelernte Karten, bearbeitete Fälle, Quizsitzungen, Einstellungen (localStorage) | `CardProgressStore`, `CaseProgressStore`, `QuizProgressStore`, `QuizSession.kt` |
| `assets/js/components.js` | Ports von `CardVisibility`, `CasePresentation`, `readableCaseText` | dito |
| `assets/js/views.js` | Heute, Themen, Lernzettel-Leser (Text + Bild) | `NewHome`, `Topics`, `NoteScreen` |
| `assets/js/views-more.js` | Karten, Kartensitzung, Fallsichten, Quiz, Einstellungen | `CardPicker`, `CardSession`, `CaseDetail`, `QuizScreen`, `AppSettings` |
| `assets/js/ui.js` | DOM-Helfer, Dialoge, Zoom/Pan, Lightbox, Routing, Theme | – |
| `assets/js/data-*.js` | **erzeugt** aus `learning_content.json` und `DomainModels.kt` | Assets / `DefaultCatalogs` |

Datendateien neu erzeugen, wenn sich Katalog oder Themenliste ändern:

```sh
python3 tools/web/build_data.py
```

## Aktualisierung – identisch zur App

1. `config.js` enthält `contentUrl` (Standard:
   `https://pflegeexamen-content.badnudin.workers.dev/content`). Nur `https://`
   wird akzeptiert; ein leerer Wert deaktiviert die Prüfung.
2. Beim Start (höchstens alle sechs Stunden) und über „Jetzt auf Updates prüfen“
   wird der Katalog geladen: 20 s Zeitlimit, keine Weiterleitungen, 8 MB Grenze.
3. Der Serverstand wird mit denselben Regeln wie in der App validiert:
   `schemaVersion === 1`, Revision ≥ 0, eindeutige Themen/Karten/Fall-IDs,
   Themen aus der festen Liste, nicht leere Texte, nicht leere Quellen,
   Quiz mit genau vier unterschiedlichen Optionen und `correctIndex` 0–3.
4. Übernommen wird nur, wenn `CatalogUpdatePolicy` **UPDATE** ergibt:
   höhere Revision **und** alle bisherigen Themen, Karten und Fälle erhalten
   (oder ausdrücklich über kumulative `retiredCardIds` / `retiredCaseIds`
   zurückgezogen, nie reaktiviert). Gleiche Revision mit anderem Inhalt ist
   widersprüchlich und wird verworfen.
5. Gespeichert wird erst nach erfolgreicher Validierung
   (`localStorage`, Schlüssel `pflegeexamens.published-learning.v1`). Schlägt das
   Speichern fehl (z. B. voller Speicher), bleibt der bisherige Stand sichtbar.
6. Ohne Verbindung oder bei jedem Fehler läuft die App mit dem mitgelieferten
   bzw. zuletzt gespeicherten Stand weiter. Ein ungültiger Stand ersetzt nie
   einen guten Stand.

Status und Ergebnisse stehen unter **Einstellungen → Lerninhalte**, inklusive
Endpunkt, letzter Prüfung und der Option, auf den mitgelieferten Stand
zurückzusetzen.

> **CORS:** Damit ein Browser den Worker lesen darf, liefert
> `cloudflare-content` für lesende Endpunkte jetzt
> `Access-Control-Allow-Origin: *` und beantwortet `OPTIONS`. Diese Änderung muss
> einmalig deployt werden (`wrangler deploy`), sonst meldet die HTML-Version
> „Prüfung war nicht möglich“ – der Offline-Stand bleibt nutzbar.

## Verbesserte Text- und Bildansicht der Lernzettel

Die Android-App zeigt Textblöcke und blendet Originalseiten nur ein, wenn ein
privates PDF mit passender Prüfsumme installiert ist. Die HTML-Version löst die
Ansicht bewusst anders und besser:

**Text**

- Absätze, Aufzählungen und Tabellen werden getrennt dargestellt, statt in
  einem Fließtextblock zu verschwinden. Es wird kein Zeichen erfunden; entfernt
  werden nur Seitenkopf, Seitenzahl, Titel-/Variantenzeile und Fußzeile.
- Seitenmarken aus der PDF-Extraktion (`EXAMEN 2027 | LERNZETTEL` +
  Seitenzahl, bzw. `EXAMENSVORBEREITUNG · LERNZETTEL 2`) werden erkannt:
  die Textansicht zeigt „Seite 1/2/3“-Trenner und eine Seitennavigation.
- Überschriften mit Fundstellen-Chip; ein Klick zeigt die Quelle.
- Inhaltsverzeichnis mit Scrollspy, Lesezeit, Wortzahl, Lesefortschrittsbalken.
- Suche mit Trefferzähler, Vor/Zurück und Sprung zur Fundstelle
  (`Strg/Cmd + F` öffnet die Lernzettel-Suche).
- Schriftgröße stufenlos (85–140 %), Ansicht „Text“, „Text + Bild“ oder „Bild“,
  Umschalten auf den vollständigen Rohtext, Druck-/PDF-Ansicht über den Browser.

**Bild**

- Originalseiten aus dem Katalog als zoombare Ansicht: Pinch bzw. `Strg`+Mausrad,
  Ziehen, Doppelklick zum Zurücksetzen, Drehen, Vollbild-Lightbox, Thumbnails.
- Seiten können im Text verankert werden (`afterBlock`); Abschnittsliste springt
  auf die passende Seite.
- Ist eine Prüfsumme (`digest`, SHA-256 der Textfassung) hinterlegt, wird die
  Seite nur angezeigt, wenn sie zur angezeigten Textfassung passt – dieselbe
  Schutzidee wie die PDF-Digest-Prüfung der App.
- Liegt ein `pdfUrl` vor, wird das Original-PDF eingebunden und verlinkt.
- Ohne Originalmaterial erscheint ein ehrlicher Leerzustand mit Druckansicht,
  statt eine leere Fläche zu zeigen.

### Katalog-Erweiterung für Originalseiten

Die Felder sind optional; die Android-App ignoriert unbekannte Felder, beide
Clients lesen also denselben Katalog:

```json
{
  "topic": "Herzinsuffizienz",
  "short": "…",
  "balanced": "…",
  "detailed": "…",
  "sources": ["Lernzettel: 04_Herzinsuffizienz_Ausfuehrlich.pdf (Quellen und Fundstellen im Text)"],
  "formatVersion": 2,
  "pdfUrl": "https://example.org/lernzettel/04_Herzinsuffizienz.pdf",
  "pages": [
    {
      "page": 1,
      "image": "https://example.org/lernzettel/04/seite-1.webp",
      "caption": "Definition und Einordnung",
      "digest": "<sha256 der detailed-Fassung, optional>",
      "afterBlock": 2,
      "headings": [{ "text": "Definition", "block": 2 }]
    }
  ],
  "images": [
    {
      "src": "https://example.org/lernzettel/04/herzzyklus.svg",
      "alt": "Herzzyklus mit Systole und Diastole",
      "caption": "Herzzyklus",
      "afterBlock": 5
    }
  ]
}
```

Bilder sollten dieselbe Origin wie die HTML-Seite haben oder CORS erlauben.
Empfohlen: WebP/AVIF in etwa 1200 px Breite, `digest` setzen, damit veraltete
Seiten nicht zur geänderten Textfassung erscheinen.

## Fortschritt

Gelernte Karten, bearbeitete Fälle und Quizsitzungen liegen ausschließlich im
Browser. Unter **Einstellungen → Lokale Daten** lassen sie sich als JSON
exportieren und wieder importieren (nur vorhandene IDs werden übernommen).
Quizantworten werden nie übertragen; die Rangliste der App ist bewusst nicht
Teil der HTML-Version.

## Tests

```sh
node web/tests/run-tests.cjs              # Validierung, Update-Policy, Textaufbereitung, Quizlogik
npm i --no-save jsdom
node web/tests/smoke-dom.cjs              # rendert alle Routen in jsdom, inkl. Update- und Fehlerfall
node web/tests/smoke-quiz-dom.cjs         # Quizablauf: Antwort, Ergebnis, Wiederholung, Neustart
node web/tests/smoke-pages-dom.cjs        # Bildansicht, Thumbnails, Lightbox, Prüfsummenabgleich
```

Die Skripte prüfen unter anderem, dass bei der Textaufbereitung kein Wort
verloren geht, dass ein unvollständiger Serverstand den lokalen Stand nicht
ersetzt und dass ein gültiger neuer Stand gespeichert und angezeigt wird.

## Veröffentlichen

Beliebiger statischer Host mit HTTPS (GitHub Pages, Cloudflare Pages, Netlify …).
`web/` unverändert hochladen; es gibt keinen Servercode und keine Secrets.
`config.js` muss vor dem Upload auf die eigene Domain zeigen, wenn der Katalog
woanders liegt. Die App läuft auch von einem Unterpfad (`/web/`), weil alle
Pfade relativ sind. `manifest.webmanifest` macht sie installierbar.

## Grenzen

- Kein PDF-Rendering ohne veröffentlichte Seitenbilder; Text ist eine
  Aufbereitung der Extraktion, Tabellen und Layout können abweichen.
- Kein Online-Quizarchiv und keine Rangliste; Quizfragen stammen aus dem
  geladenen Katalog.
- Keine APK-Selbstaktualisierung; die HTML-Version wird über den Host
  aktualisiert.
- `localStorage` kann vom Browser gelöscht werden; Export ist die einzige
  Sicherung.
- Inhalte vor der praktischen Anwendung prüfen. Keine Prüfungszusage.
