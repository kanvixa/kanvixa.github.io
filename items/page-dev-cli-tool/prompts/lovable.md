# {{BRAND}} · Developer CLI Tool Landing Page · Lovable

Paste everything below into the Lovable chat.

---

Add a new page to this Vite + React project: a dark, terminal-first landing page for a deployment CLI, with a terminal that types out a full production deploy, an ASCII progress bar that fills as the page scrolls, an animated benchmark race with tabs, a filterable plugin grid, a YAML/TOML config viewer, docs, FAQ, community, call to action and footer.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components and images live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:page-dev-cli-tool/index.html}}`: the whole page markup
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.css}}`: all the styles, colors and animations
- `{{FILE:page-dev-cli-tool/page-dev-cli-tool.js}}`: all the behavior (menu, copy buttons, scroll bar, terminal, benchmark race, plugin filter, config viewer)
- `{{FILE:page-dev-cli-tool/pt.js}}`: Portuguese translations, only if the site is bilingual

Install exactly these packages:

- No packages. Load the JetBrains Mono font from Google Fonts with weights 400, 500, 600, 700 and 800 (license OFL-1.1).

Create these files:

- `pages/{{brand}}/page-dev-cli-tool.tsx` from `index.html`: the page
- `pages/{{brand}}/page-dev-cli-tool.css` from `page-dev-cli-tool.css`: the styles
- `pages/{{brand}}/page-dev-cli-tool-behavior.ts` from `page-dev-cli-tool.js`: one function that starts everything on the page and returns a cleanup function

Rules:

- Keep the page's base styles (background, fonts, focus outline, smooth scrolling and the reduced-motion rule) inside the page, so they do not change the rest of the site.
- The script puts a `js-reveal` class on the whole document; put it on the page wrapper instead and take it off when leaving the page.
- Look up elements only inside this page, not in the whole document.
- Keep the one hidden SVG gradient called `fl-grad`; the three logos use it.
- The original never cleans up. Remove every scroll, keyboard, visibility and screen-size listener, every observer, the animation frames, the terminal timers and the copy timers when the page closes.
- Running the setup twice must not duplicate the contributor avatars or the nav meter, and must not squash the config file onto one line.
- The scroll bar measures the whole window; if the layout scrolls inside a box, measure that box instead.
- The copy buttons fall back to selecting the text when the clipboard is not available; keep that.
- The menu links (#benchmarks, #plugins and so on) must scroll within the page, not change routes.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Colors: background #0D1117, orange accent #FF7A1A, light orange #FFB067, green #3DDC97 (the orange also appears in glows and in the logo gradient, change all of them together).
- Terminal: the deploy steps in `SESSION`, the project path '~/corvane-web', the deploy time 11.4 seconds, the final URL, typing speed (34 ms per character plus up to 40 ms), and the 7 second pause before it repeats.
- Benchmark numbers in `SCENARIOS` (cold, incremental, rollback) and the race length of 4.2 seconds; the bars written in the page show the cold numbers, so update them together.
- The stages of the scroll bar (queued, resolving, building, uploading, verifying, live).
- Plugin cards and the counts on the filter chips (they must match).
- Text: [YOUR TEXT, OR "keep the placeholders"]
- Brand name: [YOUR BRAND, OR "keep Forgeline"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- Scrolling through it is smooth and the page keeps scrolling normally afterwards.
- With "reduce motion" turned on in the operating system: the terminal shows the finished deploy right away without a blinking cursor, the benchmark bars appear already full, all sections are visible without fading in, and nothing blinks or pulses; the scroll bar still follows your scrolling.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- The terminal types the deploy, finishes with "Deployed to production in 11.4s", waits a few seconds and starts again, and it pauses when you scroll away from it.
- The scroll bar reaches 100% and turns green at the bottom of the page.
- The benchmark tabs change the race, the plugin filter shows only the chosen category, clicking a note in the config section highlights its lines, and the copy buttons say "Copied".
- Leaving the page and coming back shows no doubled avatars and the config file still has all its lines.
