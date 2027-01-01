/*
 * Lokaler Lernfortschritt (Ersatz fuer SharedPreferences der Android-App).
 *
 * Port von CardProgressStore, CaseProgressStore, QuizProgressStore und
 * QuizSession. Alle Daten bleiben im Browser (localStorage); es gibt keinen
 * Server-Aufruf und keine Ranglistenwertung.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PE = root.PE || {};
  root.PE.progress = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var PREFIX = "pflegeexamens.";

  function storageOrNull() {
    try {
      var storage = root.localStorage;
      var probe = PREFIX + "probe";
      storage.setItem(probe, "1");
      storage.removeItem(probe);
      return storage;
    } catch (error) {
      return null;
    }
  }

  function readJson(storage, key, fallback) {
    if (!storage) return fallback;
    try {
      var raw = storage.getItem(key);
      if (!raw) return fallback;
      var value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(storage, key, value) {
    if (!storage) return false;
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function createSetStore(storage, key) {
    var values = new Set(
      (readJson(storage, key, []) || []).filter(function (item) {
        return typeof item === "string";
      })
    );
    var listeners = [];
    function emit() {
      listeners.forEach(function (listener) { listener(values); });
    }
    return {
      has: function (id) { return values.has(id); },
      get size() { return values.size; },
      list: function () { return Array.from(values); },
      set: function (id, active) {
        if (active) values.add(id);
        else values.delete(id);
        writeJson(storage, key, Array.from(values));
        emit();
      },
      clear: function () {
        values = new Set();
        writeJson(storage, key, []);
        emit();
      },
      subscribe: function (listener) {
        listeners.push(listener);
        return function () {
          listeners = listeners.filter(function (item) { return item !== listener; });
        };
      }
    };
  }

  // --------------------------------------------------------------- Quiz-Session

  /** FNV-1a (64 Bit, zwei Akkumulatoren) - synchron und ausreichend fuer lokale Aenderungserkennung. */
  function fingerprint(questions) {
    var json = JSON.stringify(
      questions.map(function (question) {
        return {
          id: question.id,
          published: question.published,
          topic: question.topic,
          question: question.question,
          options: question.options,
          correctIndex: question.correctIndex,
          explanation: question.explanation,
          sources: question.sources
        };
      })
    );
    var h1 = 0x811c9dc5;
    var h2 = 0x9e3779b9;
    for (var i = 0; i < json.length; i += 1) {
      var code = json.charCodeAt(i);
      h1 ^= code;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (h2 + code) >>> 0;
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return (
      h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0") + json.length.toString(16)
    );
  }

  function emptySession(questions) {
    return { fingerprint: fingerprint(questions), index: 0, answers: [] };
  }

  function isValidSession(session, questions) {
    if (!session || typeof session !== "object") return false;
    if (session.fingerprint !== fingerprint(questions)) return false;
    if (!(session.index >= 0 && session.index <= questions.length)) return false;
    var answers = session.answers;
    if (!Array.isArray(answers) || answers.length > questions.length) return false;
    var valid =
      answers.length === session.index ||
      (session.index < questions.length && answers.length === session.index + 1);
    return valid && answers.every(function (value) { return value >= 0 && value <= 3; });
  }

  function answer(session, option, questions) {
    if (!isValidSession(session, questions)) return session;
    if (session.index >= questions.length || session.answers.length !== session.index) return session;
    if (!(option >= 0 && option <= 3)) return session;
    return {
      fingerprint: session.fingerprint,
      index: session.index,
      answers: session.answers.concat([option])
    };
  }

  function advance(session, questions) {
    if (!isValidSession(session, questions)) return session;
    if (session.index >= questions.length || session.answers.length !== session.index + 1) {
      return session;
    }
    return {
      fingerprint: session.fingerprint,
      index: session.index + 1,
      answers: session.answers
    };
  }

  function reviewIndices(session, questions, onlyWrong) {
    if (!isValidSession(session, questions) || session.index !== questions.length) return [];
    return questions
      .map(function (question, index) { return index; })
      .filter(function (index) {
        return !onlyWrong || session.answers[index] !== questions[index].correctIndex;
      });
  }

  function correctCount(session, questions) {
    if (!isValidSession(session, questions)) return 0;
    return session.answers.reduce(function (total, value, index) {
      return total + (questions[index] && value === questions[index].correctIndex ? 1 : 0);
    }, 0);
  }

  function topicResults(session, questions) {
    if (!isValidSession(session, questions) || session.index !== questions.length) return [];
    var order = [];
    var map = new Map();
    questions.forEach(function (question, index) {
      if (!map.has(question.topic)) {
        map.set(question.topic, { topic: question.topic, correct: 0, total: 0 });
        order.push(question.topic);
      }
      var entry = map.get(question.topic);
      entry.total += 1;
      if (session.answers[index] === question.correctIndex) entry.correct += 1;
    });
    return order.map(function (topic) { return map.get(topic); });
  }

  function createQuizStore(storage) {
    var key = PREFIX + "quiz.v1";
    var sessions = readJson(storage, key, {}) || {};
    return {
      load: function (published, questions) {
        var session = sessions[published];
        if (isValidSession(session, questions)) {
          return { fingerprint: session.fingerprint, index: session.index, answers: session.answers.slice() };
        }
        return emptySession(questions);
      },
      save: function (published, questions, session) {
        if (!published || !isValidSession(session, questions)) return false;
        sessions[published] = {
          fingerprint: session.fingerprint,
          index: session.index,
          answers: session.answers.slice()
        };
        return writeJson(storage, key, sessions);
      },
      reset: function (published) {
        delete sessions[published];
        writeJson(storage, key, sessions);
      },
      exportSessions: function () {
        var copy = {};
        Object.keys(sessions).forEach(function (published) {
          copy[published] = {
            fingerprint: sessions[published].fingerprint,
            index: sessions[published].index,
            answers: sessions[published].answers.slice()
          };
        });
        return copy;
      },
      /** Nur Sitzungen uebernehmen, die zum aktuellen Fragenstand passen. */
      importSessions: function (incoming, catalogQuizzes) {
        if (!incoming || typeof incoming !== "object") return 0;
        var accepted = 0;
        Object.keys(incoming).forEach(function (published) {
          var questions = catalogQuizzes.filter(function (quiz) {
            return quiz.published === published;
          });
          var candidate = incoming[published];
          if (questions.length && isValidSession(candidate, questions)) {
            sessions[published] = {
              fingerprint: candidate.fingerprint,
              index: candidate.index,
              answers: candidate.answers.slice()
            };
            accepted += 1;
          }
        });
        if (accepted) writeJson(storage, key, sessions);
        return accepted;
      },
      clear: function () {
        sessions = {};
        writeJson(storage, key, sessions);
      },
      completedDates: function (catalogQuizzes) {
        return Object.keys(sessions).filter(function (published) {
          var questions = catalogQuizzes.filter(function (quiz) {
            return quiz.published === published;
          });
          return questions.length > 0 && sessions[published].index === questions.length;
        });
      }
    };
  }

  // ------------------------------------------------------------ Einstellungen

  var DEFAULT_PREFERENCES = {
    theme: "system",
    fontSize: 100,
    lineWidth: "normal",
    readerView: "split",
    showLearned: false,
    autoRefresh: true,
    focusMode: false
  };

  function createPreferenceStore(storage) {
    var key = PREFIX + "preferences.v1";
    var values = Object.assign({}, DEFAULT_PREFERENCES, readJson(storage, key, {}) || {});
    var listeners = [];
    function emit() {
      listeners.forEach(function (listener) { listener(values); });
    }
    return {
      get all() { return Object.assign({}, values); },
      get: function (name) { return values[name]; },
      set: function (name, value) {
        values[name] = value;
        writeJson(storage, key, values);
        emit();
      },
      reset: function () {
        values = Object.assign({}, DEFAULT_PREFERENCES);
        writeJson(storage, key, values);
        emit();
      },
      subscribe: function (listener) {
        listeners.push(listener);
        return function () {
          listeners = listeners.filter(function (item) { return item !== listener; });
        };
      }
    };
  }

  function createProgress() {
    var storage = storageOrNull();
    return {
      available: Boolean(storage),
      cards: createSetStore(storage, PREFIX + "learned-cards.v1"),
      cases: createSetStore(storage, PREFIX + "completed-cases.v1"),
      quiz: createQuizStore(storage),
      preferences: createPreferenceStore(storage),
      clearAll: function () {
        if (!storage) return;
        try {
          ["learned-cards.v1", "completed-cases.v1", "quiz.v1", "preferences.v1"].forEach(function (name) {
            storage.removeItem(PREFIX + name);
          });
        } catch (error) {
          /* nicht kritisch */
        }
      }
    };
  }

  return {
    fingerprint: fingerprint,
    emptySession: emptySession,
    isValidSession: isValidSession,
    answer: answer,
    advance: advance,
    reviewIndices: reviewIndices,
    correctCount: correctCount,
    topicResults: topicResults,
    createProgress: createProgress,
    DEFAULT_PREFERENCES: DEFAULT_PREFERENCES
  };
});
