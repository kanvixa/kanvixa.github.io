# {{BRAND}} · Developer Portfolio Page · Claude Code

Build a light-and-dark portfolio page for a product engineer: a sticky nav with a theme switch and a scroll progress line, a hero with an oversized two-tone headline, a fact list with a live local clock and four career stats, a filterable grid of five case studies with previews drawn in CSS, an open-source list beside a contribution heatmap, an experience timeline with a sticky toolbox card, a writing list with a testimonial, a contact block with a copy-email button, and a footer. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:page-developer-portfolio/index.html}}`: the full page markup: skip link, sticky nav (`#theme` button, `#bar` progress line), hero (availability pill, `h1`, `[data-copy]` button, `.facts` with `#clock`, `.stats`), work section (`[data-filter]` chips, `#work-list` with five `.case` articles and their `.shot` previews, `#up`, the `#live` polite region), open source (`.repos`, `#heat`, `#heat-n`), experience (`.jobs`, `.kitbox`), writing (`.posts`, `.quote`), contact (`.mail`, `.links`) and footer
- `{{FILE:page-developer-portfolio/page-developer-portfolio.css}}`: light tokens in `:root`, dark tokens in `:root[data-theme="dark"]`, every section's styles, the CSS-only previews (`.cal`, `.route`, `.kit`, `.pay`, `.up`), the keyframe `ping`, the `.rv`/`.in` entrance rules, the 900px and 640px breakpoints and the reduced-motion block
- `{{FILE:page-developer-portfolio/page-developer-portfolio.js}}`: one IIFE with the options block at the top, then theme switch, scroll progress and section spy, project filter, copy email, local clock, seeded heatmap, uptime bars and entrance on scroll
- `{{FILE:page-developer-portfolio/pt.js}}`: the slot for Brazilian Portuguese strings keyed by the exact English text (`window.KX_PT`); it is an empty object in the source, so it is only needed if the project is bilingual and you fill it

## Dependencies (exact versions)

- Geist from Google Fonts, css2 API, weights 400;500;600;700, license OFL-1.1.
- Geist Mono from Google Fonts, css2 API, weights 400;500, license OFL-1.1.
- Instrument Serif from Google Fonts, css2 API, regular and italic (`ital@0;1`), license OFL-1.1.
- All three come from one `<link>` with `display=swap`, plus preconnects to fonts.googleapis.com and fonts.gstatic.com. No npm package.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, package manager, and whether Geist, Geist Mono or Instrument Serif are already loaded. If one is loaded with other weights or styles, stop and ask.
2. Install nothing from npm. Load the fonts the way the project loads fonts (link tag, framework font helper or self-hosted files with the same weights and the serif italic).
3. Create the files, adapting names and extensions to the stack:
   - `pages/{{brand}}/page-developer-portfolio.tsx` from `index.html`: the page markup
   - `pages/{{brand}}/page-developer-portfolio.css` from `page-developer-portfolio.css`: tokens for both themes, styles, keyframe, entrance rules, reduced-motion block
   - `pages/{{brand}}/page-developer-portfolio-behavior.ts` from `page-developer-portfolio.js`: an init function that takes the page root element and returns a cleanup function
4. Fix what the move breaks:
   - Theme: `setTheme` writes `data-theme` on `document.documentElement`, the markup starts with `<html data-theme="light">`, and the CSS reads `:root[data-theme="dark"]`, `[data-theme="dark"] …` and `[data-theme="light"] .contact h2 em`. Put the attribute on the page wrapper instead (it must be present from the first render, because the light contact accent depends on `[data-theme="light"]`), move both token blocks and `color-scheme` to that wrapper, and remove the attribute in cleanup. If the app already has a theme system, ask whether the page should follow it instead of keeping its own button.
   - Global CSS: `:root` tokens, `*, *::before, *::after`, `html { scroll-behavior: smooth }`, `body` (background, color, font and a color transition), the bare `h1`, `h2`, `h1, h2, h3, p, ul, ol, dl, dd, figure, blockquote` reset, `ul, ol`, `a`, `button`, `:focus-visible`, `[id] { scroll-margin-top }`, the unscoped `[data-l="1"]` to `[data-l="4"]` rules with `!important`, and the reduced-motion rule `*, *::before, *::after { animation: none !important; … }` all apply to the whole app. Short class names such as `.wrap`, `.btn`, `.chip`, `.nav`, `.hero`, `.sec`, `.work`, `.case`, `.tags`, `.links`, `.foot`, `.skip` and `.sr-only` can collide too. Scope everything under a page root class, or confirm with the user that it may stay global.
   - Every lookup in the script is document-wide (`$` and `$$` default to `document`): `#theme`, `#bar`, `.nav__links a` and the section each link's `href` points to, `#work-list .case`, `#live`, `[data-filter]`, `[data-copy]`, `#clock`, `#heat`, `#heat-n`, `#up`, and the entrance selector list. Query inside the root element passed to the init function.
   - The script has no teardown. Remove the window `scroll` and `resize` listeners (they are anonymous or inline in the source, so keep references), cancel the pending `requestAnimationFrame`, clear the 20 s clock `setInterval`, disconnect the `IntersectionObserver`, clear the copy reset timers, and remove the click listeners on `#theme`, the chips and the copy buttons if the nodes outlive the effect.
   - The script is not idempotent. A second run adds a second click listener to `#theme`, so one click flips the theme twice and nothing changes; it also doubles the chip and copy listeners and starts a second clock interval. Guard the init or rely on the cleanup.
   - Heatmap and uptime bars: both come from one seeded generator (`seed = HEAT_SEED`, a linear congruential step in `rnd()`). The heatmap consumes it first (`HEAT_WEEKS` × 7 cells, one extra draw per week), then the uptime bars continue from the same sequence, so the order and the weeks count decide the bar heights. Generate them once per mount, in that order, with the seed reset at the start; never append a second batch to `#heat` or `#up`, and never reseed between the two. In a component framework, compute both arrays once (memoized) and render them as elements instead of writing `innerHTML`.
   - Scroll progress and section spy measure the whole document (`scrollY`, `innerHeight`, `documentElement.scrollHeight`, `getBoundingClientRect().top` against 35% of the viewport). If the app scrolls inside a container, read that container instead.
   - The sticky `.nav` (z-index 20, height `--nav-h` 64px) is the page's own header, and `.kitbox` sticks at `--nav-h` + 24px while `[id]` uses `--nav-h` + 16px as scroll margin. If the app layout already has a header, ask which to keep and adjust the offset.
   - Text goes through `t()`, which calls `window.kxT` when present, and `locale` becomes `pt-BR` when `window.KX_LANG === 'pt'` (used by the clock format and by `toLocaleString` on the heatmap total). Both come from the demo's i18n helper (`../i18n.js`, loaded with `pt.js` in the `<head>`). Replace them with the project's i18n, or keep `t` as identity and the locale fixed for English only, and drop the two script tags.
   - The reduced-motion check is read once at init (`reduced.matches`); there is no change listener. Keep that, or add one and clean it up.
   - `copy` needs a secure context for `navigator.clipboard`; inside an iframe the host must allow `clipboard-write`, otherwise the hidden `textarea` plus `execCommand('copy')` fallback runs, and if that fails too the label reads "Could not copy, select the address".
   - Each case title link has a `::before` that covers the whole card (`inset: 0`, z-index 1), so the card is one click target. Keep `.case { position: relative }` and do not put other interactive elements inside a card without raising them above it.
   - In-page links are hash anchors (`#top`, `#main`, `#work`, `#open-source`, `#experience`, `#writing`, `#contact`); make sure the router does not intercept them. The case, repo, post and social links are placeholders that point to those same anchors.
5. Load fonts and assets the way the project already does. There are no images; every visual is CSS or inline SVG.
6. Apply the customizations the user asked for. If none were given, keep the defaults.
7. Mount the item where the user said. If nowhere was named, create a demo route and report its path.
8. Run the verification below and fix what fails.

## Customization points

- Light tokens in `:root`: `--bg` #F6F4EF, `--surface` #FFFFFF, `--ink` #14151A, `--muted` #5A5D68, `--line` #DEDAD0, `--line-soft` #EAE6DC, `--accent` #2F5BFF, `--accent-ink` #FFFFFF, `--ok` #0E9F6E, heat ramp `--heat-0` #E7E3D8 to `--heat-4` #2F5BFF.
- Dark tokens in `:root[data-theme="dark"]`: `--bg` #0E0F12, `--surface` #16181D, `--ink` #F1F0EC, `--muted` #A2A5B0, `--line` #2A2D36, `--line-soft` #1F2229, `--accent` #8AA2FF, `--accent-ink` #0B1030, `--ok` #3DDC97, heat ramp `--heat-0` #1D2028 to `--heat-4` #8AA2FF.
- Colors outside the tokens that must change with the accent: the contact headline accent is hard-coded and swapped per theme (#8AA2FF under light, #2F5BFF under dark, because the contact block is inverted), the uptime incident bar is #E0A106, each case sets `--tint` as an RGB triplet inline (47 91 255, 14 159 110, 217 119 6, 219 39 119, 124 58 237), and each repo dot sets `--c` inline.
- Type: `--sans` Geist, `--serif` Instrument Serif (the italic half of the `h1` and of the contact `h2`, and the quote), `--mono` Geist Mono (eyebrows, meta, tags, clock).
- Layout: `--wrap` 1160px, `--gutter` clamp(18px, 4vw, 40px), `--nav-h` 64px, `--sec` clamp(72px, 10vw, 128px), `--ease` cubic-bezier(.16, 1, .3, 1). Breakpoints at 900px (nav links become a sideways-scrolling strip under the bar, `--strip-h` 54px; single-column hero, open source and experience, toolbox no longer sticky, wide case stacked) and 640px (one-column work grid, two-column stats, brand name hidden).
- Clock: `TIME_ZONE` 'Europe/Lisbon'. The label `Lisbon` next to `#clock` and "Lisbon, Portugal" in the fact list are static markup and must change with it.
- Heatmap: `HEAT_WEEKS` 53, `HEAT_SEED` 20261 (the default seed totals 1,076 contributions; the static `1,076` in `#heat-n` is only the no-script fallback). The level thresholds are in the loop: 0, under 3, under 5, under 8, 8 and above. Changing the seed or the weeks also changes the uptime bar heights.
- Uptime preview: `UPTIME_BARS` 44, `UPTIME_WARN` [17, 31] (bars drawn as incidents at 46% height; the others fall between 78% and 100%).
- Filter: the chip counts (All 5, Product 3, Platform 1, Open source 1) are static and must match the cards' `data-kind` (`product`, `platform`, `oss`).
- Copy: `COPY_RESET_MS` 1800; the address lives in `data-copy` on the hero button and on `.mail`, and again as visible text inside `.mail`.
- Entrance: `REVEAL_STEP_MS` 70 (stagger by sibling index, capped at 5 steps), observer `rootMargin` '0px 0px -8% 0px', and the selector list of revealed blocks. `REVEAL_DONE_MS` 2200: after it the script takes `.rv` and `.in` off the block, so hover and resting styles are the block's own.
- Section spy line: 35% of the viewport height (`innerHeight * 0.35`).
- Content: the name, initials `NL`, the availability pill, the four stats, five cases, four repos, four jobs, the toolbox, three posts, the quote and the footer notice are all static markup.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. Scrolling is smooth and the page scrolls on normally to the footer.
3. With `prefers-reduced-motion: reduce` (DevTools > Rendering > Emulate CSS media feature): every block is visible at once with no `.rv` class added, the availability dot does not ping, cards do not lift on hover, the route line and the uptime bars are drawn in full, and the progress line still follows the scroll. With JavaScript disabled the page still reads top to bottom in the light theme with all sections visible; the clock shows `--:--` and the heatmap grid and the uptime preview are empty.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. Item checks:
   - The page opens in the theme of the system preference; the theme button flips it, swaps the sun for the moon, and its `aria-label` ("Switch to light theme" / "Switch to dark theme") follow. The rest of the app does not change theme with it.
   - The 2px line under the nav grows from 0 to full width between the top and the bottom of the page, and the nav link of the section crossing 35% of the viewport gets `aria-current="true"`.
   - The chips filter the cases (Product 3, Platform 1, Open source 1, All 5), the pressed chip turns dark, and the live region announces "{n} projects shown" or "1 project shown".
   - Both copy controls copy `hello@noalindqvist.example` (or the address you set) and show "Copied" for 1.8 s before the label returns to "Copy email" or "Click to copy".
   - The clock shows the current time in Lisbon as HH:MM in 24-hour form and updates within 20 s of a minute change.
   - The heatmap has 371 cells in 53 columns and the caption reads 1,076 with the default seed; the Tidewatch preview has 44 bars, two of them amber; reloading gives the identical grid and bars.
   - Blocks fade and rise once as they enter the viewport, staggered inside each section; the route line draws and the uptime bars grow when their cards appear.
   - Navigating away and back leaves one clock interval, one scroll listener, exactly 371 heatmap cells and 44 bars, and a theme button that still flips on a single click.
