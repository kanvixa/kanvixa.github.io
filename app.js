// Prototype storefront. Static, no build. Routes: #/  #/item/<slug>  #/pricing  #/license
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
      </div>
      <a class="btn btn-solid" href="#/pricing">Unlock the library</a>
    </aside>
  </div>`;
  main.querySelectorAll('[data-size]').forEach(b => b.onclick = () => {
    $('.frame-wrap').dataset.size = b.dataset.size;
    main.querySelectorAll('[data-size]').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  main.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => openSheet(it, b.dataset.tool, files));
  scrollTo({ top: 0, behavior: 'instant' }); // the item renders after an await, so reset the scroll here too
}

const sheet = $('#sheet');
async function openSheet(it, tool, files) {
  const name = TOOLS.find(t => t[0] === tool)[1];
  let text, note = 'In the real store this unlocks with credits or a plan.';
  // Locked items (public build): the demo is open, code and prompts are not served.
  if (it.locked) { text = 'This item is part of the paid library. The live demo is open; the source files and the prompt pack unlock with a plan.\n\nFree items open here in full, code and prompts included.'; note = 'Paid item.'; }
  // Free items in the public build list their real files in it.sources: show the code itself, not only the paths.
  else if (tool === 'code') text = it.sources ? (await Promise.all(it.sources.map(async p => `/* ===== ${p} ===== */\n${/\.(html|css|m?js|json|svg|txt|md)$/i.test(p)
    ? await fetch(p).then(r => r.ok ? r.text() : '(not available)').catch(() => '(not available)') : '(binary file: download it from the demo folder)'}`))).join('\n\n')
    : (files || []).join('\n') || null;
  else text = await fetch(`items/${it.slug}/prompts/${tool}.md`).then(r => r.ok ? r.text() : null).catch(() => null);
  if (!text && !it.locked) { text = 'The package for this item has not been written yet. Items marked Live demo carry the full prompt pack.'; note = 'Prototype placeholder.'; }
  $('#sheet-title').textContent = `${titleOf(it)} · ${name}`;
  $('#sheet-body').textContent = text;
  $('#sheet-note').textContent = note;
  sheet.showModal();
}
$('[data-close]').onclick = () => sheet.close();
$('[data-copy]').onclick = async e => {
  try { await navigator.clipboard.writeText($('#sheet-body').textContent); e.target.textContent = 'Copied'; }
  catch { e.target.textContent = 'Copy unavailable'; }
  setTimeout(() => e.target.textContent = 'Copy', 1600);
};

// Prices are the proposal in docs/PLANO.md, not final.
function pricing() {
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Pricing</span><h1>Pay once to build. Subscribe to prompt.</h1>
  <p class="lede">Developers usually want the files forever. AI builders usually want a low monthly price. Pick the one that fits how you work.</p></section>
  <div class="plans">
    <article class="plan"><h2>Free</h2><p class="for">Try the library</p><div class="amount">$0</div>
      <ul><li>Every live demo, no account</li><li>About 10 open items with full code</li><li>2 copies per day with a free account</li></ul>
      <a class="btn" href="#/">Browse the library</a></article>
    <article class="plan pick"><h2>Builder</h2><p class="for">For people who build with AI</p><div class="amount">$12 <small>per month</small></div>
      <ul><li>250 credits every week</li><li>Prompts for Claude Code, Cursor, Codex and Lovable</li><li>Commercial license, client work included</li><li>Cancel any time</li></ul>
      <a class="btn btn-solid" href="#/pricing">Start Builder</a></article>
    <article class="plan"><h2>Lifetime</h2><p class="for">For developers and studios</p><div class="amount">$149 <small>once, launch price</small></div>
      <ul><li>Every item, code and prompts, no credit limit</li><li>All future items and updates</li><li>Commercial license, client work included</li><li>$199 after launch</li></ul>
      <a class="btn" href="#/pricing">Get Lifetime</a></article>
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

function route() {
  const [, page, slug] = location.hash.split('/');
  const nav = page === 'pricing' || page === 'license' ? page : 'explore';
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (page === 'item') item(slug); else if (page === 'pricing') pricing(); else if (page === 'license') license(); else explore();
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
// catalog.json (node tools/build-catalog.mjs) lists the items that really exist; it overrides and extends the planned list above.
fetch('catalog.json').then(r => r.ok ? r.json() : []).catch(() => []).then(real => {
  for (const r of real) {
    const i = ITEMS.findIndex(x => x.slug === r.slug);
    if (i >= 0) Object.assign(ITEMS[i], r);
    else if (r.title && KINDS[r.kind] && CREDITS[r.tier]) ITEMS.push({ blurb: '', tags: [], ...r });
  }
  // Real items first; then showpieces lead and the many system screens close the grid. Newest first inside a kind.
  const ORDER = ['page', 'section', 'animation', '3d', 'component', 'background', 'system'];
  const pos = new Map(ITEMS.map((it, i) => [it.slug, i]));
  ITEMS.sort((a, b) => !!b.demo - !!a.demo || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || pos.get(b.slug) - pos.get(a.slug));
  route();
});
