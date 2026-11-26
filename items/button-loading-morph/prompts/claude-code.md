# {{BRAND}} · Loading Morph Button · Claude Code

Add a button that folds into a progress ring while a task runs, lands on a check or a cross and opens again, with idle, loading, success and error states driven by a promise. Work through the steps in order. Do not skip the verification.

## Source files (read both before writing anything)

- `{{FILE:button-loading-morph/index.html}}`: four demo buttons, four frozen state samples and all styles: `.morph` variables, the rules by `data-state`, the ring and icon rules, three keyframes
- `{{FILE:button-loading-morph/button-loading-morph.js}}`: `build()`, `measure()`, `setState()`, `setProgress()`, `run(button, task)`, the shared live region and the demo task

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach (plain CSS, CSS modules, Tailwind), TypeScript or not, and where shared components live.
2. Create the files, adapting names and extensions to the stack (for example a typed React component with Tailwind classes when the project uses both):
   - `components/{{brand}}/button-loading-morph.tsx` from `button-loading-morph.js`: a button component with `state` and `progress` props (or an `onClick` that returns a promise), rendering the label, the ring, the check and the cross
   - `components/{{brand}}/button-loading-morph.css` from `index.html`: `.morph` rules by `data-state`, ring and icon rules, `morph-spin`, `morph-pop`, `morph-shake`; keep the keyframes as real CSS
3. Fix what the move breaks:
   - The width morph needs two pixel values: `measure()` stores the natural idle width in `--idle-w`, and every other state uses `--morph-size`. Measure after mount, after the label changes and after fonts load; never while the button is busy.
   - State lives in `data-state` and the CSS selects on it; `setState()` sets `aria-disabled` (not `disabled`) and `aria-busy` so focus stays on the button. In React keep one state value, ignore clicks unless it is `idle`, and clear the reset timer on unmount.
   - `fakeTask`, `data-outcome`, `DEMO_TASK_MS`, `DEMO_AUTORUN_MS` and the `[data-morph-static]` samples are demo-only, as are `.states`, `.row`, `.stage` and `.intro`. Keep `.sr-only` and one `role="status"` region for all buttons.
4. Apply the customizations the user asked for (defaults otherwise) and mount the item where the user said; if nowhere was named, create a demo route and report its path.
5. Run the verification below and fix what fails.

## Customization points

- Colors: `--morph-color` #7c3aed, `--morph-text` #fff, `--morph-surface` #fff (loading circle), `--morph-ok` #2dd4a7, `--morph-fail` #ff3b5c, `--morph-mark` #0a0a12.
- Size and timing: `--morph-size` 60px (height and circle diameter), `--morph-ms` 420ms, `RESET_MS` 1800 (0 keeps the result on screen).
- Progress: call `report(0..1)` from the task, or add `data-indeterminate` for a spinner; spoken messages in `STATUS_TEXT`.

## Verification (run the dev server; report pass or fail per line)

1. The project builds and type-checks with no new errors or warnings.
2. Clicking a button shrinks it to a circle whose arc follows the task, then shows a check on success or a cross on failure, and after 1.8 seconds it returns to its exact original width.
3. With `prefers-reduced-motion: reduce`, the button switches between its four shapes with no width animation, spin, pop or shake; progress and results still show.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. During loading the button keeps focus, has `aria-busy="true"` and `aria-disabled="true"`, ignores further clicks, and the `role="status"` region receives one message per state.
