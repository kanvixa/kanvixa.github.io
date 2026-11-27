'use strict';

/* ---------- Options ---------- */
const DEFAULT_VALUE = 'KVX-2048-A7';
const MODULE_WIDTH = 2;        // px per module (the narrowest bar)
const BAR_HEIGHT = 88;         // px
const QUIET_ZONE = 10;         // modules of blank margin on each side (10 is the standard minimum)
const SHOW_TEXT = true;        // human-readable line under the bars
const BAR_COLOR = '#1d231c';
const BACKGROUND = '#fbf8ee';
const PT = typeof window !== 'undefined' && window.KX_LANG === 'pt';   // set by the storefront (../i18n.js); English everywhere else

/* ---------- Code 128 symbol table ----------
   Index = symbol value. Each digit is a run width in modules, alternating bar, space, bar...
   Values 0-105 have 6 runs summing to 11 modules; 106 (stop) has 7 runs summing to 13. */
const PATTERNS = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
  '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
  '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
  '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
  '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
  '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
  '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
  '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
  '114131 311141 411131 211412 211214 211232 2331112'
).split(' ');
const START_B = 104;
const STOP = 106;

/* ---------- Encoder (pure) ---------- */
// Set B covers printable ASCII: space (32) to tilde (126). Symbol value = char code - 32.
function encodeCode128B(text) {
  if (!text) throw new RangeError(PT ? 'Digite um valor para codificar.' : 'Type a value to encode.');
  const values = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (ch.length > 1 || code < 32 || code > 126) {
      throw new RangeError('"' + ch + (PT ? '" está fora do conjunto B do Code 128. Use apenas ASCII imprimível.' : '" is outside Code 128 set B. Use printable ASCII only.'));
    }
    values.push(code - 32);
  }
  // Check symbol: (start value + sum of value x position, positions from 1) mod 103.
  const checksum = (START_B + values.reduce((sum, v, i) => sum + v * (i + 1), 0)) % 103;
  return { values, checksum, symbols: [START_B, ...values, checksum, STOP] };
}

function escapeXml(text) {
  return text.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
}

// Returns a standalone SVG string. Throws RangeError for empty or unsupported input.
function barcodeSvg(text, options = {}) {
  const {
    moduleWidth = MODULE_WIDTH, barHeight = BAR_HEIGHT, quietZone = QUIET_ZONE,
    showText = SHOW_TEXT, barColor = BAR_COLOR, background = BACKGROUND,
  } = options;
  const { symbols } = encodeCode128B(text);
  const pad = 10;
  let x = quietZone;
  let bars = '';
  for (const symbol of symbols) {
    const runs = PATTERNS[symbol];
    for (let i = 0; i < runs.length; i++) {
      const w = Number(runs[i]);
      if (i % 2 === 0) bars += '<rect x="' + x * moduleWidth + '" y="' + pad + '" width="' + w * moduleWidth + '" height="' + barHeight + '"/>';
      x += w;
    }
  }
  const width = (x + quietZone) * moduleWidth;
  const height = pad * 2 + barHeight + (showText ? 20 : 0);
  const safe = escapeXml(text);
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height +
    '" role="img" aria-label="' + (PT ? 'Código de barras Code 128: ' : 'Code 128 barcode: ') + safe + '">' +
    '<rect width="' + width + '" height="' + height + '" fill="' + background + '"/>' +
    '<g fill="' + barColor + '" shape-rendering="crispEdges">' + bars + '</g>' +
    (showText
      ? '<text x="' + width / 2 + '" y="' + (pad + barHeight + 18) + '" text-anchor="middle" fill="' + barColor +
        '" font-family="ui-monospace,Consolas,Menlo,monospace" font-size="14" letter-spacing="1.5" xml:space="preserve">' + safe + '</text>'
      : '') +
    '</svg>'
  );
}

/* ---------- Self-test (runs once at load; failures show in the console) ---------- */
function selfTest() {
  const sum = (runs) => [...runs].reduce((a, d) => a + Number(d), 0);
  // Hand-calculated: "ABC" -> values 33, 34, 35.
  // 104 + 33*1 + 34*2 + 35*3 = 104 + 33 + 68 + 105 = 310; 310 mod 103 = 1.
  console.assert(encodeCode128B('ABC').checksum === 1, 'Code 128: check symbol for "ABC" should be 1');
  // "A" -> 104 + 33 = 137; 137 mod 103 = 34.
  console.assert(encodeCode128B('A').checksum === 34, 'Code 128: check symbol for "A" should be 34');
  console.assert(PATTERNS.length === 107 && new Set(PATTERNS).size === 107, 'Code 128: table must hold 107 unique patterns');
  console.assert(PATTERNS.slice(0, 106).every((p) => p.length === 6 && sum(p) === 11), 'Code 128: symbols 0-105 must be 6 runs / 11 modules');
  // In every Code 128 symbol the three bars add up to an even number of modules.
  console.assert(PATTERNS.slice(0, 106).every((p) => (Number(p[0]) + Number(p[2]) + Number(p[4])) % 2 === 0), 'Code 128: bar parity must be even');
  console.assert(PATTERNS[STOP].length === 7 && sum(PATTERNS[STOP]) === 13, 'Code 128: stop must be 7 runs / 13 modules');
}
selfTest();

/* ---------- Demo wiring ---------- */
if (typeof document !== 'undefined') {
  const input = document.getElementById('barcode-input');
  const output = document.getElementById('barcode-output');
  const msg = document.getElementById('barcode-msg');

  const draw = () => {
    try {
      const { values, checksum } = encodeCode128B(input.value);
      output.innerHTML = barcodeSvg(input.value); // text is escaped by escapeXml()
      msg.textContent = (PT ? 'Dígito verificador ' : 'Check symbol ') + checksum + ' · ' + values.length + (PT ? ' caracteres · ' : ' characters · ') + (11 * values.length + 35) + (PT ? ' módulos' : ' modules');
      msg.dataset.state = 'ok';
      input.removeAttribute('aria-invalid');
    } catch (err) {
      output.textContent = '';
      msg.textContent = err.message;
      msg.dataset.state = input.value ? 'error' : 'ok';
      if (input.value) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  };

  input.value = DEFAULT_VALUE;
  input.addEventListener('input', draw);
  draw();
}

if (typeof module === 'object' && module.exports) {
  module.exports = { PATTERNS, encodeCode128B, barcodeSvg, selfTest };
}
