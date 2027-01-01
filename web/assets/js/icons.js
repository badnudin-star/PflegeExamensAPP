/* Inline-SVG-Icons (Stroke, 24x24) - keine externen Abhaengigkeiten. */
(function (root) {
  "use strict";
  var PATHS = {
    home: '<path d="M3 10.6 12 3l9 7.6V20a1 1 0 0 1-1 1h-5.2v-6.4H9.2V21H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 19.4A2.4 2.4 0 0 1 6.4 17H20"/><path d="M6.4 2H20v20H6.4A2.4 2.4 0 0 1 4 19.6V4.4A2.4 2.4 0 0 1 6.4 2z"/>',
    cards: '<rect x="3" y="7" width="13" height="14" rx="2.4"/><path d="M8 4h10a2 2 0 0 1 2 2v11"/>',
    cases: '<rect x="3" y="6.5" width="18" height="14" rx="2.4"/><path d="M9 6.5V4.6A1.6 1.6 0 0 1 10.6 3h2.8A1.6 1.6 0 0 1 15 4.6v1.9"/><path d="M8 12.5h8M8 16.5h5"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.2a2.7 2.7 0 1 1 3.7 2.6c-.7.3-.9.8-.9 1.6"/><path d="M12 17.2h.01"/>',
    settings: '<circle cx="12" cy="12" r="3.1"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    "arrow-left": '<path d="M19 12H5"/><path d="m11.5 5.5-6 6.5 6 6.5"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m12.5 5.5 6 6.5-6 6.5"/>',
    "chevron-left": '<path d="m14.5 5-7 7 7 7"/>',
    "chevron-right": '<path d="m9.5 5 7 7-7 7"/>',
    "chevron-down": '<path d="m5 9.5 7 7 7-7"/>',
    "chevron-up": '<path d="m5 14.5 7-7 7 7"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4 5.2 18.8"/>',
    moon: '<path d="M20.5 14.8A8.6 8.6 0 0 1 9.2 3.5 8.8 8.8 0 1 0 20.5 14.8z"/>',
    monitor: '<rect x="3" y="4" width="18" height="12.5" rx="2.2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
    type: '<path d="M4 6.5V4.5h16v2M12 4.5v15M8.5 19.5h7"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="2.4"/><circle cx="8.7" cy="10" r="1.7"/><path d="m4 17.5 5.2-5 4.3 4.2 2.7-2.5 3.8 3.6"/>',
    "zoom-in": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6M11 8.2v5.6M8.2 11h5.6"/>',
    "zoom-out": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6M8.2 11h5.6"/>',
    rotate: '<path d="M20.5 11.5a8.5 8.5 0 1 0-2.6 6.2"/><path d="M20.5 5v6.5H14"/>',
    expand: '<path d="M9 3.5H4.5V8M15 3.5h4.5V8M15 20.5h4.5V16M9 20.5H4.5V16"/>',
    minimize: '<path d="M4.5 8H9V3.5M19.5 8H15V3.5M19.5 16H15v4.5M4.5 16H9v4.5"/>',
    print: '<path d="M6.5 9.5V4h11v5.5"/><rect x="3" y="9.5" width="18" height="7" rx="2"/><path d="M6.5 14.5h11V21h-11z"/>',
    refresh: '<path d="M20.5 12a8.5 8.5 0 1 1-2.7-6.2"/><path d="M20.5 3.5V10H14"/>',
    download: '<path d="M12 3.5v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 19.5h15"/>',
    list: '<path d="M8 6.5h12M8 12h12M8 17.5h12"/><circle cx="4" cy="6.5" r="1.1"/><circle cx="4" cy="12" r="1.1"/><circle cx="4" cy="17.5" r="1.1"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7.5A1.5 1.5 0 0 1 5 6h4.5"/>',
    columns: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M12 4.5v15"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.4 3.2M6.3 7.8A16.6 16.6 0 0 0 2.5 12S6 18 12 18a9.6 9.6 0 0 0 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    shuffle: '<path d="M16 3.5 20 7l-4 3.5M16 13.5 20 17l-4 3.5"/><path d="M4 7h4.5c4 0 5.5 10 9.5 10H20"/><path d="M4 17h4.5c1.4 0 2.5-1.2 3.4-2.8"/>',
    undo: '<path d="M3.5 8.5h9a5.5 5.5 0 0 1 0 11H7"/><path d="M7 4.5 3.5 8.5 7 12.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
    alert: '<path d="M12 3.5 21 20H3z"/><path d="M12 9.5v4.5M12 17h.01"/>',
    sparkles: '<path d="M12 3.5l1.6 4.4 4.4 1.6-4.4 1.6L12 15.5l-1.6-4.4L6 9.5l4.4-1.6z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    "book-open": '<path d="M12 6.5C10.5 5 8.2 4.2 4 4.2v14.6c4.2 0 6.5.8 8 2.3 1.5-1.5 3.8-2.3 8-2.3V4.2c-4.2 0-6.5.8-8 2.3z"/><path d="M12 6.5v14.6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2.2"/><path d="M8 3v4M16 3v4M3.5 10.5h17"/>',
    layers: '<path d="m12 3.5 8.5 4.5L12 12.5 3.5 8z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/><path d="m3.5 16.5 8.5 4.5 8.5-4.5"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    shield: '<path d="M12 3.5 19.5 6v6c0 4.3-3 7.5-7.5 9-4.5-1.5-7.5-4.7-7.5-9V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.4l3.4 2"/>',
    "file-text": '<path d="M13.5 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5z"/><path d="M13.5 3.5v5h5M9 13h6M9 16.5h4"/>',
    "map-pin": '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    circle: '<circle cx="12" cy="12" r="9"/>'
  };

  function svg(name, size, extraClass) {
    var path = PATHS[name] || PATHS.circle;
    var el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    el.setAttribute("viewBox", "0 0 24 24");
    el.setAttribute("width", String(size || 20));
    el.setAttribute("height", String(size || 20));
    el.setAttribute("fill", "none");
    el.setAttribute("stroke", "currentColor");
    el.setAttribute("stroke-width", "1.7");
    el.setAttribute("stroke-linecap", "round");
    el.setAttribute("stroke-linejoin", "round");
    el.setAttribute("aria-hidden", "true");
    if (extraClass) el.setAttribute("class", extraClass);
    el.innerHTML = path;
    return el;
  }

  root.PE = root.PE || {};
  root.PE.icons = { has: function (name) { return Boolean(PATHS[name]); }, svg: svg };
})(typeof globalThis !== "undefined" ? globalThis : this);
