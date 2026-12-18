# Clothesline: Progress Log

One line per finished step, newest at the bottom. Use `BLOCKED` for a step that can't continue, with the reason.

Format: `YYYY-MM-DD | step | what was done | note`

| Date | Step | Done | Note |
| --- | --- | --- | --- |
| 2026-12-18 | docs | Design (FEATURES.md), plan (PLAN.md), screen size spec (RESPONSIVE.md), agent guide (AGENTS.md) | No game code yet. Next: step 0.1 |
| 2026-12-18 | 0.1 | Vite 8.4.4 + TypeScript 6.0.3 (strict) + Phaser 4.3.0 project; full-window sky-blue canvas (Scale.RESIZE); `dev`, `build`, `preview` scripts | TypeScript 6.0.3 not 7.x, see D6. Build checked; the canvas could not be viewed in a browser in the cloud session, so check `npm run dev` locally. Next: 0.2 |
| 2026-12-18 | 0.2 | Folders from AGENTS.md with a README each; aliases `@core`, `@layout`, `@platform`, `@game`, `@ui`, `@meta`, `@services`, `@config`, `@i18n` | Aliases live only in tsconfig.json; Vite reads them (D7). `tests/aliases.ts` imports each alias and `npm run build` type-checks it. Next: 0.3 |
| 2026-12-18 | 0.3 | ESLint 10 (typescript-eslint strict and stylistic type-checked) and Prettier; `lint`, `format`, `format:check` scripts | Pure-folder rule blocks phaser, window, document, storage, timers and Math.random in src/core and src/layout (D8). Checked by hand with a file importing Phaser; step 0.4 adds a lasting test. Vite's rollupOptions was deprecated; moved to rolldownOptions. Next: 0.4 |
| 2026-12-18 | 0.4 | Vitest 5.1.2 with v8 coverage (90% line threshold for src/core and src/layout); alias test and lint boundary test (10 tests) | The lint test runs the real eslint.config.js on fake files in src/core and src/layout, so the step 0.3 check now lasts. Next: 0.5 |
| 2026-12-18 | 0.8 | `balance.json`, `display.json`, `layout.json`, `features.json` with values from FEATURES and RESPONSIVE; typed loader with a small hand-written checker | Errors name the file and field, e.g. `display.json.maxRenderScale must be a number, at least 1, at most 4, got "two"`. Unknown keys are rejected. No new dependency (D10). Next: 0.9 |
| 2026-12-18 | 0.5 | Playwright 1.66.1, 16 projects from the RESPONSIVE.md matrix (size, scale, touch); smoke test checks the canvas fills the viewport, no console errors, saves a screenshot per device | Passed on all 16 in CI run 50374287856. Browsers can't be downloaded on the agent machine, so it runs in CI (D9). Also split tsconfig into app and node projects so browser code can't use Node APIs. |
| 2026-12-18 | 0.6 | All AGENTS.md scripts plus `format:check`; `ci` = typecheck, lint, format check, unit tests, levels check, build | `levels:check` is a placeholder until Phase 5. `test:e2e` runs in CI. |
| 2026-12-18 | 0.7 | GitHub Actions: checks job (`npm ci`, `npm run ci`) then browser job (cached Chromium, `npm run test:e2e`); screenshots uploaded and committed to the `ci-screenshots` branch | Green on GitHub. Artifact download is blocked from the agent machine, hence the branch (D9). |
| 2026-12-18 | 0.9 | BootScene (checks config, stores it in the registry), PreloadScene (loading bar, placeholder atlas), HomeScene ("Clothesline" from the string table and two placeholder items) | CI browser run on all 16 devices reaches Home with no console errors; screenshots look right. Phase 0 acceptance met; Phase 0 ticked. Next: Phase 1, step 1.1 |
| 2026-12-18 | 1.1 | Core data types in src/core/types.ts: Colour, ItemKind, Item, Line, LineSpec, LevelData, LineState, BasketState, GameStats, GameState | Colours and kinds are const lists so loaders can check them. Items carry pegs (1 or 2) for the balance rule; special data stays empty until Phase 6. Next: 1.2 |
| 2026-12-18 | 1.2 | Seeded random (mulberry32) in src/core/random.ts: next, int, pick, shuffle; state is one 32-bit number so it can be saved and resumed | A snapshot test pins the first values for seed 1 so a change to the generator can't silently change saved games or generated levels. Next: 1.3 |
