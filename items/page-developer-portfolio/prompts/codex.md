# {{BRAND}} · Developer Portfolio Page · Codex task specification

## Goal

Build a light-and-dark portfolio page for a product engineer: a sticky nav with a theme switch and a scroll progress line, a hero with an oversized two-tone headline, a fact list with a live local clock and four career stats, a filterable grid of five case studies with previews drawn in CSS, an open-source list beside a contribution heatmap, an experience timeline with a sticky toolbox card, a writing list with a testimonial, a contact block with a copy-email button, and a footer. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:page-developer-portfolio/index.html}}`: page markup: skip link, nav with `#theme` and `#bar`, hero with `#clock` and stats, work section with `[data-filter]` chips, `#work-list`, `#up` and the `#live` region, open source with `#heat` and `#heat-n`, experience, writing, contact, footer
- `{{FILE:page-developer-portfolio/page-developer-portfolio.css}}`: light and dark tokens, styles, CSS-only previews, keyframe `ping`, `.rv`/`.in` entrance rules, breakpoints, reduced-motion block
- `{{FILE:page-developer-portfolio/page-developer-portfolio.js}}`: options block, theme switch, scroll progress and section spy, project filter, copy email, clock, seeded heatmap, uptime bars, entrance on scroll
- `{{FILE:page-developer-portfolio/pt.js}}`: optional slot for Brazilian Portuguese strings keyed by English text; an empty object in the source

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager. Adapt to what the repository uses and record the result in the final summary.

## Dependencies

| Package | Version | License | Notes |
|---|---|---|---|
| Geist (Google Fonts) | css2 API, weights 400;500;600;700, `display=swap` | OFL-1.1 | Font, not an npm package; load it the way the project loads fonts |
| Geist Mono (Google Fonts) | css2 API, weights 400;500, `display=swap` | OFL-1.1 | Font, not an npm package |
| Instrument Serif (Google Fonts) | css2 API, `ital@0;1` (regular and italic), `display=swap` | OFL-1.1 | Font, not an npm package |

If one of the fonts already exists with other weights or styles, do not change it; report the conflict and stop.

## Deliverables

- `pages/{{brand}}/page-developer-portfolio.tsx` from `index.html`: the page markup
- `pages/{{brand}}/page-developer-portfolio.css` from `page-developer-portfolio.css`: tokens for both themes, styles, keyframe, entrance rules, reduced-motion block
- `pages/{{brand}}/page-developer-portfolio-behavior.ts` from `page-developer-portfolio.js`: `init(root)` returning a cleanup function

## Constraints

- Theme: `setTheme` writes `data-theme` on `document.documentElement` and the CSS reads `:root[data-theme="dark"]`, `[data-theme="dark"] …` and `[data-theme="light"] .contact h2 em`. Move the attribute, both token blocks and `color-scheme` to the page root element; the attribute must exist from the first render with the value `light`; remove it on cleanup. Do not change the theme of the rest of the app.
- Scope the global rules (`:root`, `*`, `html { scroll-behavior: smooth }`, `body`, the bare `h1`/`h2` rules and the element reset, `ul, ol`, `a`, `button`, `:focus-visible`, `[id]`, the unscoped `[data-l]` rules with `!important`, and the reduced-motion `*` rule with `!important`) and the short class names (`.wrap`, `.btn`, `.chip`, `.nav`, `.hero`, `.sec`, `.case`, `.tags`, `.links`, `.foot`) under a page root class unless the user wants them global.
- Replace document-wide lookups (`#theme`, `#bar`, `.nav__links a` and their target sections, `#work-list .case`, `#live`, `[data-filter]`, `[data-copy]`, `#clock`, `#heat`, `#heat-n`, `#up`, the entrance selector list) with queries inside the root.
- Add the missing teardown: window `scroll` and `resize` listeners, the pending `requestAnimationFrame`, the 20 s clock `setInterval`, the `IntersectionObserver`, the copy reset timers, and the click listeners on `#theme`, the chips and the copy buttons.
- Make init idempotent: a second run on the same DOM adds a second click listener to `#theme` (one click then flips the theme twice), doubles the chip and copy listeners and starts a second interval.
- Heatmap and uptime bars share one seeded generator (`HEAT_SEED`, `rnd()`): the heatmap draws first (`HEAT_WEEKS` × 7 cells plus one draw per week), the uptime bars continue the same sequence. Generate both once per mount, in that order, with the seed reset at the start; never append a second batch to `#heat` or `#up` and never reseed between them. In a component framework compute the arrays once and render elements instead of `innerHTML`.
- Scroll progress and section spy use `scrollY`, `innerHeight` and `documentElement.scrollHeight`; use the app's scroll container if it has one.
- The sticky `.nav` (z-index 20, `--nav-h` 64px) also drives the `.kitbox` sticky offset and `[id] { scroll-margin-top }`; if the app has its own header, report it and keep the offsets consistent.
- `t()` reads `window.kxT`; `locale` reads `window.KX_LANG`. Both belong to the demo's i18n helper (`../i18n.js` and `pt.js` in the `<head>`). Wire them to the project's i18n or make `t` the identity with a fixed locale, and drop the two script tags.
- Keep the clipboard fallbacks (`navigator.clipboard` → hidden `textarea` with `execCommand('copy')` → the label "Could not copy, select the address").
- Keep the card-wide link (`.case h3 a::before` with `inset: 0`) and `.case { position: relative }`.
- Hash links stay in-page anchors (`#top`, `#main`, `#work`, `#open-source`, `#experience`, `#writing`, `#contact`).
- The CSS uses `color-mix()`, `:has()`, `text-wrap: balance` and the space-separated `rgb(var(--tint) / .55)` form; if the project targets browsers without them, report it instead of rewriting silently.
- Do not add dependencies beyond the table above.

## Customization points (apply only what the user requested)

- Light tokens `--bg` #F6F4EF, `--surface` #FFFFFF, `--ink` #14151A, `--muted` #5A5D68, `--line` #DEDAD0, `--line-soft` #EAE6DC, `--accent` #2F5BFF, `--accent-ink` #FFFFFF, `--ok` #0E9F6E, `--heat-0` to `--heat-4`; dark tokens `--bg` #0E0F12, `--surface` #16181D, `--ink` #F1F0EC, `--muted` #A2A5B0, `--line` #2A2D36, `--line-soft` #1F2229, `--accent` #8AA2FF, `--accent-ink` #0B1030, `--ok` #3DDC97 and their heat ramp.
- Coupled literals: the contact headline accent (#8AA2FF under light, #2F5BFF under dark), the incident bar #E0A106, the inline `--tint` triplets on the five cases and the inline `--c` on the repo dots.
- `--sans` Geist, `--serif` Instrument Serif, `--mono` Geist Mono; `--wrap` 1160px, `--gutter`, `--nav-h` 64px, `--sec`, `--ease`; breakpoints 900px and 640px.
- Clock: `TIME_ZONE` 'Europe/Lisbon', together with the static `Lisbon` label and "Lisbon, Portugal".
- Heatmap: `HEAT_WEEKS` 53, `HEAT_SEED` 20261 (total 1,076 with the defaults; the static `1,076` in `#heat-n` is the no-script fallback) and the level thresholds in the loop. Uptime: `UPTIME_BARS` 44, `UPTIME_WARN` [17, 31].
- Filter chip counts (All 5, Product 3, Platform 1, Open source 1) tied to the cards' `data-kind`; `COPY_RESET_MS` 1800 and the address in both `data-copy` attributes and in the `.mail` text; `REVEAL_STEP_MS` 70, observer `rootMargin` '0px 0px -8% 0px'; section spy line at `innerHeight * 0.35`.

## Acceptance criteria

Each line states something a command or an observation can confirm. Report how each was checked.

1. Install, build, type-check and lint commands exit with code 0.
2. No npm package was added; the font requests (or self-hosted files) cover Geist 400, 500, 600 and 700, Geist Mono 400 and 500, and Instrument Serif regular and italic.
3. The deliverables exist at the listed paths and no unrelated file was modified.
4. With `prefers-reduced-motion: reduce` emulated: no element has the `rv` class; computed `animation-name` of `.pill__dot` is `none`; computed `transform` of a hovered `.case` is `none`; `#bar` still updates `--p` on scroll. With JavaScript disabled every section is visible, the page root has `data-theme="light"`, `#clock` reads `--:--` and `#heat` and `#up` are empty.
5. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
6. The browser console has no errors in any mode.
7. After teardown, no listener, animation frame, interval, observer or copy timer from the item remains and `<html>` carries no `data-theme` set by the item; remounting produces exactly 371 children in `#heat`, 44 in `#up` (2 with the class `warn`, at indexes 17 and 31), and one click on `#theme` changes `data-theme` exactly once.
8. Scrolling causes no long frames from this code, or the summary states it was not measured.
9. Item checks: `data-theme` on the page root matches `prefers-color-scheme` at load and `#theme` has the matching `aria-label`; `#bar` has `--p` 0 at the top and 1 at the bottom of the page; the `.nav__links` link of the section on screen has `aria-current="true"`; selecting the Platform chip leaves 1 visible `.case` and the live region reads "1 project shown", selecting All leaves 5 and reads "5 projects shown"; both `[data-copy]` controls put `hello@noalindqvist.example` on the clipboard and their `[data-copy-label]` reads "Copied" for 1.8 s; `#clock` matches the current `Europe/Lisbon` time as HH:MM; `#heat-n` reads `1,076` with the default seed and the grid is identical across reloads.

## Final summary must include

Detected stack, files created, dependencies added, customizations applied, each criterion with pass, fail or not measured.
