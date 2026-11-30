# {{BRAND}} · Code 128 Barcode Generator · Claude Code

Add a Code 128 (set B) barcode generator: a pure encoder with the check symbol, an SVG builder, and a text field that redraws the barcode as the user types. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:barcode-128/index.html}}`: page shell, field, output box, message line and all styles (in the `<style>` block)
- `{{FILE:barcode-128/barcode-128.js}}`: options, symbol table `PATTERNS`, `encodeCode128B()`, `barcodeSvg()`, `selfTest()` and the demo wiring

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach (plain CSS, CSS modules, Tailwind), TypeScript or not, and where shared components live.
2. Create the files, adapting names and extensions to the stack (for example a typed React component with Tailwind classes when the project uses both):
   - `lib/{{brand}}/code128.ts` from `barcode-128.js`: `PATTERNS`, `encodeCode128B`, `escapeXml`, `barcodeSvg` and `selfTest`, exported, with no DOM access
   - `components/{{brand}}/barcode-128.tsx` from `barcode-128.js`: field, output and message line (the block guarded by `typeof document`)
   - `components/{{brand}}/barcode-128.css` from `index.html`: field, output and message rules plus color variables; fold into Tailwind classes when the project uses Tailwind
3. Fix what the move breaks:
   - Copy `PATTERNS` character for character. Keep `selfTest()` running in development, or turn its assertions into a unit test.
   - The demo injects the SVG string with `innerHTML`; the user text in it is escaped by `escapeXml()`. Keep that escaping, or render `<rect>` elements from `encodeCode128B(text).symbols` instead of a string.
   - `encodeCode128B()` throws `RangeError` for empty or unsupported input. Catch it where the demo does and show `err.message`; do not let it reach an error boundary.
   - The rules for `html`, `body`, `.stage` and `.intro` belong to the demo page. Port only the component rules, `.sr-only` and the color variables.
4. Map the demo colors to the project's design tokens if it has them; otherwise keep the values from the source.
5. Apply the customizations the user asked for. If none were given, keep the defaults.
6. Mount the item where the user said. If nowhere was named, create a demo route and report its path.
7. Run the verification below and fix what fails.

## Customization points

- Starting value: `DEFAULT_VALUE` 'ALH-2048-A7'. The field has `maxlength="32"` in the markup.
- Bar size: `MODULE_WIDTH` 2 px per module, `BAR_HEIGHT` 88 px. Total width is (11 x characters + 35 + 2 x `QUIET_ZONE`) x `MODULE_WIDTH`.
- Margin: `QUIET_ZONE` 10 modules on each side. Ten is the minimum the standard asks for; do not go lower.
- Text under the bars: `SHOW_TEXT` true.
- Colors: `BAR_COLOR` '#1d231c' and `BACKGROUND` '#fbf8ee' are written into the SVG. Keep dark bars on a light background.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. Typing in the field redraws the barcode on every keystroke; an empty field shows a hint; a character outside printable ASCII (for example an accented letter) shows an error and sets `aria-invalid="true"`.
3. With `prefers-reduced-motion: reduce`, nothing changes, because the item has no animation.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. `encodeCode128B('ABC').checksum` equals 1 (104 + 33 + 68 + 105 = 310; 310 mod 103 = 1) and no `console.assert` from `selfTest()` fails.
7. A phone scanner app reads the on-screen barcode back as the typed text at 100 % zoom, or the report says this was not measured.
