# {{BRAND}} · Text Gradient Shine · Codex task specification

## Goal

Add a text effect in pure CSS: real text filled with a gradient that keeps flowing, with a glint of light that sweeps across it once per loop. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:text-gradient-shine/index.html}}`: markup: sample page with a three-line headline and three stat numbers using `.shine` and its variants
- `{{FILE:text-gradient-shine/text-gradient-shine.js}}`: optional: staggers the animation start and pauses every `[data-gradient-shine]` while it is off screen
- `{{FILE:text-gradient-shine/text-gradient-shine.css}}`: the effect: variables, two background layers clipped to the text, one keyframe, variants, reduced-motion and forced-colors rules, sample page
- Dependencies: none. Plain HTML, CSS and JavaScript with a system font stack. Do not add any package.

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager. Adapt to what the repository uses and record the result in the final summary.

## Deliverables

- `components/{{brand}}/text-gradient-shine/TextGradientShine.<ext>` from `index.html`
- `components/{{brand}}/text-gradient-shine/text-gradient-shine.js` from `text-gradient-shine.js`
- `components/{{brand}}/text-gradient-shine/text-gradient-shine.css` from `text-gradient-shine.css`

## Constraints

- `text-gradient-shine.js` is optional: it sets a negative `animation-delay` per element and toggles `data-paused` off screen for every `[data-gradient-shine]`. Port it as a small hook with a cleanup that disconnects the IntersectionObserver, or leave it out and keep only the CSS.
- `text-gradient-shine.css` has three numbered parts. Port part 2 (`.shine`, the `@supports` block, `@keyframes shine-run`, `[data-paused]`, the two variants, the reduced-motion and forced-colors rules). Drop part 1 and part 3 (sample page).
- With Tailwind or CSS-in-JS keep the keyframes and the two-layer `background` as written: both layers move through one `background-position` list, so the layer order and the sizes (300% and 200%) are coupled with the keyframes.
- The first and the last color of `--shine-colors` must be equal or the loop shows a seam. Text that wraps should stay `display: inline` so `box-decoration-break: clone` applies to every line.

## Customization points (apply only what the user requested)

- Colors: `--shine-colors` (#7c3aed, #ff2d87, #ff7a1a, #ffd60a, #ff2d87, #7c3aed), `--shine-solid` (#ff2d87, used when clipping to text is unsupported), `--shine-angle` (100deg).
- Glint and speed: `--shine-glint` (white at .95), `--shine-glint-width` (5%), `--shine-duration` (6s; the glint crosses during the first 45%).
- Variants `.shine--ice` and `.shine--sun` only change variables; script options `STAGGER` (0.35 s) and `ROOT_MARGIN` (80px).

## Acceptance criteria

Each line states something a command or an observation can confirm. Report how each was checked.

1. Install, build, type-check and lint commands exit with code 0, the dependency manifest is unchanged, the deliverables exist at the listed paths and no unrelated file was modified.
2. With `prefers-reduced-motion: reduce` the animation is removed: the gradient stays still and the glint stays parked off the text. In forced-colors mode the text uses `CanvasText`. Where `background-clip: text` is unsupported the text is `--shine-solid`. Off screen the element has `data-paused`.
3. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
4. The browser console has no errors in any mode.
5. After teardown, no listener, observer, timer or animation frame from the item remains.
6. The text can be selected and copied and stays a single real text node in the DOM.

## Final summary must include

Detected stack, files created, customizations applied, each criterion with pass, fail or not measured.
