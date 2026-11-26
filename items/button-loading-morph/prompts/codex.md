# {{BRAND}} · Loading Morph Button · Codex task specification

Goal: Add a button that folds into a progress ring while a task runs, lands on a check or a cross and opens again, with idle, loading, success and error states driven by a promise. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:button-loading-morph/index.html}}`: four demo buttons, four frozen state samples and all styles: `.morph` variables, the rules by `data-state`, the ring and icon rules, three keyframes
- `{{FILE:button-loading-morph/button-loading-morph.js}}`: `build()`, `measure()`, `setState()`, `setProgress()`, `run(button, task)`, the shared live region and the demo task

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager, adapt to what the repository uses (a typed React component with Tailwind classes when it uses both) and record the result in the final summary. The source has no dependencies: add none.

## Deliverables

- `components/{{brand}}/button-loading-morph.tsx` from `button-loading-morph.js`: a button component with `state` and `progress` props (or an `onClick` that returns a promise), rendering the label, the ring, the check and the cross
- `components/{{brand}}/button-loading-morph.css` from `index.html`: `.morph` rules by `data-state`, ring and icon rules, `morph-spin`, `morph-pop`, `morph-shake`; keep the keyframes as real CSS

## Constraints

- The width morph needs two pixel values: `measure()` stores the natural idle width in `--idle-w`, and every other state uses `--morph-size`. Measure after mount, after the label changes and after fonts load; never while the button is busy.
- State lives in `data-state` and the CSS selects on it; `setState()` sets `aria-disabled` (not `disabled`) and `aria-busy` so focus stays on the button. In React keep one state value, ignore clicks unless it is `idle`, and clear the reset timer on unmount.
- `fakeTask`, `data-outcome`, `DEMO_TASK_MS`, `DEMO_AUTORUN_MS` and the `[data-morph-static]` samples are demo-only, as are `.states`, `.row`, `.stage` and `.intro`. Keep `.sr-only` and one `role="status"` region for all buttons.

## Customization points (apply only what the user requested)

- Colors: `--morph-color` #7c3aed, `--morph-text` #fff, `--morph-surface` #fff (loading circle), `--morph-ok` #2dd4a7, `--morph-fail` #ff3b5c, `--morph-mark` #0a0a12.
- Size and timing: `--morph-size` 60px (height and circle diameter), `--morph-ms` 420ms, `RESET_MS` 1800 (0 keeps the result on screen).
- Progress: call `report(0..1)` from the task, or add `data-indeterminate` for a spinner; spoken messages in `STATUS_TEXT`.

## Acceptance criteria (report how each was checked, as pass, fail or not measured)

1. Install, build, type-check and lint commands exit with code 0, and `package.json` lists no new dependency.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. Clicking a button shrinks it to a circle whose arc follows the task, then shows a check on success or a cross on failure, and after 1.8 seconds it returns to its exact original width.
4. With `prefers-reduced-motion: reduce` emulated, the button switches between its four shapes with no width animation, spin, pop or shake; progress and results still show.
5. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
6. The browser console has no errors in any mode.
7. After the component unmounts, no listener, timer or animation frame from the item remains.
8. During loading the button keeps focus, has `aria-busy="true"` and `aria-disabled="true"`, ignores further clicks, and the `role="status"` region receives one message per state.
