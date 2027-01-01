/* DOM-, Routing- und Anzeigehelfer. Bewusst ohne Framework und ohne CDN. */
(function (root) {
  "use strict";
  var icons = root.PE.icons;

  // ------------------------------------------------------------------ DOM-Helfer

  function append(parent, child) {
    if (child == null || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (item) { append(parent, item); });
      return;
    }
    if (child instanceof Node) {
      parent.appendChild(child);
      return;
    }
    parent.appendChild(document.createTextNode(String(child)));
  }

  /**
   * h("div", {class: "card", on: {click: fn}}, [kinder])
   * Erlaubt: class, dataset, style (Objekt), attrs, html, text, on.
   */
  function h(tag, props, children) {
    var element = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (key) {
        var value = props[key];
        if (value == null || value === false) return;
        if (key === "class") element.className = value;
        else if (key === "dataset") Object.assign(element.dataset, value);
        else if (key === "style" && typeof value === "object") Object.assign(element.style, value);
        else if (key === "attrs") {
          Object.keys(value).forEach(function (name) {
            if (value[name] != null && value[name] !== false) {
              element.setAttribute(name, value[name] === true ? "" : String(value[name]));
            }
          });
        } else if (key === "on") {
          Object.keys(value).forEach(function (event) {
            element.addEventListener(event, value[event]);
          });
        } else if (key === "html") {
          element.innerHTML = value;
        } else if (key === "text") {
          element.textContent = value;
        } else if (key in element && key !== "list" && key !== "type") {
          try { element[key] = value; } catch (error) { element.setAttribute(key, value); }
        } else {
          element.setAttribute(key, value);
        }
      });
    }
    append(element, children);
    return element;
  }

  function icon(name, size, className) {
    return icons.svg(name, size || 20, className);
  }

  function button(label, options) {
    options = options || {};
    var content = [];
    if (options.icon) content.push(icon(options.icon, options.iconSize || 18));
    if (label) content.push(h("span", { text: label }));
    var attrs = {};
    if (options.attrs) Object.assign(attrs, options.attrs);
    if (options.title) attrs.title = options.title;
    if (options.ariaLabel) attrs["aria-label"] = options.ariaLabel;
    var el = h(
      "button",
      {
        class: "btn" + (options.variant ? " btn--" + options.variant : "") + (options.class ? " " + options.class : ""),
        attrs: attrs,
        on: options.on ? { click: options.on } : undefined,
        type: options.type || "button"
      },
      content
    );
    if (options.disabled) el.disabled = true;
    return el;
  }

  function link(label, href, options) {
    options = options || {};
    var content = [];
    if (options.icon) content.push(icon(options.icon, options.iconSize || 18));
    if (label) content.push(h("span", { text: label }));
    return h(
      "a",
      { class: "btn" + (options.variant ? " btn--" + options.variant : "") + (options.class ? " " + options.class : ""), href: href },
      content
    );
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var args = arguments;
      var context = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(context, args); }, wait);
    };
  }

  // ------------------------------------------------------------------ Datum/Zeit

  var dateFormat = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Berlin"
  });
  var shortDateFormat = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin"
  });
  var timeFormat = new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin"
  });

  function berlinDay(date) {
    var parts = new Intl.DateTimeFormat("en-CA", {
      year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Berlin"
    }).formatToParts(date || new Date());
    var map = {};
    parts.forEach(function (part) { map[part.type] = part.value; });
    return map.year + "-" + map.month + "-" + map.day;
  }

  function formatDate(iso) {
    if (!iso) return "";
    var parsed = new Date(iso + "T12:00:00Z");
    if (isNaN(parsed.getTime())) return iso;
    return dateFormat.format(parsed);
  }

  function formatShort(iso) {
    if (!iso) return "";
    var parsed = new Date(iso + "T12:00:00Z");
    if (isNaN(parsed.getTime())) return iso;
    return shortDateFormat.format(parsed);
  }

  function formatTimestamp(ms) {
    if (!ms) return "noch nie";
    var date = new Date(ms);
    var today = berlinDay();
    if (berlinDay(date) === today) return "heute, " + timeFormat.format(date) + " Uhr";
    return shortDateFormat.format(date) + ", " + timeFormat.format(date) + " Uhr";
  }

  /** Minuten bis zum naechsten Pruefungstag (nur eine grobe Orientierung). */
  function greeting() {
    var hour = Number(
      new Intl.DateTimeFormat("de-DE", { hour: "2-digit", hour12: false, timeZone: "Europe/Berlin" }).format(new Date())
    );
    if (hour < 11) return "Guten Morgen";
    if (hour < 18) return "Guten Tag";
    return "Guten Abend";
  }

  // --------------------------------------------------------------------- Toasts

  var toastTimer = null;
  function toast(message, options) {
    options = options || {};
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-visible");
    }, options.duration || 3200);
  }

  // -------------------------------------------------------------------- Dialoge

  function openDialog(options) {
    return new Promise(function (resolve) {
      var backdrop = h("div", { class: "dialog-backdrop", attrs: { role: "presentation" } });
      var actions = options.actions || [{ id: "close", label: "Schließen", variant: "primary" }];
      var dialog = h(
        "div",
        {
          class: "dialog",
          attrs: { role: "dialog", "aria-modal": "true", "aria-label": options.title || "Dialog" }
        },
        [
          options.title ? h("h2", { text: options.title }) : null,
          options.body || null,
          h(
            "div",
            { class: "dialog__actions" },
            actions.map(function (action) {
              return button(action.label, {
                variant: action.variant,
                class: action.variant ? "" : "btn--ghost",
                on: function () {
                  close(action.id);
                }
              });
            })
          )
        ]
      );
      function close(result) {
        document.removeEventListener("keydown", onKey);
        backdrop.remove();
        resolve(result);
      }
      function onKey(event) {
        if (event.key === "Escape") close("dismiss");
      }
      backdrop.appendChild(dialog);
      backdrop.addEventListener("click", function (event) {
        if (event.target === backdrop) close("dismiss");
      });
      document.addEventListener("keydown", onKey);
      document.body.appendChild(backdrop);
      var focusable = dialog.querySelector("button");
      if (focusable) focusable.focus();
    });
  }

  function confirmDialog(options) {
    return openDialog({
      title: options.title,
      body: h("p", { text: options.message }),
      actions: [
        { id: "cancel", label: options.cancelLabel || "Abbrechen" },
        {
          id: "confirm",
          label: options.confirmLabel || "Bestätigen",
          variant: options.danger ? "danger" : "primary"
        }
      ]
    }).then(function (result) {
      return result === "confirm";
    });
  }

  // -------------------------------------------------------------- Zoom & Pan

  /**
   * Pinch-/Maus-Zoom und Verschieben fuer Bilder (Originalseiten).
   * Gibt Steuerfunktionen zurueck; funktioniert fuer Aside-Viewer und Lightbox.
   */
  function attachZoomPan(stage, canvas, options) {
    options = options || {};
    var min = options.min || 1;
    var max = options.max || 5;
    var scale = 1;
    var x = 0;
    var y = 0;
    var pointers = new Map();
    var lastDistance = 0;
    var dragging = false;
    var origin = null;

    function apply() {
      canvas.style.transform =
        "translate3d(" + x + "px," + y + "px,0) scale(" + scale + ")";
      if (options.onChange) options.onChange(scale);
    }

    function clampTranslation() {
      var rect = stage.getBoundingClientRect();
      var limitX = (rect.width * (scale - 1)) / 2 + rect.width * 0.25;
      var limitY = (rect.height * (scale - 1)) / 2 + rect.height * 0.25;
      x = Math.max(-limitX, Math.min(limitX, x));
      y = Math.max(-limitY, Math.min(limitY, y));
    }

    function setScale(next, clientX, clientY) {
      var clamped = Math.max(min, Math.min(max, next));
      if (clamped === scale) return;
      if (clientX != null && scale > 0) {
        var rect = stage.getBoundingClientRect();
        var cx = clientX - rect.left - rect.width / 2;
        var cy = clientY - rect.top - rect.height / 2;
        var ratio = clamped / scale;
        x = cx - (cx - x) * ratio;
        y = cy - (cy - y) * ratio;
      }
      scale = clamped;
      if (scale <= 1.001) {
        x = 0;
        y = 0;
      }
      clampTranslation();
      apply();
    }

    function reset() {
      scale = 1;
      x = 0;
      y = 0;
      apply();
    }

    stage.addEventListener(
      "wheel",
      function (event) {
        // Nur mit Strg/Cmd zoomen - sonst bleibt das Mausrad fuer den Text.
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        setScale(scale * (event.deltaY < 0 ? 1.12 : 1 / 1.12), event.clientX, event.clientY);
      },
      { passive: false }
    );

    stage.addEventListener("pointerdown", function (event) {
      stage.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) {
        dragging = true;
        origin = { x: event.clientX - x, y: event.clientY - y };
        stage.classList.add("is-panning");
      } else if (pointers.size === 2) {
        var points = Array.from(pointers.values());
        lastDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      }
    });

    stage.addEventListener("pointermove", function (event) {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1 && dragging && scale > 1) {
        x = event.clientX - origin.x;
        y = event.clientY - origin.y;
        clampTranslation();
        apply();
      } else if (pointers.size === 2) {
        var points = Array.from(pointers.values());
        var distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        if (lastDistance > 0) {
          setScale(scale * (distance / lastDistance), (points[0].x + points[1].x) / 2, (points[0].y + points[1].y) / 2);
        }
        lastDistance = distance;
      }
    });

    function endPointer(event) {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) lastDistance = 0;
      if (pointers.size === 0) {
        dragging = false;
        stage.classList.remove("is-panning");
      }
    }
    stage.addEventListener("pointerup", endPointer);
    stage.addEventListener("pointercancel", endPointer);
    stage.addEventListener("pointerleave", endPointer);
    stage.addEventListener("dblclick", function (event) {
      event.preventDefault();
      if (scale > 1) reset();
      else setScale(2.2, event.clientX, event.clientY);
    });

    apply();
    return {
      zoomIn: function () { setScale(scale * 1.28); },
      zoomOut: function () { setScale(scale / 1.28); },
      reset: reset,
      setScale: function (value) { setScale(value); },
      getScale: function () { return scale; }
    };
  }

  // ------------------------------------------------------------------ Lightbox

  function openLightbox(images, startIndex, title) {
    var index = Math.max(0, Math.min(images.length - 1, startIndex || 0));
    var rotation = 0;
    var stage = h("div", { class: "lightbox__stage" });
    var canvas = h("div", { class: "viewer__canvas" });
    var img = h("img", { attrs: { alt: images[index].alt || images[index].caption || "Originalseite" } });
    canvas.appendChild(img);
    stage.appendChild(canvas);
    var counter = h("span", { class: "small", text: "" });
    var caption = h("p", { class: "small", style: { color: "rgba(255,255,255,.8)", textAlign: "center", margin: 0 } });
    var zoom = attachZoomPan(stage, canvas, { min: 0.6, max: 6 });

    var overlay = h("div", { class: "lightbox", attrs: { role: "dialog", "aria-modal": "true", "aria-label": title || "Bildansicht" } }, [
      h("div", { class: "lightbox__bar" }, [
        h("strong", { text: title || "Bildansicht", style: { fontSize: "14px" } }),
        h("span", { class: "viewer__spacer" }),
        counter,
        button(null, { icon: "minimize", variant: "sm", ariaLabel: "Schließen", title: "Schließen (Esc)", on: close })
      ]),
      stage,
      h("div", { class: "lightbox__foot" }, [
        button(null, { icon: "chevron-left", ariaLabel: "Vorherige Seite", on: function () { show(index - 1); } }),
        button(null, { icon: "zoom-out", ariaLabel: "Verkleinern", on: zoom.zoomOut }),
        button(null, { icon: "zoom-in", ariaLabel: "Vergrößern", on: zoom.zoomIn }),
        button("Zurücksetzen", { variant: "sm", on: zoom.reset }),
        button(null, { icon: "rotate", ariaLabel: "Drehen", on: function () { rotation = (rotation + 90) % 360; applyRotation(); } }),
        button(null, { icon: "chevron-right", ariaLabel: "Nächste Seite", on: function () { show(index + 1); } })
      ])
    ]);
    overlay.querySelector(".lightbox__foot").prepend(caption);

    function applyRotation() {
      img.style.transform = "rotate(" + rotation + "deg)";
      img.style.maxWidth = rotation % 180 === 90 ? "70vh" : "92vw";
      img.style.maxHeight = rotation % 180 === 90 ? "90vw" : "74vh";
    }

    function show(next) {
      if (next < 0 || next >= images.length) return;
      index = next;
      img.src = images[index].src || images[index].image;
      img.alt = images[index].alt || images[index].caption || "Originalseite";
      caption.textContent = images[index].caption || "";
      counter.textContent = images.length > 1 ? index + 1 + " / " + images.length : "";
      rotation = 0;
      applyRotation();
      zoom.reset();
    }

    function close() {
      document.removeEventListener("keydown", onKey);
      overlay.remove();
    }

    function onKey(event) {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") show(index + 1);
      else if (event.key === "ArrowLeft") show(index - 1);
      else if (event.key === "+" || event.key === "=") zoom.zoomIn();
      else if (event.key === "-") zoom.zoomOut();
      else if (event.key === "0") zoom.reset();
    }

    document.addEventListener("keydown", onKey);
    document.body.appendChild(overlay);
    show(index);
    applyRotation();
  }

  // ------------------------------------------------------------------- Routing

  function navigate(path) {
    if (location.hash === "#" + path) {
      window.dispatchEvent(new Event("hashchange"));
    } else {
      location.hash = path;
    }
  }

  function parseHash() {
    var raw = location.hash.replace(/^#/, "");
    if (!raw) return { path: "/home", query: new URLSearchParams() };
    var split = raw.split("?");
    return {
      path: split[0].startsWith("/") ? split[0] : "/" + split[0],
      query: new URLSearchParams(split[1] || "")
    };
  }

  function matchRoute(pattern, path) {
    var patternParts = pattern.split("/").filter(Boolean);
    var pathParts = path.split("/").filter(Boolean);
    if (patternParts.length !== pathParts.length) return null;
    var params = {};
    for (var i = 0; i < patternParts.length; i += 1) {
      var part = patternParts[i];
      if (part.startsWith(":")) params[part.slice(1)] = decodeURIComponent(pathParts[i]);
      else if (part !== pathParts[i]) return null;
    }
    return params;
  }

  // --------------------------------------------------------------------- Theme

  function applyTheme(preference) {
    var dark =
      preference === "dark" ||
      (preference === "system" &&
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0f1515" : "#f6fafa");
    return dark;
  }

  function watchSystemTheme(preference, onChange) {
    if (!window.matchMedia) return function () {};
    var media = window.matchMedia("(prefers-color-scheme: dark)");
    var handler = function () {
      if (preference() === "system") {
        applyTheme("system");
        if (onChange) onChange();
      }
    };
    if (media.addEventListener) media.addEventListener("change", handler);
    else if (media.addListener) media.addListener(handler);
    return function () {
      if (media.removeEventListener) media.removeEventListener("change", handler);
      else if (media.removeListener) media.removeListener(handler);
    };
  }

  root.PE = root.PE || {};
  root.PE.ui = {
    h: h,
    icon: icon,
    button: button,
    link: link,
    clear: clear,
    debounce: debounce,
    toast: toast,
    openDialog: openDialog,
    confirm: confirmDialog,
    attachZoomPan: attachZoomPan,
    openLightbox: openLightbox,
    navigate: navigate,
    parseHash: parseHash,
    matchRoute: matchRoute,
    berlinDay: berlinDay,
    formatDate: formatDate,
    formatShort: formatShort,
    formatTimestamp: formatTimestamp,
    greeting: greeting,
    applyTheme: applyTheme,
    watchSystemTheme: watchSystemTheme
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
