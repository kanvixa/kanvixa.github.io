# {{BRAND}} · Open Smooth Scroll Story · Claude Code

A five-part scroll story on Lenis smooth scrolling: progress bar, chapter nav that tracks the section in view, parallax shapes, fade-in reveals and a live scroll-velocity meter. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:open-smooth-scroll-story/index.html}}`: skip link, progress bar, header nav, hero, three chapters, closing section, credit link
- `{{FILE:open-smooth-scroll-story/story.js}}`: Lenis setup, `paint()` (progress, meter, parallax), reveal and nav observers
- `{{FILE:open-smooth-scroll-story/story.css}}`: page layout, shapes, chapter art, reveal states

## Dependencies (exact versions)

- `lenis@1.3.29` (MIT). Imported as `lenis`, stylesheet `lenis/dist/lenis.css`; replace the two `vendor/` files.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, package manager, and whether the dependency is already installed. If it is installed at a different version, stop and ask.
2. Install `lenis@1.3.29` with the project's package manager. Do not copy the demo's `vendor/` folder.
3. Create the files, adapting names and extensions to the stack:
   - `components/{{brand}}/open-smooth-scroll-story.tsx` from `index.html, story.js`: markup and behavior (extension follows the detected stack)
   - `components/{{brand}}/open-smooth-scroll-story.css` from `story.css`: styles without the demo-page rules (extension follows the detected stack)
4. Fix what the move breaks:
   - Import `Lenis` from `lenis` and the stylesheet from `lenis/dist/lenis.css` instead of the `vendor/` files. Use one Lenis instance per page: if the project already has one, reuse it and only subscribe to its `scroll` event.
   - `story.js` adds the class `has-story` to `<html>`, and `.reveal` content is hidden only under that class. Keep the pair together. Parallax offsets use `closest('section').offsetTop`, so `.story` must stay `position: relative`.
   - This is a full page: the header and progress bar are `position: fixed` and sections use `100vh`. The source has no teardown; on unmount call `lenis.destroy()`, disconnect both observers and remove `has-story`.
5. Keep the "Built on Lenis (MIT)" link visible and add lenis 1.3.29 (MIT, https://github.com/darkroomengineering/lenis) to the project's third-party notices.
6. Apply the customizations the user asked for (none given: keep the defaults) and mount the item where the user said (nowhere named: create a demo route and report its path).
7. Run the verification below and fix what fails.

## Customization points

- Feel: `LERP` 0.085 (lower is heavier), `WHEEL_MULTIPLIER` 1, `REVEAL_THRESHOLD` 0.25, `METER_MAX` 60.
- Parallax: `data-speed` on each shape (negative moves slower than the page). Chapters: a `<section id>` plus a nav link with the same hash.
- Colors: the `:root` variables in `story.css`. Copy: headings and paragraphs in `index.html`.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. Scrolling is smooth with wheel and touch, keyboard scrolling still works, and the page ends at the closing section.
3. With `prefers-reduced-motion: reduce` Lenis stops smoothing and anchor links jump (its `respectReducedMotion` default), parallax is not applied, reveal content is visible at once and the cue arrow stops.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. The nav link of the section crossing mid-viewport has `aria-current`; the progress bar is full at the end; "Back to the top" returns with the same easing.
