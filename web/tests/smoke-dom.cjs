/*
 * DOM-Smoke-Test: laedt index.html samt Skripten in jsdom und rendert alle
 * Routen. Faengt Laufzeitfehler, fehlende Elemente und kaputte Navigation.
 *
 * Aufruf:
 *   npm i --no-save jsdom
 *   node web/tests/smoke-dom.cjs
 *
 * Ohne jsdom wird der Test uebersprungen (Exitcode 0).
 */
"use strict";

var path = require("path");
var fs = require("fs");

var jsdom;
try {
  jsdom = require("jsdom");
} catch (error) {
  console.log("jsdom nicht installiert - DOM-Smoke-Test uebersprungen.");
  process.exit(0);
}

var root = path.resolve(__dirname, "..", "..");
var webDir = path.resolve(__dirname, "..");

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

var html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
var errors = [];

var dom = new jsdom.JSDOM(html, {
  url: "https://example.org/web/index.html#/home",
  runScripts: "dangerously",
  resources: undefined,
  pretendToBeVisual: true,
  beforeParse: function (window) {
    window.matchMedia = function () {
      return {
        matches: false,
        media: "(prefers-color-scheme: dark)",
        addEventListener: function () {},
        removeEventListener: function () {},
        addListener: function () {},
        removeListener: function () {}
      };
    };
    window.IntersectionObserver = class {
      constructor(callback) { this.callback = callback; }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    window.scrollTo = function () {};
    window.HTMLElement.prototype.scrollIntoView = function () {};
    // fetch-Stub: Der Store bindet fetch beim Start, deshalb existiert die
    // Funktion von Anfang an; der Handler wird pro Testfall gesetzt.
    window.__fetchHandler = null;
    window.fetch = function () {
      if (window.__fetchHandler) return window.__fetchHandler.apply(this, arguments);
      return Promise.reject(new Error("kein Netz"));
    };
    window.addEventListener("error", function (event) {
      errors.push(event.error ? String(event.error.stack || event.error) : String(event.message));
    });
    window.addEventListener("unhandledrejection", function (event) {
      errors.push("unhandled rejection: " + String(event.reason));
    });
  }
});

var window = dom.window;
var document = window.document;

// Skripte in Reihenfolge der index.html laden.
var scripts = Array.prototype.slice
  .call(document.querySelectorAll("script[src]"))
  .map(function (node) { return node.getAttribute("src"); });

scripts.forEach(function (src) {
  var file = path.join(webDir, src);
  var code = fs.readFileSync(file, "utf8");
  try {
    window.eval(code + "\n//# sourceURL=" + src);
  } catch (error) {
    errors.push("Skript " + src + ": " + (error.stack || error));
  }
});

function flush(times) {
  var promise = Promise.resolve();
  for (var i = 0; i < (times || 8); i += 1) {
    promise = promise.then(function () {
      return new Promise(function (resolve) { setTimeout(resolve, 20); });
    });
  }
  return promise;
}

function mainText() {
  return (document.getElementById("main").textContent || "").replace(/\s+/g, " ").trim();
}

function setRoute(hash) {
  window.location.hash = hash;
  window.dispatchEvent(new window.HashChangeEvent("hashchange"));
}

(async function run() {
  await flush(4);

  ok(document.querySelectorAll("[data-icon] svg").length > 0, "Navigationssymbole eingesetzt");
  equal(document.documentElement.dataset.theme, "light", "Theme startet hell");

  // Heute
  ok(mainText().indexOf("Dein nächster Schritt") >= 0, "Startseite rendert Hero");
  ok(mainText().indexOf("Inhaltsstand 3") >= 0, "Inhaltsstand wird angezeigt");
  ok(mainText().indexOf("523") >= 0, "Kartenzahl sichtbar");

  // Themen
  setRoute("#/topics");
  await flush(6);
  var tileCount = document.querySelectorAll(".topic-tile").length;
  equal(tileCount, 42, "42 Thementafeln");
  ok(mainText().indexOf("Prüfungstag 1") >= 0, "Tagesgruppe sichtbar");

  // Suche in Themen (Suchindex asynchron)
  var searchInput = document.querySelector('input[type="search"]');
  searchInput.value = "Kommunikation";
  searchInput.dispatchEvent(new window.Event("input"));
  await flush(25);
  ok(document.querySelectorAll(".topic-tile").length < 42, "Suche filtert Thementafeln");
  ok(mainText().indexOf("Suchtreffer") >= 0, "Suchtreffer werden markiert");

  // Lernzettel
  setRoute("#/note/0/main");
  await flush(6);
  ok(mainText().indexOf("Altersgerechte") >= 0, "Lernzettel geladen");
  ok(document.querySelectorAll(".block-heading").length >= 3, "Ueberschriften gerendert");
  ok(document.querySelectorAll(".page-marker").length >= 1, "Seitenmarken gerendert");
  ok(mainText().indexOf("EXAMEN 2027") < 0, "Seitenkoepfe im aufbereiteten Text entfernt");
  ok(document.querySelectorAll(".citation").length >= 1, "Fundstellen-Chips vorhanden");
  ok(document.querySelectorAll(".toc a").length >= 3, "Inhaltsverzeichnis gefuellt");
  ok(mainText().indexOf("Keine Originalseiten im Inhaltsstand") >= 0, "ehrlicher Bild-Leerzustand");

  // Ansichtswechsel + Volltext + Suche im Lernzettel
  var viewButtons = Array.prototype.slice.call(document.querySelectorAll(".segmented button"));
  var imageButton = viewButtons.find(function (button) { return button.textContent.trim() === "Bild"; });
  imageButton.click();
  await flush(2);
  equal(document.querySelector(".reader").dataset.view, "image", "Bildansicht aktiviert");
  var textButton = viewButtons.find(function (button) { return button.textContent.trim() === "Text"; });
  textButton.click();
  await flush(2);
  equal(document.querySelector(".reader").dataset.view, "text", "Textansicht aktiviert");

  var noteSearch = Array.prototype.slice
    .call(document.querySelectorAll(".note-search input"))
    .pop();
  noteSearch.value = "Pflege";
  noteSearch.dispatchEvent(new window.Event("input"));
  await flush(15);
  ok(document.querySelectorAll("mark.hit").length > 0, "Suchtreffer im Lernzettel markiert");
  ok(document.querySelector(".note-search__count").textContent.length > 0, "Trefferzaehler gefuellt");

  // Karteikarten
  setRoute("#/cards");
  await flush(4);
  ok(mainText().indexOf("Prüfungstag 1") >= 0, "Karteikarten nach Tagen gruppiert");
  ok(document.querySelectorAll(".item").length > 5, "Themen mit Karten gelistet");

  // Kartensitzung
  setRoute("#/cards/session/0");
  await flush(4);
  ok(document.querySelector(".flashcard") !== null, "Lernkarte sichtbar");
  var frontText = document.querySelector(".flashcard__text").textContent;
  ok(frontText.length > 5, "Kartenvorderseite gefuellt");
  document.querySelector(".flashcard").click();
  await flush(2);
  ok(document.querySelector(".flashcard__text").textContent !== frontText, "Karte laesst sich umdrehen");
  ok(document.querySelector(".flashcard").classList.contains("flashcard--answer"), "Antwortstatus gesetzt");

  // Gelernte Karten
  setRoute("#/cards/learned");
  await flush(4);
  ok(mainText().indexOf("Gelernte Karten") >= 0, "Seite fuer gelernte Karten rendert");

  // Fallbeispiele
  setRoute("#/cases");
  await flush(4);
  ok(document.querySelectorAll("a.card").length >= 25, "Fallbeispiele gelistet");

  var firstCaseLink = document.querySelector('a[href^="#/case/"]');
  ok(firstCaseLink !== null, "Fall-Link vorhanden");
  if (firstCaseLink) {
    setRoute(firstCaseLink.getAttribute("href"));
    await flush(4);
    ok(document.querySelectorAll("details").length >= 1, "Aufgaben mit Musterloesung rendern");
  }

  setRoute("#/cases/day/1");
  await flush(4);
  ok(mainText().indexOf("Themen dieses Prüfungstags") >= 0, "Tages-Themen rendern");

  // Quiz ohne veroeffentlichte Fragen
  setRoute("#/quiz");
  await flush(4);
  ok(mainText().indexOf("Quiz") >= 0, "Quizseite rendert");

  // Einstellungen
  setRoute("#/settings");
  await flush(4);
  ok(mainText().indexOf("Lerninhalte") >= 0, "Einstellungen rendern");
  ok(mainText().indexOf("Inhaltsstand 3") >= 0, "Inhaltsstand in Einstellungen");

  // Update-Ablauf: Serverstand mit hoeherer Revision wird uebernommen
  var updatedCatalog = JSON.parse(JSON.stringify(window.PE_BUNDLED_RAW));
  updatedCatalog.revision = 4;
  updatedCatalog.cards[0].back += " Aktualisierter Inhalt.";
  window.__fetchHandler = function () {
    return Promise.resolve({
      status: 200,
      headers: { get: function () { return null; } },
      text: function () { return Promise.resolve(JSON.stringify(updatedCatalog)); }
    });
  };
  setRoute("#/settings");
  await flush(4);
  var checkButton = Array.prototype.slice
    .call(document.querySelectorAll("button"))
    .find(function (button) { return button.textContent.trim() === "Jetzt auf Updates prüfen"; });
  ok(Boolean(checkButton), "Update-Schaltflaeche vorhanden");
  if (checkButton) {
    checkButton.click();
    await flush(20);
    ok(
      mainText().indexOf("Neue Inhalte wurden heruntergeladen") >= 0 ||
        (document.getElementById("toast").textContent || "").indexOf("Neue Lerninhalte geladen") >= 0,
      "Update wird gemeldet"
    );
    ok(
      (document.getElementById("content-status").textContent || "").indexOf("Inhaltsstand 4") >= 0,
      "Inhaltsstand wechselt auf 4"
    );
    ok(
      Boolean(window.localStorage.getItem("pflegeexamens.published-learning.v1")),
      "neuer Stand wird gespeichert"
    );
  }

  // Ungueltiger Serverstand darf den lokalen Stand nicht ersetzen
  var brokenCatalog = JSON.parse(JSON.stringify(updatedCatalog));
  brokenCatalog.revision = 5;
  brokenCatalog.cards.splice(0, 1);
  window.__fetchHandler = function () {
    return Promise.resolve({
      status: 200,
      headers: { get: function () { return null; } },
      text: function () { return Promise.resolve(JSON.stringify(brokenCatalog)); }
    });
  };
  var secondCheck = Array.prototype.slice
    .call(document.querySelectorAll("button"))
    .find(function (button) { return button.textContent.trim() === "Jetzt auf Updates prüfen"; });
  if (secondCheck) {
    secondCheck.click();
    await flush(20);
    ok(mainText().indexOf("ungültig") >= 0, "unvollstaendiger Stand wird abgelehnt");
    ok(
      (document.getElementById("content-status").textContent || "").indexOf("Inhaltsstand 4") >= 0,
      "Inhaltsstand bleibt bei 4"
    );
  }

  // Unbekannte Route
  setRoute("#/gibtsnicht");
  await flush(2);
  ok(mainText().indexOf("Seite nicht gefunden") >= 0, "404-Ansicht rendert");

  // Zurueck zur Startseite
  setRoute("#/home");
  await flush(2);
  ok(mainText().indexOf("Dein nächster Schritt") >= 0, "Rueckkehr zur Startseite");

  equal(errors.length, 0, "keine Laufzeitfehler: " + errors.slice(0, 3).join(" | "));

  console.log((checks - failures) + " / " + checks + " DOM-Pruefungen bestanden");
  if (failures) {
    console.error(failures + " Fehler");
    process.exitCode = 1;
  }
  window.close();
})();
