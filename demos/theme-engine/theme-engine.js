/* Theme Engine: switches themes by setting data-theme on <html>; the tokens live in themes.css.
   Load this file in <head> without defer, so the theme is set before the first paint.

   ThemeEngine.setTheme(name)   apply and remember a theme; returns false for an unknown name
   ThemeEngine.getTheme()       name of the active theme
   ThemeEngine.followSystem()   forget the saved choice and follow the operating system again
   ThemeEngine.contrast(a, b)   WCAG 2 contrast ratio of two colors (1 to 21)
   document 'themechange'       CustomEvent, detail: { theme, previous, source } */
(function (root) {
  'use strict';

  var THEMES = [
    { id: 'slate', label: 'Slate', scheme: 'dark' },
    { id: 'paper', label: 'Paper', scheme: 'light' },
    { id: 'signal', label: 'Signal', scheme: 'light' },
    { id: 'contrast', label: 'High contrast', scheme: 'dark' }
  ];
  var SYSTEM = { dark: 'slate', light: 'paper', moreContrast: 'contrast' };   // first-visit mapping
  var STORAGE_KEY = 'theme-engine:theme';
  var ATTRIBUTE = 'data-theme';
  var SWITCH_CLASS = 'te-switching';   // themes.css animates colors while this class is present
  var SWITCH_MS = 260;                 // coupled with the transition duration in themes.css

  var doc = root.document;
  var html = doc && doc.documentElement;
  var timer = 0;
  var memory = null;   // the choice of this visit, used when storage is unavailable

  function find(name) {
    return THEMES.filter(function (t) { return t.id === name; })[0] || null;
  }
  function media(query) {
    return !!(root.matchMedia && root.matchMedia(query).matches);
  }
  // Storage can throw (private mode, blocked cookies, sandboxed iframe). The engine then works without memory.
  function readSaved() {
    try { return root.localStorage.getItem(STORAGE_KEY); } catch (e) { return memory; }
  }
  function writeSaved(name) {
    memory = name;
    try {
      if (name == null) root.localStorage.removeItem(STORAGE_KEY);
      else root.localStorage.setItem(STORAGE_KEY, name);
    } catch (e) { /* not saved; the theme still applies for this visit */ }
  }

  function systemTheme() {
    if (media('(prefers-contrast: more)')) return SYSTEM.moreContrast;
    return media('(prefers-color-scheme: dark)') ? SYSTEM.dark : SYSTEM.light;
  }

  function apply(name, source) {
    var previous = getTheme();
    if (source !== 'init' && previous !== name && !media('(prefers-reduced-motion: reduce)')) {
      html.classList.add(SWITCH_CLASS);
      clearTimeout(timer);
      timer = setTimeout(function () { html.classList.remove(SWITCH_CLASS); }, SWITCH_MS);
    }
    html.setAttribute(ATTRIBUTE, name);
    html.style.colorScheme = find(name).scheme;   // native scrollbars and form controls follow the theme
    doc.dispatchEvent(new CustomEvent('themechange', { detail: { theme: name, previous: previous, source: source } }));
  }

  function getTheme() {
    return html.getAttribute(ATTRIBUTE);
  }
  function setTheme(name, options) {
    if (!find(name)) return false;
    if (!options || options.persist !== false) writeSaved(name);
    apply(name, 'user');
    return true;
  }
  function isFollowingSystem() {
    return !find(readSaved());
  }
  function followSystem() {
    writeSaved(null);
    apply(systemTheme(), 'system');
  }

  /* Contrast checker (WCAG 2.x relative luminance) ------------------------ */

  // Accepts #rgb, #rrggbb, rgb(r, g, b) and rgb(r g b). Returns [r, g, b] in 0..255, or null.
  function parseColor(value) {
    var text = String(value).trim().toLowerCase();
    var hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
    if (hex) {
      var digits = hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1];
      return [0, 2, 4].map(function (i) { return parseInt(digits.slice(i, i + 2), 16); });
    }
    var rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/.exec(text);
    return rgb ? [+rgb[1], +rgb[2], +rgb[3]] : null;
  }
  function luminance(color) {
    var rgb = Array.isArray(color) ? color : parseColor(color);
    if (!rgb) return NaN;
    var lin = rgb.map(function (channel) {
      var c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }
  // Ratio from 1 (same color) to 21 (black on white). NaN when a color cannot be parsed.
  function contrast(a, b) {
    var la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  // Current value of each custom property, read from the element that carries the theme.
  function readTokens(names, element) {
    var style = root.getComputedStyle(element || html);
    var out = {};
    names.forEach(function (name) { out[name] = style.getPropertyValue(name).trim(); });
    return out;
  }

  var api = {
    themes: THEMES, storageKey: STORAGE_KEY,
    setTheme: setTheme, getTheme: getTheme, followSystem: followSystem, isFollowingSystem: isFollowingSystem,
    systemTheme: systemTheme, readTokens: readTokens,
    parseColor: parseColor, luminance: luminance, contrast: contrast
  };

  if (html) {
    // First visit: the operating system decides. Later visits: the saved choice wins.
    apply(find(readSaved()) ? readSaved() : systemTheme(), 'init');
    ['(prefers-color-scheme: dark)', '(prefers-contrast: more)'].forEach(function (query) {
      if (!root.matchMedia) return;
      root.matchMedia(query).addEventListener('change', function () {
        if (isFollowingSystem()) apply(systemTheme(), 'system');
      });
    });
    root.ThemeEngine = api;
    root.setTheme = setTheme;   // short aliases, as documented
    root.getTheme = getTheme;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
