/*
 * DOM-Smoke-Test fuer den Quizablauf: Antwort, Rueckmeldung, Ergebnis,
 * Wiederholung falscher Antworten und Neustart mit Speicherung.
 *
 * Der mitgelieferte Katalog enthaelt keine Quizfragen. Deshalb werden vor dem
 * Start zwei synthetische Fragen fuer den heutigen Berliner Tag eingespeist.
 *
 * Aufruf:
 *   npm i --no-save jsdom
 *   node web/tests/smoke-quiz-dom.cjs
 */
"use strict";

var path = require("path");
var fs = require("fs");

var jsdom;
try {
  jsdom = require("jsdom");
} catch (error) {
  console.log("jsdom nicht installiert - Quiz-DOM-Test uebersprungen.");
  process.exit(0);
}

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

var dom = new jsdom.JSDOM(fs.readFileSync(path.join(webDir, "index.html"), "utf8"), {
  url: "https://example.org/web/index.html#/quiz",
  runScripts: "dangerously",
  pretendToBeVisual: true,
  beforeParse: function (window) {
    window.matchMedia = function () {
      return {
        matches: false,
        addEventListener: function () {},
        removeEventListener: function () {},
        addListener: function () {},
        removeListener: function () {}
      };
    };
    window.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    window.scrollTo = function () {};
    window.HTMLElement.prototype.scrollIntoView = function () {};
  }
});

var window = dom.window;
var document = window.document;
var errors = [];
window.addEventListener("error", function (event) {
  errors.push(String((event.error && event.error.stack) || event.message));
});

var scripts = Array.prototype.slice
  .call(document.querySelectorAll("script[src]"))
  .map(function (node) { return node.getAttribute("src"); });

scripts.forEach(function (src) {
  window.eval(fs.readFileSync(path.join(webDir, src), "utf8"));
  if (src === "assets/js/data-bundled.js") {
    var today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
    window.PE_BUNDLED_RAW.quizzes.push(
      {
        id: "quiz-a",
        published: today,
        topic: window.PE_BUNDLED_RAW.notes[0].topic,
        question: "Welche Aussage zur Kommunikation stimmt?",
        options: ["Nur Worte zählen", "Auch nonverbal", "Nur Mimik", "Nur Schrift"],
        correctIndex: 1,
        explanation: "Nonverbale Signale sind Teil jeder Nachricht.",
        sources: ["Pflege 251"]
      },
      {
        id: "quiz-b",
        published: today,
        topic: window.PE_BUNDLED_RAW.notes[0].topic,
        question: "Was gehört zur nonverbalen Kommunikation?",
        options: ["Mimik", "Syntax", "Orthografie", "Silbenzahl"],
        correctIndex: 0,
        explanation: "Mimik ist ein nonverbaler Kanal.",
        sources: ["Pflege 253"]
      }
    );
  }
});

function wait(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function text() {
  return (document.getElementById("main").textContent || "").replace(/\s+/g, " ");
}

function findButton(pattern) {
  return Array.prototype.slice
    .call(document.querySelectorAll("button"))
    .find(function (button) { return pattern.test(button.textContent); });
}

(async function run() {
  await wait(600);
  ok(text().indexOf("Welche Aussage zur Kommunikation stimmt?") >= 0, "Quizfrage wird gerendert");

  var options = Array.prototype.slice.call(document.querySelectorAll(".option"));
  ok(options.length === 4, "vier Antwortoptionen");
  options[0].click();
  await wait(200);
  ok(text().indexOf("Nicht richtig") >= 0, "falsche Antwort wird erkannt");
  ok(text().indexOf("Pflege 251") >= 0, "Quelle wird angezeigt");
  ok(Boolean(window.localStorage.getItem("pflegeexamens.quiz.v1")), "Antwort wird lokal gespeichert");

  findButton(/Nächste Frage/).click();
  await wait(200);
  ok(text().indexOf("Was gehört zur nonverbalen Kommunikation?") >= 0, "zweite Frage erscheint");
  Array.prototype.slice.call(document.querySelectorAll(".option"))[0].click();
  await wait(200);
  findButton(/Ergebnis ansehen/).click();
  await wait(250);
  ok(text().indexOf("1 von 2 richtig") >= 0, "Ergebnis zählt richtige Antworten");
  ok(text().indexOf("50 %") >= 0, "Prozentwert wird angezeigt");

  findButton(/Falsche Antworten ansehen/).click();
  await wait(250);
  ok(text().indexOf("Wiederholung 1 / 1") >= 0, "Wiederholung zeigt nur falsche Antworten");
  ok(text().indexOf("Deine Antwort war nicht richtig") >= 0, "Wiederholung erklärt die Antwort");
  ok(Boolean(document.querySelector('a[href^="#/note/"]')), "Lernzettel-Link in der Wiederholung");

  findButton(/Zur Ergebnisübersicht/).click();
  await wait(200);
  findButton(/Neu beginnen/).click();
  await wait(200);
  var confirmButton = Array.prototype.slice
    .call(document.querySelectorAll(".dialog button"))
    .find(function (button) { return /Neu beginnen/.test(button.textContent); });
  ok(Boolean(confirmButton), "Neustart verlangt eine Bestätigung");
  if (confirmButton) confirmButton.click();
  await wait(250);
  ok(text().indexOf("Welche Aussage zur Kommunikation stimmt?") >= 0, "Neustart beginnt bei Frage 1");

  ok(errors.length === 0, "keine Laufzeitfehler: " + errors.slice(0, 2).join(" | "));

  console.log((checks - failures) + " / " + checks + " Quiz-Pruefungen bestanden");
  if (failures) {
    console.error(failures + " Fehler");
    process.exitCode = 1;
  }
  window.close();
})();
