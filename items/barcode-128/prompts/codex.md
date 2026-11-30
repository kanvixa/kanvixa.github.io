# {{BRAND}} · Code 128 Barcode Generator · Codex task specification

## Goal

Add a Code 128 (set B) barcode generator: a pure encoder with the check symbol, an SVG builder, and a text field that redraws the barcode as the user types. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:barcode-128/index.html}}`: page shell, field, output box, message line and all styles (in the `<style>` block)
- `{{FILE:barcode-128/barcode-128.js}}`: options, symbol table `PATTERNS`, `encodeCode128B()`, `barcodeSvg()`, `selfTest()` and the demo wiring

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach and TypeScript or JavaScript. Adapt to what the repository uses (for example a React component with Tailwind classes) and record the result in the final summary.

## Dependencies

None. Do not add any package or web font.

## Deliverables

- `lib/{{brand}}/code128.ts` from `barcode-128.js`: `PATTERNS`, `encodeCode128B`, `escapeXml`, `barcodeSvg` and `selfTest`, exported, with no DOM access
- `components/{{brand}}/barcode-128.tsx` from `barcode-128.js`: field, output and message line (the block guarded by `typeof document`)
- `components/{{brand}}/barcode-128.css` from `index.html`: field, output and message rules plus color variables; fold into Tailwind classes when the project uses Tailwind

## Constraints

- Copy `PATTERNS` character for character. Keep `selfTest()` running in development, or turn its assertions into a unit test.
- The demo injects the SVG string with `innerHTML`; the user text in it is escaped by `escapeXml()`. Keep that escaping, or render `<rect>` elements from `encodeCode128B(text).symbols` instead of a string.
- `encodeCode128B()` throws `RangeError` for empty or unsupported input. Catch it where the demo does and show `err.message`; do not let it reach an error boundary.
- The rules for `html`, `body`, `.stage` and `.intro` belong to the demo page. Port only the component rules, `.sr-only` and the color variables.

## Customization points (apply only what the user requested)

- Starting value: `DEFAULT_VALUE` 'ALH-2048-A7'. The field has `maxlength="32"` in the markup.
- Bar size: `MODULE_WIDTH` 2 px per module, `BAR_HEIGHT` 88 px. Total width is (11 x characters + 35 + 2 x `QUIET_ZONE`) x `MODULE_WIDTH`.
- Margin: `QUIET_ZONE` 10 modules on each side. Ten is the minimum the standard asks for; do not go lower.
- Text under the bars: `SHOW_TEXT` true.
- Colors: `BAR_COLOR` '#1d231c' and `BACKGROUND` '#fbf8ee' are written into the SVG. Keep dark bars on a light background.

## Acceptance criteria

Each line states something a command or an observation can confirm. Report how each was checked.

1. Build, type-check and lint commands exit with code 0, and `package.json` dependencies are unchanged.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. Typing in the field redraws the barcode on every keystroke; an empty field shows a hint; a character outside printable ASCII (for example an accented letter) shows an error and sets `aria-invalid="true"`.
4. With `prefers-reduced-motion: reduce` emulated, nothing changes, because the item has no animation.
5. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
6. The browser console has no errors, and after unmount no listener from the item remains.
7. `encodeCode128B('ABC').checksum` equals 1 (104 + 33 + 68 + 105 = 310; 310 mod 103 = 1) and no `console.assert` from `selfTest()` fails.
8. A phone scanner app reads the on-screen barcode back as the typed text at 100 % zoom, or the report says this was not measured.

## Final summary must include

Detected stack, files created, customizations applied, each criterion with pass, fail or not measured.
