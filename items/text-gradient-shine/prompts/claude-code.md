# {{BRAND}} · Text Gradient Shine · Claude Code

Add a text effect in pure CSS: real text filled with a gradient that keeps flowing, with a glint of light that sweeps across it once per loop. Work through the steps in order. Do not skip the verification.

## Source files (read all three before writing anything)

- `{{FILE:text-gradient-shine/index.html}}`: markup: sample page with a three-line headline and three stat numbers using `.shine` and its variants
- `{{FILE:text-gradient-shine/text-gradient-shine.js}}`: optional: staggers the animation start and pauses every `[data-gradient-shine]` while it is off screen
- `{{FILE:text-gradient-shine/text-gradient-shine.css}}`: the effect: variables, two background layers clipped to the text, one keyframe, variants, reduced-motion and forced-colors rules, sample page

## Dependencies

None. Plain HTML, CSS and JavaScript: no packages, no CDN, no web font (the demo uses a system font stack). Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, and where components live. With no framework, keep the three files as they are and skip to step 5.
2. Create the files, adapting names and extensions to the stack:
   - `components/{{brand}}/text-gradient-shine/TextGradientShine.<ext>` from `index.html`
   - `components/{{brand}}/text-gradient-shine/text-gradient-shine.js` from `text-gradient-shine.js`
   - `components/{{brand}}/text-gradient-shine/text-gradient-shine.css` from `text-gradient-shine.css`
3. Fix what the move breaks:
   - `text-gradient-shine.js` is optional: it sets a negative `animation-delay` per element and toggles `data-paused` off screen for every `[data-gradient-shine]`. Port it as a small hook with a cleanup that disconnects the IntersectionObserver, or leave it out and keep only the CSS.
   - `text-gradient-shine.css` has three numbered parts. Port part 2 (`.shine`, the `@supports` block, `@keyframes shine-run`, `[data-paused]`, the two variants, the reduced-motion and forced-colors rules). Drop part 1 and part 3 (sample page).
   - With Tailwind or CSS-in-JS keep the keyframes and the two-layer `background` as written: both layers move through one `background-position` list, so the layer order and the sizes (300% and 200%) are coupled with the keyframes.
   - The first and the last color of `--shine-colors` must be equal or the loop shows a seam. Text that wraps should stay `display: inline` so `box-decoration-break: clone` applies to every line.
4. Apply the customizations the user asked for. If none were given, keep the defaults.
5. Mount the item where the user said. If nowhere was named, create a demo route and report its path.
6. Run the verification below and fix what fails.

## Customization points

- Colors: `--shine-colors` (#7c3aed, #ff2d87, #ff7a1a, #ffd60a, #ff2d87, #7c3aed), `--shine-solid` (#ff2d87, used when clipping to text is unsupported), `--shine-angle` (100deg).
- Glint and speed: `--shine-glint` (white at .95), `--shine-glint-width` (5%), `--shine-duration` (6s; the glint crosses during the first 45%).
- Variants `.shine--ice` and `.shine--sun` only change variables; script options `STAGGER` (0.35 s) and `ROOT_MARGIN` (80px).

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings, and no dependency was added.
2. The page scrolls smoothly over the item and scrolls on normally after it.
3. With `prefers-reduced-motion: reduce` the animation is removed: the gradient stays still and the glint stays parked off the text. In forced-colors mode the text uses `CanvasText`. Where `background-clip: text` is unsupported the text is `--shine-solid`. Off screen the element has `data-paused`.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors, including after navigating away and back twice.
6. The text can be selected and copied and stays a single real text node in the DOM.
