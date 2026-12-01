# {{BRAND}} · Developer CLI Tool Landing Page · Codex task specification

## Goal

Build a dark, terminal-first landing page for a deployment CLI: a terminal that types out a full production deploy, an ASCII progress bar that fills as the page scrolls, an animated benchmark race with tabs, a filterable plugin grid, a YAML/TOML config viewer, docs, FAQ, community, CTA and footer. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:page-dev-cli-tool/index.html}}`: page markup, SVG defs (`fl-grad`), nav, hero with `#shipbar` and `#term`, proof strip, benchmarks, plugins, config viewer, docs, FAQ, community, CTA, footer, `#live` region
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.css}}`: tokens, styles, keyframes, reduced-motion block
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.js}}`: options block and the init functions for nav, copy, ship bar, terminal, tabs, benchmark, plugins, config, avatars, reveal
- `{{FILE:page-dev-cli-tool/pt.js}}`: optional Brazilian Portuguese strings keyed by English text

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager. Adapt to what the repository uses and record the result in the final summary.

## Dependencies

| Package | Version | License | Notes |
|---|---|---|---|
| JetBrains Mono (Google Fonts) | css2 API, weights 400;500;600;700;800, `display=swap` | OFL-1.1 | Font, not an npm package; load it the way the project loads fonts |

If the font already exists with other weights, do not change it; report the conflict and stop.

## Deliverables

- `pages/{{brand}}/page-dev-cli-tool.tsx` from `index.html`: the page markup
- `pages/{{brand}}/page-dev-cli-tool.css` from `page-dev-cli-tool.css`: tokens, styles, keyframes, reduced-motion block
- `pages/{{brand}}/page-dev-cli-tool-behavior.ts` from `page-dev-cli-tool.js`: `init(root)` returning a cleanup function

## Constraints

- Scope the global rules (`:root`, `*`, `html { scroll-behavior: smooth }`, `body`, `svg`, `a`, `code`, `[id]`, `:focus-visible`, and the reduced-motion `*` rule with `!important`) under a page root class unless the user wants them global.
- Move the `js-reveal` class that `initReveal` puts on `<html>` to the page root; remove it on cleanup.
- Replace document-wide lookups (`#live`, `#shipbar`, `#term`, `#race`, `#bench-tabs`, `#cfg-tabs`, `#plugin-grid`, `.nav`, `.codewin`, `[data-copy-target]`, `.codewin__panel:not([hidden]) code`) with queries inside the root.
- Keep one `fl-grad` definition; three marks reference `url(#fl-grad)`.
- Add the missing teardown: window `scroll`, document `keydown` and `visibilitychange`, both `matchMedia` change listeners, the `ResizeObserver`, every `IntersectionObserver`, the benchmark rAF, the terminal clock and run id, the copy timers.
- Make init idempotent: avatars (18 spans prepended), nav meter (`NAV_CELLS` spans appended) and `highlight()` (a second run collapses the file to one line) must not run twice on the same DOM.
- The ship bar uses `window.scrollY` and `documentElement.scrollHeight`; use the app's scroll container if it has one.
- `T()` reads `window.kxT`; `num`/`secs` read `window.KX_LANG`. Wire them to the project's i18n or make `T` the identity.
- Keep the clipboard fallbacks (`navigator.clipboard` → `execCommand('copy')` → select the text).
- Hash links stay in-page anchors.
- `highlightValue` uses a regex lookbehind; if the project targets Safari older than 16.4, rewrite it without lookbehind.
- Do not add dependencies beyond the table above.

## Customization points (apply only what the user requested)

- Tokens `--bg` #0D1117, `--accent` #FF7A1A, `--accent-soft` #FFB067, `--ok` #3DDC97, `--violet` #B69CFF, `--rose` #FF7A8A, with the coupled `rgba(255, 122, 26, …)` literals, `--tint` triplets and `fl-grad` stops.
- `--wrap` 1200px, `--gutter`, `--nav-h` 64px, `--section-pad`; menu breakpoint 1119px (CSS) and 1120px (`initNav`) together.
- Terminal: `SESSION`, `PROJECT_PATH` '~/corvane-web', `DEPLOY_TIME` 11.4, `DEPLOY_URL` 'https://corvane-web.forgeline.example', `TYPE_MS` 34, `TYPE_JITTER_MS` 40, `SPINNER_MS` 80, `TERMINAL_START_MS` 500, `TERMINAL_HOLD_MS` 7000, `UPLOAD_CELLS` 18, `TERM_STATES`.
- Benchmarks: `SCENARIOS`, `RACE_MS` 4200, `RACE_THRESHOLD` 0.4; static markup rows, `#bench-x` and caption mirror `SCENARIOS.cold`.
- Ship bar: `SHIP_STAGES`, `SHIP_CELLS_MIN` 10, `SHIP_CELLS_MAX` 40, `SHIP_EXTRA_CHARS` 7, `NAV_CELLS` 12, `FILL`, `EMPTY`.
- Config note line ranges (`data-yaml`/`data-toml`) tied to the file lines; plugin chip counts tied to the cards; `AVATAR_INITIALS`, `AVATAR_COLORS` and the '+1,266' chip; `COPY_RESET_MS` 1800.

## Acceptance criteria

Each line states something a command or an observation can confirm. Report how each was checked.

1. Install, build, type-check and lint commands exit with code 0.
2. No npm package was added; the JetBrains Mono stylesheet request (or self-hosted files) covers weights 400, 500, 600, 700 and 800.
3. The deliverables exist at the listed paths and no unrelated file was modified.
4. With `prefers-reduced-motion: reduce` emulated: `#term-state` has `data-state="live"` at once and no `.t-cursor` element exists; every `.race__row` has `is-done` after the race scrolls into view; the page root has no `js-reveal` class; computed `animation-name` of `.status__dot` is `none`. With JavaScript disabled every section is visible.
5. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
6. The browser console has no errors in any mode.
7. After teardown, no listener, animation frame, observer or terminal timer from the item remains, and remounting produces exactly 18 `.av` avatars plus the '+1,266' chip, 12 nav meter segments and the original line count in each config file.
8. Scrolling causes no long frames from this code, or the summary states it was not measured.
9. Item checks: the terminal ends with "Deployed to production in 11.4s" and loops after 7 s, with the clock paused while `#term` is off screen or the tab is hidden; `#ship-stage` reads "live ✔" at the bottom of the page and `.nav` has `is-live`; `#bench-x` reads 8.1×, 18.1× and 22.8× for the three tabs; selecting the Data chip leaves 2 visible cards and the live region reads "2 plugins shown"; the config Copy button copies the raw file text without line numbers.

## Final summary must include

Detected stack, files created, dependencies added, customizations applied, each criterion with pass, fail or not measured.
