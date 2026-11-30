'use strict';

(() => {
  /* ---------- Options ---------- */
  const PEN = {
    msPerUnit: 2.6,      // stroke duration per SVG unit of length
    minStroke: 90,       // ms, shortest single stroke
    maxStroke: 780,      // ms, longest single stroke
    overlap: 0.36,       // the next stroke starts after this share of the previous one
    textFade: 420,       // ms, fade of annotation labels after the lines
    ease: 'cubic-bezier(.55,.05,.35,1)'
  };
  const DRAW_CAP = { hero: 3600, preview: 1400, inline: 2200, featured: 2800, check: 900 }; // ms, total time per drawing
  const PREVIEW_FOLLOW = 0.18;   // 0..1, how fast the floating preview catches the cursor
  const PREVIEW_GAP = 28;        // px between cursor and preview
  const PREVIEW_MIN_WIDTH = 900; // px, below this width rows only open inline
  const ROW_STAGGER = 45;        // ms between rows after a filter change
  const REVEAL_STAGGER = 90;     // ms between items of a [data-stagger] group
  // A reveal fires as soon as any part of the element crosses this line, so tall blocks never sit invisible on screen.
  const REVEAL_MARGIN = '0px 0px -8% 0px';
  const SEND_DELAY = 1100;       // ms, simulated sending time of the contact form
  const MIN_MESSAGE = 20;        // characters; also written in the error message
  const MENU_BREAKPOINT = 880;   // px, matches the CSS media query of the mobile menu

  /* ---------- Utilities ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
  const reduced = media('(prefers-reduced-motion: reduce)');
  const fineHover = media('(hover: hover) and (pointer: fine)');
  const hasIO = 'IntersectionObserver' in window;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const byId = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const n = v => Math.round(v * 10) / 10;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  document.documentElement.classList.add('js');

  /* ==========================================================================
     Drawing kit. Every drawing is a string of SVG primitives in drawing order:
     the pen animation follows that order.
     ========================================================================== */
  const L = (x1, y1, x2, y2, c = 'k') => `<line class="${c}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`;
  const R = (x, y, w, h, c = 'k') => `<rect class="${c}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/>`;
  const C = (cx, cy, r, c = 'k') => `<circle class="${c}" cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/>`;
  const P = (d, c = 'k') => `<path class="${c}" d="${d}"/>`;
  const X = (x, y, s, c = '', anchor = 'start') =>
    `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}"${c ? ` class="${c}"` : ''}>${esc(T(s))}</text>`;
  // The same body is written twice: a faint pencil underlay that is visible at once, and the ink layer the pen traces.
  const svg = (vb, body, label, size) =>
    `<svg class="dw dw--${size}" viewBox="${vb}" role="img" aria-label="${esc(label)}" focusable="false">` +
    `<g class="dw__ghost">${body}</g><g class="dw__ink">${body}</g></svg>`;

  const G = 236; // ground line of the 400 x 280 elevations

  const ground = (x1, x2, y = G) => {
    let d = '';
    for (let x = x1 + 6; x < x2; x += 9) d += `M${x} ${y + 1}l-6 7`;
    return L(x1, y, x2, y) + P(d, 'h');
  };
  const person = (x, y, h = 16) => {
    const hip = n(y - h * 0.45), leg = n(h * 0.45), arm = n(y - h * 0.8);
    return C(x, y - h - 2.6, 2.6, 'kt') + P(`M${x} ${n(y - h)}V${hip}l-3 ${leg}M${x} ${hip}l3 ${leg}M${x - 4} ${arm}h8`, 'kt');
  };
  const tree = (x, y, r = 16, h = 22) => L(x, y, x, y - h, 'kt') + C(x, y - h - r * 0.7, r, 'kt');
  const dimH = (x1, x2, y, label) =>
    L(x1, y, x2, y, 'd') +
    P(`M${x1} ${y - 6}v12M${x2} ${y - 6}v12M${x1 - 3} ${y + 3}l6 -6M${x2 - 3} ${y + 3}l6 -6`, 'd') +
    X((x1 + x2) / 2, y - 5, label, '', 'middle');
  const level = (x, y, label) => P(`M${x} ${y}l-5 -8h10z`, 'd') + L(x - 12, y, x + 40, y, 'd') + X(x + 8, y - 4, label);
  const north = (x, y) => C(x, y, 14, 'kt') + P(`M${x} ${y - 12}l6 20-6-5-6 5z`) + X(x, y + 28, 'N', '', 'middle');

  // Sawtooth roof outline starting and ending at the given base line.
  const sawtooth = (x0, n0, tw, wall, top, base) => {
    let d = `M${x0} ${base}V${wall}`;
    for (let i = 0; i < n0; i++) d += `V${top}L${x0 + (i + 1) * tw} ${wall}`;
    return d + `V${base}`;
  };

  /* ---------- Project elevations, 400 x 280 ---------- */
  const ELEV = {
    halde() {
      const x0 = 60, x1 = 340, wall = 142, top = 100, tw = 70;
      let glaze = '', clad = '', mull = '';
      for (let i = 0; i < 4; i++) { const x = x0 + i * tw; glaze += `M${x + 5} ${top + 8}V${wall - 3}M${x + 10} ${top + 14}V${wall - 3}`; }
      for (let x = x0 + 6; x < x1 - 2; x += 7) clad += `M${x} ${wall + 4}V156`;
      for (let x = x0 + 47; x < x1 - 16; x += 31) mull += `M${x} 162V198`;
      return ground(16, 384) + R(x0 - 10, G - 14, x1 - x0 + 20, 14) + P(sawtooth(x0, 4, tw, wall, top, G - 14)) +
        P(glaze, 'kt') + P(clad, 'h') + R(x0 + 16, 162, x1 - x0 - 32, 36) + P(mull, 'kt') +
        L(174, 201, 226, 201, 'a') + R(188, 204, 24, 18, 'a') +
        tree(30, G, 12, 18) + tree(372, G, 14, 20) + person(150, G - 14) + person(252, G - 14, 15) + dimH(x0, x1, 72, '42.00');
    },
    fjellgate() {
      const blocks = [[50, 72, 84], [122, 72, 112], [194, 72, 140], [266, 84, 168]];
      let o = ground(16, 384);
      blocks.forEach(([x, w, h], b) => {
        o += R(x, G - h, w, h);
        let win = '', rails = '';
        const floors = Math.floor((h - 12) / 28);
        for (let f = 0; f < floors; f++) {
          const y = G - 28 * (f + 1) + 6;
          win += `M${x + 12} ${y}h18v14h-18zM${x + w - 30} ${y}h18v14h-18z`;
          if (f > 0) rails += `M${x + 4} ${y + 18}H${x + w - 4}`;
        }
        o += P(win, 'kt');
        if (b === blocks.length - 1) o += P(rails, 'a');
      });
      return o + tree(368, G, 12, 18) + person(30, G) + person(110, G, 15) + dimH(50, 350, 44, '48.60');
    },
    casasal() {
      return ground(10, 390) + P(`M20 ${G}V206H80`) + P(`M36 ${G}v-14a10 10 0 0 1 20 0v14`, 'kt') +
        R(80, 176, 240, 60) + P('M66 178L200 128L334 178') + R(256, 138, 16, 16) +
        R(104, 194, 72, 26, 'kt') + P('M140 194v26M104 207h72', 'kt') + R(252, 198, 40, 18, 'kt') +
        R(208, 190, 22, 46, 'a') + tree(364, G, 16, 22) + person(300, G) + dimH(80, 320, 100, '24.00');
    },
    vesla() {
      let mull = '', waves = '';
      for (let x = 122; x < 304; x += 26) mull += `M${x} 180V${G}`;
      for (let y = 250; y <= 270; y += 10) { waves += `M14 ${y}`; for (let x = 14; x < 380; x += 24) waves += 'q6 -4 12 0t12 0'; }
      return ground(10, 390) + P(waves, 'h') + R(36, 164, 328, 12) + L(40, 170, 360, 170, 'a') +
        L(58, 176, 58, G) + L(342, 176, 342, G) + R(96, 180, 208, 56) + P(mull, 'kt') + P('M190 236v-34h20v34', 'kt') +
        person(130, G) + person(150, G, 15) + person(322, G) + P('M370 236v-10M378 236v-10', 'kt') + dimH(36, 364, 124, '36.00');
    },
    brisol() {
      let floors = '', fins = '';
      for (let y = 70; y < 196; y += 18) floors += `M150 ${y}H250`;
      for (let x = 160; x < 250; x += 10) fins += `M${x} 52V196`;
      return ground(10, 390) + R(150, 52, 100, 144) + R(166, 32, 68, 20) + L(166, 40, 234, 40, 'a') +
        P(floors, 'kt') + P(fins, 'h') + R(112, 196, 176, 40) + P('M130 206h40v20h-40zM230 206h40v20h-40z', 'kt') +
        R(188, 212, 24, 24, 'a') + tree(76, G, 16, 24) + tree(330, G, 18, 24) + person(100, G) + person(300, G, 15) +
        dimH(112, 288, 18, '26.40');
    },
    ostra() {
      let o = ground(10, 390) + P('M40 104Q200 44 360 104') + R(40, 104, 320, 132);
      for (let i = 0; i < 5; i++) {
        const b = 40 + i * 64, a = b + 10;
        o += P(`M${a} ${G}V160A22 22 0 0 1 ${a + 44} 160V${G}`, i === 2 ? 'a' : 'k') + C(b + 32, 121, 6, 'kt');
      }
      return o + person(118, G) + person(244, G) + person(258, G, 14) + dimH(40, 360, 40, '32.00');
    },
    brygge() {
      const hs = [92, 112, 100, 124, 96];
      let o = ground(10, 390);
      hs.forEach((h, i) => {
        const x = 40 + i * 64;
        o += P(`M${x} ${G}V${G - h}L${x + 32} ${G - h - 30}L${x + 64} ${G - h}V${G}`) +
          R(x + 22, G - 44, 20, 44, i === 3 ? 'a' : 'kt') + R(x + 26, G - h + 8, 12, 16, 'kt') + C(x + 32, G - h - 12, 5, 'kt');
      });
      return o + person(94, G) + person(286, G, 15) + dimH(40, 360, 58, '32.00');
    },
    kirkeby() {
      // Shingle hatch inside the gable, interrupted by the bell opening, the glass slit and the door.
      const gaps = y => (y >= 204 ? [186, 214] : y > 90 ? [194, 206] : y > 60 && y < 84 ? [192, 208] : null);
      let sh = '';
      for (let y = 60; y <= 228; y += 8) {
        const hw = y < 128 ? (y - 44) / 84 * 60 : 60, l = n(200 - hw + 3), r = n(200 + hw - 3);
        if (r - l < 4) continue;
        const gap = gaps(y);
        sh += gap ? `M${l} ${y}H${gap[0]}M${gap[1]} ${y}H${r}` : `M${l} ${y}H${r}`;
      }
      return ground(10, 390) + P(`M140 ${G}V128L200 44L260 128V${G}`) + P(sh, 'h') + R(196, 94, 8, 106, 'a') +
        R(194, 64, 12, 16, 'kt') + R(190, 206, 20, 30, 'kt') + R(260, 184, 70, 52) + R(276, 198, 18, 16, 'kt') +
        R(304, 204, 14, 32, 'kt') + tree(70, G, 18, 26) + tree(104, G, 12, 18) + person(360, G) + dimH(140, 330, 28, '19.00');
    }
  };

  /* ---------- Hero elevation, 640 x 480 ---------- */
  function heroDrawing() {
    const g = 396, x0 = 110, x1 = 530, wall = 220, top = 150, tw = 84;
    let o = '';
    [110, 194, 278, 362, 446, 530].forEach((x, i) => {
      o += L(x, 40, x, g + 14, 'g') + C(x, 28, 10, 'g') + X(x, 31.5, 'ABCDEF'[i], '', 'middle');
    });
    o += ground(16, 624, g) + R(96, g - 24, 448, 24);
    let glaze = '', clad = '', mull = '';
    for (let i = 0; i < 5; i++) { const x = x0 + i * tw; glaze += `M${x + 6} ${top + 10}V${wall - 4}M${x + 12} ${top + 17}V${wall - 4}`; }
    for (let x = x0 + 6; x < x1 - 3; x += 7) clad += `M${x} ${wall + 6}V274`;
    for (let x = 168; x < 510; x += 38) mull += `M${x} 280V330`;
    o += P(sawtooth(x0, 5, tw, wall, top, g - 24)) + P(glaze, 'kt') + P(clad, 'h') +
      R(130, 280, 380, 50) + P(mull + 'M130 296H510', 'kt') +
      L(282, 335, 358, 335, 'a') + R(300, 338, 40, 34, 'a') + P(`M290 ${g - 16}h60M282 ${g - 8}h76`, 'kt') +
      R(52, 124, 58, g - 24 - 124) + P('M46 124H116', 'k') + P('M66 150V350M81 150V350M96 150V350', 'kt') +
      tree(26, g, 15, 22) + tree(614, g, 11, 18) +
      person(240, g - 24) + person(252, g - 24, 15) + person(384, g - 24) + person(476, g - 24, 15);
    let ticks = '';
    for (let i = 1; i < 5; i++) ticks += `M${x0 + i * tw} 64v12`;
    o += dimH(x0, x1, 70, '42.00') + P(ticks, 'd');
    for (let i = 0; i < 5; i++) o += X(x0 + i * tw + tw / 2, 86, '8.40', '', 'middle');
    o += level(548, g - 24, '+0.00') + level(548, wall, '+6.10') + level(548, top, '+9.60') +
      P('M206 168L230 124H268', 'd') + X(234, 119, 'North light', 't-acc') +
      P('M320 380V430H348', 'd') + X(352, 433, 'Main entrance') +
      P('M470 384L488 430H516', 'd') + X(520, 433, 'Stone plinth') +
      P('M40 452H160M40 446v12M70 449v6M100 446v12M130 449v6M160 446v12', 'd') +
      X(40, 472, '0', '', 'middle') + X(100, 472, '5', '', 'middle') + X(160, 472, '10 m', '', 'middle');
    return svg('0 0 640 480', o, T('South elevation of Halde Library, drawn line by line'), 'l');
  }

  /* ---------- Featured drawings, 560 x 400 ---------- */
  function planDrawing() {
    let cols = '', shelves = '', treads = '';
    [120, 180, 240].forEach(x => [120, 190, 260].forEach(y => { cols += `M${x - 3} ${y - 3}h6v6h-6z`; }));
    for (let y = 84; y <= 186; y += 13) shelves += `M316 ${y}H430`;
    for (let y = 88; y < 176; y += 8) treads += `M446 ${y}h36`;
    const o = R(60, 60, 440, 270) + R(66, 66, 428, 258, 'kt') +
      P('M300 66V170M300 210V324M300 200H338M372 200H494M380 200V286') +
      P(cols) + R(76, 90, 10, 200, 'kt') +
      R(134, 148, 32, 14, 'kt') + R(194, 148, 32, 14, 'kt') + R(134, 218, 32, 14, 'kt') + R(194, 218, 32, 14, 'kt') +
      P(shelves, 'h') + R(446, 80, 36, 96, 'kt') + P(treads, 'kt') + P('M464 166V92M460 98l4 -6 4 6', 'd') +
      R(400, 220, 80, 12, 'kt') + C(420, 270, 8, 'kt') + C(456, 270, 8, 'kt') + C(438, 302, 8, 'kt') +
      P('M300 170L276 186', 'kt') + P('M318 324V296', 'a') + P('M318 296A28 28 0 0 1 346 324', 'a') +
      P('M36 150H56M504 150H524', 'a') + C(28, 150, 8, 'a') + C(532, 150, 8, 'a') +
      north(520, 362) + P('M60 366H180M60 360v12M100 362v8M140 362v8M180 360v12', 'd') +
      X(28, 153.5, 'A', 't-acc', 'middle') + X(532, 153.5, 'A', 't-acc', 'middle') +
      X(183, 300, 'Reading hall', '', 'middle') + X(316, 194, 'Stacks') + X(464, 192, 'Stair', '', 'middle') +
      X(437, 252, 'Café', '', 'middle') + X(340, 240, 'Entry', '', 'middle') +
      X(60, 386, '0', '', 'middle') + X(180, 386, '10 m', '', 'middle');
    return svg('0 0 560 400', o, T('Ground floor plan of Halde Library'), 'm');
  }

  function sectionDrawing() {
    const g = 300;
    let glaze = '', rays = '';
    for (let i = 0; i < 4; i++) glaze += `M${80 + i * 100 + 4} 114V168`;
    for (let i = 0; i < 3; i++) { const x = 80 + i * 100; rays += L(x - 30, 80, x + 55, 250, 'at'); }
    const o = ground(20, 540, g) + R(80, g - 8, 400, 8) + P(`M80 ${g - 8}V170M480 ${g - 8}V170`) +
      P(sawtooth(80, 4, 100, 170, 110, 170)) + P(glaze, 'kt') +
      L(300, 220, 480, 220) + P('M304 220V206H480', 'kt') +
      R(400, 186, 60, 34, 'kt') + P('M400 197h60M400 208h60', 'kt') +
      R(330, 248, 40, 44, 'kt') + R(390, 248, 40, 44, 'kt') + P('M120 270h60M130 270v22M170 270v22', 'kt') +
      rays + person(140, g - 8) + person(210, g - 8, 15) + person(440, 220) +
      level(500, g - 8, '+0.00') + level(500, 220, '+4.20') + level(500, 170, '+7.40') + level(500, 110, '+11.20') +
      P('M186 126L208 96H244', 'd') + X(212, 91, 'North light', 't-acc') +
      X(200, 236, 'Reading hall', '', 'middle') + X(306, 214, 'Mezzanine');
    return svg('0 0 560 400', o, T('Section through Halde Library'), 'm');
  }

  function siteDrawing() {
    let o = '';
    for (let i = 0; i < 5; i++) { const r = 60 + i * 36; o += P(`M0 ${r + 20}Q${n(r * 0.9)} ${n(r * 0.9)} ${r + 40} 0`, i % 2 ? 'h' : 'kt'); }
    let waves = '';
    for (let y = 346; y <= 390; y += 14) for (let x = 20 + (y % 28); x < 540; x += 44) waves += `M${x} ${y}h18`;
    let roof = '';
    for (let k = 1; k < 5; k++) {
      const t = k / 5;
      roof += `M${n(230 + 96 * t)} ${n(150 - 18 * t)}L${n(244 + 96 * t)} ${n(224 - 18 * t)}`;
    }
    let trees = '';
    [[180, 96], [200, 116], [352, 96], [372, 112], [500, 124], [520, 146], [140, 212], [470, 250]].forEach(([x, y]) => {
      trees += `M${x + 7} ${y}a7 7 0 1 0 -14 0a7 7 0 1 0 14 0`;
    });
    o += P('M0 330C120 300 220 340 330 300S500 270 560 290') + P(waves, 'h') + P('M400 288V350H440V280', 'kt') +
      P('M0 270C150 250 300 270 560 220', 'kt') + P('M0 252C150 232 300 252 560 202', 'kt') +
      P('M120 180h40v28h-40z', 'kt') + P('M380 140h56v36h-56z', 'kt') + P('M466 176h40v24h-40z', 'kt') + P(trees, 'kt') +
      P('M230 150L326 132L340 206L244 224Z', 'a') + P(roof, 'at') +
      north(530, 70) + P('M380 40H480M380 34v12M430 36v8M480 34v12', 'd') +
      X(380, 60, '0', '', 'middle') + X(480, 60, '50 m', '', 'middle') +
      X(285, 120, 'Halde Library', 't-acc', 'middle') + X(40, 246, 'Haldeveien') + X(470, 376, 'Harbour', '', 'middle');
    return svg('0 0 560 400', o, T('Site plan of Halde Library'), 'm');
  }

  const elevation = key => svg('0 0 400 280', ELEV[key](), T('South elevation drawing'), 's');
  const DRAWINGS = {
    hero: heroDrawing,
    plan: planDrawing,
    section: sectionDrawing,
    site: siteDrawing,
    ...Object.fromEntries(Object.keys(ELEV).map(k => [k, () => elevation(k)]))
  };

  // Builds the drawing of a [data-drawing] host once. The ink layer stays hidden until penDraw runs.
  function renderDrawing(host) {
    if (!host) return null;
    let el = host.querySelector('svg');
    if (!el) {
      const make = DRAWINGS[host.dataset.drawing];
      if (!make) return null;
      host.innerHTML = make();
      el = host.querySelector('svg');
      if (el && !reduced.matches) el.classList.add('is-pending');
    }
    return el;
  }

  /* ---------- The technical pen ---------- */
  const running = new WeakMap();

  // Draws every stroke of the ink layer one after another, then fades the labels in.
  function penDraw(svgEl, cap) {
    if (!svgEl) return Promise.resolve();
    (running.get(svgEl) || []).forEach(a => a.cancel());
    svgEl.classList.remove('is-pending');
    const root = $('.dw__ink', svgEl) || svgEl;
    const strokes = $$('line,rect,path,circle', root);
    const labels = $$('text', root);
    if (reduced.matches || typeof svgEl.animate !== 'function') {
      strokes.forEach(el => { el.style.strokeDasharray = ''; });
      return Promise.resolve();
    }
    const plan = [];
    let t = 0, end = 0;
    for (const el of strokes) {
      let len = 0;
      try { len = typeof el.getTotalLength === 'function' ? el.getTotalLength() : 0; } catch (e) { len = 0; }
      if (!(len > 0.5)) continue;
      const d = clamp(len * PEN.msPerUnit, PEN.minStroke, PEN.maxStroke);
      plan.push({ el, len: len + 1, start: t, d });
      end = Math.max(end, t + d);
      t += d * PEN.overlap;
    }
    const k = end > cap ? cap / end : 1;
    const anims = plan.map(({ el, len, start, d }) => {
      el.style.strokeDasharray = `${len} ${len}`;
      return el.animate([{ strokeDashoffset: String(len) }, { strokeDashoffset: '0' }],
        { duration: d * k, delay: start * k, easing: PEN.ease, fill: 'both' });
    });
    labels.forEach((el, i) => {
      anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: PEN.textFade, delay: end * k * 0.55 + i * 40, easing: 'ease-out', fill: 'both' }));
    });
    running.set(svgEl, anims);
    return Promise.all(anims.map(a => a.finished)).catch(() => {});
  }

  /* ---------- Hero ---------- */
  const heroSvg = renderDrawing($('[data-drawing="hero"]'));
  const status = $('[data-draw-status]');
  if (heroSvg) {
    if (status && !reduced.matches) { status.textContent = T('Drawing…'); status.classList.add('is-drawing'); }
    penDraw(heroSvg, DRAW_CAP.hero).then(() => {
      if (!status) return;
      status.textContent = T('Drawn');
      status.classList.remove('is-drawing');
    });
  }

  /* ---------- Navigation ---------- */
  const nav = $('[data-nav]');
  const menu = $('[data-menu]');
  const toggle = $('[data-menu-toggle]');
  const darkZones = $$('[data-nav-dark]');
  const setMenu = open => {
    if (!menu || !toggle) return;
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  if (toggle) toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  if (menu) menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
  });
  window.addEventListener('resize', () => { if (window.innerWidth > MENU_BREAKPOINT) setMenu(false); }, { passive: true });

  // The bar turns to ink while its middle line sits over a [data-nav-dark] section.
  let navRaf = 0;
  const syncNav = () => {
    navRaf = 0;
    if (!nav) return;
    nav.classList.toggle('is-stuck', window.scrollY > 8);
    const probe = nav.offsetHeight / 2;
    nav.classList.toggle('is-dark', darkZones.some(z => {
      const r = z.getBoundingClientRect();
      return r.top <= probe && r.bottom >= probe;
    }));
  };
  const requestNav = () => { if (!navRaf) navRaf = requestAnimationFrame(syncNav); };
  window.addEventListener('scroll', requestNav, { passive: true });
  window.addEventListener('resize', requestNav, { passive: true });
  syncNav();

  /* ---------- Project index: filters, inline panels, floating preview ---------- */
  const list = $('[data-index]');
  const countEl = $('[data-count]');
  const preview = $('[data-preview]');
  const pvDraw = preview && $('[data-preview-draw]', preview);
  const pvNo = preview && $('[data-preview-no]', preview);
  const pvName = preview && $('[data-preview-name]', preview);
  const pv = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, key: null, on: false };

  const previewEnabled = () => !!preview && fineHover.matches && window.innerWidth >= PREVIEW_MIN_WIDTH;
  const pvApply = () => { preview.style.transform = `translate3d(${pv.x.toFixed(1)}px, ${pv.y.toFixed(1)}px, 0)`; };
  function pvTarget(cx, cy) {
    const w = preview.offsetWidth, h = preview.offsetHeight;
    const topLimit = (nav ? nav.offsetHeight : 0) + 8;
    let x = cx + PREVIEW_GAP;
    if (x + w > window.innerWidth - 16) x = cx - w - PREVIEW_GAP;
    pv.tx = x;
    pv.ty = clamp(cy - h / 2, topLimit, Math.max(topLimit, window.innerHeight - h - 16));
  }
  function pvTick() {
    pv.x += (pv.tx - pv.x) * PREVIEW_FOLLOW;
    pv.y += (pv.ty - pv.y) * PREVIEW_FOLLOW;
    pvApply();
    pv.raf = pv.on && (Math.abs(pv.tx - pv.x) > 0.3 || Math.abs(pv.ty - pv.y) > 0.3) ? requestAnimationFrame(pvTick) : 0;
  }
  function pvKick() {
    if (reduced.matches) { pv.x = pv.tx; pv.y = pv.ty; pvApply(); return; }
    if (!pv.raf) pv.raf = requestAnimationFrame(pvTick);
  }
  function pvHide() {
    if (!preview) return;
    pv.on = false;
    preview.classList.remove('is-on');
    if (pv.raf) { cancelAnimationFrame(pv.raf); pv.raf = 0; }
  }
  function pvShow(row, e) {
    if (row.getAttribute('aria-expanded') === 'true') { pvHide(); return; }
    const key = row.dataset.project;
    if (key !== pv.key) {
      pv.key = key;
      pvNo.textContent = $('.row__no', row).textContent;
      pvName.textContent = $('.row__name', row).textContent;
      pvDraw.innerHTML = elevation(key);
      penDraw($('svg', pvDraw), DRAW_CAP.preview);
    }
    if (!pv.on) { pvTarget(e.clientX, e.clientY); pv.x = pv.tx; pv.y = pv.ty; pvApply(); }
    pv.on = true;
    preview.classList.add('is-on');
  }

  function toggleRow(row) {
    const open = row.getAttribute('aria-expanded') !== 'true';
    const panel = byId(row.getAttribute('aria-controls'));
    row.setAttribute('aria-expanded', String(open));
    if (!panel) return;
    panel.hidden = !open;
    if (open) {
      pvHide();
      penDraw(renderDrawing($('[data-drawing]', panel)), DRAW_CAP.inline);
    }
  }

  if (list) {
    list.addEventListener('click', e => { const row = e.target.closest('.row'); if (row) toggleRow(row); });
    list.addEventListener('pointerover', e => {
      if (e.pointerType === 'touch' || !previewEnabled()) return;
      const row = e.target.closest('.row');
      if (row) pvShow(row, e); else pvHide();
    });
    list.addEventListener('pointermove', e => {
      if (!pv.on) return;
      pvTarget(e.clientX, e.clientY);
      pvKick();
    });
    list.addEventListener('pointerleave', pvHide);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pvHide(); });
  window.addEventListener('blur', pvHide);

  const filterBtns = $$('[data-filter]');
  filterBtns.forEach(btn => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    filterBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    let shown = 0;
    $$('.project', list).forEach(li => {
      const match = f === 'all' || li.dataset.type === f;
      li.hidden = !match;
      li.classList.remove('is-entering');
      if (!match) return;
      if (!reduced.matches) {
        void li.offsetWidth; // restart the entrance animation
        li.style.setProperty('--d', `${shown * ROW_STAGGER}ms`);
        li.classList.add('is-entering');
      }
      shown++;
    });
    if (countEl) countEl.textContent = `${shown} ${T(shown === 1 ? 'project' : 'projects')}`;
    pvHide();
  }));

  /* ---------- Featured project tabs ---------- */
  const tabs = $$('[data-tab]');
  const panelOf = tab => byId(tab.getAttribute('aria-controls'));
  const activeTab = () => tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0];
  const drawPanel = tab => { if (tab) penDraw(renderDrawing($('[data-drawing]', panelOf(tab))), DRAW_CAP.featured); };

  function selectTab(tab, focus) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panelOf(t).hidden = !on;
    });
    if (focus) tab.focus();
    drawPanel(tab);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => { if (tab !== activeTab()) selectTab(tab, false); });
    tab.addEventListener('keydown', e => {
      const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      if (!(e.key in map)) return;
      e.preventDefault();
      selectTab(tabs[(map[e.key] + tabs.length) % tabs.length], true);
    });
  });
  const redraw = $('[data-redraw]');
  if (redraw) redraw.addEventListener('click', () => drawPanel(activeTab()));

  const featuredSheet = $('[data-featured-sheet]');
  if (tabs.length) {
    renderDrawing($('[data-drawing]', panelOf(activeTab())));
    if (hasIO && featuredSheet) {
      const io = new IntersectionObserver(entries => {
        if (!entries.some(en => en.isIntersecting)) return;
        io.disconnect();
        drawPanel(activeTab());
      }, { threshold: 0.3 });
      io.observe(featuredSheet);
    } else {
      drawPanel(activeTab());
    }
  }

  /* ---------- Services accordion ---------- */
  $$('[data-acc]').forEach(btn => btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    const panel = byId(btn.getAttribute('aria-controls'));
    if (panel) panel.hidden = !open;
  }));

  /* ---------- Timeline progress ---------- */
  const timeline = $('[data-timeline]');
  if (timeline && !reduced.matches) {
    const items = $$('.tl', timeline);
    let visible = false, raf = 0;
    const update = () => {
      raf = 0;
      const r = timeline.getBoundingClientRect();
      const p = clamp((window.innerHeight * 0.55 - r.top) / r.height, 0, 1);
      timeline.style.setProperty('--progress', p.toFixed(3));
      items.forEach(it => it.classList.toggle('is-reached', it.offsetTop / timeline.offsetHeight <= p));
    };
    const request = () => { if (visible && !raf) raf = requestAnimationFrame(update); };
    if (hasIO) {
      new IntersectionObserver(entries => { visible = entries[0].isIntersecting; request(); }).observe(timeline);
    } else {
      visible = true;
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
    request();
  } else if (timeline) {
    $$('.tl', timeline).forEach(it => it.classList.add('is-reached'));
  }

  /* ---------- Scroll reveal ---------- */
  $$('[data-stagger]').forEach(group => {
    $$(':scope > .rv', group).forEach((el, i) => el.style.setProperty('--d', `${i * REVEAL_STAGGER}ms`));
  });
  const reveals = $$('.rv');
  if (hasIO && !reduced.matches) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    }), { threshold: 0, rootMargin: REVEAL_MARGIN });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('is-in'));
  }

  /* ---------- Contact form ---------- */
  const form = $('[data-form]');
  const done = $('[data-done]');
  if (form && done) {
    const submit = $('[data-submit]', form);
    const label = $('[data-submit-label]', form);
    const rules = {
      name: v => v.trim().length > 1 || 'Please enter your name.',
      email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Enter a valid email address.',
      type: v => v !== '' || 'Choose a project type.',
      message: v => v.trim().length >= MIN_MESSAGE || 'A few more words, please (at least 20 characters).'
    };
    let attempted = false;

    const check = field => {
      const rule = rules[field.name];
      if (!rule) return true;
      const result = rule(field.value);
      const err = byId(field.getAttribute('aria-describedby'));
      const ok = result === true;
      field.setAttribute('aria-invalid', String(!ok));
      if (err) err.textContent = ok ? '' : T(result);
      return ok;
    };
    const fields = () => Object.keys(rules).map(name => form.elements[name]).filter(Boolean);

    form.addEventListener('input', e => { if (attempted && rules[e.target.name]) check(e.target); });
    form.addEventListener('focusout', e => { if (rules[e.target.name] && e.target.value) check(e.target); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (submit.getAttribute('aria-busy') === 'true') return;
      attempted = true;
      const invalid = fields().filter(f => !check(f));
      if (invalid.length) { invalid[0].focus(); return; }
      const original = label.textContent;
      submit.setAttribute('aria-busy', 'true');
      label.textContent = T('Sending…');
      window.setTimeout(() => {
        submit.removeAttribute('aria-busy');
        label.textContent = original;
        form.hidden = true;
        done.hidden = false;
        done.focus();
        penDraw($('svg', done), DRAW_CAP.check);
      }, SEND_DELAY);
    });

    const again = $('[data-again]', done);
    if (again) again.addEventListener('click', () => {
      form.reset();
      attempted = false;
      fields().forEach(f => {
        f.removeAttribute('aria-invalid');
        const err = byId(f.getAttribute('aria-describedby'));
        if (err) err.textContent = '';
      });
      done.hidden = true;
      form.hidden = false;
      form.elements.name.focus();
    });
  }
})();
