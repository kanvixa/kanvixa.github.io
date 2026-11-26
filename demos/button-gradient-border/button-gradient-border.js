'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-gradient-border]';
const IDLE_RATE = 1;      // playback rate of the spin and the pulse at rest
const ACTIVE_RATE = 3;    // rate on hover, on keyboard focus and for buttons with the class is-active
const ACTIVE_CLASS = 'is-active';

// The rotation and the pulse are CSS animations. The script only changes their playback rate,
// which speeds them up without the jump that changing animation-duration would cause.
function setRate(button, rate) {
  if (typeof button.getAnimations !== 'function') return;
  for (const animation of button.getAnimations({ subtree: true })) {
    if (typeof animation.updatePlaybackRate === 'function') animation.updatePlaybackRate(rate);
    else animation.playbackRate = rate;
  }
}

function restingRate(button) {
  return button.classList.contains(ACTIVE_CLASS) ? ACTIVE_RATE : IDLE_RATE;
}

function bind(button) {
  let hovered = false;
  let focused = false;
  const sync = () => setRate(button, hovered || focused ? ACTIVE_RATE : restingRate(button));

  button.addEventListener('pointerenter', () => { hovered = true; sync(); });
  button.addEventListener('pointerleave', () => { hovered = false; sync(); });
  button.addEventListener('focus', () => { focused = button.matches(':focus-visible'); sync(); });
  button.addEventListener('blur', () => { focused = false; sync(); });
  sync();
}

document.querySelectorAll(SELECTOR).forEach(bind);
