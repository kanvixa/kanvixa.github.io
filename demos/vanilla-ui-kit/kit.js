/* Vanilla UI Kit: twenty components in plain JavaScript. No build step, no dependencies.
   Every function returns a DOM element. Styles live in kit.css (classes prefixed with ui-).
   Usage: document.body.appendChild(ui.button({ label: 'Save', variant: 'primary' })); */
(function (root) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var TOAST_LIMIT = 4;          // older toasts are removed past this number
  var TOAST_DURATION = 5000;    // milliseconds; 0 keeps a toast until it is closed
  var seq = 0;

  function uid(prefix) { seq += 1; return 'ui-' + prefix + '-' + seq; }

  // Element builder. Strings become text nodes, so content is never parsed as HTML.
  function h(tag, attrs) {
    var node = document.createElement(tag);
    setAttrs(node, attrs);
    append(node, Array.prototype.slice.call(arguments, 2));
    return node;
  }
  function svg(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    setAttrs(node, attrs);
    append(node, Array.prototype.slice.call(arguments, 2));
    return node;
  }
  function setAttrs(node, attrs) {
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (value == null || value === false) return;
      if (key === 'class') node.setAttribute('class', value);
      else if (key.slice(0, 2) === 'on' && typeof value === 'function') node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    });
  }
  function append(node, kids) {
    kids.forEach(function (kid) {
      if (kid == null || kid === false) return;
      if (Array.isArray(kid)) append(node, kid);
      else node.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
    });
  }
  function focusQuiet(node) { if (node && node.focus) node.focus({ preventScroll: true }); }

  function closeIcon() {
    return svg('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'aria-hidden': 'true' },
      svg('path', { d: 'M4 4l8 8M12 4l-8 8' }));
  }

  /* 1. Button ------------------------------------------------------------- */
  // variant: primary | secondary | ghost | danger. size: md | sm.
  // The returned element has setLoading(true|false).
  function button(o) {
    o = o || {};
    var el = h('button', { type: o.type || 'button', class: 'ui-btn ui-btn--' + (o.variant || 'secondary') + (o.size === 'sm' ? ' ui-btn--sm' : '') },
      h('span', { class: 'ui-btn__spin', 'aria-hidden': 'true' }),
      h('span', { class: 'ui-btn__label' }, o.label || ''));
    if (o.disabled) el.disabled = true;
    // Registered first, so a loading button swallows the click before any other handler runs.
    el.addEventListener('click', function (e) {
      if (el.classList.contains('is-loading')) { e.preventDefault(); e.stopImmediatePropagation(); }
    });
    if (o.onClick) el.addEventListener('click', o.onClick);
    el.setLoading = function (on) {
      el.classList.toggle('is-loading', !!on);
      if (on) { el.setAttribute('aria-busy', 'true'); el.setAttribute('aria-disabled', 'true'); }
      else { el.removeAttribute('aria-busy'); el.removeAttribute('aria-disabled'); }
    };
    if (o.loading) el.setLoading(true);
    return el;
  }

  /* 2. Badge -------------------------------------------------------------- */
  // tone: neutral | accent | success | warning | danger | info.
  function badge(o) {
    o = o || {};
    return h('span', { class: 'ui-badge ui-badge--' + (o.tone || 'neutral') },
      o.dot === false ? null : h('span', { class: 'ui-badge__dot', 'aria-hidden': 'true' }), o.label || '');
  }

  /* 3. Stat --------------------------------------------------------------- */
  // trend: up | down. spark: array of numbers drawn as a sparkline.
  function stat(o) {
    o = o || {};
    var down = o.trend === 'down';
    return h('div', { class: 'ui-stat' },
      h('div', { class: 'ui-stat__label' }, o.label || ''),
      h('div', { class: 'ui-stat__row' },
        h('div', { class: 'ui-stat__value' }, o.value == null ? '' : o.value),
        o.spark ? sparkline({ values: o.spark }) : null),
      o.delta ? h('div', { class: 'ui-stat__delta' + (down ? ' is-down' : '') },
        h('span', { 'aria-hidden': 'true' }, down ? '▼ ' : '▲ '),
        h('span', { class: 'ui-sr' }, down ? 'Down ' : 'Up '), o.delta,
        o.note ? h('span', { class: 'ui-stat__note' }, ' ' + o.note) : null) : null);
  }

  /* 4. Alert -------------------------------------------------------------- */
  // tone: info | success | warning | danger. A danger alert is announced immediately.
  function alert(o) {
    o = o || {};
    var tone = o.tone || 'info';
    var el = h('div', { class: 'ui-alert ui-alert--' + tone, role: tone === 'danger' ? 'alert' : 'status' },
      h('div', { class: 'ui-alert__body' },
        o.title ? h('strong', { class: 'ui-alert__title' }, o.title) : null,
        o.text ? h('span', null, o.text) : null));
    if (o.dismissible) {
      el.appendChild(h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Dismiss', onclick: function () {
        el.remove();
        if (o.onDismiss) o.onDismiss();
      } }, closeIcon()));
    }
    return el;
  }

  /* 5. Empty state -------------------------------------------------------- */
  function empty(o) {
    o = o || {};
    return h('div', { class: 'ui-empty' },
      svg('svg', { class: 'ui-empty__art', width: 44, height: 44, viewBox: '0 0 44 44', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
        svg('rect', { x: 7, y: 10, width: 30, height: 24, rx: 4 }),
        svg('path', { d: 'M7 26h9l2 3h8l2-3h9' })),
      h('div', { class: 'ui-empty__title' }, o.title || ''),
      o.text ? h('p', { class: 'ui-empty__text' }, o.text) : null,
      o.action || null);
  }

  /* 6. Skeleton ----------------------------------------------------------- */
  function skeleton(o) {
    o = o || {};
    var lines = [];
    for (var i = 0; i < (o.lines || 3); i += 1) lines.push(h('span', { class: 'ui-skel__line' }));
    return h('div', { class: 'ui-skel', role: 'status', 'aria-label': o.label || 'Loading' },
      o.avatar ? h('span', { class: 'ui-skel__avatar' }) : null,
      h('span', { class: 'ui-skel__lines' }, lines));
  }

  /* 7. Card --------------------------------------------------------------- */
  // body and footer accept a node, a string or an array of both.
  function card(o) {
    o = o || {};
    return h('article', { class: 'ui-card' },
      o.title ? h('header', { class: 'ui-card__head' },
        h('h3', { class: 'ui-card__title' }, o.title),
        o.subtitle ? h('p', { class: 'ui-card__sub' }, o.subtitle) : null) : null,
      h('div', { class: 'ui-card__body' }, o.body),
      o.footer ? h('footer', { class: 'ui-card__foot' }, o.footer) : null);
  }

  /* 8. Search field ------------------------------------------------------- */
  // onInput(value) runs on every change, including the clear button.
  function search(o) {
    o = o || {};
    var input = h('input', { type: 'search', class: 'ui-search__input', placeholder: o.placeholder || 'Search', 'aria-label': o.label || 'Search', autocomplete: 'off', spellcheck: 'false' });
    var clear = h('button', { type: 'button', class: 'ui-icon-btn ui-search__clear', 'aria-label': 'Clear search', hidden: true }, closeIcon());
    function changed() {
      clear.hidden = !input.value;
      if (o.onInput) o.onInput(input.value);
    }
    input.addEventListener('input', changed);
    clear.addEventListener('click', function () { input.value = ''; changed(); focusQuiet(input); });
    var el = h('div', { class: 'ui-search' },
      svg('svg', { class: 'ui-search__icon', width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'aria-hidden': 'true' },
        svg('circle', { cx: 7, cy: 7, r: 4.5 }), svg('path', { d: 'M10.5 10.5L14 14' })),
      input, clear);
    el.input = input;
    return el;
  }

  /* 9. Filter chips ------------------------------------------------------- */
  // options: [{ value, label }]. multiple: false keeps exactly one chip pressed.
  // The element has getValue(), which returns an array (multiple) or a single value.
  function chips(o) {
    o = o || {};
    var multiple = !!o.multiple;
    var selected = multiple ? (o.value || []).slice() : [o.value != null ? o.value : (o.options[0] || {}).value];
    var el = h('div', { class: 'ui-chips', role: 'group', 'aria-label': o.label || 'Filters' });
    function paint() {
      Array.prototype.forEach.call(el.children, function (chip) {
        chip.setAttribute('aria-pressed', selected.indexOf(chip.dataset.value) >= 0 ? 'true' : 'false');
      });
    }
    (o.options || []).forEach(function (opt) {
      el.appendChild(h('button', { type: 'button', class: 'ui-chip', 'data-value': opt.value, onclick: function () {
        var at = selected.indexOf(opt.value);
        if (!multiple) selected = [opt.value];
        else if (at >= 0) selected.splice(at, 1);
        else selected.push(opt.value);
        paint();
        if (o.onChange) o.onChange(el.getValue());
      } }, opt.label));
    });
    el.getValue = function () { return multiple ? selected.slice() : selected[0]; };
    paint();
    return el;
  }

  /* 10. Progress ---------------------------------------------------------- */
  // The element has setValue(number).
  function progress(o) {
    o = o || {};
    var max = o.max || 100;
    var labelId = uid('progress');
    var out = h('span', { class: 'ui-progress__value' });
    var fill = h('span', { class: 'ui-progress__fill' });
    var track = h('div', { class: 'ui-progress__track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-labelledby': labelId }, fill);
    var el = h('div', { class: 'ui-progress' },
      h('div', { class: 'ui-progress__head' }, h('span', { id: labelId }, o.label || 'Progress'), out), track);
    el.setValue = function (value) {
      var v = Math.max(0, Math.min(max, value));
      var pct = Math.round(v / max * 100);
      track.setAttribute('aria-valuenow', v);
      fill.style.width = pct + '%';
      out.textContent = pct + '%';
    };
    el.setValue(o.value || 0);
    return el;
  }

  /* 11. Bar chart (SVG) --------------------------------------------------- */
  // data: [{ label, value }]. The chart is one image for assistive technology;
  // its accessible name lists every value.
  function barChart(o) {
    o = o || {};
    var data = o.data || [];
    var slot = 44, top = 18, bottom = 22, height = o.height || 180;
    var width = Math.max(data.length, 1) * slot;
    var plot = height - top - bottom;
    var peak = Math.max.apply(null, data.map(function (d) { return d.value; }).concat(1));
    var format = o.format || String;
    var el = svg('svg', { class: 'ui-bars', viewBox: '0 0 ' + width + ' ' + height, role: 'img',
      'aria-label': (o.label || 'Bar chart') + ': ' + data.map(function (d) { return d.label + ' ' + format(d.value); }).join(', ') + '.' });
    el.appendChild(svg('line', { class: 'ui-bars__axis', x1: 0, x2: width, y1: top + plot + 0.5, y2: top + plot + 0.5 }));
    data.forEach(function (d, i) {
      var barH = Math.max(2, Math.round(d.value / peak * plot));
      var x = i * slot + 8;
      el.appendChild(svg('rect', { class: 'ui-bars__bar' + (d.value === peak ? ' is-peak' : ''), x: x, y: top + plot - barH, width: slot - 16, height: barH, rx: 3 }));
      el.appendChild(svg('text', { class: 'ui-bars__value', x: x + (slot - 16) / 2, y: top + plot - barH - 5, 'text-anchor': 'middle' }, format(d.value)));
      el.appendChild(svg('text', { class: 'ui-bars__label', x: x + (slot - 16) / 2, y: height - 6, 'text-anchor': 'middle' }, d.label));
    });
    return el;
  }

  /* 12. Sparkline --------------------------------------------------------- */
  // Decorative unless a label is given.
  function sparkline(o) {
    o = o || {};
    var values = o.values || [];
    var w = o.width || 96, hgt = o.height || 28, pad = 3;
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var span = max - min || 1;
    var step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
    var points = values.map(function (v, i) {
      return [pad + i * step, pad + (hgt - pad * 2) * (1 - (v - min) / span)];
    });
    var line = points.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var last = points[points.length - 1] || [pad, hgt / 2];
    return svg('svg', { class: 'ui-spark', width: w, height: hgt, viewBox: '0 0 ' + w + ' ' + hgt, fill: 'none',
      role: o.label ? 'img' : null, 'aria-label': o.label || null, 'aria-hidden': o.label ? null : 'true' },
      points.length > 1 ? svg('polygon', { class: 'ui-spark__area', points: pad + ',' + (hgt - pad) + ' ' + line + ' ' + (w - pad) + ',' + (hgt - pad) }) : null,
      svg('polyline', { class: 'ui-spark__line', points: line }),
      svg('circle', { class: 'ui-spark__dot', cx: last[0].toFixed(1), cy: last[1].toFixed(1), r: 2.5 }));
  }

  /* 13. Timeline ---------------------------------------------------------- */
  // items: [{ title, time, text, tone }]. tone colors the marker.
  function timeline(o) {
    o = o || {};
    return h('ol', { class: 'ui-timeline' }, (o.items || []).map(function (item) {
      return h('li', { class: 'ui-timeline__item' + (item.tone ? ' ui-timeline__item--' + item.tone : '') },
        h('div', { class: 'ui-timeline__head' },
          h('span', { class: 'ui-timeline__title' }, item.title),
          item.time ? h('span', { class: 'ui-timeline__time' }, item.time) : null),
        item.text ? h('p', { class: 'ui-timeline__text' }, item.text) : null);
    }));
  }

  /* 14. Toast ------------------------------------------------------------- */
  // Appends a toast to a shared live region and returns the toast element.
  // The region moves into the topmost open dialog, so toasts stay visible above it.
  var toastRegion = null;
  function toast(o) {
    o = typeof o === 'string' ? { message: o } : (o || {});
    if (!toastRegion) toastRegion = h('div', { class: 'ui-toasts', role: 'region', 'aria-label': 'Notifications' });
    var open = document.querySelectorAll('dialog[open]');
    var host = open.length ? open[open.length - 1] : document.body;
    if (toastRegion.parentNode !== host) host.appendChild(toastRegion);

    var tone = o.tone || 'neutral';
    var timer = 0;
    var duration = o.duration == null ? TOAST_DURATION : o.duration;
    var el = h('div', { class: 'ui-toast ui-toast--' + tone, role: tone === 'danger' ? 'alert' : 'status' },
      h('span', { class: 'ui-toast__text' }, o.message || ''),
      h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Dismiss notification', onclick: function () { el.dismiss(); } }, closeIcon()));
    function arm() { if (duration > 0) timer = setTimeout(el.dismiss, duration); }
    el.dismiss = function () { clearTimeout(timer); el.remove(); };
    el.addEventListener('mouseenter', function () { clearTimeout(timer); });
    el.addEventListener('mouseleave', arm);
    toastRegion.appendChild(el);
    while (toastRegion.children.length > TOAST_LIMIT) toastRegion.firstElementChild.dismiss();
    arm();
    return el;
  }

  /* 15. Tabs -------------------------------------------------------------- */
  // tabs: [{ id, label, content }]. Arrow keys, Home and End move between tabs.
  function tabs(o) {
    o = o || {};
    var items = o.tabs || [];
    var base = uid('tabs');
    var list = h('div', { class: 'ui-tabs__list', role: 'tablist', 'aria-label': o.label || 'Tabs' });
    var el = h('div', { class: 'ui-tabs' }, list);
    var buttons = [], panels = [];
    function select(index, focus, silent) {
      buttons.forEach(function (btn, i) {
        btn.setAttribute('aria-selected', i === index ? 'true' : 'false');
        btn.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
      if (focus) focusQuiet(buttons[index]);
      if (o.onChange && !silent) o.onChange(items[index].id);
    }
    items.forEach(function (item, i) {
      var tabId = base + '-tab-' + i, panelId = base + '-panel-' + i;
      var btn = h('button', { type: 'button', class: 'ui-tabs__tab', role: 'tab', id: tabId, 'aria-controls': panelId, onclick: function () { select(i); } }, item.label);
      buttons.push(btn);
      list.appendChild(btn);
      var panel = h('div', { class: 'ui-tabs__panel', role: 'tabpanel', id: panelId, 'aria-labelledby': tabId, tabindex: 0 }, item.content);
      panels.push(panel);
      el.appendChild(panel);
    });
    list.addEventListener('keydown', function (e) {
      var i = buttons.indexOf(document.activeElement);
      var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
      if (i < 0 || next === undefined) return;
      e.preventDefault();
      select((next + buttons.length) % buttons.length, true);
    });
    el.select = select;
    if (items.length) select(Math.max(0, items.map(function (t) { return t.id; }).indexOf(o.value)), false, true);
    return el;
  }

  /* 16. Table (sortable) -------------------------------------------------- */
  // columns: [{ key, label, numeric, sortable, render(row) }]. rows: plain objects.
  // The element has setRows(rows). It scrolls inside its own box (maxHeight).
  function table(o) {
    o = o || {};
    var columns = o.columns || [];
    var rows = (o.rows || []).slice();
    var sort = { key: null, dir: 1 };
    var body = h('tbody');
    var headers = columns.map(function (col) {
      var th = h('th', { scope: 'col', class: col.numeric ? 'is-num' : null });
      if (col.sortable === false) { th.textContent = col.label; th.classList.add('is-plain'); return th; }
      th.setAttribute('aria-sort', 'none');
      th.appendChild(h('button', { type: 'button', class: 'ui-table__sort', onclick: function () {
        sort = { key: col.key, dir: sort.key === col.key ? -sort.dir : 1 };
        paint();
      } }, col.label, h('span', { class: 'ui-table__arrow', 'aria-hidden': 'true' })));
      return th;
    });
    function paint() {
      var list = rows.slice();
      if (sort.key) {
        list.sort(function (a, b) {
          var x = a[sort.key], y = b[sort.key];
          var cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
          return cmp * sort.dir;
        });
      }
      columns.forEach(function (col, i) {
        if (col.sortable === false) return;
        headers[i].setAttribute('aria-sort', sort.key !== col.key ? 'none' : (sort.dir > 0 ? 'ascending' : 'descending'));
      });
      body.replaceChildren.apply(body, list.length ? list.map(function (row) {
        return h('tr', null, columns.map(function (col) {
          return h('td', { class: col.numeric ? 'is-num' : null }, col.render ? col.render(row) : row[col.key]);
        }));
      }) : [h('tr', null, h('td', { class: 'ui-table__none', colspan: columns.length }, o.emptyText || 'No rows match the current filters.'))]);
    }
    var el = h('div', { class: 'ui-table', role: 'region', tabindex: 0, 'aria-label': o.caption || 'Table' },
      h('table', null,
        o.caption ? h('caption', { class: 'ui-sr' }, o.caption) : null,
        h('thead', null, h('tr', null, headers)), body));
    if (o.maxHeight) el.style.maxHeight = typeof o.maxHeight === 'number' ? o.maxHeight + 'px' : o.maxHeight;
    el.setRows = function (next) { rows = next.slice(); paint(); };
    paint();
    return el;
  }

  /* 17. Form fields with validation --------------------------------------- */
  // type: text | email | number | textarea | select (with options: [{ value, label }]).
  // validate(value) returns an error message or an empty string.
  // The element has input, getValue() and check(), which shows the error and returns true when valid.
  function field(o) {
    o = o || {};
    var id = uid('field');
    var type = o.type || 'text';
    var describedBy = [o.hint ? id + '-hint' : null, id + '-error'].filter(Boolean).join(' ');
    var common = { id: id, name: o.name || id, class: 'ui-field__control', 'aria-describedby': describedBy, 'aria-required': o.required ? 'true' : null };
    var input;
    if (type === 'select') {
      input = h('select', common, (o.options || []).map(function (opt) { return h('option', { value: opt.value }, opt.label); }));
    } else if (type === 'textarea') {
      input = h('textarea', Object.assign({ rows: o.rows || 3 }, common));
    } else {
      input = h('input', Object.assign({ type: type, autocomplete: o.autocomplete || 'off', placeholder: o.placeholder }, common));
    }
    // The initial value is set as the default, so form.reset() returns to it.
    if (o.value != null) {
      if (type === 'select') Array.prototype.forEach.call(input.options, function (opt) { opt.defaultSelected = opt.value === String(o.value); });
      else if (type === 'textarea') input.textContent = o.value;
      else input.setAttribute('value', o.value);
    }
    var error = h('p', { class: 'ui-field__error', id: id + '-error' });
    var el = h('div', { class: 'ui-field' },
      h('label', { class: 'ui-field__label', for: id }, o.label || '',
        o.required ? h('span', { class: 'ui-field__req', 'aria-hidden': 'true' }, ' *') : null),
      input,
      o.hint ? h('p', { class: 'ui-field__hint', id: id + '-hint' }, o.hint) : null,
      error);
    function message() {
      var value = input.value.trim();
      if (o.required && !value) return root.KX_LANG === 'pt' ? 'Campo obrigatório.' : (o.label || 'This field') + ' is required.';   // KX_LANG: storefront demo only
      if (value && type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter an email address such as name@example.com.';
      if (value && type === 'number' && isNaN(Number(value))) return 'Enter a number.';
      return o.validate ? (o.validate(value) || '') : '';
    }
    el.input = input;
    el.getValue = function () { return input.value.trim(); };
    el.check = function () {
      var text = message();
      error.textContent = text;
      el.classList.toggle('is-invalid', !!text);
      if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      return !text;
    };
    input.addEventListener('blur', function () { if (input.value || el.classList.contains('is-invalid')) el.check(); });
    input.addEventListener('input', function () { if (el.classList.contains('is-invalid')) el.check(); });
    return el;
  }

  // fields: array of field() options. onSubmit(values, formElement) runs only when every field is valid;
  // otherwise focus moves to the first invalid field.
  function form(o) {
    o = o || {};
    var fields = (o.fields || []).map(field);
    var el = h('form', { class: 'ui-form', novalidate: true, 'aria-label': o.label || null },
      fields,
      h('div', { class: 'ui-form__actions' }, o.actions, button({ type: 'submit', variant: 'primary', label: o.submitLabel || 'Submit' })));
    el.addEventListener('submit', function (e) {
      e.preventDefault();
      var invalid = fields.filter(function (f) { return !f.check(); });
      if (invalid.length) { focusQuiet(invalid[0].input); return; }
      var values = {};
      fields.forEach(function (f) { values[f.input.name] = f.getValue(); });
      if (o.onSubmit) o.onSubmit(values, el);
    });
    el.fields = fields;
    el.clear = function () {
      el.reset();
      fields.forEach(function (f) { f.classList.remove('is-invalid'); f.input.removeAttribute('aria-invalid'); f.querySelector('.ui-field__error').textContent = ''; });
    };
    return el;
  }

  /* 18 and 19. Drawer and modal ------------------------------------------- */
  // Both are native <dialog> elements opened with showModal(): the browser keeps focus inside,
  // makes the page behind inert, stacks dialogs in opening order and lets Escape close the top one.
  // The element has present() and dismiss(). Focus returns to the element that had it before present().
  function overlay(kind, o) {
    o = o || {};
    var titleId = uid(kind);
    var opener = null, pressedBackdrop = false;
    var el = h('dialog', { class: 'ui-dialog ui-dialog--' + kind + (o.side === 'left' ? ' ui-dialog--left' : ''), 'aria-labelledby': titleId },
      h('div', { class: 'ui-dialog__panel' },
        h('header', { class: 'ui-dialog__head' },
          h('h2', { class: 'ui-dialog__title', id: titleId }, o.title || ''),
          h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Close', onclick: function () { el.close(); } }, closeIcon())),
        h('div', { class: 'ui-dialog__body', tabindex: -1 }, o.content),
        o.actions ? h('footer', { class: 'ui-dialog__foot' }, o.actions) : null));
    // A click counts as a backdrop click only when the press also started on the backdrop.
    el.addEventListener('mousedown', function (e) { pressedBackdrop = e.target === el; });
    el.addEventListener('click', function (e) { if (pressedBackdrop && e.target === el && o.backdropClose !== false) el.close(); });
    el.addEventListener('close', function () {
      el.remove();
      if (opener && opener.isConnected) focusQuiet(opener);
      if (o.onClose) o.onClose();
    });
    el.present = function () {
      if (el.open) return el;
      opener = document.activeElement;
      document.body.appendChild(el);
      el.showModal();
      return el;
    };
    el.dismiss = function () { if (el.open) el.close(); };
    return el;
  }
  function modal(o) { return overlay('modal', o); }
  function drawer(o) { return overlay('drawer', o); }

  /* 20. Tooltip ----------------------------------------------------------- */
  // Wraps the target and returns the wrapper. The tip shows on hover and on keyboard focus,
  // Escape hides it, and the target is described by it for screen readers.
  // Limit: the tip is centered above the target and is not repositioned at the screen edge.
  function tooltip(target, text) {
    var id = uid('tip');
    var wrap = h('span', { class: 'ui-tip' }, target, h('span', { class: 'ui-tip__bubble', role: 'tooltip', id: id }, text));
    target.setAttribute('aria-describedby', ((target.getAttribute('aria-describedby') || '') + ' ' + id).trim());
    wrap.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || wrap.classList.contains('is-off')) return;
      wrap.classList.add('is-off');
      e.stopPropagation();
    });
    ['mouseleave', 'focusout'].forEach(function (type) {
      wrap.addEventListener(type, function () { wrap.classList.remove('is-off'); });
    });
    return wrap;
  }

  var ui = {
    h: h, svg: svg,
    button: button, badge: badge, stat: stat, alert: alert, empty: empty, skeleton: skeleton, card: card,
    search: search, chips: chips, progress: progress, barChart: barChart, sparkline: sparkline,
    timeline: timeline, toast: toast, tabs: tabs, table: table, field: field, form: form,
    drawer: drawer, modal: modal, tooltip: tooltip
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ui;
  else root.ui = ui;
})(typeof window !== 'undefined' ? window : this);
