# {{BRAND}} · Text Scramble · Codex task specification

## Goal

Add a text effect: any element marked `data-scramble` decodes from random characters to its real text when it enters the screen and again on hover or focus; `data-scramble-cycle` keeps one line cycling through phrases. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:text-scramble/index.html}}`: markup: sample page with a headline, a cycling line and four hover links, all marked `data-scramble`
- `{{FILE:text-scramble/text-scramble.js}}`: options, the decode loop, screen-reader copy, IntersectionObserver trigger, hover and focus replay, phrase cycling
- `{{FILE:text-scramble/text-scramble.css}}`: two variables, the hidden-text rule and the color of scrambled characters, sample page
- Dependencies: none. Plain HTML, CSS and JavaScript with a system font stack. Do not add any package.

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager. Adapt to what the repository uses and record the result in the final summary.

## Deliverables

- `components/{{brand}}/text-scramble/TextScramble.<ext>` from `index.html`
- `components/{{brand}}/text-scramble/text-scramble.js` from `text-scramble.js`
- `components/{{brand}}/text-scramble/text-scramble.css` from `text-scramble.css`

## Constraints

- `text-scramble.js` runs once at load on every `[data-scramble]` in the document. Export `mount(el)` as a hook, directive or component and return a cleanup that cancels the animation frame, clears the cycle timeout, disconnects the IntersectionObserver and removes the `pointerenter` and `focus` listeners. The source has no teardown.
- `text-scramble.css` has three numbered parts. Port part 2 (`--scramble-noise`, `--scramble-noise-opacity`, `.scr__sr`, `.scr__noise`); the variables sit on `:root`, move them to the component if the project scopes styles. Drop part 1 and part 3 (sample page).
- The script replaces the content of the element by a visually hidden copy of the text plus an `aria-hidden` animated copy. Pass the text as a string; child elements inside the text are not kept, and a framework must not re-render that subtree.
- Hover and focus are bound to the closest `a` or `button` ancestor, or to the element itself when there is none.

## Customization points (apply only what the user requested)

- Look: `CHARSET` (capitals without M and W, digits, `#%&/<>*+=`), `DURATION` (1100 ms), `FLICKER_MS` (45); color `--scramble-noise` (#ff2d87) and `--scramble-noise-opacity` (1), both inheritable per element.
- Triggers: `THRESHOLD` (0.4), `ONCE` (true), `HOVER` (true).
- Cycling: `data-scramble-cycle="first|second|third"` on the element and `CYCLE_PAUSE` (2200 ms).

## Acceptance criteria

Each line states something a command or an observation can confirm. Report how each was checked.

1. Install, build, type-check and lint commands exit with code 0, the dependency manifest is unchanged, the deliverables exist at the listed paths and no unrelated file was modified.
2. With `prefers-reduced-motion: reduce` the final text is simply there: no frame loop, no hover replay, and a cycling element stays on its current phrase. A cycling element stops its timer while off screen and waits while the tab is hidden. With JavaScript off the plain text shows.
3. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
4. The browser console has no errors in any mode.
5. After teardown, no listener, observer, timer or animation frame from the item remains.
6. A screen reader reads each text once, as the final string in `.scr__sr`, never the random characters.

## Final summary must include

Detected stack, files created, customizations applied, each criterion with pass, fail or not measured.
