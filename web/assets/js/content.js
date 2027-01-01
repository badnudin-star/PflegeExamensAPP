/*
 * Inhaltskatalog der HTML-Version.
 *
 * Port von:
 *   app/.../domain/content/LearningCatalog.kt      (Modell + strikte Validierung)
 *   app/.../domain/content/CatalogUpdatePolicy.kt  (Update-Entscheidung)
 *   app/.../data/content/PublishedContentStore.kt  (Abruf + Persistenz)
 *
 * Regeln, die bewusst identisch zur App bleiben:
 *  - Ein ungueltiger oder unvollstaendiger Serverstand ersetzt NIE den lokalen Stand.
 *  - Nur eine hoehere Revision, die alle gelernten Inhalte erhaelt (oder sie
 *    ausdruecklich und kumulativ zurueckzieht), wird uebernommen.
 *  - Gleiche Revision mit abweichendem Inhalt gilt als widerspruechlich.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PE = root.PE || {};
  root.PE.content = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var DEFAULT_TOPICS = root.PE_DEFAULT_TOPICS || [];
  var TOPIC_TITLES = DEFAULT_TOPICS.map(function (entry) {
    return entry.title;
  });
  var TOPIC_TITLE_SET = new Set(TOPIC_TITLES);

  var DEFAULT_CONTENT_URL =
    (root.PE_CONFIG && root.PE_CONFIG.contentUrl) ||
    "https://pflegeexamen-content.badnudin.workers.dev/content";
  var MAX_BYTES = 8 * 1024 * 1024;
  var STORAGE_KEY = "pflegeexamens.published-learning.v1";
  var CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

  // ---------------------------------------------------------------- utilities

  function isBlank(value) {
    return typeof value !== "string" || value.trim().length === 0;
  }

  function asString(value) {
    return typeof value === "string" ? value : "";
  }

  function stringList(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(function (item) {
      return typeof item === "string";
    });
  }

  function hasSources(sources) {
    return sources.length > 0 && sources.every(function (source) {
      return !isBlank(source);
    });
  }

  function uniqueBy(items, key) {
    var seen = new Set();
    for (var i = 0; i < items.length; i += 1) {
      var value = key(items[i]);
      if (isBlank(value) || seen.has(value)) return false;
      seen.add(value);
    }
    return true;
  }

  /** Stabiler Vergleich (Schluessel sortiert), entspricht der Gleichheit der Dataklassen. */
  function canonical(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) {
      return "[" + value.map(canonical).join(",") + "]";
    }
    var keys = Object.keys(value).sort();
    return (
      "{" +
      keys
        .filter(function (key) {
          return value[key] !== undefined;
        })
        .map(function (key) {
          return JSON.stringify(key) + ":" + canonical(value[key]);
        })
        .join(",") +
      "}"
    );
  }

  function sameCatalog(a, b) {
    return canonical(a) === canonical(b);
  }

  // ------------------------------------------------------------ normalisation

  function normalizeCard(card) {
    return {
      id: asString(card.id),
      topic: asString(card.topic),
      front: asString(card.front),
      back: asString(card.back),
      sources: stringList(card.sources)
    };
  }

  /**
   * Lernzettel. `pages` und `images` sind Erweiterungen der HTML-Version:
   * optionale Originalseiten (Bild-URLs) und Abbildungen, die im Text verankert
   * werden koennen. Die Android-App ignoriert unbekannte Felder, deshalb bleibt
   * derselbe Katalog fuer beide Clients gueltig.
   */
  function normalizeNote(note) {
    return {
      topic: asString(note.topic),
      short: asString(note.short),
      balanced: asString(note.balanced),
      detailed: asString(note.detailed),
      sources: stringList(note.sources),
      formatVersion:
        typeof note.formatVersion === "number" ? note.formatVersion : 1,
      pages: Array.isArray(note.pages)
        ? note.pages
            .filter(function (page) {
              return page && typeof page.image === "string" && page.image.length > 0;
            })
            .map(function (page, index) {
              return {
                page:
                  typeof page.page === "number" && isFinite(page.page)
                    ? Math.trunc(page.page)
                    : index + 1,
                image: page.image,
                caption: asString(page.caption),
                // Optional: SHA-256 der angezeigten Textfassung. Nur wenn der
                // Digest passt, gilt die Seite als "zur Textfassung passend".
                digest: asString(page.digest),
                afterBlock:
                  typeof page.afterBlock === "number" && isFinite(page.afterBlock)
                    ? Math.trunc(page.afterBlock)
                    : null,
                headings: Array.isArray(page.headings)
                  ? page.headings
                      .filter(function (heading) {
                        return heading && typeof heading.text === "string";
                      })
                      .map(function (heading) {
                        return {
                          text: asString(heading.text),
                          block:
                            typeof heading.block === "number" ? heading.block : null
                        };
                      })
                  : []
              };
            })
        : [],
      images: Array.isArray(note.images)
        ? note.images
            .filter(function (image) {
              return image && typeof image.src === "string" && image.src.length > 0;
            })
            .map(function (image) {
              return {
                src: image.src,
                alt: asString(image.alt),
                caption: asString(image.caption),
                afterBlock:
                  typeof image.afterBlock === "number" && isFinite(image.afterBlock)
                    ? Math.trunc(image.afterBlock)
                    : null
              };
            })
        : [],
      pdfUrl: asString(note.pdfUrl)
    };
  }

  function normalizeCase(item) {
    return {
      id: asString(item.id),
      published: asString(item.published),
      examDay:
        typeof item.examDay === "number" && /^[1-3]$/.test(String(item.examDay))
          ? item.examDay
          : null,
      title: asString(item.title),
      diseases: stringList(item.diseases),
      text: asString(item.text),
      instructions: asString(item.instructions),
      answerNote: asString(item.answerNote),
      sources: stringList(item.sources),
      questions: Array.isArray(item.questions)
        ? item.questions.map(function (question) {
            return {
              question: asString(question.question),
              answer: asString(question.answer),
              sources: stringList(question.sources)
            };
          })
        : []
    };
  }

  function normalizeQuiz(item) {
    return {
      id: asString(item.id),
      published: asString(item.published),
      topic: asString(item.topic),
      question: asString(item.question),
      options: stringList(item.options),
      correctIndex: typeof item.correctIndex === "number" ? item.correctIndex : -1,
      explanation: asString(item.explanation),
      sources: stringList(item.sources)
    };
  }

  /**
   * Strikte Validierung. Gibt `null` zurueck, sobald irgendetwas nicht stimmt -
   * genau wie LearningCatalogCodec.parse: niemals teilweise uebernehmen.
   */
  function parseCatalog(input) {
    var raw = input;
    if (typeof raw === "string") {
      try {
        raw = JSON.parse(raw);
      } catch (error) {
        return null;
      }
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

    // Ganzzahlen wie in Kotlin: 1.5 ist kein gueltiger Stand.
    if (raw.schemaVersion !== undefined && !Number.isInteger(raw.schemaVersion)) return null;
    if (raw.revision !== undefined && !Number.isInteger(raw.revision)) return null;

    var catalog = {
      schemaVersion: raw.schemaVersion === undefined ? 1 : raw.schemaVersion,
      revision: raw.revision === undefined ? 0 : raw.revision,
      notes: Array.isArray(raw.notes) ? raw.notes.map(normalizeNote) : [],
      cards: Array.isArray(raw.cards) ? raw.cards.map(normalizeCard) : [],
      cases: Array.isArray(raw.cases) ? raw.cases.map(normalizeCase) : [],
      quizzes: Array.isArray(raw.quizzes) ? raw.quizzes.map(normalizeQuiz) : [],
      retiredCardIds: stringList(raw.retiredCardIds),
      retiredCaseIds: stringList(raw.retiredCaseIds)
    };

    if (catalog.schemaVersion !== 1 || catalog.revision < 0) return null;

    if (
      !uniqueBy(catalog.notes, function (note) {
        return note.topic;
      }) ||
      catalog.notes.some(function (note) {
        return (
          !TOPIC_TITLE_SET.has(note.topic) ||
          !Number.isInteger(note.formatVersion) ||
          note.formatVersion < 0 ||
          isBlank(note.short) ||
          isBlank(note.balanced) ||
          isBlank(note.detailed) ||
          !hasSources(note.sources)
        );
      })
    ) {
      return null;
    }

    if (
      !uniqueBy(catalog.cards, function (card) {
        return card.id;
      }) ||
      catalog.cards.some(function (card) {
        return (
          !TOPIC_TITLE_SET.has(card.topic) ||
          isBlank(card.front) ||
          isBlank(card.back) ||
          !hasSources(card.sources)
        );
      })
    ) {
      return null;
    }

    var retiredCards = new Set(catalog.retiredCardIds);
    if (
      catalog.retiredCardIds.some(isBlank) ||
      retiredCards.size !== catalog.retiredCardIds.length ||
      catalog.cards.some(function (card) {
        return retiredCards.has(card.id);
      })
    ) {
      return null;
    }

    if (
      !uniqueBy(catalog.cases, function (item) {
        return item.id;
      }) ||
      catalog.cases.some(function (item) {
        return (
          isBlank(item.published) ||
          isBlank(item.text) ||
          !hasSources(item.sources) ||
          item.diseases.length === 0 ||
          item.diseases.some(isBlank) ||
          item.questions.length === 0 ||
          item.questions.some(function (question) {
            return (
              isBlank(question.question) ||
              isBlank(question.answer) ||
              !hasSources(question.sources)
            );
          })
        );
      })
    ) {
      return null;
    }

    var retiredCases = new Set(catalog.retiredCaseIds);
    if (
      catalog.retiredCaseIds.some(isBlank) ||
      retiredCases.size !== catalog.retiredCaseIds.length ||
      catalog.cases.some(function (item) {
        return retiredCases.has(item.id);
      })
    ) {
      return null;
    }

    if (
      !uniqueBy(catalog.quizzes, function (quiz) {
        return quiz.id;
      }) ||
      catalog.quizzes.some(function (quiz) {
        return (
          isBlank(quiz.published) ||
          !TOPIC_TITLE_SET.has(quiz.topic) ||
          isBlank(quiz.question) ||
          quiz.options.length !== 4 ||
          quiz.options.some(isBlank) ||
          new Set(quiz.options).size !== 4 ||
          !Number.isInteger(quiz.correctIndex) ||
          !(quiz.correctIndex >= 0 && quiz.correctIndex <= 3) ||
          isBlank(quiz.explanation) ||
          !hasSources(quiz.sources)
        );
      })
    ) {
      return null;
    }

    return catalog;
  }

  // -------------------------------------------------------------- update policy

  function preservesLearningItems(base, candidate) {
    var topics = new Set(candidate.notes.map(function (note) { return note.topic; }));
    var cards = new Set(candidate.cards.map(function (card) { return card.id; }));
    var retired = new Set(candidate.retiredCardIds);
    var cases = new Set(candidate.cases.map(function (item) { return item.id; }));
    var retiredCases = new Set(candidate.retiredCaseIds);

    var cumulativeCards =
      retired.size === candidate.retiredCardIds.length &&
      candidate.retiredCardIds.every(function (id) {
        return !isBlank(id) && !cards.has(id);
      }) &&
      base.retiredCardIds.every(function (id) { return retired.has(id); });

    var cumulativeCases =
      retiredCases.size === candidate.retiredCaseIds.length &&
      candidate.retiredCaseIds.every(function (id) {
        return !isBlank(id) && !cases.has(id);
      }) &&
      base.retiredCaseIds.every(function (id) { return retiredCases.has(id); });

    return (
      cumulativeCards &&
      cumulativeCases &&
      base.notes.every(function (note) { return topics.has(note.topic); }) &&
      base.cards.every(function (card) {
        return cards.has(card.id) || retired.has(card.id);
      }) &&
      base.cases.every(function (item) {
        return cases.has(item.id) || retiredCases.has(item.id);
      })
    );
  }

  var Decision = {
    UPDATE: "UPDATE",
    UP_TO_DATE: "UP_TO_DATE",
    SERVER_OLDER: "SERVER_OLDER",
    REJECTED: "REJECTED"
  };

  function decideRefresh(base, candidate) {
    if (candidate.revision < base.revision) return Decision.SERVER_OLDER;
    if (candidate.revision === base.revision) {
      return sameCatalog(base, candidate) ? Decision.UP_TO_DATE : Decision.REJECTED;
    }
    return preservesLearningItems(base, candidate)
      ? Decision.UPDATE
      : Decision.REJECTED;
  }

  function canUseAtStartup(base, candidate) {
    if (candidate.revision < base.revision) return false;
    if (candidate.revision === base.revision) return sameCatalog(base, candidate);
    return preservesLearningItems(base, candidate);
  }

  // ------------------------------------------------------------------- storage

  function memoryStorage() {
    var map = new Map();
    return {
      getItem: function (key) { return map.has(key) ? map.get(key) : null; },
      setItem: function (key, value) { map.set(key, String(value)); },
      removeItem: function (key) { map.delete(key); }
    };
  }

  var RefreshResult = {
    UPDATED: "UPDATED",
    UP_TO_DATE: "UP_TO_DATE",
    NOT_CONFIGURED: "NOT_CONFIGURED",
    SERVER_OLDER: "SERVER_OLDER",
    INVALID_OR_INCOMPLETE: "INVALID_OR_INCOMPLETE",
    UNAVAILABLE: "UNAVAILABLE"
  };

  function byteLength(text) {
    if (typeof TextEncoder === "function") return new TextEncoder().encode(text).length;
    return text.length * 2;
  }

  /**
   * @param {object} options
   * @param {object} [options.bundled]      gebuendelter Katalog (bereits geparst)
   * @param {object} [options.storage]      localStorage-kompatibles Objekt
   * @param {function} [options.fetchImpl]  fetch-Ersatz (Tests)
   * @param {string} [options.contentUrl]
   */
  function createStore(options) {
    options = options || {};
    var storage = options.storage || memoryStorage();
    var fetchImpl = options.fetchImpl || (typeof fetch === "function" ? fetch.bind(root) : null);
    var contentUrl =
      options.contentUrl === undefined ? DEFAULT_CONTENT_URL : options.contentUrl;
    var bundled = options.bundled || null;
    var listeners = [];

    function readPersisted() {
      var envelope;
      try {
        var stored = storage.getItem(STORAGE_KEY);
        if (!stored) return null;
        envelope = JSON.parse(stored);
      } catch (error) {
        return null;
      }
      if (!envelope || typeof envelope.raw !== "string") return null;
      var parsed = parseCatalog(envelope.raw);
      if (!parsed) return null;
      var base = bundled && bundled.revision >= 0 ? bundled : null;
      if (base && !canUseAtStartup(base, parsed)) return null;
      return { catalog: parsed, savedAt: envelope.savedAt || 0, raw: envelope.raw };
    }

    function writePersisted(raw) {
      try {
        storage.setItem(
          STORAGE_KEY,
          JSON.stringify({ savedAt: Date.now(), raw: raw })
        );
        return true;
      } catch (error) {
        // Speicher voll oder blockiert: alter Stand bleibt erhalten.
        return false;
      }
    }

    var persisted = readPersisted();
    var state = {
      catalog: persisted ? persisted.catalog : bundled,
      source: persisted ? "downloaded" : "bundled",
      savedAt: persisted ? persisted.savedAt : 0,
      lastCheck: Number(storage.getItem(STORAGE_KEY + ".check")) || 0,
      lastResult: null
    };

    function emit() {
      listeners.forEach(function (listener) {
        try {
          listener(state);
        } catch (error) {
          /* Ein Listener darf die App nicht stoppen. */
        }
      });
    }

    function snapshot() {
      return {
        catalog: state.catalog,
        source: state.source,
        savedAt: state.savedAt,
        lastCheck: state.lastCheck,
        lastResult: state.lastResult
      };
    }

    function markCheck(result) {
      state.lastCheck = Date.now();
      state.lastResult = result;
      try {
        storage.setItem(STORAGE_KEY + ".check", String(state.lastCheck));
      } catch (error) {
        /* nicht kritisch */
      }
    }

    async function refresh() {
      var result;
      if (!contentUrl || contentUrl.indexOf("https://") !== 0) {
        result = RefreshResult.NOT_CONFIGURED;
        markCheck(result);
        emit();
        return result;
      }
      if (!fetchImpl) {
        result = RefreshResult.UNAVAILABLE;
        markCheck(result);
        emit();
        return result;
      }

      var controller =
        typeof AbortController === "function" ? new AbortController() : null;
      var timer = controller
        ? setTimeout(function () { controller.abort(); }, 20000)
        : null;
      try {
        var response = await fetchImpl(contentUrl, {
          method: "GET",
          cache: "no-store",
          redirect: "error",
          credentials: "omit",
          headers: { Accept: "application/json" },
          signal: controller ? controller.signal : undefined
        });
        if (!response || response.status !== 200) {
          result = RefreshResult.UNAVAILABLE;
        } else {
          var declared = Number(response.headers && response.headers.get("content-length"));
          if (declared && declared > MAX_BYTES) {
            result = RefreshResult.INVALID_OR_INCOMPLETE;
          } else {
            var rawText = await response.text();
            if (byteLength(rawText) > MAX_BYTES) {
              result = RefreshResult.INVALID_OR_INCOMPLETE;
            } else {
              var candidate = parseCatalog(rawText);
              if (!candidate) {
                result = RefreshResult.INVALID_OR_INCOMPLETE;
              } else {
                var decision = decideRefresh(state.catalog, candidate);
                if (decision === Decision.UPDATE) {
                  // Persistenz zuerst, damit ein Speicherfehler den sichtbaren
                  // Stand nicht vorlaeufig aendert.
                  if (!writePersisted(rawText)) {
                    result = RefreshResult.UNAVAILABLE;
                  } else {
                    state.catalog = candidate;
                    state.source = "downloaded";
                    state.savedAt = Date.now();
                    result = RefreshResult.UPDATED;
                  }
                } else if (decision === Decision.UP_TO_DATE) {
                  result = RefreshResult.UP_TO_DATE;
                } else if (decision === Decision.SERVER_OLDER) {
                  result = RefreshResult.SERVER_OLDER;
                } else {
                  result = RefreshResult.INVALID_OR_INCOMPLETE;
                }
              }
            }
          }
        }
      } catch (error) {
        result = RefreshResult.UNAVAILABLE;
      } finally {
        if (timer) clearTimeout(timer);
      }
      markCheck(result);
      emit();
      return result;
    }

    function resetToBundled() {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch (error) {
        /* nicht kritisch */
      }
      if (bundled) {
        state.catalog = bundled;
        state.source = "bundled";
        state.savedAt = 0;
      }
      emit();
    }

    return {
      get catalog() { return state.catalog; },
      get source() { return state.source; },
      get savedAt() { return state.savedAt; },
      get lastCheck() { return state.lastCheck; },
      snapshot: snapshot,
      refresh: refresh,
      resetToBundled: resetToBundled,
      subscribe: function (listener) {
        listeners.push(listener);
        return function () {
          listeners = listeners.filter(function (item) { return item !== listener; });
        };
      },
      storageKey: STORAGE_KEY,
      contentUrl: contentUrl,
      checkIntervalMs: CHECK_INTERVAL_MS
    };
  }

  // --------------------------------------------------------------- sha-256

  async function sha256Hex(text) {
    // In unsicheren Kontexten (z. B. http://) fehlt crypto.subtle; dann kann
    // nicht geprueft werden und die Seiten gelten als ungeprueft.
    if (!root.crypto || !root.crypto.subtle) return null;
    if (typeof TextEncoder === "undefined") return null;
    try {
      var bytes = new TextEncoder().encode(text);
      var digest = await root.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest))
        .map(function (byte) { return byte.toString(16).padStart(2, "0"); })
        .join("");
    } catch (error) {
      return null;
    }
  }

  return {
    DEFAULT_TOPICS: DEFAULT_TOPICS,
    TOPIC_TITLES: TOPIC_TITLES,
    Decision: Decision,
    RefreshResult: RefreshResult,
    DEFAULT_CONTENT_URL: DEFAULT_CONTENT_URL,
    STORAGE_KEY: STORAGE_KEY,
    CHECK_INTERVAL_MS: CHECK_INTERVAL_MS,
    MAX_BYTES: MAX_BYTES,
    parseCatalog: parseCatalog,
    decideRefresh: decideRefresh,
    canUseAtStartup: canUseAtStartup,
    preservesLearningItems: preservesLearningItems,
    sameCatalog: sameCatalog,
    canonical: canonical,
    createStore: createStore,
    memoryStorage: memoryStorage,
    sha256Hex: sha256Hex
  };
});
