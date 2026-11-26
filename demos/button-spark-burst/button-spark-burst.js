'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-spark]';        // data-spark = 'sparks' | 'confetti' | 'mix'
const PARTICLES_PER_BURST = 48;
const MAX_PARTICLES = 700;              // oldest particles are dropped beyond this
const SPEED_MIN = 3;                    // px per frame at 60 fps
const SPEED_MAX = 13;
const LIFT = 3.5;                       // extra upward speed, so the burst rises before it falls
const GRAVITY = 0.28;                   // px per frame, per frame
const DRAG = 0.972;                     // velocity kept per frame
const LIFE_MIN_MS = 700;
const LIFE_MAX_MS = 1600;
const SPARK_STREAK = 2.4;               // streak length, in frames of travel
const CONFETTI_SIZE = [5, 11];          // px, min and max
const DEFAULT_COLORS = ['#ff2d87', '#ffd60a', '#22d3ee', '#2dd4a7', '#7c3aed'];
const POP_CLASS = 'is-popped';
const POP_MS = 450;

// Demo only: bursts fired on load so the page opens with sparks in the air. [button index, delay in ms]
const INTRO_BURSTS = [[0, 350], [1, 1000], [3, 1700], [2, 2400], [0, 3200], [1, 4100]];

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const particles = [];
let canvas = null;
let ctx = null;
let frame = 0;
let lastTime = 0;

const rand = (min, max) => min + Math.random() * (max - min);

function fitCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function ensureCanvas() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'spark-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  ctx = canvas.getContext('2d');
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
}

// Throws particles from a viewport point. kind: 'sparks' | 'confetti' | 'mix'.
function burst(x, y, { colors = DEFAULT_COLORS, kind = 'mix', count = PARTICLES_PER_BURST } = {}) {
  if (reduceMotion.matches) return;
  ensureCanvas();
  const now = performance.now();
  for (let i = 0; i < count; i += 1) {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(SPEED_MIN, SPEED_MAX);
    const confetti = kind === 'confetti' || (kind === 'mix' && i % 2 === 0);
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - LIFT,
      born: now,
      life: rand(LIFE_MIN_MS, LIFE_MAX_MS),
      color: colors[i % colors.length],
      confetti,
      size: confetti ? rand(CONFETTI_SIZE[0], CONFETTI_SIZE[1]) : rand(1.5, 3.2),
      spin: rand(0, Math.PI * 2),
      spinSpeed: rand(-0.3, 0.3),
    });
  }
  if (particles.length > MAX_PARTICLES) particles.splice(0, particles.length - MAX_PARTICLES);
  if (!frame) {
    lastTime = now;
    frame = requestAnimationFrame(draw);
  }
}

function draw(now) {
  const step = Math.min((now - lastTime) / (1000 / 60), 3); // 1 = one 60 fps frame
  lastTime = now;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    const age = (now - p.born) / p.life;
    if (age >= 1) {
      particles.splice(i, 1);
      continue;
    }
    const drag = Math.pow(DRAG, step);
    p.vx *= drag;
    p.vy = p.vy * drag + GRAVITY * step;
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.spin += p.spinSpeed * step;

    ctx.globalAlpha = 1 - age * age;
    if (p.confetti) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.scale(1, Math.cos(p.spin * 1.7)); // fake tumble
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
      ctx.restore();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * SPARK_STREAK, p.y - p.vy * SPARK_STREAK);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  frame = particles.length ? requestAnimationFrame(draw) : 0;
}

function optionsOf(button) {
  const list = (button.dataset.sparkColors || '').split(',').map((c) => c.trim()).filter(Boolean);
  return { colors: list.length ? list : DEFAULT_COLORS, kind: button.dataset.spark || 'mix' };
}

function pop(button) {
  button.classList.remove(POP_CLASS);
  void button.offsetWidth; // restart the CSS animation
  button.classList.add(POP_CLASS);
  clearTimeout(button.sparkTimer);
  button.sparkTimer = setTimeout(() => button.classList.remove(POP_CLASS), POP_MS);
}

function burstFromButton(button, clientX, clientY) {
  const rect = button.getBoundingClientRect();
  const hasPoint = typeof clientX === 'number' && (clientX !== 0 || clientY !== 0); // keyboard clicks report 0, 0
  burst(hasPoint ? clientX : rect.left + rect.width / 2, hasPoint ? clientY : rect.top + rect.height / 2, optionsOf(button));
  pop(button);
}

const buttons = Array.from(document.querySelectorAll(SELECTOR));
for (const button of buttons) {
  button.addEventListener('click', (event) => burstFromButton(button, event.clientX, event.clientY));
}

if (!reduceMotion.matches) {
  for (const [index, delay] of INTRO_BURSTS) {
    if (!buttons[index]) continue;
    setTimeout(() => {
      const rect = buttons[index].getBoundingClientRect();
      burst(rect.left + rect.width / 2, rect.top, optionsOf(buttons[index]));
    }, delay);
  }
}

window.sparkBurst = burst;
