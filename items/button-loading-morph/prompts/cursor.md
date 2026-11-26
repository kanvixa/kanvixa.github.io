# {{BRAND}} · Loading Morph Button · Cursor (Agent mode)

Use Agent mode. Add a button that folds into a progress ring while a task runs, lands on a check or a cross and opens again, with idle, loading, success and error states driven by a promise.

## Context to read first

- `{{FILE:button-loading-morph/index.html}}`: four demo buttons, four frozen state samples and all styles: `.morph` variables, the rules by `data-state`, the ring and icon rules, three keyframes
- `{{FILE:button-loading-morph/button-loading-morph.js}}`: `build()`, `measure()`, `setState()`, `setProgress()`, `run(button, task)`, the shared live region and the demo task

## Detect the stack before editing

Read `package.json`, the bundler or framework config, the global stylesheet and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project conventions, for example a typed React component with Tailwind classes when the project uses both. The source has no dependencies: do not install anything, and do not edit other files except the page where the item is mounted.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/button-loading-morph.tsx` | `button-loading-morph.js` | a button component with `state` and `progress` props (or an `onClick` that returns a promise), rendering the label, the ring, the check and the cross |
| `components/{{brand}}/button-loading-morph.css` | `index.html` | `.morph` rules by `data-state`, ring and icon rules, `morph-spin`, `morph-pop`, `morph-shake`; keep the keyframes as real CSS |

## Rules for the port

- The width morph needs two pixel values: `measure()` stores the natural idle width in `--idle-w`, and every other state uses `--morph-size`. Measure after mount, after the label changes and after fonts load; never while the button is busy.
- State lives in `data-state` and the CSS selects on it; `setState()` sets `aria-disabled` (not `disabled`) and `aria-busy` so focus stays on the button. In React keep one state value, ignore clicks unless it is `idle`, and clear the reset timer on unmount.
- `fakeTask`, `data-outcome`, `DEMO_TASK_MS`, `DEMO_AUTORUN_MS` and the `[data-morph-static]` samples are demo-only, as are `.states`, `.row`, `.stage` and `.intro`. Keep `.sr-only` and one `role="status"` region for all buttons.

## Customization points

- Colors: `--morph-color` #7c3aed, `--morph-text` #fff, `--morph-surface` #fff (loading circle), `--morph-ok` #2dd4a7, `--morph-fail` #ff3b5c, `--morph-mark` #0a0a12.
- Size and timing: `--morph-size` 60px (height and circle diameter), `--morph-ms` 420ms, `RESET_MS` 1800 (0 keeps the result on screen).
- Progress: call `report(0..1)` from the task, or add `data-indeterminate` for a spinner; spoken messages in `STATUS_TEXT`.

## Done when

- The project builds with no new errors.
- Clicking a button shrinks it to a circle whose arc follows the task, then shows a check on success or a cross on failure, and after 1.8 seconds it returns to its exact original width.
- With `prefers-reduced-motion: reduce`, the button switches between its four shapes with no width animation, spin, pop or shake; progress and results still show.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- During loading the button keeps focus, has `aria-busy="true"` and `aria-disabled="true"`, ignores further clicks, and the `role="status"` region receives one message per state.
