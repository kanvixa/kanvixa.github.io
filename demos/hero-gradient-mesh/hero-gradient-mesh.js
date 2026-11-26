/* Hero Gradient Mesh: color points that wander over a warped plane and blend by
   distance, drawn by one fragment shader in plain WebGL 1. When WebGL is
   unavailable the CSS gradient under the canvas takes over. */

// ---- Options -------------------------------------------------------------
const COLORS = {
  base: '#0a0a12',
  points: ['#7c3aed', '#ff2d87', '#ff7a1a', '#3b82f6', '#22d3ee'], // 2 to 8 colors, one wandering point each
};
const SPEED = 1;          // 0 = frozen, 2 = fast
const WARP = 0.16;        // how far the plane bends; 0 gives round blobs
const SHARPNESS = 2.2;    // higher = harder borders between colors
const SATURATION = 1.25;  // 1 = as mixed, above 1 = more vivid
const GRAIN = 0.035;      // film grain amount, also hides banding
const START_TIME = 22;    // seconds; the first frame, and the still frame under reduced motion
const MAX_DPR = 1.5;      // cap on device pixel ratio (the shader runs per pixel)
// Add ?fallback to the page URL to see the CSS fallback on a WebGL-capable device.
const FORCE_FALLBACK = new URLSearchParams(window.location.search).has('fallback');
// ---------------------------------------------------------------------------

const POINTS = Math.max(2, Math.min(8, COLORS.points.length));

const VERTEX_SHADER = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define POINTS ${POINTS}

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_warp;
uniform float u_sharpness;
uniform float u_saturation;
uniform float u_grain;
uniform vec3 u_base;
uniform vec3 u_colors[POINTS];

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = u_time;

  // Two rounds of sine warp bend the plane so the color fields never look round.
  p += u_warp * vec2(sin(p.y * 2.3 + t * 0.31), cos(p.x * 1.9 - t * 0.27));
  p += u_warp * 0.5 * vec2(sin(p.y * 4.1 - t * 0.19 + 1.7), cos(p.x * 3.7 + t * 0.23 + 0.6));

  // Every point pulls the pixel toward its color, weighted by inverse distance.
  vec3 sum = u_base * 0.3;
  float total = 0.3;
  for (int i = 0; i < POINTS; i++) {
    float fi = float(i);
    vec2 q = vec2(aspect * (0.5 + 0.44 * sin(t * (0.13 + 0.031 * fi) + fi * 2.4)),
                  0.5 + 0.44 * cos(t * (0.11 + 0.027 * fi) + fi * 1.7));
    float w = 1.0 / (pow(distance(p, q), u_sharpness) + 0.015);
    sum += u_colors[i] * w;
    total += w;
  }
  vec3 color = sum / total;

  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = clamp(mix(vec3(luma), color, u_saturation), 0.0, 1.0);
  color += (hash(gl_FragCoord.xy + fract(t)) - 0.5) * u_grain;
  gl_FragColor = vec4(color, 1.0);
}
`;

(() => {
  const root = document.querySelector('[data-gradient-mesh]');
  const canvas = root && root.querySelector('canvas');
  if (!canvas) return;

  const toRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  // The CSS fallback reads the first five colors.
  root.style.setProperty('--mesh-base', COLORS.base);
  COLORS.points.slice(0, 5).forEach((hex, i) => root.style.setProperty('--mesh-c' + i, hex));

  let gl = null, uTime = null, uResolution = null;
  let time = START_TIME, last = 0, frame = 0;
  let running = false, onScreen = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function useFallback(reason) {
    gl = null;
    root.setAttribute('data-gradient-mesh', 'css');
    if (reason) console.warn('[hero-gradient-mesh] ' + reason + ' Showing the CSS fallback.');
  }

  function setup() {
    if (FORCE_FALLBACK) return useFallback();
    const options = { alpha: false, antialias: false, powerPreference: 'low-power' };
    let context = null;
    try {
      context = canvas.getContext('webgl', options) || canvas.getContext('experimental-webgl', options);
    } catch (error) { /* handled below */ }
    if (!context) return useFallback('WebGL is not available.');

    const compile = (type, source) => {
      const shader = context.createShader(type);
      context.shaderSource(shader, source);
      context.compileShader(shader);
      if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
        throw new Error(context.getShaderInfoLog(shader) || 'compile error');
      }
      return shader;
    };

    try {
      const program = context.createProgram();
      context.attachShader(program, compile(context.VERTEX_SHADER, VERTEX_SHADER));
      context.attachShader(program, compile(context.FRAGMENT_SHADER, FRAGMENT_SHADER));
      context.linkProgram(program);
      if (!context.getProgramParameter(program, context.LINK_STATUS)) {
        throw new Error(context.getProgramInfoLog(program) || 'link error');
      }
      context.useProgram(program);

      // One triangle that covers the whole canvas.
      context.bindBuffer(context.ARRAY_BUFFER, context.createBuffer());
      context.bufferData(context.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), context.STATIC_DRAW);
      const position = context.getAttribLocation(program, 'a_position');
      context.enableVertexAttribArray(position);
      context.vertexAttribPointer(position, 2, context.FLOAT, false, 0, 0);

      const uniform = (name) => context.getUniformLocation(program, name);
      const flat = [];
      COLORS.points.slice(0, POINTS).forEach((hex) => flat.push(...toRgb(hex)));
      context.uniform1f(uniform('u_warp'), WARP);
      context.uniform1f(uniform('u_sharpness'), SHARPNESS);
      context.uniform1f(uniform('u_saturation'), SATURATION);
      context.uniform1f(uniform('u_grain'), GRAIN);
      context.uniform3fv(uniform('u_base'), toRgb(COLORS.base));
      context.uniform3fv(uniform('u_colors[0]'), new Float32Array(flat));
      uTime = uniform('u_time');
      uResolution = uniform('u_resolution');
    } catch (error) {
      return useFallback('The shader could not be built (' + error.message + ').');
    }

    gl = context;
    root.setAttribute('data-gradient-mesh', 'webgl');
  }

  function render() {
    if (!gl) return;
    gl.uniform1f(uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function resize() {
    if (!gl) return;
    const box = root.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const w = Math.max(1, Math.round(box.width * dpr));
    const h = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uResolution, w, h);
    render();
  }

  function tick(now) {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    time += dt * SPEED;
    render();
    frame = requestAnimationFrame(tick);
  }

  // The loop runs only when the hero is on screen, the tab is visible, WebGL
  // is alive and the visitor has not asked for reduced motion.
  function sync() {
    const visible = onScreen && !document.hidden;
    root.toggleAttribute('data-paused', !visible); // pauses the CSS fallback animation
    const should = visible && !!gl && !reduce.matches;
    if (should && !running) {
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(frame);
    }
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    useFallback();
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(root);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(root);
  else window.addEventListener('resize', resize);

  setup();
  resize();
  sync();
})();
