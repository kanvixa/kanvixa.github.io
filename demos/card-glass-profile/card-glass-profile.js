'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-glass]';
const FOLLOW_SELECTOR = '[data-glass-follow]';        // toggle button with aria-pressed
const FOLLOWERS_SELECTOR = '[data-glass-followers]';  // element with data-count="<number>"
const FOLLOW_LABELS = { off: 'Follow', on: 'Following' };
const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';   // KX_LANG is set by the storefront (../i18n.js)

const numberFormat = new Intl.NumberFormat(LOCALE);

function setup(card) {
  // The highlight under the pointer. Without a pointer (keyboard), the stylesheet shows it at the top edge.
  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--gx', (event.clientX - rect.left).toFixed(0) + 'px');
    card.style.setProperty('--gy', (event.clientY - rect.top).toFixed(0) + 'px');
  });
  card.addEventListener('pointerleave', () => {
    card.style.removeProperty('--gx');
    card.style.removeProperty('--gy');
  });

  const follow = card.querySelector(FOLLOW_SELECTOR);
  const followers = card.querySelector(FOLLOWERS_SELECTOR);
  if (!follow) return;

  // The markup holds the count as it is right now, whether or not the visitor already follows.
  follow.addEventListener('click', () => {
    const next = follow.getAttribute('aria-pressed') !== 'true';
    follow.setAttribute('aria-pressed', String(next));
    follow.textContent = next ? FOLLOW_LABELS.on : FOLLOW_LABELS.off;
    if (!followers) return;
    const count = Number(followers.dataset.count) + (next ? 1 : -1);
    followers.dataset.count = String(count);
    followers.textContent = numberFormat.format(count);
  });
}

document.querySelectorAll(SELECTOR).forEach(setup);
