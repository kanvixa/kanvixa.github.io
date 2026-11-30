'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-pcc]';
  const BASE_PRICE = 148;          // USD, standard colors
  const INSTALLMENTS = 4;          // coupled with the "4" in the price sentence of index.html
  const EXTENDED_FEE = 10;         // added for extended sizes
  const SWEEP_MS = 950;            // duration of one paint sweep
  const SWEEP_STAGGER_MS = 140;    // delay between parts when a preset or random build changes several
  const SWEEP_WAVE = 22;           // amplitude of the brush edge, in SVG units
  const ADDING_MS = 700;           // simulated request when adding to the bag
  const ADDED_MS = 2400;           // how long the CTA stays in its "added" state
  const COPIED_MS = 1600;
  const ROLL_MS = 650;
  const PIN_FLIP_AT = 55;          // callouts right of this x (percent) open to the left
  const CODE_PREFIX = 'KR';        // build code prefix, coupled with the default code in index.html
  const SIZES = ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12', '12.5', '13', '14'];
  const SOLD_OUT = ['6.5', '12.5'];
  const EXTENDED = ['13', '14'];
  const LOW_STOCK = { '8.5': 3, '11': 2 };
  const DEFAULT_BUILD = { upper: 'ember', sole: 'chalk', laces: 'carbon' };

  const PARTS = ['upper', 'sole', 'laces'];
  const PART_LABEL = { upper: 'Upper', sole: 'Sole', laces: 'Laces' };
  const MATERIAL = { upper: 'Engineered knit mesh', sole: 'Three-layer foam stack', laces: 'Flat recycled laces' };
  // Callout position per part, in percent of the shoe box (SVG x / 800, y / 440)
  const PIN_AT = { upper: [32.75, 53.64], sole: [70, 77], laces: [43.5, 26.6] };
  // Horizontal extent of each part; the sweep travels across it from heel to toe
  const SWEEP_RANGE = { upper: [88, 760], sole: [78, 770], laces: [110, 535] };

  // fill: SVG paint; sw: CSS swatch (defaults to fill); tint: backdrop disc color for the upper
  const COLORS = {
    upper: [
      { id: 'ember', name: 'Ember', fill: '#FF4F1F', code: 'EMB' },
      { id: 'midnight', name: 'Midnight', fill: '#1E1F2B', code: 'MDN', tint: '#5A5E78' },
      { id: 'cobalt', name: 'Cobalt', fill: '#2B59C3', code: 'COB' },
      { id: 'jade', name: 'Jade', fill: '#00A676', code: 'JAD' },
      { id: 'chalk', name: 'Chalk', fill: '#ECE9E4', code: 'CHK', tint: '#C9C2B6' },
      { id: 'lilac', name: 'Lilac', fill: '#8B7BFF', code: 'LIL' },
      { id: 'flamingo', name: 'Flamingo', fill: '#FF7AB6', code: 'FLM' },
      { id: 'prism', name: 'Prism', fill: 'url(#pcc-fill-prism)', code: 'PRS', tint: '#8B7BFF', fee: 20,
        material: 'Iridescent printed knit',
        sw: 'conic-gradient(from 200deg,#FF4F1F,#FF7AB6,#8B7BFF,#2B59C3,#00A676,#FF4F1F)' },
    ],
    sole: [
      { id: 'chalk', name: 'Chalk', fill: '#F5F5F4', code: 'CHK' },
      { id: 'bone', name: 'Bone', fill: '#E8DCC4', code: 'BON' },
      { id: 'carbon', name: 'Carbon', fill: '#26262A', code: 'CRB' },
      { id: 'ember', name: 'Ember', fill: '#FF4F1F', code: 'EMB' },
      { id: 'cobalt', name: 'Cobalt', fill: '#2B59C3', code: 'COB' },
      { id: 'jade', name: 'Jade', fill: '#00A676', code: 'JAD' },
      { id: 'ice', name: 'Ice', fill: 'url(#pcc-fill-ice)', code: 'ICE', fee: 12,
        material: 'Translucent rubber outsole',
        sw: 'linear-gradient(135deg,#E6F3FF,#A9D4F7 50%,#EAF6FF)' },
    ],
    laces: [
      { id: 'carbon', name: 'Carbon', fill: '#161616', code: 'CRB' },
      { id: 'chalk', name: 'Chalk', fill: '#F5F5F4', code: 'CHK' },
      { id: 'ember', name: 'Ember', fill: '#FF4F1F', code: 'EMB' },
      { id: 'cobalt', name: 'Cobalt', fill: '#2B59C3', code: 'COB' },
      { id: 'jade', name: 'Jade', fill: '#00A676', code: 'JAD' },
      { id: 'zest', name: 'Zest', fill: '#C6F432', code: 'ZST' },
      { id: 'reflect', name: 'Reflect', fill: 'url(#pcc-fill-reflect)', code: 'REF', fee: 6,
        material: 'Reflective braided laces',
        sw: 'linear-gradient(135deg,#F4F6F8,#8F99A4 35%,#F8FAFC 60%,#7B8590)' },
    ],
  };

  const PRESETS = [
    { name: 'Launch Day', build: { upper: 'ember', sole: 'chalk', laces: 'carbon' } },
    { name: 'Night Shift', build: { upper: 'midnight', sole: 'carbon', laces: 'zest' } },
    { name: 'Greenhouse', build: { upper: 'jade', sole: 'bone', laces: 'chalk' } },
    { name: 'Afterglow', build: { upper: 'prism', sole: 'ice', laces: 'reflect' } },
  ];

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fmt = n => `$${n}`;
  const color = (part, id) => COLORS[part].find(c => c.id === id) || COLORS[part][0];
  const swOf = c => c.sw || c.fill;
  const reducedMotion = typeof matchMedia === 'function'
    ? matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }

  function bump(node) {
    if (!node) return;
    node.classList.remove('is-bumped');
    void node.offsetWidth; // restart the keyframes
    node.classList.add('is-bumped');
  }

  function buildFee(build) {
    return PARTS.reduce((sum, part) => sum + (color(part, build[part]).fee || 0), 0);
  }

  // Inside an iframe without the clipboard-write permission the async API is blocked; check first
  // so the browser does not log a permissions-policy violation.
  function clipboardAllowed() {
    if (!navigator.clipboard || !window.isSecureContext) return false;
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (policy && typeof policy.allowsFeature === 'function') return policy.allowsFeature('clipboard-write');
    return true;
  }

  function init(root) {
    const q = sel => root.querySelector(sel);
    const qa = sel => [...root.querySelectorAll(sel)];
    const svg = q('[data-pcc-svg]');
    const defs = svg.querySelector('defs');
    const els = {
      price: q('[data-pcc-price]'),
      installment: q('[data-pcc-installment]'),
      extras: q('[data-pcc-extras]'),
      readName: q('[data-pcc-readout-name]'),
      readMaterial: q('[data-pcc-readout-material]'),
      readFee: q('[data-pcc-readout-fee]'),
      pin: q('[data-pcc-pin]'),
      pinPart: q('[data-pcc-pin-part]'),
      pinName: q('[data-pcc-pin-name]'),
      presets: q('[data-pcc-presets]'),
      random: q('[data-pcc-random]'),
      sizes: q('[data-pcc-sizes]'),
      hint: q('[data-pcc-size-hint]'),
      cta: q('[data-pcc-add]'),
      ctaLabel: q('[data-pcc-cta-label]'),
      ctaPrice: q('[data-pcc-cta-price]'),
      code: q('[data-pcc-code]'),
      copy: q('[data-pcc-copy]'),
      bag: q('[data-pcc-bag]'),
      status: q('[data-pcc-status]'),
      tabs: q('[data-pcc-tabs]'),
    };
    const HINT_DEFAULT = 'Runs true to size. 13 and 14 are extended sizes.';

    const state = { ...DEFAULT_BUILD, tab: 'upper', pin: 'upper', size: null, bag: 0, total: null, busy: false };
    const partEls = {};
    const jobs = {};
    const timers = { cta: 0, copy: 0, roll: 0 };
    let sweepSeq = 0;

    for (const part of PARTS) {
      const g = svg.querySelector(`[data-pcc-part="${part}"]`);
      partEls[part] = { base: g.querySelector('[data-pcc-base]'), stack: g.querySelector('[data-pcc-stack]') };
      jobs[part] = [];
    }

    /* ---------- Paint sweep ---------- */
    // Each change adds a layer clipped by a brush-edged shape that travels heel to toe.
    // When it lands, the base takes the color and the layer and everything under it is removed.
    function dropJobs(part, upTo) {
      const list = jobs[part];
      const count = upTo ? list.indexOf(upTo) + 1 : list.length;
      for (const job of list.splice(0, count)) {
        cancelAnimationFrame(job.raf);
        job.layer.remove();
        job.clip.remove();
      }
    }

    function edgePoints(front, time, seed) {
      const pts = [];
      for (let y = -20; y <= 460; y += 20) {
        const x = front
          + SWEEP_WAVE * Math.sin(y * 0.031 + seed + time * 3)
          + SWEEP_WAVE * 0.45 * Math.sin(y * 0.113 + seed * 2.3);
        pts.push(`${x.toFixed(1)} ${y}`);
      }
      return pts;
    }

    function paint(part, c, delay = 0) {
      const { base, stack } = partEls[part];
      if (reducedMotion.matches) {
        dropJobs(part);
        base.setAttribute('fill', c.fill);
        return;
      }
      const id = `pcc-sweep-${++sweepSeq}`;
      const clip = svgEl('clipPath', { id, clipPathUnits: 'userSpaceOnUse' });
      const clipShape = svgEl('path', { d: 'M0 0Z' });
      clip.appendChild(clipShape);
      defs.appendChild(clip);
      const layer = svgEl('g', { 'clip-path': `url(#${id})` });
      layer.appendChild(svgEl('rect', { width: 800, height: 440, fill: c.fill }));
      const wet = svgEl('path', { fill: 'none', stroke: '#fff', 'stroke-opacity': 0, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      layer.appendChild(wet);
      stack.appendChild(layer);

      const job = { layer, clip, raf: 0 };
      jobs[part].push(job);
      const [x0, x1] = SWEEP_RANGE[part];
      const reach = SWEEP_WAVE * 1.5;
      const seed = Math.random() * Math.PI * 2;
      let start = 0;

      const frame = now => {
        if (!start) start = now + delay;
        const p = Math.min(1, Math.max(0, now - start) / SWEEP_MS);
        const eased = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const front = x0 - reach * 2 + eased * (x1 - x0 + reach * 4);
        const pts = edgePoints(front, p, seed);
        clipShape.setAttribute('d', `M-20 -20L${pts.join('L')}L-20 460Z`);
        wet.setAttribute('d', `M${pts.join('L')}`);
        wet.setAttribute('stroke-opacity', (Math.sin(Math.PI * p) * .32).toFixed(3));
        if (p >= 1) {
          base.setAttribute('fill', c.fill);
          dropJobs(part, job);
          return;
        }
        job.raf = requestAnimationFrame(frame);
      };
      job.raf = requestAnimationFrame(frame);
    }

    /* ---------- Rendering ---------- */
    function renderSwatches() {
      for (const part of PARTS) {
        const row = q(`[data-pcc-swatches="${part}"]`);
        for (const c of COLORS[part]) {
          const label = document.createElement('label');
          label.className = 'pcc__swatch';
          label.dataset.label = t(c.name) + (c.fee ? ` +${fmt(c.fee)}` : '');
          const input = document.createElement('input');
          input.className = 'pcc__swatch-input';
          input.type = 'radio';
          input.name = `pcc-${part}`;
          input.value = c.id;
          input.checked = state[part] === c.id;
          input.setAttribute('aria-label', t(c.name) + (c.fee ? `, +${fmt(c.fee)}` : ''));
          input.addEventListener('change', () => {
            if (!input.checked) return;
            setColor(part, c.id);
            announce(t('{part} is now {color}.').replace('{part}', t(PART_LABEL[part])).replace('{color}', t(c.name)));
          });
          const dot = document.createElement('span');
          dot.className = 'pcc__swatch-dot';
          dot.style.setProperty('--sw', swOf(c));
          label.append(input, dot);
          if (c.fee) {
            const badge = document.createElement('span');
            badge.className = 'pcc__swatch-badge';
            badge.setAttribute('aria-hidden', 'true');
            badge.textContent = '+';
            label.appendChild(badge);
          }
          row.appendChild(label);
        }
      }
    }

    function presetThumb(build) {
      const s = svgEl('svg', { class: 'pcc__preset-shoe', viewBox: '84 72 680 300', 'aria-hidden': 'true', focusable: 'false' });
      s.appendChild(svgEl('use', { href: '#pcc-geo-upper', fill: color('upper', build.upper).fill }));
      s.appendChild(svgEl('use', { href: '#pcc-geo-lining', fill: '#000', 'fill-opacity': '.35' }));
      const lace = color('laces', build.laces).fill;
      s.appendChild(svgEl('use', { href: '#pcc-geo-laces', fill: lace, stroke: lace }));
      s.appendChild(svgEl('use', { href: '#pcc-geo-sole', fill: color('sole', build.sole).fill }));
      return s;
    }

    function renderPresets() {
      for (const preset of PRESETS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pcc__preset';
        btn.setAttribute('aria-pressed', 'false');
        const name = document.createElement('span');
        name.className = 'pcc__preset-name';
        name.textContent = t(preset.name);
        const price = document.createElement('span');
        price.className = 'pcc__preset-price';
        price.textContent = fmt(BASE_PRICE + buildFee(preset.build));
        btn.append(presetThumb(preset.build), name, price);
        btn.addEventListener('click', () => {
          applyBuild(preset.build);
          announce(t('Applied the {name} build.').replace('{name}', t(preset.name)));
        });
        preset.button = btn;
        els.presets.appendChild(btn);
      }
    }

    function renderSizes() {
      for (const size of SIZES) {
        const sold = SOLD_OUT.includes(size);
        const ext = EXTENDED.includes(size);
        const label = document.createElement('label');
        label.className = 'pcc__size' + (sold ? ' is-soldout' : '') + (ext ? ' is-extended' : '');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'pcc-size';
        input.value = size;
        input.disabled = sold;
        input.addEventListener('change', () => { if (input.checked) setSize(size); });
        const face = document.createElement('span');
        face.className = 'pcc__size-face';
        face.textContent = size;
        label.append(input, face);
        if (sold || ext) {
          const note = document.createElement('span');
          note.className = 'pcc__sr';
          note.textContent = ` ${t(sold ? 'sold out' : 'extended size')}`;
          label.appendChild(note);
        }
        els.sizes.appendChild(label);
      }
    }

    /* ---------- State changes ---------- */
    function setColor(part, id, delay = 0) {
      if (state[part] === id) return;
      state[part] = id;
      paint(part, color(part, id), delay);
      const input = q(`input[name="pcc-${part}"][value="${id}"]`);
      if (input) input.checked = true;
      sync();
    }

    function applyBuild(build) {
      let order = 0;
      for (const part of PARTS) {
        if (state[part] !== build[part]) setColor(part, build[part], SWEEP_STAGGER_MS * order++);
      }
    }

    function randomBuild() {
      let build;
      do {
        build = {};
        for (const part of PARTS) build[part] = COLORS[part][Math.floor(Math.random() * COLORS[part].length)].id;
      } while (PARTS.every(part => build[part] === state[part]));
      return build;
    }

    function setSize(size) {
      state.size = size;
      els.hint.classList.remove('is-low', 'is-error');
      if (LOW_STOCK[size]) {
        els.hint.classList.add('is-low');
        els.hint.textContent = t('Only {n} pairs left in US {size}.').replace('{n}', LOW_STOCK[size]).replace('{size}', size);
      } else if (EXTENDED.includes(size)) {
        els.hint.textContent = t('Extended size, adds {fee}.').replace('{fee}', fmt(EXTENDED_FEE));
      } else {
        els.hint.textContent = t('US {size} is in stock and ships in 9 days.').replace('{size}', size);
      }
      sync();
    }

    function selectTab(part, focus) {
      state.tab = part;
      for (const tab of qa('[data-pcc-tab]')) {
        const on = tab.dataset.pccTab === part;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        if (on && focus) tab.focus();
      }
      for (const panel of qa('[data-pcc-panel]')) panel.hidden = panel.dataset.pccPanel !== part;
      pinTo(part);
      sync();
    }

    function pinTo(part) {
      state.pin = part;
      const [x, y] = PIN_AT[part];
      els.pin.style.left = `${x}%`;
      els.pin.style.top = `${y}%`;
      els.pin.classList.toggle('is-flipped', x > PIN_FLIP_AT);
      const c = color(part, state[part]);
      els.pin.style.setProperty('--pin-sw', swOf(c));
      els.pinPart.textContent = t(PART_LABEL[part]);
      els.pinName.textContent = t(c.name);
    }

    function resetCta() {
      if (state.busy) return;
      clearTimeout(timers.cta);
      els.cta.classList.remove('is-added');
      els.ctaLabel.textContent = t('Add to bag');
    }

    function sync() {
      for (const part of PARTS) {
        const c = color(part, state[part]);
        const sw = swOf(c);
        q(`[data-pcc-legend-dot="${part}"]`).style.setProperty('--sw', sw);
        q(`[data-pcc-chip="${part}"]`).style.setProperty('--sw', sw);
        q(`[data-pcc-legend-name="${part}"]`).textContent = t(c.name);
      }
      const upper = color('upper', state.upper);
      root.style.setProperty('--pcc-tint', upper.tint || upper.fill);

      const active = color(state.tab, state[state.tab]);
      els.readName.textContent = t(active.name);
      els.readMaterial.textContent = t(active.material || MATERIAL[state.tab]);
      els.readFee.hidden = !active.fee;
      els.readFee.textContent = active.fee ? t('+{fee} premium finish').replace('{fee}', fmt(active.fee)) : '';

      pinTo(state.pin);

      const fees = buildFee(state);
      const total = BASE_PRICE + fees + (EXTENDED.includes(state.size) ? EXTENDED_FEE : 0);
      els.price.textContent = fmt(total);
      els.ctaPrice.textContent = fmt(total);
      els.installment.textContent = `$${(total / INSTALLMENTS).toFixed(2)}`;
      els.extras.textContent = fees
        ? t('Includes {fee} in premium options').replace('{fee}', fmt(fees))
        : t('Custom colors at no extra cost');
      if (state.total !== null && state.total !== total && !reducedMotion.matches) bump(els.price);
      state.total = total;

      els.code.textContent = `${CODE_PREFIX}-${PARTS.map(part => color(part, state[part]).code).join('-')}`;
      for (const preset of PRESETS) {
        const match = PARTS.every(part => preset.build[part] === state[part]);
        preset.button.setAttribute('aria-pressed', String(match));
      }
      resetCta();
    }

    function announce(message) {
      els.status.textContent = '';
      requestAnimationFrame(() => { els.status.textContent = message; });
    }

    /* ---------- Events ---------- */
    for (const tab of qa('[data-pcc-tab]')) tab.addEventListener('click', () => selectTab(tab.dataset.pccTab, false));
    els.tabs.addEventListener('keydown', e => {
      const i = PARTS.indexOf(state.tab);
      const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: PARTS.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      selectTab(PARTS[(next + PARTS.length) % PARTS.length], true);
    });

    for (const hit of svg.querySelectorAll('[data-pcc-hit]')) {
      const part = hit.dataset.pccHit;
      hit.addEventListener('pointerenter', () => pinTo(part));
      hit.addEventListener('pointerleave', () => pinTo(state.tab));
      hit.addEventListener('click', () => selectTab(part, false));
    }

    els.random.addEventListener('click', () => {
      const build = randomBuild();
      applyBuild(build);
      announce(t('Random build: {list}.').replace('{list}', PARTS.map(part => t(color(part, build[part]).name)).join(', ')));
      if (reducedMotion.matches) return;
      clearTimeout(timers.roll);
      els.random.classList.remove('is-rolling');
      void els.random.offsetWidth;
      els.random.classList.add('is-rolling');
      timers.roll = setTimeout(() => els.random.classList.remove('is-rolling'), ROLL_MS);
    });

    els.cta.addEventListener('click', () => {
      if (state.busy) return;
      if (!state.size) {
        els.hint.classList.remove('is-low');
        els.hint.classList.add('is-error');
        els.hint.textContent = t('Choose a size to add this build to your bag.');
        const first = els.sizes.querySelector('input:not(:disabled)');
        if (first) first.focus();
        return;
      }
      state.busy = true;
      clearTimeout(timers.cta);
      els.cta.classList.remove('is-added');
      els.cta.classList.add('is-loading');
      els.cta.setAttribute('aria-busy', 'true');
      els.ctaLabel.textContent = t('Adding…');
      timers.cta = setTimeout(() => {
        state.busy = false;
        state.bag += 1;
        els.bag.textContent = String(state.bag);
        if (!reducedMotion.matches) bump(els.bag);
        els.cta.classList.remove('is-loading');
        els.cta.removeAttribute('aria-busy');
        els.cta.classList.add('is-added');
        els.ctaLabel.textContent = t('Added to bag');
        announce(t('Added to bag: Kavrelo Runner, US {size}.').replace('{size}', state.size));
        timers.cta = setTimeout(resetCta, ADDED_MS);
      }, ADDING_MS);
    });

    els.copy.addEventListener('click', () => {
      const text = els.code.textContent;
      const done = ok => {
        if (ok) {
          els.copy.textContent = t('Copied');
          announce(t('Build code copied.'));
          clearTimeout(timers.copy);
          timers.copy = setTimeout(() => { els.copy.textContent = t('Copy'); }, COPIED_MS);
          return;
        }
        const sel = window.getSelection ? window.getSelection() : null;
        if (sel) {
          const range = document.createRange();
          range.selectNodeContents(els.code);
          sel.removeAllRanges();
          sel.addRange(range);
        }
        announce(t('Copying is not available here. The code is selected, copy it with your keyboard.'));
      };
      if (clipboardAllowed()) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
      else done(false);
    });

    // Pause the idle CSS loops off screen and in hidden tabs
    let onScreen = true;
    const updatePause = () => root.classList.toggle('is-offscreen', !onScreen || document.hidden);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        onScreen = entries[entries.length - 1].isIntersecting;
        updatePause();
      }).observe(root);
    }
    document.addEventListener('visibilitychange', updatePause);

    /* ---------- Start ---------- */
    renderSwatches();
    renderPresets();
    renderSizes();
    for (const part of PARTS) partEls[part].base.setAttribute('fill', color(part, state[part]).fill);
    els.hint.textContent = t(HINT_DEFAULT);
    sync();
  }

  document.querySelectorAll(ROOT_SELECTOR).forEach(init);
})();
