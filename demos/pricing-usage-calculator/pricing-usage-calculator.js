'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-usage-calculator]';
  const CURRENCY = 'USD';
  const YEARLY_DISCOUNT = 0.2;      // off the platform fee and seats; metered requests and storage keep their rate
  const LOG_STEPS = 200;            // slider positions on the logarithmic scales
  const LABEL_MIN_SHARE = 0.16;     // a bar segment prints its amount from this share of the total
  const TOTAL_TWEEN_MS = 520;
  const SHEEN_MS = 760;
  const BADGE_POP_MS = 620;
  const ANNOUNCE_DELAY_MS = 700;
  const CTA_BUSY_MS = 900;
  const CTA_DONE_MS = 2400;
  const DEFAULT_PRESET = 'startup';

  // Base fee, included quota, overage rates and seat limit per plan (USD per month).
  const PLANS = [
    { id: 'starter', name: 'Starter', tagline: 'For prototypes and side projects', base: 29, requests: 100_000, seats: 1, storage: 5, perKRequests: 0.4, perSeat: 15, perGB: 0.25, maxSeats: 3 },
    { id: 'growth', name: 'Growth', tagline: 'For teams shipping to real users', base: 199, requests: 1_000_000, seats: 5, storage: 50, perKRequests: 0.28, perSeat: 12, perGB: 0.18, maxSeats: 25 },
    { id: 'scale', name: 'Scale', tagline: 'For production traffic at volume', base: 899, requests: 6_000_000, seats: 20, storage: 500, perKRequests: 0.16, perSeat: 9, perGB: 0.1, maxSeats: Infinity },
  ];

  const METRICS = {
    requests: { min: 10_000, max: 50_000_000, scale: 'log', ticks: [10_000, 100_000, 1_000_000, 10_000_000, 50_000_000] },
    seats: { min: 1, max: 60, scale: 'linear', ticks: [1, 15, 30, 45, 60] },
    storage: { min: 1, max: 2_000, scale: 'log', ticks: [1, 10, 100, 500, 2_000] }, // GB
  };

  const PRESETS = {
    side: { requests: 40_000, seats: 1, storage: 2 },
    startup: { requests: 1_200_000, seats: 6, storage: 80 },
    scale: { requests: 8_000_000, seats: 24, storage: 600 },
  };

  const PARTS = ['platform', 'requests', 'seats', 'storage'];

  /* ---------- Language and formatting ---------- */
  const t = typeof window.kxT === 'function' ? window.kxT : text => text;
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const fmtMoney = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtRate = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtCompact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
  const fmtNumber = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
  const fmtPercent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });

  // Translates the template first, then fills {placeholders}.
  const fill = (template, values) => t(template).replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
  const money = value => fmtMoney.format(value);
  const formatStorage = gb => (gb >= 1000 ? `${fmtNumber.format(gb / 1000)} TB` : `${fmtNumber.format(gb)} GB`);
  const seatsText = n => (n === 1 ? t('1 seat') : fill('{n} seats', { n: fmtNumber.format(n) }));

  function formatMetric(key, value) {
    if (key === 'requests') return fmtCompact.format(value);
    if (key === 'storage') return formatStorage(value);
    return fmtNumber.format(value);
  }

  function valueText(key, value) {
    if (key === 'requests') return fill('{n} requests per month', { n: fmtCompact.format(value) });
    if (key === 'storage') return fill('{n} of storage', { n: formatStorage(value) });
    return seatsText(value);
  }

  function includedText(key, plan) {
    if (key === 'requests') return fmtCompact.format(plan.requests);
    if (key === 'storage') return formatStorage(plan.storage);
    return seatsText(plan.seats);
  }

  /* ---------- Slider scales ---------- */
  function shareOf(key, value) {
    const m = METRICS[key];
    const raw = m.scale === 'log'
      ? Math.log(value / m.min) / Math.log(m.max / m.min)
      : (value - m.min) / (m.max - m.min);
    return Math.min(1, Math.max(0, raw));
  }

  // Two significant digits, so log positions land on readable numbers.
  function roundNice(value) {
    if (value < 10) return Math.round(value);
    const magnitude = Math.pow(10, Math.floor(Math.log10(value)) - 1);
    return Math.round(value / magnitude) * magnitude;
  }

  function toPosition(key, value) {
    return METRICS[key].scale === 'log' ? Math.round(shareOf(key, value) * LOG_STEPS) : Math.round(value);
  }

  function fromPosition(key, position) {
    const m = METRICS[key];
    if (m.scale !== 'log') return position;
    const raw = m.min * Math.pow(m.max / m.min, position / LOG_STEPS);
    return Math.min(m.max, Math.max(m.min, roundNice(raw)));
  }

  /* ---------- Pricing ---------- */
  // Returns null when the plan cannot hold the team. Parts are whole dollars and the total is their sum.
  function quote(plan, usage, yearly) {
    if (usage.seats > plan.maxSeats) return null;
    const keep = yearly ? 1 - YEARLY_DISCOUNT : 1;
    const over = {
      requests: Math.max(0, usage.requests - plan.requests),
      seats: Math.max(0, usage.seats - plan.seats),
      storage: Math.max(0, usage.storage - plan.storage),
    };
    const parts = {
      platform: Math.round(plan.base * keep),
      requests: Math.round((over.requests / 1000) * plan.perKRequests),
      seats: Math.round(over.seats * plan.perSeat * keep),
      storage: Math.round(over.storage * plan.perGB),
    };
    const total = PARTS.reduce((sum, key) => sum + parts[key], 0);
    return { plan, over, parts, total, keep };
  }

  const sameUsage = (a, b) => a.requests === b.requests && a.seats === b.seats && a.storage === b.storage;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ---------- Instance ---------- */
  function init(root) {
    const q = selector => root.querySelector(selector);
    const qa = selector => [...root.querySelectorAll(selector)];
    const els = {
      billingTrack: q('[data-billing]'),
      billingInputs: qa('input[name="tw-billing"]'),
      save: q('[data-save]'),
      presets: qa('[data-preset]'),
      summary: q('[data-summary]'),
      sumTitle: q('[data-sum-title]'),
      sumMode: q('[data-sum-mode]'),
      sumPlan: q('[data-sum-plan]'),
      unpin: q('[data-unpin]'),
      total: q('[data-total]'),
      totalNote: q('[data-total-note]'),
      segs: qa('[data-seg]'),
      sheen: q('[data-sheen]'),
      rows: qa('[data-row]'),
      detailsToggle: q('[data-details-toggle]'),
      compare: q('[data-compare]'),
      cta: q('[data-cta]'),
      plans: q('[data-plans]'),
      badge: q('[data-badge]'),
      badgeInner: q('[data-badge-inner]'),
      status: q('[data-status]'),
    };

    const controller = new AbortController();
    const { signal } = controller;
    const state = { usage: { ...PRESETS[DEFAULT_PRESET] }, yearly: false, pinned: null };

    const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduce = Boolean(motionQuery && motionQuery.matches);
    if (motionQuery && typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', event => { reduce = event.matches; }, { signal });
    }

    let lastBest = null;
    let lastShown = null;
    let hoverKey = null;
    let focusKey = null;
    let announceTimer = 0;
    let ctaTimer = 0;
    let ctaState = 'idle';
    let badgeTarget = '';
    let sheenAnimation = null;

    /* Sliders */
    const metrics = qa('[data-metric]').map(el => {
      const key = el.dataset.metric;
      const m = METRICS[key];
      const input = el.querySelector('.tw-range');
      input.min = String(m.scale === 'log' ? 0 : m.min);
      input.max = String(m.scale === 'log' ? LOG_STEPS : m.max);
      input.step = '1';

      const ticks = el.querySelector('[data-ticks]');
      ticks.replaceChildren(...m.ticks.map(value => {
        const tick = make('span', null, formatMetric(key, value));
        tick.style.setProperty('--t', shareOf(key, value).toFixed(4));
        return tick;
      }));

      input.addEventListener('input', () => {
        state.usage[key] = fromPosition(key, Number(input.value));
        render();
      }, { signal });
      input.addEventListener('focus', () => { focusKey = key; updateHighlight(); }, { signal });
      input.addEventListener('blur', () => { focusKey = null; updateHighlight(); }, { signal });
      el.addEventListener('pointerenter', () => { hoverKey = key; updateHighlight(); }, { signal });
      el.addEventListener('pointerleave', () => { hoverKey = null; updateHighlight(); }, { signal });

      return {
        key,
        input,
        wrap: el.querySelector('[data-range-wrap]'),
        readout: el.querySelector('[data-readout]'),
        incl: el.querySelector('[data-incl]'),
        cost: el.querySelector('[data-cost]'),
      };
    });

    for (const row of els.rows) {
      row.addEventListener('pointerenter', () => { hoverKey = row.dataset.row; updateHighlight(); }, { signal });
      row.addEventListener('pointerleave', () => { hoverKey = null; updateHighlight(); }, { signal });
    }

    /* Presets and billing */
    for (const button of els.presets) {
      button.addEventListener('click', () => {
        state.usage = { ...PRESETS[button.dataset.preset] };
        render();
      }, { signal });
    }

    els.save.textContent = `−${fmtPercent.format(YEARLY_DISCOUNT)}`;
    for (const input of els.billingInputs) {
      input.addEventListener('change', () => {
        if (!input.checked) return;
        state.yearly = input.value === 'yearly';
        els.billingTrack.dataset.billing = input.value;
        render();
      }, { signal });
    }

    /* Summary controls */
    els.unpin.addEventListener('click', () => {
      state.pinned = null;
      render();
      els.sumTitle.focus({ preventScroll: true });
    }, { signal });

    els.detailsToggle.addEventListener('click', () => {
      const open = els.detailsToggle.getAttribute('aria-expanded') !== 'true';
      els.detailsToggle.setAttribute('aria-expanded', String(open));
      els.summary.classList.toggle('is-open', open);
    }, { signal });

    els.cta.addEventListener('click', () => {
      if (ctaState !== 'idle') return;
      setCta('busy');
      ctaTimer = setTimeout(() => {
        setCta('done');
        announce(t('Trial reserved. Check your inbox for the API key.'));
        ctaTimer = setTimeout(() => setCta('idle'), CTA_DONE_MS);
      }, CTA_BUSY_MS);
    }, { signal });

    function setCta(next) {
      ctaState = next;
      els.cta.classList.toggle('is-busy', next === 'busy');
      els.cta.classList.toggle('is-done', next === 'done');
      els.cta.setAttribute('aria-disabled', String(next !== 'idle'));
      updateCtaLabel();
    }

    function updateCtaLabel() {
      if (ctaState === 'busy') els.cta.textContent = t('Reserving your trial…');
      else if (ctaState === 'done') els.cta.textContent = t('Trial reserved');
      else if (lastShown) els.cta.textContent = fill('Start with {plan}', { plan: lastShown.plan.name });
    }

    /* Plan cards */
    const cards = new Map();
    PLANS.forEach((plan, index) => {
      const card = buildCard(plan, index);
      cards.set(plan.id, card);
      els.plans.insertBefore(card.el, els.badge);
      card.btn.addEventListener('click', () => {
        if ((lastBest && plan.id === lastBest.plan.id) || state.pinned === plan.id) state.pinned = null;
        else state.pinned = plan.id;
        render();
      }, { signal });
    });

    function buildCard(plan, index) {
      const el = make('article', 'tw-plan');
      el.dataset.plan = plan.id;
      el.setAttribute('aria-labelledby', `tw-plan-${plan.id}`);

      const top = make('div', 'tw-plan-top');
      const titles = make('div');
      const name = make('h4', 'tw-plan-name', plan.name);
      name.id = `tw-plan-${plan.id}`;
      titles.append(name, make('p', 'tw-plan-tag', t(plan.tagline)));
      const tier = make('span', 'tw-tier');
      tier.setAttribute('aria-hidden', 'true');
      PLANS.forEach((_, i) => tier.append(make('span', i <= index ? 'is-on' : null)));
      top.append(titles, tier);

      const best = make('p', 'tw-sr');
      const price = make('p', 'tw-plan-price');
      const amount = make('span', 'tw-plan-amount');
      const per = make('span', 'tw-plan-per', t('/mo'));
      const was = make('s', 'tw-plan-was');
      was.setAttribute('aria-hidden', 'true');
      price.append(amount, per, was);
      const note = make('p', 'tw-plan-note');

      const list = make('ul', 'tw-plan-list');
      [
        fill('{n} requests per month', { n: fmtCompact.format(plan.requests) }),
        plan.seats === 1 ? t('1 seat included') : fill('{n} seats included', { n: fmtNumber.format(plan.seats) }),
        fill('{n} of storage', { n: formatStorage(plan.storage) }),
        Number.isFinite(plan.maxSeats) ? fill('Up to {n} seats', { n: fmtNumber.format(plan.maxSeats) }) : t('Unlimited seats'),
        fill('Then {rate} per 1k requests', { rate: fmtRate.format(plan.perKRequests) }),
      ].forEach(text => list.append(make('li', null, text)));

      const btn = make('button', 'tw-plan-btn');
      btn.type = 'button';
      el.append(top, best, price, note, list, btn);
      return { el, amount, per, was, note, btn, best };
    }

    /* Badge travel */
    function placeBadge(animate) {
      const card = lastBest && cards.get(lastBest.plan.id);
      if (!card) return;
      const x = Math.round(card.el.offsetLeft + card.el.offsetWidth / 2 - els.badge.offsetWidth / 2);
      const y = Math.round(card.el.offsetTop - els.badge.offsetHeight / 2);
      const target = `${x},${y}`;
      if (target === badgeTarget) return;
      badgeTarget = target;
      const travel = animate && !reduce;
      els.badge.classList.toggle('is-instant', !travel);
      els.badge.style.transform = `translate(${x}px, ${y}px)`;
      els.badge.classList.add('is-placed');
      if (travel && typeof els.badgeInner.animate === 'function') {
        els.badgeInner.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.18) rotate(-3deg)' }, { transform: 'scale(1)' }],
          { duration: BADGE_POP_MS, easing: 'cubic-bezier(.34,1.45,.5,1)' }
        );
      }
    }

    let resizeObserver = null;
    if (typeof window.ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(() => placeBadge(false));
      resizeObserver.observe(els.plans);
      resizeObserver.observe(els.badge);
    } else {
      window.addEventListener('resize', () => placeBadge(false), { signal });
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (!signal.aborted) placeBadge(false); });
    }

    /* Total count-up */
    let displayedTotal = null;
    let tween = null;
    let raf = 0;

    function showTotal(value) {
      if (displayedTotal === null || reduce) {
        cancelAnimationFrame(raf);
        raf = 0;
        tween = null;
        displayedTotal = value;
        els.total.textContent = money(value);
        return;
      }
      if ((tween ? tween.to : displayedTotal) === value) return;
      tween = { from: displayedTotal, to: value, start: performance.now() };
      if (!raf) raf = requestAnimationFrame(stepTotal);
      playSheen();
    }

    function stepTotal(now) {
      const progress = Math.min(1, (now - tween.start) / TOTAL_TWEEN_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      displayedTotal = tween.from + (tween.to - tween.from) * eased;
      els.total.textContent = money(Math.round(displayedTotal));
      if (progress < 1) {
        raf = requestAnimationFrame(stepTotal);
      } else {
        displayedTotal = tween.to;
        tween = null;
        raf = 0;
      }
    }

    function playSheen() {
      if (reduce || typeof els.sheen.animate !== 'function') return;
      if (sheenAnimation && sheenAnimation.playState === 'running') return;
      sheenAnimation = els.sheen.animate(
        [{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }],
        { duration: SHEEN_MS, easing: 'cubic-bezier(.22,1,.36,1)' }
      );
    }

    /* Highlight: a hovered or focused slider or row dims the other segments */
    function updateHighlight() {
      const key = hoverKey || focusKey;
      for (const seg of els.segs) seg.classList.toggle('is-dim', Boolean(key) && seg.dataset.seg !== key);
      for (const row of els.rows) row.classList.toggle('is-dim', Boolean(key) && row.dataset.row !== key);
    }

    /* Rendering */
    function detailFor(key, shown) {
      const { plan, over, keep } = shown;
      if (key === 'platform') {
        return state.yearly
          ? fill('{plan} plan · {pct} off yearly', { plan: plan.name, pct: fmtPercent.format(YEARLY_DISCOUNT) })
          : fill('{plan} plan', { plan: plan.name });
      }
      if (over[key] === 0) return fill('Within the {incl} included', { incl: includedText(key, plan) });
      if (key === 'requests') {
        return fill('{over} above {incl} · {rate} per 1k', { over: fmtCompact.format(over.requests), incl: fmtCompact.format(plan.requests), rate: fmtRate.format(plan.perKRequests) });
      }
      if (key === 'seats') {
        return fill('{n} × {rate} per extra seat', { n: fmtNumber.format(over.seats), rate: fmtRate.format(plan.perSeat * keep) });
      }
      return fill('{over} above {incl} · {rate} per GB', { over: formatStorage(over.storage), incl: formatStorage(plan.storage), rate: fmtRate.format(plan.perGB) });
    }

    function renderMetrics(shown) {
      for (const m of metrics) {
        const value = state.usage[m.key];
        if (fromPosition(m.key, Number(m.input.value)) !== value) m.input.value = String(toPosition(m.key, value));
        const min = Number(m.input.min);
        const max = Number(m.input.max);
        m.input.style.setProperty('--p', ((Number(m.input.value) - min) / (max - min)).toFixed(4));
        m.input.setAttribute('aria-valuetext', valueText(m.key, value));
        m.readout.textContent = formatMetric(m.key, value);
        m.wrap.style.setProperty('--q', shareOf(m.key, shown.plan[m.key]).toFixed(4));
        m.incl.textContent = fill('{plan} includes {incl}', { plan: shown.plan.name, incl: includedText(m.key, shown.plan) });
        const part = shown.parts[m.key];
        m.cost.textContent = part > 0 ? fill('+{amount}/mo', { amount: money(part) }) : t('No extra cost');
        m.cost.classList.toggle('is-free', part === 0);
      }
    }

    function renderSummary(shown, best, eligible) {
      const pinned = shown !== best;
      els.summary.classList.toggle('is-pinned', pinned);
      els.sumMode.textContent = pinned ? t('Previewing') : t('Best fit');
      els.sumPlan.textContent = shown.plan.name;
      els.unpin.hidden = !pinned;
      showTotal(shown.total);

      if (state.yearly) {
        const monthly = quote(shown.plan, state.usage, false);
        els.totalNote.textContent = fill('Billed yearly as {amount} · saves {save}/mo', { amount: money(shown.total * 12), save: money(monthly.total - shown.total) });
      } else {
        const yearly = quote(shown.plan, state.usage, true);
        els.totalNote.textContent = fill('Billed monthly · yearly saves {save}/mo', { save: money(shown.total - yearly.total) });
      }

      for (const seg of els.segs) {
        const part = shown.parts[seg.dataset.seg];
        const share = shown.total > 0 ? part / shown.total : 0;
        seg.style.width = `${(share * 100).toFixed(3)}%`;
        seg.classList.toggle('is-labeled', share >= LABEL_MIN_SHARE);
        seg.firstElementChild.textContent = money(part);
      }

      for (const row of els.rows) {
        const key = row.dataset.row;
        row.querySelector('[data-amount]').textContent = money(shown.parts[key]);
        row.querySelector('[data-detail]').textContent = detailFor(key, shown);
      }

      let compare = '';
      if (pinned) {
        const diff = shown.total - best.total;
        compare = diff > 0
          ? fill('{amount}/mo more than {plan}, the best fit', { amount: money(diff), plan: best.plan.name })
          : fill('Same price as {plan}', { plan: best.plan.name });
      } else {
        const next = eligible.filter(item => item !== best).sort((a, b) => a.total - b.total)[0];
        if (next && next.total > best.total) compare = fill('{amount}/mo less than {plan}', { amount: money(next.total - best.total), plan: next.plan.name });
      }
      els.compare.textContent = compare;
      updateCtaLabel();
    }

    function renderPlans(quotes, best, shown) {
      quotes.forEach((item, index) => {
        const plan = PLANS[index];
        const card = cards.get(plan.id);
        const available = Boolean(item);
        card.el.classList.toggle('is-best', item === best);
        card.el.classList.toggle('is-shown', item === shown);
        card.el.classList.toggle('is-unavailable', !available);
        card.amount.textContent = available ? money(item.total) : t('Not available');
        card.per.hidden = !available;

        let was = '';
        if (available && state.yearly) {
          const full = quote(plan, state.usage, false).total;
          if (full > item.total) was = money(full);
        }
        card.was.textContent = was;

        card.note.textContent = available
          ? t(state.yearly ? 'For your usage, billed yearly' : 'For your usage, billed monthly')
          : fill('Built for up to {n} seats', { n: fmtNumber.format(plan.maxSeats) });
        card.btn.disabled = !available;
        card.btn.setAttribute('aria-pressed', String(item === shown));
        if (!available) card.btn.textContent = t('Over the seat limit');
        else card.btn.textContent = item === shown ? t('In your estimate') : t('Show in estimate');
        card.best.textContent = item === best ? t('Best fit for your usage') : '';
      });
    }

    function announce(message) {
      clearTimeout(announceTimer);
      els.status.textContent = message;
    }

    function scheduleAnnounce(shown, best) {
      clearTimeout(announceTimer);
      announceTimer = setTimeout(() => {
        els.status.textContent = shown === best
          ? fill('{total} per month on {plan}, the best fit for your usage.', { total: money(shown.total), plan: shown.plan.name })
          : fill('Previewing {plan}: {total} per month.', { total: money(shown.total), plan: shown.plan.name });
      }, ANNOUNCE_DELAY_MS);
    }

    function render({ initial = false } = {}) {
      const quotes = PLANS.map(plan => quote(plan, state.usage, state.yearly));
      const eligible = quotes.filter(Boolean);
      const best = eligible.reduce((a, b) => (b.total < a.total ? b : a));
      const pinnedQuote = state.pinned ? quotes.find(item => item && item.plan.id === state.pinned) : null;
      if (!pinnedQuote || pinnedQuote === best) state.pinned = null;
      const shown = state.pinned ? pinnedQuote : best;
      const bestChanged = !lastBest || lastBest.plan.id !== best.plan.id;

      lastBest = best;
      lastShown = shown;
      renderMetrics(shown);
      renderSummary(shown, best, eligible);
      renderPlans(quotes, best, shown);
      for (const button of els.presets) button.setAttribute('aria-pressed', String(sameUsage(PRESETS[button.dataset.preset], state.usage)));
      placeBadge(bestChanged && !initial);
      if (!initial) scheduleAnnounce(shown, best);
    }

    render({ initial: true });

    return function destroy() {
      controller.abort();
      if (resizeObserver) resizeObserver.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(announceTimer);
      clearTimeout(ctaTimer);
      if (sheenAnimation) sheenAnimation.cancel();
    };
  }

  // Each section gets root.usageCalculator.destroy() to remove its listeners, observer, frame and timers.
  document.querySelectorAll(ROOT_SELECTOR).forEach(root => {
    root.usageCalculator = { destroy: init(root) };
  });
})();
