# {{BRAND}} · Loading Morph Button · Lovable

Paste everything below into the Lovable chat.

---

Add a new component to this Vite + React project. Add a button that folds into a progress ring while a task runs, lands on a check or a cross and opens again, with idle, loading, success and error states driven by a promise.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there, for example by turning the source into a React component styled with Tailwind. Do not install any package: the source has no dependencies and uses the system font.

Use this source code as the reference. Port it; do not redesign or simplify it.
- `{{FILE:button-loading-morph/index.html}}`: four demo buttons, four frozen state samples and all styles: `.morph` variables, the rules by `data-state`, the ring and icon rules, three keyframes
- `{{FILE:button-loading-morph/button-loading-morph.js}}`: `build()`, `measure()`, `setState()`, `setProgress()`, `run(button, task)`, the shared live region and the demo task

Create these files:

- `components/{{brand}}/button-loading-morph.tsx` from `button-loading-morph.js`: a button component with `state` and `progress` props (or an `onClick` that returns a promise), rendering the label, the ring, the check and the cross
- `components/{{brand}}/button-loading-morph.css` from `index.html`: `.morph` rules by `data-state`, ring and icon rules, `morph-spin`, `morph-pop`, `morph-shake`; keep the keyframes as real CSS

Rules:

- The width morph needs two pixel values: `measure()` stores the natural idle width in `--idle-w`, and every other state uses `--morph-size`. Measure after mount, after the label changes and after fonts load; never while the button is busy.
- State lives in `data-state` and the CSS selects on it; `setState()` sets `aria-disabled` (not `disabled`) and `aria-busy` so focus stays on the button. In React keep one state value, ignore clicks unless it is `idle`, and clear the reset timer on unmount.
- `fakeTask`, `data-outcome`, `DEMO_TASK_MS`, `DEMO_AUTORUN_MS` and the `[data-morph-static]` samples are demo-only, as are `.states`, `.row`, `.stage` and `.intro`. Keep `.sr-only` and one `role="status"` region for all buttons.
- Set up listeners, timers and animation frames inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Colors: `--morph-color` #7c3aed, `--morph-text` #fff, `--morph-surface` #fff (loading circle), `--morph-ok` #2dd4a7, `--morph-fail` #ff3b5c, `--morph-mark` #0a0a12.
- Size and timing: `--morph-size` 60px (height and circle diameter), `--morph-ms` 420ms, `RESET_MS` 1800 (0 keeps the result on screen).
- Progress: call `report(0..1)` from the task, or add `data-indeterminate` for a spinner; spoken messages in `STATUS_TEXT`.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE]. It is done when:

- Clicking a button shrinks it to a circle whose arc follows the task, then shows a check on success or a cross on failure, and after 1.8 seconds it returns to its exact original width.
- With "reduce motion" turned on in the operating system: the button switches between its four shapes with no width animation, spin, pop or shake; progress and results still show.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- During loading the button keeps focus, has `aria-busy="true"` and `aria-disabled="true"`, ignores further clicks, and the `role="status"` region receives one message per state.
