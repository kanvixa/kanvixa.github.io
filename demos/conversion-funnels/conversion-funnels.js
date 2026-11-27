/* Conversion Funnels — plain JavaScript, no dependencies, no network.
   Replace DATA.stages with your own numbers; every layout, the legend and the table read from it. */
const DATA = {
  eyebrow: 'Growth analytics · Last 30 days',
  title: 'Trial-to-paid conversion',
  unit: 'Users',
  countMs: 1200,                 // duration of the count-up
  stages: [                      // values must not increase from one stage to the next
    { label: 'Visited the site', short: 'Visited', value: 48200 },
    { label: 'Started a trial', short: 'Started trial', value: 12650 },
    { label: 'Activated a workspace', short: 'Activated', value: 7320 },
    { label: 'Invited a teammate', short: 'Invited team', value: 3980 },
    { label: 'Subscribed', short: 'Subscribed', value: 1840 }
  ]
};

/* Storefront translation: kxT and KX_LANG come from ../i18n.js. Without them everything stays in English. */
const T = window.kxT || ((s) => s);
const PT = window.KX_LANG === 'pt';
['eyebrow', 'title', 'unit'].forEach((k) => { DATA[k] = T(DATA[k]); });
DATA.stages.forEach((s) => { s.label = T(s.label); s.short = T(s.short); });

/* Geometry of the flow chart, in SVG user units. */
const FLOW = { width: 720, height: 320, top: 52, maxBar: 180, node: 14, left: 24, right: 80, lossRun: 100, lossDrop: 36 };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const S = DATA.stages, first = S[0].value;
const num = (v, d = 0) => Number(v).toLocaleString(PT ? 'pt-BR' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (a, b) => (b ? a / b * 100 : 0);
const color = (i) => `var(--s${(i % 5) + 1})`;
/* A number that counts up: the final value is in data-count, the text is written by countUp(). */
const count = (v, o = {}) => `<span data-count="${v}" data-d="${o.d || 0}" data-pre="${o.pre || ''}" data-suf="${o.suf || ''}"></span>`;

/* ---------- layout A: classic funnel ----------
   Widths use a square-root scale so the last stages stay visible; the numbers beside them are exact. */
function renderClassic() {
  const w = (v) => Math.sqrt(v / first) * 100;
  $('panel-classic').innerHTML = `<div class="cf-classic" role="img" aria-label="Classic funnel chart. The same figures are in the Funnel data table.">${S.map((s, i) => {
    const t = w(s.value), b = i < S.length - 1 ? w(S[i + 1].value) : t;
    const pts = `${50 - t / 2},0 ${50 + t / 2},0 ${50 + b / 2},100 ${50 - b / 2},100`;
    return `<div class="cf-row" style="--i:${i};--c:${color(i)}">
      <span class="cf-row-label">${esc(s.label)}</span>
      <span class="cf-shape"><svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false"><polygon points="${pts}"/></svg></span>
      <span><span class="cf-value">${count(s.value)}</span><br><span class="cf-sub">${i ? num(pct(s.value, S[i - 1].value), 1) + (PT ? '% da anterior' : '% of previous') : 'Entry stage'}</span></span>
    </div>`;
  }).join('')}</div>`;
}

/* ---------- layout B: step bars (linear scale) ---------- */
function renderBars() {
  $('panel-bars').innerHTML = `<div role="img" aria-label="Step bar chart. The same figures are in the Funnel data table.">${S.map((s, i) => `
    <div class="cf-bar-row" style="--i:${i};--c:${color(i)};--w:${pct(s.value, first).toFixed(2)}%">
      <span class="cf-row-label">${esc(s.label)}</span>
      <div class="cf-track"><div class="cf-fill"></div></div>
      <span class="cf-value">${count(s.value)}</span>
    </div>${i < S.length - 1 ? `<p class="cf-rate"><b>${count(pct(S[i + 1].value, s.value), { d: 1, suf: '%' })}</b> continued to the next step</p>` : ''}`).join('')}</div>`;
}

/* ---------- layout C: flow bands (linear scale) ---------- */
function renderFlow() {
  const F = FLOW, n = S.length;
  const step = n > 1 ? (F.width - F.left - F.right - F.node) / (n - 1) : 0;
  const h = (v) => Math.max(3, v / first * F.maxBar);
  let out = `<defs><linearGradient id="cf-loss-fade" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" style="stop-color:var(--rust);stop-opacity:.8"/><stop offset="1" style="stop-color:var(--rust);stop-opacity:0"/>
  </linearGradient></defs>`;
  S.forEach((s, i) => {
    const x = F.left + i * step, hi = h(s.value);
    out += `<text class="cf-t-name" x="${x}" y="20">${esc(s.short || s.label)}</text>
      <text class="cf-t-val" x="${x}" y="40" data-count="${s.value}" data-d="0" data-pre="" data-suf=""></text>
      <rect class="cf-node" x="${x}" y="${F.top}" width="${F.node}" height="${hi}" rx="2"/>`;
    if (i === n - 1) return;
    const hn = h(S[i + 1].value), xs = x + F.node, yA = F.top + hn, yB = F.top + hi;
    const xe = xs + F.lossRun, mid = xs + F.lossRun / 2, d = F.lossDrop, lost = s.value - S[i + 1].value;
    out += `<rect class="cf-keep" style="--i:${i}" x="${xs}" y="${F.top}" width="${step - F.node}" height="${hn}"/>
      <path class="cf-loss" style="--i:${i}" fill="url(#cf-loss-fade)" d="M${xs},${yA} C${mid},${yA} ${mid},${yA + d} ${xe},${yA + d} L${xe},${yB + d} C${mid},${yB + d} ${mid},${yB} ${xs},${yB} Z"/>
      <text class="cf-t-loss" x="${xs + 6}" y="${yB + d + 18}" data-count="${lost}" data-d="0" data-pre="−" data-suf=""></text>
      <text class="cf-t-sub" x="${xs + 6}" y="${yB + d + 34}">${num(pct(lost, s.value), 1)}${PT ? '% saíram aqui' : '% left here'}</text>`;
  });
  $('panel-flow').innerHTML = `<div class="cf-flow-scroll" tabindex="0" role="group" aria-label="Flow chart. On narrow screens it scrolls sideways.">
      <svg viewBox="0 0 ${F.width} ${F.height}" role="img" aria-label="Flow band chart. The same figures are in the Funnel data table.">${out}</svg>
    </div>
    <p class="cf-flow-note">Each dark bar is a stage. The green band shows the users who continued, and the fading band shows the users who left at that stage.</p>`;
}

/* ---------- summary: total, legend, table ---------- */
const LEGENDS = {
  classic: () => S.map((s, i) => [color(i), s.label]),
  bars: () => S.map((s, i) => [color(i), s.label]),
  flow: () => [['var(--ink)', 'Stage total'], ['var(--keep)', 'Continued to the next stage'], ['var(--rust)', 'Left at this stage']]
};
function renderLegend(name) {
  $('legend').innerHTML = LEGENDS[name]().map(([c, label]) => `<li><span class="cf-swatch" style="--c:${c}" aria-hidden="true"></span>${esc(label)}</li>`).join('');
}
function renderSummary() {
  const last = S[S.length - 1], total = pct(last.value, first);
  $('eyebrow').textContent = DATA.eyebrow;
  $('title').textContent = DATA.title;
  $('unitHead').textContent = DATA.unit;
  $('total').innerHTML = count(total, { d: 1, suf: '%' });
  $('totalSr').textContent = num(total, 1) + '%';
  $('totalNote').textContent = PT ? `${num(last.value)} de ${num(first)} ${DATA.unit.toLowerCase()} chegaram a "${last.label}".` : `${num(last.value)} of ${num(first)} ${DATA.unit.toLowerCase()} reached "${last.label}".`;
  $('rows').innerHTML = S.map((s, i) => `<tr>
      <th scope="row">${esc(s.label)}</th>
      <td class="cf-num">${num(s.value)}</td>
      <td class="cf-num">${i ? num(pct(s.value, S[i - 1].value), 1) + '%' : '—'}</td>
      <td class="cf-num">${num(pct(s.value, first), 1)}%</td>
    </tr>`).join('');
}

/* ---------- animation ---------- */
let raf = 0;
function countUp(els) {
  cancelAnimationFrame(raf);
  const write = (el, k) => { el.textContent = el.dataset.pre + num(el.dataset.count * k, +el.dataset.d) + el.dataset.suf; };
  if (reduced.matches) { els.forEach((el) => write(el, 1)); return; }
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / DATA.countMs), k = 1 - Math.pow(1 - p, 3);
    els.forEach((el) => write(el, k));
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  tick(t0);
}
function play(panel) {
  panel.classList.remove('is-in');
  void panel.offsetWidth;                 // restart the CSS transitions
  panel.classList.add('is-in');
  countUp([...panel.querySelectorAll('[data-count]'), ...$('total').querySelectorAll('[data-count]')]);
}

/* ---------- tabs ---------- */
const tabs = [...document.querySelectorAll('.cf-tab')];
function selectTab(tab, moveFocus) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  });
  if (moveFocus) tab.focus();
  renderLegend(tab.id.replace('tab-', ''));
  play($(tab.getAttribute('aria-controls')));
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(tab, false));
  tab.addEventListener('keydown', (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    selectTab(tabs[(to + tabs.length) % tabs.length], true);
  });
});

renderClassic();
renderBars();
renderFlow();
renderSummary();
selectTab(tabs[0], false);
