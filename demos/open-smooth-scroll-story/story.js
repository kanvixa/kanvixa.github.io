// Open Smooth Scroll Story: Lenis 1.3.29 drives the scroll; this file adds progress, parallax, reveals and a velocity meter.
import Lenis from './vendor/lenis.mjs';

// ---- Customization -------------------------------------------------------
const LERP = 0.085;                // 0..1, lower = heavier glide
const WHEEL_MULTIPLIER = 1;        // wheel distance factor
const REVEAL_THRESHOLD = 0.25;     // share of an element in view before it fades in
const METER_MAX = 60;              // velocity (px per frame) that fills the meter
// --------------------------------------------------------------------------

const root = document.getElementById('story');
const bar = root.querySelector('#bar');
const needle = root.querySelector('#needle');
const speed = root.querySelector('#speed');
const layers = [...root.querySelectorAll('[data-speed]')].map((el) => ({ el, speed: Number(el.dataset.speed), section: el.closest('section') }));
const links = [...root.querySelectorAll('.top nav a')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

document.documentElement.classList.add('has-story');

// Lenis honors prefers-reduced-motion on its own (respectReducedMotion defaults to true):
// smoothing is off and scrollTo / anchors jump instantly.
const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: LERP, wheelMultiplier: WHEEL_MULTIPLIER });

function paint({ scroll, progress, velocity }) {
  bar.style.transform = `scaleX(${progress || 0})`;
  const v = Math.abs(velocity || 0);
  needle.style.transform = `scaleX(${Math.max(0.02, Math.min(1, v / METER_MAX))})`;
  speed.textContent = String(Math.round(v));
  if (reduced.matches) return;     // no parallax with reduced motion
  // Offset is measured from the layer's own section, so shapes further down the page stay near their frame.
  for (const l of layers) l.el.style.transform = `translate3d(0,${((scroll - l.section.offsetTop) * l.speed).toFixed(1)}px,0)`;
}
lenis.on('scroll', paint);
paint({ scroll: window.scrollY, progress: 0, velocity: 0 });

// Reveal on enter.
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); }
}, { threshold: REVEAL_THRESHOLD });
root.querySelectorAll('.reveal').forEach((el) => seen.observe(el));

// Mark the chapter that crosses the middle of the viewport in the nav.
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    for (const a of links) {
      if (a.hash === `#${e.target.id}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  }
}, { rootMargin: '-50% 0px -50% 0px' });
root.querySelectorAll('main > section[id]').forEach((s) => spy.observe(s));

root.querySelector('#top').addEventListener('click', () => lenis.scrollTo(0));

// Teardown when porting to a framework: lenis.destroy(); seen.disconnect(); spy.disconnect();
// and remove the 'has-story' class from <html>.
