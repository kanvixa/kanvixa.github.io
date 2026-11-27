// Open Confetti Celebrate: one button, four confetti styles, on canvas-confetti 1.9.4.
import confetti from './vendor/confetti.module.mjs';

// ---- Customization -------------------------------------------------------
const COLORS = ['#7c3aed', '#ff2d87', '#ff7a1a', '#22d3ee', '#ffd23f'];
const AUTO_FIRE_ON_LOAD = true;    // one burst shortly after load (skipped with reduced motion)
const AUTO_FIRE_DELAY_MS = 600;
const STILL_PIECES = 90;           // pieces of the still scatter behind the card
const STILL_SEED = 7;              // change for another fixed layout
const PT = window.KX_LANG === 'pt';   // set by the storefront (../i18n.js); undefined anywhere else, so English stays
const LABELS = PT
  ? { burst: 'Explosão', cannons: 'Canhões laterais', stars: 'Estrelas', fireworks: 'Fogos de artifício' }
  : { burst: 'Burst', cannons: 'Side cannons', stars: 'Stars', fireworks: 'Fireworks' };
// --------------------------------------------------------------------------

const root = document.getElementById('celebrate');
const button = root.querySelector('#fire');
const status = root.querySelector('#status');
const still = root.querySelector('#still');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

// Own canvas, so the effect stays inside this item. The library does nothing when reduced motion is on.
const fire = confetti.create(root.querySelector('#confetti'), { resize: true, disableForReducedMotion: true });
const timers = new Set();
let count = 0;

// Where the button sits, as the 0..1 origin the library expects.
function origin() {
  const r = button.getBoundingClientRect();
  return { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight };
}
function later(ms, fn) {
  const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
  timers.add(id);
}

const STYLES = {
  burst() {
    fire({ particleCount: 140, spread: 85, startVelocity: 48, origin: origin(), colors: COLORS });
  },
  cannons() {
    fire({ particleCount: 90, angle: 60, spread: 60, startVelocity: 62, origin: { x: 0, y: 0.75 }, colors: COLORS });
    fire({ particleCount: 90, angle: 120, spread: 60, startVelocity: 62, origin: { x: 1, y: 0.75 }, colors: COLORS });
  },
  stars() {
    const base = { spread: 360, startVelocity: 26, gravity: 0.5, decay: 0.94, ticks: 90, origin: origin(), colors: COLORS };
    fire({ ...base, particleCount: 45, shapes: ['star'], scalar: 1.3 });
    fire({ ...base, particleCount: 20, shapes: ['circle'], scalar: 0.7 });
  },
  fireworks() {
    for (let i = 0; i < 5; i++) {
      later(i * 260, () => fire({
        particleCount: 70, spread: 360, startVelocity: 30, ticks: 70, gravity: 0.8,
        origin: { x: 0.15 + Math.random() * 0.7, y: 0.15 + Math.random() * 0.35 }, colors: COLORS,
      }));
    }
  },
};

function celebrate() {
  const style = root.querySelector('input[name="style"]:checked').value;
  count += 1;
  const times = `${count} ${count === 1 ? 'vez' : 'vezes'}`;   // Portuguese only
  if (reduced.matches) {
    status.textContent = PT
      ? `Você já comemorou ${times}. Este aparelho está com movimento reduzido, então o confete fica parado.`
      : `Celebrated ${count}×. Motion is reduced on this device, so the confetti stays still.`;
    return;
  }
  STYLES[style]();
  status.textContent = PT ? `${LABELS[style]} no ar. Você já comemorou ${times}.` : `${LABELS[style]} launched. Celebrated ${count}×.`;
}
button.addEventListener('click', celebrate);

// Still scatter: seeded, so every load (and the thumbnail) shows the same layout. The card sits on top of it.
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(STILL_SEED);
for (let i = 0; i < STILL_PIECES; i++) {
  const x = rand() * 100;
  const y = rand() * 100;
  const size = 6 + rand() * 10;
  const el = document.createElement('i');
  if (rand() < 0.35) el.className = 'dot';
  el.style.cssText = `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${size.toFixed(0)}px;height:${(size * (el.className ? 1 : 0.55)).toFixed(0)}px;` +
    `background:${COLORS[i % COLORS.length]};transform:rotate(${(rand() * 360).toFixed(0)}deg)`;
  still.append(el);
}

if (AUTO_FIRE_ON_LOAD && !reduced.matches) later(AUTO_FIRE_DELAY_MS, () => STYLES.burst());

// Teardown when porting to a framework: timers.forEach(clearTimeout); fire.reset();
