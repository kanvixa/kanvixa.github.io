# {{BRAND}} · Mini KPI Card · Cursor (Agent mode)

Use Agent mode. Add a compact KPI card: current value, percentage change and an SVG sparkline, all derived from one data series.

## Context to read first

- `{{FILE:mini-kpi-card/index.html}}`: page shell, card container and all styles (in the `<style>` block)
- `{{FILE:mini-kpi-card/mini-kpi-card.js}}`: options, `sparkline()` geometry helper, `renderKpiCard()` and the demo data `CARDS`

From this project: `package.json`, the framework config, the global stylesheet, and one existing component.

## Detect the stack before editing

State in your first message: framework, CSS approach, TypeScript or JavaScript. Follow the project's conventions: if it uses React and Tailwind, deliver a typed React component with Tailwind classes instead of plain files.

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/mini-kpi-card.tsx` | `mini-kpi-card.js` | sparkline helper and card markup, with label, series, format, caption and lowerIsBetter as props |
| `components/{{brand}}/mini-kpi-card.css` | `index.html` | card, pill and sparkline rules plus color variables; fold into Tailwind classes when the project uses Tailwind |

Do not edit other files except the page where the item is mounted.

## Rules for the port

- The source builds each card with DOM calls and appends it to `#kpi-grid` at load. In a component framework render the same structure declaratively and keep `sparkline()` as a pure helper.
- Keep `role="img"` and the generated `aria-label` on the SVG, the `aria-hidden` pill and the visually hidden Up / Down / No change text.
- `Intl.NumberFormat` runs with the constant `LOCALE`. On server-rendered pages keep a fixed locale so server and client print the same string.
- The rules for `html`, `body`, `.stage` and `.intro` belong to the demo page. Port only the component rules, `.sr-only` and the color variables.

## Customization points

- Data: `CARDS`, one object per card with `label`, `caption`, `format` (Intl.NumberFormat options), `series` and optional `lowerIsBetter`. The value shown is the last point of `series`; the change compares last with first.
- Sparkline box: `SPARK_WIDTH` 240, `SPARK_HEIGHT` 56, `SPARK_PADDING` 4 (viewBox units; the SVG scales to the card width), `STROKE_WIDTH` 2.
- Sparkline parts: `SHOW_AREA` true, `SHOW_LAST_DOT` true.
- Number format: `LOCALE` 'en-US'.
- Colors: CSS variables on `:root` (`--bg`, `--card`, `--line`, `--text`, `--muted`, `--accent` for good, `--bad` for bad).

## Done when

- The project builds with no new errors.
- Three cards render, each with a value, a change pill and a sparkline; editing a `series` changes all three parts of that card.
- With `prefers-reduced-motion: reduce`, the sparkline is shown complete, with no line-draw or fade animation.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- A falling series with `lowerIsBetter: true` shows a down arrow in the accent color; a series whose first and last points are equal shows a neutral pill with no arrow.
- Each sparkline SVG has an accessible name that states the first, last, lowest and highest values.
