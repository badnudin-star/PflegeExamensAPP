/* Ansichten: Heute, Themen und der Lernzettel-Leser (Text + Bild). */
(function (root) {
  "use strict";
  var ui = root.PE.ui;
  var C = root.PE.components;
  var N = root.PE.notes;
  var K = root.PE.content;
  var h = ui.h;
  var icon = ui.icon;

  function app() {
    return root.PE.app;
  }

  function plural(count, one, many) {
    return count === 1 ? one : many || one;
  }

  var REFRESH_MESSAGES = {
    UPDATED: "Neue Inhalte wurden heruntergeladen.",
    UP_TO_DATE: "Der abgerufene Stand entspricht dem lokalen Inhaltsstand.",
    NOT_CONFIGURED:
      "Für diese Version ist keine Update-Adresse eingerichtet. Der Offline-Stand bleibt verfügbar.",
    SERVER_OLDER:
      "Der abgerufene Stand ist älter als der lokale Stand. Der lokale Stand bleibt erhalten.",
    INVALID_OR_INCOMPLETE:
      "Der Serverstand ist ungültig, unvollständig oder widersprüchlich. Der lokale Stand bleibt erhalten.",
    UNAVAILABLE:
      "Die Prüfung war nicht möglich. Der Offline-Stand bleibt erhalten. Bitte später erneut versuchen."
  };

  function refreshMessages(result) {
    return REFRESH_MESSAGES[result] || "Unbekanntes Ergebnis.";
  }

  // ------------------------------------------------------------------- Heute

  function home() {
    var a = app();
    var catalog = a.catalog;
    var learned = a.progress.cards.size;
    var notesAvailable = K.DEFAULT_TOPICS.filter(function (topic) {
      return Boolean(N.resolveNote(catalog.notes, topic.title));
    }).length;
    var sourceLabel =
      a.store.source === "downloaded" ? "Serverstand gespeichert" : "Mitgelieferter Offline-Stand";
    var lastCheck = a.store.lastCheck;

    var page = h("div", { class: "page" }, [
      h("section", { class: "hero" }, [
        h("div", { class: "eyebrow", style: { color: "rgba(255,255,255,.75)" }, text: "Pflegeexamen 2027" }),
        h("h1", { text: ui.greeting() + ". Dein nächster Schritt." }),
        h("p", {
          text:
            "Lernzettel, Karteikarten, Fallbeispiele und Quiz - identisch zum Inhaltsstand der App, " +
            "aber direkt im Browser. Inhalte aktualisieren sich aus demselben Veröffentlichungskanal."
        }),
        h("div", { class: "hero__meta" }, [
          h("span", { class: "chip" }, [icon("layers", 14), "Inhaltsstand " + catalog.revision]),
          h("span", { class: "chip" }, [icon("shield", 14), sourceLabel]),
          h("span", { class: "chip" }, [icon("clock", 14), "Zuletzt geprüft: " + ui.formatTimestamp(lastCheck)])
        ]),
        h("div", { class: "hero__actions" }, [
          h("a", { class: "btn btn--light", href: "#/topics" }, [icon("book", 18), h("span", { text: "Themen & Lernzettel" })]),
          h("a", { class: "btn btn--ghost", href: "#/cards" }, [icon("cards", 18), h("span", { text: "Karteikarten" })]),
          ui.button("Inhalte prüfen", {
            variant: "ghost",
            icon: "refresh",
            on: function () {
              var button = arguments[0].currentTarget;
              button.disabled = true;
              a.refreshContent().then(function (result) {
                button.disabled = false;
                ui.toast(refreshMessages(result));
              });
            }
          })
        ])
      ]),

      h("div", { class: "stack", style: { marginTop: "22px" } }, [
        C.statGrid([
          { value: notesAvailable + " / " + K.DEFAULT_TOPICS.length, label: "Themen mit Lernzettel" },
          { value: String(catalog.cards.length), label: "Karteikarten" },
          { value: String(catalog.cases.length), label: "Fallbeispiele" },
          { value: String(learned), label: "Karten gelernt" }
        ]),

        h("div", { class: "grid grid--home" }, [
          quickLink("Heute üben", "Quiz für den aktuellen Tag", "quiz", "#/quiz"),
          quickLink("Karteikarten mischen", "Gelernte Karten bleiben ausgeblendet", "shuffle", "#/cards/session/all"),
          quickLink("Fallbeispiele", "Fälle mit Aufgaben und Musterlösungen", "cases", "#/cases"),
          quickLink("Einstellungen", "Inhaltsstand, Darstellung, lokale Daten", "settings", "#/settings")
        ]),

        C.panel({
          title: "Prüfungstage",
          children: [1, 2, 3].map(function (day) {
            var topics = K.DEFAULT_TOPICS.filter(function (topic) {
              return topic.examDayTag === "Tag " + day;
            });
            var available = topics.filter(function (topic) {
              return Boolean(N.resolveNote(catalog.notes, topic.title));
            }).length;
            return h(
              "div",
              { class: "item", style: { marginBottom: "8px" } },
              [
                h("div", { class: "quick__icon" }, [icon("calendar", 20)]),
                h("div", { class: "item__text" }, [
                  h("strong", { text: "Prüfungstag " + day }),
                  h("span", { text: topics.length + " Themen · " + available + " Lernzettel verfügbar" })
                ]),
                h("a", { class: "btn btn--sm", href: "#/topics" }, [h("span", { text: "Ansehen" })])
              ]
            );
          })
        }),

        C.panel({
          title: "So bleiben die Inhalte aktuell",
          actions: [
            h("a", { class: "btn btn--sm btn--ghost", href: "#/settings" }, [h("span", { text: "Einstellungen" })])
          ],
          children: [
            h("p", {
              class: "small muted",
              text:
                "Beim Start und auf Wunsch prüft die HTML-Version denselben HTTPS-Endpunkt wie die Android-App. " +
                "Übernommen wird nur eine höhere Revision, die alle vorhandenen Themen, Karten und Fälle erhält " +
                "oder sie ausdrücklich und kumulativ zurückzieht. Ungültige Stände werden vollständig verworfen."
            }),
            h("p", { class: "small muted", style: { marginTop: "8px" } }, [
              h("span", { text: "Endpunkt: " }),
              h("code", { text: a.store.contentUrl || "nicht eingerichtet", style: { wordBreak: "break-all" } })
            ])
          ]
        }),

        h("p", {
          class: "tiny muted",
          text:
            "Lernzettel basieren auf bereitgestellten PDFs. Inhalte, Quellen und Aktualität vor der praktischen Anwendung prüfen. " +
            "Lernfortschritt bleibt ausschließlich in diesem Browser."
        })
      ])
    ]);
    return page;
  }

  function quickLink(title, subtitle, iconName, href) {
    return h("a", { class: "quick__item", href: href }, [
      h("div", { class: "quick__icon" }, [icon(iconName, 22)]),
      h("div", { class: "quick__text" }, [h("strong", { text: title }), h("span", { text: subtitle })]),
      h("span", { style: { marginLeft: "auto", color: "var(--text-subtle)" } }, [icon("arrow-right", 18)])
    ]);
  }

  // ------------------------------------------------------------------ Themen

  function topics(params, query) {
    var a = app();
    var catalog = a.catalog;
    var initial = (query.get("q") || "").trim();
    var state = { term: initial, collapsed: new Set() };

    var listHost = h("div", { class: "stack" });
    var searchInput = h("input", {
      class: "input",
      type: "search",
      placeholder: "Themen, Stichworte und Lernzettel durchsuchen",
      value: initial,
      attrs: { "aria-label": "Themen und Lernzettel durchsuchen", autocomplete: "off" }
    });

    function hitsFor(term) {
      if (!term) return null;
      return a.searchIndex().search(term);
    }

    function render() {
      ui.clear(listHost);
      var term = state.term.trim();
      var lower = term.toLowerCase();
      var hits = hitsFor(term);
      var showSearching = term && hits === null;

      if (showSearching) {
        listHost.appendChild(h("p", { class: "muted", text: "Lernzettel werden durchsucht …" }));
        a.whenIndexReady(render);
        return;
      }

      [1, 2, 3].forEach(function (day) {
        var entries = K.DEFAULT_TOPICS.map(function (topic, index) {
          return { topic: topic, index: index };
        }).filter(function (entry) {
          if (entry.topic.examDayTag !== "Tag " + day) return false;
          if (!term) return true;
          var hit = hits && hits.get(entry.topic.title);
          return (
            entry.topic.title.toLowerCase().indexOf(lower) >= 0 ||
            entry.topic.keywordsCsv.toLowerCase().indexOf(lower) >= 0 ||
            Boolean(hit)
          );
        });
        if (!entries.length) return;

        var collapsed = state.collapsed.has(day) && !term;
        var group = h("section", { class: "day-group" }, [
          h(
            "button",
            {
              class: "day-header",
              attrs: { "aria-expanded": collapsed ? "false" : "true" },
              on: {
                click: function () {
                  if (state.collapsed.has(day)) state.collapsed.delete(day);
                  else state.collapsed.add(day);
                  render();
                }
              }
            },
            [
              h("h2", { text: "Prüfungstag " + day }),
              h("span", { class: "muted small", text: entries.length + " Themen" }),
              icon(collapsed ? "chevron-right" : "chevron-down", 18)
            ]
          )
        ]);
        if (!collapsed) {
          entries.forEach(function (entry) {
            var hit = hits ? hits.get(entry.topic.title) : null;
            group.appendChild(topicTile(entry, hit));
          });
        }
        listHost.appendChild(group);
      });

      if (!listHost.childNodes.length) {
        listHost.appendChild(
          C.emptyState({
            icon: "search",
            title: "Keine passenden Themen gefunden",
            text: "Weder Themen noch Lernzettel enthalten den Suchbegriff.",
            actions: [
              ui.button("Suche zurücksetzen", {
                on: function () {
                  state.term = "";
                  searchInput.value = "";
                  render();
                }
              })
            ]
          })
        );
      }
    }

    function topicTile(entry, hit) {
      var topic = entry.topic;
      var note = N.resolveNote(catalog.notes, topic.title);
      var available = Boolean(note);
      var counts = C.topicCounts(catalog.cards, topic.title, new Set(a.progress.cards.list()), a.showLearned);
      var tile = h("article", { class: "topic-tile" }, [
        h(
          "button",
          {
            class: "topic-tile__main",
            disabled: !available,
            attrs: { "aria-label": topic.title + " Lernzettel öffnen" },
            on: {
              click: function () {
                ui.navigate("/note/" + entry.index + "/main" + (state.term ? "?q=" + encodeURIComponent(state.term) : ""));
              }
            }
          },
          [
            h("div", { class: "quick__icon", style: { background: "rgba(255,255,255,.16)", color: "#fff" } }, [
              icon(C.topicIcon(topic.title), 22)
            ]),
            h("div", { style: { minWidth: 0, flex: 1 } }, [
              h("div", { class: "topic-tile__title", text: topic.title }),
              h("div", { class: "topic-tile__hint" }, [
                hit && hit.main ? h("span", { class: "hit-badge", style: { marginRight: "6px" }, text: "Suchtreffer" }) : null,
                available
                  ? counts.total + " " + plural(counts.total, "Karte") + " · " + (note.formatVersion >= 2 ? "neue Fassung" : "Offline-Fassung")
                  : "Lernzettel noch nicht verfügbar"
              ])
            ]),
            icon("arrow-right", 22, "topic-tile__arrow")
          ]
        )
      ]);
      var simpleRow = h(
        "button",
        {
          class: "topic-tile__simple",
          disabled: !available,
          on: {
            click: function () {
              ui.navigate("/note/" + entry.index + "/simple" + (state.term ? "?q=" + encodeURIComponent(state.term) : ""));
            }
          }
        },
        [
          icon("file-text", 18),
          h("div", { style: { flex: 1, minWidth: 0 } }, [
            h("strong", { text: "Vereinfachte Lernzettel" }),
            h("div", { class: "muted" }, [
              hit && hit.simple
                ? h("span", { class: "hit-badge", text: "Suchtreffer" })
                : h("span", { text: "Kurzfassung für den schnellen Überblick" })
            ])
          ]),
          icon("chevron-right", 18)
        ]
      );
      tile.appendChild(simpleRow);
      return tile;
    }

    var debouncedRender = ui.debounce(render, 180);
    searchInput.addEventListener("input", function () {
      state.term = searchInput.value;
      debouncedRender();
    });

    var page = h("div", { class: "page" }, [
      C.pageHeader({
        eyebrow: "Themen",
        title: "Deine Themen",
        lede:
          "Tippe auf ein Thema für den Lernzettel oder auf die Zeile darunter für die vereinfachte Fassung. " +
          "Die Suche prüft Themen, Stichworte und den sichtbaren Text der Lernzettel.",
        actions: [
          h("a", { class: "btn btn--ghost", href: "#/cases" }, [icon("cases", 18), h("span", { text: "Fallbeispiele" })])
        ]
      }),
      h("div", { class: "search", style: { marginBottom: "14px" } }, [
        icon("search", 18),
        searchInput,
        h(
          "button",
          {
            class: "search__clear",
            attrs: { "aria-label": "Suche löschen" },
            on: {
              click: function () {
                searchInput.value = "";
                state.term = "";
                render();
              }
            }
          },
          [icon("x", 16)]
        )
      ]),
      listHost
    ]);

    render();
    return page;
  }

  // -------------------------------------------------------------- Lernzettel

  function noteView(params, query) {
    var a = app();
    var catalog = a.catalog;
    var index = Number(params.index);
    var entry = K.DEFAULT_TOPICS[index];
    if (!entry) {
      return h("div", { class: "page" }, [
        C.emptyState({
          icon: "alert",
          title: "Thema nicht gefunden",
          text: "Der Link verweist auf ein Thema, das nicht im festen Themenkatalog enthalten ist.",
          actions: [h("a", { class: "btn btn--primary", href: "#/topics" }, [h("span", { text: "Zu den Themen" })])]
        })
      ]);
    }
    var depth = params.depth === "simple" ? "simple" : "main";
    var topic = entry.title;
    var note = N.resolveNote(catalog.notes, topic);
    var body = note ? (depth === "simple" ? note.short : note.detailed) : "";

    if (!note || !body.trim()) {
      return h("div", { class: "page" }, [
        C.pageHeader({ eyebrow: "Lernzettel", title: topic }),
        C.emptyState({
          icon: "file-text",
          title: "Lernzettel noch nicht verfügbar",
          text:
            "Für dieses Thema ist im geladenen Inhaltsstand kein Lernzettel enthalten. " +
            "Prüfe die Inhalte in den Einstellungen auf einen neueren Stand.",
          actions: [
            h("a", { class: "btn btn--ghost", href: "#/topics" }, [h("span", { text: "Zurück zu den Themen" })]),
            ui.button("Inhalte prüfen", {
              variant: "primary",
              icon: "refresh",
              on: function () {
                a.refreshContent().then(function (result) {
                  ui.toast(refreshMessages(result));
                });
              }
            })
          ]
        })
      ]);
    }

    var learned = new Set(a.progress.cards.list());
    var counts = C.topicCounts(catalog.cards, topic, learned, a.showLearned);
    var currentTerm = (query.get("q") || "").trim();
    var examiner = C.examDayFor(topic);
    var pages = note.pages.slice();
    var state = {
      term: currentTerm,
      view: a.prefs.get("readerView") || "split",
      fullText: false,
      matches: [],
      active: -1
    };

    // ---------------------------------------------------------- Grundgeruest

    var article = h("article", { class: "article" });
    var blocksHost = h("div", { class: "blocks" });
    var tocHost = h("nav", { class: "toc", attrs: { "aria-label": "Inhalt des Lernzettels" } });
    var asideViewer = h("div", { class: "viewer" });
    var countChip = h("span", { class: "note-search__count", text: "" });
    var searchInput = h("input", {
      class: "input",
      type: "search",
      placeholder: "Im Lernzettel suchen",
      value: state.term,
      attrs: { "aria-label": "Im Lernzettel suchen", autocomplete: "off" }
    });
    var fontChip = h("span", { class: "chip", text: "100 %" });
    var progressBar = h("div", { class: "reading-progress" });
    var reader = h("div", { class: "reader", dataset: { view: state.view } });

    var searchBar = h("div", { class: "note-search", style: { marginBottom: "16px" } }, [
      h("div", { class: "search" }, [icon("search", 18), searchInput]),
      countChip,
      ui.button(null, { icon: "chevron-up", class: "btn--sm", ariaLabel: "Vorheriger Treffer", title: "Vorheriger Treffer", on: function () { stepMatch(-1); } }),
      ui.button(null, { icon: "chevron-down", class: "btn--sm", ariaLabel: "Nächster Treffer", title: "Nächster Treffer", on: function () { stepMatch(1); } })
    ]);
    searchBar.hidden = true;

    var bar = h("div", { class: "reader-bar" }, [
      ui.button(null, { icon: "arrow-left", class: "btn--icon", ariaLabel: "Zurück zu den Themen", on: function () { history.length > 1 ? history.back() : ui.navigate("/topics"); } }),
      h("span", { class: "chip chip--primary" }, [icon("book", 14), h("span", { text: depth === "simple" ? "Vereinfacht" : "Lernzettel" })]),
      h("div", { class: "segmented", attrs: { role: "group", "aria-label": "Ansicht wählen" } }, [
        viewButton("text", "Text", "file-text"),
        viewButton("split", "Text + Bild", "columns"),
        viewButton("image", "Bild", "image")
      ]),
      h("div", { class: "row", style: { gap: "4px" } }, [
        ui.button(null, { icon: "type", class: "btn--icon", ariaLabel: "Schrift verkleinern", title: "Schrift verkleinern", on: function () { setFont(-10); } }),
        fontChip,
        ui.button(null, { icon: "type", class: "btn--icon", ariaLabel: "Schrift vergrößern", title: "Schrift vergrößern", on: function () { setFont(10); } })
      ]),
      h("span", { class: "reader-bar__spacer" }),
      ui.button("Suchen", { variant: "ghost", icon: "search", class: "btn--sm", on: toggleSearch }),
      ui.button("Inhalt", { variant: "ghost", icon: "list", class: "btn--sm", on: function () { openContents(); } }),
      ui.button("Volltext", { variant: "ghost", icon: "file-text", class: "btn--sm", on: function () { toggleFullText(); } }),
      ui.button(null, { icon: "print", class: "btn--icon", ariaLabel: "Drucken oder als PDF speichern", title: "Drucken / PDF", on: function () { window.print(); } })
    ]);

    var metaRow = h("div", { class: "note-head__meta" });
    var totalPages = N.pageCount(body);
    var pageNav = h("div", { class: "row", style: { marginTop: "12px" }, attrs: { "aria-label": "Seiten des Originaldokuments" } });
    var noteHead = h("header", { class: "note-head" }, [
      h("div", { class: "eyebrow", text: "Lernzettel · " + (depth === "simple" ? "Vereinfacht" : "Ausführlich") }),
      h("h1", { text: topic }),
      metaRow,
      pageNav,
      h("p", {
        class: "note-head__note",
        text:
          "Inhalte und aktuelle Vorgaben vor der Anwendung prüfen. Quellenangaben stehen in Klammern an den Überschriften; " +
          "ein Klick auf die Angabe zeigt die vollständige Fundstelle."
      })
    ]);

    var endPanel = h("div", { class: "stack", style: { marginTop: "26px" } });
    article.append(noteHead, blocksHost, endPanel);

    var aside = h("aside", { class: "reader__aside" }, [
      asideViewer,
      C.panel({ title: "In diesem Lernzettel", children: tocHost }),
      buildSourcePanel()
    ]);
    reader.append(h("div", { class: "reader__text" }, [article]), aside);

    var page = h("div", { class: "page page--wide" }, [
      progressBar,
      bar,
      searchBar,
      reader
    ]);

    // --------------------------------------------------------------- Helfer

    function setFont(delta) {
      var next = Math.max(80, Math.min(150, (a.prefs.get("fontSize") || 100) + delta));
      a.prefs.set("fontSize", next);
      article.style.fontSize = "calc(17px * " + next / 100 + ")";
      fontChip.textContent = next + " %";
    }

    function toggleFullText() {
      state.fullText = !state.fullText;
      renderBlocks();
      ui.toast(state.fullText ? "Vollständiger Text inklusive Kopf- und Quellenzeilen." : "Aufbereitete Textansicht.");
    }

    function toggleSearch() {
      searchBar.hidden = !searchBar.hidden;
      if (!searchBar.hidden) searchInput.focus();
      else if (state.term) {
        state.term = "";
        searchInput.value = "";
        renderBlocks();
        syncQuery("");
      }
    }

    function syncQuery(value) {
      var next = "#/note/" + index + "/" + depth + (value ? "?q=" + encodeURIComponent(value) : "");
      history.replaceState(null, "", next);
    }

    function viewButton(mode, label, iconName) {
      var button = h(
        "button",
        {
          type: "button",
          attrs: { "aria-pressed": state.view === mode ? "true" : "false" },
          on: {
            click: function () {
              state.view = mode;
              reader.dataset.view = mode;
              a.prefs.set("readerView", mode);
              Array.prototype.forEach.call(bar.querySelectorAll(".segmented button"), function (item) {
                item.setAttribute("aria-pressed", item === button ? "true" : "false");
              });
            }
          }
        },
        [icon(iconName, 16), h("span", { text: label })]
      );
      return button;
    }

    function openContents() {
      var headings = N.headings(N.blocks(body, { fullText: state.fullText, heuristics: true }));
      if (!headings.length) {
        ui.toast("Für diesen Lernzettel wurden keine Überschriften erkannt.");
        return;
      }
      ui.openDialog({
        title: "Überschriften",
        body: h(
          "div",
          { class: "stack stack--sm", style: { maxHeight: "52vh", overflowY: "auto" } },
          [
            h("p", {
              class: "small muted",
              text: "Automatisch erkannt. Die Liste kann unvollständig sein, der Text bleibt vollständig."
            })
          ].concat(
            headings.map(function (heading) {
              return ui.button(heading.text, {
                variant: "ghost",
                class: "btn--block",
                on: function () {
                  var target = document.getElementById("block-" + heading.blockIndex);
                  if (target) {
                    document.querySelectorAll(".dialog-backdrop").forEach(function (item) { item.remove(); });
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }
              });
            })
          )
        ),
        actions: [{ id: "close", label: "Schließen", variant: "primary" }]
      });
    }

    function citationDialog(citation) {
      ui.openDialog({
        title: "Fundstelle",
        body: h("div", { class: "stack stack--sm" }, [
          h("p", { style: { fontWeight: "600" }, text: citation }),
          h("p", {
            class: "small muted",
            text:
              "Angabe aus der Überschrift des Lernzettels. Fundstellen bezeichnen Seiten der Originaldateien; " +
              "der Text selbst ist eine Aufbereitung und kein amtlicher Auszug."
          }),
          h("div", { class: "stack stack--sm" }, note.sources.map(function (source) {
            var label = C.sourceLabel(source);
            return h("div", { class: "chip", style: { alignSelf: "flex-start" } }, [icon("file-text", 14), h("span", { text: label.name })]);
          }))
        ]),
        actions: [{ id: "close", label: "Schließen", variant: "primary" }]
      });
    }

    // ------------------------------------------------------- Bloecke rendern

    function makeTextNode(text, blockIndex, className, tagName, withId) {
      var attrs = withId === false ? {} : { id: "block-" + blockIndex };
      var element = h(tagName || "p", { class: className, attrs: attrs });
      var term = state.term.trim();
      if (!term) {
        element.textContent = text;
        return element;
      }
      var ranges = N.ranges(text, term);
      var position = 0;
      ranges.forEach(function (range) {
        if (range[0] > position) element.appendChild(document.createTextNode(text.slice(position, range[0])));
        var mark = h("mark", { class: "hit", text: text.slice(range[0], range[1]) });
        element.appendChild(mark);
        state.matches.push({ blockIndex: blockIndex, offset: range[0], el: mark });
        position = range[1];
      });
      if (position < text.length) element.appendChild(document.createTextNode(text.slice(position)));
      return element;
    }

    function renderBlocks() {
      ui.clear(blocksHost);
      ui.clear(tocHost);
      state.matches = [];
      state.active = -1;
      var list = N.blocks(body, { fullText: state.fullText, heuristics: true });
      var figures = note.images.slice();
      var inlinePages = pages.filter(function (pageItem) {
        return pageItem.afterBlock != null && !pageItem.rejected;
      });

      function appendAfter(indexInBlocks) {
        figures
          .filter(function (figure) { return figure.afterBlock === indexInBlocks; })
          .forEach(function (figure) { blocksHost.appendChild(figureElement(figure)); });
        inlinePages
          .filter(function (pageItem) { return pageItem.afterBlock === indexInBlocks; })
          .forEach(function (pageItem) { blocksHost.appendChild(inlinePageElement(pageItem)); });
      }

      var lastPage = 0;
      function pageMarker(nextBlock) {
        var page = nextBlock.page || 1;
        if (page === lastPage) return;
        lastPage = page;
        if (totalPages > 1 && !state.fullText) {
          blocksHost.appendChild(
            h("div", { class: "page-marker", dataset: { page: String(page) } }, [
              h("span", { text: "Seite " + page }),
              h("span", { class: "page-marker__line" })
            ])
          );
        }
      }

      var i = 0;
      while (i < list.length) {
        var block = list[i];
        pageMarker(block);
        if (block.isHeading) {
          blocksHost.appendChild(headingElement(block, i));
          appendAfter(i);
          i += 1;
          continue;
        }
        if (block.kind === "list") {
          var listItems = [];
          var start = i;
          while (i < list.length && list[i].kind === "list" && !list[i].isHeading) {
            listItems.push({ block: list[i], index: i });
            i += 1;
          }
          var ordered = listItems[0].block.ordered;
          var listEl = h(ordered ? "ol" : "ul", { class: "note-list" });
          listItems.forEach(function (item) {
            listEl.appendChild(
              h("li", { attrs: { id: "block-" + item.index } }, [makeTextNode(item.block.text, item.index, "", "span", false)])
            );
          });
          blocksHost.appendChild(listEl);
          appendAfter(i - 1);
          continue;
        }
        if (block.kind === "table") {
          var rows = [];
          while (i < list.length && list[i].kind === "table" && !list[i].isHeading) {
            rows.push({ block: list[i], index: i });
            i += 1;
          }
          blocksHost.appendChild(tableElement(rows));
          appendAfter(i - 1);
          continue;
        }
        if (block.kind === "pre") {
          blocksHost.appendChild(h("pre", { class: "block-text", attrs: { id: "block-" + i }, text: block.text }));
          appendAfter(i);
          i += 1;
          continue;
        }
        blocksHost.appendChild(
          h("p", { class: "block-text", attrs: { id: "block-" + i } }, [makeTextNode(block.text, i, "", "span", false)])
        );
        appendAfter(i);
        i += 1;
      }

      // Nicht verankerte Abbildungen am Ende der Textansicht.
      var looseFigures = figures.filter(function (figure) { return figure.afterBlock == null; });
      if (looseFigures.length) {
        var gallery = h("div", { class: "stack", style: { marginTop: "18px" } });
        looseFigures.forEach(function (figure) { gallery.appendChild(figureElement(figure)); });
        blocksHost.appendChild(gallery);
      }

      buildPageNav(list);
      buildToc(list);
      updateCount();
      setupScrollSpy();
      if (state.term && state.matches.length) {
        // Der Router scrollt nach dem Rendern nach oben; der Treffersprung
        // erfolgt deshalb kurz danach.
        setTimeout(function () {
          if (document.body.contains(blocksHost)) setActive(0, true);
        }, 80);
      }
    }

    function headingElement(block, index) {
      var parts = N.splitCitation(block.text);
      var label = makeTextNode(parts.label, index, "", "span", false);
      var heading = h("h2", { class: "block-heading", attrs: { id: "block-" + index } }, [label]);
      if (parts.citation) {
        heading.appendChild(
          h(
            "button",
            {
              class: "citation",
              attrs: { title: "Fundstelle anzeigen" },
              on: { click: function () { citationDialog(parts.citation); } }
            },
            [icon("map-pin", 13), h("span", { text: parts.citation })]
          )
        );
      }
      return heading;
    }

    function tableElement(rows) {
      var columns = rows[0].block.cells.length;
      var wrap = h("div", { class: "note-table-wrap", style: { marginTop: "4px" } });
      var table = h("table", { class: "note-table" });
      var headerCells = rows[0].block.cells.map(function (cell) {
        return h("th", {}, [makeTextNode(cell, rows[0].index, "", "span", false)]);
      });
      table.appendChild(h("thead", {}, [h("tr", {}, headerCells)]));
      var body = h("tbody");
      rows.slice(1).forEach(function (row) {
        body.appendChild(
          h(
            "tr",
            { attrs: { id: "block-" + row.index } },
            row.block.cells.slice(0, columns).map(function (cell) {
              return h("td", {}, [makeTextNode(cell, row.index, "", "span", false)]);
            })
          )
        );
      });
      if (!body.childNodes.length) {
        body.appendChild(
          h("tr", {}, [h("td", { attrs: { colspan: columns }, text: rows[0].block.text })])
        );
      }
      table.appendChild(body);
      wrap.appendChild(table);
      return wrap;
    }

    function figureElement(figure) {
      var img = h("img", {
        attrs: {
          src: figure.src,
          alt: figure.alt || figure.caption || "Abbildung",
          loading: "lazy"
        }
      });
      img.addEventListener("click", function () {
        ui.openLightbox(
          note.images.map(function (item) {
            return { src: item.src, caption: item.caption, alt: item.alt };
          }),
          note.images.indexOf(figure),
          topic + " · Abbildung"
        );
      });
      return h("div", { class: "note-figure" }, [
        h("figure", {}, [
          img,
          figure.caption ? h("figcaption", { text: figure.caption }) : null
        ])
      ]);
    }

    function inlinePageElement(pageItem) {
      var resolved = resolvePage(pageItem);
      if (!resolved) return h("div");
      return h("div", { class: "inline-page" }, [
        h("img", {
          attrs: { src: resolved.image, alt: resolved.caption || "Originalseite " + resolved.page, loading: "lazy" },
          on: {
            click: function () {
              ui.openLightbox(pageImages(), visiblePages().indexOf(pageItem), topic + " · Originalseiten");
            }
          }
        }),
        h("div", { style: { minWidth: 0 } }, [
          h("div", { class: "inline-page__label", text: "Originalseite" }),
          h("div", { class: "inline-page__title", text: "Seite " + resolved.page + (resolved.caption ? " · " + resolved.caption : "") })
        ]),
        ui.button("Groß ansehen", {
          variant: "sm",
          icon: "expand",
          on: function () {
            ui.openLightbox(pageImages(), visiblePages().indexOf(pageItem), topic + " · Originalseiten");
          }
        })
      ]);
    }

    function visiblePages() {
      return pages.filter(function (pageItem) { return !pageItem.rejected; });
    }

    function pageImages() {
      return visiblePages().map(function (pageItem) {
        var resolved = resolvePage(pageItem) || pageItem;
        return {
          src: resolved.image,
          caption: "Seite " + resolved.page + (resolved.caption ? " · " + resolved.caption : ""),
          alt: "Originalseite " + resolved.page + " des Lernzettels " + topic
        };
      });
    }

    function buildPageNav(list) {
      ui.clear(pageNav);
      pageNav.hidden = totalPages <= 1 || state.fullText;
      if (pageNav.hidden) return;
      pageNav.appendChild(h("span", { class: "tiny muted", text: "Originalseiten:" }));
      for (var page = 1; page <= totalPages; page += 1) {
        (function (pageNumber) {
          pageNav.appendChild(
            h(
              "button",
              {
                class: "chip",
                style: { cursor: "pointer", minHeight: "32px" },
                attrs: { "aria-label": "Zu Seite " + pageNumber + " springen" },
                on: {
                  click: function () {
                    var target = blocksHost.querySelector('[data-page="' + pageNumber + '"]');
                    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }
              },
              [h("span", { text: String(pageNumber) })]
            )
          );
        })(page);
      }
    }

    function buildToc(list) {
      var headings = N.headings(list);
      if (!headings.length) {
        tocHost.appendChild(
          h("p", { class: "small muted", text: "Für diesen Lernzettel wurden keine Überschriften erkannt." })
        );
        return;
      }
      headings.forEach(function (heading) {
        var parts = N.splitCitation(heading.text);
        var link = h("a", {
          href: "#block-" + heading.blockIndex,
          text: parts.label,
          dataset: { block: String(heading.blockIndex) },
          on: {
            click: function (event) {
              event.preventDefault();
              var target = document.getElementById("block-" + heading.blockIndex);
              if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
              link.classList.add("is-active");
            }
          }
        });
        if (heading.page && totalPages > 1) {
          link.appendChild(h("span", { class: "tiny muted", style: { marginLeft: "6px" }, text: "S. " + heading.page }));
        }
        tocHost.appendChild(link);
      });
    }

    // -------------------------------------------------------------- Scrollspy

    var scrollHandler = null;
    var observer = null;
    function setupScrollSpy() {
      if (observer) observer.disconnect();
      var headingEls = Array.prototype.slice.call(blocksHost.querySelectorAll(".block-heading"));
      if (typeof IntersectionObserver === "function" && headingEls.length) {
        observer = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              var id = entry.target.id.replace("block-", "");
              Array.prototype.forEach.call(tocHost.querySelectorAll("a"), function (item) {
                item.classList.toggle("is-active", item.dataset.block === id);
              });
            });
          },
          { rootMargin: "-140px 0px -60% 0px", threshold: 0 }
        );
        headingEls.forEach(function (element) { observer.observe(element); });
      }
      if (!scrollHandler) {
        scrollHandler = function () {
          var rect = article.getBoundingClientRect();
          var total = Math.max(1, rect.height - window.innerHeight * 0.4);
          var scrolled = Math.min(1, Math.max(0, (-rect.top + 80) / total));
          progressBar.style.width = (scrolled * 100).toFixed(1) + "%";
        };
        window.addEventListener("scroll", scrollHandler, { passive: true });
      }
    }

    // ------------------------------------------------------------------ Suche

    function updateCount() {
      var total = state.matches.length;
      if (!state.term.trim()) {
        countChip.textContent = "";
        return;
      }
      countChip.textContent = total ? (state.active + 1 || 1) + " / " + total : "0 Treffer";
    }

    function setActive(index, scroll) {
      if (!state.matches.length) {
        state.active = -1;
        updateCount();
        return;
      }
      state.active = (index + state.matches.length) % state.matches.length;
      state.matches.forEach(function (match, position) {
        match.el.classList.toggle("hit--active", position === state.active);
      });
      updateCount();
      if (scroll) {
        var match = state.matches[state.active];
        if (match) match.el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    function stepMatch(direction) {
      if (!state.matches.length) {
        ui.toast("Kein Treffer für „" + state.term + "“.");
        return;
      }
      setActive(state.active + direction, true);
    }

    var runSearch = ui.debounce(function () {
      renderBlocks();
      syncQuery(state.term.trim());
    }, 160);

    searchInput.addEventListener("input", function () {
      state.term = searchInput.value;
      if (state.term.trim() && searchBar.hidden) searchBar.hidden = false;
      runSearch();
    });
    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        stepMatch(event.shiftKey ? -1 : 1);
      } else if (event.key === "Escape") {
        searchInput.value = "";
        state.term = "";
        renderBlocks();
        syncQuery("");
      }
    });
    document.addEventListener("keydown", onGlobalKey);
    function onGlobalKey(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        searchBar.hidden = false;
        searchInput.focus();
        searchInput.select();
      }
    }

    // ------------------------------------------------------------- Metadaten

    function buildMeta() {
      ui.clear(metaRow);
      var stats = N.stats(N.blocks(body, { heuristics: true }));
      var chips = [];
      if (examiner) chips.push([icon("calendar", 14), examiner]);
      chips.push([icon("clock", 14), "ca. " + stats.minutes + " Min. Lesezeit"]);
      chips.push([icon("file-text", 14), stats.words.toLocaleString("de-DE") + " Wörter"]);
      chips.push([icon("list", 14), stats.headings + " Abschnitte"]);
      if (note.formatVersion >= 2) chips.push([icon("sparkles", 14), "neue Fassung"]);
      else chips.push([icon("shield", 14), "Offline-Fassung"]);
      chips.forEach(function (pair) {
        metaRow.appendChild(h("span", { class: "chip" }, [pair[0], h("span", { text: pair[1] })]));
      });
    }

    function buildSourcePanel() {
      var sourceEntries = note.sources.map(function (source) {
        return C.sourceLabel(source);
      });
      var children = [
        h("p", {
          class: "small muted",
          text:
            "Der Text ist eine Aufbereitung der Originaldateien. Tabellen, Bilder und Seitenumbrüche des Originals " +
            "können im Text abweichen."
        })
      ];
      if (note.pdfUrl) {
        children.push(
          h("a", { class: "btn btn--block btn--sm", href: note.pdfUrl, target: "_blank", rel: "noopener noreferrer" }, [
            icon("external", 16),
            h("span", { text: "Original-PDF öffnen" })
          ])
        );
      }
      children.push(
        h(
          "ul",
          { class: "stack stack--sm", style: { listStyle: "none", padding: 0, margin: "4px 0 0" } },
          sourceEntries.map(function (source) {
            return h("li", { style: { fontSize: "13px", color: "var(--text-muted)" } }, [
              h("div", { style: { display: "flex", gap: "8px", alignItems: "flex-start" } }, [
                icon("file-text", 15),
                h("div", {}, [
                  h("div", { style: { wordBreak: "break-word" }, text: source.name }),
                  source.hint ? h("div", { class: "tiny muted", text: source.hint }) : null
                ])
              ])
            ]);
          })
        )
      );
      return C.panel({ title: "Quellen", children: children });
    }

    function buildEndPanel() {
      ui.clear(endPanel);
      endPanel.appendChild(
        C.panel({
          title: "Karteikarten zu diesem Thema",
          children: counts.total
            ? [
                h("p", { class: "small muted", text: counts.visible + " sichtbar · " + counts.learned + " gelernt" }),
                h("div", { class: "row", style: { marginTop: "10px" } }, [
                  counts.visible
                    ? h("a", { class: "btn btn--primary btn--sm", href: "#/cards/session/" + index }, [
                        icon("cards", 16),
                        h("span", { text: "Karten lernen" })
                      ])
                    : null,
                  counts.learned
                    ? h("a", { class: "btn btn--sm", href: "#/cards/learned/" + index }, [
                        icon("eye", 16),
                        h("span", { text: "Gelernte Karten verwalten" })
                      ])
                    : null
                ])
              ]
            : [h("p", { class: "small muted", text: "Für dieses Thema sind keine Karteikarten hinterlegt." })]
        })
      );
      if (depth === "main" && note.short.trim()) {
        endPanel.appendChild(
          C.panel({
            title: "Kurzfassung",
            children: [
              h("p", {
                class: "small muted",
                text: "Für den schnellen Überblick gibt es eine vereinfachte Fassung dieses Themas."
              }),
              h("a", { class: "btn btn--ghost btn--sm", style: { marginTop: "10px" }, href: "#/note/" + index + "/simple" }, [
                icon("file-text", 16),
                h("span", { text: "Vereinfachten Lernzettel öffnen" })
              ])
            ]
          })
        );
      }
      endPanel.appendChild(
        h("p", {
          class: "tiny muted",
          text:
            "Diese HTML-Version speichert Lernfortschritt nur lokal. Es werden keine Antworten, Karten oder " +
            "Ranglistendaten übertragen."
        })
      );
    }

    // ----------------------------------------------------------- Bildansicht

    function resolvePage(pageItem) {
      if (pageItem.rejected) return null;
      return pageItem;
    }

    function buildViewer() {
      ui.clear(asideViewer);
      var valid = pages.filter(resolvePage);
      var head = h("div", { class: "viewer__head" }, [
        icon("image", 16),
        h("span", { class: "viewer__title", text: "Bildansicht" }),
        h("span", { class: "viewer__spacer" }),
        h("span", { class: "tiny muted", dataset: { role: "zoom" }, text: "100 %" })
      ]);
      asideViewer.appendChild(head);

      if (valid.length) {
        var stage = h("div", { class: "viewer__stage", attrs: { tabindex: "0", "aria-label": "Originalseiten, mit Plus und Minus zoomen" } });
        var canvas = h("div", { class: "viewer__canvas" });
        var img = h("img", { attrs: { alt: "" } });
        canvas.appendChild(img);
        stage.appendChild(canvas);
        var counter = h("span", { class: "small", text: "" });
        var caption = h("div", { class: "tiny muted", style: { padding: "0 12px 8px", textAlign: "center" }, text: "" });
        var zoomLabel = head.querySelector('[data-role="zoom"]');
        var zoom = ui.attachZoomPan(stage, canvas, {
          onChange: function (scale) {
            zoomLabel.textContent = Math.round(scale * 100) + " %";
          }
        });
        var indexInValid = 0;
        var rotation = 0;

        function show(next) {
          if (next < 0 || next >= valid.length) return;
          indexInValid = next;
          var current = valid[indexInValid];
          img.src = current.image;
          img.alt = "Originalseite " + current.page + " des Lernzettels " + topic;
          img.style.transform = rotation ? "rotate(" + rotation + "deg)" : "";
          counter.textContent = (indexInValid + 1) + " / " + valid.length;
          caption.textContent = "Seite " + current.page + (current.caption ? " · " + current.caption : "");
          Array.prototype.forEach.call(thumbs.querySelectorAll("button"), function (button, position) {
            button.setAttribute("aria-current", position === indexInValid ? "true" : "false");
          });
          zoom.reset();
        }

        var thumbs = h("div", { class: "viewer__thumbs" });
        valid.forEach(function (pageItem, position) {
          thumbs.appendChild(
            h(
              "button",
              {
                class: "viewer__thumb",
                attrs: { "aria-label": "Seite " + pageItem.page + " anzeigen", "aria-current": "false" },
                on: { click: function () { show(position); } }
              },
              [h("img", { attrs: { src: pageItem.image, alt: "", loading: "lazy" } })]
            )
          );
        });

        stage.addEventListener("keydown", function (event) {
          if (event.key === "ArrowRight") { event.preventDefault(); show(indexInValid + 1); }
          else if (event.key === "ArrowLeft") { event.preventDefault(); show(indexInValid - 1); }
          else if (event.key === "+" || event.key === "=") { event.preventDefault(); zoom.zoomIn(); }
          else if (event.key === "-") { event.preventDefault(); zoom.zoomOut(); }
          else if (event.key === "0") { event.preventDefault(); zoom.reset(); }
        });

        asideViewer.appendChild(stage);
        asideViewer.appendChild(caption);
        asideViewer.appendChild(
          h("div", { class: "viewer__foot" }, [
            ui.button(null, { icon: "chevron-left", class: "btn--sm", ariaLabel: "Vorherige Seite", on: function () { show(indexInValid - 1); } }),
            counter,
            ui.button(null, { icon: "chevron-right", class: "btn--sm", ariaLabel: "Nächste Seite", on: function () { show(indexInValid + 1); } }),
            h("span", { class: "viewer__spacer" }),
            ui.button(null, { icon: "zoom-out", class: "btn--sm", ariaLabel: "Verkleinern", on: zoom.zoomOut }),
            ui.button(null, { icon: "zoom-in", class: "btn--sm", ariaLabel: "Vergrößern", on: zoom.zoomIn }),
            ui.button(null, {
              icon: "rotate",
              class: "btn--sm",
              ariaLabel: "Drehen",
              on: function () {
                rotation = (rotation + 90) % 360;
                img.style.transform = rotation ? "rotate(" + rotation + "deg)" : "";
              }
            }),
            ui.button(null, {
              icon: "expand",
              class: "btn--sm",
              ariaLabel: "Vollbild",
              title: "Vollbild",
              on: function () { ui.openLightbox(pageImages(), indexInValid, topic + " · Originalseiten"); }
            })
          ])
        );
        asideViewer.appendChild(thumbs);
        asideViewer.appendChild(
          h("div", { class: "zoom-hint", text: "Ziehen zum Verschieben · Pinch oder Strg+Mausrad zum Zoomen · Doppelklick zum Zurücksetzen" })
        );
        if (valid.length > 1 || valid[0].headings.length) {
          var jump = valid.flatMap(function (pageItem) {
            return pageItem.headings.map(function (heading) {
              return h(
                "button",
                {
                  class: "btn btn--sm btn--ghost",
                  style: { justifyContent: "flex-start", width: "100%" },
                  on: { click: function () { show(valid.indexOf(pageItem)); } }
                },
                [icon("file-text", 14), h("span", { text: heading.text }), h("span", { class: "muted tiny", text: "S. " + pageItem.page })]
              );
            });
          });
          if (jump.length) {
            asideViewer.appendChild(
              h("div", { class: "stack", style: { padding: "10px 12px", borderTop: "1px solid var(--border)" } }, [
                h("div", { class: "tiny muted", text: "Abschnitte auf den Originalseiten" })
              ].concat(jump))
            );
          }
        }
        show(0);
        return;
      }

      if (note.pdfUrl) {
        var frame = h("iframe", {
          attrs: { src: note.pdfUrl, title: "Original-PDF", style: "width:100%;height:min(58vh,560px);border:0;background:var(--bg-sunken)" }
        });
        asideViewer.appendChild(frame);
        asideViewer.appendChild(
          h("div", { class: "viewer__foot" }, [
            icon("file-text", 15),
            h("span", { class: "small muted", text: "Original-PDF eingebunden" }),
            h("span", { class: "viewer__spacer" }),
            h("a", { class: "btn btn--sm", href: note.pdfUrl, target: "_blank", rel: "noopener noreferrer" }, [icon("external", 15), h("span", { text: "Neues Tab" })])
          ])
        );
        return;
      }

      // Ehrlicher Leerzustand: keine Originalseiten im Katalog.
      asideViewer.appendChild(
        h("div", { class: "viewer__empty" }, [
          h("div", { class: "quick__icon" }, [icon("image", 24)]),
          h("strong", { text: "Keine Originalseiten im Inhaltsstand" }),
          h("p", {
            class: "small",
            text:
              "Sobald der Herausgeber Originalseiten oder ein PDF zum Lernzettel veröffentlicht, erscheinen sie hier " +
              "mit Zoom, Seitenwechsel und Vollbild. Bis dahin steht die vollständige Textansicht zur Verfügung."
          }),
          h("div", { class: "row", style: { justifyContent: "center" } }, [
            ui.button("Druckfertige Ansicht", { icon: "print", variant: "sm", on: function () { window.print(); } }),
            ui.button("Text komplett", {
              icon: "file-text",
              variant: "sm",
              on: function () { if (!state.fullText) toggleFullText(); }
            })
          ])
        ])
      );
      asideViewer.appendChild(
        h("div", { class: "pane-note", style: { margin: "0 12px 12px" } }, [
          h("strong", { text: "Originaltreue:" }),
          h("span", {
            text:
              " Die Textfassung enthält alle extrahierten Zeilen, aber keine Tabellen- oder Bildplatzierung des PDFs. " +
              "Originalseiten werden nur angezeigt, wenn ihre Prüfsumme zur Textfassung passt."
          })
        ])
      );
    }

    // Seiten mit Pruefsumme verifizieren (Port der PDF-Digest-Pruefung der App).
    function verifyPages() {
      var pending = pages.filter(function (pageItem) { return pageItem.digest; });
      if (!pending.length) {
        buildViewer();
        return;
      }
      headPending();
      if (!root.PE.content.sha256Hex) {
        pages.forEach(function (pageItem) { pageItem.rejected = false; });
        buildViewer();
        return;
      }
      root.PE.content.sha256Hex(body).then(function (hash) {
        if (!hash) {
          // Pruefsummen nicht berechenbar (z. B. unsicherer Kontext): Seiten
          // anzeigen, aber nicht als geprueft ausgeben.
          buildViewer();
          asideViewer.appendChild(
            h("div", { class: "pane-note", style: { margin: "0 12px 12px" } }, [
              icon("info", 15),
              h("span", {
                text: " Die Prüfsumme der Textfassung konnte in diesem Browser nicht berechnet werden; die Seiten gelten als ungeprüft."
              })
            ])
          );
          return;
        }
        pages.forEach(function (pageItem) {
          if (pageItem.digest && pageItem.digest !== hash) pageItem.rejected = true;
        });
        buildViewer();
        if (pages.some(function (pageItem) { return pageItem.rejected; })) {
          // Verworfene Seiten dürfen auch nicht im Textfluss stehen.
          renderBlocks();
          asideViewer.appendChild(
            h("div", { class: "pane-note", style: { margin: "0 12px 12px", borderColor: "var(--warning)" } }, [
              icon("alert", 15),
              h("span", {
                text:
                  " Mindestens eine Originalseite passt nicht zur angezeigten Textfassung und wird deshalb nicht gezeigt."
              })
            ])
          );
        }
      });
    }

    function headPending() {
      asideViewer.appendChild(
        h("div", { class: "viewer__empty" }, [
          icon("refresh", 22),
          h("span", { class: "small", text: "Originalseiten werden auf Übereinstimmung geprüft …" })
        ])
      );
    }

    // --------------------------------------------------------------- Aufbau

    article.style.fontSize = "calc(17px * " + (a.prefs.get("fontSize") || 100) / 100 + ")";
    fontChip.textContent = (a.prefs.get("fontSize") || 100) + " %";
    if (state.term) searchBar.hidden = false;
    buildMeta();
    renderBlocks();
    buildEndPanel();
    verifyPages();

    page.__cleanup = function () {
      if (scrollHandler) window.removeEventListener("scroll", scrollHandler);
      if (observer) observer.disconnect();
      document.removeEventListener("keydown", onGlobalKey);
      progressBar.remove();
    };

    return page;
  }

  root.PE.views = Object.assign(root.PE.views || {}, {
    home: home,
    topics: topics,
    note: noteView,
    refreshMessages: refreshMessages
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
