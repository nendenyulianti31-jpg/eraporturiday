/*
 * Runs synchronously in <head> so the palette is correct before first paint.
 * Without a stored preference the operating system preference is used.
 */
(function () {
  "use strict";

  var COOKIE = "rz_theme";
  var SIAKAD_THEME_KEY = "siakad-theme";
  var PALETTE_COOKIE = "rz_palette";
  var PALETTES = ["solar-sage", "terracotta", "warm-amber", "plum-slate", "nordic-blue", "monochrome"];
  var SIDEBAR_COOKIE = "rz_sidebar_theme";
  var SIDEBAR_THEMES = ["mint", "ink", "teal", "graphite", "ruby", "blue"];
  var PATTERN_COOKIE = "rz_sidebar_pattern";
  var SIDEBAR_PATTERNS = ["none", "mesh", "grid", "waves", "orbit"];
  var RAIL_LABELS_COOKIE = "rz_rail_labels";
  var RAIL_LABELS_MODES = ["icons", "labels"];
  var root = document.documentElement;

  function cookieValue(name) {
    var parts = document.cookie ? document.cookie.split("; ") : [];
    for (var i = 0; i < parts.length; i++) {
      var pair = parts[i].split("=");
      if (pair[0] === name) return decodeURIComponent(pair.slice(1).join("="));
    }
    return "";
  }

  function systemPreference() {
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  var stored = "";
  try { stored = window.localStorage.getItem(SIAKAD_THEME_KEY) || ""; } catch (e) {}
  if (stored !== "dark" && stored !== "light") stored = cookieValue(COOKIE);
  var theme = stored === "dark" || stored === "light" ? stored : systemPreference();

  // Bootstrap 5 reads data-bs-theme; data-theme stays for app.css tokens.
  function apply(value) {
    root.setAttribute("data-theme", value);
    root.setAttribute("data-bs-theme", value);
  }

  apply(theme);

  var storedPalette = cookieValue(PALETTE_COOKIE);
  var palette = PALETTES.indexOf(storedPalette) >= 0 ? storedPalette : "solar-sage";
  root.setAttribute("data-palette", palette);

  var storedSidebar = cookieValue(SIDEBAR_COOKIE);
  var sidebarTheme = SIDEBAR_THEMES.indexOf(storedSidebar) >= 0 ? storedSidebar : "mint";
  root.setAttribute("data-sidebar-theme", sidebarTheme);

  var storedPattern = cookieValue(PATTERN_COOKIE);
  var sidebarPattern = SIDEBAR_PATTERNS.indexOf(storedPattern) >= 0 ? storedPattern : "none";
  root.setAttribute("data-sidebar-pattern", sidebarPattern);

  var storedRailLabels = cookieValue(RAIL_LABELS_COOKIE);
  if (RAIL_LABELS_MODES.indexOf(storedRailLabels) >= 0) {
    root.setAttribute("data-rail-labels", storedRailLabels);
  }

  window.reatozTheme = {
    current: function () {
      return root.getAttribute("data-theme") || "light";
    },
    set: function (value) {
      if (value !== "dark" && value !== "light") return;
      apply(value);
      try { window.localStorage.setItem(SIAKAD_THEME_KEY, value); } catch (e) {}
      document.cookie = COOKIE + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
      window.dispatchEvent(new CustomEvent("themechange", { detail: value }));
    }
  };

  window.reatozPalette = {
    palettes: PALETTES,
    current: function () {
      return root.getAttribute("data-palette") || "solar-sage";
    },
    set: function (value) {
      if (PALETTES.indexOf(value) < 0) return;
      root.setAttribute("data-palette", value);
      document.cookie = PALETTE_COOKIE + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
      window.dispatchEvent(new CustomEvent("palettechange", { detail: value }));
    }
  };

  window.reatozSidebar = {
    themes: SIDEBAR_THEMES,
    patterns: SIDEBAR_PATTERNS,
    current: function () {
      return root.getAttribute("data-sidebar-theme") || "mint";
    },
    set: function (value) {
      if (SIDEBAR_THEMES.indexOf(value) < 0) return;
      root.setAttribute("data-sidebar-theme", value);
      document.cookie = SIDEBAR_COOKIE + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
      window.dispatchEvent(new CustomEvent("sidebarthemechange", { detail: value }));
    },
    currentPattern: function () {
      return root.getAttribute("data-sidebar-pattern") || "none";
    },
    setPattern: function (value) {
      if (SIDEBAR_PATTERNS.indexOf(value) < 0) return;
      root.setAttribute("data-sidebar-pattern", value);
      document.cookie = PATTERN_COOKIE + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
      window.dispatchEvent(new CustomEvent("sidebarpatternchange", { detail: value }));
    }
  };

  window.reatozRailLabels = {
    modes: RAIL_LABELS_MODES,
    current: function () {
      var attr = root.getAttribute("data-rail-labels");
      if (RAIL_LABELS_MODES.indexOf(attr) >= 0) return attr;
      var col = document.querySelector(".rz-rail-col");
      return col && col.classList.contains("rz-rail-col--labels") ? "labels" : "icons";
    },
    set: function (value) {
      if (RAIL_LABELS_MODES.indexOf(value) < 0) return;
      root.setAttribute("data-rail-labels", value);
      document.cookie = RAIL_LABELS_COOKIE + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
      window.dispatchEvent(new CustomEvent("raillabelschange", { detail: value }));
    }
  };

  window.ReatozUI = {
    name: "reatoz-ui",
    theme: window.reatozTheme,
    palette: window.reatozPalette,
    sidebar: window.reatozSidebar,
    railLabels: window.reatozRailLabels
  };
})();
