/* Aurora Shader: one fragment shader on a full-canvas triangle, plain WebGL 1.
   When WebGL is unavailable the CSS gradient under the canvas takes over. */

// ---- Options -------------------------------------------------------------
const COLORS = {
  background: '#0b0c0a',
  bands: ['#c8f060', '#3fd0a4', '#2c6e8a'], // lowest band to highest; exactly three stops
};
const BANDS = 3;          // number of light curtains, 1 to 6 (compiled into the shader)
const SPEED = 1;          // 0 = frozen, 2 = fast
const INTENSITY = 1;      // brightness of the light
const FALLOFF = 4.5;      // higher = shorter curtains
const HORIZON = 0.56;     // height of the lowest curtain edge, 0 = bottom, 1 = top
const SPREAD = 0.2;       // vertical distance from the lowest edge to the highest
const START_TIME = 14;    // seconds; the first frame, and the still frame under reduced motion
const MAX_DPR = 1.5;      // cap on device pixel ratio (the shader runs per pixel)
// Add ?fallback to the page URL to see the CSS fallback on a WebGL-capable device.
const FORCE_FALLBACK = new URLSearchParams(window.location.search).has('fallback');
// ---------------------------------------------------------------------------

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
#define BANDS ${Math.max(1, Math.min(6, Math.round(BANDS)))}

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_intensity;
uniform float u_falloff;
uniform float u_horizon;
uniform float u_spread;
uniform vec3 u_background;
uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float x = uv.x * u_resolution.x / u_resolution.y;
  float t = u_time;
  vec3 light = vec3(0.0);

  for (int i = 0; i < BANDS; i++) {
    float fi = float(i);
    float m = fi / max(float(BANDS - 1), 1.0);
    // The lower edge of each curtain wanders with slow noise.
    float warp = fbm(vec2(x * 0.8 + fi * 4.1 - t * 0.04, fi * 7.3 + t * 0.06));
    float edge = u_horizon + u_spread * m + (warp - 0.47) * 0.45 + 0.05 * sin(x * 1.7 + t * 0.23 + fi * 2.1);
    float d = uv.y - edge;
    // Crisp near the edge, long soft tail upward.
    float curtain = smoothstep(-0.05, 0.02, d) * exp(-max(d, 0.0) * u_falloff);
    // Vertical streaks that slide sideways.
    float rays = 0.6 + 0.4 * noise(vec2(x * 11.0 + warp * 5.0 + fi * 31.0, t * 0.3 + fi));
    vec3 tint = mix(mix(u_c0, u_c1, clamp(m * 2.0, 0.0, 1.0)), u_c2, clamp(m * 2.0 - 1.0, 0.0, 1.0));
    light += tint * curtain * rays * (1.0 - 0.3 * m);
  }

  light = 1.0 - exp(-light * u_intensity * 1.3);
  vec3 color = u_background + light * (1.0 - u_background);
  color += (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 128.0; // dither against banding
  gl_FragColor = vec4(color, 1.0);
}
`;

(() => {
  const root = document.querySelector('[data-aurora-shader]');
  const canvas = root && root.querySelector('canvas');
  if (!canvas) return;

  const toRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  root.style.setProperty('--aurora-bg', COLORS.background);
  COLORS.bands.forEach((hex, i) => root.style.setProperty('--aurora-c' + i, hex));

  let gl = null, uTime = null, uResolution = null;
  let time = START_TIME, last = 0, frame = 0;
  let running = false, onScreen = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function useFallback(reason) {
    gl = null;
    root.setAttribute('data-aurora-shader', 'css');
    if (reason) console.warn('[aurora-shader] ' + reason + ' Showing the CSS fallback.');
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
      context.uniform1f(uniform('u_intensity'), INTENSITY);
      context.uniform1f(uniform('u_falloff'), FALLOFF);
      context.uniform1f(uniform('u_horizon'), HORIZON);
      context.uniform1f(uniform('u_spread'), SPREAD);
      context.uniform3fv(uniform('u_background'), toRgb(COLORS.background));
      context.uniform3fv(uniform('u_c0'), toRgb(COLORS.bands[0]));
      context.uniform3fv(uniform('u_c1'), toRgb(COLORS.bands[1]));
      context.uniform3fv(uniform('u_c2'), toRgb(COLORS.bands[2]));
      uTime = uniform('u_time');
      uResolution = uniform('u_resolution');
    } catch (error) {
      return useFallback('The shader could not be built (' + error.message + ').');
    }

    gl = context;
    root.setAttribute('data-aurora-shader', 'webgl');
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

  // The loop runs only when the block is on screen, the tab is visible, WebGL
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
