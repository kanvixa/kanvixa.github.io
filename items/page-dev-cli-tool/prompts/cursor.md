# {{BRAND}} · Developer CLI Tool Landing Page · Cursor (Agent mode)

Use Agent mode. Build a dark, terminal-first landing page for a deployment CLI: a terminal that types out a full production deploy, an ASCII progress bar that fills as the page scrolls, an animated benchmark race with tabs, a filterable plugin grid, a YAML/TOML config viewer, docs, FAQ, community, CTA and footer.

## Context to read first

- `{{FILE:page-dev-cli-tool/index.html}}`: the full page markup, including the hidden SVG defs with the `fl-grad` gradient, the nav slot with version badge and deploy meter, `#shipbar`, terminal `#term`, the benchmark race, plugin cards, both config files and the `#live` polite region
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.css}}`: `:root` tokens, all section styles, keyframes and the reduced-motion block
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.js}}`: options block, then `initNav`, `initCopyButtons`, `initShipBar`, `initTerminal`, `initTabs`, `initBenchmark`, `initPlugins`, `initConfig`, `initAvatars`, `initReveal`
- `{{FILE:page-dev-cli-tool/pt.js}}`: Brazilian Portuguese strings keyed by the English text; only for a bilingual project

From this project: `package.json`, the bundler or framework config, the global stylesheet, and one existing component.

## Detect the stack before editing

State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. If JetBrains Mono is already loaded with other weights, ask before changing it.

## Dependencies (exact versions)

- JetBrains Mono, Google Fonts css2 API, weights 400;500;600;700;800, `display=swap`, OFL-1.1. No npm package.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `pages/{{brand}}/page-dev-cli-tool.tsx` | `index.html` | The page markup, every section, the SVG defs and the live region |
| `pages/{{brand}}/page-dev-cli-tool.css` | `page-dev-cli-tool.css` | Tokens, styles, keyframes and reduced-motion block, scoped to the page root |
| `pages/{{brand}}/page-dev-cli-tool-behavior.ts` | `page-dev-cli-tool.js` | `init(root)` running every init function and returning a cleanup function |

Do not edit other files except the dependency manifest, the place where fonts are loaded, and the page where the item is mounted.

## Rules for the port

- Scope the global rules (`:root`, `*`, `html { scroll-behavior: smooth }`, `body`, `svg`, `a`, `code`, `[id] { scroll-margin-top }`, `:focus-visible`, and the reduced-motion `*, *::before, *::after { animation: none !important; … }`) under a page root class, unless the user wants them global.
- `initReveal` adds `js-reveal` to `<html>`; add it to the page root instead and remove it in cleanup.
- All `$`/`$$` lookups default to `document` (`#live`, `#shipbar`, `#term`, `#race`, `#bench-tabs`, `#cfg-tabs`, `#plugin-grid`, `.nav`, `.codewin`, `[data-copy-target]`, `.codewin__panel:not([hidden]) code`). Query inside the root.
- Keep one `fl-grad` gradient definition; the three brand marks reference `url(#fl-grad)`.
- Add teardown the source lacks: window `scroll`, document `keydown` and `visibilitychange` listeners, the `(min-width: 1120px)` and reduced-motion `matchMedia` listeners, the `ResizeObserver`, all `IntersectionObserver`s, the benchmark animation frame, the terminal clock and run id, and the copy reset timers.
- Make init idempotent: `initAvatars` prepends 18 spans, `initShipBar` appends `NAV_CELLS` spans, and running `highlight()` twice collapses the config file to one line. Skip work already done (for example `code.dataset.raw` is set) or render those parts in the component.
- The ship bar reads `window.scrollY` against `documentElement.scrollHeight`; switch to the app's scroll container if it has one.
- `T()` uses `window.kxT` and `num`/`secs` check `window.KX_LANG === 'pt'`; wire them to the project's i18n or make `T` the identity.
- Clipboard needs a secure context, and `clipboard-write` when framed; keep the `execCommand` and select fallbacks.
- Hash links (`#benchmarks`, `#install`, `#changelog`, …) must stay in-page anchors, not router navigations.
- The sticky nav is the page's own header (z-index 50, `--nav-h` 64px); ask before removing the app's header or this one.

## Customization points

- Tokens: `--bg` #0D1117, `--accent` #FF7A1A, `--accent-soft` #FFB067, `--ok` #3DDC97, `--violet` #B69CFF, `--rose` #FF7A8A; the `rgba(255, 122, 26, …)` glows, the `--tint` triplets and the `fl-grad` stops repeat them.
- Layout: `--wrap` 1200px, `--gutter`, `--nav-h` 64px, `--section-pad`; the menu breakpoint is 1119px in CSS and 1120px in `initNav`, change both.
- Terminal: `SESSION`, `PROJECT_PATH` '~/corvane-web', `DEPLOY_TIME` 11.4, `DEPLOY_URL`, `TYPE_MS` 34, `TYPE_JITTER_MS` 40, `SPINNER_MS` 80, `TERMINAL_START_MS` 500, `TERMINAL_HOLD_MS` 7000, `UPLOAD_CELLS` 18.
- Benchmarks: `SCENARIOS` (cold 11.4/38.2/64.9/92.7, incremental 3.2/21.5/47.3/58.0, rollback 1.8/14.6/29.4/41.1), `RACE_MS` 4200, `RACE_THRESHOLD` 0.4; the static markup rows, `#bench-x` 8.1× and the caption mirror the cold scenario.
- Ship bar: `SHIP_STAGES`, `SHIP_CELLS_MIN` 10, `SHIP_CELLS_MAX` 40, `SHIP_EXTRA_CHARS` 7, `NAV_CELLS` 12, `FILL` '█', `EMPTY` '░'.
- Config: note `data-yaml`/`data-toml` ranges are tied to the file line numbers. Plugins: chip counts are static and must match the cards. Avatars: `AVATAR_INITIALS` (18), `AVATAR_COLORS` (6), and '+1,266' = 1,284 − 18.
- `COPY_RESET_MS` 1800.

## Done when

- The project builds with no new errors.
- Scrolling is smooth and the page scrolls on normally to the footer.
- With reduced motion emulated in DevTools, the terminal shows the finished session with state Live and no cursor, benchmark bars are at full length, all sections are visible without reveal, and no cursor blinks or status dot pings; the ship bar still follows the scroll.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- The terminal types the deploy, ends with "Deployed to production in 11.4s", loops after 7 s, and pauses while off screen or with the tab hidden.
- The ship bar reaches 100% "live ✔" at the bottom; at 720 px and wider the nav swaps the version badge for the meter after the hero bar scrolls past.
- Benchmark tabs work with Arrow keys, Home and End; speedups read 8.1×, 18.1×, 22.8×; the race replays when scrolled back into view.
- Plugin filter announces "{n} plugins shown"; config notes highlight their lines; Copy on the config copies raw text without line numbers.
- Navigating away and back leaves no duplicated avatars or meter segments and no collapsed config lines.
