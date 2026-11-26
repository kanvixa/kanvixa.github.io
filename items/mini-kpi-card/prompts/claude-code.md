# {{BRAND}} · Mini KPI Card · Claude Code

Add a compact KPI card: current value, percentage change and an SVG sparkline, all derived from one data series. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:mini-kpi-card/index.html}}`: page shell, card container and all styles (in the `<style>` block)
- `{{FILE:mini-kpi-card/mini-kpi-card.js}}`: options, `sparkline()` geometry helper, `renderKpiCard()` and the demo data `CARDS`

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach (plain CSS, CSS modules, Tailwind), TypeScript or not, and where shared components live.
2. Create the files, adapting names and extensions to the stack (for example a typed React component with Tailwind classes when the project uses both):
   - `components/{{brand}}/mini-kpi-card.tsx` from `mini-kpi-card.js`: sparkline helper and card markup, with label, series, format, caption and lowerIsBetter as props
   - `components/{{brand}}/mini-kpi-card.css` from `index.html`: card, pill and sparkline rules plus color variables; fold into Tailwind classes when the project uses Tailwind
3. Fix what the move breaks:
   - The source builds each card with DOM calls and appends it to `#kpi-grid` at load. In a component framework render the same structure declaratively and keep `sparkline()` as a pure helper.
   - Keep `role="img"` and the generated `aria-label` on the SVG, the `aria-hidden` pill and the visually hidden Up / Down / No change text.
   - `Intl.NumberFormat` runs with the constant `LOCALE`. On server-rendered pages keep a fixed locale so server and client print the same string.
   - The rules for `html`, `body`, `.stage` and `.intro` belong to the demo page. Port only the component rules, `.sr-only` and the color variables.
4. Map the demo colors to the project's design tokens if it has them; otherwise keep the values from the source.
5. Apply the customizations the user asked for. If none were given, keep the defaults.
6. Mount the item where the user said. If nowhere was named, create a demo route and report its path.
7. Run the verification below and fix what fails.

## Customization points

- Data: `CARDS`, one object per card with `label`, `caption`, `format` (Intl.NumberFormat options), `series` and optional `lowerIsBetter`. The value shown is the last point of `series`; the change compares last with first.
- Sparkline box: `SPARK_WIDTH` 240, `SPARK_HEIGHT` 56, `SPARK_PADDING` 4 (viewBox units; the SVG scales to the card width), `STROKE_WIDTH` 2.
- Sparkline parts: `SHOW_AREA` true, `SHOW_LAST_DOT` true.
- Number format: `LOCALE` 'en-US'.
- Colors: CSS variables on `:root` (`--bg`, `--card`, `--line`, `--text`, `--muted`, `--accent` for good, `--bad` for bad).

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. Three cards render, each with a value, a change pill and a sparkline; editing a `series` changes all three parts of that card.
3. With `prefers-reduced-motion: reduce`, the sparkline is shown complete, with no line-draw or fade animation.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. A falling series with `lowerIsBetter: true` shows a down arrow in the accent color; a series whose first and last points are equal shows a neutral pill with no arrow.
7. Each sparkline SVG has an accessible name that states the first, last, lowest and highest values.
