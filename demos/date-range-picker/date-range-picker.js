'use strict';

/* Date Range Picker
   Two-month calendar with presets, hover preview, a keyboard-driven ARIA grid,
   a one-month swipe layout on narrow screens and a counter badge that follows the end date.
   Every [data-drp] element becomes a picker; index.html shows the markup it expects. */
(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-drp]';
  const WEEK_START = 0;                     // first column: 0 = Sunday, 1 = Monday
  const TWO_MONTHS_MIN = 600;               // body width for two months = 14 × --drp-cell (40px) + --drp-month-gap (40px)
  const SHEET_QUERY = '(max-width: 639px)'; // same breakpoint as the bottom-sheet rules in date-range-picker.css
  const VIEWPORT_EDGE = 16;                 // px the popover keeps from the viewport edges
  const BADGE_GAP = 6;                      // px between the counter badge and its day
  const PRESET_EDGE = 48;                   // px kept between a scrolled-in preset and the strip edge; larger than --drp-preset-fade (40px)
  const SWIPE_START = 10;                   // px of travel before a touch drag counts as a swipe
  const SWIPE_THRESHOLD = 48;               // px of travel that turns a swipe into a month change
  const SWIPE_DAMPING = 0.55;               // share of the finger travel the months follow
  const SWEEP_MS = 800;                     // lifetime of the band sweep after a commit
  const SWEEP_STEPS = 24;                   // cap on the per-day stagger of the sweep
  const SLIDE_MS = 450;                     // fallback end of the month slide if animationend never fires
  const CURRENCY = 'USD';                   // demo only: currency of the invented prices and revenue
  const NIGHTLY_RATE = 184;                 // demo only: price per night on the Stay dates card
  const REVENUE_BASE = 4200;                // demo only: average daily revenue on the Revenue in range card
  const REVENUE_SHAPE = [0.58, 1.02, 1.08, 1.12, 1.06, 1.16, 0.72]; // demo only: weekday weight, Sunday to Saturday
  const TREND_MAX_BARS = 46;                // demo only: longer ranges are averaged into buckets of several days

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sheetQuery = window.matchMedia(SHEET_QUERY);
  const onMediaChange = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn));

  /* ---------- Dates as whole days since the epoch, so daylight saving never shifts a day ---------- */
  const DAY_MS = 864e5;
  const toDay = (y, m, d) => Math.round(Date.UTC(y, m, d) / DAY_MS);
  const partsOf = day => { const d = new Date(day * DAY_MS); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() }; };
  const monthIndex = day => { const p = partsOf(day); return p.y * 12 + p.m; };
  const firstOf = mi => toDay(Math.floor(mi / 12), mi % 12, 1);
  const lengthOf = mi => firstOf(mi + 1) - firstOf(mi);
  const shiftMonths = (day, k) => { const p = partsOf(day); const mi = p.y * 12 + p.m + k; return firstOf(mi) + Math.min(p.d, lengthOf(mi)) - 1; };
  const isoOf = day => new Date(day * DAY_MS).toISOString().slice(0, 10);
  const localToday = () => { const t = new Date(); return toDay(t.getFullYear(), t.getMonth(), t.getDate()); };
  const sameRange = (x, y) => x.start === y.start && x.end === y.end;
  const monthSpan = mi => [firstOf(mi), firstOf(mi + 1) - 1];

  const PRESETS = {
    'today': t => [t, t],
    'yesterday': t => [t - 1, t - 1],
    'last-7': t => [t - 6, t],
    'last-30': t => [t - 29, t],
    'last-90': t => [t - 89, t],
    'this-month': t => monthSpan(monthIndex(t)),
    'last-month': t => monthSpan(monthIndex(t) - 1),
    'last-quarter': t => { const q = monthIndex(t) - (monthIndex(t) % 3) - 3; return [firstOf(q), firstOf(q + 3) - 1]; },
    'year-to-date': t => [toDay(partsOf(t).y, 0, 1), t],
  };

  /* ---------- Text: every string goes through kxT so the shared i18n layer can translate it ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fill = (template, values) => T(template).replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
  const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);
  const glue = s => s.replace(/ /g, '\u00a0');   // keeps one date on one line, so a range only breaks at the dash
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';   // number formatting follows the language the i18n layer chose
  const moneyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const money = n => moneyFormat.format(Math.round(n));
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const monthName = m => T(MONTHS[m]);
  const monthShort = m => monthName(m).slice(0, 3);
  const weekdayName = w => T(WEEKDAYS[w]);
  const fmtDate = day => { const p = partsOf(day); return fill('{mon} {day}, {year}', { mon: monthShort(p.m), day: p.d, year: p.y }); };
  const fmtDayMonth = day => { const p = partsOf(day); return fill('{mon} {day}', { mon: monthShort(p.m), day: p.d }); };
  const fmtShort = day => { const p = partsOf(day); return capitalize(fill('{wd}, {mon} {day}', { wd: weekdayName(p.w).slice(0, 3), mon: monthShort(p.m), day: p.d })); };
  const fmtLong = day => { const p = partsOf(day); return fill('{weekday}, {month} {day}, {year}', { weekday: weekdayName(p.w), month: monthName(p.m), day: p.d, year: p.y }); };
  const fmtRange = (a, b, tight = false) => {
    const g = tight ? glue : s => s;
    if (a === b) return g(fmtDate(a));
    const sameYear = partsOf(a).y === partsOf(b).y;
    return fill('{start} \u2013 {end}', { start: g(sameYear ? fmtDayMonth(a) : fmtDate(a)), end: g(fmtDate(b)) });
  };
  const countText = (n, unit) => (n === 1
    ? T(unit === 'nights' ? '1 night' : '1 day')
    : fill(unit === 'nights' ? '{n} nights' : '{n} days', { n }));

  const ICON_PREV = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_NEXT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const make = (tag, className) => { const el = document.createElement(tag); if (className) el.className = className; return el; };
  let instanceCount = 0;

  class DateRangePicker {
    constructor(root) {
      const ds = root.dataset;
      const $ = sel => root.querySelector(sel);
      this.root = root;
      this.id = `drp-${++instanceCount}`;
      this.unit = ds.mode === 'nights' ? 'nights' : 'days';
      this.today = localToday();
      this.minCount = Number(ds.min) || 1;
      this.maxCount = Number(ds.max) || Infinity;
      this.minDay = 'disablePast' in ds ? this.today : -Infinity;
      this.maxDay = 'disableFuture' in ds ? this.today : Infinity;
      this.blocked = new Set((ds.blocked || '').split(',').filter(s => s.trim() !== '').map(s => this.today + Number(s)));
      this.popover = root.classList.contains('drp--popover');

      this.body = $('[data-drp-body]');
      this.panel = $('[data-drp-panel]') || root;
      this.trigger = $('[data-drp-trigger]');
      this.applyBtn = $('[data-drp-apply]');
      this.cancelBtn = $('[data-drp-cancel]');
      this.clearBtn = $('[data-drp-clear]');
      this.closeBtn = $('[data-drp-close]');
      this.summary = $('[data-drp-summary]');
      this.live = $('[data-drp-live]');
      this.applyLabelEl = this.applyBtn ? this.applyBtn.querySelector('[data-drp-apply-label]') : null;
      this.applyLabel = this.applyLabelEl ? this.applyLabelEl.textContent.trim() : '';
      this.appliedLabel = this.applyBtn ? this.applyBtn.dataset.appliedLabel || '' : '';
      this.presetButtons = [...root.querySelectorAll('[data-preset]')].filter(b => PRESETS[b.dataset.preset]);
      this.presetStrip = this.presetButtons.length ? this.presetButtons[0].parentElement : null;
      this.outputs = [...root.querySelectorAll('[data-drp-out]')].map(el => ({ el, key: el.dataset.drpOut, empty: el.textContent.trim() }));

      this.draft = this.initialRange();
      this.applied = { ...this.draft };
      this.before = null;        // range to restore when a pending selection is cancelled
      this.hover = null;
      this.focus = this.clampDay(this.draft.end ?? this.draft.start ?? this.today);
      this.cells = new Map();
      this.months = 0;
      this.view = 0;             // absolute month index (year × 12 + month) of the first visible month
      this.open = false;
      this.sheet = false;
      this.drag = null;
      this.dragging = false;
      this.sliding = false;
      this.suppressClickUntil = 0;
      this.endSlide = this.endSlide.bind(this);
      this.onOutside = this.onOutside.bind(this);

      this.build();
      this.bind();
      this.layout('end');
      this.refresh();
    }

    /* ---------- Rules ---------- */
    initialRange() {
      const ds = this.root.dataset;
      if (ds.default && PRESETS[ds.default]) return this.presetRange(ds.default);
      if (ds.defaultStart !== undefined && ds.defaultEnd !== undefined) {
        const a = this.today + Number(ds.defaultStart);
        const b = this.today + Number(ds.defaultEnd);
        if (b >= a && !this.isDisabled(a) && !this.isDisabled(b) && this.validate(a, b).ok) return { start: a, end: b };
      }
      return { start: null, end: null };
    }
    presetRange(key) {
      const [a, b] = PRESETS[key](this.today);
      return { start: Math.max(a, this.minDay), end: Math.min(b, this.maxDay) };
    }
    count(a, b) { return b - a + (this.unit === 'nights' ? 0 : 1); }
    validate(a, b) {
      const count = this.count(a, b);
      if (count < this.minCount) return { ok: false, count, msg: fill('Min {count}', { count: countText(this.minCount, this.unit) }) };
      if (count > this.maxCount) return { ok: false, count, msg: fill('Max {count}', { count: countText(this.maxCount, this.unit) }) };
      for (const d of this.blocked) if (d >= a && d <= b) return { ok: false, count, msg: T('Includes booked dates') };
      return { ok: true, count };
    }
    outOfBounds(day) { return day < this.minDay || day > this.maxDay; }
    isDisabled(day) { return this.outOfBounds(day) || this.blocked.has(day); }
    clampDay(day) { return Math.min(Math.max(day, this.minDay), this.maxDay); }
    get minView() { return Number.isFinite(this.minDay) ? monthIndex(this.minDay) : -Infinity; }
    get maxView() { return Number.isFinite(this.maxDay) ? monthIndex(this.maxDay) - this.months + 1 : Infinity; }
    clampView(v) { return Math.min(Math.max(v, this.minView), this.maxView); }
    isPending() { return this.draft.start !== null && this.draft.end === null; }
    matchPreset(range) {
      if (range.start === null || range.end === null) return null;
      const hit = this.presetButtons.find(b => sameRange(this.presetRange(b.dataset.preset), range));
      return hit ? hit.dataset.preset : null;
    }
    value(range = this.draft) {
      const { start, end } = range;
      const done = start !== null && end !== null;
      return {
        start: start === null ? null : isoOf(start),
        end: end === null ? null : isoOf(end),
        count: done ? this.count(start, end) : null,
        unit: this.unit,
        preset: done ? this.matchPreset(range) ?? 'custom' : null,
      };
    }

    /* ---------- DOM ---------- */
    build() {
      const nav = (dir, label, icon) => {
        const b = make('button', `drp__nav drp__nav--${dir < 0 ? 'prev' : 'next'}`);
        b.type = 'button';
        b.dataset.nav = String(dir);
        b.setAttribute('aria-label', T(label));
        b.innerHTML = icon;
        return b;
      };
      this.frame = make('div', 'drp__frame');
      this.prevBtn = nav(-1, 'Previous month', ICON_PREV);
      this.nextBtn = nav(1, 'Next month', ICON_NEXT);
      this.track = make('div', 'drp__track');
      this.badge = make('div', 'drp__badge');
      this.badge.setAttribute('aria-hidden', 'true');
      this.badgeInner = make('span', 'drp__badge-in');
      this.badge.append(this.badgeInner);
      this.frame.append(this.prevBtn, this.nextBtn, this.track, this.badge);
      this.body.replaceChildren(this.frame);
      if (this.popover) {
        this.backdrop = make('div', 'drp__backdrop');
        this.root.append(this.backdrop);
      }
    }

    layout(align) {
      this.months = this.body.clientWidth >= TWO_MONTHS_MIN ? 2 : 1;
      const mi = monthIndex(this.focus);
      this.view = this.clampView(align === 'start' ? mi : mi - this.months + 1);
      this.render();
    }

    render(dir = 0) {
      const refocus = this.track.contains(document.activeElement);
      this.cells.clear();
      const months = [];
      for (let i = 0; i < this.months; i++) months.push(this.renderMonth(this.view + i, i));
      this.track.replaceChildren(...months);
      this.track.style.transform = '';
      this.track.classList.remove('is-from-next', 'is-from-prev');
      clearTimeout(this.slideTimer);
      this.sliding = false;
      if (dir && !reduceMotion.matches) {
        void this.track.offsetWidth;
        this.track.classList.add(dir > 0 ? 'is-from-next' : 'is-from-prev');
        this.sliding = true;
        this.slideTimer = setTimeout(this.endSlide, SLIDE_MS);
      }
      this.prevBtn.setAttribute('aria-disabled', String(this.view <= this.minView));
      this.nextBtn.setAttribute('aria-disabled', String(this.view >= this.maxView));
      this.syncTabIndex();
      this.paint();
      if (refocus) this.cells.get(this.focus)?.focus({ preventScroll: true });
    }

    renderMonth(mi, i) {
      const first = firstOf(mi);
      const total = lengthOf(mi);
      const { y, m, w } = partsOf(first);
      const lead = (w - WEEK_START + 7) % 7;
      const headId = `${this.id}-m${i}`;
      const wrap = make('div', 'drp__month');
      const caption = make('h3', 'drp__caption');
      caption.id = headId;
      caption.textContent = capitalize(fill('{month} {year}', { month: monthName(m), year: y }));
      const table = make('table', 'drp__grid');
      table.setAttribute('role', 'grid');
      table.setAttribute('aria-labelledby', headId);
      const head = table.createTHead().insertRow();
      for (let c = 0; c < 7; c++) {
        const wd = (WEEK_START + c) % 7;
        const th = document.createElement('th');
        th.scope = 'col';
        th.abbr = weekdayName(wd);
        th.textContent = weekdayName(wd).slice(0, 3);
        head.append(th);
      }
      const tbody = table.createTBody();
      for (let r = 0; r < 6; r++) {           // always six rows, so the height never jumps between months
        const tr = tbody.insertRow();
        for (let c = 0; c < 7; c++) {
          const td = tr.insertCell();
          const idx = r * 7 + c - lead;
          if (idx < 0 || idx >= total) continue;
          const day = first + idx;
          td.setAttribute('role', 'gridcell');
          if (c === 0 || idx === 0) td.classList.add('edge-l');
          if (c === 6 || idx === total - 1) td.classList.add('edge-r');
          const btn = make('button', 'drp__day');
          btn.type = 'button';
          btn.tabIndex = -1;
          btn.dataset.day = String(day);
          btn.textContent = String(idx + 1);
          let label = fmtLong(day);
          if (this.blocked.has(day)) { btn.classList.add('is-blocked'); label = fill('{date}, unavailable', { date: label }); }
          if (this.isDisabled(day)) btn.setAttribute('aria-disabled', 'true');
          if (day === this.today) btn.setAttribute('aria-current', 'date');
          btn.setAttribute('aria-label', label);
          td.append(btn);
          this.cells.set(day, btn);
        }
      }
      wrap.append(caption, table);
      return wrap;
    }

    syncTabIndex() {
      const first = firstOf(this.view);
      const last = firstOf(this.view + this.months) - 1;
      this.focus = this.clampDay(Math.min(Math.max(this.focus, first), last));
      for (const [day, btn] of this.cells) btn.tabIndex = day === this.focus ? 0 : -1;
    }

    endSlide() {
      clearTimeout(this.slideTimer);
      if (!this.sliding) return;
      this.sliding = false;
      this.track.classList.remove('is-from-next', 'is-from-prev');
      this.placeBadge();
    }

    paint() {
      const { start, end } = this.draft;
      const pending = start !== null && end === null;
      const previewing = pending && this.hover !== null && this.hover !== start;
      let a = start;
      let b = end ?? start;
      if (previewing) { a = Math.min(start, this.hover); b = Math.max(start, this.hover); }
      this.root.classList.toggle('is-previewing', previewing);
      this.root.classList.toggle('is-invalid', previewing && !this.validate(a, b).ok);
      const band = a !== null && b > a;
      for (const [day, btn] of this.cells) {
        const td = btn.parentElement;
        const inside = band && day >= a && day <= b;
        td.classList.toggle('in-band', inside);
        td.classList.toggle('is-start', inside && day === a);
        td.classList.toggle('is-end', inside && day === b);
        btn.classList.toggle('is-endpoint', day === start || day === end);
        btn.classList.toggle('is-ghost', previewing && day === this.hover);
        const selected = start !== null && (end !== null ? day >= start && day <= end : day === start);
        td.setAttribute('aria-selected', String(selected));
      }
      this.placeBadge();
    }

    /* ---------- Counter badge ---------- */
    placeBadge() {
      const { start, end } = this.draft;
      let day = null;
      let text = '';
      let count = null;
      let error = false;
      let settled = false;
      if (start !== null && end === null) {
        if (this.hover !== null && !(this.unit === 'nights' && this.hover === start)) {
          const a = Math.min(start, this.hover);
          const b = Math.max(start, this.hover);
          const v = this.validate(a, b);
          day = this.hover;
          error = !v.ok;
          count = v.ok ? v.count : null;
          text = v.ok ? countText(v.count, this.unit) : v.msg;
        }
      } else if (start !== null) {
        day = end;
        settled = true;
        count = this.count(start, end);
        text = countText(count, this.unit);
      }
      const btn = day === null || this.dragging || this.sliding ? null : this.cells.get(day);
      const badge = this.badge;
      if (!btn) { badge.classList.remove('is-visible'); return; }
      if (badge.dataset.text !== text) this.setBadgeText(text, count);
      badge.classList.toggle('is-error', error);

      const frame = this.frame.getBoundingClientRect();
      const cell = btn.getBoundingClientRect();
      const half = badge.offsetWidth / 2;
      const h = badge.offsetHeight;
      const cx = cell.left - frame.left + cell.width / 2;
      const x = Math.min(Math.max(cx, half), Math.max(half, this.frame.clientWidth - half));
      let y = cell.top - frame.top - BADGE_GAP - h;
      // A settled badge sits below its day when that spot is empty, so it never hides the date above
      let below = false;
      if (settled) {
        const td = btn.parentElement;
        const row = td.parentElement;
        const hasDay = r => !!(r && r.cells[td.cellIndex] && r.cells[td.cellIndex].firstElementChild);
        const yBelow = cell.bottom - frame.top + BADGE_GAP;
        if (hasDay(row.previousElementSibling) && !hasDay(row.nextElementSibling) && yBelow + h <= this.frame.clientHeight) {
          y = yBelow;
          below = true;
        }
      }
      badge.style.setProperty('--drp-arrow', `${Math.max(-half + 12, Math.min(half - 12, cx - x))}px`);
      const appearing = !badge.classList.contains('is-visible');
      if (appearing) badge.classList.add('no-move');   // first appearance lands in place instead of flying in
      badge.classList.toggle('is-below', below);
      badge.style.transform = `translate(${x - half}px, ${y}px)`;
      if (appearing) { void badge.offsetWidth; badge.classList.remove('no-move'); }
      badge.classList.add('is-visible');
    }

    setBadgeText(text, count) {
      const inner = this.badgeInner;
      const n = count === null ? '' : String(count);
      const at = n ? text.indexOf(n) : -1;
      if (at >= 0) {
        const num = make('b', 'drp__badge-n');
        num.textContent = n;
        inner.replaceChildren(text.slice(0, at), num, text.slice(at + n.length));
      } else {
        inner.textContent = text;
      }
      this.badge.dataset.text = text;
      if (!reduceMotion.matches) { inner.classList.remove('is-tick'); void inner.offsetWidth; inner.classList.add('is-tick'); }
    }

    shakeBadge() {
      if (reduceMotion.matches) return;
      this.badge.classList.remove('is-shake');
      void this.badge.offsetWidth;
      this.badge.classList.add('is-shake');
    }

    sweep() {
      if (reduceMotion.matches || this.draft.start === null) return;
      for (const [day, btn] of this.cells) btn.parentElement.style.setProperty('--i', String(Math.min(Math.max(day - this.draft.start, 0), SWEEP_STEPS)));
      this.root.classList.remove('is-sweep');
      void this.root.offsetWidth;
      this.root.classList.add('is-sweep');
      clearTimeout(this.sweepTimer);
      this.sweepTimer = setTimeout(() => this.root.classList.remove('is-sweep'), SWEEP_MS);
    }

    /* Fades only the strip edges that have more presets hidden behind them */
    syncPresetFade() {
      const strip = this.presetStrip;
      if (!strip) return;
      const max = strip.scrollWidth - strip.clientWidth;
      strip.classList.toggle('has-more-l', max > 1 && strip.scrollLeft > 1);
      strip.classList.toggle('has-more-r', max > 1 && strip.scrollLeft < max - 1);
    }

    /* Keeps the pressed preset visible when the presets become a horizontal strip */
    revealPreset(smooth) {
      const strip = this.presetStrip;
      if (!strip) return;
      this.syncPresetFade();
      const btn = this.presetButtons.find(b => b.getAttribute('aria-pressed') === 'true');
      if (!btn || strip.scrollWidth <= strip.clientWidth + 1) return;
      const b = btn.getBoundingClientRect();
      const s = strip.getBoundingClientRect();
      let left = strip.scrollLeft;
      if (b.left < s.left + PRESET_EDGE) left += b.left - s.left - PRESET_EDGE;
      else if (b.right > s.right - PRESET_EDGE) left += b.right - s.right + PRESET_EDGE;
      else return;
      if (typeof strip.scrollTo === 'function') strip.scrollTo({ left, behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto' });
      else strip.scrollLeft = left;
      this.syncPresetFade();
    }

    /* ---------- Outputs ---------- */
    refresh(sweep = false) {
      this.paint();
      if (sweep) this.sweep();
      const key = this.matchPreset(this.draft);
      for (const b of this.presetButtons) b.setAttribute('aria-pressed', String(b.dataset.preset === key));
      this.revealPreset(sweep);
      this.renderOutputs();
      this.renderSummary();
      this.renderActions();
    }

    renderOutputs() {
      const { start, end } = this.popover ? this.applied : this.draft;   // a popover trigger shows what was saved
      const done = start !== null && end !== null;
      for (const o of this.outputs) {
        let v = '';
        if (o.key === 'start' && start !== null) v = fmtDate(start);
        else if (o.key === 'end' && end !== null) v = fmtDate(end);
        else if (o.key === 'start-short' && start !== null) v = fmtShort(start);
        else if (o.key === 'end-short' && end !== null) v = fmtShort(end);
        else if (o.key === 'range' && done) v = fmtRange(start, end, true);
        else if (o.key === 'count' && done) v = countText(this.count(start, end), this.unit);
        o.el.textContent = v || T(o.empty);
        o.el.classList.toggle('is-empty', !v);
      }
    }

    renderSummary() {
      if (!this.summary) return;
      const { start, end } = this.draft;
      const nights = this.unit === 'nights';
      let text;
      if (start === null) text = T(nights ? 'Pick a check-in date' : 'Pick a start date');
      else if (end === null) text = T(nights ? 'Now pick a check-out date' : 'Now pick an end date');
      else text = `${fmtRange(start, end)} \u00b7 ${countText(this.count(start, end), this.unit)}`;
      this.summary.textContent = text;
      this.summary.classList.toggle('is-set', start !== null && end !== null);
    }

    renderActions() {
      const { start, end } = this.draft;
      const complete = start !== null && end !== null;
      const same = sameRange(this.draft, this.applied);
      if (this.applyBtn) {
        const applied = !this.popover && complete && same;
        this.applyBtn.setAttribute('aria-disabled', String(!complete || applied));
        this.applyBtn.classList.toggle('is-applied', applied);
        if (this.applyLabelEl && this.appliedLabel) this.applyLabelEl.textContent = T(applied ? this.appliedLabel : this.applyLabel);
      }
      if (this.cancelBtn && !this.popover) this.cancelBtn.setAttribute('aria-disabled', String(same));
      if (this.clearBtn) this.clearBtn.setAttribute('aria-disabled', String(start === null));
    }

    announce(message) { if (this.live) this.live.textContent = message; }
    emit(type, range = this.draft) { this.root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: this.value(range) })); }

    /* ---------- Actions ---------- */
    pick(day) {
      if (this.isDisabled(day)) { this.announce(T('That date is unavailable')); return; }
      const { start, end } = this.draft;
      if (start === null || end !== null) {
        this.before = { ...this.draft };
        this.draft = { start: day, end: null };
        this.hover = day;
        this.announce(fill('Start date {date}. Choose an end date.', { date: fmtDate(day) }));
        this.refresh();
        this.emit('drp:change');
        return;
      }
      if (day === start && this.unit === 'nights') { this.cancelPending(); return; }
      const a = Math.min(start, day);
      const b = Math.max(start, day);
      const v = this.validate(a, b);
      if (!v.ok) {
        this.hover = day;
        this.paint();
        this.shakeBadge();
        this.announce(v.msg);
        return;
      }
      this.draft = { start: a, end: b };
      this.before = null;
      this.hover = null;
      this.announce(fill('Selected {range}, {count}.', { range: fmtRange(a, b), count: countText(v.count, this.unit) }));
      this.refresh(true);
      this.emit('drp:change');
    }

    cancelPending() {
      this.draft = this.before ? { ...this.before } : { start: null, end: null };
      this.before = null;
      this.hover = null;
      this.announce(T('Selection cancelled'));
      this.refresh();
      this.emit('drp:change');
    }

    applyPreset(key) {
      const range = this.presetRange(key);
      const v = this.validate(range.start, range.end);
      if (!v.ok) { this.announce(v.msg); return; }
      this.draft = range;
      this.before = null;
      this.hover = null;
      this.reveal(range.end);
      this.announce(fill('Selected {range}, {count}.', { range: fmtRange(range.start, range.end), count: countText(v.count, this.unit) }));
      this.refresh(true);
      this.emit('drp:change');
    }

    reveal(day) {
      this.focus = this.clampDay(day);
      const view = this.clampView(monthIndex(this.focus) - this.months + 1);
      if (view !== this.view) {
        const dir = Math.sign(view - this.view);
        this.view = view;
        this.render(dir);
      } else {
        this.syncTabIndex();
      }
    }

    apply() {
      const { start, end } = this.draft;
      if (start === null || end === null) return;
      if (!this.popover && sameRange(this.draft, this.applied)) return;
      this.applied = { start, end };
      this.emit('drp:apply', this.applied);
      this.announce(T('Range applied.'));
      if (this.popover) this.close(true);
      else this.refresh();
    }

    cancel() {
      if (this.popover) { this.close(false); return; }
      if (sameRange(this.draft, this.applied)) return;
      this.draft = { ...this.applied };
      this.before = null;
      this.hover = null;
      if (this.draft.end !== null) this.reveal(this.draft.end);
      this.announce(T('Range reset.'));
      this.refresh(true);
      this.emit('drp:change');
    }

    clear() {
      if (this.draft.start === null) return;
      this.draft = { start: null, end: null };
      this.before = null;
      this.hover = null;
      this.announce(T('Selection cleared'));
      this.refresh();
      this.emit('drp:change');
    }

    navigate(dir) {
      const view = this.clampView(this.view + dir);
      if (view === this.view) return;
      this.view = view;
      this.focus = this.clampDay(shiftMonths(this.focus, dir));
      this.render(dir);
    }

    moveFocus(target) {
      const day = this.clampDay(target);
      const mi = monthIndex(day);
      let view = this.view;
      if (mi < view) view = mi;
      else if (mi > view + this.months - 1) view = mi - this.months + 1;
      view = this.clampView(view);
      this.focus = day;
      if (view !== this.view) {
        const dir = Math.sign(view - this.view);
        this.view = view;
        this.render(dir);
      } else {
        this.syncTabIndex();
      }
      this.cells.get(day)?.focus();
    }

    setHover(day) {
      if (day !== null && this.outOfBounds(day)) return;
      if (day === this.hover) return;
      this.hover = day;
      if (this.isPending()) this.paint();
    }

    /* ---------- Popover and sheet ---------- */
    show() {
      this.open = true;
      this.draft = { ...this.applied };
      this.before = null;
      this.hover = null;
      this.focus = this.clampDay(this.draft.start ?? this.today);
      this.root.classList.add('is-open');
      this.trigger.setAttribute('aria-expanded', 'true');
      this.syncSheet();
      this.layout('start');
      this.refresh();
      this.position();
      document.addEventListener('pointerdown', this.onOutside, true);
      requestAnimationFrame(() => { if (this.open) this.cells.get(this.focus)?.focus(); });
    }

    close(commit, refocus = true) {
      if (!this.open) return;
      this.open = false;
      if (!commit) this.draft = { ...this.applied };
      this.before = null;
      this.hover = null;
      this.root.classList.remove('is-open');
      this.trigger.setAttribute('aria-expanded', 'false');
      document.documentElement.classList.remove('drp-locked');
      document.removeEventListener('pointerdown', this.onOutside, true);
      this.refresh();
      if (refocus) this.trigger.focus();
    }

    onOutside(e) {
      if (!this.panel.contains(e.target) && !this.trigger.contains(e.target)) this.close(false, false);
    }

    syncSheet() {
      this.sheet = sheetQuery.matches;
      document.documentElement.classList.toggle('drp-locked', this.open && this.sheet);
    }

    position() {
      this.root.classList.remove('is-up');
      this.panel.style.removeProperty('--drp-shift');
      if (!this.popover || this.sheet) return;
      const box = this.root.getBoundingClientRect();
      const t = this.trigger.getBoundingClientRect();
      const h = this.panel.offsetHeight;
      const w = this.panel.offsetWidth;
      const vw = document.documentElement.clientWidth;
      if (t.bottom + h + VIEWPORT_EDGE > window.innerHeight && t.top - h - VIEWPORT_EDGE > 0) this.root.classList.add('is-up');
      const left = box.right - w;    // the panel is right-aligned to the trigger
      const shift = left < VIEWPORT_EDGE ? VIEWPORT_EDGE - left : Math.min(0, vw - VIEWPORT_EDGE - box.right);
      if (shift) this.panel.style.setProperty('--drp-shift', `${shift}px`);
    }

    trap(e) {
      const items = [...this.panel.querySelectorAll('button')].filter(b => b.tabIndex >= 0 && b.getClientRects().length);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    onResize() {
      const width = this.body.clientWidth;
      const months = width >= TWO_MONTHS_MIN ? 2 : 1;
      if (width > 0 && months !== this.months) {
        this.months = months;
        const mi = monthIndex(this.focus);
        let view = this.view;
        if (mi < view || mi > view + months - 1) view = mi - months + 1;
        this.view = this.clampView(view);
        this.render();
      } else {
        this.placeBadge();
      }
      this.revealPreset(false);
      if (this.open) this.position();
    }

    /* ---------- Events ---------- */
    bind() {
      const body = this.body;
      const dayOf = target => { const b = target.closest('[data-day]'); return b ? Number(b.dataset.day) : null; };

      body.addEventListener('click', e => {
        if (performance.now() < this.suppressClickUntil) return;
        const nav = e.target.closest('[data-nav]');
        if (nav) { if (nav.getAttribute('aria-disabled') !== 'true') this.navigate(Number(nav.dataset.nav)); return; }
        const day = dayOf(e.target);
        if (day !== null) this.pick(day);
      });
      body.addEventListener('pointerover', e => {
        if (e.pointerType === 'touch') return;
        const day = dayOf(e.target);
        if (day !== null) this.setHover(day);
      });
      body.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') this.setHover(null); });
      body.addEventListener('focusin', e => {
        const day = dayOf(e.target);
        if (day === null) return;
        this.focus = day;
        for (const [d, btn] of this.cells) btn.tabIndex = d === day ? 0 : -1;
        if (this.isPending()) this.setHover(day);
      });
      body.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const day = dayOf(e.target);
        if (day === null) return;
        const col = (partsOf(day).w - WEEK_START + 7) % 7;
        let next;
        switch (e.key) {
          case 'ArrowLeft': next = day - 1; break;
          case 'ArrowRight': next = day + 1; break;
          case 'ArrowUp': next = day - 7; break;
          case 'ArrowDown': next = day + 7; break;
          case 'Home': next = day - col; break;
          case 'End': next = day + 6 - col; break;
          case 'PageUp': next = shiftMonths(day, e.shiftKey ? -12 : -1); break;
          case 'PageDown': next = shiftMonths(day, e.shiftKey ? 12 : 1); break;
          default: return;
        }
        e.preventDefault();
        this.moveFocus(next);
      });
      this.track.addEventListener('animationend', e => { if (e.target === this.track) this.endSlide(); });

      // Touch swipe: the months follow the finger, then snap to the next or previous month
      body.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse') return;
        this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, active: false };
      });
      body.addEventListener('pointermove', e => {
        const d = this.drag;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!d.active) {
          if (Math.abs(dy) > SWIPE_START && Math.abs(dy) > Math.abs(dx)) { this.drag = null; return; }
          if (Math.abs(dx) < SWIPE_START) return;
          d.active = true;
          this.dragging = true;
          this.badge.classList.remove('is-visible');
          this.track.classList.add('is-dragging');
          try { body.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
        }
        d.dx = dx;
        if (!reduceMotion.matches) this.track.style.transform = `translateX(${dx * SWIPE_DAMPING}px)`;
      });
      const endDrag = e => {
        const d = this.drag;
        if (!d || d.id !== e.pointerId) return;
        this.drag = null;
        if (!d.active) return;
        this.dragging = false;
        this.suppressClickUntil = performance.now() + 400;
        this.track.classList.remove('is-dragging');
        this.track.style.transform = '';
        const dir = d.dx <= -SWIPE_THRESHOLD ? 1 : d.dx >= SWIPE_THRESHOLD ? -1 : 0;
        if (dir && this.clampView(this.view + dir) !== this.view) this.navigate(dir);
        else this.placeBadge();
      };
      body.addEventListener('pointerup', endDrag);
      body.addEventListener('pointercancel', endDrag);

      for (const b of this.presetButtons) b.addEventListener('click', () => this.applyPreset(b.dataset.preset));
      if (this.presetStrip) this.presetStrip.addEventListener('scroll', () => this.syncPresetFade(), { passive: true });
      if (this.applyBtn) this.applyBtn.addEventListener('click', () => this.apply());
      if (this.cancelBtn) this.cancelBtn.addEventListener('click', () => this.cancel());
      if (this.clearBtn) this.clearBtn.addEventListener('click', () => this.clear());
      if (this.closeBtn) this.closeBtn.addEventListener('click', () => this.close(false));
      if (this.trigger) this.trigger.addEventListener('click', () => (this.open ? this.close(false) : this.show()));

      this.root.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          if (this.isPending()) { e.preventDefault(); this.cancelPending(); }
          else if (this.open) { e.preventDefault(); this.close(false); }
        } else if (e.key === 'Tab' && this.open) {
          this.trap(e);
        }
      });

      if ('ResizeObserver' in window) new ResizeObserver(() => this.onResize()).observe(body);
      else window.addEventListener('resize', () => this.onResize());
      if (this.popover) {
        window.addEventListener('resize', () => { if (this.open) this.position(); });
        onMediaChange(sheetQuery, () => { if (this.open) { this.syncSheet(); this.position(); } });
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.placeBadge(); this.revealPreset(false); });
    }
  }

  const pickers = new Map();
  document.querySelectorAll(SELECTOR).forEach(root => pickers.set(root.id || `drp-${pickers.size}`, new DateRangePicker(root)));

  /* ---------- Demo wiring: the cards around the pickers ---------- */
  document.querySelectorAll('[data-meta-count]').forEach(countEl => {
    const picker = pickers.get(countEl.dataset.metaCount);
    if (!picker) return;
    const totalEl = countEl.parentElement.querySelector('[data-meta-total]');
    const show = d => {
      countEl.textContent = d.count === null ? '' : countText(d.count, d.unit);
      if (totalEl) totalEl.textContent = d.count === null ? '' : fill('{amount} total', { amount: money(d.count * NIGHTLY_RATE) });
    };
    picker.root.addEventListener('drp:apply', e => show(e.detail));
    show(picker.value(picker.applied));
  });

  const report = pickers.get('report');

  /* Revenue in range: invented daily figures, redrawn whenever the report picker applies a range */
  const trend = document.querySelector('[data-trend]');
  if (trend && report) {
    const q = sel => trend.querySelector(sel);
    const rangeEl = q('[data-trend-range]');
    const totalEl = q('[data-trend-total]');
    const deltaEl = q('[data-trend-delta]');
    const plotEl = q('[data-trend-plot]');
    const barsEl = q('[data-trend-bars]');
    const fromEl = q('[data-trend-from]');
    const stepEl = q('[data-trend-step]');
    const toEl = q('[data-trend-to]');
    const pct = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const revenueOf = day => {
      const noise = Math.abs(Math.sin(day * 12.9898) * 43758.5453) % 1;   // stable pseudo-random value per day
      const growth = Math.max(0.6, 1 + (day - 20000) * 0.0005);
      return REVENUE_BASE * REVENUE_SHAPE[partsOf(day).w] * growth * (0.82 + noise * 0.36);
    };
    const sum = (a, b) => { let s = 0; for (let d = a; d <= b; d++) s += revenueOf(d); return s; };

    const draw = (range, animate) => {
      const { start, end } = range;
      const empty = start === null || end === null;
      trend.classList.toggle('is-empty', empty);
      barsEl.classList.toggle('is-animated', animate && !reduceMotion.matches);
      if (empty) {
        rangeEl.textContent = T('Apply a range to see revenue');
        totalEl.textContent = '\u2014';
        deltaEl.textContent = '';
        fromEl.textContent = stepEl.textContent = toEl.textContent = '';
        plotEl.setAttribute('aria-label', T('Daily revenue chart'));
        barsEl.replaceChildren();
        return;
      }
      const n = end - start + 1;
      const total = sum(start, end);
      const prev = sum(start - n, start - 1);
      const delta = prev ? (total - prev) / prev * 100 : 0;
      const step = Math.ceil(n / TREND_MAX_BARS);
      const values = [];
      const days = [];
      for (let d = start; d <= end; d += step) {
        const last = Math.min(d + step - 1, end);
        values.push(sum(d, last) / (last - d + 1));
        days.push(d);
      }
      const peak = Math.max(...values);
      const peakIndex = values.indexOf(peak);
      barsEl.replaceChildren(...values.map((v, i) => {
        const bar = make('i', 'trend__bar');
        bar.style.setProperty('--h', `${Math.max(6, v / peak * 100).toFixed(1)}%`);
        bar.style.setProperty('--i', String(i));
        const w = partsOf(days[i]).w;
        if (i === peakIndex) bar.classList.add('is-peak');
        else if (step === 1 && (w === 0 || w === 6)) bar.classList.add('is-soft');
        return bar;
      }));

      const rangeText = fmtRange(start, end);
      rangeEl.textContent = `${rangeText} \u00b7 ${countText(n, 'days')}`;
      totalEl.textContent = money(total);
      deltaEl.textContent = `${delta < 0 ? '\u2212' : '+'}${pct.format(Math.abs(delta))}%`;
      deltaEl.classList.toggle('is-down', delta < 0);
      plotEl.setAttribute('aria-label', fill('{total} in revenue, {range}', { total: money(total), range: rangeText }));
      const sameYear = partsOf(start).y === partsOf(end).y;
      fromEl.textContent = start === end ? fmtDate(start) : sameYear ? fmtDayMonth(start) : fmtDate(start);
      stepEl.textContent = step === 1 ? T('Daily') : fill('{n}-day average', { n: step });
      toEl.textContent = start === end ? '' : fmtDate(end);
    };
    report.root.addEventListener('drp:apply', () => draw(report.applied, true));
    draw(report.applied, false);
  }

  /* Event payload: live readout of what the report picker dispatches */
  const log = document.querySelector('[data-log]');
  const logType = document.querySelector('[data-log-type]');
  if (log && logType && report) {
    const renderJson = obj => {
      const parts = [];
      const add = (text, cls) => { const s = make('span', cls); s.textContent = text; parts.push(s); };
      const keys = Object.keys(obj);
      add('{\n');
      keys.forEach((k, i) => {
        const v = obj[k];
        add('  ');
        add(`"${k}"`, 'log__key');
        add(': ');
        add(JSON.stringify(v), v === null ? 'log__null' : typeof v === 'number' ? 'log__num' : 'log__str');
        add(i < keys.length - 1 ? ',\n' : '\n');
      });
      add('}');
      log.replaceChildren(...parts);
    };
    const show = (type, detail, flash) => {
      renderJson(detail);
      logType.textContent = type;
      if (!flash) return;
      logType.classList.remove('is-flash');
      void logType.offsetWidth;
      logType.classList.add('is-flash');
    };
    report.root.addEventListener('drp:change', e => show('drp:change', e.detail, true));
    report.root.addEventListener('drp:apply', e => show('drp:apply', e.detail, true));
    show('drp:apply', report.value(report.applied), false);
  }
})();
