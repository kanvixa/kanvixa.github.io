/* Admin Panel, Four Ways: the frame. Tabs swap the iframe; the color mode is passed
   to the variant as ?theme=light|dark. The frame loads no library itself. */
(function () {
  'use strict';

  var VARIANTS = [
    { id: 'carbon', label: 'Carbon', file: 'carbon.html', lib: '@carbon/styles 1.50.0', license: 'Apache-2.0', note: 'Compiled style sheet only. The dialog behavior is written by hand.' },
    { id: 'daisyui', label: 'daisyUI', file: 'daisyui.html', lib: 'daisyUI 4.12.10', license: 'MIT', note: 'Style sheet only. The dialog is a native <dialog> element.' },
    { id: 'tabler', label: 'Tabler', file: 'tabler.html', lib: '@tabler/core 1.0.0-beta20', license: 'MIT', note: 'Style sheet and one script. The dialog is a Bootstrap modal.' },
    { id: 'shoelace', label: 'Shoelace', file: 'shoelace.html', lib: 'Shoelace 2.20.1', license: 'MIT', note: 'Web components loaded on demand by the autoloader.' }
  ];
  var DEFAULT_VARIANT = 'tabler';   // the variant shown first, and in the thumbnail
  var DEFAULT_THEME = 'light';
  var PT = window.KX_LANG === 'pt';                    // set by ../i18n.js in the storefront; undefined elsewhere
  var T = window.kxT || function (s) { return s; };

  var params = new URLSearchParams(location.search);
  var state = {
    variant: VARIANTS.some(function (v) { return v.id === params.get('v'); }) ? params.get('v') : DEFAULT_VARIANT,
    theme: params.get('theme') === 'dark' ? 'dark' : DEFAULT_THEME
  };

  var tablist = document.getElementById('fw-tabs');
  var frame = document.getElementById('fw-frame');
  var panel = document.getElementById('fw-panel');
  var meta = document.getElementById('fw-meta');
  var themeInputs = document.querySelectorAll('input[name="fw-theme"]');

  VARIANTS.forEach(function (v) {
    var tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'fw-tab';
    tab.id = 'fw-tab-' + v.id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'fw-panel');
    tab.dataset.variant = v.id;
    tab.textContent = v.label;
    tablist.appendChild(tab);
  });
  var tabs = Array.prototype.slice.call(tablist.children);

  function current() {
    return VARIANTS.filter(function (v) { return v.id === state.variant; })[0];
  }

  function load() {
    var v = current();
    tabs.forEach(function (tab) {
      var on = tab.dataset.variant === v.id;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', 'fw-tab-' + v.id);
    frame.title = PT ? 'Painel administrativo feito com ' + v.label + ', modo ' + (state.theme === 'dark' ? 'escuro' : 'claro')
      : 'Admin panel built with ' + v.label + ', ' + state.theme + ' mode';
    meta.textContent = v.lib + ' · ' + v.license + ' · ' + T(v.note);
    frame.src = v.file + '?theme=' + state.theme + (window.KX_LANG ? '&lang=' + window.KX_LANG : '');   // the variant follows the frame's language
  }

  tablist.addEventListener('click', function (e) {
    var tab = e.target.closest('.fw-tab');
    if (!tab || tab.dataset.variant === state.variant) return;
    state.variant = tab.dataset.variant;
    load();
  });

  // Arrow keys move focus between tabs; Enter or Space (a click) loads the variant.
  tablist.addEventListener('keydown', function (e) {
    var i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    tabs[(next + tabs.length) % tabs.length].focus({ preventScroll: true });
  });

  Array.prototype.forEach.call(themeInputs, function (input) {
    input.checked = input.value === state.theme;
    input.addEventListener('change', function () {
      if (!input.checked) return;
      state.theme = input.value;
      load();
    });
  });

  load();
})();
