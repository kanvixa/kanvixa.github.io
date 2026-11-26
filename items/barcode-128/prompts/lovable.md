# {{BRAND}} · Code 128 Barcode Generator · Lovable

Paste everything below into the Lovable chat.

---

Add a new component to this Vite + React project. Add a Code 128 (set B) barcode generator: a pure encoder with the check symbol, an SVG builder, and a text field that redraws the barcode as the user types.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there, for example by turning the source into a React component styled with Tailwind.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:barcode-128/index.html}}`: page shell, field, output box, message line and all styles (in the `<style>` block)
- `{{FILE:barcode-128/barcode-128.js}}`: options, symbol table `PATTERNS`, `encodeCode128B()`, `barcodeSvg()`, `selfTest()` and the demo wiring

Do not install any package. The source has no dependencies and uses the system font.

Create these files:

- `lib/{{brand}}/code128.ts` from `barcode-128.js`: `PATTERNS`, `encodeCode128B`, `escapeXml`, `barcodeSvg` and `selfTest`, exported, with no DOM access
- `components/{{brand}}/barcode-128.tsx` from `barcode-128.js`: field, output and message line (the block guarded by `typeof document`)
- `components/{{brand}}/barcode-128.css` from `index.html`: field, output and message rules plus color variables; fold into Tailwind classes when the project uses Tailwind

Rules:

- Copy `PATTERNS` character for character. Keep `selfTest()` running in development, or turn its assertions into a unit test.
- The demo injects the SVG string with `innerHTML`; the user text in it is escaped by `escapeXml()`. Keep that escaping, or render `<rect>` elements from `encodeCode128B(text).symbols` instead of a string.
- `encodeCode128B()` throws `RangeError` for empty or unsupported input. Catch it where the demo does and show `err.message`; do not let it reach an error boundary.
- The rules for `html`, `body`, `.stage` and `.intro` belong to the demo page. Port only the component rules, `.sr-only` and the color variables.
- Set up listeners inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Starting value: `DEFAULT_VALUE` 'KVX-2048-A7'. The field has `maxlength="32"` in the markup.
- Bar size: `MODULE_WIDTH` 2 px per module, `BAR_HEIGHT` 88 px. Total width is (11 x characters + 35 + 2 x `QUIET_ZONE`) x `MODULE_WIDTH`.
- Margin: `QUIET_ZONE` 10 modules on each side. Ten is the minimum the standard asks for; do not go lower.
- Text under the bars: `SHOW_TEXT` true.
- Colors: `BAR_COLOR` '#1d231c' and `BACKGROUND` '#fbf8ee' are written into the SVG. Keep dark bars on a light background.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- Typing in the field redraws the barcode on every keystroke; an empty field shows a hint; a character outside printable ASCII (for example an accented letter) shows an error and sets `aria-invalid="true"`.
- With "reduce motion" turned on in the operating system: nothing changes, because the item has no animation.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- `encodeCode128B('ABC').checksum` equals 1 (104 + 33 + 68 + 105 = 310; 310 mod 103 = 1) and no `console.assert` from `selfTest()` fails.
- A phone scanner app reads the on-screen barcode back as the typed text at 100 % zoom, or the report says this was not measured.
