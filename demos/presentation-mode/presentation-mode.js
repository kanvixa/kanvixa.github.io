/* Presentation Mode — plain JavaScript, no dependencies, no network.
   REPORT is the only data. The title becomes the first slide and every section becomes one more slide.
   A section is { title, text, kind, caption, notes } plus the data of its figure:
   kind 'number' uses value; kinds 'bars', 'line' and 'donut' use data: [{ label, value }], unit and (line only) target. */
const REPORT = {
  eyebrow: 'Quarterly business review',
  title: 'Third quarter results',
  subtitle: 'A short report for the leadership meeting.',
  author: 'Prepared by the Finance team',
  date: 'October 2026',
  notes: 'Welcome the group and state the goal of the meeting: agree on the three priorities for the fourth quarter. The whole review takes about ten minutes, and questions are welcome at the end of each slide.',
  sections: [
    {
      title: 'Revenue grew for the third quarter in a row',
      text: 'Quarterly revenue reached 4.2 million, driven by renewals of annual contracts and by the new Business plan.',
      kind: 'number', value: '$4.2M',
      caption: 'Quarterly revenue, 18% above the second quarter.',
      notes: 'Start with the headline number. Mention that two thirds of the growth came from existing customers who renewed, and one third from new contracts. Pause here for questions about the revenue forecast.'
    },
    {
      title: 'New customers by quarter',
      text: 'The sales team signed 356 new customers, the highest number in the last four quarters.',
      kind: 'bars', unit: '',
      data: [{ label: 'Q4', value: 212 }, { label: 'Q1', value: 248 }, { label: 'Q2', value: 301 }, { label: 'Q3', value: 356 }],
      caption: 'New customers signed in each of the last four quarters.',
      notes: 'Point out the steady climb. The referral program started in the second quarter and explains most of the difference between the second and the third quarter.'
    },
    {
      title: 'Retention stayed above the target',
      text: 'Monthly retention stayed above the 90% target in every month of the last year and ended the quarter at 94%.',
      kind: 'line', unit: '%', target: 90,
      data: [
        { label: 'Oct', value: 91 }, { label: 'Nov', value: 91.5 }, { label: 'Dec', value: 90.6 }, { label: 'Jan', value: 91.8 },
        { label: 'Feb', value: 92.4 }, { label: 'Mar', value: 92.1 }, { label: 'Apr', value: 93 }, { label: 'May', value: 92.7 },
        { label: 'Jun', value: 93.4 }, { label: 'Jul', value: 93.1 }, { label: 'Aug', value: 93.8 }, { label: 'Sep', value: 94 }
      ],
      caption: 'Monthly customer retention against the 90% target.',
      notes: 'The dashed line is the target. December was the closest month to it, because of the yearly price review. The onboarding changes made in March are visible in the months that follow.'
    },
    {
      title: 'Revenue by plan',
      text: 'The Business plan now brings more than half of the revenue, and the Starter plan remains the main entry point.',
      kind: 'donut', unit: '%',
      data: [{ label: 'Business', value: 52 }, { label: 'Team', value: 31 }, { label: 'Starter', value: 17 }],
      caption: 'Share of quarterly revenue for each plan.',
      notes: 'Close with the mix of plans. Propose the priorities for the next quarter: keep retention above 93%, move Team customers to the Business plan, and repeat the referral program. Thank the group and open the discussion.'
    }
  ]
};

/* Language: inside the storefront, ../i18n.js sets window.KX_LANG and window.kxT. Without them everything stays in English. */
const pt = typeof window !== 'undefined' && window.KX_LANG === 'pt';
const T = (s) => (pt && window.kxT ? window.kxT(s) : s);
const num = (v) => (pt ? String(v).replace('.', ',') : v);   // decimal comma in Portuguese
if (pt) (function translate(o) { for (const k in o) { if (typeof o[k] === 'string') o[k] = T(o[k]); else if (o[k] && typeof o[k] === 'object') translate(o[k]); } })(REPORT);

const OPTIONS = {
  swipePx: 48,          // horizontal distance that counts as a swipe
  noteMs: 6000,         // how long a status message stays on screen
  outlineFile: pt ? 'roteiro-da-apresentacao.md' : 'presentation-outline.md'
};
const FIG_COLORS = ['var(--accent)', 'var(--fig-2)', 'var(--fig-3)', 'var(--fig-4)'];

/* ---------- pure helpers (no DOM) ---------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r = (n) => Math.round(n * 10) / 10;
const clampIndex = (i, n) => Math.max(0, Math.min(n - 1, i));
const fmtTime = (sec) => {
  const s = Math.max(0, Math.floor(sec)), m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
const buildSlides = (report) => [{ kind: 'title', title: report.title, notes: report.notes }].concat(report.sections);

/* The outline file: one heading per slide with its caption and its notes. */
function buildOutline(report) {
  const lines = [`# ${report.title}`, '', report.subtitle, '', `${report.author} · ${report.date}`, ''];
  buildSlides(report).forEach((s, i) => {
    lines.push(`## ${i + 1}. ${s.title}`, '');
    if (s.caption) lines.push(s.caption, '');
    lines.push(`${pt ? 'Notas' : 'Notes'}: ${s.notes || T('There are no notes for this slide.')}`, '');
  });
  return lines.join('\n');
}

/* ---------- figures: one small SVG per section, used in the report and in the slide ---------- */
const figureAlt = (s, name) => `${T(name)}. ${s.data.map((d) => `${d.label}: ${num(d.value)}${s.unit || ''}`).join(', ')}.${s.target ? ` ${pt ? 'Meta' : 'Target'}: ${num(s.target)}${s.unit || ''}.` : ''}`;

function figBars(s) {
  const W = 400, H = 200, max = Math.max(...s.data.map((d) => d.value)) || 1, band = W / s.data.length, bw = band * 0.56;
  return `<svg class="pm-fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(figureAlt(s, 'Bar chart'))}">${s.data.map((d, i) => {
    const h = d.value / max * (H - 60), x = band * i + (band - bw) / 2, y = H - 30 - h, mid = r(x + bw / 2);
    return `<rect class="pm-fig-bar${i === s.data.length - 1 ? ' is-accent' : ''}" x="${r(x)}" y="${r(y)}" width="${r(bw)}" height="${r(h)}" rx="4"/><text class="pm-fig-val" x="${mid}" y="${r(y - 8)}" text-anchor="middle">${esc(num(d.value) + (s.unit || ''))}</text><text class="pm-fig-lbl" x="${mid}" y="${H - 8}" text-anchor="middle">${esc(d.label)}</text>`;
  }).join('')}</svg>`;
}

function figLine(s) {
  const W = 400, H = 200, v = s.data.map((d) => d.value), n = v.length, unit = s.unit || '';
  const lo = Math.min(...v, s.target == null ? Infinity : s.target) - 2, hi = Math.max(...v, s.target == null ? -Infinity : s.target) + 2;
  const x = (i) => r(16 + (W - 76) * (n > 1 ? i / (n - 1) : 0.5)), y = (val) => r(26 + (H - 62) * (1 - (val - lo) / (hi - lo || 1)));
  const target = s.target == null ? '' : `<line class="pm-fig-target" x1="16" x2="${W - 60}" y1="${y(s.target)}" y2="${y(s.target)}"/><text class="pm-fig-lbl" x="${W - 54}" y="${y(s.target) + 4}">Target</text>`;
  return `<svg class="pm-fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(figureAlt(s, 'Line chart'))}">${target}
    <path class="pm-fig-line" d="${v.map((val, i) => (i ? 'L' : 'M') + x(i) + ',' + y(val)).join('')}"/>
    <circle class="pm-fig-dot" cx="${x(n - 1)}" cy="${y(v[n - 1])}" r="5"/>
    <text class="pm-fig-val" x="${x(n - 1)}" y="${y(v[n - 1]) - 12}" text-anchor="middle">${esc(num(v[n - 1]) + unit)}</text>
    <text class="pm-fig-lbl" x="16" y="${H - 8}">${esc(s.data[0].label)}</text>
    <text class="pm-fig-lbl" x="${x(n - 1)}" y="${H - 8}" text-anchor="middle">${esc(s.data[n - 1].label)}</text></svg>`;
}

function figDonut(s) {
  const R = 70, C = 2 * Math.PI * R, total = s.data.reduce((a, d) => a + d.value, 0) || 1, unit = s.unit || '';
  let acc = 0;
  const rings = s.data.map((d, i) => {
    const len = d.value / total * C, ring = `<circle class="pm-fig-ring" cx="100" cy="100" r="${R}" stroke="${FIG_COLORS[i % FIG_COLORS.length]}" stroke-dasharray="${r(len)} ${r(C - len)}" stroke-dashoffset="${r(-acc)}" transform="rotate(-90 100 100)"/>`;
    acc += len;
    return ring;
  }).join('');
  const top = s.data.reduce((a, d) => (d.value > a.value ? d : a), s.data[0]);
  return `<div class="pm-fig-donut"><svg class="pm-fig" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${rings}<text class="pm-fig-center" x="100" y="104" text-anchor="middle">${esc(num(top.value) + unit)}</text><text class="pm-fig-lbl" x="100" y="124" text-anchor="middle">${esc(top.label)}</text></svg>
    <ul class="pm-fig-legend">${s.data.map((d, i) => `<li><i style="background:${FIG_COLORS[i % FIG_COLORS.length]}" aria-hidden="true"></i><span>${esc(d.label)}</span><b>${esc(num(d.value) + unit)}</b></li>`).join('')}</ul></div>`;
}

function figure(s) {
  if (s.kind === 'bars') return figBars(s);
  if (s.kind === 'line') return figLine(s);
  if (s.kind === 'donut') return figDonut(s);
  return `<p class="pm-fig-num">${esc(s.value || '')}</p>`;
}

/* One slide. i is the slide index (0 is the title slide), n the number of slides, enter the entry animation class. */
function slideHTML(report, s, i, n, enter) {
  const cls = `pm-slide-in${enter ? ' ' + enter : ''}`;
  if (s.kind === 'title') {
    return `<div class="${cls} is-title"><p class="pm-kicker">${esc(report.eyebrow)}</p><span class="pm-rule" aria-hidden="true"></span><h2 class="pm-slide-title">${esc(s.title)}</h2><p class="pm-slide-sub">${esc(report.subtitle)}</p><p class="pm-slide-meta">${esc(report.author)} · ${esc(report.date)}</p></div>`;
  }
  return `<div class="${cls}"><p class="pm-kicker">${pt ? `Seção ${i} de ${n - 1}` : `Section ${i} of ${n - 1}`}</p><h2 class="pm-slide-title">${esc(s.title)}</h2><div class="pm-slide-body">${figure(s)}</div><p class="pm-slide-cap">${esc(s.caption || '')}</p></div>`;
}

/* ---------- the screen (DOM) ---------- */
function startPresentationMode() {
  const $ = (id) => document.getElementById(id);
  const el = {
    home: $('pmHome'), stage: $('pmStage'), deck: $('pmDeck'), present: $('pmPresent'), outline: $('pmOutline'), homeNote: $('pmHomeNote'),
    slide: $('pmSlide'), view: $('pmView'), prev: $('pmPrev'), next: $('pmNext'), count: $('pmCount'), timer: $('pmTimer'),
    progress: $('pmProgress'), fill: $('pmProgressFill'), notes: $('pmNotes'), notesText: $('pmNotesText'), notesBtn: $('pmNotesBtn'),
    grid: $('pmGrid'), gridBtn: $('pmGridBtn'), gridList: $('pmGridList'), gridClose: $('pmGridClose'), fsBtn: $('pmFsBtn'), exit: $('pmExit'),
    stageNote: $('pmStageNote'), live: $('pmLive')
  };
  const SLIDES = buildSlides(REPORT), N = SLIDES.length;
  const focus = (node) => { if (node) node.focus({ preventScroll: true }); };
  let index = 0, presenting = false, gridOpen = false, opener = null, startedAt = 0, timerId = 0, noteId = 0;

  /* A thumbnail: the slide as a picture, with a button laid over it. */
  const thumb = (s, i, label, caption) => `<li class="pm-thumb"><div class="pm-slide" aria-hidden="true">${slideHTML(REPORT, s, i, N, '')}</div>${caption ? `<p class="pm-thumb-label" aria-hidden="true">${i + 1} · ${esc(s.title)}</p>` : ''}<button type="button" class="pm-thumb-btn" data-go="${i}" aria-label="${esc(T(label) + ' ' + (i + 1) + ': ' + s.title)}">${caption ? '' : `<span class="pm-thumb-num" aria-hidden="true">${i + 1}</span>`}</button></li>`;

  /* ----- report view ----- */
  $('pmEyebrow').textContent = REPORT.eyebrow;
  $('pmTitle').textContent = REPORT.title;
  $('pmMeta').textContent = `${REPORT.subtitle} ${REPORT.author} · ${REPORT.date}`;
  $('pmReport').innerHTML = REPORT.sections.map((s, i) => `<article class="pm-sec"><div class="pm-sec-text"><p class="pm-kicker">${pt ? 'Seção' : 'Section'} ${i + 1}</p><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p></div><div class="pm-sec-fig">${figure(s)}<p class="pm-cap">${esc(s.caption || '')}</p></div></article>`).join('');
  $('pmPreview').innerHTML = slideHTML(REPORT, SLIDES[0], 0, N, '');
  $('pmPreviewText').textContent = pt
    ? `Slide 1 de ${N}. O título e cada seção do relatório viram um slide. Selecione um slide abaixo para começar por ele.`
    : `Slide 1 of ${N}. The title and each section of the report become one slide. Select a slide below to start from it.`;
  $('pmStrip').innerHTML = SLIDES.map((s, i) => thumb(s, i, 'Present from slide', false)).join('');
  el.gridList.innerHTML = SLIDES.map((s, i) => thumb(s, i, 'Go to slide', true)).join('');
  el.progress.setAttribute('aria-valuemax', N);

  function note(node, text) {
    node.textContent = text;
    clearTimeout(noteId);
    if (text) noteId = setTimeout(() => { node.textContent = ''; }, OPTIONS.noteMs);
  }

  /* ----- slides ----- */
  function show(dir) {
    const s = SLIDES[index];
    el.slide.innerHTML = slideHTML(REPORT, s, index, N, dir > 0 ? 'is-next' : dir < 0 ? 'is-prev' : '');
    el.slide.setAttribute('aria-label', `${index + 1} ${pt ? 'de' : 'of'} ${N}`);
    el.count.textContent = `${index + 1} / ${N}`;
    el.progress.setAttribute('aria-valuenow', index + 1);
    el.fill.style.width = ((index + 1) / N * 100) + '%';
    el.notesText.textContent = s.notes || T('There are no notes for this slide.');
    el.notes.scrollTop = 0;
    el.prev.setAttribute('aria-disabled', String(index === 0));
    el.next.setAttribute('aria-disabled', String(index === N - 1));
    el.gridList.querySelectorAll('[data-go]').forEach((b) => { if (+b.dataset.go === index) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    el.live.textContent = `Slide ${index + 1} ${pt ? 'de' : 'of'} ${N}: ${s.title}`;
  }
  function go(i) {
    const to = clampIndex(i, N);
    if (to === index) return;
    const dir = to > index ? 1 : -1;
    index = to;
    show(dir);
  }

  const tick = () => { el.timer.textContent = fmtTime((Date.now() - startedAt) / 1000); };

  function present(start) {
    if (presenting) return;
    presenting = true;
    opener = document.activeElement;
    index = clampIndex(start || 0, N);
    el.home.inert = true;
    el.home.setAttribute('aria-hidden', 'true');
    el.stage.hidden = false;
    startedAt = Date.now();
    tick();
    timerId = setInterval(tick, 1000);
    document.addEventListener('keydown', onKey);
    show(0);
    focus(el.next);
  }
  function exitPresent() {
    if (!presenting) return;
    presenting = false;
    clearInterval(timerId);
    document.removeEventListener('keydown', onKey);
    if (gridOpen) toggleGrid(false, true);
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    note(el.stageNote, '');
    el.stage.hidden = true;
    el.home.inert = false;
    el.home.removeAttribute('aria-hidden');
    focus(opener && document.contains(opener) ? opener : el.present);   // focus returns to the button that opened the presentation
  }

  function toggleNotes() {
    const on = el.notes.hidden;
    el.notes.hidden = !on;
    el.notesBtn.setAttribute('aria-pressed', String(on));
  }
  function toggleGrid(open, silent) {
    gridOpen = open;
    el.grid.hidden = !open;
    el.deck.inert = open;
    el.gridBtn.setAttribute('aria-expanded', String(open));
    if (silent) return;
    if (!open) { focus(el.gridBtn); return; }
    const cur = el.gridList.querySelector(`[data-go="${index}"]`);
    if (cur) {                                                        // bring the current slide into view by scrolling the list itself
      const li = cur.parentNode;
      el.gridList.scrollTop = Math.max(0, li.offsetTop - (el.gridList.clientHeight - li.offsetHeight) / 2);
      focus(cur);
    }
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen().catch(() => {}); return; }
    const fail = () => note(el.stageNote, T('Full screen is not available in this embedded view. The presentation continues inside the frame.'));
    if (!el.stage.requestFullscreen || document.fullscreenEnabled === false) { fail(); return; }
    try {
      const p = el.stage.requestFullscreen();
      if (p && p.catch) p.catch(fail);
    } catch (err) { fail(); }
  }
  document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === el.stage;
    el.fsBtn.setAttribute('aria-pressed', String(on));
    el.fsBtn.textContent = T(on ? 'Exit full screen' : 'Full screen');
  });

  /* ----- keyboard: focus stays inside the presentation while it is open ----- */
  function trapTab(e) {
    const scope = gridOpen ? el.grid : el.deck;
    const list = Array.from(scope.querySelectorAll('button, [tabindex="0"]')).filter((x) => !x.disabled && x.getClientRects().length);
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1], a = document.activeElement;
    if (!scope.contains(a)) { e.preventDefault(); focus(first); }
    else if (e.shiftKey && a === first) { e.preventDefault(); focus(last); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); focus(first); }
  }
  function onKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key, onButton = !!(e.target && e.target.closest && e.target.closest('button'));
    if (k === 'Tab') { trapTab(e); return; }
    if (k === 'Escape') { e.preventDefault(); if (gridOpen) toggleGrid(false); else exitPresent(); return; }
    if (k === 'g' || k === 'G') { e.preventDefault(); toggleGrid(!gridOpen); return; }
    if (gridOpen) {                                                   // arrows move between thumbnails
      const list = Array.from(el.gridList.querySelectorAll('[data-go]')), at = list.indexOf(document.activeElement);
      let to = -1;
      if (k === 'ArrowRight') to = Math.min(list.length - 1, at + 1);
      else if (k === 'ArrowLeft') to = Math.max(0, at - 1);
      else if (k === 'Home') to = 0;
      else if (k === 'End') to = list.length - 1;
      if (to >= 0) { e.preventDefault(); focus(list[to]); }
      return;
    }
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !onButton)) go(index + 1);
    else if (k === 'ArrowLeft' || k === 'PageUp') go(index - 1);
    else if (k === 'Home') go(0);
    else if (k === 'End') go(N - 1);
    else if (k === 'f' || k === 'F') toggleFullscreen();
    else if (k === 'n' || k === 'N') toggleNotes();
    else return;
    e.preventDefault();
  }

  /* ----- pointer: buttons and swipe ----- */
  el.present.addEventListener('click', () => present(0));
  $('pmStrip').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) present(+b.dataset.go); });
  el.prev.addEventListener('click', () => go(index - 1));
  el.next.addEventListener('click', () => go(index + 1));
  el.exit.addEventListener('click', exitPresent);
  el.notesBtn.addEventListener('click', toggleNotes);
  el.gridBtn.addEventListener('click', () => toggleGrid(!gridOpen));
  el.gridClose.addEventListener('click', () => toggleGrid(false));
  el.fsBtn.addEventListener('click', toggleFullscreen);
  el.gridList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    go(+b.dataset.go);
    toggleGrid(false, true);
    focus(el.next);
  });

  let downX = null, downY = 0;
  el.view.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; downX = e.clientX; downY = e.clientY; });
  el.view.addEventListener('pointerup', (e) => {
    if (downX === null) return;
    const dx = e.clientX - downX, dy = e.clientY - downY;
    downX = null;
    if (Math.abs(dx) > OPTIONS.swipePx && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? 1 : -1));
  });
  el.view.addEventListener('pointercancel', () => { downX = null; });

  /* ----- export: the outline as a Markdown file ----- */
  el.outline.addEventListener('click', () => {
    try {
      const url = URL.createObjectURL(new Blob([buildOutline(REPORT)], { type: 'text/markdown;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = OPTIONS.outlineFile;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      note(el.homeNote, pt ? `O roteiro foi baixado como ${OPTIONS.outlineFile}.` : `The outline was downloaded as ${OPTIONS.outlineFile}.`);
    } catch (err) {
      note(el.homeNote, T('The outline file could not be created in this browser.'));
    }
  });
}

if (typeof document !== 'undefined') startPresentationMode();
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { REPORT, fmtTime, clampIndex, buildSlides, buildOutline, figure, slideHTML };
}
