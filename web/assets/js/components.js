/* Gemeinsame Bausteine und Ports kleiner Domaenenfunktionen. */
(function (root) {
  "use strict";
  var ui = root.PE.ui;
  var content = root.PE.content;
  var notes = root.PE.notes;
  var h = ui.h;

  // ------------------------------------------------------- Karten-Sichtbarkeit

  function matching(cards, query) {
    var term = String(query || "").trim().toLowerCase();
    if (!term) return cards;
    return cards.filter(function (card) {
      return (
        card.topic.toLowerCase().indexOf(term) >= 0 ||
        card.front.toLowerCase().indexOf(term) >= 0 ||
        card.back.toLowerCase().indexOf(term) >= 0
      );
    });
  }

  function visible(cards, learned, showLearned) {
    return showLearned
      ? cards
      : cards.filter(function (card) {
          return !learned.has(card.id);
        });
  }

  function topicCounts(cards, topic, learned, showLearned) {
    var scoped = cards.filter(function (card) {
      return card.topic === topic;
    });
    var learnedCount = scoped.filter(function (card) {
      return learned.has(card.id);
    }).length;
    return {
      total: scoped.length,
      learned: learnedCount,
      visible: showLearned ? scoped.length : scoped.length - learnedCount
    };
  }

  // -------------------------------------------------------------- Fall-Darstellung

  /** Port von CasePresentation.sections (nur Anzeige, Text bleibt unveraendert). */
  function caseSections(text) {
    var lines = String(text || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map(function (line) {
        return line.trim();
      });
    var sections = [];
    var paragraphs = [];
    var heading = null;
    var paragraph = "";
    function flushParagraph() {
      if (paragraph.trim()) paragraphs.push(paragraph.trim());
      paragraph = "";
    }
    function flushSection() {
      flushParagraph();
      if (heading !== null || paragraphs.length) {
        sections.push({ heading: heading, paragraphs: paragraphs.slice() });
      }
      paragraphs = [];
      heading = null;
    }
    lines.forEach(function (line, i) {
      var previous = lines[i - 1] || "";
      var next = lines[i + 1] || "";
      var previousEnd = previous.slice(-1);
      var isHeading =
        line === "FALLSITUATION" ||
        (line.length >= 3 &&
          line.length <= 65 &&
          /[A-ZÄÖÜ]/.test(line[0]) &&
          !line.endsWith(".") &&
          !line.endsWith(":") &&
          [".", "!", "?", "“", "”"].indexOf(previousEnd) >= 0 &&
          next.length > line.length &&
          /[A-ZÄÖÜ]/.test(next[0] || ""));
      if (!line) {
        flushParagraph();
      } else if (isHeading) {
        flushSection();
        heading = line;
      } else {
        if (
          paragraph &&
          [".", "!", "?", "“", "”"].indexOf(previousEnd) >= 0 &&
          /[A-ZÄÖÜ]/.test(line[0] || "")
        ) {
          flushParagraph();
        }
        if (paragraph) paragraph += " ";
        paragraph += line;
      }
    });
    flushSection();
    return sections;
  }

  /** Port von readableCaseText: harte PDF-Zeilenumbrueche entfernen, Listen erhalten. */
  function readableCaseText(text) {
    var result = [];
    String(text || "")
      .trim()
      .split("\n")
      .forEach(function (raw) {
        var line = raw.trim();
        if (!line) {
          if (result.length && result[result.length - 1] !== "") result.push("");
        } else if (
          !result.length ||
          result[result.length - 1] === "" ||
          /^(?:[•●▪]|[0-9]+[.)])\s.*/.test(line) ||
          line === "FALLSITUATION"
        ) {
          result.push(line);
        } else if (result[result.length - 1] === "FALLSITUATION") {
          result.push(line);
        } else {
          result[result.length - 1] += " " + line;
        }
      });
    return result.join("\n").trim();
  }

  // ------------------------------------------------------------------ Bausteine

  function pageHeader(options) {
    var actions = (options.actions || []).filter(Boolean);
    return h(
      "header",
      { class: "page-head" },
      [
        h("div", { class: "page-head__text" }, [
          options.eyebrow ? h("div", { class: "eyebrow", text: options.eyebrow }) : null,
          h("h1", { text: options.title }),
          options.lede ? h("p", { class: "lede", text: options.lede }) : null
        ]),
        actions.length ? h("div", { class: "row" }, actions) : null
      ]
    );
  }

  function emptyState(options) {
    return h(
      "div",
      { class: "card card--pad", style: { textAlign: "center", display: "flex", flexDirection: "column", gap: "12px", alignItems: "center" } },
      [
        h("div", { class: "quick__icon" }, [ui.icon(options.icon || "info", 24)]),
        h("h2", { class: "card__title", text: options.title }),
        options.text ? h("p", { class: "muted", style: { maxWidth: "52ch" }, text: options.text }) : null,
        options.actions && options.actions.length ? h("div", { class: "row", style: { justifyContent: "center" } }, options.actions) : null
      ]
    );
  }

  function panel(options) {
    return h(
      "section",
      { class: "card" + (options.class ? " " + options.class : "") },
      [
        options.title || options.actions
          ? h(
              "div",
              { class: "row row--between", style: { padding: "16px 18px 0" } },
              [
                h("h2", { style: { fontSize: "15px", fontWeight: "650" }, text: options.title || "" }),
                options.actions ? h("div", { class: "row" }, options.actions) : null
              ]
            )
          : null,
        h("div", { class: "card__body" }, options.children)
      ]
    );
  }

  function statGrid(items) {
    return h(
      "div",
      { class: "stat-grid" },
      items.map(function (item) {
        return h("div", { class: "stat" }, [
          h("div", { class: "stat__value", text: item.value }),
          h("div", { class: "stat__label", text: item.label })
        ]);
      })
    );
  }

  function topicIcon(title) {
    var t = title.toLowerCase();
    if (["herz", "kreislauf", "lunge", "thrombose", "embolie"].some(function (word) { return t.indexOf(word) >= 0; })) return "target";
    if (["ethik", "recht", "sgb", "verfügung", "qualität"].some(function (word) { return t.indexOf(word) >= 0; })) return "shield";
    if (["kommunika", "beratung", "rolle", "konflikt", "corbin", "familie"].some(function (word) { return t.indexOf(word) >= 0; })) return "cases";
    if (["ernährung", "sondenkost", "fieber"].some(function (word) { return t.indexOf(word) >= 0; })) return "book-open";
    if (["sturz", "fraktur", "arthritis", "wund", "dermatitis", "lymph"].some(function (word) { return t.indexOf(word) >= 0; })) return "layers";
    return "book";
  }

  function noteHref(topicIndex, depth, query) {
    var base = "#/note/" + topicIndex + "/" + (depth || "main");
    if (query && query.trim()) base += "?q=" + encodeURIComponent(query.trim());
    return base;
  }

  function noteFor(topic) {
    var app = root.PE.app;
    return notes.resolveNote(app.catalog.notes, topic);
  }

  function examDayFor(topicTitle) {
    var entry = content.DEFAULT_TOPICS.find(function (item) {
      return item.title === topicTitle;
    });
    return entry ? entry.examDayTag : null;
  }

  function topicIndex(topicTitle) {
    return content.DEFAULT_TOPICS.findIndex(function (item) {
      return item.title === topicTitle;
    });
  }

  /** Quelle-Zeile eines Lernzettels in Dateiname und Zusatz trennen. */
  function sourceLabel(source) {
    var match = /^Lernzettel:\s*(.+?\.pdf)\s*(?:\((.*)\))?$/i.exec(source);
    if (!match) return { name: source, hint: "" };
    return { name: match[1], hint: match[2] || "" };
  }

  root.PE.components = {
    matching: matching,
    visible: visible,
    topicCounts: topicCounts,
    caseSections: caseSections,
    readableCaseText: readableCaseText,
    pageHeader: pageHeader,
    emptyState: emptyState,
    panel: panel,
    statGrid: statGrid,
    topicIcon: topicIcon,
    noteHref: noteHref,
    noteFor: noteFor,
    examDayFor: examDayFor,
    topicIndex: topicIndex,
    sourceLabel: sourceLabel
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
