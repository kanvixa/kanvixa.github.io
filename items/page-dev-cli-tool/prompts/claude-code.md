# {{BRAND}} · Developer CLI Tool Landing Page · Claude Code

Build a dark, terminal-first landing page for a deployment CLI: a terminal that types out a full production deploy, an ASCII progress bar that fills as the page scrolls, an animated benchmark race with tabs, a filterable plugin grid, a YAML/TOML config viewer, docs, FAQ, community, CTA and footer. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:page-dev-cli-tool/index.html}}`: the full page markup: hidden SVG defs with the `fl-grad` gradient, sticky nav with version badge and compact deploy meter, hero (install box, `#shipbar`, terminal `#term`), proof strip, benchmarks, plugins, config viewer, docs, FAQ, community, CTA, footer and the `#live` polite region
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.css}}`: design tokens in `:root`, every section's styles, keyframes `blink`, `enter`, `draw-check`, `ping`, and the reduced-motion block
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.js}}`: one IIFE with the options block and `initNav`, `initCopyButtons`, `initShipBar`, `initTerminal` (pausable clock), `initTabs`, `initBenchmark`, `initPlugins`, `initConfig` (YAML/TOML highlighter), `initAvatars`, `initReveal`
- `{{FILE:page-dev-cli-tool/pt.js}}`: Brazilian Portuguese strings keyed by the exact English text; only needed if the project is bilingual

## Dependencies (exact versions)

- JetBrains Mono from Google Fonts, css2 API, weights 400;500;600;700;800 with `display=swap`, license OFL-1.1. Loaded in the source with a `<link>` plus preconnects to fonts.googleapis.com and fonts.gstatic.com. No npm package.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, package manager, and whether JetBrains Mono is already loaded. If it is loaded with other weights, stop and ask.
2. Install nothing from npm. Load the font the way the project loads fonts (link tag, framework font helper or self-hosted files with the same five weights).
3. Create the files, adapting names and extensions to the stack:
   - `pages/{{brand}}/page-dev-cli-tool.tsx` from `index.html`: the page markup
   - `pages/{{brand}}/page-dev-cli-tool.css` from `page-dev-cli-tool.css`: tokens, styles, keyframes, reduced-motion block
   - `pages/{{brand}}/page-dev-cli-tool-behavior.ts` from `page-dev-cli-tool.js`: an init function that takes the page root element and returns a cleanup function
4. Fix what the move breaks:
   - Global CSS: `:root` tokens, `*`, `html { scroll-behavior: smooth }`, `body`, `svg { display: block }`, `a`, `code`, `[id] { scroll-margin-top }`, `:focus-visible` and the reduced-motion rule `*, *::before, *::after { animation: none !important; … }` all apply to the whole app. Scope them under a page root class, or confirm with the user that they may stay global.
   - `initReveal` adds `js-reveal` to `<html>` and the CSS reads `.js-reveal [data-reveal]`. Put the class on the page root instead and remove it in cleanup.
   - Every lookup in the script is document-wide (`$` defaults to `document`): `#live`, `#shipbar`, `#term`, `#race`, `#bench-tabs`, `#cfg-tabs`, `#plugin-grid`, `.nav`, `.codewin`, `[data-copy-target]`, and the copy target `.codewin__panel:not([hidden]) code`. Query inside the root element passed to the init function.
   - The three brand marks use `fill="url(#fl-grad)"` from the hidden SVG defs. Keep exactly one `fl-grad` definition rendered with the page, or give it a unique id and update all three references.
   - The script has no teardown. Remove the window `scroll` listener, document `keydown` and the `visibilitychange` listeners, both `matchMedia` change listeners (`(min-width: 1120px)` and reduced motion), the `ResizeObserver` and every `IntersectionObserver`; cancel the benchmark animation frame, cancel the terminal clock and bump its run id so pending steps stop, and clear the copy reset timers.
   - The script is not idempotent: `initAvatars` prepends 18 spans, `initShipBar` appends `NAV_CELLS` spans, and `highlight()` replaces each code block's `innerHTML` from its `textContent`, so a second run collapses the config file to one line. Guard each step (for example skip `highlight` when `data-raw` is set) or render those parts in the component.
   - The ship bar measures the whole document (`window.scrollY` against `documentElement.scrollHeight`). If the app scrolls inside a container, read that container instead.
   - The sticky `.nav` (z-index 50, height `--nav-h` 64px) is the page's own header; if the app layout already has one, ask which to keep.
   - Text goes through `T()`, which calls `window.kxT` when present, and `num`/`secs` switch to comma decimals when `window.KX_LANG === 'pt'`. Replace both with the project's i18n, or keep `T` as identity for English only.
   - `copyText` needs a secure context for `navigator.clipboard`; inside an iframe the host must allow `clipboard-write`, otherwise the `execCommand` fallback and the select fallback run.
   - In-page links are hash anchors (`#benchmarks`, `#plugins`, `#config`, `#docs`, `#community`, `#faq`, `#changelog`, `#install`, `#top`); make sure the router does not intercept them.
5. Load fonts and assets the way the project already does. There are no images; every visual is CSS or inline SVG.
6. Apply the customizations the user asked for. If none were given, keep the defaults.
7. Mount the item where the user said. If nowhere was named, create a demo route and report its path.
8. Run the verification below and fix what fails.

## Customization points

- Colors in `:root`: `--bg` #0D1117, `--accent` #FF7A1A, `--accent-soft` #FFB067, `--ok` #3DDC97, `--violet` #B69CFF, `--rose` #FF7A8A. Glows repeat the accent as `rgba(255, 122, 26, …)`, plugin tints are RGB triplets in `--tint`, and the `fl-grad` stops are #FFB067 to #FF7A1A; change them together.
- Layout: `--wrap` 1200px, `--gutter` clamp(16px, 4vw, 40px), `--nav-h` 64px, `--section-pad` clamp(64px, 8vw, 96px). The mobile menu breakpoint is 1119px in the CSS and `(min-width: 1120px)` in `initNav`; change both.
- Terminal: `SESSION` (7 steps), `PROJECT_PATH` '~/corvane-web' (also in the static prompt lines), `DEPLOY_TIME` 11.4 (also the proof stat and cold benchmark), `DEPLOY_URL`, `TYPE_MS` 34, `TYPE_JITTER_MS` 40, `SPINNER_MS` 80, `TERMINAL_START_MS` 500, `TERMINAL_HOLD_MS` 7000, `UPLOAD_CELLS` 18, `TERM_STATES`.
- Benchmarks: `SCENARIOS` cold [11.4, 38.2, 64.9, 92.7], incremental [3.2, 21.5, 47.3, 58.0], rollback [1.8, 14.6, 29.4, 41.1]; `RACE_MS` 4200, `RACE_THRESHOLD` 0.4. The static rows (`--w` .123/.412/.7/1, the times, `#bench-x` 8.1× and the caption) mirror the cold scenario and must change with it.
- Ship bar: `SHIP_STAGES` (live at 0.985), `SHIP_CELLS_MIN` 10, `SHIP_CELLS_MAX` 40, `SHIP_EXTRA_CHARS` 7, `NAV_CELLS` 12, `FILL` '█', `EMPTY` '░'.
- Config viewer: the `data-yaml`/`data-toml` line ranges on the note buttons (5-8/6-9, 10-13/11-14, 15-18/16-19, 20-22/21-23) are tied to the line numbers of the two files.
- Plugins: the chip counts (All 12, Deploy 5, Observe 3, Data 2, Security 2) are static and must match the cards' `data-cat`.
- Community: `AVATAR_INITIALS` (18) and `AVATAR_COLORS` (6); the '+1,266' chip equals 1,284 minus the avatar count.
- `COPY_RESET_MS` 1800.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. Scrolling is smooth and the page scrolls on normally to the footer.
3. With `prefers-reduced-motion: reduce` (DevTools > Rendering > Emulate CSS media feature): the terminal shows the finished session at once with the state Live and no cursor, benchmark bars appear at full length, every section is visible without reveal, no cursor blinks and the status dot does not ping; the ship bar still follows the scroll. With JavaScript disabled the page still reads top to bottom with all sections visible.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. Item checks:
   - The terminal types `forgeline deploy --env production`, runs the spinner steps, ends with "Deployed to production in 11.4s" and the URL, holds 7 s and loops; it pauses while scrolled out of view or while the tab is hidden, and Replay restarts it.
   - The ship bar reaches 100% with the stage "live ✔" at the bottom of the page and the nav hairline turns green; at 720 px and wider the nav swaps the v3.8.2 badge for the segmented meter once the hero bar has scrolled past.
   - The race replays each time 40% of the list scrolls into view; the tabs switch captions and the speedup reads 8.1×, 18.1× and 22.8×; Arrow keys, Home and End move between tabs.
   - Plugin chips filter the cards and the live region announces "{n} plugins shown".
   - Config notes highlight their lines on hover, focus and click; the TOML tab renames the file to forgeline.toml; Copy copies the raw text of the visible file, not the line numbers.
   - Copy buttons show Copied for 1.8 s; the mobile menu opens, closes on Escape and on link click.
   - Navigating away and back leaves no duplicated avatars, nav meter segments or collapsed config lines.
