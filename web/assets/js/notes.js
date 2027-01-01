/*
 * Lernzettel-Aufbereitung fuer die HTML-Version.
 *
 * Grundlage ist NotePresentation.kt aus der Android-App. Erweiterungen:
 *
 *  1. Seitenmarken aus der PDF-Extraktion ("EXAMEN 2027 | LERNZETTEL" +
 *     Seitenzahl, bzw. "EXAMENSVORBEREITUNG · LERNZETTEL 2") werden erkannt.
 *     Dadurch bleibt die Originalseite eines Absatzes bekannt: die Textansicht
 *     kann Seiten trennen, und die Bildansicht kann auf dieselbe Seite springen.
 *  2. Listenpunkte und Tabellenzeilen bleiben eigene Bloecke, statt in einem
 *     Absatz zu verschwinden.
 *
 * Es wird kein Zeichen erfunden. Entfernt werden ausschliesslich
 * Layout-Wiederholungen (Seitenkopf, Seitenzahl, Titelzeile, Fusszeile) - genau
 * die Zeilen, die NotePresentation ebenfalls ausblendet. Der Volltextmodus
 * zeigt weiterhin den unveraenderten Rohtext.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PE = root.PE || {};
  root.PE.notes = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var OLD_PAGE_HEADER = /^EXAMEN 2027 \| LERNZETTEL(?:\s+\d{1,3})?$/;
  var MODERN_PAGE_HEADER = /^EXAMENSVORBEREITUNG · (?:LERNZETTEL|MUSTERLÖSUNGEN)(?:\s+\d{1,3})?$/;
  var QUERY_HEADER = /^(Kurz|Ausgeglichen|Ausführlich) · Lernzettel zum Examen.*$/;
  var OLD_HEADING = /^[^\[\]]{1,180}\[[^\[\]]{1,240}\]$/;
  var BULLET_MARKER = /^([•●▪]|[-*]|\d+[.)])\s+/;
  var NUMBERED_HEADING = /^\d+\s*·\s*[^a-z]{3,150}$/;
  var PAGE_NUMBER = /^\d{1,3}$/;

  function normalize(raw) {
    return String(raw == null ? "" : raw)
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n");
  }

  function isCurrentPdfText(raw) {
    return normalize(raw)
      .split("\n")
      .some(function (line) {
        return line.trim().indexOf("EXAMENSVORBEREITUNG ·") === 0;
      });
  }

  function upperHeading(line) {
    return (
      line.length >= 3 &&
      line.length <= 120 &&
      /[A-Za-zÄÖÜäöüß]/.test(line) &&
      /[A-ZÄÖÜ]/.test(line) &&
      !/[a-zäöüß]/.test(line) &&
      !line.endsWith(".")
    );
  }

  // ---------------------------------------------------------------- Zerlegung

  /**
   * Rohzeilen in Eintraege umwandeln:
   * { text, page, rawIndex }
   * Seitenkopf, Seitenzahl, Titelzeile und Fusszeile werden entfernt.
   */
  function prepare(raw) {
    var normal = normalize(raw);
    var oldFormat = /^EXAMEN 2027 \| LERNZETTEL/m.test(normal);
    var modern = isCurrentPdfText(normal);
    var rawLines = normal.split("\n");
    var entries = [];
    var page = 0;
    var afterHeader = false;

    rawLines.forEach(function (rawLine, rawIndex) {
      var line = rawLine.trim();
      if (OLD_PAGE_HEADER.test(line) || MODERN_PAGE_HEADER.test(line)) {
        page += 1;
        afterHeader = true;
        return;
      }
      if (afterHeader && PAGE_NUMBER.test(line)) {
        afterHeader = false;
        return;
      }
      afterHeader = false;
      entries.push({ text: line, page: page || 1, rawIndex: rawIndex });
    });

    // Fusszeile ("Quellen und Einordnung" + Fundstellen-Hinweis) abschneiden.
    var footerAt = -1;
    for (var i = 0; i < entries.length - 1; i += 1) {
      if (
        entries[i].text === "Quellen und Einordnung" &&
        /^Fundstellen bezeichnen PDF-Seiten der Originaldateien\./.test(entries[i + 1].text)
      ) {
        footerAt = i;
        break;
      }
    }
    if (footerAt >= 0) entries = entries.slice(0, footerAt);

    // Fuehrende Leerzeilen entfernen.
    while (entries.length && entries[0].text === "") entries.shift();

    // Titelzeile und Variantenzeile des Altformats entfernen.
    if (oldFormat && entries.length >= 2 && QUERY_HEADER.test(entries[1].text)) {
      entries.shift();
      entries.shift();
    }

    return {
      entries: entries,
      oldFormat: oldFormat,
      modern: modern,
      pageCount: Math.max(1, page)
    };
  }

  function splitBullet(line) {
    var match = BULLET_MARKER.exec(line);
    if (!match) return null;
    return {
      marker: match[1],
      ordered: /^\d/.test(match[1]),
      text: line.slice(match[0].length).trim()
    };
  }

  /** Auch ein einzelnes " | " ist ein Tabellentrenner; Prosa mit Leerzeichen nicht. */
  function tableCells(line) {
    if (line.indexOf(" | ") >= 0) {
      return line.split(/\s*\|\s*/).map(function (cell) { return cell.trim(); });
    }
    if (line.split("\t").length >= 2) {
      return line.split("\t").map(function (cell) { return cell.trim(); });
    }
    return null;
  }

  function isTableLine(line) {
    if (line.length > 400) return false;
    var cells = tableCells(line);
    return Boolean(cells && cells.length >= 2 && cells.every(function (cell) { return cell.length > 0; }));
  }

  // ------------------------------------------------------------------ Bloecke

  /**
   * @param {string} raw
   * @param {object} [options]
   * @param {Set<number>} [options.headingLines]     Ueberschriftszeilen aus dem PDF-Index
   * @param {Set<number>} [options.breakBeforeLines]  Seitenumbrueche aus dem PDF-Index
   * @param {boolean} [options.fullText]             Rohtext ohne Aufbereitung
   * @param {boolean} [options.heuristics]           Ueberschriften ohne PDF-Index schaetzen
   * @returns {Array<{text: string, isHeading: boolean, kind: string, page: number}>}
   */
  function blocks(raw, options) {
    options = options || {};
    var text = normalize(raw);
    if (!text.trim()) return [];
    if (options.fullText) return fullTextBlocks(text);

    var prepared = prepare(text);
    var headingLines = options.headingLines || new Set();
    var breakBeforeLines = options.breakBeforeLines || new Set();
    var heuristics = options.heuristics !== false;
    var entries = prepared.entries;
    var result = [];
    var pending = [];
    var pendingPage = null;
    var skipSources = false;

    function flush() {
      if (!pending.length) return;
      var joined = pending.join(" ").replace(/\s+/g, " ").trim();
      if (joined) {
        result.push({ text: joined, isHeading: false, kind: "paragraph", page: pendingPage || 1 });
      }
      pending = [];
      pendingPage = null;
    }

    function push(entry, block) {
      block.page = entry.page;
      result.push(block);
    }

    for (var i = 0; i < entries.length; i += 1) {
      var entry = entries[i];
      var line = entry.text;

      if (breakBeforeLines.has(entry.rawIndex)) flush();

      if (prepared.modern && /^QUELLEN(?: UND .{1,80})?$/i.test(line)) {
        flush();
        skipSources = true;
        continue;
      }
      if (skipSources) {
        if (upperHeading(line) && line.indexOf("ABBILDUNG") !== 0) skipSources = false;
        else continue;
      }

      if (line === "") {
        flush();
        continue;
      }

      // Umgebrochene Ueberschrift ("... [Pflege 251–\n253]") zusammenfuehren.
      if (
        prepared.oldFormat &&
        line.indexOf("[") >= 0 &&
        line.indexOf("]") < 0 &&
        i + 1 < entries.length &&
        entries[i + 1].text.indexOf("]") >= 0
      ) {
        var combined = line + " " + entries[i + 1].text;
        if (OLD_HEADING.test(combined)) {
          line = combined;
          i += 1;
        }
      }

      var heading =
        headingLines.has(entry.rawIndex) && line !== ""
          ? true
          : prepared.oldFormat
            ? OLD_HEADING.test(line)
            : heuristics && (upperHeading(line) || NUMBERED_HEADING.test(line));

      if (heading) {
        flush();
        push(entry, { text: line, isHeading: true, kind: "heading" });
        continue;
      }

      var bullet = splitBullet(line);
      if (bullet) {
        flush();
        push(entry, {
          text: bullet.text,
          isHeading: false,
          kind: "list",
          marker: bullet.marker,
          ordered: bullet.ordered
        });
        continue;
      }

      if (isTableLine(line)) {
        flush();
        push(entry, {
          text: line,
          isHeading: false,
          kind: "table",
          cells: tableCells(line)
        });
        continue;
      }

      if (!pending.length) pendingPage = entry.page;
      if (pendingPage !== entry.page) {
        flush();
        pendingPage = entry.page;
      }
      pending.push(line);
    }
    flush();

    return groupTables(result);
  }

  /** Aufeinanderfolgende Tabellenzeilen mit gleicher Spaltenzahl als Tabelle belassen. */
  function groupTables(list) {
    var result = list.slice();
    var run = [];

    function flushRun() {
      if (run.length >= 2) {
        var columns = run[0].cells.length;
        if (run.every(function (block) { return block.cells.length === columns; })) {
          run.forEach(function (block, index) {
            block.kind = "table";
            block.rowIndex = index;
          });
          run = [];
          return;
        }
      }
      run.forEach(function (block) {
        block.kind = "paragraph";
        delete block.cells;
        delete block.rowIndex;
      });
      run = [];
    }

    result.forEach(function (block) {
      if (block.kind === "table") run.push(block);
      else flushRun();
    });
    flushRun();
    return result;
  }

  /** Port von NotePresentation.sections (Abschnitte aus Ueberschriften). */
  function sections(raw) {
    var result = [];
    var current = null;
    blocks(raw, { heuristics: true }).forEach(function (block) {
      if (block.isHeading) {
        current = { heading: block.text, paragraphs: [] };
        result.push(current);
      } else {
        if (!current) {
          current = { heading: null, paragraphs: [] };
          result.push(current);
        }
        current.paragraphs.push(block.text);
      }
    });
    return result;
  }

  /** Rohtext in Bloecke, ohne Kopf, Fusszeile oder Layout zu entfernen. */
  function fullTextBlocks(raw) {
    var text = normalize(raw);
    if (!text) return [];
    var lines = text.split("\n");
    var result = [];
    for (var i = 0; i < lines.length; i += 30) {
      result.push({
        text: lines.slice(i, i + 30).join("\n"),
        isHeading: false,
        kind: "pre",
        page: 1
      });
    }
    return result;
  }

  function pageCount(raw) {
    return prepare(raw).pageCount;
  }

  /** Jede Originalseite nach dem Textblock, der ihre letzte Zeile enthaelt. */
  function pagesAfterBlocks(list, pageEnds) {
    if (!list.length || !pageEnds.length) return new Map();
    var result = new Map();
    var page = 0;
    var line = 0;
    list.forEach(function (block, blockIndex) {
      var end = line + (block.text.match(/\n/g) || []).length;
      while (page < pageEnds.length && pageEnds[page] <= end) {
        if (!result.has(blockIndex)) result.set(blockIndex, []);
        result.get(blockIndex).push(page);
        page += 1;
      }
      line = end + 1;
    });
    return result;
  }

  function headings(list) {
    return list
      .map(function (block, index) {
        return block.isHeading && block.text.trim()
          ? { blockIndex: index, text: block.text, page: block.page }
          : null;
      })
      .filter(Boolean);
  }

  function splitCitation(text) {
    var match = /^(.*?)\s*\[([^\[\]]+)\]\s*$/.exec(text);
    if (!match) return { label: text.trim(), citation: null };
    return { label: match[1].trim(), citation: match[2].trim() };
  }

  // -------------------------------------------------------------------- Suche

  function ranges(text, term) {
    var result = [];
    if (!term) return result;
    var lower = text.toLowerCase();
    var needle = term.toLowerCase();
    if (!needle) return result;
    var from = 0;
    while (from <= lower.length - needle.length) {
      var found = lower.indexOf(needle, from);
      if (found < 0) break;
      result.push([found, found + needle.length]);
      from = found + needle.length;
    }
    return result;
  }

  function firstMatch(list, query) {
    var term = String(query || "").trim();
    if (!term) return null;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].text.toLowerCase().indexOf(term.toLowerCase()) >= 0) {
        return { blockIndex: i, offset: list[i].text.toLowerCase().indexOf(term.toLowerCase()) };
      }
    }
    return null;
  }

  function isMatch(list, query, match) {
    var term = String(query || "").trim();
    var block = list[match.blockIndex];
    if (!block || !term || match.offset < 0) return false;
    if (match.offset > block.text.length - term.length) return false;
    return ranges(block.text, term).some(function (range) {
      return range[0] === match.offset;
    });
  }

  function nextMatch(list, query, after) {
    var term = String(query || "").trim();
    if (!term) return null;
    if (after && !isMatch(list, term, after)) return null;
    var startBlock = after ? after.blockIndex : 0;
    for (var index = startBlock; index < list.length; index += 1) {
      var start = after && index === after.blockIndex ? after.offset + term.length : 0;
      var found = list[index].text.toLowerCase().indexOf(term.toLowerCase(), start);
      if (found >= 0) return { blockIndex: index, offset: found };
    }
    return null;
  }

  function previousMatch(list, query, before) {
    var term = String(query || "").trim();
    if (!term || !isMatch(list, term, before)) return null;
    for (var index = before.blockIndex; index >= 0; index -= 1) {
      var text = list[index].text;
      var end = index === before.blockIndex ? before.offset : text.length;
      var lower = text.toLowerCase();
      var needle = term.toLowerCase();
      var start = 0;
      var last = -1;
      while (start <= end) {
        var found = lower.indexOf(needle, start);
        if (found < 0 || found >= end) break;
        last = found;
        start = found + term.length;
      }
      if (last >= 0) return { blockIndex: index, offset: last };
    }
    return null;
  }

  function countMatches(list, query) {
    var term = String(query || "").trim();
    if (!term) return 0;
    return list.reduce(function (total, block) {
      return total + ranges(block.text, term).length;
    }, 0);
  }

  function stats(list) {
    var words = 0;
    var headingCount = 0;
    list.forEach(function (block) {
      if (block.isHeading) headingCount += 1;
      words += block.text.trim().split(/\s+/).filter(Boolean).length;
    });
    return {
      words: words,
      headings: headingCount,
      minutes: Math.max(1, Math.round(words / 180))
    };
  }

  /**
   * Suchindex ueber die angezeigten Bloecke. Bevorzugt Fassungen mit
   * formatVersion >= 2; existieren nur alte Fassungen (Offline-Bundle), werden
   * diese durchsucht, statt das Thema faelschlich als "ohne Treffer" zu zeigen.
   */
  function createSearchIndex(notes) {
    var preferred = notes.filter(function (note) { return note.formatVersion >= 2; });
    var pool = preferred.length ? preferred : notes;
    var entries = new Map();
    var seen = new Set();
    pool.forEach(function (note) {
      if (seen.has(note.topic)) return;
      seen.add(note.topic);
      entries.set(note.topic, {
        main: blocks(note.detailed, { heuristics: true }),
        simple: blocks(note.short, { heuristics: true })
      });
    });
    return {
      search: function (query) {
        var term = String(query || "").trim();
        var hits = new Map();
        if (!term) return hits;
        entries.forEach(function (entry, topic) {
          var main = firstMatch(entry.main, term) !== null;
          var simple = firstMatch(entry.simple, term) !== null;
          if (main || simple) hits.set(topic, { main: main, simple: simple });
        });
        return hits;
      }
    };
  }

  /** Fassung eines Themas waehlen: neue Fassung bevorzugen, alte offline nutzen. */
  function resolveNote(notes, topic) {
    var matching = notes.filter(function (note) { return note.topic === topic; });
    if (!matching.length) return null;
    var modern = matching.find(function (note) { return note.formatVersion >= 2; });
    return modern || matching[0];
  }

  return {
    normalize: normalize,
    isCurrentPdfText: isCurrentPdfText,
    prepare: prepare,
    sections: sections,
    blocks: blocks,
    fullTextBlocks: fullTextBlocks,
    pageCount: pageCount,
    pagesAfterBlocks: pagesAfterBlocks,
    headings: headings,
    splitCitation: splitCitation,
    firstMatch: firstMatch,
    nextMatch: nextMatch,
    previousMatch: previousMatch,
    isMatch: isMatch,
    ranges: ranges,
    countMatches: countMatches,
    stats: stats,
    createSearchIndex: createSearchIndex,
    resolveNote: resolveNote,
    upperHeading: upperHeading
  };
});
