# {{BRAND}} · Developer Portfolio Page · Cursor (Agent mode)

Use Agent mode. Build a light-and-dark portfolio page for a product engineer: a sticky nav with a theme switch and a scroll progress line, a hero with a live local clock and career stats, a filterable grid of five case studies with CSS-drawn previews, an open-source list with a contribution heatmap, an experience timeline with a sticky toolbox card, writing links, a testimonial, a contact block with a copy-email button, and a footer.

## Context to read first

- `{{FILE:page-developer-portfolio/index.html}}`: the full page markup, including `data-theme` on `<html>`, the skip link, the nav with `#theme` and `#bar`, the hero with `#clock`, the filter chips and `#work-list`, the five `.case` cards with their inline `--tint` triplets, the empty `#up` and `#heat` containers, `#heat-n` and the `#live` polite region
- `{{FILE:page-developer-portfolio/page-developer-portfolio.css}}`: `:root` tokens, the `:root[data-theme="dark"]` overrides, all section styles, the `ping` keyframes, the `.rv`/`.in` entrance rules, the 900px and 640px breakpoints and the reduced-motion block
- `{{FILE:page-developer-portfolio/page-developer-portfolio.js}}`: one IIFE with a constants block, then theme, scroll progress and section spy, project filter, copy email, local clock, heatmap, uptime bars and entrance on scroll
- `{{FILE:page-developer-portfolio/pt.js}}`: the Brazilian Portuguese dictionary keyed by the English text; it ships empty (`window.KX_PT = {}`), so it is only a slot for a bilingual project

From this project: `package.json`, the bundler or framework config, the global stylesheet, and one existing component.

## Detect the stack before editing

State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. If Geist, Geist Mono or Instrument Serif is already loaded with other weights, ask before changing it.

## Dependencies (exact versions)

- Geist (weights 400;500;600;700), Geist Mono (weights 400;500) and Instrument Serif (regular and italic, `ital@0;1`), Google Fonts css2 API, `display=swap`, all OFL-1.1. No npm package.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `pages/{{brand}}/page-developer-portfolio.tsx` | `index.html` | The page markup, every section, the skip link and the live region |
| `pages/{{brand}}/page-developer-portfolio.css` | `page-developer-portfolio.css` | Tokens for both themes, styles, keyframes, breakpoints and reduced-motion block, scoped to the page root |
| `pages/{{brand}}/page-developer-portfolio-behavior.ts` | `page-developer-portfolio.js` | `init(root)` running every block of the IIFE and returning a cleanup function |

Do not edit other files except the dependency manifest, the place where fonts are loaded, and the page where the item is mounted.

## Rules for the port

- The theme lives in `data-theme` on `document.documentElement`, and the CSS keys off it (`:root[data-theme="dark"]`, `[data-theme="dark"] .theme__moon`, `[data-theme="light"] .contact h2 em`, …). Put `data-theme` on the page wrapper, move both token blocks to that wrapper, and have `setTheme` write to it, unless the user wants the switch to theme the whole app. Keep `color-scheme` with the tokens.
- Scope the global rules (`:root`, `*, *::before, *::after`, `html { scroll-behavior: smooth }`, `body`, the `h1, h2, h3, p, ul, ol, dl, dd, figure, blockquote` reset, `a`, `button`, `:focus-visible`, `[id] { scroll-margin-top }`, the bare `h1` and `h2` rules, `[data-l="1"]` to `[data-l="4"]` with `!important`, and the reduced-motion `*, *::before, *::after { animation: none !important; … }`) under the page root class, unless the user wants them global.
- All `$`/`$$` lookups default to `document` (`#theme`, `#bar`, `.nav__links a`, `#work-list .case`, `#live`, `[data-filter]`, `[data-copy]`, `#clock`, `#heat`, `#heat-n`, `#up`). Query inside the root. The section spy resolves each nav link's `href` as a selector; keep those ids in the markup.
- Add teardown the source lacks: the window `scroll` and `resize` listeners and the pending animation frame, the `setInterval(tick, 20000)` clock, the `IntersectionObserver`, the copy reset timers, and the click listeners on `#theme`, the chips and the copy buttons.
- The heatmap and the uptime bars come from one seeded generator (`HEAT_SEED`), and the uptime bars draw from it after the heatmap, so the order matters. The source writes them with `innerHTML`, which replaces. If the port renders the cells in the component or appends nodes, reset the seed on every run and never append twice. `#heat-n` is overwritten with the computed total (1,076 for the default seed); the 1,076 in the markup is only a no-script fallback.
- The entrance adds `.rv` and an inline `--d` to the observed blocks; remove both and `.in` in cleanup, or skip elements that already have `.rv`. The script itself takes `.rv` and `.in` off a block 2.2 s after it appears (`REVEAL_DONE_MS`); clear that timer too. With reduced motion or without `IntersectionObserver` nothing gets `.rv`, so nothing is hidden. The filter adds `.in` to the cards it shows so a card revealed by a chip is never left invisible; keep that.
- The progress line and section spy read `scrollY`, `innerHeight` and `documentElement.scrollHeight`; switch to the app's scroll container if it has one.
- `t()` uses `window.kxT` and the locale checks `window.KX_LANG === 'pt'`, both from the demo's `../i18n.js` helper. Wire them to the project's i18n or make `t` the identity and fix the locale; do not port the two `<script>` tags in `<head>`.
- The clock formats `Europe/Lisbon` time, but the `Lisbon` label next to it is static text in the markup. Change both together.
- Clipboard needs a secure context, and `clipboard-write` when framed; keep the hidden-textarea `execCommand` fallback and the "Could not copy, select the address" message.
- Hash links (`#work`, `#open-source`, `#experience`, `#writing`, `#contact`, `#top`, `#main`) must stay in-page anchors, not router navigations.
- The sticky nav is the page's own header (z-index 20, `--nav-h` 64px, also used by `scroll-margin-top` and the sticky `.kitbox`); ask before removing the app's header or this one.
- Each `.case` title link stretches over the whole card with `::before`; keep `position: relative` on the card and one link per card.

## Customization points

- Light tokens: `--bg` #F6F4EF, `--surface` #FFFFFF, `--ink` #14151A, `--muted` #5A5D68, `--line` #DEDAD0, `--accent` #2F5BFF, `--ok` #0E9F6E, `--heat-0` to `--heat-4`. Dark tokens: `--bg` #0E0F12, `--surface` #16181D, `--ink` #F1F0EC, `--accent` #8AA2FF, `--ok` #3DDC97. The contact heading repeats the two accents as literals (#8AA2FF in light, #2F5BFF in dark) and the incident bars use #E0A106.
- Per-project color: the inline `--tint` RGB triplet on each `.case` (47 91 255, 14 159 110, 217 119 6, 219 39 119, 124 58 237); repo language dots use inline `--c`.
- Layout: `--wrap` 1160px, `--gutter`, `--nav-h` 64px, `--sec`, `--ease`; breakpoints at 900px (nav links become a sideways-scrolling strip under the bar, `--strip-h` 54px; single-column rows) and 640px (one-column work grid, two-column stats).
- Fonts: `--sans` Geist, `--serif` Instrument Serif (the italic `em` in the hero and contact headings, the quote), `--mono` Geist Mono.
- Clock: `TIME_ZONE` 'Europe/Lisbon', refreshed every 20000 ms, plus the static `Lisbon` label.
- Heatmap: `HEAT_WEEKS` 53, `HEAT_SEED` 20261, the weekend and busy-week weights in the loop, and the level cut-offs (0, under 3, under 5, under 8, 8 and up).
- Uptime preview: `UPTIME_BARS` 44, `UPTIME_WARN` [17, 31].
- Filter: chip counts (All 5, Product 3, Platform 1, Open source 1) are static and must match the `data-kind` of the cards.
- `COPY_RESET_MS` 1800, `REVEAL_STEP_MS` 70 (stagger capped at 5 steps), observer `rootMargin` '0px 0px -8% 0px', section-spy line at 35% of the viewport height.
- Content: the name and `NL` mark, the email in both `data-copy` attributes and the visible address, the availability pill, the four facts, the four stats, the cases, repos, jobs, toolbox, posts, quote and footer note.

## Done when

- The project builds with no new errors.
- Scrolling is smooth and the page scrolls on normally to the footer.
- With reduced motion emulated in DevTools, every section is visible without the entrance, the route line and uptime bars are fully drawn, the availability dot does not ping, cards do not lift on hover, and anchor jumps are instant; the progress line still follows the scroll.
- At 375 px width there is no horizontal scroll; the nav shows only the mark, the theme button and "Hire me".
- No console errors, including after navigating away and back.
- The page starts in the system color scheme; the theme button flips it, swaps the sun for the moon, updates its label, and changes nothing outside the page wrapper.
- The progress line under the nav goes from empty at the top to full at the bottom, and the nav link of the section on screen gets `aria-current="true"`.
- Filter chips show 5, 3, 1 and 1 cards, set `aria-pressed`, and announce "{n} projects shown" (or "1 project shown") in `#live`.
- Both copy buttons put hello@noalindqvist.example on the clipboard, say "Copied" and return to their label after 1.8 s.
- The clock shows Lisbon time as HH:MM in 24-hour format.
- The heatmap has 371 cells and the same pattern on every load, with 1,076 contributions; the Tidewatch preview has 44 bars with bars 18 and 32 short and amber.
- Navigating away and back leaves no duplicated heatmap cells or uptime bars, one clock interval, and no leftover `data-theme` on `<html>`.
