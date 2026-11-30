'use strict';

/* ---------- Options ---------- */
const BOARD_SELECTOR = '[data-kanban]';
const DRAG_THRESHOLD = 5;      // px a mouse or pen travels before a press becomes a drag
const TOUCH_HOLD_MS = 240;     // press-and-hold that starts a touch drag, so a swipe still scrolls
const TOUCH_SLOP = 8;          // px a finger may wander during the hold
const SLOT_MS = 220;           // placeholder slot opening and closing
const SETTLE_MS = 260;         // flight of a released card into its slot
const MOVE_MS = 200;           // keyboard moves and reset (FLIP)
const LIFT_MS = 200;           // tilt in on pick-up, tilt out on put-down
const PULSE_MS = 340;          // bump of a column count when it changes
const EDGE_ZONE = 56;          // px from an edge where auto-scroll starts while dragging
const MAX_SCROLL_STEP = 16;    // px per frame at the very edge
const HIT_MARGIN_X = 24;       // px around the columns that still count as "over the board"
const HIT_MARGIN_Y = 48;
const DRAG_ROTATE = '-2deg';   // must match .kb-card.is-dragging in the stylesheet
const DRAG_SCALE = '1.04';
const CARRY_ROTATE = '-1.5deg';// must match .kb-card.is-lifted in the stylesheet
const CARRY_SCALE = '1.03';
const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)';
const EASE_POP = 'cubic-bezier(.34,1.56,.64,1)';
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const calm = () => Boolean(motionQuery && motionQuery.matches);
const tr = text => (typeof window.kxT === 'function' ? window.kxT(text) : text);
const fmt = (text, vars) => tr(text).replace(/\{(\w+)\}/g, (_, key) => (key in vars ? String(vars[key]) : ''));
const cardsOf = list => Array.from(list.children).filter(el => el.classList.contains('kb-card'));
const scrollStep = distance => Math.ceil(MAX_SCROLL_STEP * Math.min(1, distance / EDGE_ZONE));

// Web Animations helper: returns null (and the caller finishes at once) under reduced motion.
function play(el, keyframes, options) {
  if (calm() || !options.duration || typeof el.animate !== 'function') return null;
  return el.animate(keyframes, options);
}

function initBoard(root) {
  const scroller = root.querySelector('.kb-scroll');
  const cols = Array.from(root.querySelectorAll('.kb-col'));
  const lists = cols.map(col => col.querySelector('.kb-list'));
  const countEls = cols.map(col => col.querySelector('[data-kb-count]'));
  const pills = cols.map(col => col.querySelector('.kb-count'));
  const meters = cols.map(col => col.querySelector('.kb-meter'));
  const warns = cols.map(col => col.querySelector('[data-kb-warn]'));
  const doneCol = cols.findIndex(col => col.hasAttribute('data-kb-done'));
  const layer = root.querySelector('.kb-layer');
  const live = root.querySelector('[data-kb-live]');
  const help = root.querySelector('[data-kb-help]');
  const summary = root.querySelector('[data-kb-summary]');
  const bar = root.querySelector('[data-kb-bar]');
  const alertBox = root.querySelector('[data-kb-alert]');
  const alertText = root.querySelector('[data-kb-alert-text]');
  const resetBtn = root.querySelector('[data-kb-reset]');

  const initial = lists.map(cardsOf);
  const written = new WeakMap();   // last text written per element, so unchanged text is not rewritten
  const flips = new WeakMap();     // running FLIP animation per card
  const lastCount = [];
  const listeners = new AbortController();
  const signal = listeners.signal;

  let gesture = null;  // AbortController for the window listeners of the current press
  let press = null;    // pointer is down on a card, drag not started yet
  let drag = null;     // pointer drag in progress
  let carry = null;    // keyboard carry in progress
  let liveTimer = 0;
  let blurTimer = 0;

  if (help && help.id) root.querySelectorAll('.kb-card').forEach(card => card.setAttribute('aria-describedby', help.id));

  /* ---------- Reading the board ---------- */
  const colOf = card => lists.indexOf(card.parentElement);
  const wipOf = i => Number(cols[i].dataset.wip) || 0;
  const colName = i => cols[i].querySelector('.kb-col__title').textContent.trim();
  const titleOf = card => card.querySelector('.kb-card__title').textContent.trim();
  const countIn = i => lists[i].querySelectorAll(':scope > .kb-card, :scope > .kb-slot:not(.is-closing)').length;

  function where(card) {
    const col = colOf(card);
    const cards = cardsOf(lists[col]);
    return { col, column: colName(col), pos: cards.indexOf(card) + 1, total: cards.length, task: titleOf(card) };
  }

  function isInitial() {
    return lists.every((list, i) => {
      const now = cardsOf(list);
      return now.length === initial[i].length && now.every((card, k) => card === initial[i][k]);
    });
  }

  function limitNote(i) {
    const n = countIn(i);
    const wip = wipOf(i);
    return wip > 0 && n > wip ? ` ${fmt('{column} is over its WIP limit: {count} of {limit}.', { column: colName(i), count: n, limit: wip })}` : '';
  }

  /* ---------- Writing the board ---------- */
  function setText(el, text) {
    if (!el || written.get(el) === text) return;
    el.textContent = text;
    written.set(el, text);
  }

  function announce(message) {
    if (!live) return;
    clearTimeout(liveTimer);
    live.textContent = '';
    liveTimer = setTimeout(() => { live.textContent = message; }, 60);
  }

  function pulse(el) {
    if (el) play(el, [{ scale: '1' }, { scale: '1.2' }, { scale: '1' }], { duration: PULSE_MS, easing: EASE_OUT });
  }

  function paintMeter(meter, n, wip) {
    if (!meter || !wip) return;
    const segments = Math.max(wip, n);
    const painted = meter.childElementCount > 0;
    while (meter.childElementCount < segments) {
      const seg = document.createElement('i');
      if (painted) seg.className = 'is-new';
      meter.append(seg);
    }
    while (meter.childElementCount > segments) meter.lastElementChild.remove();
    Array.from(meter.children).forEach((seg, k) => {
      seg.classList.toggle('is-on', k < n && k < wip);
      seg.classList.toggle('is-extra', k >= wip);
    });
  }

  // Counts, WIP states, summary and the slot label are all derived from the DOM.
  function refresh() {
    let total = 0;
    let overCols = 0;
    const targetCol = drag ? drag.col : carry ? colOf(carry.card) : -1;

    cols.forEach((col, i) => {
      const n = countIn(i);
      const wip = wipOf(i);
      const over = wip > 0 && n > wip;
      total += n;
      if (over) overCols += 1;
      if (lastCount[i] !== n) {
        setText(countEls[i], String(n));
        if (lastCount[i] !== undefined) pulse(pills[i]);
        lastCount[i] = n;
      }
      col.classList.toggle('is-over', over);
      col.classList.toggle('is-full', wip > 0 && n === wip);
      col.classList.toggle('is-empty', n === 0);
      col.classList.toggle('is-target', i === targetCol);
      if (warns[i]) {
        warns[i].hidden = !over;
        if (over) setText(warns[i], fmt('Over limit by {n}', { n: n - wip }));
      }
      paintMeter(meters[i], n, wip);
    });

    if (drag) {
      const wip = wipOf(drag.col);
      const over = wip > 0 && countIn(drag.col) > wip;
      drag.slot.classList.toggle('is-over', over);
      setText(drag.slot.querySelector('.kb-slot__label'), tr(over ? 'Over WIP limit' : 'Drop here'));
    }

    const done = doneCol >= 0 ? countIn(doneCol) : 0;
    setText(summary, fmt('{done} of {total} done', { done, total }));
    if (bar) bar.style.width = `${total ? (done / total) * 100 : 0}%`;
    if (alertBox) {
      alertBox.hidden = overCols === 0;
      if (overCols) setText(alertText, fmt(overCols === 1 ? '{n} column over limit' : '{n} columns over limit', { n: overCols }));
    }
    if (resetBtn) resetBtn.setAttribute('aria-disabled', String(isInitial()));
  }

  // FLIP: every card glides from where it was to where the DOM change put it.
  function flip(mutate) {
    const items = Array.from(root.querySelectorAll('.kb-list > .kb-card'));
    const before = items.map(el => el.getBoundingClientRect());
    mutate();
    items.forEach(el => { const running = flips.get(el); if (running) running.cancel(); });
    items.forEach((el, k) => {
      const after = el.getBoundingClientRect();
      const dx = before[k].left - after.left;
      const dy = before[k].top - after.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      const anim = play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: MOVE_MS, easing: EASE_OUT });
      if (anim) flips.set(el, anim);
    });
  }

  /* ---------- Placeholder slot ---------- */
  function makeSlot(height) {
    const slot = document.createElement('li');
    slot.className = 'kb-slot';
    slot.setAttribute('aria-hidden', 'true');
    slot.style.setProperty('--kb-slot-h', `${height}px`);
    const well = document.createElement('span');
    well.className = 'kb-slot__well';
    const label = document.createElement('span');
    label.className = 'kb-slot__label';
    label.textContent = tr('Drop here');
    well.append(label);
    slot.append(well);
    return slot;
  }

  function closeSlot(slot) {
    const from = slot.getBoundingClientRect().height;
    slot.classList.add('is-closing');
    const anim = play(slot, [{ height: `${from}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: SLOT_MS, easing: EASE_OUT, fill: 'forwards' });
    if (drag.slotAnim) { drag.slotAnim.cancel(); drag.slotAnim = null; }
    if (!anim) { slot.remove(); return; }
    const closing = drag.closing;
    closing.set(slot, anim);
    anim.onfinish = () => { slot.remove(); closing.delete(slot); };
  }

  function moveSlot(col, index) {
    if (col === drag.col && index === drag.index) return;
    closeSlot(drag.slot);
    const list = lists[col];
    const slot = makeSlot(drag.height);
    list.insertBefore(slot, cardsOf(list)[index] || null);
    const full = slot.offsetHeight;
    drag.slotAnim = play(slot, [{ height: '0px', opacity: 0 }, { height: `${full}px`, opacity: 1 }], { duration: SLOT_MS, easing: EASE_OUT });
    Object.assign(drag, { slot, col, index });
    refresh();
  }

  // Column by horizontal distance; index by how many card midpoints sit above the pointer.
  // Outside the board the slot goes back to where the card came from.
  function hitTest() {
    const { x, y } = drag;
    const bounds = scroller.getBoundingClientRect();
    const inside = x >= bounds.left - HIT_MARGIN_X && x <= bounds.right + HIT_MARGIN_X
      && y >= bounds.top - HIT_MARGIN_Y && y <= bounds.bottom + HIT_MARGIN_Y;
    if (!inside) { moveSlot(drag.originCol, drag.originIndex); return; }
    const px = Math.min(Math.max(x, bounds.left), bounds.right);
    let col = 0;
    let best = Infinity;
    cols.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const d = px < r.left ? r.left - px : px > r.right ? px - r.right : 0;
      if (d < best) { best = d; col = i; }
    });
    const index = cardsOf(lists[col]).filter(card => {
      const r = card.getBoundingClientRect();
      return r.top + r.height / 2 < y;
    }).length;
    moveSlot(col, index);
  }

  /* ---------- Pointer drag ---------- */
  function endGesture() {
    if (gesture) gesture.abort();
    gesture = null;
  }

  function endPress() {
    if (!press) return;
    clearTimeout(press.hold);
    press.card.classList.remove('is-pressing');
    press = null;
    if (!drag) endGesture();
  }

  function onPointerDown(e) {
    if (press || drag) return;
    const card = e.target.closest('.kb-card');
    if (!card || !lists.includes(card.parentElement)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (carry) dropCarry();
    press = { card, id: e.pointerId, type: e.pointerType, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, hold: 0 };
    try { root.setPointerCapture(e.pointerId); } catch { /* capture is a convenience only */ }
    gesture = new AbortController();
    const opts = { signal: gesture.signal };
    window.addEventListener('pointermove', onPointerMove, opts);
    window.addEventListener('pointerup', onPointerUp, opts);
    window.addEventListener('pointercancel', onPointerCancel, opts);
    if (press.type === 'touch') {
      card.classList.add('is-pressing');
      press.hold = setTimeout(startDrag, TOUCH_HOLD_MS);
    }
  }

  function onPointerMove(e) {
    if (drag) {
      if (e.pointerId !== drag.id || drag.settling) return;
      drag.x = e.clientX;
      drag.y = e.clientY;
      follow();
      hitTest();
      return;
    }
    if (!press || e.pointerId !== press.id) return;
    press.x = e.clientX;
    press.y = e.clientY;
    const distance = Math.hypot(press.x - press.x0, press.y - press.y0);
    if (press.type === 'touch') { if (distance > TOUCH_SLOP) endPress(); }
    else if (distance > DRAG_THRESHOLD) startDrag();
  }

  function onPointerUp(e) {
    if (drag && e.pointerId === drag.id) { if (!drag.settling) settle(); }
    else if (press && e.pointerId === press.id) endPress();
  }

  function onPointerCancel(e) {
    if (drag && e.pointerId === drag.id) { if (!drag.settling) cancelDrag(); }
    else if (press && e.pointerId === press.id) endPress();
  }

  function startDrag() {
    if (!press) return;
    const { card, id, x0, y0, x, y } = press;
    clearTimeout(press.hold);
    card.classList.remove('is-pressing');
    press = null;

    // Layout size, and the rect corrected for any press or hover transform still in flight.
    const rect = card.getBoundingClientRect();
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const left = rect.left + (rect.width - width) / 2;
    const top = rect.top + (rect.height - height) / 2;
    const list = card.parentElement;
    const originCol = lists.indexOf(list);
    const originIndex = cardsOf(list).indexOf(card);

    const slot = makeSlot(height);
    list.insertBefore(slot, card);
    card.style.width = `${width}px`;
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
    card.classList.add('is-dragging');
    layer.append(card);

    drag = {
      card, id, x0, y0, x, y, left, top, height,
      originCol, originIndex, col: originCol, index: originIndex,
      slot, slotAnim: null, settleAnim: null, closing: new Map(), raf: 0, settling: false,
    };
    root.classList.add('is-dragging');
    follow();
    play(card, [{ rotate: '0deg', scale: '1' }, { rotate: DRAG_ROTATE, scale: DRAG_SCALE }], { duration: LIFT_MS, easing: EASE_POP });
    refresh();
    hitTest();
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function follow() {
    drag.card.style.translate = `${drag.x - drag.x0}px ${drag.y - drag.y0}px`;
  }

  // Runs only while a drag is active; requestAnimationFrame already pauses in a hidden tab.
  function autoScroll() {
    if (!drag || drag.settling) return;
    const s = scroller.getBoundingClientRect();
    let dx = 0;
    let dy = 0;
    if (scroller.scrollWidth > scroller.clientWidth + 1 && drag.y > s.top && drag.y < s.bottom) {
      if (drag.x < s.left + EDGE_ZONE) dx = -scrollStep(s.left + EDGE_ZONE - drag.x);
      else if (drag.x > s.right - EDGE_ZONE) dx = scrollStep(drag.x - (s.right - EDGE_ZONE));
    }
    const viewH = document.documentElement.clientHeight;
    if (drag.y < EDGE_ZONE) dy = -scrollStep(EDGE_ZONE - drag.y);
    else if (drag.y > viewH - EDGE_ZONE) dy = scrollStep(drag.y - (viewH - EDGE_ZONE));
    if (dx) scroller.scrollLeft += dx;
    if (dy) window.scrollBy(0, dy);
    if (dx || dy) hitTest();
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function settle() {
    const d = drag;
    d.settling = true;
    cancelAnimationFrame(d.raf);
    endGesture();
    if (d.slotAnim) d.slotAnim.finish();
    d.closing.forEach((anim, slot) => { anim.cancel(); slot.remove(); });
    d.closing.clear();
    const target = d.slot.getBoundingClientRect();
    const from = d.card.style.translate || '0px 0px';
    const to = `${target.left - d.left}px ${target.top - d.top}px`;
    d.card.classList.add('is-settling');
    d.settleAnim = play(d.card, [
      { translate: from, rotate: DRAG_ROTATE, scale: DRAG_SCALE },
      { translate: to, rotate: '0deg', scale: '1' },
    ], { duration: SETTLE_MS, easing: EASE_OUT, fill: 'forwards' });
    d.card.style.translate = to;
    if (d.settleAnim) d.settleAnim.onfinish = () => place(d);
    else place(d);
  }

  function cleanCard(card) {
    card.classList.remove('is-dragging', 'is-settling');
    for (const prop of ['translate', 'left', 'top', 'width']) card.style.removeProperty(prop);
  }

  function place(d) {
    if (d.settleAnim) d.settleAnim.cancel();
    d.slot.replaceWith(d.card);
    cleanCard(d.card);
    drag = null;
    root.classList.remove('is-dragging');
    refresh();
    d.card.focus({ preventScroll: true });
    const spot = where(d.card);
    const moved = spot.col !== d.originCol || spot.pos - 1 !== d.originIndex;
    announce(moved
      ? fmt('Moved {task} to {column}, position {pos} of {total}.', spot) + limitNote(spot.col)
      : fmt('{task} is back in {column}.', spot));
  }

  function cancelDrag() {
    moveSlot(drag.originCol, drag.originIndex);
    settle();
  }

  // Instant restore, used on teardown.
  function abortDrag() {
    if (!drag) return;
    const d = drag;
    cancelAnimationFrame(d.raf);
    if (d.settleAnim) { d.settleAnim.onfinish = null; d.settleAnim.cancel(); }
    if (d.slotAnim) d.slotAnim.cancel();
    d.closing.forEach((anim, slot) => { anim.cancel(); slot.remove(); });
    d.slot.remove();
    const list = lists[d.originCol];
    list.insertBefore(d.card, cardsOf(list)[d.originIndex] || null);
    cleanCard(d.card);
    drag = null;
    root.classList.remove('is-dragging');
    refresh();
  }

  /* ---------- Keyboard carry ---------- */
  function relocate(card, col, index) {
    flip(() => {
      const others = cardsOf(lists[col]).filter(c => c !== card);
      lists[col].insertBefore(card, others[index] || null);
    });
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }

  function pickUp(card) {
    const col = colOf(card);
    carry = { card, originCol: col, originIndex: cardsOf(lists[col]).indexOf(card) };
    card.classList.add('is-lifted');
    refresh();
    announce(fmt('Picked up {task}. {column}, position {pos} of {total}. Arrow keys move it, Space or Enter drops it, Escape cancels.', where(card)));
  }

  function stepCarry(dCol, dIndex) {
    const card = carry.card;
    const from = colOf(card);
    const index = cardsOf(lists[from]).indexOf(card);
    let to = from;
    let next = index + dIndex;
    if (dCol) {
      to = from + dCol;
      if (to < 0 || to >= cols.length) { announce(tr('No more columns this way.')); return; }
      next = Math.min(index, cardsOf(lists[to]).length);
    } else if (next < 0) { announce(tr('Already at the top of the column.')); return; }
    else if (next >= cardsOf(lists[from]).length) { announce(tr('Already at the bottom of the column.')); return; }
    relocate(card, to, next);
    refresh();
    announce(fmt('{column}, position {pos} of {total}.', where(card)) + limitNote(to));
  }

  function putDown(card) {
    carry = null;
    card.classList.remove('is-lifted');
    play(card, [{ rotate: CARRY_ROTATE, scale: CARRY_SCALE }, { rotate: '0deg', scale: '1' }], { duration: LIFT_MS, easing: EASE_POP });
    refresh();
  }

  function dropCarry(quiet) {
    const { card, originCol, originIndex } = carry;
    putDown(card);
    if (quiet) return;
    const spot = where(card);
    const moved = spot.col !== originCol || spot.pos - 1 !== originIndex;
    announce(moved
      ? fmt('Moved {task} to {column}, position {pos} of {total}.', spot) + limitNote(spot.col)
      : fmt('{task} is back in {column}.', spot));
  }

  function cancelCarry() {
    const { card, originCol, originIndex } = carry;
    relocate(card, originCol, originIndex);
    putDown(card);
    announce(fmt('Move cancelled. {task} is back in {column}.', where(card)));
  }

  function focusNeighbour(card, dCol, dIndex) {
    const col = colOf(card);
    const cards = cardsOf(lists[col]);
    const index = cards.indexOf(card);
    let target = null;
    if (dIndex) target = cards[index + dIndex] || null;
    for (let c = col + dCol; dCol && !target && c >= 0 && c < cols.length; c += dCol) {
      const next = cardsOf(lists[c]);
      if (next.length) target = next[Math.min(index, next.length - 1)];
    }
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }

  function onKeyDown(e) {
    if (drag || e.altKey || e.ctrlKey || e.metaKey) return;
    const card = e.target.closest ? e.target.closest('.kb-card') : null;
    if (!card || !lists.includes(card.parentElement)) return;
    const key = e.key;
    const isDropKey = key === ' ' || key === 'Enter';
    if (isDropKey && e.repeat) { e.preventDefault(); return; }
    if (!carry) {
      if (isDropKey) { e.preventDefault(); pickUp(card); }
      else if (ARROWS[key]) { e.preventDefault(); focusNeighbour(card, ...ARROWS[key]); }
      return;
    }
    if (carry.card !== card) return;
    if (ARROWS[key]) { e.preventDefault(); stepCarry(...ARROWS[key]); }
    else if (isDropKey) { e.preventDefault(); dropCarry(); }
    else if (key === 'Escape') { e.preventDefault(); cancelCarry(); }
  }

  // Tabbing away while carrying keeps the card where it is. Checked a tick later because
  // moving a focused node in the DOM blurs it before the script focuses it again.
  function onFocusOut() {
    if (!carry) return;
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
      if (carry && document.hasFocus() && document.activeElement !== carry.card) dropCarry();
    }, 0);
  }

  function onReset() {
    if (drag || isInitial()) return;
    if (carry) dropCarry(true);
    flip(() => initial.forEach((cards, i) => lists[i].append(...cards)));
    refresh();
    announce(tr('Board reset to the starting plan.'));
  }

  /* ---------- Wiring ---------- */
  root.addEventListener('pointerdown', onPointerDown, { signal });
  root.addEventListener('keydown', onKeyDown, { signal });
  root.addEventListener('focusout', onFocusOut, { signal });
  root.addEventListener('dragstart', e => e.preventDefault(), { signal });
  root.addEventListener('contextmenu', e => { if (press || drag) e.preventDefault(); }, { signal });
  // Once a touch drag has started, stop the page from panning under the finger.
  root.addEventListener('touchmove', e => { if (drag && e.cancelable) e.preventDefault(); }, { passive: false, signal });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drag && !drag.settling) { e.preventDefault(); cancelDrag(); }
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    endPress();
    if (drag && !drag.settling) cancelDrag();
  }, { signal });
  if (resetBtn) resetBtn.addEventListener('click', onReset, { signal });

  refresh();

  return function destroy() {
    abortDrag();
    endPress();
    if (carry) dropCarry(true);
    clearTimeout(liveTimer);
    clearTimeout(blurTimer);
    endGesture();
    listeners.abort();
  };
}

const kanbanBoards = Array.from(document.querySelectorAll(BOARD_SELECTOR), initBoard);
window.KanbanMini = { initBoard, destroyAll: () => kanbanBoards.forEach(destroy => destroy()) };
