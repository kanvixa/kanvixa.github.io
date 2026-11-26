# {{BRAND}} · Mini KPI Card · Lovable

Paste everything below into the Lovable chat.

---

Add a new component to this Vite + React project. Add a compact KPI card: current value, percentage change and an SVG sparkline, all derived from one data series.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there, for example by turning the source into a React component styled with Tailwind.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:mini-kpi-card/index.html}}`: page shell, card container and all styles (in the `<style>` block)
- `{{FILE:mini-kpi-card/mini-kpi-card.js}}`: options, `sparkline()` geometry helper, `renderKpiCard()` and the demo data `CARDS`

Do not install any package. The source has no dependencies and uses the system font.

Create these files:

- `components/{{brand}}/mini-kpi-card.tsx` from `mini-kpi-card.js`: sparkline helper and card markup, with label, series, format, caption and lowerIsBetter as props
- `components/{{brand}}/mini-kpi-card.css` from `index.html`: card, pill and sparkline rules plus color variables; fold into Tailwind classes when the project uses Tailwind

Rules:

- The source builds each card with DOM calls and appends it to `#kpi-grid` at load. In a component framework render the same structure declaratively and keep `sparkline()` as a pure helper.
- Keep `role="img"` and the generated `aria-label` on the SVG, the `aria-hidden` pill and the visually hidden Up / Down / No change text.
- `Intl.NumberFormat` runs with the constant `LOCALE`. On server-rendered pages keep a fixed locale so server and client print the same string.
- The rules for `html`, `body`, `.stage` and `.intro` belong to the demo page. Port only the component rules, `.sr-only` and the color variables.
- Set up listeners inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Data: `CARDS`, one object per card with `label`, `caption`, `format` (Intl.NumberFormat options), `series` and optional `lowerIsBetter`. The value shown is the last point of `series`; the change compares last with first.
- Sparkline box: `SPARK_WIDTH` 240, `SPARK_HEIGHT` 56, `SPARK_PADDING` 4 (viewBox units; the SVG scales to the card width), `STROKE_WIDTH` 2.
- Sparkline parts: `SHOW_AREA` true, `SHOW_LAST_DOT` true.
- Number format: `LOCALE` 'en-US'.
- Colors: CSS variables on `:root` (`--bg`, `--card`, `--line`, `--text`, `--muted`, `--accent` for good, `--bad` for bad).
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- Three cards render, each with a value, a change pill and a sparkline; editing a `series` changes all three parts of that card.
- With "reduce motion" turned on in the operating system: the sparkline is shown complete, with no line-draw or fade animation.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- A falling series with `lowerIsBetter: true` shows a down arrow in the accent color; a series whose first and last points are equal shows a neutral pill with no arrow.
- Each sparkline SVG has an accessible name that states the first, last, lowest and highest values.
