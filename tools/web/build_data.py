#!/usr/bin/env python3
"""Baut die Datendateien der HTML-Version aus den Android-Quellen.

Die HTML-Version teilt Inhalt, Themenliste und Inhaltsstand mit der Android-App.
Damit beide Clients nicht auseinanderlaufen, werden die Daten nicht dupliziert
gepflegt, sondern aus den vorhandenen Quellen erzeugt:

  app/src/main/assets/learning_content.json  -> web/assets/js/data-bundled.js
  DomainModels.kt (DefaultCatalogs)          -> web/assets/js/data-defaults.js

Aufruf:  python3 tools/web/build_data.py
"""
from __future__ import annotations

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
CATALOG = ROOT / "app/src/main/assets/learning_content.json"
DOMAIN = ROOT / "app/src/main/java/de/pflegeexamen/app/domain/model/DomainModels.kt"
OUT = ROOT / "web/assets/js"


def js_banner(kind: str) -> str:
    return (
        "/* AUTOMATISCH ERZEUGT von tools/web/build_data.py - nicht direkt bearbeiten.\n"
        f"   Quelle: {kind} */\n"
    )


def build_bundled() -> int:
    raw = CATALOG.read_text(encoding="utf-8")
    catalog = json.loads(raw)
    # Kompakt serialisieren, damit die Datei klein bleibt. Der Inhalt bleibt
    # zeichengenau derselbe (nur Whitespace auserhalb von Strings entfallt).
    data = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    target = OUT / "data-bundled.js"
    target.write_text(
        js_banner("app/src/main/assets/learning_content.json")
        + "window.PE_BUNDLED_RAW = "
        + data
        + ";\n",
        encoding="utf-8",
    )
    return len(catalog.get("notes", [])), len(catalog.get("cards", [])), len(catalog.get("cases", []))


def build_defaults() -> list[dict]:
    text = DOMAIN.read_text(encoding="utf-8")
    start = text.find("val defaultPreparations")
    if start < 0:
        raise SystemExit("DefaultCatalogs.defaultPreparations nicht gefunden")
    end = text.find("\n    )\n", start)
    if end < 0:
        raise SystemExit("Ende von DefaultCatalogs.defaultPreparations nicht gefunden")
    body = text[start:end]
    entries = re.findall(
        r"DefaultPreparationTemplate\((.*?)\n\s*\)", body, re.S
    )
    fields: list[dict] = []
    for entry in entries:
        def value(name: str) -> str:
            match = re.search(rf'{name}\s*=\s*"((?:[^"\\]|\\.)*)"', entry, re.S)
            if not match:
                return ""
            return match.group(1).replace('\\"', '"').replace("\\n", "\n")

        title = value("title")
        if not title:
            continue
        fields.append(
            {
                "title": title,
                "examDayTag": value("examDayTag"),
                "keywordsCsv": value("keywordsCsv"),
                "competenceFocusCodes": value("competenceFocusCodes"),
                "isClinicalPicture": "isClinicalPicture = true" in entry,
                "detailDepth": re.search(r"detailDepth = DetailDepth\.(\w+)", entry).group(1)
                if re.search(r"detailDepth = DetailDepth\.(\w+)", entry)
                else "STANDARD",
                "priority": re.search(r"priority = PriorityLevel\.(\w+)", entry).group(1)
                if re.search(r"priority = PriorityLevel\.(\w+)", entry)
                else "MEDIUM",
            }
        )
    if len(fields) != 42:
        print(f"Warnung: {len(fields)} statt 42 Themen erkannt", file=sys.stderr)
    target = OUT / "data-defaults.js"
    target.write_text(
        js_banner("DomainModels.kt (DefaultCatalogs.defaultPreparations)")
        + "window.PE_DEFAULT_TOPICS = "
        + json.dumps(fields, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    return fields


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    notes, cards, cases = build_bundled()
    topics = build_defaults()
    titles_notes = {note["topic"] for note in json.loads(CATALOG.read_text(encoding="utf-8"))["notes"]}
    missing = [t["title"] for t in topics if t["title"] not in titles_notes]
    print(f"data-bundled.js: {notes} Lernzettel, {cards} Karten, {cases} Falle")
    print(f"data-defaults.js: {len(topics)} Themen")
    if missing:
        print(f"Hinweis: {len(missing)} Themen ohne Lernzettel im Bundle")


if __name__ == "__main__":
    main()
