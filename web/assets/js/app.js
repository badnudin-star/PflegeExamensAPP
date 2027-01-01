/* Start, Routing und App-Zustand der HTML-Version. */
(function (root) {
  "use strict";
  var ui = root.PE.ui;
  var K = root.PE.content;
  var N = root.PE.notes;
  var P = root.PE.progress;
  var h = ui.h;
  var icon = ui.icon;

  var EMPTY_CATALOG = {
    schemaVersion: 1,
    revision: 0,
    notes: [],
    cards: [],
    cases: [],
    quizzes: [],
    retiredCardIds: [],
    retiredCaseIds: []
  };

  function safeStorage() {
    try {
      var storage = root.localStorage;
      var probe = "pflegeexamens.probe";
      storage.setItem(probe, "1");
      storage.removeItem(probe);
      return storage;
    } catch (error) {
      return K.memoryStorage();
    }
  }

  var bundled = K.parseCatalog(root.PE_BUNDLED_RAW) || EMPTY_CATALOG;
  var bundledValid = Boolean(K.parseCatalog(root.PE_BUNDLED_RAW));

  var store = K.createStore({
    bundled: bundled,
    storage: safeStorage(),
    contentUrl: (root.PE_CONFIG && root.PE_CONFIG.contentUrl) || undefined
  });
  var progress = P.createProgress();
  var prefs = progress.preferences;
  var showLearned = Boolean(prefs.get("showLearned"));

  var main = document.getElementById("main");
  var currentPage = null;
  var currentRoute = null;
  var indexCache = null;

  var ROUTES = [
    { pattern: "/home", view: "home", title: "Heute" },
    { pattern: "/topics", view: "topics", title: "Themen" },
    { pattern: "/note/:index/:depth", view: "note", title: "Lernzettel" },
    { pattern: "/cards/learned/:index", view: "learnedCards", title: "Gelernte Karten" },
    { pattern: "/cards/learned", view: "learnedCards", title: "Gelernte Karten" },
    { pattern: "/cards/session/:index", view: "cardSession", title: "Karteikarten" },
    { pattern: "/cards", view: "cards", title: "Karteikarten" },
    { pattern: "/cases/day/:day", view: "caseDayTopics", title: "Prüfungstag" },
    { pattern: "/case/:id", view: "caseDetail", title: "Fallbeispiel" },
    { pattern: "/cases", view: "cases", title: "Fallbeispiele" },
    { pattern: "/quiz", view: "quiz", title: "Quiz" },
    { pattern: "/settings", view: "settings", title: "Einstellungen" }
  ];

  // -------------------------------------------------------------- Suchindex

  function searchIndex() {
    var catalogRef = store.catalog;
    if (!indexCache || indexCache.catalog !== catalogRef) {
      indexCache = { catalog: catalogRef, ready: false, building: false, api: null, waiters: [] };
    }
    if (!indexCache.ready && !indexCache.building) {
      indexCache.building = true;
      // Kurz warten, damit die Oberflaeche zuerst zeichnen kann.
      setTimeout(function () {
        if (!indexCache || indexCache.catalog !== catalogRef) return;
        indexCache.api = N.createSearchIndex(catalogRef.notes);
        indexCache.ready = true;
        indexCache.building = false;
        var waiters = indexCache.waiters.slice();
        indexCache.waiters = [];
        waiters.forEach(function (waiter) {
          try { waiter(); } catch (error) { /* Ansicht darf nicht blockieren */ }
        });
      }, 40);
    }
    return {
      search: function (term) {
        if (!indexCache.ready) return null;
        return indexCache.api.search(term);
      }
    };
  }

  function whenIndexReady(callback) {
    if (!indexCache || indexCache.ready) {
      callback();
      return;
    }
    indexCache.waiters.push(callback);
  }

  // ---------------------------------------------------------------- App-API

  var app = {
    content: K,
    notes: N,
    progress: progress,
    prefs: prefs,
    get catalog() { return store.catalog; },
    get store() { return store; },
    get showLearned() { return showLearned; },
    setShowLearned: function (value) {
      // Nur speichern: die aufrufende Ansicht rendert ihre Liste selbst,
      // damit Suchbegriff und Scrollposition erhalten bleiben.
      showLearned = Boolean(value);
      prefs.set("showLearned", showLearned);
      updateChrome();
    },
    searchIndex: searchIndex,
    whenIndexReady: whenIndexReady,
    rerender: function () {
      render();
      updateChrome();
    },
    refreshContent: function () {
      return store.refresh().then(function (result) {
        if (result === "UPDATED") {
          indexCache = null;
          ui.toast("Neue Lerninhalte geladen (Stand " + store.catalog.revision + ").");
          render();
          updateChrome();
        }
        return result;
      });
    },
    exportProgress: function () {
      return {
        app: "pflegeexamen-web",
        version: 1,
        exportedAt: new Date().toISOString(),
        contentRevision: store.catalog.revision,
        learnedCards: progress.cards.list(),
        completedCases: progress.cases.list(),
        quizSessions: progress.quiz.exportSessions()
      };
    },
    importProgress: function (text) {
      return Promise.resolve().then(function () {
        var data;
        try {
          data = JSON.parse(text);
        } catch (error) {
          return { ok: false, error: "ungültiges JSON" };
        }
        if (!data || data.app !== "pflegeexamen-web" || !Array.isArray(data.learnedCards)) {
          return { ok: false, error: "unerwartetes Format" };
        }
        var knownCards = new Set(store.catalog.cards.map(function (card) { return card.id; }));
        var knownCases = new Set(store.catalog.cases.map(function (item) { return item.id; }));
        var cards = data.learnedCards.filter(function (id) {
          return typeof id === "string" && knownCards.has(id);
        });
        var cases = (Array.isArray(data.completedCases) ? data.completedCases : []).filter(function (id) {
          return typeof id === "string" && knownCases.has(id);
        });
        cards.forEach(function (id) { progress.cards.set(id, true); });
        cases.forEach(function (id) { progress.cases.set(id, true); });
        var quizzes = progress.quiz.importSessions(data.quizSessions, store.catalog.quizzes);
        render();
        updateChrome();
        return { ok: true, cards: cards.length, cases: cases.length, quizzes: quizzes };
      });
    }
  };
  root.PE.app = app;

  // ------------------------------------------------------------------ Chrome

  function updateChrome() {
    var statusHost = document.getElementById("content-status");
    if (statusHost) {
      ui.clear(statusHost);
      var downloaded = store.source === "downloaded";
      statusHost.appendChild(
        h("div", { class: "status-line" }, [
          h("span", {
            class: "status-dot" + (root.navigator.onLine === false ? " status-dot--offline" : "")
          }),
          h("span", {}, [
            h("strong", { text: "Inhaltsstand " + store.catalog.revision }),
            h("span", { text: downloaded ? " · Serverstand" : " · Offline" })
          ])
        ])
      );
      var button = ui.button("Prüfen", {
        variant: "ghost",
        class: "btn--sm",
        on: function () {
          button.disabled = true;
          button.querySelector("span").textContent = "Prüfe …";
          app.refreshContent().then(function (result) {
            button.disabled = false;
            button.querySelector("span").textContent = "Prüfen";
            ui.toast(root.PE.views.refreshMessages(result));
          });
        }
      });
      statusHost.appendChild(button);
    }
    var reachability = document.getElementById("reachability");
    if (reachability) {
      reachability.textContent = root.navigator.onLine === false ? "offline" : "online";
    }
  }

  function setActiveNav(path) {
    var section = "/" + (path.split("/").filter(Boolean)[0] || "home");
    var map = { "/card": "/cards", "/cases": "/cases", "/case": "/cases", "/note": "/topics" };
    var target = map[section] || section;
    Array.prototype.forEach.call(document.querySelectorAll("[data-nav]"), function (item) {
      var isActive = item.dataset.nav === target;
      if (isActive) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
  }

  // ------------------------------------------------------------------ Routing

  function resolveRoute(path) {
    var normalized = path === "/" ? "/home" : path;
    for (var i = 0; i < ROUTES.length; i += 1) {
      var params = ui.matchRoute(ROUTES[i].pattern, normalized);
      if (params) return { route: ROUTES[i], params: params };
    }
    return null;
  }

  function render() {
    var parsed = ui.parseHash();
    var resolved = resolveRoute(parsed.path);
    if (currentPage && typeof currentPage.__cleanup === "function") {
      try { currentPage.__cleanup(); } catch (error) { /* nicht kritisch */ }
    }
    // Offene Dialoge und Bildansichten gehoeren zur alten Route.
    Array.prototype.forEach.call(document.querySelectorAll(".dialog-backdrop, .lightbox"), function (node) {
      node.remove();
    });
    ui.clear(main);
    if (!resolved) {
      main.appendChild(
        root.PE.components.emptyState({
          icon: "alert",
          title: "Seite nicht gefunden",
          text: "Der Link verweist auf keine vorhandene Ansicht.",
          actions: [h("a", { class: "btn btn--primary", href: "#/home" }, [h("span", { text: "Zur Startseite" })])]
        })
      );
      currentPage = null;
      currentRoute = null;
      return;
    }
    var view = root.PE.views[resolved.route.view];
    currentPage = view(resolved.params, parsed.query);
    currentRoute = resolved;
    main.appendChild(currentPage);
    document.title = resolved.route.title + " · Pflege-Examen";
    setActiveNav(parsed.path);
    window.scrollTo({ top: 0, behavior: "auto" });
    var focusTarget = main.querySelector("h1");
    if (focusTarget) {
      focusTarget.setAttribute("tabindex", "-1");
    }
  }

  // -------------------------------------------------------------------- Start

  function syncTheme() {
    ui.applyTheme(prefs.get("theme"));
    ui.watchSystemTheme(function () { return prefs.get("theme"); });
    var toggle = document.getElementById("theme-toggle");
    if (!toggle) return;
    function paint() {
      var dark = document.documentElement.dataset.theme === "dark";
      ui.clear(toggle);
      toggle.appendChild(icon(dark ? "sun" : "moon", 20));
      toggle.setAttribute("aria-label", dark ? "Zu hellem Design wechseln" : "Zu dunklem Design wechseln");
      toggle.setAttribute("title", dark ? "Helles Design" : "Dunkles Design");
    }
    paint();
    toggle.addEventListener("click", function () {
      var dark = document.documentElement.dataset.theme === "dark";
      prefs.set("theme", dark ? "light" : "dark");
      ui.applyTheme(prefs.get("theme"));
      paint();
    });
    prefs.subscribe(function () {
      ui.applyTheme(prefs.get("theme"));
      paint();
    });
  }

  function maybeAutoRefresh() {
    if (!prefs.get("autoRefresh")) return;
    if (root.navigator.onLine === false) return;
    if (Date.now() - store.lastCheck < store.checkIntervalMs) return;
    app.refreshContent().then(function (result) {
      if (result === "UPDATED") ui.toast("Neue Lerninhalte geladen (Stand " + store.catalog.revision + ").");
      updateChrome();
    });
  }

  function boot() {
    if (!bundledValid) {
      main.appendChild(
        root.PE.components.emptyState({
          icon: "alert",
          title: "Mitgelieferter Inhaltsstand ist ungültig",
          text:
            "Die Datei data-bundled.js konnte nicht validiert werden. Ohne gültigen Offline-Stand zeigt die App keine " +
            "Inhalte. Bitte die Datendateien mit tools/web/build_data.py neu erzeugen.",
          actions: [
            ui.button("Erneut laden", { on: function () { location.reload(); } })
          ]
        })
      );
      return;
    }
    syncTheme();
    updateChrome();
    render();
    window.addEventListener("hashchange", render);
    Array.prototype.forEach.call(document.querySelectorAll("[data-icon]"), function (element) {
      element.appendChild(icon(element.dataset.icon, 20));
    });
    window.addEventListener("online", function () {
      updateChrome();
      maybeAutoRefresh();
    });
    window.addEventListener("offline", updateChrome);
    store.subscribe(function () {
      updateChrome();
    });
    progress.cards.subscribe(updateChrome);
    maybeAutoRefresh();
    if (!progress.available) {
      ui.toast("Dieser Browser blockiert lokale Speicherung. Lernfortschritt wird nicht gespeichert.", { duration: 6000 });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
