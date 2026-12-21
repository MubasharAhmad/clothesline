# AGENTS.md: How to work on Clothesline

This file is for AI coding agents (Claude Code, Codex, Cursor and others) and for people working with them. Read it fully before every session.

## 1. What this project is

Clothesline is a casual 2D sort puzzle about laundry day. The player taps clothes from a layered pile to clip them onto washing lines of the same colour; items with no line wait in a 5-slot basket; a full basket loses the level. It is built first as an HTML5 game with **Phaser 4 + TypeScript + Vite**, and later wrapped as an Android and iOS app with **Capacitor**.

## 2. Documents (read in this order)

| File | Use it for |
| --- | --- |
| `AGENTS.md` (this file) | How to work, rules, commands |
| `docs/PLAN.md` | What to build next: phases and numbered steps with checks |
| `docs/RESPONSIVE.md` | Screen size rules every screen must follow |
| `docs/FEATURES.md` | What the game is: rules, numbers, screens. Source of truth for design |
| `docs/DECISIONS.md` | Technical and product choices already made, and why |
| `docs/PROGRESS.md` | One line per finished step |

If documents disagree: FEATURES.md wins on design, RESPONSIVE.md wins on layout, DECISIONS.md wins on technical choices. Fix the other document in the same commit.

## 3. The working loop (every session)

1. Read `AGENTS.md`, then find the **first unticked step** in `docs/PLAN.md` whose phase dependencies are done. Do **only that step** (or the step you were asked to do).
2. Read the FEATURES.md sections the phase lists, and RESPONSIVE.md if the step touches anything on screen.
3. Check `docs/DECISIONS.md` for choices that affect the step.
4. Plan briefly, then implement. Keep changes inside the files the step names where possible.
5. Write or update tests. Run `npm run ci` (and `npm run test:e2e` if anything on screen changed). Everything must pass.
6. Tick the step in `docs/PLAN.md` (`- [ ]` → `- [x]`) and add a line to `docs/PROGRESS.md`:
   `2027-01-05 | 3.4 | Lines view with 2-4 lines and preview | <short note on anything surprising>`
7. Commit with the message `P<step>: <what changed>`, for example `P3.4: lines view with queue preview`.
8. Stop and report: what was done, test results, anything left open.

Do **one step per session**. Do not start the next step in the same session unless asked. Tick a whole phase in the checklist only when all its steps and its acceptance checks pass.

If a step is too big, split it into `3.4a`, `3.4b` in PLAN.md first, commit that change, then do `3.4a`.

If you are blocked (a decision is needed, a dependency is broken, a test can't pass for a reason outside the step), stop, write the problem in `docs/PROGRESS.md` with `BLOCKED`, and report it. Do not work around it silently.

## 4. Stack

| Part | Choice |
| --- | --- |
| Engine | Phaser 4 (latest stable at project start; 4.3.0 on 2026-12-18) |
| Language | TypeScript, strict mode |
| Build | Vite |
| Unit tests | Vitest |
| Browser and screenshot tests | Playwright, one project per RESPONSIVE.md device |
| Lint and format | ESLint (typescript-eslint) and Prettier |
| CI | GitHub Actions |
| Mobile (later) | Capacitor (latest major; 9.x on 2026-12-18) |
| Node | Current LTS |

Pin exact versions in `package.json` once Phase 0 installs them. Do not add a new dependency without a line in `docs/DECISIONS.md` saying why. Prefer small, well-maintained packages.

## 5. Commands

These exist from Phase 0 on:

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the build |
| `npm test` / `npm run test:watch` | Unit tests |
| `npm run test:e2e` | Playwright tests across the device matrix |
| `npm run lint` / `npm run typecheck` / `npm run format` | Code checks |
| `npm run levels:check [-- --write] [folder]` | Validate, solve and size-check every level file and verify its metrics block (fails on any bad one); `--write` refreshes the metrics |
| `npm run art:placeholder` | Remake the placeholder atlas (step 3.1) |
| `npm run audio:placeholder` | Remake the placeholder sound sprite (step 4.8) |
| `npm run levels:gen -- --preset hard --count 10` | Generate levels into `generated/` for review (presets in `tools/difficulty-presets.json`) |
| `npm run ci` | Typecheck, lint, unit tests, levels check, build |

Useful URL flags in dev: `?level=<id>`, `?home` (open Home even on a first launch or with a level to resume, D38), `?debug=layout`, `?insets=t,r,b,l`, `?scale=2` (see RESPONSIVE.md section 8), `?motion=reduced` (D16), `?largetext`, `?lefthanded`. Tool pages: `/tools/preview/` (level preview, D22) and `/tools/ui-gallery/` (every UI component, D37). The save (Phase 9, D40 and D41) lives in the browser's localStorage under `clothesline.*` keys (IndexedDB database `clothesline` for large saves); start fresh with Settings → Delete my data, or clear site data in the browser's developer tools.

## 6. Folder structure

```
src/
  core/        Pure game rules. No Phaser, no window, no document. Fully unit tested.
    pieces/      Special piece rules (one file per piece)
    boosters/    Booster commands
  layout/      Pure layout engine (computeLayout, board fitting). No Phaser.
  platform/    Display, viewport, safe area, performance, web vs native detection
  game/        Phaser layer
    scenes/      Boot, Preload, Home, Level, Settings, Shop, ...
    popups/      Level start, pause, win, continue, fail, ...
    views/       Item, pile, lines, basket, booster bar, background, pieces/
    fx/          Tweens, particles, sound hooks
    input/       Tap and keyboard input
    flow/        Screen manager, popup queue
    assets/      Loader, fonts
    debug/       Layout overlay, layout report
  ui/          Reusable UI components (take a rectangle, lay out inside it)
  meta/        Economy, lives, boosters inventory, missions, daily, worlds, events, save model (save/)
  services/    Interfaces + implementations: save, audio, analytics, ads, purchases, remote config, clock, share, haptics
  config/      JSON balance values, prices, timers, layout thresholds, worlds
  i18n/        String tables per language
levels/        Level JSON files (dev/, worldNN/, daily/, test/) and schema
tools/         CLIs and tool pages: generator, solver check, preview, UI gallery, sims
tests/         Unit tests (mirror src/ paths)
e2e/           Playwright tests
assets/        Source art and audio (src/), packed output, CREDITS.md
docs/          Design, plan, decisions, progress
```

## 7. Architecture rules

1. **`src/core` and `src/layout` are pure TypeScript.** No Phaser, DOM, timers or storage. Lint enforces it. This keeps rules testable and reusable for the mobile build.
2. **The core emits events; views listen and animate.** The core never waits for an animation. Views never change game state directly; they send commands.
3. **Every move is a command object** that can undo itself. Game state is plain data that can be saved at any time.
4. **All randomness uses the seeded PRNG** from `src/core/random.ts`. Never `Math.random()` in core, tools or levels.
5. **No magic numbers.** Prices, rewards, timers, sizes, thresholds and ad pacing come from `src/config/*.json` or remote config.
6. **Services sit behind interfaces** in `src/services/<name>/` with a web implementation, a test fake, and later a native implementation. Game code asks the service registry, never imports an SDK directly.
7. **Special pieces plug in** through the piece interface (`src/core/pieces/index.ts`); do not add piece-specific branches to `game.ts`.
8. **Text comes from string tables** (`src/i18n/`). No user-facing text in code or images.

## 8. Screen size rules (short version of RESPONSIVE.md)

- Never hard-code a screen size or position. Every scene, popup and UI component gets rectangles from `computeLayout()` and implements `onLayout(spec)`.
- Layout is in **CSS px**. The camera handles device pixel ratio. Do not multiply by `devicePixelRatio` in game code.
- Interactive things stay inside the **safe area**; backgrounds fill the full screen.
- Buttons at least **44 × 44 CSS px**; pile item hit areas at least **40 × 40**.
- Support all three layout modes: **portrait**, **landscape-frame**, **landscape-compact**.
- A resize or rotation must never restart a level or change game state.
- Before ticking any step that changes the screen: run the Playwright matrix and look at the result with `?debug=layout` in all three modes.

## 9. Coding conventions

- TypeScript strict; no `any` (use `unknown` and narrow). No non-null `!` unless a comment says why it is safe.
- Named exports only. One main class or function per file; keep files under about 300 lines.
- File names: `PascalCase.ts` for classes and Phaser scenes or views, `camelCase.ts` for functions and modules. Tests: `<name>.test.ts`; Playwright: `<name>.spec.ts`.
- Types and interfaces in `PascalCase`, functions and variables in `camelCase`, constants from config in `camelCase` objects (not `SCREAMING_CASE`).
- Short comments that say **why**, not what. Public functions in `core` get a one-line doc comment.
- Phaser objects are created and destroyed by their view; clean up listeners and tweens on scene shutdown. Use object pools for anything created often (items, particles, coins).
- No `console.log` left in committed code (use the debug logger in `src/platform/log.ts` once it exists).
- Async code uses `async`/`await`; handle errors at service boundaries.

## 10. Testing rules

- Every core rule, special piece and booster has unit tests, including undo. Target at least 90% line coverage in `src/core` and `src/layout`.
- Every level must pass `npm run levels:check` (valid, solvable, readable at the smallest viewport).
- Screen changes keep the Playwright device matrix green. Update screenshot baselines only on purpose, and say why in the commit message.
- Never skip, disable or delete a failing test to make a step pass. Fix the cause or report it as blocked.
- Tests must be deterministic: fixed seeds, fake clock, no real network.

## 11. Git

- Work on `main` unless told otherwise; one commit per finished step (`P<step>: ...`). Small follow-up fixes may be separate commits with the same prefix.
- Do not rewrite pushed history. Do not commit `node_modules`, build output, secrets or API keys. Keys for services go in environment variables, with an `.env.example` listing the names only.
- If CI fails after a push, fixing it is the next job.

## 12. Things agents must not do

- Change game design (rules, numbers, features) without updating `docs/FEATURES.md` in the same commit and noting it in the report.
- Add paid services, store accounts, ad accounts or anything that costs money or signs agreements. Those are Mubashar's decisions (see "Decisions needed" in PLAN.md).
- Fill in store forms, privacy declarations or legal text as final. Prepare drafts for Mubashar to review.
- Present bot opponents as real players, add paid random boxes or dark patterns (FEATURES 15.6).
- Mark a step done when its checks do not pass.

## 13. Definition of done (every step)

- The step's **Done when** checks pass.
- `npm run ci` passes; `npm run test:e2e` passes if anything on screen changed.
- No new lint warnings; no `TODO` left without a matching note in PROGRESS.md.
- The step is ticked in PLAN.md, a line is added to PROGRESS.md, and the commit is pushed.
