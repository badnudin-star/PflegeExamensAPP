/*
 * Tests fuer die Inhalts-, Lernzettel- und Fortschrittslogik der HTML-Version.
 * Aufruf: node web/tests/run-tests.cjs
 *
 * Geprueft wird die Logik, die auch in der Android-App sicherheitsrelevant ist:
 * strikte Katalogvalidierung, Update-Entscheidung, Persistenz, Textaufbereitung.
 */
global.window = globalThis;

require("../assets/js/data-defaults.js");
require("../assets/js/data-bundled.js");
var content = require("../assets/js/content.js");
var notes = require("../assets/js/notes.js");
var progress = require("../assets/js/progress.js");

var failures = 0;
var checks = 0;

function ok(condition, message) {
  checks += 1;
  if (!condition) {
    failures += 1;
    console.error("FEHLER: " + message);
  }
}

function equal(actual, expected, message) {
  checks += 1;
  if (actual !== expected) {
    failures += 1;
    console.error("FEHLER: " + message + " (erwartet " + expected + ", erhalten " + actual + ")");
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function response(body, options) {
  options = options || {};
  return {
    status: options.status == null ? 200 : options.status,
    headers: { get: function (name) { return (options.headers || {})[name.toLowerCase()] || null; } },
    text: function () { return Promise.resolve(typeof body === "string" ? body : JSON.stringify(body)); }
  };
}

// ------------------------------------------------------------------ Katalog

var bundled = content.parseCatalog(window.PE_BUNDLED_RAW);
ok(Boolean(bundled), "mitgelieferter Katalog ist gueltig");
equal(bundled.schemaVersion, 1, "schemaVersion");
equal(bundled.revision, 3, "Revision des Bundles");
equal(bundled.notes.length, 42, "42 Lernzettel");
equal(bundled.cards.length, 523, "523 Karten");
equal(bundled.cases.length, 30, "30 Fallbeispiele");
equal(bundled.notes[0].formatVersion, 1, "fehlendes formatVersion wird zu 1");
ok(bundled.notes.every(function (note) { return note.pages.length === 0; }), "keine Seiten im Bundle");
ok(content.TOPIC_TITLES.length === 42, "42 feste Themen");

// Strikte Ablehnung
function invalid(mutator, label) {
  var copy = clone(window.PE_BUNDLED_RAW);
  mutator(copy);
  equal(content.parseCatalog(copy), null, "ungueltig: " + label);
}
invalid(function (catalog) { catalog.schemaVersion = 2; }, "schemaVersion 2");
invalid(function (catalog) { catalog.schemaVersion = 1.5; }, "schemaVersion 1.5");
invalid(function (catalog) { catalog.revision = 3.5; }, "Revision 3.5");
invalid(function (catalog) { catalog.notes[0].formatVersion = 1.5; }, "formatVersion 1.5");
invalid(function (catalog) { catalog.revision = -1; }, "negative Revision");
invalid(function (catalog) { catalog.notes[1].topic = catalog.notes[0].topic; }, "doppeltes Thema");
invalid(function (catalog) { catalog.notes[0].topic = "Unbekanntes Thema"; }, "unbekanntes Thema");
invalid(function (catalog) { catalog.notes[0].detailed = " "; }, "leerer Lernzetteltext");
invalid(function (catalog) { catalog.notes[0].sources = []; }, "leere Quellen");
invalid(function (catalog) { catalog.cards[1].id = catalog.cards[0].id; }, "doppelte Karten-ID");
invalid(function (catalog) { catalog.cards[0].front = ""; }, "leere Kartenvorderseite");
invalid(function (catalog) { catalog.retiredCardIds = [catalog.cards[0].id]; }, "aktive UND zurueckgezogene ID");
invalid(function (catalog) { catalog.retiredCardIds = [""]; }, "leere Grabstein-ID");
invalid(function (catalog) { catalog.cases[0].questions = []; }, "Fall ohne Fragen");
invalid(function (catalog) { catalog.cases[0].diseases = []; }, "Fall ohne Erkrankung");
invalid(function (catalog) {
  catalog.quizzes.push({
    id: "q1", published: "2027-01-01", topic: catalog.notes[0].topic, question: "Test?",
    options: ["a", "b", "c"], correctIndex: 0, explanation: "x", sources: ["s"]
  });
}, "Quiz mit drei Optionen");
invalid(function (catalog) {
  catalog.quizzes.push({
    id: "q1", published: "2027-01-01", topic: catalog.notes[0].topic, question: "Test?",
    options: ["a", "a", "c", "d"], correctIndex: 0, explanation: "x", sources: ["s"]
  });
}, "Quiz mit doppelter Option");
invalid(function (catalog) {
  catalog.quizzes.push({
    id: "q1", published: "2027-01-01", topic: catalog.notes[0].topic, question: "Test?",
    options: ["a", "b", "c", "d"], correctIndex: 1.5, explanation: "x", sources: ["s"]
  });
}, "Quiz mit nicht ganzzahligem correctIndex");
equal(content.parseCatalog("{kaputt"), null, "ungueltiges JSON");
equal(content.parseCatalog(null), null, "null");

// ------------------------------------------------------------- Update-Policy

function bumped(mutator) {
  var copy = clone(bundled);
  copy.revision = bundled.revision + 1;
  if (mutator) mutator(copy);
  return content.parseCatalog(copy);
}

equal(content.decideRefresh(bundled, clone(bundled)), "UP_TO_DATE", "gleicher Stand");
var changedSameRevision = clone(bundled);
changedSameRevision.notes[0].detailed += " Zusatz.";
equal(
  content.decideRefresh(bundled, content.parseCatalog(changedSameRevision)),
  "REJECTED",
  "gleiche Revision, anderer Inhalt"
);
var older = clone(bundled);
older.revision = 2;
equal(content.decideRefresh(bundled, content.parseCatalog(older)), "SERVER_OLDER", "aeltere Revision");
equal(content.decideRefresh(bundled, bumped()), "UPDATE", "hoehere Revision mit allen Inhalten");

var withoutCard = bumped(function (catalog) {
  catalog.cards.splice(10, 1);
});
equal(content.decideRefresh(bundled, withoutCard), "REJECTED", "Karte stillschweigend entfernt");

var withRetirement = bumped(function (catalog) {
  var removed = catalog.cards.splice(10, 1)[0];
  catalog.retiredCardIds = [removed.id];
});
equal(content.decideRefresh(bundled, withRetirement), "UPDATE", "Karte ausdruecklich zurueckgezogen");

var reactivated = bumped(function (catalog) {
  var removed = catalog.cards[0];
  catalog.retiredCardIds = [removed.id];
});
equal(content.parseCatalog(reactivated), null, "zurueckgezogene ID bleibt aktiv -> ungueltig");

var cumulative = clone(withRetirement);
cumulative.revision += 1;
cumulative.retiredCardIds = [];
equal(
  content.decideRefresh(content.parseCatalog(withRetirement), content.parseCatalog(cumulative)),
  "REJECTED",
  "Grabsteine sind kumulativ"
);

var withoutNote = bumped(function (catalog) {
  catalog.notes.pop();
});
equal(content.decideRefresh(bundled, withoutNote), "REJECTED", "Lernzettel entfernt");

var withoutCase = bumped(function (catalog) {
  catalog.cases.pop();
});
equal(content.decideRefresh(bundled, withoutCase), "REJECTED", "Fall entfernt");

// ------------------------------------------------------------------ Speicher

async function storageTests() {
  var storage = content.memoryStorage();
  var fetchImpl = function () {
    return Promise.resolve(response(nextRevisionCatalog()));
  };

  function nextRevisionCatalog() {
    var copy = clone(bundled);
    copy.revision = 4;
    copy.cards[0].back = copy.cards[0].back + " Aktualisiert.";
    return copy;
  }

  var store = content.createStore({
    bundled: bundled,
    storage: content.memoryStorage(),
    fetchImpl: function () { return Promise.resolve(response(bundled)); }
  });
  equal(store.source, "bundled", "Start mit Bundle");
  equal(store.catalog.revision, 3, "Startrevision");

  var same = await store.refresh();
  equal(same, "UP_TO_DATE", "gleicher Stand beim Abruf");

  // Erst nach dem Ablegen eines gueltigen Standes wechselt die Quelle.
  var store2 = content.createStore({
    bundled: bundled,
    storage: storage,
    fetchImpl: function () { return Promise.resolve(response(nextRevisionCatalog())); }
  });
  var updated = await store2.refresh();
  equal(updated, "UPDATED", "hoeherer Stand wird uebernommen");
  equal(store2.source, "downloaded", "Quelle nach Update");
  equal(store2.catalog.revision, 4, "Revision nach Update");

  var restored = content.createStore({ bundled: bundled, storage: storage, fetchImpl: null });
  equal(restored.catalog.revision, 4, "gespeicherter Stand wird beim Start gelesen");
  equal(restored.source, "downloaded", "Quelle nach Neustart");

  var brokenStorage = content.memoryStorage();
  brokenStorage.setItem = function () { throw new Error("QuotaExceeded"); };
  var broken = content.createStore({ bundled: bundled, storage: brokenStorage, fetchImpl: fetchImpl });
  equal(await broken.refresh(), "UNAVAILABLE", "Speicherfehler verhindert Update");
  equal(broken.catalog.revision, 3, "Stand bleibt bei Speicherfehler");

  var dropping = content.createStore({
    bundled: bundled,
    storage: content.memoryStorage(),
    fetchImpl: function () {
      var copy = nextRevisionCatalog();
      copy.cards.splice(3, 1);
      return Promise.resolve(response(copy));
    }
  });
  equal(await dropping.refresh(), "INVALID_OR_INCOMPLETE", "unvollstaendiger Serverstand abgelehnt");
  equal(dropping.catalog.revision, 3, "Stand bleibt bei unvollstaendigem Serverstand");

  var offline = content.createStore({
    bundled: bundled,
    storage: content.memoryStorage(),
    fetchImpl: function () { return Promise.reject(new Error("offline")); }
  });
  equal(await offline.refresh(), "UNAVAILABLE", "Netzfehler");

  var insecure = content.createStore({
    bundled: bundled,
    storage: content.memoryStorage(),
    fetchImpl: fetchImpl,
    contentUrl: "http://example.org/content"
  });
  equal(await insecure.refresh(), "NOT_CONFIGURED", "nur HTTPS");

  var huge = content.createStore({
    bundled: bundled,
    storage: content.memoryStorage(),
    fetchImpl: function () {
      return Promise.resolve(response("{}", { headers: { "content-length": String(9 * 1024 * 1024) } }));
    }
  });
  equal(await huge.refresh(), "INVALID_OR_INCOMPLETE", "8-MB-Grenze");

  var rejectedText = content.createStore({
    bundled: bundled,
    storage: content.memoryStorage(),
    fetchImpl: function () { return Promise.resolve(response("kein json")); }
  });
  equal(await rejectedText.refresh(), "INVALID_OR_INCOMPLETE", "Nicht-JSON abgelehnt");

  var sample = bundled.notes[0].detailed;
  var parsed = notes.blocks(sample, { heuristics: true });
  ok(parsed.length > 3, "Lernzettel wird in Bloecke zerlegt");
  var joined = parsed.map(function (block) { return block.text; }).join("\n");
  ok(joined.indexOf("EXAMEN 2027") < 0, "alter Kopf entfernt");
  ok(joined.indexOf("Lernzettel zum Examen") < 0, "Variantenzeile entfernt");
  ok(joined.indexOf("Quellen und Einordnung") < 0, "Fusszeile entfernt");
  ok(joined.indexOf("Grundlagen") >= 0, "Inhalt erhalten");
  var headings = notes.headings(parsed);
  ok(headings.length >= 3, "Ueberschriften erkannt");
  ok(
    headings.every(function (heading) { return /\[[^\]]+\]$/.test(heading.text); }),
    "Ueberschriften tragen Fundstellen"
  );
  var citation = notes.splitCitation(headings[0].text);
  ok(Boolean(citation.citation), "Fundstelle wird getrennt");
  ok(citation.label.length > 0, "Titel bleibt erhalten");

  // Suche: alle Treffer sind nicht ueberlappend und in Reihenfolge.
  var term = "Pflege";
  var all = [];
  parsed.forEach(function (block, index) {
    notes.ranges(block.text, term).forEach(function (range) {
      all.push({ blockIndex: index, offset: range[0] });
    });
  });
  ok(all.length > 0, "Suchbegriff kommt vor");
  equal(notes.countMatches(parsed, term), all.length, "Trefferzahl stimmt");
  var first = notes.firstMatch(parsed, term);
  equal(first.blockIndex, all[0].blockIndex, "erster Treffer im ersten Block");
  var second = notes.nextMatch(parsed, term, first);
  ok(second && (second.blockIndex > first.blockIndex || second.offset > first.offset), "naechster Treffer fortschreitend");
  var back = notes.previousMatch(parsed, term, second);
  equal(back.blockIndex, first.blockIndex, "vorheriger Treffer korrekt");
  equal(back.offset, first.offset, "vorheriger Treffer Offset");
  equal(notes.nextMatch(parsed, "  ", first), null, "leere Suche ohne Treffer");

  // Seitenzuordnung wie in der App
  var synthetic = [
    { text: "Zeile 1\nZeile 2" },
    { text: "Zeile 3" },
    { text: "Zeile 4\nZeile 5" }
  ];
  var placement = notes.pagesAfterBlocks(synthetic, [1, 2, 3]);
  equal(placement.get(0)[0], 0, "Seite 1 nach Block 0");
  equal(placement.get(1)[0], 1, "Seite 2 nach Block 1");
  ok(placement.get(2).indexOf(2) >= 0, "Seite 3 nach Block 2");

  var full = notes.blocks(sample, { fullText: true });
  ok(full.map(function (block) { return block.text; }).join("\n").indexOf("EXAMEN 2027") >= 0, "Volltext behaelt Kopf");

  var stats = notes.stats(parsed);
  ok(stats.words > 200, "Wortzahl plausibel");
  ok(stats.minutes >= 1, "Lesezeit plausibel");

  // Listen und Tabellen
  var listy = notes.blocks("EXAMEN 2027 | LERNZETTEL\n1\nThema\nAusführlich · Lernzettel zum Examen\nGrundlagen [S. 1]\nEin Satz.\n• Punkt eins\n• Punkt zwei\n2. Dritter Punkt", { heuristics: true });
  var kinds = listy.map(function (block) { return block.kind; });
  ok(kinds.indexOf("heading") >= 0, "Ueberschrift erkannt");
  equal(listy.filter(function (block) { return block.kind === "list"; }).length, 3, "drei Listenpunkte");
  var tableLike = notes.blocks("A | B\n1 | 2\n3 | 4", { heuristics: true });
  ok(tableLike.filter(function (block) { return block.kind === "table"; }).length >= 2, "Tabelle erkannt");

  // Vollstaendigkeit: kein Inhalt geht bei der Aufbereitung verloren.
  function meaningfulWords(text) {
    return text
      .split(/\s+/)
      .filter(Boolean)
      .filter(function (word) {
        return !/^[•●▪\-*]$/.test(word) && !/^\d+[.)]$/.test(word);
      });
  }

  function expectedWords(raw) {
    var lines = raw.split("\n");
    var kept = [];
    var afterHeader = false;
    for (var index = 0; index < lines.length; index += 1) {
      var line = lines[index].trim();
      if (/^EXAMEN 2027 \| LERNZETTEL/.test(line)) {
        afterHeader = true;
        continue;
      }
      if (afterHeader && /^\d{1,3}$/.test(line)) {
        afterHeader = false;
        continue;
      }
      afterHeader = false;
      if (line === "Quellen und Einordnung") break;
      kept.push(line);
    }
    kept.splice(0, 2); // Titelzeile und Variante
    return meaningfulWords(kept.join(" "));
  }

  window.PE_BUNDLED_RAW.notes.slice(0, 8).forEach(function (note) {
    var parsedNote = notes.blocks(note.detailed, { heuristics: true });
    var actual = meaningfulWords(parsedNote.map(function (block) { return block.text; }).join(" "));
    var expected = expectedWords(note.detailed);
    if (actual.length !== expected.length || actual.some(function (word, index) { return word !== expected[index]; })) {
      ok(false, "Text vollstaendig: " + note.topic + " (" + actual.length + " statt " + expected.length + " Woerter)");
    } else {
      ok(true, "Text vollstaendig: " + note.topic);
    }
  });

  // Seitenmarken aus der PDF-Extraktion
  equal(notes.pageCount(sample), 3, "drei Originalseiten erkannt");
  var pageNumbers = parsed.map(function (block) { return block.page; });
  ok(pageNumbers.indexOf(1) >= 0 && pageNumbers.indexOf(2) >= 0, "Bloecke kennen ihre Originalseite");
  ok(notes.pageCount(sample) >= Math.max.apply(null, pageNumbers), "Seitenzahl deckt alle Bloecke ab");
  ok(pageNumbers.every(function (value) { return value >= 1 && value <= 3; }), "Seitenzahlen im gueltigen Bereich");
  ok(joined.indexOf("EXAMEN 2027 | LERNZETTEL 2") < 0, "Seitenkopf auf Seite 2 entfernt");

  // Fassungswahl und Suchindex
  var v2 = { topic: "Thema", short: "Kurz neu", balanced: "B", detailed: "Ausführlich neu", sources: ["x"], formatVersion: 2 };
  var v1 = { topic: "Thema", short: "Kurz alt", balanced: "B", detailed: "Ausführlich alt", sources: ["x"], formatVersion: 1 };
  equal(notes.resolveNote([v1, v2], "Thema"), v2, "neue Fassung bevorzugt");
  equal(notes.resolveNote([v1], "Thema"), v1, "alte Fassung als Offline-Fallback");
  equal(notes.resolveNote([], "Thema"), null, "kein Lernzettel");

  var index = notes.createSearchIndex(bundled.notes);
  var hit = index.search("Herzinsuffizienz");
  ok(hit.size > 0, "Suchindex findet Themen");
  ok(index.search("").size === 0, "leere Suche liefert nichts");

  // ------------------------------------------------------------- Fortschritt

  var questions = bundled.quizzes.concat([
    {
      id: "quiz-test-1", published: "2027-01-01", topic: bundled.notes[0].topic,
      question: "Frage 1?", options: ["a", "b", "c", "d"], correctIndex: 1,
      explanation: "Weil b.", sources: ["s"]
    },
    {
      id: "quiz-test-2", published: "2027-01-01", topic: bundled.notes[0].topic,
      question: "Frage 2?", options: ["a", "b", "c", "d"], correctIndex: 0,
      explanation: "Weil a.", sources: ["s"]
    }
  ]).slice(-2);

  var session = progress.emptySession(questions);
  ok(progress.isValidSession(session, questions), "leere Sitzung gueltig");
  session = progress.answer(session, 1, questions);
  ok(progress.isValidSession(session, questions), "Antwort gespeichert");
  session = progress.advance(session, questions);
  equal(session.index, 1, "weiter zur naechsten Frage");
  session = progress.answer(session, 3, questions);
  session = progress.advance(session, questions);
  equal(session.index, 2, "Sitzung abgeschlossen");
  equal(progress.correctCount(session, questions), 1, "eine richtige Antwort");
  equal(progress.reviewIndices(session, questions, true).length, 1, "eine falsche Antwort");
  equal(progress.topicResults(session, questions)[0].total, 2, "Themenergebnis summiert");
  var changed = clone(questions);
  changed[0].options = ["w", "x", "y", "z"];
  ok(!progress.isValidSession(session, changed), "geaenderte Fragen machen Sitzung ungueltig");
  ok(progress.fingerprint(questions) !== progress.fingerprint(changed), "Fingerabdruck aendert sich");

  // ------------------------------------------------------------------ Ergebnis

  console.log((checks - failures) + " / " + checks + " Pruefungen bestanden");
  if (failures) {
    console.error(failures + " Fehler");
    process.exitCode = 1;
  }
}

storageTests().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
