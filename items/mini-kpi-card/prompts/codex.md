# {{BRAND}} · Mini KPI Card · Codex task specification

## Goal

Add a compact KPI card: current value, percentage change and an SVG sparkline, all derived from one data series. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:mini-kpi-card/index.html}}`: page shell, card container and all styles (in the `<style>` block)
- `{{FILE:mini-kpi-card/mini-kpi-card.js}}`: options, `sparkline()` geometry helper, `renderKpiCard()` and the demo data `CARDS`

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach and TypeScript or JavaScript. Adapt to what the repository uses (for example a React component with Tailwind classes) and record the result in the final summary.

## Dependencies

None. Do not add any package or web font.

## Deliverables

- `components/{{brand}}/mini-kpi-card.tsx` from `mini-kpi-card.js`: sparkline helper and card markup, with label, series, format, caption and lowerIsBetter as props
- `components/{{brand}}/mini-kpi-card.css` from `index.html`: card, pill and sparkline rules plus color variables; fold into Tailwind classes when the project uses Tailwind

## Constraints

- The source builds each card with DOM calls and appends it to `#kpi-grid` at load. In a component framework render the same structure declaratively and keep `sparkline()` as a pure helper.
- Keep `role="img"` and the generated `aria-label` on the SVG, the `aria-hidden` pill and the visually hidden Up / Down / No change text.
- `Intl.NumberFormat` runs with the constant `LOCALE`. On server-rendered pages keep a fixed locale so server and client print the same string.
- The rules for `html`, `body`, `.stage` and `.intro` belong to the demo page. Port only the component rules, `.sr-only` and the color variables.

## Customization points (apply only what the user requested)

- Data: `CARDS`, one object per card with `label`, `caption`, `format` (Intl.NumberFormat options), `series` and optional `lowerIsBetter`. The value shown is the last point of `series`; the change compares last with first.
- Sparkline box: `SPARK_WIDTH` 240, `SPARK_HEIGHT` 56, `SPARK_PADDING` 4 (viewBox units; the SVG scales to the card width), `STROKE_WIDTH` 2.
- Sparkline parts: `SHOW_AREA` true, `SHOW_LAST_DOT` true.
- Number format: `LOCALE` 'en-US'.
- Colors: CSS variables on `:root` (`--bg`, `--card`, `--line`, `--text`, `--muted`, `--accent` for good, `--bad` for bad).

## Acceptance criteria

Each line states something a command or an observation can confirm. Report how each was checked.

1. Build, type-check and lint commands exit with code 0, and `package.json` dependencies are unchanged.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. Three cards render, each with a value, a change pill and a sparkline; editing a `series` changes all three parts of that card.
4. With `prefers-reduced-motion: reduce` emulated, the sparkline is shown complete, with no line-draw or fade animation.
5. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
6. The browser console has no errors, and after unmount no listener from the item remains.
7. A falling series with `lowerIsBetter: true` shows a down arrow in the accent color; a series whose first and last points are equal shows a neutral pill with no arrow.
8. Each sparkline SVG has an accessible name that states the first, last, lowest and highest values.

## Final summary must include

Detected stack, files created, customizations applied, each criterion with pass, fail or not measured.
