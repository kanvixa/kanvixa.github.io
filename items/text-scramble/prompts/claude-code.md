# {{BRAND}} · Text Scramble · Claude Code

Add a text effect: any element marked `data-scramble` decodes from random characters to its real text when it enters the screen and again on hover or focus; `data-scramble-cycle` keeps one line cycling through phrases. Work through the steps in order. Do not skip the verification.

## Source files (read all three before writing anything)

- `{{FILE:text-scramble/index.html}}`: markup: sample page with a headline, a cycling line and four hover links, all marked `data-scramble`
- `{{FILE:text-scramble/text-scramble.js}}`: options, the decode loop, screen-reader copy, IntersectionObserver trigger, hover and focus replay, phrase cycling
- `{{FILE:text-scramble/text-scramble.css}}`: two variables, the hidden-text rule and the color of scrambled characters, sample page

## Dependencies

None. Plain HTML, CSS and JavaScript: no packages, no CDN, no web font (the demo uses a system font stack). Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, and where components live. With no framework, keep the three files as they are and skip to step 5.
2. Create the files, adapting names and extensions to the stack:
   - `components/{{brand}}/text-scramble/TextScramble.<ext>` from `index.html`
   - `components/{{brand}}/text-scramble/text-scramble.js` from `text-scramble.js`
   - `components/{{brand}}/text-scramble/text-scramble.css` from `text-scramble.css`
3. Fix what the move breaks:
   - `text-scramble.js` runs once at load on every `[data-scramble]` in the document. Export `mount(el)` as a hook, directive or component and return a cleanup that cancels the animation frame, clears the cycle timeout, disconnects the IntersectionObserver and removes the `pointerenter` and `focus` listeners. The source has no teardown.
   - `text-scramble.css` has three numbered parts. Port part 2 (`--scramble-noise`, `--scramble-noise-opacity`, `.scr__sr`, `.scr__noise`); the variables sit on `:root`, move them to the component if the project scopes styles. Drop part 1 and part 3 (sample page).
   - The script replaces the content of the element by a visually hidden copy of the text plus an `aria-hidden` animated copy. Pass the text as a string; child elements inside the text are not kept, and a framework must not re-render that subtree.
   - Hover and focus are bound to the closest `a` or `button` ancestor, or to the element itself when there is none.
4. Apply the customizations the user asked for. If none were given, keep the defaults.
5. Mount the item where the user said. If nowhere was named, create a demo route and report its path.
6. Run the verification below and fix what fails.

## Customization points

- Look: `CHARSET` (capitals without M and W, digits, `#%&/<>*+=`), `DURATION` (1100 ms), `FLICKER_MS` (45); color `--scramble-noise` (#ff2d87) and `--scramble-noise-opacity` (1), both inheritable per element.
- Triggers: `THRESHOLD` (0.4), `ONCE` (true), `HOVER` (true).
- Cycling: `data-scramble-cycle="first|second|third"` on the element and `CYCLE_PAUSE` (2200 ms).

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings, and no dependency was added.
2. The page scrolls smoothly over the item and scrolls on normally after it.
3. With `prefers-reduced-motion: reduce` the final text is simply there: no frame loop, no hover replay, and a cycling element stays on its current phrase. A cycling element stops its timer while off screen and waits while the tab is hidden. With JavaScript off the plain text shows.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors, including after navigating away and back twice.
6. A screen reader reads each text once, as the final string in `.scr__sr`, never the random characters.
