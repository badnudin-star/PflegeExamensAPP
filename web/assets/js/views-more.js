/* Ansichten: Karteikarten, Fallbeispiele, Quiz und Einstellungen. */
(function (root) {
  "use strict";
  var ui = root.PE.ui;
  var C = root.PE.components;
  var N = root.PE.notes;
  var K = root.PE.content;
  var P = root.PE.progress;
  var h = ui.h;
  var icon = ui.icon;

  function app() {
    return root.PE.app;
  }

  function plural(count, one, many) {
    return count === 1 ? one : many || one;
  }

  // ----------------------------------------------------------- Karteikarten

  function cards() {
    var a = app();
    var catalog = a.catalog;
    var state = { term: "", collapsed: new Set() };
    var listHost = h("div", { class: "stack" });
    var searchInput = h("input", {
      class: "input",
      type: "search",
      placeholder: "Karteikarten durchsuchen",
      attrs: { "aria-label": "Karteikarten durchsuchen", autocomplete: "off" }
    });
    var learnedSwitch = h("input", { type: "checkbox", checked: a.showLearned });
    learnedSwitch.addEventListener("change", function () {
      a.setShowLearned(learnedSwitch.checked);
      render();
    });

    function learnedSet() {
      return new Set(a.progress.cards.list());
    }

    function render() {
      ui.clear(listHost);
      var learned = learnedSet();
      var matching = C.matching(catalog.cards, state.term);
      var visibleCards = C.visible(matching, learned, a.showLearned);
      var learnedCount = catalog.cards.filter(function (card) {
        return learned.has(card.id);
      }).length;

      if (state.term.trim() && matching.length !== catalog.cards.length) {
        listHost.appendChild(
          h("p", {
            class: "small muted",
            text: visibleCards.length + " passende sichtbare " + plural(visibleCards.length, "Karte", "Karten") +
              " · " + (matching.length - visibleCards.length) + " ausgeblendet"
          })
        );
      }

      [1, 2, 3].forEach(function (day) {
        var entries = K.DEFAULT_TOPICS.map(function (topic, index) {
          return { topic: topic, index: index };
        }).filter(function (entry) {
          if (entry.topic.examDayTag !== "Tag " + day) return false;
          var counts = C.topicCounts(matching, entry.topic.title, learned, a.showLearned);
          return counts.total > 0;
        });
        if (!entries.length) return;
        var collapsed = state.collapsed.has(day) && !state.term.trim();
        var totalVisible = entries.reduce(function (sum, entry) {
          return sum + C.topicCounts(matching, entry.topic.title, learned, a.showLearned).visible;
        }, 0);
        var section = h("section", { class: "day-group" }, [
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
              h("span", { class: "muted small", text: entries.length + " Themen · " + totalVisible + " sichtbar" }),
              icon(collapsed ? "chevron-right" : "chevron-down", 18)
            ]
          )
        ]);
        if (!collapsed) {
          entries.forEach(function (entry) {
            var counts = C.topicCounts(matching, entry.topic.title, learned, a.showLearned);
            section.appendChild(
              h(
                "button",
                {
                  class: "item",
                  disabled: counts.visible === 0,
                  on: {
                    click: function () {
                      ui.navigate("/cards/session/" + entry.index + (state.term.trim() ? "?q=" + encodeURIComponent(state.term.trim()) : ""));
                    }
                  }
                },
                [
                  h("div", { class: "quick__icon" }, [icon(C.topicIcon(entry.topic.title), 18)]),
                  h("div", { class: "item__text" }, [
                    h("strong", { text: entry.topic.title }),
                    h("span", {
                      text:
                        counts.visible + " sichtbar · " + counts.learned + " gelernt" +
                        (counts.visible === 0 ? " · alle ausgeblendet" : "")
                    })
                  ]),
                  icon("chevron-right", 18)
                ]
              )
            );
          });
        }
        listHost.appendChild(section);
      });

      if (!catalog.cards.length) {
        listHost.appendChild(
          C.emptyState({
            icon: "cards",
            title: "Noch keine Karteikarten veröffentlicht",
            text: "Prüfe in den Einstellungen, ob ein neuerer Inhaltsstand verfügbar ist."
          })
        );
      } else if (!matching.length) {
        listHost.appendChild(
          C.emptyState({
            icon: "search",
            title: "Keine passenden Karteikarten",
            text: "Die Suche prüft Thema, Frage und Antwort. Lösungen bleiben dabei verdeckt."
          })
        );
      } else if (!visibleCards.length) {
        listHost.appendChild(
          C.emptyState({
            icon: "eye-off",
            title: "Alle passenden Karten sind ausgeblendet",
            text: "Aktiviere „Gelernte Karten anzeigen“ oder blende einzelne Karten wieder ein.",
            actions: [
              ui.button("Gelernte Karten anzeigen", {
                variant: "primary",
                on: function () {
                  learnedSwitch.checked = true;
                  a.setShowLearned(true);
                  render();
                }
              })
            ]
          })
        );
      }
    }

    var debounced = ui.debounce(render, 140);
    searchInput.addEventListener("input", function () {
      state.term = searchInput.value;
      debounced();
    });

    render();
    return h("div", { class: "page" }, [
      C.pageHeader({
        eyebrow: "Karteikarten",
        title: "Karteikarten",
        lede:
          "Markiere Karten beim Lernen als gelernt. Sie werden ausgeblendet, bis du sie wieder einblendest. " +
          "Der Fortschritt bleibt auf diesem Gerät."
      }),
      h("div", { class: "stack" }, [
        h("div", { class: "search" }, [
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
        h("label", { class: "switch" }, [
          learnedSwitch,
          h("span", { class: "switch__track" }),
          h("span", {}, [
            h("strong", { style: { display: "block", fontSize: "14.5px" }, text: "Gelernte Karten anzeigen" }),
            h("span", {
              class: "small muted",
              text: a.progress.cards.size + " gelernt · Markierungen auf diesem Gerät"
            })
          ])
        ]),
        h("div", { class: "row" }, [
          h("a", { class: "btn btn--sm", href: "#/cards/learned" }, [
            icon("eye", 16),
            h("span", { text: "Gelernte Karten verwalten (" + a.progress.cards.size + ")" })
          ]),
          h("a", { class: "btn btn--primary btn--sm", href: "#/cards/session/all" + (state.term.trim() ? "?q=" + encodeURIComponent(state.term.trim()) : "") }, [
            icon("shuffle", 16),
            h("span", { text: "Alle sichtbaren Karten mischen" })
          ])
        ]),
        listHost
      ])
    ]);
  }

  function cardSession(params, query) {
    var a = app();
    var catalog = a.catalog;
    var isAll = params.index === "all";
    var topicEntry = isAll ? null : K.DEFAULT_TOPICS[Number(params.index)];
    if (!isAll && !topicEntry) {
      return h("div", { class: "page" }, [C.emptyState({ icon: "alert", title: "Thema nicht gefunden" })]);
    }
    var term = (query.get("q") || "").trim();
    var pool = C.matching(catalog.cards, term).filter(function (card) {
      return isAll || card.topic === topicEntry.title;
    });
    var deck = isAll ? shuffle(pool.slice()) : pool.slice();
    var currentId = deck.length ? deck[0].id : null;
    var flipped = false;

    var host = h("div", { class: "stack" });
    var counter = h("span", { class: "small muted", text: "" });
    var progress = h("div", { class: "session-progress" }, [h("span")]);

    function learnedSet() {
      return new Set(a.progress.cards.list());
    }

    function visibleDeck() {
      var learned = learnedSet();
      return C.visible(deck, learned, a.showLearned);
    }

    function currentIndex(visible) {
      return visible.findIndex(function (card) {
        return card.id === currentId;
      });
    }

    function render() {
      ui.clear(host);
      var learned = learnedSet();
      var visible = visibleDeck();
      if (!visible.length) {
        host.appendChild(
          C.emptyState({
            icon: "check",
            title: "Keine sichtbaren Karten mehr",
            text: term
              ? "Für diese Suche sind alle Karten ausgeblendet. Ändere die Suche oder blende gelernte Karten wieder ein."
              : "Du kannst gelernte Karten in der Übersicht wieder einblenden.",
            actions: [
              h("a", { class: "btn btn--primary", href: "#/cards" }, [h("span", { text: "Zur Übersicht" })]),
              ui.button("Gelernte Karten anzeigen", {
                on: function () {
                  a.setShowLearned(true);
                  render();
                }
              })
            ]
          })
        );
        counter.textContent = "";
        progress.firstChild.style.width = "0%";
        return;
      }
      var index = currentIndex(visible);
      if (index < 0) {
        index = 0;
        currentId = visible[0].id;
      }
      var card = visible[index];
      counter.textContent = index + 1 + " / " + visible.length + (learned.has(card.id) ? " · Gelernt" : "");
      progress.firstChild.style.width = ((index + 1) / visible.length) * 100 + "%";

      var flashcard = h(
        "div",
        {
          class: "flashcard" + (flipped ? " flashcard--answer" : ""),
          attrs: { role: "button", tabindex: "0", "aria-label": flipped ? "Antwort, zum Umdrehen tippen" : "Frage, zum Umdrehen tippen" },
          on: {
            click: function () {
              flipped = !flipped;
              render();
            }
          }
        },
        [
          h("div", { class: "flashcard__label", text: flipped ? "Antwort" : "Frage" }),
          h("div", { class: "flashcard__text", text: flipped ? card.back : card.front }),
          h("div", { class: "flashcard__hint", text: "Zum Umdrehen tippen" }),
          flipped && card.sources.length
            ? h("div", { class: "flashcard__source", text: "Quelle: " + card.sources.join(" · ") })
            : null
        ]
      );

      host.appendChild(
        h("div", { class: "row row--between" }, [
          h("div", {}, [
            h("div", { class: "card__title", style: { fontSize: "15px" }, text: card.topic }),
            term ? h("div", { class: "tiny muted", text: "Gefilterte Karten · Suche: " + term }) : null
          ]),
          h("div", { class: "row" }, [
            ui.button("Neu mischen", {
              icon: "shuffle",
              class: "btn--sm",
              on: function () {
                deck = shuffle(deck.slice());
                flipped = false;
                render();
              }
            }),
            ui.button("Ursprüngliche Reihenfolge", {
              icon: "undo",
              class: "btn--sm",
              on: function () {
                deck = pool.slice();
                flipped = false;
                render();
              }
            })
          ])
        ])
      );
      host.appendChild(flashcard);
      host.appendChild(
        h("div", { class: "row", style: { gap: "8px" } }, [
          ui.button(null, {
            icon: "chevron-left",
            ariaLabel: "Vorherige Karte",
            on: function () {
              go(-1);
            }
          }),
          ui.button(learned.has(card.id) ? "Wieder lernen · einblenden" : a.showLearned ? "Als gelernt markieren" : "Gelernt · Karte ausblenden", {
            variant: "primary",
            icon: learned.has(card.id) ? "undo" : "check",
            class: "btn--block",
            on: function () {
              var makeLearned = !learned.has(card.id);
              a.progress.cards.set(card.id, makeLearned);
              if (makeLearned && !a.showLearned) {
                var nextVisible = visibleDeck();
                var position = currentIndex(visible);
                currentId = nextVisible[Math.min(position, nextVisible.length - 1)]
                  ? nextVisible[Math.min(position, nextVisible.length - 1)].id
                  : null;
              }
              flipped = false;
              render();
            }
          }),
          ui.button(null, {
            icon: "chevron-right",
            ariaLabel: "Nächste Karte",
            on: function () {
              go(1);
            }
          })
        ])
      );
      host.appendChild(
        h("p", {
          class: "tiny muted",
          text:
            "Tastatur: Leertaste dreht die Karte, Pfeiltasten wechseln. " +
            "Antworten sind Teil des veröffentlichten Inhalts und sichtbar - das ist eine Lernhilfe, keine Prüfung."
        })
      );
    }

    function go(direction) {
      var visible = visibleDeck();
      if (!visible.length) return;
      var index = currentIndex(visible);
      var next = index + direction;
      if (next < 0) next = 0;
      if (next >= visible.length) next = visible.length - 1;
      currentId = visible[next].id;
      flipped = false;
      render();
    }

    function onKey(event) {
      if (event.target && /input|textarea|select/i.test(event.target.tagName)) return;
      if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
      else if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        flipped = !flipped;
        render();
      }
    }
    document.addEventListener("keydown", onKey);

    render();
    var page = h("div", { class: "page" }, [
      h("div", { class: "row row--between", style: { marginBottom: "16px" } }, [
        ui.button("Zurück", {
          icon: "arrow-left",
          variant: "ghost",
          on: function () { ui.navigate(isAll ? "/cards" : "/cards"); }
        }),
        h("div", { class: "row" }, [counter, progress])
      ]),
      h("h1", {
        style: { fontSize: "22px", marginBottom: "14px" },
        text: isAll ? "Karteikarten" : topicEntry.title
      }),
      host
    ]);
    page.__cleanup = function () {
      document.removeEventListener("keydown", onKey);
    };
    return page;
  }

  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = list[i];
      list[i] = list[j];
      list[j] = temp;
    }
    return list;
  }

  function learnedCards(params) {
    var a = app();
    var catalog = a.catalog;
    var scoped = params.index != null ? K.DEFAULT_TOPICS[Number(params.index)] : null;
    var term = "";
    var listHost = h("div", { class: "stack" });
    var searchInput = h("input", {
      class: "input",
      type: "search",
      placeholder: "Gelernte Karten durchsuchen",
      attrs: { "aria-label": "Gelernte Karten durchsuchen" }
    });

    function render() {
      ui.clear(listHost);
      var learned = new Set(a.progress.cards.list());
      var pool = catalog.cards.filter(function (card) {
        return learned.has(card.id) && (!scoped || card.topic === scoped.title);
      });
      var matches = C.matching(pool, term);
      listHost.appendChild(
        h("p", { class: "small muted", text: pool.length + " gelernt · " + matches.length + " angezeigt" })
      );
      if (!pool.length) {
        listHost.appendChild(
          C.emptyState({
            icon: "eye-off",
            title: "Noch keine Karten als gelernt markiert",
            text: "Beim Lernen markierte Karten erscheinen hier und können einzeln wieder eingeblendet werden."
          })
        );
        return;
      }
      matches.forEach(function (card) {
        var item = h("div", { class: "card card--pad" }, [
          h("div", { class: "eyebrow", text: card.topic }),
          h("p", { style: { marginTop: "6px", fontWeight: "550" }, text: card.front }),
          h("p", { class: "small muted", style: { marginTop: "6px" }, text: card.back }),
          h("div", { class: "row", style: { marginTop: "12px" } }, [
            ui.button("Wieder lernen", {
              icon: "undo",
              class: "btn--sm",
              on: function () {
                a.progress.cards.set(card.id, false);
                ui.toast("Karte wieder eingeblendet");
                render();
              }
            })
          ])
        ]);
        listHost.appendChild(item);
      });
    }

    var debounced = ui.debounce(render, 140);
    searchInput.addEventListener("input", function () {
      term = searchInput.value;
      debounced();
    });

    render();
    return h("div", { class: "page" }, [
      C.pageHeader({
        eyebrow: "Karteikarten",
        title: "Gelernte Karten",
        lede: scoped ? scoped.title : "Karten wieder einblenden",
        actions: [h("a", { class: "btn btn--ghost", href: "#/cards" }, [icon("arrow-left", 16), h("span", { text: "Zurück" })])]
      }),
      h("div", { class: "stack" }, [
        h("p", {
          class: "small muted",
          text: "Wähle einzelne Karten aus, die du wieder lernen möchtest. Die Inhalte bleiben unverändert."
        }),
        h("div", { class: "search" }, [icon("search", 18), searchInput]),
        listHost
      ])
    ]);
  }

  // ---------------------------------------------------------- Fallbeispiele

  function cases() {
    var a = app();
    var catalog = a.catalog;
    var state = { day: "all", term: "" };
    var listHost = h("div", { class: "grid grid--cards" });
    var searchInput = h("input", {
      class: "input",
      type: "search",
      placeholder: "Fallbeispiele durchsuchen",
      attrs: { "aria-label": "Fallbeispiele durchsuchen" }
    });

    function render() {
      ui.clear(listHost);
      var term = state.term.trim().toLowerCase();
      var completed = new Set(a.progress.cases.list());
      var items = catalog.cases.filter(function (item) {
        if (state.day !== "all" && String(item.examDay) !== state.day) return false;
        if (!term) return true;
        return (
          (item.title || "").toLowerCase().indexOf(term) >= 0 ||
          item.diseases.join(" ").toLowerCase().indexOf(term) >= 0 ||
          item.text.toLowerCase().indexOf(term) >= 0
        );
      });
      if (!items.length) {
        listHost.appendChild(
          C.emptyState({
            icon: "cases",
            title: "Keine Fallbeispiele gefunden",
            text: "Ändere den Filter oder prüfe in den Einstellungen auf einen neueren Inhaltsstand."
          })
        );
        return;
      }
      items.forEach(function (item) {
        var title = item.title || item.diseases.join(" · ");
        listHost.appendChild(
          h("a", { class: "card card--pad card--interactive", href: "#/case/" + encodeURIComponent(item.id), style: { color: "inherit" } }, [
            h("div", { class: "row", style: { justifyContent: "space-between" } }, [
              h("span", { class: "chip chip--primary", text: item.examDay ? "Prüfungstag " + item.examDay : "Fallbeispiel" }),
              completed.has(item.id) ? h("span", { class: "chip chip--ok" }, [icon("check", 13), h("span", { text: "bearbeitet" })]) : null
            ]),
            h("h2", { class: "card__title", style: { marginTop: "10px", fontSize: "17px" }, text: title }),
            h("p", { class: "small muted", style: { marginTop: "6px" }, text: item.diseases.join(" · ") }),
            h("p", {
              class: "tiny muted",
              style: { marginTop: "10px" },
              text: item.questions.length + " " + plural(item.questions.length, "Aufgabe", "Aufgaben")
            })
          ])
        );
      });
    }

    var debounced = ui.debounce(render, 140);
    searchInput.addEventListener("input", function () {
      state.term = searchInput.value;
      debounced();
    });

    var filters = h("div", { class: "row" }, [
      chipFilter("Alle", "all"),
      chipFilter("Tag 1", "1"),
      chipFilter("Tag 2", "2"),
      chipFilter("Tag 3", "3")
    ]);
    function paintFilters() {
      Array.prototype.forEach.call(filters.children, function (child) {
        var active = child.dataset.day === state.day;
        child.setAttribute("aria-pressed", active ? "true" : "false");
        child.style.background = active ? "var(--primary-soft)" : "";
      });
    }
    function chipFilter(label, value) {
      return h(
        "button",
        {
          class: "chip",
          style: { cursor: "pointer", minHeight: "34px" },
          dataset: { day: value },
          attrs: { "aria-pressed": state.day === value ? "true" : "false" },
          on: {
            click: function () {
              state.day = value;
              paintFilters();
              render();
            }
          }
        },
        [h("span", { text: label })]
      );
    }

    paintFilters();
    render();
    return h("div", { class: "page" }, [
      C.pageHeader({
        eyebrow: "Fallbeispiele",
        title: "Fallbeispiele",
        lede: catalog.cases.length + " veröffentlichte Fallbeispiele mit Aufgaben und Musterlösungen. Bearbeitete Fälle werden lokal markiert."
      }),
      h("div", { class: "stack" }, [
        h("div", { class: "search" }, [icon("search", 18), searchInput]),
        filters,
        listHost
      ])
    ]);
  }

  function caseDetail(params) {
    var a = app();
    var catalog = a.catalog;
    var id = params.id;
    var item = catalog.cases.find(function (entry) {
      return entry.id === id;
    });
    if (!item) {
      return h("div", { class: "page" }, [
        C.emptyState({
          icon: "alert",
          title: "Fallbeispiel nicht verfügbar",
          text: "Der Fall ist im geladenen Inhaltsstand nicht enthalten.",
          actions: [h("a", { class: "btn btn--primary", href: "#/cases" }, [h("span", { text: "Zur Übersicht" })])]
        })
      ]);
    }
    var completed = a.progress.cases.has(item.id);
    var title = item.title || item.diseases.join(" · ");
    var sections = C.caseSections(item.text);

    var toggle = h("label", { class: "switch", style: { alignSelf: "flex-start" } }, [
      h("input", { type: "checkbox", checked: completed }),
      h("span", { class: "switch__track" }),
      h("span", { class: "small", text: completed ? "Bearbeitet" : "Noch nicht bearbeitet" })
    ]);
    toggle.querySelector("input").addEventListener("change", function (event) {
      a.progress.cases.set(item.id, event.target.checked);
      toggle.querySelector(".small").textContent = event.target.checked ? "Bearbeitet" : "Noch nicht bearbeitet";
    });

    var contentStack = h("div", { class: "stack" }, [
      toggle,
      item.examDay
        ? h("a", { class: "btn btn--sm", href: "#/cases/day/" + item.examDay }, [
            icon("book", 16),
            h("span", { text: "Lernzettel für Prüfungstag " + item.examDay })
          ])
        : null
    ]);

    sections.forEach(function (section) {
      var card = h("section", { class: "card card--pad" }, [
        section.heading
          ? h("h2", { style: { fontSize: "16px", color: "var(--primary)", marginBottom: "10px" }, text: section.heading })
          : null
      ]);
      section.paragraphs.forEach(function (paragraph) {
        card.appendChild(
          h("p", { style: { fontSize: "16.5px", lineHeight: "1.7", marginBottom: "10px" }, text: paragraph })
        );
      });
      contentStack.appendChild(card);
    });

    contentStack.appendChild(h("h2", { style: { fontSize: "21px", marginTop: "12px" }, text: "Aufgaben" }));
    if (item.instructions) {
      contentStack.appendChild(
        h("p", { class: "small muted", text: C.readableCaseText(item.instructions) })
      );
    }
    if (item.answerNote) {
      contentStack.appendChild(
        h("p", { class: "tiny muted", text: C.readableCaseText(item.answerNote) })
      );
    }
    item.questions.forEach(function (question, index) {
      contentStack.appendChild(
        h("details", { class: "card card--pad" }, [
          h("summary", { style: { cursor: "pointer", display: "block" } }, [
            h("span", { class: "eyebrow", style: { display: "block" }, text: "Aufgabe " + (index + 1) }),
            h("span", { style: { display: "block", fontWeight: "600", marginTop: "4px" }, text: C.readableCaseText(question.question) }),
            h("span", { class: "small muted", style: { display: "inline-block", marginTop: "6px" }, text: "Musterlösung einblenden" })
          ]),
          h("div", { style: { borderTop: "1px solid var(--border)", marginTop: "12px", paddingTop: "12px" } }, [
            h("p", { style: { whiteSpace: "pre-wrap", lineHeight: "1.7" }, text: C.readableCaseText(question.answer) }),
            question.sources.length
              ? h("p", { class: "tiny muted", style: { marginTop: "10px" }, text: "Quelle: " + question.sources.join(" · ") })
              : null
          ])
        ])
      );
    });

    var page = h("div", { class: "page" }, [
      h("div", { class: "row", style: { marginBottom: "14px" } }, [
        h("a", { class: "btn btn--ghost btn--sm", href: "#/cases" }, [icon("arrow-left", 16), h("span", { text: "Fallbeispiele" })])
      ]),
      C.pageHeader({
        eyebrow: item.examDay ? "Fallbeispiel · Prüfungstag " + item.examDay : "Fallbeispiel",
        title: title,
        lede: item.diseases.join(" · ")
      }),
      contentStack,
      h("p", {
        class: "tiny muted",
        style: { marginTop: "24px" },
        text: "Fallbeispiele sind Lernmaterial. Musterlösungen ersetzen keine fachliche Prüfung im Einzelfall."
      })
    ]);
    return page;
  }

  function caseDayTopics(params) {
    var a = app();
    var day = Number(params.day);
    if (!(day >= 1 && day <= 3)) {
      return h("div", { class: "page" }, [C.emptyState({ icon: "alert", title: "Prüfungstag nicht gefunden" })]);
    }
    var entries = K.DEFAULT_TOPICS.map(function (topic, index) {
      return { topic: topic, index: index };
    }).filter(function (entry) {
      return entry.topic.examDayTag === "Tag " + day;
    });
    return h("div", { class: "page" }, [
      C.pageHeader({
        eyebrow: "Prüfungstag " + day,
        title: "Themen dieses Prüfungstags",
        lede: "Die Liste zeigt alle festen Themen des Prüfungstags. Nicht jedes Thema muss zu einem Fall passen.",
        actions: [h("a", { class: "btn btn--ghost", href: "#/cases" }, [icon("arrow-left", 16), h("span", { text: "Zurück zu den Fällen" })])]
      }),
      h(
        "div",
        { class: "stack" },
        entries.map(function (entry) {
          var note = N.resolveNote(a.catalog.notes, entry.topic.title);
          return h("div", { class: "item" }, [
            h("div", { class: "quick__icon" }, [icon(C.topicIcon(entry.topic.title), 18)]),
            h("div", { class: "item__text" }, [
              h("strong", { text: entry.topic.title }),
              h("span", { text: note ? "Lernzettel verfügbar" : "Lernzettel noch nicht verfügbar" })
            ]),
            note
              ? h("a", { class: "btn btn--sm", href: "#/note/" + entry.index + "/main" }, [h("span", { text: "Öffnen" })])
              : null
          ]);
        })
      )
    ]);
  }

  // ------------------------------------------------------------------- Quiz

  function quiz() {
    var a = app();
    var catalog = a.catalog;
    var today = ui.berlinDay();
    var dates = Array.from(
      new Set(
        catalog.quizzes.map(function (item) {
          return item.published;
        })
      )
    ).sort().reverse();
    var state = {
      date: dates.indexOf(today) >= 0 ? today : dates[0] || today,
      reviewing: false,
      onlyWrong: false,
      reviewPosition: 0
    };

    var host = h("div", { class: "quiz-shell" });

    function questionsFor(date) {
      return catalog.quizzes
        .filter(function (item) {
          return item.published === date;
        })
        .sort(function (left, right) {
          return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
        });
    }

    function render() {
      ui.clear(host);
      if (!catalog.quizzes.length) {
        host.appendChild(
          C.emptyState({
            icon: "quiz",
            title: "Noch kein Quiz im Inhaltsstand",
            text:
              "Für den geladenen Stand sind keine Quizfragen enthalten. Prüfe die Inhalte in den Einstellungen " +
              "auf einen neueren Stand.",
            actions: [
              h("a", { class: "btn btn--primary", href: "#/settings" }, [icon("refresh", 16), h("span", { text: "Zu den Einstellungen" })])
            ]
          })
        );
        return;
      }

      host.appendChild(
        h("div", { class: "stack stack--sm" }, [
          h("div", { class: "eyebrow", text: state.date === today ? "Heute · " + ui.formatDate(today) : "Archiv · " + ui.formatDate(state.date) }),
          h("h1", { style: { fontSize: "26px" }, text: "Multiple-Choice-Quiz" }),
          h("p", {
            class: "small muted",
            text:
              "Deine Übung bleibt lokal. Ergebnisse werden nicht an eine Rangliste übertragen; " +
              "die Antworten sind Teil des veröffentlichten Inhalts."
          })
        ])
      );

      if (dates.length > 1) {
        var chips = h("div", { class: "row", style: { margin: "4px 0 8px" } });
        dates.slice(0, 8).forEach(function (date) {
          chips.appendChild(
            h(
              "button",
              {
                class: "chip",
                style: { cursor: "pointer", minHeight: "34px", background: date === state.date ? "var(--primary-soft)" : "" },
                attrs: { "aria-pressed": date === state.date ? "true" : "false" },
                on: {
                  click: function () {
                    state.date = date;
                    history.replaceState(null, "", "#/quiz?date=" + date);
                    render();
                  }
                }
              },
              [h("span", { text: date === today ? "Heute" : ui.formatShort(date) })]
            )
          );
        });
        host.appendChild(chips);
      }

      var questions = questionsFor(state.date);
      if (!questions.length) {
        host.appendChild(
          C.emptyState({
            icon: "quiz",
            title: "Für diesen Tag ist kein Quiz verfügbar",
            text:
              "Im geladenen Inhaltsstand sind für " + ui.formatDate(state.date) + " keine Fragen enthalten. " +
              "Ältere Quiztage lassen sich oben auswählen.",
            actions: [
              h("a", { class: "btn btn--primary", href: "#/settings" }, [icon("refresh", 16), h("span", { text: "Inhalte prüfen" })])
            ]
          })
        );
        return;
      }

      var session = a.progress.quiz.load(state.date, questions);

      function persist(next) {
        session = next;
        a.progress.quiz.save(state.date, questions, session);
        render();
      }

      if (session.index >= questions.length) {
        renderResult(session);
        return;
      }

      var question = questions[session.index];
      var choice = session.answers.length === session.index + 1 ? session.answers[session.index] : null;
      host.appendChild(
        h("div", { class: "row", style: { justifyContent: "space-between" } }, [
          h("span", { class: "chip chip--primary", text: session.index + 1 + " / " + questions.length }),
          h("span", { class: "small muted", text: question.topic })
        ])
      );
      host.appendChild(h("h2", { style: { fontSize: "20px", lineHeight: "1.45" }, text: question.question }));
      var options = h("div", { class: "stack stack--sm" });
      question.options.forEach(function (text, optionIndex) {
        var classes = ["option"];
        if (choice != null) {
          if (optionIndex === question.correctIndex) classes.push("option--correct");
          else if (optionIndex === choice) classes.push("option--wrong");
        }
        options.appendChild(
          h(
            "button",
            {
              class: classes.join(" "),
              disabled: choice != null,
              on: {
                click: function () {
                  if (choice != null) return;
                  persist(P.answer(session, optionIndex, questions));
                }
              }
            },
            [h("span", { class: "option__key", text: String.fromCharCode(65 + optionIndex) }), h("span", { text: text })]
          )
        );
      });
      host.appendChild(options);

      if (choice != null) {
        var correct = choice === question.correctIndex;
        host.appendChild(
          h("div", { class: "feedback " + (correct ? "feedback--ok" : "feedback--no") }, [
            h("p", { style: { fontWeight: "650" }, text: correct ? "Richtig" : "Nicht richtig. Richtig ist: " + question.options[question.correctIndex] }),
            h("p", { style: { marginTop: "6px" }, text: question.explanation }),
            question.sources.length
              ? h("p", { class: "tiny muted", style: { marginTop: "8px" }, text: "Quelle: " + question.sources.join(" · ") })
              : null
          ])
        );
        host.appendChild(
          h("div", { class: "row" }, [
            ui.button(session.index + 1 === questions.length ? "Ergebnis ansehen" : "Nächste Frage", {
              variant: "primary",
              icon: "arrow-right",
              on: function () {
                persist(P.advance(session, questions));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }),
            session.answers.length
              ? ui.button("Quiz neu beginnen", { variant: "ghost", on: askRestart })
              : null
          ])
        );
      } else {
        host.appendChild(
          h("p", { class: "tiny muted", text: "Wähle eine Antwort. Die Auflösung erscheint direkt danach." })
        );
      }

      function askRestart() {
        ui.confirm({
          title: "Quiz neu beginnen?",
          message: "Dein gespeicherter Übungsfortschritt für dieses Quiz wird zurückgesetzt.",
          confirmLabel: "Neu beginnen",
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          a.progress.quiz.reset(state.date);
          state.reviewing = false;
          state.reviewPosition = 0;
          session = a.progress.quiz.load(state.date, questions);
          render();
        });
      }

      function renderResult(current) {
        var correctCount = P.correctCount(current, questions);
        var percent = Math.round((correctCount / questions.length) * 100);
        var results = P.topicResults(current, questions);
        var ring = h("div", { class: "score-ring" }, [h("span", { text: percent + " %" })]);
        ring.style.setProperty("--score", String(percent));
        host.appendChild(
          h("div", { class: "quiz-result" }, [
            ring,
            h("h2", { style: { textAlign: "center", fontSize: "21px" }, text: correctCount + " von " + questions.length + " richtig" }),
            h("p", {
              class: "small muted",
              style: { textAlign: "center" },
              text: "Ergebnis der lokalen Übung. Es wird nicht übertragen und nicht gewertet."
            }),
            h(
              "div",
              { class: "card card--pad" },
              results.map(function (result) {
                return h("div", { class: "row row--between", style: { padding: "6px 0" } }, [
                  h("span", { class: "small", text: result.topic }),
                  h("span", { class: "chip", text: result.correct + " / " + result.total })
                ]);
              })
            ),
            h("div", { class: "row", style: { justifyContent: "center" } }, [
              ui.button("Falsche Antworten ansehen", {
                variant: "primary",
                icon: "eye",
                on: function () {
                  state.reviewing = true;
                  state.onlyWrong = true;
                  state.reviewPosition = 0;
                  render();
                }
              }),
              ui.button("Alle Fragen ansehen", {
                icon: "list",
                on: function () {
                  state.reviewing = true;
                  state.onlyWrong = false;
                  state.reviewPosition = 0;
                  render();
                }
              }),
              ui.button("Neu beginnen", {
                variant: "ghost",
                icon: "refresh",
                on: askRestart
              })
            ])
          ])
        );
        // Die Wiederholungsansicht ersetzt die Ergebnisuebersicht.
        if (state.reviewing) renderReview(current);
      }

      function renderReview(current) {
        var indices = P.reviewIndices(current, questions, state.onlyWrong);
        ui.clear(host);
        if (!indices.length) {
          host.appendChild(
            C.emptyState({
              icon: "check",
              title: "Keine falschen Antworten",
              text: "Alle Fragen wurden richtig beantwortet.",
              actions: [
                ui.button("Zurück zur Auswertung", {
                  on: function () {
                    state.reviewing = false;
                    render();
                  }
                })
              ]
            })
          );
          return;
        }
        state.reviewPosition = Math.max(0, Math.min(state.reviewPosition, indices.length - 1));
        var questionIndex = indices[state.reviewPosition];
        var item = questions[questionIndex];
        var answer = current.answers[questionIndex];
        host.appendChild(
          h("div", { class: "row row--between" }, [
            h("span", { class: "chip chip--primary", text: "Wiederholung " + (state.reviewPosition + 1) + " / " + indices.length }),
            h("span", { class: "small muted", text: item.topic })
          ])
        );
        host.appendChild(h("h2", { style: { fontSize: "19px" }, text: item.question }));
        host.appendChild(
          h("div", { class: "stack stack--sm" }, item.options.map(function (text, optionIndex) {
            return h("div", {
              class:
                "option " +
                (optionIndex === item.correctIndex
                  ? "option--correct"
                  : optionIndex === answer
                    ? "option--wrong"
                    : ""),
              style: { cursor: "default" }
            }, [
              h("span", { class: "option__key", text: String.fromCharCode(65 + optionIndex) }),
              h("span", { text: text })
            ]);
          }))
        );
        host.appendChild(
          h("div", { class: "feedback" }, [
            h("p", { style: { fontWeight: "650" }, text: answer === item.correctIndex ? "Deine Antwort war richtig." : "Deine Antwort war nicht richtig." }),
            h("p", { style: { marginTop: "6px" }, text: item.explanation })
          ])
        );
        var topicIndex = C.topicIndex(item.topic);
        if (topicIndex >= 0 && N.resolveNote(catalog.notes, item.topic)) {
          host.appendChild(
            h("div", { class: "row" }, [
              h("a", { class: "btn btn--sm", href: "#/note/" + topicIndex + "/main" }, [icon("book", 16), h("span", { text: "Lernzettel öffnen" })]),
              h("a", { class: "btn btn--sm", href: "#/note/" + topicIndex + "/simple" }, [icon("file-text", 16), h("span", { text: "Vereinfachten Lernzettel" })])
            ])
          );
        }
        host.appendChild(
          h("div", { class: "row row--between" }, [
            ui.button("Zurück", {
              icon: "chevron-left",
              on: function () {
                state.reviewPosition -= 1;
                render();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }),
            ui.button("Weiter", {
              icon: "chevron-right",
              on: function () {
                state.reviewPosition += 1;
                render();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            })
          ])
        );
        host.appendChild(
          ui.button("Zur Ergebnisübersicht", {
            variant: "ghost",
            on: function () {
              state.reviewing = false;
              render();
            }
          })
        );
      }
    }

    render();
    return h("div", { class: "page" }, [host]);
  }

  // ----------------------------------------------------------- Einstellungen

  function settings() {
    var a = app();
    var catalog = a.catalog;
    var statusHost = h("div");
    if (a.store.lastResult) {
      statusHost.appendChild(
        h("div", { class: "feedback " + (a.store.lastResult === "UPDATED" ? "feedback--ok" : "") }, [
          h("p", { class: "small", text: root.PE.views.refreshMessages(a.store.lastResult) }),
          h("p", {
            class: "tiny muted",
            style: { marginTop: "6px" },
            text: "Letzte Prüfung: " + ui.formatTimestamp(a.store.lastCheck)
          })
        ])
      );
    }
    var checkButton = ui.button("Jetzt auf Updates prüfen", {
      icon: "refresh",
      variant: "primary",
      on: function () {
        checkButton.disabled = true;
        ui.clear(statusHost);
        statusHost.appendChild(h("p", { class: "small muted", text: "Prüfung läuft …" }));
        a.refreshContent().then(function (result) {
          checkButton.disabled = false;
          ui.clear(statusHost);
          statusHost.appendChild(
            h("div", { class: "feedback " + (result === "UPDATED" ? "feedback--ok" : "") }, [
              h("p", { class: "small", text: root.PE.views.refreshMessages(result) }),
              h("p", {
                class: "tiny muted",
                style: { marginTop: "6px" },
                text: "Letzte Prüfung: " + ui.formatTimestamp(a.store.lastCheck)
              })
            ])
          );
        });
      }
    });

    var autoRefresh = h("input", { type: "checkbox", checked: a.prefs.get("autoRefresh") });
    autoRefresh.addEventListener("change", function () {
      a.prefs.set("autoRefresh", autoRefresh.checked);
    });

    var themeRow = h("div", { class: "segmented", attrs: { role: "group", "aria-label": "Farbschema" } });
    [
      ["system", "System", "monitor"],
      ["light", "Hell", "sun"],
      ["dark", "Dunkel", "moon"]
    ].forEach(function (entry) {
      var button = h(
        "button",
        {
          attrs: { "aria-pressed": a.prefs.get("theme") === entry[0] ? "true" : "false", "data-theme-option": entry[0] },
          on: {
            click: function () {
              a.prefs.set("theme", entry[0]);
              ui.applyTheme(entry[0]);
              Array.prototype.forEach.call(themeRow.children, function (child) {
                child.setAttribute("aria-pressed", child === button ? "true" : "false");
              });
            }
          }
        },
        [icon(entry[2], 16), h("span", { text: entry[1] })]
      );
      themeRow.appendChild(button);
    });

    var fontRange = h("input", {
      type: "range",
      min: "85",
      max: "140",
      step: "5",
      value: String(a.prefs.get("fontSize") || 100),
      class: "input",
      style: { padding: "8px 0", border: "none", background: "transparent" },
      attrs: { "aria-label": "Schriftgröße in Prozent" }
    });
    var fontLabel = h("span", { class: "chip", text: (a.prefs.get("fontSize") || 100) + " %" });
    fontRange.addEventListener("input", function () {
      a.prefs.set("fontSize", Number(fontRange.value));
      fontLabel.textContent = fontRange.value + " %";
    });

    var readerRow = h("div", { class: "segmented", attrs: { role: "group", "aria-label": "Standardansicht" } });
    [
      ["text", "Text"],
      ["split", "Text + Bild"],
      ["image", "Bild"]
    ].forEach(function (entry) {
      var button = h(
        "button",
        {
          attrs: { "aria-pressed": a.prefs.get("readerView") === entry[0] ? "true" : "false" },
          on: {
            click: function () {
              a.prefs.set("readerView", entry[0]);
              Array.prototype.forEach.call(readerRow.children, function (child) {
                child.setAttribute("aria-pressed", child === button ? "true" : "false");
              });
            }
          }
        },
        [h("span", { text: entry[1] })]
      );
      readerRow.appendChild(button);
    });

    var exportButton = ui.button("Lernfortschritt exportieren", {
      icon: "download",
      on: function () {
        var data = a.exportProgress();
        data.quizSessions = a.progress.quiz.exportSessions();
        var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var link = h("a", { href: url, download: "pflegeexamen-lernfortschritt.json" });
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      }
    });

    var importInput = h("input", {
      type: "file",
      accept: "application/json,.json",
      style: { display: "none" }
    });
    var importButton = ui.button("Lernfortschritt importieren", {
      icon: "download",
      on: function () { importInput.click(); }
    });
    importInput.addEventListener("change", function () {
      var file = importInput.files && importInput.files[0];
      if (!file) return;
      file.text().then(function (text) {
        a.importProgress(text).then(function (result) {
          ui.toast(
            result.ok
              ? "Fortschritt importiert: " + result.cards + " Karten, " + result.cases + " Fälle, " + result.quizzes + " Quizsitzungen."
              : "Die Datei konnte nicht gelesen werden: " + result.error
          );
        });
      });
      importInput.value = "";
    });

    var page = h("div", { class: "page" }, [
      C.pageHeader({
        eyebrow: "Einstellungen",
        title: "Einstellungen",
        lede: "Inhaltsstand, Darstellung und lokale Daten dieser HTML-Version."
      }),
      h("div", { class: "stack" }, [
        C.panel({
          title: "Lerninhalte",
          children: [
            h("div", { class: "row", style: { justifyContent: "space-between" } }, [
              h("div", {}, [
                h("p", { style: { fontWeight: "650" }, text: "Inhaltsstand " + catalog.revision }),
                h("p", {
                  class: "small muted",
                  text:
                    a.store.source === "downloaded"
                      ? "Gespeicherter Serverstand vom " + ui.formatTimestamp(a.store.savedAt)
                      : "Mitgelieferter Offline-Stand"
                })
              ]),
              h("span", { class: "chip " + (a.store.source === "downloaded" ? "chip--ok" : "") }, [
                icon(a.store.source === "downloaded" ? "check" : "shield", 14),
                h("span", { text: a.store.source === "downloaded" ? "aktualisiert" : "offline" })
              ])
            ]),
            h("p", { class: "small muted", style: { marginTop: "10px" } }, [
              h("span", { text: "Endpunkt: " }),
              h("code", { style: { wordBreak: "break-all" }, text: a.store.contentUrl || "nicht eingerichtet" })
            ]),
            h("p", { class: "tiny muted", text: "Letzte Prüfung: " + ui.formatTimestamp(a.store.lastCheck) }),
            h("div", { class: "row", style: { marginTop: "12px" } }, [checkButton]),
            statusHost,
            h("label", { class: "switch", style: { marginTop: "14px" } }, [
              autoRefresh,
              h("span", { class: "switch__track" }),
              h("span", {}, [
                h("strong", { style: { display: "block", fontSize: "14.5px" }, text: "Beim Start automatisch prüfen" }),
                h("span", { class: "small muted", text: "Höchstens alle sechs Stunden und nur mit Verbindung." })
              ])
            ]),
            h("p", {
              class: "tiny muted",
              style: { marginTop: "12px" },
              text:
                "Übernommen wird ausschließlich eine höhere Revision, die alle bisherigen Themen, Karten und Fälle " +
                "enthält oder ausdrücklich und kumulativ zurückzieht. Ungültige, unvollständige oder widersprüchliche " +
                "Stände werden verworfen; der lokale Stand bleibt unverändert."
            }),
            h("div", { class: "row", style: { marginTop: "12px" } }, [
              ui.button("Auf mitgelieferten Stand zurücksetzen", {
                class: "btn--sm",
                on: function () {
                  ui.confirm({
                    title: "Lokalen Inhaltsstand verwerfen?",
                    message:
                      "Der gespeicherte Serverstand wird gelöscht und der mitgelieferte Offline-Stand verwendet. " +
                      "Lernfortschritt bleibt erhalten.",
                    confirmLabel: "Zurücksetzen",
                    danger: true
                  }).then(function (ok) {
                    if (!ok) return;
                    a.store.resetToBundled();
                    ui.toast("Mitgelieferter Stand aktiv.");
                    a.rerender();
                  });
                }
              })
            ])
          ]
        }),

        C.panel({
          title: "Darstellung",
          children: [
            h("p", { class: "small muted", text: "Farbschema" }),
            themeRow,
            h("p", { class: "small muted", style: { marginTop: "16px" }, text: "Schriftgröße im Lernzettel" }),
            h("div", { class: "row" }, [fontRange, fontLabel]),
            h("p", { class: "small muted", style: { marginTop: "16px" }, text: "Standardansicht für Lernzettel" }),
            readerRow
          ]
        }),

        C.panel({
          title: "Lokale Daten",
          children: [
            C.statGrid([
              { value: String(a.progress.cards.size), label: "gelernte Karten" },
              { value: String(a.progress.cases.size), label: "bearbeitete Fälle" },
              { value: String(catalog.cards.length), label: "Karten im Stand" }
            ]),
            h("div", { class: "row", style: { marginTop: "14px" } }, [
              exportButton,
              importButton,
              importInput
            ]),
            h("p", {
              class: "small muted",
              style: { marginTop: "10px" },
              text:
                "Der Lernfortschritt liegt ausschließlich in diesem Browser (localStorage). " +
                "Ein Export ist die einzige Sicherung; ohne Export gehen die Markierungen beim Löschen der Browserdaten verloren."
            }),
            h("div", { class: "row", style: { marginTop: "12px" } }, [
              ui.button("Gesamten Lernfortschritt löschen", {
                variant: "danger",
                class: "btn--sm",
                on: function () {
                  ui.confirm({
                    title: "Lernfortschritt löschen?",
                    message: "Gelernte Karten, bearbeitete Fälle und Quizfortschritte in diesem Browser werden entfernt.",
                    confirmLabel: "Löschen",
                    danger: true
                  }).then(function (ok) {
                    if (!ok) return;
                    a.progress.cards.clear();
                    a.progress.cases.clear();
                    a.progress.quiz.clear();
                    ui.toast("Lernfortschritt gelöscht.");
                    a.rerender();
                  });
                }
              })
            ])
          ]
        }),

        C.panel({
          title: "Datenschutz & Hinweise",
          children: [
            h("p", {
              class: "small muted",
              text:
                "Es gibt keine Anmeldung, kein Tracking und keine Übertragung von Antworten. " +
                "Der Abruf des Inhaltsstands lädt ausschließlich die veröffentlichte JSON-Datei."
            }),
            h("p", {
              class: "small muted",
              style: { marginTop: "8px" },
              text:
                "Lernzettel sind eine Aufbereitung bereitgestellter PDFs. Inhalte, Quellen und Aktualität vor der " +
                "praktischen Anwendung prüfen. Diese HTML-Version ist kein Medizinprodukt und keine Prüfungszusage."
            })
          ]
        })
      ])
    ]);
    return page;
  }

  root.PE.views = Object.assign(root.PE.views || {}, {
    cards: cards,
    cardSession: cardSession,
    learnedCards: learnedCards,
    cases: cases,
    caseDetail: caseDetail,
    caseDayTopics: caseDayTopics,
    quiz: quiz,
    settings: settings
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
