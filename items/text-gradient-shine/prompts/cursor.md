# {{BRAND}} · Text Gradient Shine · Cursor (Agent mode)

Use Agent mode. Add a text effect in pure CSS: real text filled with a gradient that keeps flowing, with a glint of light that sweeps across it once per loop.

## Context to read first

- `{{FILE:text-gradient-shine/index.html}}`: markup: sample page with a three-line headline and three stat numbers using `.shine` and its variants
- `{{FILE:text-gradient-shine/text-gradient-shine.js}}`: optional: staggers the animation start and pauses every `[data-gradient-shine]` while it is off screen
- `{{FILE:text-gradient-shine/text-gradient-shine.css}}`: the effect: variables, two background layers clipped to the text, one keyframe, variants, reduced-motion and forced-colors rules, sample page

From this project: `package.json`, the bundler or framework config, the global stylesheet, and one existing component.

## Detect the stack before editing

State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. Dependencies: none. Plain HTML, CSS and JavaScript with a system font stack; do not install anything.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/text-gradient-shine/TextGradientShine.<ext>` | `index.html` | markup: sample page with a three-line headline and three stat numbers using `.shine` and its variants |
| `components/{{brand}}/text-gradient-shine/text-gradient-shine.js` | `text-gradient-shine.js` | optional: staggers the animation start and pauses every `[data-gradient-shine]` while it is off screen |
| `components/{{brand}}/text-gradient-shine/text-gradient-shine.css` | `text-gradient-shine.css` | the effect: variables, two background layers clipped to the text, one keyframe, variants, reduced-motion and forced-colors rules, sample page |

Do not edit other files except the page where the item is mounted.

## Rules for the port

- `text-gradient-shine.js` is optional: it sets a negative `animation-delay` per element and toggles `data-paused` off screen for every `[data-gradient-shine]`. Port it as a small hook with a cleanup that disconnects the IntersectionObserver, or leave it out and keep only the CSS.
- `text-gradient-shine.css` has three numbered parts. Port part 2 (`.shine`, the `@supports` block, `@keyframes shine-run`, `[data-paused]`, the two variants, the reduced-motion and forced-colors rules). Drop part 1 and part 3 (sample page).
- With Tailwind or CSS-in-JS keep the keyframes and the two-layer `background` as written: both layers move through one `background-position` list, so the layer order and the sizes (300% and 200%) are coupled with the keyframes.
- The first and the last color of `--shine-colors` must be equal or the loop shows a seam. Text that wraps should stay `display: inline` so `box-decoration-break: clone` applies to every line.

## Customization points

- Colors: `--shine-colors` (#7c3aed, #ff2d87, #ff7a1a, #ffd60a, #ff2d87, #7c3aed), `--shine-solid` (#ff2d87, used when clipping to text is unsupported), `--shine-angle` (100deg).
- Glint and speed: `--shine-glint` (white at .95), `--shine-glint-width` (5%), `--shine-duration` (6s; the glint crosses during the first 45%).
- Variants `.shine--ice` and `.shine--sun` only change variables; script options `STAGGER` (0.35 s) and `ROOT_MARGIN` (80px).

## Done when

- The project builds with no new errors and no dependency was added.
- The page scrolls smoothly over the item and scrolls on normally after it.
- With `prefers-reduced-motion: reduce` the animation is removed: the gradient stays still and the glint stays parked off the text. In forced-colors mode the text uses `CanvasText`. Where `background-clip: text` is unsupported the text is `--shine-solid`. Off screen the element has `data-paused`.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- The text can be selected and copied and stays a single real text node in the DOM.
