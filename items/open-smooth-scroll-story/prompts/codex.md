# {{BRAND}} · Open Smooth Scroll Story · Codex task specification

## Goal

Add this page section to the repository. A five-part scroll story on Lenis smooth scrolling: progress bar, chapter nav that tracks the section in view, parallax shapes, fade-in reveals and a live scroll-velocity meter. Port the provided source; do not redesign it.

Step 0, detect the stack: read `package.json`, the build config and one existing component; determine framework, CSS approach, TypeScript or JavaScript and package manager; adapt to them and record the result in the final summary.

## Inputs

- `{{FILE:open-smooth-scroll-story/index.html}}`: skip link, progress bar, header nav, hero, three chapters, closing section, credit link
- `{{FILE:open-smooth-scroll-story/story.js}}`: Lenis setup, `paint()` (progress, meter, parallax), reveal and nav observers
- `{{FILE:open-smooth-scroll-story/story.css}}`: page layout, shapes, chapter art, reveal states

## Dependencies

- `lenis` 1.3.29, MIT. Imported as `lenis`, stylesheet `lenis/dist/lenis.css`; replace the two `vendor/` files. Install it with the repository's package manager. If it already exists at another version, do not change it; report the conflict and stop.

## Deliverables

- `components/{{brand}}/open-smooth-scroll-story.tsx` from `index.html, story.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-smooth-scroll-story.css` from `story.css`: styles without the demo-page rules (extension follows the detected stack)

## Constraints

- Import `Lenis` from `lenis` and the stylesheet from `lenis/dist/lenis.css` instead of the `vendor/` files. Use one Lenis instance per page: if the project already has one, reuse it and only subscribe to its `scroll` event.
- `story.js` adds the class `has-story` to `<html>`, and `.reveal` content is hidden only under that class. Keep the pair together. Parallax offsets use `closest('section').offsetTop`, so `.story` must stay `position: relative`.
- This is a full page: the header and progress bar are `position: fixed` and sections use `100vh`. The source has no teardown; on unmount call `lenis.destroy()`, disconnect both observers and remove `has-story`.
- Keep the "Built on Lenis (MIT)" link visible and add lenis 1.3.29 (MIT, https://github.com/darkroomengineering/lenis) to the project's third-party notices. Do not add other dependencies and do not copy the demo's `vendor/` folder.

## Customization points (apply only what the user requested)

- Feel: `LERP` 0.085 (lower is heavier), `WHEEL_MULTIPLIER` 1, `REVEAL_THRESHOLD` 0.25, `METER_MAX` 60.
- Parallax: `data-speed` on each shape (negative moves slower than the page). Chapters: a `<section id>` plus a nav link with the same hash.
- Colors: the `:root` variables in `story.css`. Copy: headings and paragraphs in `index.html`.

## Acceptance criteria (report how each was checked: pass, fail or not measured)

1. Install, build, type-check and lint commands exit with code 0, and `package.json` lists `lenis` at exactly 1.3.29.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. With `prefers-reduced-motion: reduce` Lenis stops smoothing and anchor links jump (its `respectReducedMotion` default), parallax is not applied, reveal content is visible at once and the cue arrow stops.
4. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
5. The browser console has no errors in any mode, and after teardown no listener, timer, observer or animation frame from the item remains.
6. Scrolling is smooth with wheel and touch, keyboard scrolling still works, and the page ends at the closing section.
7. The nav link of the section crossing mid-viewport has `aria-current`; the progress bar is full at the end; "Back to the top" returns with the same easing; the credit link "Built on Lenis (MIT)" is in the rendered output.
