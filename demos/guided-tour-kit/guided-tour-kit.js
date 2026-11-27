/* Guided Tour Kit — plain JavaScript, no dependencies, no network.
   TOUR drives the tour and the help panel. SCREEN only fills the example screen. */
const TOUR = {
  autoStart: true,        // start the tour when the page loads
  spotlightPadding: 8,    // px of air around the target
  gap: 14,                // px between the spotlight and the balloon
  margin: 8,              // px kept between the balloon and the viewport edge
  steps: [
    { target: 'metrics', title: 'Follow the numbers that matter',
      body: 'These four figures summarize the health of every project. They are refreshed each time you open the page.' },
    { target: 'search', title: 'Find any project',
      body: 'Type part of a project name. The list below narrows as you type.' },
    { target: 'filter', title: 'Filter by status',
      body: 'Show only the projects that are on track, at risk or paused.' },
    { target: 'activity', title: 'See what changed',
      body: 'Recent activity lists the latest updates from your team, with the newest entry first.' },
    { target: 'help', title: 'Return to this guide at any time',
      body: 'Open Help to search these topics and restart the tour from the step you need.' }
  ]
};

const SCREEN = {
  brand: 'Harborline',
  metrics: [
    { label: 'Active projects', value: '24', note: '3 were started this month' },
    { label: 'On schedule', value: '87%', note: '21 of 24 projects' },
    { label: 'Open tasks', value: '312', note: '46 are due this week' },
    { label: 'Hours logged', value: '1,480', note: 'In the last 30 days' }
  ],
  projects: [
    { name: 'Customer portal redesign', owner: 'Priya Raman', progress: 72, status: 'On track' },
    { name: 'Billing service migration', owner: 'Daniel Okafor', progress: 41, status: 'At risk' },
    { name: 'Mobile onboarding flow', owner: 'Hannah Lind', progress: 88, status: 'On track' },
    { name: 'Data warehouse upgrade', owner: 'Marcus Chen', progress: 56, status: 'On track' },
    { name: 'Partner API version 3', owner: 'Sofia Alvarez', progress: 23, status: 'Paused' },
    { name: 'Accessibility audit', owner: 'Tom Becker', progress: 64, status: 'On track' },
    { name: 'Search relevance tuning', owner: 'Aiko Tanaka', progress: 35, status: 'At risk' },
    { name: 'Single sign-on rollout', owner: 'Grace Mbeki', progress: 92, status: 'On track' }
  ],
  activity: [
    { who: 'Hannah Lind', what: 'completed the task "Welcome screen copy".', when: '12 minutes ago' },
    { who: 'Daniel Okafor', what: 'changed the status of Billing service migration to At risk.', when: '48 minutes ago' },
    { who: 'Grace Mbeki', what: 'uploaded the rollout checklist.', when: '2 hours ago' },
    { who: 'Marcus Chen', what: 'logged 6 hours on Data warehouse upgrade.', when: '3 hours ago' },
    { who: 'Priya Raman', what: 'invited two reviewers to Customer portal redesign.', when: 'Yesterday' },
    { who: 'Tom Becker', what: 'closed 14 findings in Accessibility audit.', when: 'Yesterday' },
    { who: 'Sofia Alvarez', what: 'paused Partner API version 3.', when: '2 days ago' }
  ]
};

/* Storefront translation: kxT and KX_LANG come from ../i18n.js. Without them everything stays in English.
   Tour steps and project names are translated here, at the source, so both search boxes filter on the text on screen. */
const T = window.kxT || ((s) => s);
const PT = window.KX_LANG === 'pt';
TOUR.steps.forEach((s) => { s.title = T(s.title); s.body = T(s.body); });
SCREEN.projects.forEach((p) => { p.name = T(p.name); });

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, min, max) => Math.max(min, Math.min(v, Math.max(min, max)));

/* ---------- example screen ---------- */
$('brand').textContent = SCREEN.brand;
$('metrics').innerHTML = SCREEN.metrics.map((m) => `
  <li class="gt-metric">
    <p class="gt-metric-label">${esc(m.label)}</p>
    <p class="gt-metric-value">${esc(m.value)}</p>
    <p class="gt-metric-note">${esc(m.note)}</p>
  </li>`).join('');
$('activity').innerHTML = SCREEN.activity.map((a) => `
  <li><p><b>${esc(a.who)}</b> ${esc(a.what)}</p><p class="gt-act-time">${esc(a.when)}</p></li>`).join('');

function renderProjects() {
  const q = $('search').value.trim().toLowerCase(), s = $('filter').value;
  const list = SCREEN.projects.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!s || p.status === s));
  $('projects').innerHTML = list.length ? list.map((p) => `
    <li>
      <div class="gt-proj-main">
        <p class="gt-proj-name">${esc(p.name)}</p>
        <p class="gt-proj-meta">${esc(p.owner)} · ${p.progress}${PT ? '% concluído' : '% complete'}</p>
        <div class="gt-bar" aria-hidden="true"><i style="width:${p.progress}%"></i></div>
      </div>
      <span class="gt-status" data-s="${esc(p.status)}">${esc(p.status)}</span>
    </li>`).join('') : '<li class="gt-empty">No projects match your search.</li>';
  $('projCount').textContent = PT ? `${list.length} de ${SCREEN.projects.length} projetos exibidos` : `${list.length} of ${SCREEN.projects.length} projects shown`;
}
$('search').addEventListener('input', renderProjects);
$('filter').addEventListener('change', renderProjects);
renderProjects();

/* ---------- tour ---------- */
const layer = $('layer'), spot = $('spot'), pop = $('pop');
const nextBtn = $('nextBtn'), backBtn = $('backBtn');
let steps = [];          // the steps whose target is on screen right now
let index = -1;          // -1 means the tour is closed
let returnFocus = null;
let frame = 0;

const targetOf = (step) => document.querySelector(`[data-tour="${step.target}"]`);
const isActive = () => index >= 0;

/* Scrolls only the nearest scrolling ancestor. scrollIntoView() is avoided on purpose:
   inside an <iframe> it would also scroll the page that hosts the frame. */
function reveal(el) {
  let p = el.parentElement;
  while (p && !(/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight)) p = p.parentElement;
  if (!p) return;
  const r = el.getBoundingClientRect(), pr = p.getBoundingClientRect();
  const delta = r.height > pr.height ? r.top - pr.top - 16 : (r.top + r.height / 2) - (pr.top + pr.height / 2);
  p.scrollTo({ top: p.scrollTop + delta, behavior: reduced.matches ? 'auto' : 'smooth' });
}

function place() {
  if (!isActive()) return;
  const el = targetOf(steps[index]);
  if (!el) return;
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const r = el.getBoundingClientRect(), pad = TOUR.spotlightPadding, m = TOUR.margin;

  const left = clamp(r.left - pad, 2, vw - 2), top = clamp(r.top - pad, 2, vh - 2);
  const right = clamp(r.right + pad, 2, vw - 2), bottom = clamp(r.bottom + pad, 2, vh - 2);
  spot.style.left = left + 'px';
  spot.style.top = top + 'px';
  spot.style.width = (right - left) + 'px';
  spot.style.height = (bottom - top) + 'px';

  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let side = 'none', y = vh - ph - m;                    // fallback: docked at the bottom
  if (bottom + TOUR.gap + ph <= vh - m) { side = 'bottom'; y = bottom + TOUR.gap; }
  else if (top - TOUR.gap - ph >= m) { side = 'top'; y = top - TOUR.gap - ph; }
  const cx = (left + right) / 2;
  const x = clamp(cx - pw / 2, m, vw - pw - m);
  pop.dataset.side = side;
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  pop.style.setProperty('--arrow-x', clamp(cx - x, 22, pw - 22) + 'px');
}
function schedulePlace() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(place);
}

function go(i, moveFocus) {
  index = i;
  const step = steps[i], last = i === steps.length - 1;
  $('popCount').textContent = `${i + 1} ${PT ? 'de' : 'of'} ${steps.length}`;
  $('popTitle').textContent = step.title;
  $('popBody').textContent = step.body;
  backBtn.disabled = i === 0;
  nextBtn.textContent = last ? 'Finish' : 'Next';
  $('live').textContent = `${PT ? 'Etapa' : 'Step'} ${i + 1} ${PT ? 'de' : 'of'} ${steps.length}. ${step.title}. ${step.body}`;
  reveal(targetOf(step));
  place();
  if (moveFocus) nextBtn.focus({ preventScroll: true });
}

/* startAt: a step's target name or an index. moveFocus is false for the automatic start,
   so an embedded demo does not pull focus from the host page. */
function startTour(startAt, moveFocus) {
  closeHelp(false);
  steps = TOUR.steps.filter((s) => { const el = targetOf(s); return el && el.getClientRects().length; });
  if (!steps.length) return;
  let i = typeof startAt === 'string' ? steps.findIndex((s) => s.target === startAt) : startAt;
  if (!(i >= 0 && i < steps.length)) i = 0;
  returnFocus = moveFocus ? document.activeElement : null;
  layer.hidden = false;
  go(i, moveFocus);
}
function endTour() {
  if (!isActive()) return;
  index = -1;
  layer.hidden = true;
  $('live').textContent = 'The tour is closed. Open Help to start it again.';
  if (returnFocus && returnFocus.isConnected && returnFocus.getClientRects().length) returnFocus.focus();
  else if (layer.contains(document.activeElement)) $('helpBtn').focus();
  returnFocus = null;
}
const next = () => (index < steps.length - 1 ? go(index + 1, true) : endTour());
const back = () => { if (index > 0) go(index - 1, true); };

nextBtn.addEventListener('click', next);
backBtn.addEventListener('click', back);
$('skipBtn').addEventListener('click', endTour);
$('restartBtn').addEventListener('click', () => startTour(0, true));
window.addEventListener('resize', schedulePlace);
window.addEventListener('scroll', schedulePlace, true);   // capture: inner scrollers count too
window.addEventListener('load', schedulePlace);

/* ---------- help panel ---------- */
const help = $('help'), helpBtn = $('helpBtn'), helpSearch = $('helpSearch');

function renderHelp() {
  const q = helpSearch.value.trim().toLowerCase();
  const list = TOUR.steps.map((s, i) => ({ s, i })).filter(({ s }) => !q || (s.title + ' ' + s.body).toLowerCase().includes(q));
  $('helpList').innerHTML = list.map(({ s, i }) => `
    <li><button class="gt-topic" type="button" data-step="${esc(s.target)}">
      <span class="gt-topic-n" aria-hidden="true">${i + 1}</span>
      <span><strong>${esc(s.title)}</strong><span>${esc(s.body)}</span></span>
    </button></li>`).join('');
  $('helpEmpty').hidden = list.length > 0;
}
function openHelp() {
  help.hidden = false;
  helpBtn.setAttribute('aria-expanded', 'true');
  helpSearch.focus();
}
function closeHelp(moveFocus) {
  if (help.hidden) return;
  help.hidden = true;
  helpBtn.setAttribute('aria-expanded', 'false');
  if (moveFocus) helpBtn.focus();
}
helpBtn.addEventListener('click', () => (help.hidden ? openHelp() : closeHelp(true)));
$('helpClose').addEventListener('click', () => closeHelp(true));
helpSearch.addEventListener('input', renderHelp);
$('helpList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-step]');
  if (b) { startTour(b.dataset.step, true); returnFocus = helpBtn; }
});
document.addEventListener('pointerdown', (e) => {
  if (!help.hidden && !help.contains(e.target) && !helpBtn.contains(e.target)) closeHelp(false);
});
renderHelp();

/* ---------- keyboard ---------- */
document.addEventListener('keydown', (e) => {
  if (!isActive()) {
    if (e.key === 'Escape' && !help.hidden) closeHelp(true);
    return;
  }
  if (e.key === 'Escape') { e.preventDefault(); endTour(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  else if (e.key === 'Tab') {                           // keep focus inside the balloon
    const f = [...pop.querySelectorAll('button:not([disabled])')];
    const at = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus({ preventScroll: true });
  }
});

if (TOUR.autoStart) requestAnimationFrame(() => startTour(0, false));
