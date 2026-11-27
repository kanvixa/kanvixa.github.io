/* Example screen for the Theme Engine: theme switcher, sample content and the Tokens panel.
   The engine itself is theme-engine.js; this file only uses its public API. */
(function () {
  'use strict';

  var DATA = {
    brand: 'Harbor Desk',
    updated: 'Figures were updated today at 09:40.',
    kpis: [
      { label: 'Open requests', value: '42', note: '6 fewer than last week', tone: 'ok' },
      { label: 'Resolved this week', value: '187', note: '12% more than last week', tone: 'ok' },
      { label: 'Median reply time', value: '2 h 14 min', note: '18 minutes slower than last week', tone: 'warn' }
    ],
    requests: [
      { title: 'Reset the access of a new hire', owner: 'Avery Lin', status: 'Resolved' },
      { title: 'Invoice shows the wrong address', owner: 'Jordan Blake', status: 'Waiting' },
      { title: 'Export stops at 5,000 rows', owner: 'Sam Okafor', status: 'Overdue' },
      { title: 'Add a second approver', owner: 'Maya Brooks', status: 'Resolved' },
      { title: 'Calendar sync is delayed', owner: 'Noah Petrov', status: 'Waiting' },
      { title: 'Report totals do not match', owner: 'Lena Fischer', status: 'Overdue' },
      { title: 'Change the billing contact', owner: 'Iris Novak', status: 'Resolved' }
    ],
    statusTone: { Resolved: 'ok', Waiting: 'warn', Overdue: 'danger' },
    // Fixed preview colors of each theme for the dots in the switcher.
    preview: {
      slate: { fill: '#171d25', ring: '#6cb6ff' },
      paper: { fill: '#fffdf8', ring: '#9a3412' },
      signal: { fill: '#ffe45c', ring: '#111111' },
      contrast: { fill: '#000000', ring: '#ffe600' }
    }
  };

  // Every variable a theme defines, in the order of themes.css. color: true gets a swatch.
  var TOKENS = [
    { name: '--te-bg', color: true }, { name: '--te-surface', color: true }, { name: '--te-surface-2', color: true },
    { name: '--te-line', color: true }, { name: '--te-control-line', color: true },
    { name: '--te-text', color: true }, { name: '--te-muted', color: true },
    { name: '--te-accent', color: true }, { name: '--te-on-accent', color: true }, { name: '--te-link', color: true },
    { name: '--te-ok', color: true }, { name: '--te-warn', color: true }, { name: '--te-danger', color: true }, { name: '--te-focus', color: true },
    { name: '--te-radius' }, { name: '--te-border-w' }, { name: '--te-shadow' },
    { name: '--te-font' }, { name: '--te-font-head' }, { name: '--te-head-weight' }, { name: '--te-head-tracking' }, { name: '--te-head-case' }
  ];
  // Pairs shown in the panel. Text needs 4.5:1 (7:1 in the high-contrast theme); borders and focus rings need 3:1.
  var PAIRS = [
    { fg: '--te-text', bg: '--te-bg', label: 'Text on page', text: true },
    { fg: '--te-text', bg: '--te-surface', label: 'Text on card', text: true },
    { fg: '--te-text', bg: '--te-surface-2', label: 'Text on table header', text: true },
    { fg: '--te-muted', bg: '--te-bg', label: 'Muted text on page', text: true },
    { fg: '--te-muted', bg: '--te-surface', label: 'Muted text on card', text: true },
    { fg: '--te-on-accent', bg: '--te-accent', label: 'Text on accent', text: true },
    { fg: '--te-link', bg: '--te-surface', label: 'Link on card', text: true },
    { fg: '--te-ok', bg: '--te-surface', label: 'Positive on card', text: true },
    { fg: '--te-warn', bg: '--te-surface', label: 'Warning on card', text: true },
    { fg: '--te-danger', bg: '--te-surface', label: 'Negative on card', text: true },
    { fg: '--te-control-line', bg: '--te-surface', label: 'Field border on card', text: false },
    { fg: '--te-focus', bg: '--te-bg', label: 'Focus ring on page', text: false }
  ];
  var TEXT_MIN = 4.5, TEXT_MIN_HIGH = 7, GRAPHIC_MIN = 3;
  var HIGH_CONTRAST_THEME = 'contrast';

  // Storefront translation hook (see ../i18n.js). Without it the demo stays in English.
  var pt = window.KX_LANG === 'pt';
  var T = window.kxT || function (s) { return s; };

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, kids) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (attrs[k] == null) return;
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'class') node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (kid) { node.appendChild(kid); });
    return node;
  }

  /* Static content */
  $('td-brand').textContent = DATA.brand;
  $('td-updated').textContent = DATA.updated;
  DATA.kpis.forEach(function (k) {
    $('td-kpis').appendChild(el('div', { class: 'td-kpi' }, [
      el('div', { class: 'td-kpi__label', text: k.label }),
      el('div', { class: 'td-kpi__value', text: k.value }),
      el('div', { class: 'td-kpi__note is-' + k.tone, text: k.note })
    ]));
  });
  DATA.requests.forEach(function (r) {
    $('td-rows').appendChild(el('tr', {}, [
      el('td', { text: r.title }),
      el('td', { text: r.owner }),
      el('td', {}, [el('span', { class: 'td-status is-' + DATA.statusTone[r.status], text: r.status })])
    ]));
  });
  $('td-form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('td-form-status').textContent = 'This demo sends nothing. The form is here to show themed fields.';
  });
  $('td-form').addEventListener('reset', function () { $('td-form-status').textContent = ''; });
  $('td-link').addEventListener('click', function (e) { e.preventDefault(); });

  /* Theme switcher */
  var radios = ThemeEngine.themes.map(function (theme) {
    var input = el('input', { type: 'radio', name: 'td-theme', value: theme.id });
    var dot = el('span', { class: 'td-dot', 'aria-hidden': 'true' });
    dot.style.setProperty('--dot-fill', DATA.preview[theme.id].fill);
    dot.style.setProperty('--dot-ring', DATA.preview[theme.id].ring);
    var face = el('span', {}, [dot]);
    face.appendChild(document.createTextNode(theme.label));
    $('td-switch').appendChild(el('label', {}, [input, face]));
    input.addEventListener('change', function () { if (input.checked) ThemeEngine.setTheme(theme.id); });
    return input;
  });
  $('td-system').addEventListener('click', function () { ThemeEngine.followSystem(); });

  /* Tokens panel */
  function ratioText(ratio) {
    if (isNaN(ratio)) return 'n/a';
    var text = (Math.floor(ratio * 100) / 100).toFixed(2) + ':1';   // never rounded up
    return pt ? text.replace('.', ',') : text;
  }
  function renderPanel(themeId) {
    var theme = ThemeEngine.themes.filter(function (t) { return t.id === themeId; })[0];
    var values = ThemeEngine.readTokens(TOKENS.map(function (t) { return t.name; }));
    var textMin = themeId === HIGH_CONTRAST_THEME ? TEXT_MIN_HIGH : TEXT_MIN;

    $('td-active').textContent = T(theme.label) + ' · ' + T(theme.scheme);

    $('td-pairs').replaceChildren.apply($('td-pairs'), PAIRS.map(function (pair) {
      var ratio = ThemeEngine.contrast(values[pair.fg], values[pair.bg]);
      var min = pair.text ? textMin : GRAPHIC_MIN;
      var pass = ratio >= min;
      var level = !pass ? 'Fail' : !pair.text ? 'Pass' : ratio >= TEXT_MIN_HIGH ? 'AAA' : 'AA';
      var sample = el('span', { class: 'td-pair__sample', 'aria-hidden': 'true', text: pair.text ? 'Aa' : '' });
      sample.style.background = values[pair.bg];
      sample.style.color = values[pair.fg];
      if (!pair.text) sample.style.border = '3px solid ' + values[pair.fg];
      return el('li', { class: 'td-pair' }, [
        sample,
        el('span', { class: 'td-pair__name', text: pair.label, title: pair.fg + (pt ? ' sobre ' : ' on ') + pair.bg }),
        el('span', { class: 'td-pair__ratio', text: ratioText(ratio) }),
        el('span', { class: 'td-pair__level ' + (pass ? 'is-pass' : 'is-fail'), text: level, title: (pt ? 'Mínimo para este par: ' + String(min).replace('.', ',') : 'Minimum for this pair: ' + min) + ':1' })
      ]);
    }));

    $('td-tokens').replaceChildren.apply($('td-tokens'), TOKENS.map(function (token) {
      var swatch = el('span', { class: 'td-token__swatch' + (token.color ? '' : ' is-none'), 'aria-hidden': 'true' });
      if (token.color) swatch.style.background = values[token.name];
      return el('li', { class: 'td-token' }, [
        swatch,
        el('span', { text: token.name }),
        el('span', { class: 'td-token__value', text: values[token.name], title: values[token.name] })
      ]);
    }));

    $('td-css').value = '[data-theme="' + themeId + '"] {\n' + TOKENS.map(function (token) {
      return '  ' + token.name + ': ' + values[token.name] + ';';
    }).join('\n') + '\n}';
    $('td-copy-status').textContent = '';
  }

  function sync() {
    var themeId = ThemeEngine.getTheme();
    radios.forEach(function (input) { input.checked = input.value === themeId; });
    $('td-system').setAttribute('aria-pressed', ThemeEngine.isFollowingSystem() ? 'true' : 'false');
    renderPanel(themeId);
  }

  /* Copy the CSS block. The Clipboard API can be blocked inside an iframe, so there are two fallbacks. */
  $('td-copy').addEventListener('click', function () {
    var box = $('td-css'), status = $('td-copy-status');
    function report(ok) {
      status.textContent = ok ? 'The CSS block was copied.' : 'Copying is not available here. The block below is selected; copy it with the keyboard.';
    }
    function fallback() {
      var ok = false;
      box.focus({ preventScroll: true });
      box.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      report(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(box.value).then(function () { report(true); }, fallback);
    } else {
      fallback();
    }
  });

  document.addEventListener('themechange', sync);
  sync();
})();
