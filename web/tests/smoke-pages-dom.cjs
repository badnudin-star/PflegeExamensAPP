/*
 * DOM-Smoke-Test der Bildansicht: Originalseiten, Thumbnails, Vollbild und
 * Prüfsummenabgleich (eine Seite mit falschem Digest darf nicht erscheinen).
 *
 * Aufruf:
 *   npm i --no-save jsdom
 *   node web/tests/smoke-pages-dom.cjs
 */
"use strict";

var path = require("path");
var fs = require("fs");
var util = require("util");
var webcrypto = require("crypto").webcrypto;

var jsdom;
try {
  jsdom = require("jsdom");
} catch (error) {
  console.log("jsdom nicht installiert - Seiten-DOM-Test uebersprungen.");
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
  url: "https://example.org/web/index.html#/note/0/main",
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
    window.TextEncoder = util.TextEncoder;
    window.TextDecoder = util.TextDecoder;
    try {
      Object.defineProperty(window, "crypto", { value: webcrypto, configurable: true });
    } catch (error) {
      /* jsdom-Crypto bleibt erhalten */
    }
  }
});

var window = dom.window;
var document = window.document;
var errors = [];
window.addEventListener("error", function (event) {
  errors.push(String((event.error && event.error.stack) || event.message));
});

var pixel =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
var note;

Array.prototype.slice
  .call(document.querySelectorAll("script[src]"))
  .map(function (node) { return node.getAttribute("src"); })
  .forEach(function (src) {
    window.eval(fs.readFileSync(path.join(webDir, src), "utf8"));
    if (src === "assets/js/data-bundled.js") {
      note = window.PE_BUNDLED_RAW.notes[0];
      note.pages = [
        { page: 1, image: pixel, caption: "Definition", afterBlock: 0, headings: [{ text: "Grundlagen" }] },
        { page: 2, image: pixel, caption: "Veraltete Seite", afterBlock: 3, digest: "deadbeef" }
      ];
      note.images = [{ src: pixel, alt: "Testabbildung", caption: "Beispiel", afterBlock: 2 }];
      note.pdfUrl = "https://example.org/lernzettel/test.pdf";
    }
  });

function sha256Hex(text) {
  return webcrypto.subtle
    .digest("SHA-256", new util.TextEncoder().encode(text))
    .then(function (buffer) { return Buffer.from(buffer).toString("hex"); });
}

function wait(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

(async function run() {
  // Passende Pruefsumme fuer Seite 1 hinterlegen; Seite 2 bleibt absichtlich falsch.
  note.pages[0].digest = await sha256Hex(note.detailed);
  if (window.location.hash !== "#/note/0/main") window.location.hash = "#/note/0/main";
  window.dispatchEvent(new window.Event("hashchange"));
  await wait(900);

  var main = document.getElementById("main");
  var text = main.textContent.replace(/\s+/g, " ");

  ok(Boolean(main.querySelector(".viewer__stage img")), "Bildansicht zeigt eine Originalseite");
  ok(main.querySelectorAll(".viewer__thumb").length === 1, "nur die geprüfte Seite erscheint");
  ok((main.querySelector(".viewer__foot .small").textContent || "").indexOf("1 / 1") >= 0, "Seitenzähler stimmt");
  ok(text.indexOf("Veraltete Seite") < 0, "Seite mit falschem Digest fehlt");
  ok(text.indexOf("passt nicht zur angezeigten Textfassung") >= 0, "Hinweis auf verworfene Seite");
  ok(main.querySelectorAll(".inline-page").length === 1, "nur geprüfte Seite im Textfluss");
  ok(main.querySelectorAll(".note-figure img").length === 1, "Abbildung im Textfluss");

  var fullscreen = Array.prototype.slice
    .call(main.querySelectorAll("button"))
    .find(function (button) { return button.getAttribute("aria-label") === "Vollbild"; });
  ok(Boolean(fullscreen), "Vollbild-Schaltfläche vorhanden");
  if (fullscreen) {
    fullscreen.click();
    await wait(120);
    ok(Boolean(document.querySelector(".lightbox")), "Lightbox öffnet sich");
    ok(Boolean(document.querySelector(".lightbox img")), "Lightbox zeigt das Bild");
    var close = document.querySelector('.lightbox [aria-label="Schließen"]');
    if (close) close.click();
    await wait(80);
    ok(!document.querySelector(".lightbox"), "Lightbox schließt sich");
  }

  ok(errors.length === 0, "keine Laufzeitfehler: " + errors.slice(0, 2).join(" | "));

  console.log((checks - failures) + " / " + checks + " Seiten-Pruefungen bestanden");
  if (failures) {
    console.error(failures + " Fehler");
    process.exitCode = 1;
  }
  window.close();
})();
