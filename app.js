// Prototype storefront. Static, no build. Routes: #/  #/item/<slug>  #/pricing  #/license
// Accounts (functions/README.md): #/account[/welcome|/google-error]  #/signin/<token>  #/admin. Without the /api functions
// (plain static server) the storefront works as before: signed out, free items open, paid items locked.
// ponytail: catalog lives in this file; move to a JSON/CMS when the real catalog passes ~50 items.
const BRAND = 'AI Library Hub'; // owner's choice on 2026-11-27, clearance notes in docs/NOMES.md
const BRAND_SLUG = 'ailibraryhub'; // domain, GitHub and npm scope; also fills {{brand}} in item file paths
document.title = `${BRAND} · Interfaces for developers and AI builders`;
document.querySelector('.brand').setAttribute('aria-label', `${BRAND}, home`);

// Language: saved choice, else the browser language. English is in the markup; pt.js carries Portuguese.
let LANG = null; try { LANG = localStorage.getItem('lang'); } catch {}
if (LANG !== 'pt' && LANG !== 'en') LANG = /^pt/i.test(navigator.language || '') ? 'pt' : 'en';
// The bilingual demos (hub and its 20 systems, the portfolio) read their own key on this origin: keep them in step.
try { localStorage.setItem('plaqueta-lang', LANG); localStorage.setItem('asset-tag-lang', LANG); } catch {}
const PT = LANG === 'pt' && window.PT ? window.PT : null;
document.documentElement.lang = PT ? 'pt-BR' : 'en';
const blurbOf = it => PT?.items[it.slug] || it.blurb;
const titleOf = it => PT?.titles[it.slug] || it.title;
const tagOf = t => PT?.tags[t] || t;
const t = s => PT?.ui[s] || s; // text that never enters the page (confirm, prompt); page text is translated by the observer below

const KINDS = { page: 'Pages', section: 'Sections', component: 'Components', animation: 'Animations', background: 'Backgrounds', '3d': '3D elements', system: 'Systems' };
const CREDITS = { S: 10, M: 20, L: 40, XL: 75 };
const TOOLS = [
  ['code', 'Code', 'Every file, with its path'],
  ['claude-code', 'Claude Code', 'Step-by-step task for the terminal agent'],
  ['cursor', 'Cursor', 'Instructions for Agent mode'],
  ['codex', 'Codex', 'Task spec with acceptance criteria'],
  ['lovable', 'Lovable', 'Chat prompt for Vite + React'],
];

// demo: true = real working demo in demos/<slug>/ ; otherwise a generated preview stands in.
const ITEMS = [
  { slug: 'objects-landing-3d', kind: 'section', tier: 'L', demo: true, title: 'Objects Landing 3D', blurb: 'Five modeled objects land on a platform as the page scrolls.', tags: ['three.js', 'scroll', 'chapters'] },
  { slug: 'screen-dive', kind: 'section', tier: 'L', demo: true, title: 'Screen Dive', blurb: 'The camera dives into a laptop screen and the screen becomes the app.', tags: ['three.js', 'view transitions', 'hero'] },
  { slug: 'screen-disassemble', kind: 'animation', tier: 'M', demo: true, title: 'Screen Disassemble', blurb: 'Interface screens break into pieces and reassemble into the next one.', tags: ['three.js', 'transition'] },
  { slug: 'reading-scroll-effects', kind: 'animation', tier: 'M', demo: true, title: 'Reading Scroll Effects', blurb: 'Five scroll effects for long reads: giant numeral, layered mini screen, pinned strip.', tags: ['scroll', 'editorial'] },
  { slug: 'chaptered-product-page', kind: 'page', tier: 'XL', title: 'Chaptered Product Page', word: 'Five', blurb: 'One hero object, five numbered chapters, background that shifts per chapter.', tags: ['three.js', 'product', 'scroll'] },
  { slug: 'guided-tour-kit', kind: 'system', tier: 'L', title: 'Guided Tour Kit', blurb: 'Overlay tour with spotlight and searchable help center. No backend needed.', tags: ['onboarding', 'react', 'a11y'] },
  { slug: 'route-world-map', kind: 'system', tier: 'L', title: 'Route World Map', blurb: 'Animated world map with arcs, extruded columns and auto-rotation.', tags: ['maplibre', 'dataviz'] },
  { slug: 'tv-wallboard', kind: 'system', tier: 'L', title: 'TV Wallboard', blurb: 'Full-screen carousel for office TVs with progress bar and live refresh.', tags: ['kiosk', 'react'] },
  { slug: 'app-shell', kind: 'system', tier: 'M', title: 'App Shell + Login', blurb: 'Sidebar on desktop, drawer on mobile, sign-in and password reset.', tags: ['saas', 'responsive'] },
  { slug: 'dashboard-viewer', kind: 'system', tier: 'L', title: 'Dashboard Viewer', blurb: 'Chart grid driven by props, with PDF and PowerPoint export.', tags: ['echarts', 'export'] },
  { slug: 'ai-assistant-chat', kind: 'system', tier: 'M', title: 'AI Assistant Chat', blurb: 'Two-column chat with history, shortcuts and an AI badge.', tags: ['chat', 'react'] },
  { slug: 'conversion-funnels', kind: 'section', tier: 'M', title: 'Conversion Funnels', blurb: 'Three animated funnel layouts for sales and outreach results.', tags: ['dataviz', 'css'] },
  { slug: 'presentation-mode', kind: 'system', tier: 'L', title: 'Presentation Mode', blurb: 'Turn any dashboard into slides, full screen, with PowerPoint export.', tags: ['slides', 'export'] },
  { slug: 'admin-four-ways', kind: 'system', tier: 'XL', title: 'Admin Panel, Four Ways', blurb: 'The same admin panel on Carbon, daisyUI, Tabler and Shoelace. Three themes.', tags: ['admin', 'themes', 'mobile'] },
  { slug: 'vanilla-ui-kit', kind: 'component', tier: 'L', title: 'Vanilla UI Kit', blurb: 'About 25 components in plain JavaScript. No build step.', tags: ['no-build', 'a11y'] },
  { slug: 'backend-timeline', kind: 'component', tier: 'M', title: 'Backend Timeline', blurb: 'Animated timeline that shows what the server did, request by request.', tags: ['explainer', 'js'] },
  { slug: 'label-tape', kind: 'animation', tier: 'S', title: 'Label Tape', blurb: 'A label-maker tape that prints your headline, feeds and cuts.', tags: ['css', 'hero'] },
  { slug: 'barcode-128', kind: 'component', tier: 'S', free: true, title: 'Barcode 128', blurb: 'Code 128 barcode generated as SVG. Zero dependencies.', tags: ['svg', 'utility'] },
  { slug: 'theme-engine', kind: 'component', tier: 'M', title: 'Theme Engine', blurb: 'Three concept themes plus high contrast, driven by CSS variables.', tags: ['css', 'tokens'] },
  { slug: 'topo-lines', kind: 'background', tier: 'S', free: true, title: 'Topo Lines', blurb: 'Slow contour lines for editorial and data pages. SVG only.', tags: ['svg', 'calm'] },
  { slug: 'earth-gradient', kind: 'background', tier: 'S', title: 'Earth Gradient', blurb: 'Sage-to-sand animated gradient with grain.', tags: ['css', 'shader'] },
  { slug: 'laptop-3d', kind: '3d', tier: 'L', title: 'Laptop, Modeled in Code', blurb: 'A laptop built from geometry, no model file. Swap the screen texture.', tags: ['three.js', 'no-assets'] },
  { slug: 'extruded-word', kind: '3d', tier: 'M', title: 'Extruded Word', blurb: 'A giant 3D word that sits behind your hero object.', tags: ['three.js', 'type'] },
  { slug: 'mini-kpi-card', kind: 'component', tier: 'S', free: true, title: 'Mini KPI Card', blurb: 'Metric, delta and sparkline in one card.', tags: ['dashboard', 'svg'] },
];

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const main = $('#main');
const priceLabel = it => it.free ? 'Free' : `${CREDITS[it.tier]} credits`;

// Accounts API (Pages Functions). A network failure or a non-JSON answer (static server, HTML fallback) = { ok: false, status: 0 }.
let me = { user: null }; // GET /api/me
let config = null; // GET /api/config; null = API unavailable
let lastRoute = '#/'; // page before the account pages, to come back to after signing in
let timer = 0; // polling on #/account/welcome
const access = () => me.access || { all: false, admin: false };
async function api(path, { method = 'GET', body } = {}) {
  try {
    const r = await fetch(path, { method, credentials: 'same-origin', signal: AbortSignal.timeout(10000),
      headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => null);
    return data ? { ok: r.ok, status: r.status, data } : { ok: false, status: 0, data: null };
  } catch { return { ok: false, status: 0, data: null }; }
}
async function loadSession() {
  const [m, c] = await Promise.all([api('/api/me'), api('/api/config')]);
  me = m.ok && m.data?.user ? m.data : { user: null };
  config = c.ok ? c.data : null;
  paintHeader();
}
function paintHeader() {
  $('[data-account]').textContent = me.user ? 'Account' : 'Sign in';
  $('[data-get-access]').hidden = !!access().all;
  $('[data-nav="admin"]').hidden = !access().admin;
}
// Where to land after signing in. Only storefront hash routes are kept, and only for 30 minutes (a link lives 20), so an
// abandoned attempt never sends a later sign-in somewhere old.
const okRoute = v => /^#\/[A-Za-z0-9/_-]{0,120}$/.test(v || '');
const NEXT_MS = 30 * 60000;
const readNext = () => {
  try {
    const [at, v] = (localStorage.getItem('signinNext') || '').split('|');
    return okRoute(v) && Date.now() - Number(at) < NEXT_MS ? v : null;
  } catch { return null; }
};
const saveNext = v => { try { localStorage.setItem('signinNext', `${Date.now()}|${v}`); } catch {} };
const takeNext = () => { const v = readNext(); try { localStorage.removeItem('signinNext'); } catch {} return v; };
// The page the visitor came from wins; a value left in localStorage by an abandoned sign-in is never reused here.
const backRoute = () => (/^#\/(item|pricing|admin)\//.test(lastRoute + '/') ? lastRoute : '#/account');
const sameSite = u => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };

const ERR = {
  invalid_email: 'Enter a valid e-mail address.',
  mail_off: 'Sign-in by e-mail is not available yet. Use Google or try again later.',
  invalid_token: 'This link expired or was already used. Request a new one.',
  signin: 'Sign in to continue.',
  not_found: 'The package for this item is being prepared. Try again later.',
  not_admin: 'This page is for administrators.',
  google_off: 'Google sign-in is not available yet.',
  origin: 'The request was blocked for security. Reload the page and try again.',
  bad_request: 'The request could not be processed. Check the data and try again.',
};
const UNAVAILABLE = 'The service is unavailable right now. Try again in a few minutes.';
// Message for a failed call, in parts: each part renders in its own element so pt.js matches it whole.
function errParts(r) {
  if (r.data?.error === 'too_many') {
    const s = Math.max(1, Math.ceil(Number(r.data.retryAfter) || 60));
    return ['Too many sign-in requests for this address.', s < 120 ? `Try again in ${s} second${s === 1 ? '' : 's'}.` : `Try again in ${Math.ceil(s / 60)} minutes.`];
  }
  return [ERR[r.data?.error] || UNAVAILABLE];
}
const parts = p => [].concat(p).map(x => `<span>${esc(x)}</span>`).join(' ');
function setMsg(el, p, err = false) { el.innerHTML = parts(p); el.classList.toggle('err', err); }

const PLAN = { free: 'Free', lifetime: 'Lifetime', builder: 'Builder' };
const PRODUCT = { lifetime: 'Lifetime', builder: 'Builder' };
const STATUS = { paid: 'Paid', refunded: 'Refunded', chargeback: 'Chargeback' };
const SOURCE = { purchase: 'Purchase', admin: 'Manual', credits: 'Credits' };
const KIND = { lifetime: 'Lifetime', builder: 'Builder', item: 'Item' };
const OUTCOME = { granted: 'Granted', revoked: 'Revoked', recorded: 'Recorded', ignored: 'Ignored', unmatched: 'Unmatched', duplicate: 'Duplicate', rejected: 'Rejected', error: 'Error', processing: 'Processing' };
const provider = p => ({ kiwify: 'Kiwify', creem: 'Creem', manual: 'Manual' }[p] || p || '');
const locale = () => (PT ? 'pt-BR' : 'en-US');
const fmtDate = iso => (iso ? new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const fmtTime = iso => (iso ? new Date(iso).toLocaleString(locale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
function money(cents, cur) {
  if (cents == null) return '';
  try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur || 'BRL' }).format(cents / 100); }
  catch { return `${(cents / 100).toFixed(2)} ${esc(cur)}`; }
}
// Cells arrive escaped or built from escaped parts. Lists grow, so every table sits in a .table-wrap that scrolls.
const table = (cols, rows, empty = 'No records yet.') => !rows.length ? `<p class="empty">${empty}</p>`
  : `<table class="table"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

function preview(it) {
  const k = it.kind;
  if (k === 'page') return `<div class="pv pv-page"><u></u><i>${esc(it.word || 'Page')}</i></div>`;
  if (k === 'section') return '<div class="pv pv-section"><i></i><i></i><i></i></div>';
  if (k === 'component') return `<div class="pv pv-component">${[70, 40, 90, 55, 80, 35, 60].map((h, n) => `<i style="height:${h}%;animation-delay:-${n * .4}s"></i>`).join('')}</div>`;
  if (k === 'animation') return '<div class="pv pv-animation"><i></i><i></i><i></i></div>';
  if (k === 'background') return '<div class="pv pv-background"></div>';
  if (k === '3d') return '<div class="pv pv-3d"><i></i></div>';
  return '<div class="pv pv-system"><i></i><b><s></s><s></s><s></s><s></s><s></s></b></div>';
}
// Demo thumbs come from demos/<slug>/thumb.(png|jpg); if neither exists the generated preview shows.
const thumb = it => it.thumb ? `<img src="demos/${it.slug}/${it.thumb}" alt="" loading="lazy">` : '';

function card(it) {
  return `<a class="card" href="#/item/${it.slug}">
    <div class="thumb">${it.thumb ? thumb(it) : preview(it)}<span class="badge ${it.demo ? 'live' : ''}">${it.free ? 'Free · live demo' : it.demo ? 'Live demo' : KINDS[it.kind].replace(/s$/, '')}</span>${it.fictional ? '<span class="chip-fictional">Fictional brand</span>' : ''}</div>
    <div class="meta"><div><b>${esc(titleOf(it))}</b><br><small>${esc(blurbOf(it))}</small></div><span class="price">${priceLabel(it)}</span></div>
  </a>`;
}

let filter = { kind: 'all', q: '' };
function explore() {
  main.innerHTML = `
  <section class="hero">
    <span class="eyebrow">Pages · sections · components · 3D · systems</span>
    <h1>Interfaces you can <em>ship</em> or <em>prompt</em>.</h1>
    <p class="lede">Every item comes with a live demo, the full source, and ready prompts for your AI agent. Read the code, or paste the prompt. Same library, both ways.</p>
    <div class="two-ways">
      <div class="way"><b>For developers</b><span>Plain files with clear paths, pinned dependencies and props you can change.</span></div>
      <div class="way"><b>For AI builders</b><span>One prompt per tool: Claude Code, Cursor, Codex and Lovable. Paste and run.</span></div>
    </div>
  </section>
  <div class="bar">
    <div class="chips" role="group" aria-label="Filter by type">
      ${[['all', 'All'], ...Object.entries(KINDS)].map(([k, l]) => `<button class="chip" type="button" data-kind="${k}" aria-pressed="${filter.kind === k}">${l}</button>`).join('')}
    </div>
    <input class="search" type="search" placeholder="Search the library" aria-label="Search the library" value="${esc(filter.q)}">
    <span class="count" aria-live="polite"></span>
  </div>
  <div class="grid"></div>`;
  const draw = () => {
    const q = filter.q.toLowerCase();
    const list = ITEMS.filter(it => (filter.kind === 'all' || it.kind === filter.kind) && (!q || (it.title + titleOf(it) + it.blurb + blurbOf(it) + it.tags.join(' ') + it.tags.map(tagOf).join(' ')).toLowerCase().includes(q)));
    $('.grid').innerHTML = list.map(card).join('') || '<p class="lede">No items match this filter.</p>';
    $('.count').textContent = `${list.length} of ${ITEMS.length} items`;
  };
  main.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => {
    filter.kind = b.dataset.kind;
    main.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', x === b));
    draw();
  });
  $('.search').oninput = e => { filter.q = e.target.value; draw(); };
  draw();
}

async function item(slug) {
  const it = ITEMS.find(x => x.slug === slug);
  if (!it) return explore();
  // items/<slug>/item.json (optional) carries the real package details.
  const info = await fetch(`items/${slug}/item.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  const files = info?.files?.length ? info.files.map(f => String(f.path || f).replaceAll('{{brand}}', BRAND_SLUG)) : null;
  const deps = info?.dependencies?.map(d => typeof d === 'string' ? d : [d.name || d.package, d.version].filter(Boolean).join(' ')).join(', ');
  const all = access().all;
  main.innerHTML = `
  <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Library</a> / ${KINDS[it.kind]} / ${esc(titleOf(it))}</nav>
  <div class="item">
    <section class="stage" aria-label="Live demo">
      <div class="stage-bar"><span>${it.demo ? 'Live demo · scroll inside' : 'Preview · demo not built yet'}</span>
        <div class="sizes" role="group" aria-label="Viewport">
          ${['desktop', 'tablet', 'mobile'].map((s, n) => `<button type="button" data-size="${s}" aria-pressed="${n === 0}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}
        </div>
      </div>
      <div class="frame-wrap" data-size="desktop">
        ${it.demo ? `<iframe src="demos/${slug}/index.html" title="${esc(titleOf(it))} live demo" ></iframe>` : `<div class="thumb">${preview(it)}</div>`}
      </div>
      ${it.fictional ? '<p class="fictional-note">Demo content: the brand names, logos, products, people, testimonials and figures in this demo are invented to show the layout and do not represent real companies, products or people; any resemblance is unintentional. The license covers the layout and the code, not the right to use these names or images. Replace them before you publish.</p>' : ''}
    </section>
    <aside class="side">
      <span class="eyebrow">${KINDS[it.kind]}</span>
      <h1 class="h1">${esc(titleOf(it))}</h1>
      <p>${esc(PT ? blurbOf(it) : info?.description || it.blurb)}</p>
      <div class="tags">${(info?.tags || it.tags).map(t => `<span>${esc(tagOf(t))}</span>`).join('')}</div>
      <div class="box">
        <header><span>Copy and integrate</span><span class="price">${priceLabel(it)}</span></header>
        <ul class="rows">
          ${TOOLS.map(([id, name, sub]) => `<li><div><b>${name}</b><small>${sub}</small></div><button class="btn" type="button" data-tool="${id}">Open</button></li>`).join('')}
        </ul>
      </div>
      <div class="box">
        <header><span>In the package</span></header>
        <dl class="facts">
          <div><dt>Files</dt><dd>${files ? files.map(esc).join('<br>') : 'Listed at launch'}</dd></div>
          <div><dt>Dependencies</dt><dd>${esc(deps || 'Listed at launch')}</dd></div>
          <div><dt>License</dt><dd>Commercial, client work included</dd></div>
        </dl>
        ${it.locked && all ? `<div class="box-actions"><a class="btn" href="/api/items/${encodeURIComponent(slug)}/download" download>Download package (.zip)</a></div>` : ''}
      </div>
      ${all ? '' : '<a class="btn btn-solid" href="#/pricing">Unlock the library</a>'}
    </aside>
  </div>`;
  main.querySelectorAll('[data-size]').forEach(b => b.onclick = () => {
    $('.frame-wrap').dataset.size = b.dataset.size;
    main.querySelectorAll('[data-size]').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  main.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => openSheet(it, b.dataset.tool, files));
  scrollTo({ top: 0, behavior: 'instant' }); // the item renders after an await, so reset the scroll here too
}

const LOCKED = 'This item is part of the paid library. The live demo is open; the source files and the prompt pack unlock with a plan.\n\nFree items open here in full, code and prompts included.';
const sheet = $('#sheet');
async function openSheet(it, tool, files) {
  const name = TOOLS.find(x => x[0] === tool)[1];
  let text, note = 'In the real store this unlocks with credits or a plan.', actions = '', locked = !!it.locked;
  // Paid item with access: the content comes from the API (R2), never from the public files.
  if (it.locked && access().all) {
    const r = await fetch(`/api/items/${encodeURIComponent(it.slug)}/${tool === 'code' ? 'code' : `prompts/${tool}`}`, { credentials: 'same-origin' }).catch(() => null);
    if (r?.ok) { text = await r.text(); locked = false; note = tool === 'code' ? 'Included in your access.' : 'Included in your access. Prompts stay in English on purpose.'; }
    else if (r?.status === 401) { me = { user: null }; paintHeader(); text = 'Your session ended. Sign in again to open this item.'; note = 'Paid item.'; }
    else if (r?.status !== 403) { text = r?.status === 404 ? ERR.not_found : UNAVAILABLE; note = 'Paid item.'; actions = ' '; }
  }
  // Locked items (public build): the demo is open, code and prompts are not served.
  if (locked && !text) { text = LOCKED; note = 'Paid item.'; }
  if (locked && !actions) actions = `${me.user ? '' : `<a class="btn" href="#/account" data-next="#/item/${it.slug}">Sign in</a>`}<a class="btn btn-solid" href="#/pricing">Get Lifetime</a>`;
  if (!it.locked) {
    // Free items in the public build list their real files in it.sources: show the code itself, not only the paths.
    if (tool === 'code') text = it.sources ? (await Promise.all(it.sources.map(async p => `/* ===== ${p} ===== */\n${/\.(html|css|m?js|json|svg|txt|md)$/i.test(p)
      ? await fetch(p).then(r => r.ok ? r.text() : '(not available)').catch(() => '(not available)') : '(binary file: download it from the demo folder)'}`))).join('\n\n')
      : (files || []).join('\n') || null;
    else text = await fetch(`items/${it.slug}/prompts/${tool}.md`).then(r => r.ok ? r.text() : null).catch(() => null);
  }
  if (!text && !it.locked) { text = 'The package for this item has not been written yet. Items marked Live demo carry the full prompt pack.'; note = 'Prototype placeholder.'; }
  $('#sheet-title').textContent = `${titleOf(it)} · ${name}`;
  $('#sheet-body').textContent = text;
  $('#sheet-note').textContent = note;
  $('#sheet-actions').innerHTML = actions.trim();
  $('[data-copy]').hidden = locked;
  sheet.showModal();
}
$('[data-close]').onclick = () => sheet.close();
$('[data-copy]').onclick = async e => {
  try { await navigator.clipboard.writeText($('#sheet-body').textContent); e.target.textContent = 'Copied'; }
  catch { e.target.textContent = 'Copy unavailable'; }
  setTimeout(() => e.target.textContent = 'Copy', 1600);
};
// Sign in / Get Lifetime from the sheet: remember the item, close the dialog and follow the link.
$('#sheet-actions').onclick = e => {
  const a = e.target.closest('a');
  if (!a) return;
  if (a.dataset.next) saveNext(a.dataset.next);
  sheet.close();
};

// Prices are the proposal in docs/PLANO.md, not final. Lifetime is sold at launch; Builder (credits) is phase 2.
function pricing() {
  const mine = LANG === 'pt' ? 'BRL' : 'USD';
  const list = (config?.checkout || []).slice().sort((x, y) => (x.currency !== mine) - (y.currency !== mine));
  const via = c => c.currency === 'BRL' ? 'Pix or card, charged in BRL' : c.currency === 'USD' ? 'Card, charged in USD' : c.currency;
  const buy = me.plan === 'lifetime' ? '<button class="btn" type="button" disabled>You already have Lifetime</button>'
    : list.length ? list.map(c => `<div class="buy"><a class="btn btn-solid" href="/api/checkout/${encodeURIComponent(c.provider)}">Get Lifetime</a>
        <small><span>${esc(via(c))}</span>${c.price ? ` <b>${esc(c.price)}</b>` : ''}</small></div>`).join('')
    : '<button class="btn" type="button" disabled>Sales open soon</button>';
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Pricing</span><h1>Pay once to build. Subscribe to prompt.</h1>
  <p class="lede">Developers usually want the files forever. AI builders usually want a low monthly price. Pick the one that fits how you work.</p></section>
  <div class="plans">
    <article class="plan"><h2>Free</h2><p class="for">Try the library</p><div class="amount">$0</div>
      <ul><li>Every live demo, no account</li><li>Open items with full code and prompts</li><li>A free account keeps your purchases and access</li></ul>
      <a class="btn" href="#/">Browse the library</a></article>
    <article class="plan pick"><h2>Builder</h2><p class="for">For people who build with AI</p><div class="amount">$12 <small>per month</small></div>
      <ul><li>250 credits every week</li><li>Prompts for Claude Code, Cursor, Codex and Lovable</li><li>Commercial license, client work included</li><li>Cancel any time</li></ul>
      <button class="btn" type="button" disabled>Coming soon</button></article>
    <article class="plan"><h2>Lifetime</h2><p class="for">For developers and studios</p><div class="amount">$149 <small>once, launch price</small></div>
      <ul><li>Every item, code and prompts, no credit limit</li><li>All future items and updates</li><li>Commercial license, client work included</li><li>$199 after launch</li></ul>
      ${buy}</article>
  </div>`;
}

function license() {
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">License</span><h1>Use it in real work.</h1></section>
  <div class="prose">
    <h2>What you can do</h2><p>Use any item in unlimited personal, commercial and client projects. Change the code as much as you need.</p>
    <h2>What you cannot do</h2><p>Resell or redistribute the items as a library, template pack or competing catalog.</p>
    <h2>Third-party parts</h2><p>Each item lists its dependencies and their licenses. Open-source parts keep their own license and notices.</p>
    <h2>Demo content</h2><p>Brand names, logos, products, people, testimonials, prices and figures in the demos are fictional sample content made to show the layout. They are not affiliated with, sponsored or endorsed by any real company or person, and any resemblance is unintentional. The license covers the layout and the code; it grants no right to use the sample names, logos or images as trademarks. Replace all sample content before you publish, never present sample testimonials as real, and search the trademark office before you adopt any name as your own brand. If someone points out a resemblance to a real brand or person, we will change the item.</p>
    <p>This page is a draft for the prototype and is not legal text.</p>
  </div>`;
}

// Sign-in card: Google (when configured) or a one-time link by e-mail. No password anywhere.
function signinCard(note = '', noteIsError = false) {
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Sign in or create your account</h1>
  <p class="lede">${config?.google ? 'No password. Continue with Google or get a one-time link by e-mail.' : 'No password. Get a one-time sign-in link by e-mail.'}</p></section>
  <section class="box signin">
    ${note ? `<p class="note${noteIsError ? ' err' : ''}">${parts(note)}</p>` : ''}
    <div class="signin-body">
      ${config?.google ? `<a class="btn btn-solid" href="/api/auth/google?next=${encodeURIComponent(backRoute())}" data-google>Continue with Google</a><p class="or"><span>or</span></p>` : ''}
      <form class="form" data-email novalidate>
        <label for="signin-email">E-mail address</label>
        <div class="form-row"><input class="input" id="signin-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com">
          <button class="btn ${config?.google ? '' : 'btn-solid'}" type="submit">E-mail me a link</button></div>
        <p class="msg" role="status" aria-live="polite"></p>
      </form>
    </div>
  </section>`;
  const form = $('[data-email]'), msg = $('.msg', form), btn = $('button', form);
  const g = $('[data-google]');
  if (g) g.onclick = () => saveNext(backRoute());
  form.onsubmit = async e => {
    e.preventDefault();
    const email = $('#signin-email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg(msg, ERR.invalid_email, true);
    btn.disabled = true;
    setMsg(msg, 'Sending the link.');
    saveNext(backRoute());
    const r = await api('/api/auth/email', { method: 'POST', body: { email, lang: LANG } });
    btn.disabled = false;
    if (!r.ok) return setMsg(msg, errParts(r), true);
    if (!$('.signin')) return; // the visitor left the page while the link was being sent
    $('.signin').innerHTML = `<div class="signin-body">
      <h2>Check your inbox</h2>
      <p><span>We sent a sign-in link to</span> <b>${esc(email)}</b><span>.</span></p>
      <p>It expires in 20 minutes and works once.</p>
      ${r.data.devLink && sameSite(r.data.devLink) ? `<p class="note">Development mode: no e-mail was sent.</p><a class="btn btn-solid" href="${esc(r.data.devLink)}">Open the sign-in link</a>` : ''}
      <button class="btn" type="button" data-again>Use another e-mail</button></div>`;
    $('[data-again]').onclick = () => signinCard();
  };
}

async function account(sub) {
  if (!me.user) return signinCard(sub === 'google-error' ? 'Google sign-in did not complete. Try again or use the e-mail link.'
    : sub === 'welcome' ? 'Sign in with the e-mail used at checkout to see your access.' : '', sub === 'google-error');
  const a = access(), u = me.user;
  const life = (me.entitlements || []).find(e => e.kind === 'lifetime' && !e.revokedAt);
  const waiting = sub === 'welcome' && !a.all;
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Your account</h1></section>
  ${waiting ? '<p class="note notice">Payment received by the platform. Access opens as soon as the confirmation arrives, usually within a minute. This page updates on its own.</p>' : ''}
  <div class="account">
    <section class="box">
      <header><span>Profile</span><span class="price">${PLAN[me.plan] || 'Free'}</span></header>
      <form class="form" data-profile>
        <label for="account-name">Name</label>
        <div class="form-row"><input class="input" id="account-name" maxlength="80" autocomplete="name" value="${esc(u.name || '')}">
          <button class="btn" type="submit">Save</button></div>
        <p class="msg" role="status" aria-live="polite"></p>
      </form>
      <dl class="facts">
        <div><dt>E-mail</dt><dd>${esc(u.email)}</dd></div>
        <div><dt>Plan</dt><dd>${PLAN[me.plan] || 'Free'}</dd></div>
        ${life ? `<div><dt>Lifetime since</dt><dd>${fmtDate(life.startsAt)}</dd></div>` : ''}
        ${a.admin ? '<div><dt>Role</dt><dd>Administrator</dd></div>' : ''}
        <div><dt>Credits</dt><dd>Arrive with the Builder plan</dd></div>
      </dl>
    </section>
    <section class="box">
      <header><span>Purchases</span></header>
      <div class="table-wrap">${table(['Date', 'Product', 'Platform', 'Amount', 'Status'], (me.purchases || []).map(p => [
        fmtDate(p.paidAt || p.refundedAt), esc(PRODUCT[p.productCode] || p.productCode || ''), esc(provider(p.provider)), money(p.amountCents, p.currency), esc(STATUS[p.status] || p.status)]), 'No purchases yet.')}</div>
    </section>
  </div>
  <div class="actions">${a.admin ? '<a class="btn" href="#/admin">Admin panel</a>' : ''}<button class="btn" type="button" data-logout>Sign out</button></div>`;
  takeNext(); // signed in: a return route left by an earlier sign-in attempt is spent
  const form = $('[data-profile]'), msg = $('.msg', form), save = $('button[type="submit"]', form);
  form.onsubmit = async e => {
    e.preventDefault();
    const name = $('#account-name').value.trim();
    if (!name || name.length > 80) return setMsg(msg, 'Enter a name with 1 to 80 characters.', true);
    save.disabled = true;
    const r = await api('/api/me', { method: 'PATCH', body: { name } });
    save.disabled = false;
    if (!r.ok) return setMsg(msg, errParts(r), true);
    if (r.data?.user) me = r.data;
    setMsg(msg, 'Saved.');
  };
  $('[data-logout]').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST', body: {} });
    me = { user: null };
    paintHeader();
    route();
  };
  // Kiwify thank-you page: the webhook usually lands within seconds; check every 5 s for 2 minutes.
  if (waiting) {
    const until = Date.now() + 120000, here = location.hash;
    timer = setInterval(async () => {
      const r = await api('/api/me');
      if (location.hash !== here) return; // the visitor moved on while the call was out: never pull them back
      if (r.ok && r.data?.user) me = r.data;
      if (access().all || Date.now() > until) { clearInterval(timer); paintHeader(); location.replace('#/account'); }
    }, 5000);
  }
}

let verifying = '';
async function signin(token, confirmed = false) {
  if (!token) return signinCard();
  if (verifying === token) return; // the link works once: never post it twice
  verifying = token;
  main.innerHTML = '<section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Signing you in</h1></section>';
  const r = await api('/api/auth/verify', { method: 'POST', body: confirmed ? { token, confirm: true } : { token } });
  verifying = '';
  // Link opened in another browser than the one that asked for it: show whose account it opens and wait for a click.
  if (r.status === 409 && r.data?.error === 'confirm') {
    main.innerHTML = `
    <section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Confirm the sign-in</h1>
    <p class="lede">This link was opened in a different browser from the one that asked for it.</p></section>
    <section class="box signin"><div class="signin-body">
      <p><span>This link signs in to the account</span> <b>${esc(r.data.email || '')}</b><span>.</span></p>
      <p>Continue only if this is your e-mail address. If someone sent you this link, do not continue.</p>
      <button class="btn btn-solid" type="button" data-confirm>Continue</button>
    </div></section>`;
    $('[data-confirm]').onclick = () => signin(token, true);
    return;
  }
  if (!r.ok) return signinCard(r.data?.error === 'invalid_token' ? ERR.invalid_token : errParts(r), true);
  await loadSession();
  location.replace(takeNext() || '#/account'); // replace: the token leaves the history
}

async function admin() {
  if (!me.user) return signinCard(); // returns here after signing in (backRoute keeps #/admin)
  if (!access().admin) {
    main.innerHTML = '<section class="hero"><span class="eyebrow">Admin</span><h1 class="page-title">This page is for administrators.</h1></section>';
    return;
  }
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Admin</span><h1 class="page-title">Sales and access</h1></section>
  <div class="stats" data-stats><p class="msg">Loading.</p></div>
  <div class="admin">
    <section class="box grant-box"><header><span>Grant Lifetime</span></header>
      <form class="form" data-grant>
        <label for="grant-email">E-mail address</label><input class="input" id="grant-email" type="email" required autocomplete="off">
        <label for="grant-note">Note</label><input class="input" id="grant-note" maxlength="200" placeholder="Reason, visible only to administrators">
        <div class="form-row"><button class="btn btn-solid" type="submit">Grant Lifetime</button></div>
        <p class="msg" role="status" aria-live="polite"></p>
      </form></section>
    <section class="box"><header class="tools"><span>Users</span><input class="search" type="search" placeholder="Search by e-mail or name" aria-label="Search users"></header>
      <div class="table-wrap" data-users><p class="msg">Loading.</p></div></section>
    <section class="box"><header><span>Sales</span></header><div class="table-wrap" data-sales><p class="msg">Loading.</p></div></section>
    <section class="box"><header><span>Webhook events</span></header><div class="table-wrap" data-events><p class="msg">Loading.</p></div></section>
  </div>`;
  // Each block loads on its own; a block that fails shows why. Nothing renders if the page changed meanwhile.
  const seq = {}; // per block: only the latest answer draws (a slow early search must not overwrite a later one)
  const fill = async (sel, path, render) => {
    const n = (seq[sel] = (seq[sel] || 0) + 1);
    const r = await api(path), el = $(sel);
    if (!el || n !== seq[sel]) return;
    if (r.status === 401) { me = { user: null }; paintHeader(); }
    el.innerHTML = r.ok ? render(r.data) : `<p class="msg err">${parts(errParts(r))}</p>`;
  };
  const stats = () => fill('[data-stats]', '/api/admin/summary', s => {
    const sales = s.sales || {}, last = typeof s.lastEvent === 'string' ? s.lastEvent : s.lastEvent?.receivedAt;
    const rev = (s.revenue || []).map(x => `<span>${money(x.cents, x.currency)}</span>`).join('') || money(0, LANG === 'pt' ? 'BRL' : 'USD');
    return [[s.users, 'Users'], [s.lifetime, 'Lifetime'], [sales.paid, 'Paid sales'], [(sales.refunded || 0) + (sales.chargeback || 0), 'Refunds and chargebacks']]
      .map(([n, l]) => `<div class="stat"><b>${Number(n) || 0}</b><span>${l}</span></div>`).join('')
      + `<div class="stat"><b class="small">${rev}</b><span>Revenue</span></div>`
      + `<div class="stat"><b class="small">${last ? fmtTime(last) : '<span>None</span>'}</b><span>Last webhook</span></div>`;
  });
  const users = (q = '') => fill('[data-users]', `/api/admin/users?limit=200&q=${encodeURIComponent(q)}`, d => table(
    ['E-mail', 'Name', 'Plan', 'Created', 'Last sign-in', 'Access'],
    (d.users || []).map(u => [esc(u.email), esc(u.name || ''), PLAN[u.plan] || esc(u.plan), fmtDate(u.createdAt), fmtTime(u.lastLoginAt),
      (u.grants || []).map(g => `<span class="grant" title="${esc(g.note || '')}"><span>${KIND[g.kind] || esc(g.kind)}</span> <small>${SOURCE[g.source] || esc(g.source)}</small>
        <button class="btn btn-mini" type="button" data-revoke="${esc(g.id)}" aria-label="${esc(t('Revoke'))}: ${esc(u.email)}">Revoke</button></span>`).join('')])));
  const sales = () => fill('[data-sales]', '/api/admin/sales?limit=200', d => table(
    ['Date', 'E-mail', 'Product', 'Platform', 'Amount', 'Net', 'Status', 'Order'],
    (d.sales || []).map(s => [fmtTime(s.paidAt || s.refundedAt), esc(s.email), esc(PRODUCT[s.productCode] || s.productCode || ''), esc(provider(s.provider)),
      money(s.amountCents, s.currency), money(s.netCents, s.currency), STATUS[s.status] || esc(s.status), `<code>${esc(s.orderId || '')}</code>`])));
  const events = () => fill('[data-events]', '/api/admin/events?limit=200', d => table(
    ['Received', 'Platform', 'Event', 'Order', 'E-mail', 'Outcome', 'Detail'],
    (d.events || []).map(v => [fmtTime(v.receivedAt), esc(provider(v.provider)), esc(v.eventType || ''), `<code>${esc(v.orderId || '')}</code>`, esc(v.email || ''),
      `<span class="${/^(rejected|error|unmatched|processing)$/.test(v.outcome) ? 'flag' : ''}">${OUTCOME[v.outcome] || esc(v.outcome)}</span>`, esc(v.detail || '')])));
  stats(); users(); sales(); events();

  const search = $('.admin .search');
  let wait = 0;
  search.oninput = () => { clearTimeout(wait); wait = setTimeout(() => users(search.value.trim()), 300); };
  $('[data-users]').onclick = async e => {
    const b = e.target.closest('[data-revoke]');
    if (!b || !confirm(t('Revoke this access? The person loses the paid items at once.'))) return;
    const reason = prompt(t('Reason for the revocation (optional)'), '');
    if (reason === null) return;
    b.disabled = true;
    const r = await api('/api/admin/revoke', { method: 'POST', body: { entitlementId: b.dataset.revoke, reason: reason.trim() } });
    if (!r.ok) { b.disabled = false; return alert(errParts(r).map(t).join(' ')); }
    users(search.value.trim()); stats();
  };
  const form = $('[data-grant]'), msg = $('.msg', form), give = $('button[type="submit"]', form);
  form.onsubmit = async e => {
    e.preventDefault();
    if (give.disabled) return;
    const email = $('#grant-email').value.trim(), note = $('#grant-note').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg(msg, ERR.invalid_email, true);
    if (!confirm(`${t('Grant Lifetime to')} ${email}?`)) return;
    give.disabled = true;
    const r = await api('/api/admin/grant', { method: 'POST', body: { email, note } });
    give.disabled = false;
    if (!r.ok) return setMsg(msg, errParts(r), true);
    setMsg(msg, 'Lifetime granted.');
    form.reset();
    users(search.value.trim()); stats();
  };
}

function route() {
  clearInterval(timer);
  const [, page, slug] = location.hash.split('/');
  if (page !== 'account' && page !== 'signin') lastRoute = location.hash || '#/';
  const nav = ['pricing', 'license', 'admin'].includes(page) ? page : page === 'account' || page === 'signin' ? '' : 'explore';
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (page === 'item') item(slug); else if (page === 'pricing') pricing(); else if (page === 'license') license();
  else if (page === 'account') account(slug); else if (page === 'signin') signin(slug); else if (page === 'admin') admin(); else explore();
  scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', route);

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('[data-theme-btn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeBtn === t));
  try { localStorage.setItem('theme', t); } catch {}
}
document.querySelectorAll('[data-theme-btn]').forEach(b => b.onclick = () => setTheme(b.dataset.themeBtn));
let saved = null; try { saved = localStorage.getItem('theme'); } catch {}
const forced = new URLSearchParams(location.search).get('theme'); // compare.html pins one theme per frame
if (forced) document.documentElement.dataset.theme = forced === 'earth' ? 'earth' : 'dark';
else setTheme(saved === 'earth' ? 'earth' : 'dark');
document.querySelectorAll('[data-brand]').forEach(n => n.textContent = BRAND); // plain-text mentions only; the header logo is markup
document.querySelectorAll('[data-lang]').forEach(b => {
  b.setAttribute('aria-pressed', b.dataset.lang === LANG);
  b.onclick = () => { try { localStorage.setItem('lang', b.dataset.lang); } catch {} location.reload(); };
});
// Portuguese: every text node and label that enters the page goes through the table. No match = stays in English.
if (PT) {
  const kind = k => PT.ui[k] || k;
  const say = s => {
    const k = s.trim(); if (!k) return s;
    let m, out = PT.ui[k];
    if (!out && (m = k.match(/^(\d+) of (\d+) items$/))) out = `${m[1]} de ${m[2]} itens`;
    if (!out && (m = k.match(/^(\d+) credits$/))) out = `${m[1]} créditos`;
    if (!out && (m = k.match(/^\/ (.+?) \/ (.+)$/))) out = `/ ${kind(m[1])} / ${m[2]}`;
    if (!out && (m = k.match(/^Try again in (\d+) (second|minute)s?\.$/))) out = `Tente novamente em ${m[1]} ${m[2] === 'second' ? 'segundo' : 'minuto'}${m[1] === '1' ? '' : 's'}.`;
    return out ? s.replace(k, out) : s;
  };
  const walk = root => {
    if (root.nodeType === 3) { root.nodeValue = say(root.nodeValue); return; }
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const v = say(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    for (const el of [root, ...root.querySelectorAll('[placeholder],[aria-label]')])
      for (const a of ['placeholder', 'aria-label']) if (el.hasAttribute?.(a)) el.setAttribute(a, say(el.getAttribute(a)));
  };
  walk(document.body);
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(walk))).observe(document.body, { childList: true, subtree: true });
  document.title = `${BRAND} · Interfaces prontas para publicar ou pedir à IA`;
}
// Session and catalog load together; the page draws once both are in.
const session = loadSession();
// catalog.json (node tools/build-catalog.mjs) lists the items that really exist; it overrides and extends the planned list above.
fetch('catalog.json').then(r => r.ok ? r.json() : []).catch(() => []).then(async real => {
  for (const r of real) {
    const i = ITEMS.findIndex(x => x.slug === r.slug);
    if (i >= 0) Object.assign(ITEMS[i], r);
    else if (r.title && KINDS[r.kind] && CREDITS[r.tier]) ITEMS.push({ blurb: '', tags: [], ...r });
  }
  // Real items first; then showpieces lead and the many system screens close the grid. Newest first inside a kind.
  const ORDER = ['page', 'section', 'animation', '3d', 'component', 'background', 'system'];
  const pos = new Map(ITEMS.map((it, i) => [it.slug, i]));
  ITEMS.sort((a, b) => !!b.demo - !!a.demo || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || pos.get(b.slug) - pos.get(a.slug));
  // The catalog never waits long for the account API: after 2.5 s the page draws signed out and redraws when it answers.
  const ready = await Promise.race([session.then(() => true), new Promise(ok => setTimeout(ok, 2500, false))]);
  route();
  if (!ready) session.then(route);
});
