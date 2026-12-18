# Clothesline: Development Plan

Version: v1 (2026-12-18)
Builds: the complete game described in [FEATURES.md](FEATURES.md), first as an HTML5 game with Phaser, then as an Android and iOS app.
Read first: [AGENTS.md](../AGENTS.md) (how to work), [RESPONSIVE.md](RESPONSIVE.md) (screen size rules), [DECISIONS.md](DECISIONS.md) (choices already made).

---

## How to use this plan

- The plan has **25 phases**. Each phase has a goal, what it depends on, numbered steps, and acceptance checks.
- **One step = one agent session.** A step is small enough to finish, test and commit in one sitting. If a step turns out bigger, split it into `4.3a`, `4.3b` in this file before starting.
- Work **in order**. Take the first unticked step whose phase dependencies are all done. Phases 1 and 2 do not depend on each other and may be done in either order.
- When a step is finished: all tests pass, tick its box here (`- [x]`), and add one line to [PROGRESS.md](PROGRESS.md). Tick a phase in the checklist below only when every step and every acceptance check in it passes.
- Each step names the **files** it mainly touches and **Done when**: the checks that prove it works. A step is not done until those checks pass.
- Every step that adds or changes anything on screen must keep the [RESPONSIVE.md](RESPONSIVE.md) checks passing for the whole device matrix.
- Numbers (prices, timers, rewards) come from `src/config/*.json` or remote config, never from code.
- If a step needs a design change, update `FEATURES.md` first, then the code. If it needs a technical choice, add an entry to `DECISIONS.md`.

Release tags from FEATURES.md are used here too: **[Launch]**, **[Live]**, **[Mobile]**.

---

## Decisions needed from Mubashar

These do not block the early phases. Each one is needed by the phase shown. Record the answer in `DECISIONS.md`.

| # | Question | Needed by | Suggested default |
| --- | --- | --- | --- |
| Q1 | Web release target: a game portal (Poki, CrazyGames and similar), a self-hosted site, or both? | Phase 17 | Self-hosted first for testing, then one portal |
| Q2 | Backend for remote config, analytics, cloud save and events | Phase 17 | Firebase (works on web and in Capacitor) |
| Q3 | Laundry Race opponents: real players (needs a server) or clearly labelled practice bots? | Phase 18 | Real players through the backend; never present bots as real people |
| Q4 | Does the game target children under 13? | Phase 17 | No (general audience, 13+), with child-safe ad settings anyway |
| Q5 | Who makes the final art and audio (hire, buy packs, AI-assisted)? | Phase 15 | Placeholder art until Phase 15 |
| Q6 | Mobile route after the web test: wrap with Capacitor (Option A) or rebuild natively (Option B)? | Phase 20 | Option A unless the performance gate fails |
| Q7 | App store accounts (Google Play, Apple) and the publisher name | Phase 22 | Mubashar's own accounts |
| Q8 | Final game name after the store and domain search (FEATURES 28) | Phase 19 | Clothesline |

---

## Progress checklist

- [x] Phase 0: Project setup and tooling
- [ ] Phase 1: Core rules engine (no graphics)
- [ ] Phase 2: Responsive display foundation
- [ ] Phase 3: First playable level
- [ ] Phase 4: Game feel and sound basics
- [ ] Phase 5: Level tools: solver, generator, preview
- [ ] Phase 6: Special pieces, part 1
- [ ] Phase 7: Special pieces, part 2
- [ ] Phase 8: UI kit and screen flow
- [ ] Phase 9: Save system and settings
- [ ] Phase 10: Economy, lives and boosters
- [ ] Phase 11: First-time experience (levels 1 to 10)
- [ ] Phase 12: Worlds, scene restore and player level
- [ ] Phase 13: Daily reward, daily challenge, missions and streaks
- [ ] Phase 14: Level production (300 levels, 10 worlds)
- [ ] Phase 15: Final art, audio and asset pipeline
- [ ] Phase 16: Accessibility and localization
- [ ] Phase 17: Services: remote config, analytics, consent, ads, shop
- [ ] Phase 18: Launch events and sharing
- [ ] Phase 19: Web release
- [ ] Phase 20: Mobile port with Capacitor
- [ ] Phase 21: Mobile services: ads, purchases, cloud save, notifications
- [ ] Phase 22: Store release
- [ ] Phase 23: Live features, part 1 (season, tournaments, album, cosmetics)
- [ ] Phase 24: Live features, part 2 (social, new pieces, content pipeline)

Launch on web = Phases 0 to 19. Launch on mobile = Phases 20 to 22. Phases 23 and 24 are post-launch updates.

---

## Phase 0: Project setup and tooling

**Goal:** an empty but complete project: it builds, runs a blank Phaser scene, runs tests, lints, and CI checks every push.
**Depends on:** nothing.
**FEATURES:** 25.1, 25.2, 25.10.

- [x] **0.1 Create the Vite + TypeScript + Phaser project.** Use the latest stable Phaser 4 release (4.3.0 on 2026-12-18), Vite, and the newest TypeScript that the lint tools support. Strict mode on (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). Files: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`. Done when: `npm run dev` shows a coloured full-window canvas; `npm run build` makes `dist/` with no errors.
- [x] **0.2 Folder structure.** Create the folders from AGENTS.md (`src/core`, `src/game`, `src/layout`, `src/platform`, `src/ui`, `src/meta`, `src/services`, `src/config`, `src/i18n`, `levels`, `tools`, `tests`, `e2e`, `assets`) each with a short `README.md` saying what belongs there. Add path aliases (`@core/*`, `@game/*` and so on) in `tsconfig.json` and Vite. Done when: an import through each alias compiles.
- [x] **0.3 Lint and format.** ESLint (typescript-eslint, strict type-checked rules) and Prettier. Add an import rule that **forbids** `phaser`, `window` and `document` inside `src/core` and `src/layout`. Done when: `npm run lint` passes; a test file that imports Phaser in `src/core` fails lint.
- [x] **0.4 Unit tests.** Vitest with coverage. One sample test. Done when: `npm test` passes and prints coverage.
- [x] **0.5 Browser tests.** Playwright with one project per entry in the RESPONSIVE.md device matrix (size, device scale factor, touch on for phones and tablets). One smoke test that loads the page and checks the canvas fills the viewport. Done when: `npm run test:e2e` passes on all matrix projects.
- [x] **0.6 Scripts.** Add `dev`, `build`, `preview`, `test`, `test:watch`, `test:e2e`, `lint`, `typecheck`, `format`, `levels:check` (placeholder that exits 0), `ci` (typecheck + lint + test + build). Done when: each script runs.
- [x] **0.7 CI.** GitHub Actions workflow running `npm ci` and `npm run ci` on every push and pull request, then Playwright tests. Cache npm and Playwright browsers. Done when: a pushed commit shows a green check on GitHub.
- [x] **0.8 Config loading.** `src/config/` with `balance.json`, `display.json`, `layout.json`, `features.json` (feature switches) and a typed loader with schema checks (zod or a small hand validator; record the choice). Done when: a unit test loads every config file and a broken file fails with a clear message.
- [x] **0.9 Boot and Preload scenes.** `BootScene` (reads config, starts Preload) and `PreloadScene` (loading bar, loads a placeholder atlas) then an empty `HomeScene` with the text "Clothesline". Done when: the flow runs in the browser with no console errors.

**Acceptance:** fresh clone → `npm ci && npm run ci && npm run test:e2e` passes; CI is green; lint blocks Phaser imports in `src/core`.

---

## Phase 1: Core rules engine (no graphics)

**Goal:** the whole basic game (pile, lines, queue, basket, win, lose, stars, undo) works as pure TypeScript with full tests. No Phaser.
**Depends on:** Phase 0.
**FEATURES:** 4, 5.1, 6, 7.1, 25.2.

- [x] **1.1 Data types.** `Colour`, `ItemKind`, `Item` (id, kind, colour, position and size in board units, layer, faceDown, special data), `Line` (id, colour, pegs, filled), `LevelData`, `GameState`. Files: `src/core/types.ts`. Done when: types compile and are documented with short comments.
- [x] **1.2 Seeded random.** A small seeded PRNG (for example mulberry32) used everywhere randomness is needed. Files: `src/core/random.ts`. Done when: same seed gives the same sequence in tests.
- [x] **1.3 Level schema and loader.** JSON schema for a level (FEATURES 7.1) with a version number. `loadLevel(json)` validates and returns `LevelData`, with clear errors. Includes the balance rule (items per colour, counting 2-peg pieces as 2, equal the total pegs of that colour's lines). Files: `src/core/level.ts`, `levels/schema.json`, `levels/test/*.json`. Done when: valid sample levels load; tests cover each kind of invalid file.
- [x] **1.4 Pile and cover checks.** `isCovered(item)` using layers and rectangle overlap in board units; `tappableItems(state)`. Files: `src/core/board.ts`. Done when: tests cover single cover, multiple covers, uncovering several items at once.
- [x] **1.5 Lines and queue.** Active lines (2 to 4), pegs, queue, `nextLinesPreview(2)`, drying when full, sliding in the next queued line, no replacement when the queue is empty. Files: `src/core/lines.ts`. Done when: tests cover fill, dry, replace, empty queue, preview.
- [x] **1.6 Basket.** Slots (default 5, configurable), add, auto-move of matching items to a line when it gains free pegs (oldest first), "warning" flag at 4 of 5. Files: `src/core/basket.ts`. Done when: tests cover auto-move order, warning, overflow.
- [ ] **1.7 Move commands.** `TapItemCommand` applies FEATURES 4.4 in order (line, then basket) and returns a list of domain events. Each command stores what it needs to undo itself. Files: `src/core/commands.ts`. Done when: tests cover every branch.
- [ ] **1.8 Game controller and events.** `Game` class: holds state, applies commands, emits typed events (`itemMoved`, `itemToBasket`, `basketAutoMove`, `lineDried`, `lineArrived`, `itemRevealed`, `basketWarning`, `levelWon`, `levelLost`). The core never waits for animations. Files: `src/core/game.ts`, `src/core/events.ts`. Done when: a scripted test plays a full level to a win and another to a loss, checking the event list.
- [ ] **1.9 Win, lose, stars and stats.** Win and lose rules (FEATURES 4.6), stars (6.3), stats tracked per level (moves, basket peak, continues used, time). Files: `src/core/rules.ts`. Done when: tests cover 1, 2 and 3 star outcomes.
- [ ] **1.10 Undo and continue.** Undo of the last move (not across a dried line). Continue = +2 basket slots and undo of the overflowing move. Files: `src/core/commands.ts`, `src/core/game.ts`. Done when: tests cover undo limits and continue.
- [ ] **1.11 Save and load state.** `serialize(state)` and `deserialize(json)` with a version number; a level can be saved mid-play and resumed exactly. Files: `src/core/serialize.ts`. Done when: round-trip tests pass for states taken at random points of scripted games.
- [ ] **1.12 Replay.** A move log that can replay a level from its seed and moves. Files: `src/core/replay.ts`. Done when: replaying a recorded game reproduces the same final state.

**Acceptance:** `src/core` coverage at least 90% lines; no imports outside `src/core`; two hand-made test levels can be won from a test script.

---

## Phase 2: Responsive display foundation

**Goal:** the screen-size system from [RESPONSIVE.md](RESPONSIVE.md) works for every device in the matrix, before any real gameplay screen is built.
**Depends on:** Phase 0.
**FEATURES:** 16.3, 20 (left-handed, large text), RESPONSIVE.md.

- [ ] **2.1 Scale setup spike.** Try the preferred approach (canvas sized to CSS size × render scale, camera zoom = render scale, game objects in CSS px) against Phaser's built-in scale modes. Check sharpness at density 1, 2 and 3, and correct pointer coordinates. Record the chosen setup in `DECISIONS.md`. Files: `src/platform/display.ts`, `DECISIONS.md`. Done when: a test scene draws a 1 CSS px grid that is sharp at every density, and a tap lands exactly on a marked point on three matrix sizes.
- [ ] **2.2 Page setup.** Viewport meta with `viewport-fit=cover`, `100dvh`, `overscroll-behavior: none`, `touch-action: none` on the canvas, world background colour on the page, no text selection or context menu on the canvas. Files: `index.html`, `src/styles.css`. Done when: on a phone emulation, scrolling, pinch and double-tap do nothing on the canvas.
- [ ] **2.3 Safe area probe.** Read `env(safe-area-inset-*)` through a hidden element; `?insets=` override for testing. Files: `src/platform/safeArea.ts`. Done when: unit tests with a mocked probe pass; the override changes the reported insets.
- [ ] **2.4 Viewport watcher.** One service that listens to resize, orientation change, `visualViewport`, fullscreen change and pixel-ratio change, debounces about 100 ms, and emits one `viewportChanged` event with size, insets and render scale. Files: `src/platform/viewport.ts`. Done when: Playwright resizes the page and the event fires once per resize with the right values.
- [ ] **2.5 Layout engine.** Pure `computeLayout()` (RESPONSIVE.md section 4) with the three modes, thresholds from `layout.json`, gameplay regions (4.1), safe margin, left-handed mirroring, large text factor. Files: `src/layout/computeLayout.ts`, `src/layout/types.ts`, `src/config/layout.json`. Done when: unit tests for every matrix entry check the mode, no overlaps, all interactive regions inside the safe area, and buttons at least 44 × 44.
- [ ] **2.6 Board fitting helpers.** Convert board units to CSS px for a region (keep aspect, centre), minimum hit size padding to 40 px, line and peg spacing for a given width. Files: `src/layout/boardFit.ts`. Done when: unit tests at 320 × 480 and 3840 × 2160 pass.
- [ ] **2.7 Layout-aware scene base.** A base class for scenes with `onLayout(spec)` that is called on start and on every `viewportChanged`; camera and canvas resize handled in one place. Files: `src/game/scenes/BaseScene.ts`. Done when: a demo scene with boxes for every region re-lays out live on resize with no restart.
- [ ] **2.8 Background "cover" drawing.** A background view that fills the whole viewport (behind notches), crops at the edges and keeps a central "keep" box visible. Files: `src/game/views/BackgroundView.ts`. Done when: screenshots on the ultrawide and the folded foldable show no empty bars.
- [ ] **2.9 Too-small screen panel.** Below 320 × 480, pause and show "Please make the window a little bigger"; resume when it grows. Files: `src/game/scenes/BaseScene.ts`, `src/ui/TooSmallPanel.ts`. Done when: Playwright shrinks to 300 × 400 and back and the panel appears and goes.
- [ ] **2.10 Debug overlay.** `?debug=layout` shows regions, safe area, hit areas, mode, size and render scale; `?scale=` forces render scale. Files: `src/game/debug/LayoutOverlay.ts`. Done when: overlay is correct on three matrix sizes.
- [ ] **2.11 Text helper.** A text factory that sets resolution to the render scale, applies min and max sizes, large text, shrink-to-fit then wrap inside a box, and right-to-left alignment. Files: `src/ui/text.ts`. Done when: a long string fits its box at 320 × 480 with no cut-off, checked by the layout report.
- [ ] **2.12 Layout report and screenshot tests.** Test builds expose `window.__clothesline.layoutReport()` (bounds of every interactive and text object, safe area, mode). Playwright checks the report and takes screenshots of the demo scene for the full matrix, building on the matrix projects and CI screenshots from steps 0.5 and 0.7 (D9); add the resize test from RESPONSIVE.md 10.1. Files: `src/game/debug/layoutReport.ts`, `e2e/responsive.spec.ts`. Done when: the suite passes for all matrix entries and baselines are committed.
- [ ] **2.13 Frame-time monitor.** Lowers the render scale step by step when frame time stays above 20 ms for 3 seconds; the choice is stored for later saving. Files: `src/platform/performance.ts`. Done when: a forced slow-frame test lowers the scale once and stops.

**Acceptance:** every RESPONSIVE.md automated check passes on the demo scene for the full device matrix; a live resize and rotation keep the scene intact; `DECISIONS.md` has the scale setup entry.

---

## Phase 3: First playable level

**Goal:** a real level can be played start to finish in the browser on every screen size, with simple shapes for art.
**Depends on:** Phases 1 and 2.
**FEATURES:** 4, 6.1, 6.2 (basic), 16.1 item 4.

- [ ] **3.1 Placeholder art.** Simple generated shapes: a greyscale clothing shape per item kind, tinted by colour; a pattern overlay per colour; line, pole, peg, basket. Pack into one placeholder atlas. Files: `assets/placeholder/`, `tools/make-placeholder-art.ts`. Done when: the atlas loads and every item kind and colour can be drawn.
- [ ] **3.2 LevelScene skeleton.** Loads a level by id (`?level=` too), creates a `Game` from the core, and holds views for top bar, lines, basket, pile and booster bar placed from the layout spec. Files: `src/game/scenes/LevelScene.ts`. Done when: a test level shows all regions in the right places on three matrix sizes.
- [ ] **3.3 Item view and pile view.** Draws items from state with layers; covered items darker; face-down drawn crumpled (placeholder). Positions from board units through `boardFit`. Files: `src/game/views/ItemView.ts`, `src/game/views/PileView.ts`. Done when: the pile matches the level file on the smallest and largest matrix sizes.
- [ ] **3.4 Lines view.** Active lines with pegs, colour tag with pattern icon, next-lines preview. Files: `src/game/views/LinesView.ts`. Done when: 2, 3 and 4 lines fit the line area on every matrix size.
- [ ] **3.5 Basket view.** 5 or 6 slots, warning glow at 4 of 5. Files: `src/game/views/BasketView.ts`. Done when: slots fit and stay at least 40 px.
- [ ] **3.6 Tap input.** Pointer tap on the topmost uncovered item sends a `TapItemCommand`; covered items play a wobble. Input is ignored during the win or lose sequence. Files: `src/game/input/TapInput.ts`. Done when: Playwright taps through a scripted level on two matrix sizes and wins.
- [ ] **3.7 Event-driven animation queue.** Views listen to core events and play simple tweens (move to peg, to basket, line dry and slide, new line in). The core state is always ahead; a queue keeps visuals in order, and taps during animation still work. Files: `src/game/fx/AnimationQueue.ts`. Done when: fast tapping never shows an item in the wrong place after the queue settles.
- [ ] **3.8 Simple win and lose overlays.** Temporary panels: win (stars, Next), lose (Retry). Files: `src/game/scenes/LevelScene.ts`. Done when: both show and work at all sizes.
- [ ] **3.9 Resize mid-level.** Views re-anchor on `onLayout`; tweens in flight end at the new positions. Files: views above. Done when: the RESPONSIVE.md resize test passes on a real level.
- [ ] **3.10 Five test levels.** Hand-made levels 1 to 5 covering 2 to 4 colours, covers and the basket. Files: `levels/dev/`. Done when: each can be won by tapping in Playwright.

**Acceptance:** a person can play and win five levels in desktop Chrome, a phone emulation in portrait and in landscape; the full matrix passes layout and screenshot tests for LevelScene.

---

## Phase 4: Game feel and sound basics

**Goal:** the moment-to-moment feel from FEATURES 19 and the basic sound from 18, with reduced motion support built in from the start.
**Depends on:** Phase 3.
**FEATURES:** 17.3, 18, 19, 20 (reduced motion, sound not required).

- [ ] **4.1 Arc flight.** Items fly in an eased arc to their peg or slot with a small squash on landing; movement starts within 100 ms of the tap. Files: `src/game/fx/flight.ts`. Done when: a timing test shows the tween starts in the same frame as the tap.
- [ ] **4.2 Sway and drying.** Clothes sway on lines; drying plays sun glint, steam puffs, clothes flutter off, line rolls away. Files: `src/game/fx/lineFx.ts`. Done when: visible in the browser; turned off under reduced motion.
- [ ] **4.3 Reveal and blocked feedback.** Face-down unfold flip; soft wobble for a blocked tap. Files: `src/game/fx/itemFx.ts`. Done when: both play, with a non-motion version (brief tint) under reduced motion.
- [ ] **4.4 Basket warning.** Basket shake and empty-slot glow at 4 of 5. Files: `src/game/views/BasketView.ts`. Done when: shows at 4, stops below 4.
- [ ] **4.5 Line-dry payoff.** Small hit pause and screen glow; "Double dry!" combo text when two or more lines dry from one tap. Files: `src/game/fx/comboFx.ts`. Done when: a scripted double dry shows the text.
- [ ] **4.6 Win confetti and coin fly.** Fabric-scrap particles on win; coins fly to the counter and tick up. Object pooling for particles and coins. Files: `src/game/fx/winFx.ts`, `src/game/fx/pool.ts`. Done when: no new objects are created after warm-up (checked in a test).
- [ ] **4.7 Audio service.** Interface plus web implementation with an audio sprite for sound effects, separate music and sound volumes, mute when the tab is hidden, unlock on first tap (mobile browsers). Files: `src/services/audio/`. Done when: sounds play after the first tap on mobile emulation; hidden tab is silent.
- [ ] **4.8 Placeholder sounds.** Peg snap with rising pitch per peg on the same line, whoosh, dry chime, basket thump, warning, unfold, win, gentle fail. Files: `assets/placeholder/audio/`. Done when: each event has a sound and a matching visual cue.
- [ ] **4.9 Motion settings hook.** A `motion` setting (full or reduced) read by all fx; reduced turns off shake, flashes and sway. Files: `src/game/fx/motion.ts`. Done when: a test toggles it and fx calls switch to the reduced path.

**Acceptance:** playing a level feels responsive on a mid-range phone emulation at 60 fps; reduced motion removes all shake, flash and sway; every sound has a visual cue.

---

## Phase 5: Level tools: solver, generator, preview

**Goal:** levels can be generated, proven solvable, measured and previewed; CI blocks broken levels.
**Depends on:** Phase 1 (Phase 3 for the preview page).
**FEATURES:** 7.2, 7.3, 25.3.

- [ ] **5.1 Solver.** Search over game states using the core (depth-first with memoization of state hashes, best-first by basket count). Reports: solvable, number of winning paths (capped), minimum basket peak, solution moves. Files: `src/core/solver.ts`. Done when: solves all dev levels; a known unsolvable level is reported unsolvable; runs in under 2 seconds per launch-size level.
- [ ] **5.2 Player simulations.** Random player and greedy player bots; loss rate over N runs as a difficulty estimate. Files: `src/core/sim.ts`. Done when: results are reproducible with a seed.
- [ ] **5.3 Face-down safety.** Either prove solvability for every allowed face-down colour assignment, or require fixed face-down colours in the level file (FEATURES 7.2). Files: `src/core/solver.ts`, `src/core/level.ts`. Done when: tests cover both.
- [ ] **5.4 Solver CLI and CI check.** `npm run levels:check` runs the validator and solver on every file in `levels/` and fails on any unsolvable or invalid level; add the RESPONSIVE.md minimum visible size check (32 CSS px at 320 × 480 and 480 × 320). Files: `tools/levels-check.ts`, CI workflow. Done when: CI fails on a planted bad level.
- [ ] **5.5 Generator CLI.** Makes candidate levels from difficulty parameters (FEATURES 7.3) and a seed, runs the solver, writes passing ones with their metrics. Files: `tools/levels-gen.ts`, `tools/difficulty-presets.json`. Done when: generating 50 levels at three presets gives solvable levels with rising metrics.
- [ ] **5.6 Level metrics file.** Each level gets a metrics block (solver and simulation results, generator seed). Files: `levels/**`. Done when: `levels:check` writes and verifies metrics.
- [ ] **5.7 Level preview page.** A separate Vite page that loads any level JSON (file picker or `?level=`), with a debug panel: reveal face-down items, step back, auto-solve, show metrics, switch device size presets from the matrix. Files: `tools/preview/`. Done when: auto-solve plays a level to a win in the page.

**Acceptance:** `levels:check` runs in CI; the generator makes solvable levels for each preset; the preview page works on desktop.

---

## Phase 6: Special pieces, part 1

**Goal:** the first seven special pieces from FEATURES 5.2, each with rules, solver support, view, intro animation and tests.
**Depends on:** Phases 4 and 5.
**FEATURES:** 5.2.

For **every** piece, the step covers: core rule in `src/core/pieces/<piece>.ts`, level schema fields, unit tests for all rule cases (including undo), solver and generator support, view and fx in `src/game/views/pieces/`, a first-time intro popup animation, and one dev level. Done when: tests pass, the dev level is solvable and playable at all matrix sizes.

- [ ] **6.1 Piece framework.** A small plug-in interface for pieces (hooks: on tap, on line dried, on move count, blocks tap, extra slots) so pieces do not grow `game.ts`. Files: `src/core/pieces/index.ts`. Done when: the basic item is reimplemented through it with all Phase 1 tests still passing.
- [ ] **6.2 Face-down item** (level 6).
- [ ] **6.3 Sock pair** (level 15): 2 pegs on a line, 1 slot in the basket.
- [ ] **6.4 Big towel** (level 25): 2 pegs.
- [ ] **6.5 Laundry bag** (level 35): tap to take the top item of a hidden stack.
- [ ] **6.6 Muddy item and wash tub** (level 50): tub slot, clean after 3 other moves, basket if tub busy.
- [ ] **6.7 Two-tone shirt** (level 65): either colour's line.
- [ ] **6.8 Bird on the line** (level 80): blocks a peg until a neighbouring line dries.

**Acceptance:** all seven pieces pass their tests; the solver handles mixed levels; each piece has an intro.

---

## Phase 7: Special pieces, part 2

**Goal:** the remaining launch pieces, with the same checklist as Phase 6.
**Depends on:** Phase 6.

- [ ] **7.1 Sleeping cat** (level 95): blocks items under it until 2 lines dry.
- [ ] **7.2 Knotted items** (level 110): tapping one moves both.
- [ ] **7.3 Clothes rack** (level 130): side column, bottom item only. Needs a new layout region; update `computeLayout` and its tests for all three modes.
- [ ] **7.4 Wind gust** (level 150): two lines swap every 8 moves, wind meter.
- [ ] **7.5 Frozen line** (level 170): opens after 3 items hung elsewhere.
- [ ] **7.6 Delicates line** (level 190): hangers, dresses and shirts only.
- [ ] **7.7 Mystery hamper** (level 210): drops a random item from the level's colour set when a line dries. The solver must use the level seed so results are fixed.

**Acceptance:** every [Launch] piece in FEATURES 5.2 is in the game, tested and playable; the rack region passes the responsive checks.

---

## Phase 8: UI kit and screen flow

**Goal:** a reusable, responsive UI kit and the full launch screen flow (FEATURES 16), with placeholder art.
**Depends on:** Phase 3.
**FEATURES:** 16.

- [ ] **8.1 UI components.** Button (primary, secondary, icon), Panel, Popup (scroll area, pinned buttons), Badge, Counter (coins, lives, stars), Toggle, Tabs, ProgressBar, Timer label. Each takes a rectangle and lays itself out; min touch size 44 px; focus ring for keyboard. Files: `src/ui/`. Done when: a UI gallery page (`tools/ui-gallery/`) shows every component and passes the layout report on the matrix.
- [ ] **8.2 Screen manager and popup queue.** Scene transitions; popups never stack more than one deep; queued popups show one at a time on returning home. Files: `src/game/flow/ScreenManager.ts`, `src/game/flow/PopupQueue.ts`. Done when: unit tests cover queue order.
- [ ] **8.3 Splash and loading.** Logo, loading bar, a short tip (from string table). Files: `src/game/scenes/PreloadScene.ts`. Done when: fits all matrix sizes.
- [ ] **8.4 Home screen.** World scene background, big Play button with level number, side buttons (shop, daily reward, events, missions, settings), coins and lives counters. Layout for all three modes. Files: `src/game/scenes/HomeScene.ts`. Done when: Play is the biggest element and sits in the bottom 60% in portrait.
- [ ] **8.5 Level start popup.** Level number, difficulty tag, pre-level booster slots (disabled until Phase 10), Play. Files: `src/game/popups/LevelStartPopup.ts`.
- [ ] **8.6 Pause popup.** Sound, music, haptics toggles, retry, home with the life warning. Files: `src/game/popups/PausePopup.ts`.
- [ ] **8.7 Win screen.** Stars, coins, double-coins button (disabled until ads), Next. Files: `src/game/popups/WinPopup.ts`.
- [ ] **8.8 Continue popup and fail screen.** Continue offers (coins, ad, both placeholders), streak warning text, fail screen with retry, home and "You were X items away!". Files: `src/game/popups/ContinuePopup.ts`, `src/game/popups/FailPopup.ts`.
- [ ] **8.9 Settings screen.** All settings from FEATURES 16.1 item 16 as controls (some wired later). Files: `src/game/scenes/SettingsScene.ts`.
- [ ] **8.10 Main flow.** Wire FEATURES 16.2: first launch goes straight to level 1, then Home → start popup → level → win or fail → home or next. Files: `src/game/flow/`. Done when: a Playwright test walks the main flow on three matrix sizes.
- [ ] **8.11 Desktop keyboard support.** Esc pause, Z undo, Enter main button, Tab focus. Files: `src/game/input/Keyboard.ts`. Done when: a Playwright keyboard-only test finishes a level.

**Acceptance:** the main flow works end to end; every screen and popup passes the RESPONSIVE.md definition of done.

---

## Phase 9: Save system and settings

**Goal:** progress and settings persist safely with versioned saves and migrations.
**Depends on:** Phases 1 and 8.
**FEATURES:** 23, 25.5.

- [ ] **9.1 Save service interface.** `load()`, `save()`, `clear()`; async; web implementation with `localStorage` and IndexedDB fallback for large data. Files: `src/services/save/`. Done when: unit tests with a fake storage pass.
- [ ] **9.2 Save model and versioning.** One `SaveData` type (progress, stars per level, currencies, inventory, settings, timers, flags) with `version` and a migration chain. Files: `src/meta/save/`. Done when: a test migrates a v1 save to the current version.
- [ ] **9.3 When to save.** After each level end, purchase, setting change and app hide (`visibilitychange`, `pagehide`); writes are debounced and atomic (write new, then swap). Files: `src/meta/save/autosave.ts`. Done when: closing the tab mid-level and reopening keeps finished progress.
- [ ] **9.4 Resume an unfinished level.** Optional: save the in-level state (core serialize) and offer to resume. Files: `src/meta/save/`. Done when: reload mid-level resumes exactly.
- [ ] **9.5 Settings wiring.** Sound, music, language, accessibility options and render scale choice persist and apply on start. Files: `src/meta/settings.ts`. Done when: settings survive reload.
- [ ] **9.6 Corrupt save handling.** Bad or partial data falls back to the last good copy, never crashes, and logs an analytics event later. Files: `src/meta/save/`. Done when: a test with corrupt data loads the backup.
- [ ] **9.7 Delete data.** "Delete my data" in settings clears local save after a confirm. Files: `src/game/scenes/SettingsScene.ts`.

**Acceptance:** progress and settings survive reloads and browser restarts; migration and corruption tests pass.

---

## Phase 10: Economy, lives and boosters

**Goal:** coins, stars, lives with timers, all in-level and pre-level boosters, and continues, driven by config.
**Depends on:** Phases 6, 8 and 9.
**FEATURES:** 6.2, 10, 11, 14.

- [ ] **10.1 Wallet.** Coins and stars with earn and spend by source and sink (every change has a reason code for analytics). Files: `src/meta/economy/wallet.ts`. Done when: tests cover earn, spend, not enough coins.
- [ ] **10.2 Level rewards.** Coins by difficulty (base 20, Hard 40, Super Hard 60 from config), stars, XP placeholder. Files: `src/meta/economy/rewards.ts`.
- [ ] **10.3 Clock service.** One trusted time source for timers (device time with sanity checks against going backwards; server time later). Files: `src/services/clock/`. Done when: tests with a fake clock pass.
- [ ] **10.4 Lives.** 5 lives, lose on fail or on leaving after a move, refill one every 30 minutes, refill all for coins, unlimited lives timer. Files: `src/meta/lives.ts`. Done when: tests over simulated hours pass; the home counter shows the next refill time.
- [ ] **10.5 Booster inventory and unlocks.** Unlock levels and free uses from config; guided first use hook. Files: `src/meta/boosters/inventory.ts`.
- [ ] **10.6 In-level boosters in core.** Undo, Extra peg, Shake (seeded), Sunshine, Peek, each as a core command with tests and solver awareness where needed. Files: `src/core/boosters/`.
- [ ] **10.7 Booster bar UI.** Counts, buy-with-coins prompt when empty, disabled states, fx for each booster. Files: `src/game/views/BoosterBar.ts`. Done when: fits portrait bottom bar and the landscape-compact vertical strip.
- [ ] **10.8 Pre-level boosters.** Big basket, Head start, Clean sweep on the level start popup; used only if the level starts. Files: `src/game/popups/LevelStartPopup.ts`, `src/core/boosters/`.
- [ ] **10.9 Continues.** Coin prices 900, 1,900, 2,900 from config; ad option placeholder until Phase 17. Files: `src/game/popups/ContinuePopup.ts`.
- [ ] **10.10 Economy simulation script.** Simulates a non-paying player over 300 levels using level metrics to check FEATURES 14.3 goals (a continue every 5 to 8 levels from coins alone). Files: `tools/economy-sim.ts`. Done when: the script prints the report and the default config meets the goal.

**Acceptance:** all boosters work and are tested; lives refill correctly over time; the economy simulation meets the balance goals.

---

## Phase 11: First-time experience (levels 1 to 10)

**Goal:** the first-time flow from FEATURES 8: a win in 30 seconds, the basket understood by level 3.
**Depends on:** Phases 8 and 10.
**FEATURES:** 8.

- [ ] **11.1 Tutorial engine.** Steps tied to levels and events; pointing hand; one-line tips shown once and dismissed on the next tap; no forced text screens. Files: `src/meta/tutorial/`. Done when: unit tests cover show-once rules.
- [ ] **11.2 Levels 1 to 10.** Hand-made to teach each point in the FEATURES 8 table; all solvable; win rate above 90% for greedy bots. Files: `levels/world01/001.json` to `010.json`.
- [ ] **11.3 Pointing hand and tips placement.** Hand and tip bubbles placed from the layout spec, never covering the target. Files: `src/ui/TutorialHand.ts`, `src/ui/TipBubble.ts`. Done when: screenshot tests for levels 1 and 3 pass across the matrix.
- [ ] **11.4 Feature unlock moments.** Booster unlock popups with free uses and guided first use; special piece intros shown before the first level that uses them. Files: `src/meta/unlocks.ts`.
- [ ] **11.5 Ad-free start rule.** A rule service that blocks ads in the first 15 levels or 10 minutes, whichever is later (used in Phase 17). Files: `src/meta/adRules.ts`. Done when: unit tests pass.

**Acceptance:** a new player (cleared save) reaches level 3 with no text screens and wins level 1 in under 30 seconds in a Playwright run.

---

## Phase 12: Worlds, scene restore and player level

**Goal:** the world meta game from FEATURES 9.1 to 9.3.
**Depends on:** Phases 10 and 11.
**FEATURES:** 9.1, 9.2, 9.3.

- [ ] **12.1 World data.** 10 worlds with id, name, level range, palette, music key, scene tasks (8 to 12 each, star cost 1 to 5, optional 3 styles). Files: `src/config/worlds.json`.
- [ ] **12.2 Scene state.** Which tasks are done and which style was picked; saved. Files: `src/meta/worlds/sceneState.ts`.
- [ ] **12.3 Restore screen.** Task list with star costs and style picks; layout for all modes. Files: `src/game/scenes/RestoreScene.ts`.
- [ ] **12.4 Scene renderer.** The home background shows the restored parts (layered sprites per task and style). Files: `src/game/views/WorldSceneView.ts`. Done when: before and after states render on all matrix sizes using the cover rules.
- [ ] **12.5 World complete.** Chest reward, before-and-after animation, unlock the next world, world intro. Files: `src/meta/worlds/`.
- [ ] **12.6 Player level and XP.** XP from wins and missions, level rewards, feature unlocks (missions at 3, events at 5, season pass at 8, leaderboards at 10). Files: `src/meta/playerLevel.ts`.
- [ ] **12.7 Pacing check.** Script that checks a mostly-2-star player finishes each scene near the world's last level. Files: `tools/pacing-check.ts`.
- [ ] **12.8 End of content.** "More levels coming" screen with links to the daily challenge and events. Files: `src/game/scenes/EndOfContentScene.ts`.

**Acceptance:** a player can restore world 1, unlock world 2, and the pacing check passes.

---

## Phase 13: Daily reward, daily challenge, missions and streaks

**Goal:** the daily systems from FEATURES 12 and the Coin Jar.
**Depends on:** Phase 12.
**FEATURES:** 12.1 to 12.4, 13 (Coin Jar).

- [ ] **13.1 Daily calendar logic.** Day boundaries in the player's local time, pause-not-reset rule, protection against clock changes. Files: `src/meta/daily/calendar.ts`.
- [ ] **13.2 Daily login reward.** 7-day calendar, day 7 chest, double with ad (placeholder). Files: `src/meta/daily/loginReward.ts`, `src/game/popups/DailyRewardPopup.ts`.
- [ ] **13.3 Daily challenge.** A level per date with a twist, the same for everyone (chosen from a list by date, later from remote config); stamps and monthly prize; calendar screen with past challenges. Files: `src/meta/daily/challenge.ts`, `src/game/scenes/ChallengeCalendarScene.ts`, `levels/daily/`.
- [ ] **13.4 Daily missions.** 3 per day from a pool with tracked counters (driven by core events), daily chest. Files: `src/meta/daily/missions.ts`, `src/game/popups/MissionsPanel.ts`.
- [ ] **13.5 Sunny Streak.** 3 steps, free pre-level boosters, reset on loss, reminder on the continue popup. Files: `src/meta/streak.ts`.
- [ ] **13.6 Coin Jar.** Fills with each win; break with a purchase (wired in Phase 17). Files: `src/meta/coinJar.ts`.
- [ ] **13.7 Home popup order.** Daily reward, streak, events news shown one at a time through the popup queue. Files: `src/game/flow/PopupQueue.ts`.

**Acceptance:** with a fake clock, a 10-day simulated run gives the right rewards, missions and stamps.

---

## Phase 14: Level production (300 levels, 10 worlds)

**Goal:** all 300 launch levels, tuned to the difficulty curve.
**Depends on:** Phases 5, 7 and 11.
**FEATURES:** 7.4, 7.5, 5.2 (introduction levels).

- [ ] **14.1 Curve plan.** A spreadsheet-style JSON listing, for each of the 300 levels: world, difficulty tag (Normal, Hard about every 10, Super Hard about every 25, never two Hard in a row), sawtooth target, pieces allowed, new piece introductions on easy levels. Files: `levels/curve.json`. Done when: a check script enforces the curve rules.
- [ ] **14.2 to 14.11 World 1 to world 10 levels.** One step per world (30 levels): generate candidates with the presets for each slot, hand-tune, save with metrics, and play-test 5 of them in the browser. Files: `levels/worldNN/`. Done when: `levels:check` passes and the simulated win rates match the curve targets.
  - [ ] 14.2 World 1
  - [ ] 14.3 World 2
  - [ ] 14.4 World 3
  - [ ] 14.5 World 4
  - [ ] 14.6 World 5
  - [ ] 14.7 World 6
  - [ ] 14.8 World 7
  - [ ] 14.9 World 8
  - [ ] 14.10 World 9
  - [ ] 14.11 World 10
- [ ] **14.12 Curve report.** A report of predicted win rate per level and per world. Files: `tools/curve-report.ts`. Done when: first 20 levels predict above 90%, and Normal, Hard and Super Hard bands match FEATURES 7.4.
- [ ] **14.13 Daily challenge pool.** 60 daily challenge levels with twists. Files: `levels/daily/`.

**Acceptance:** 300 levels plus the daily pool pass `levels:check`; the curve report is within targets.

---

## Phase 15: Final art, audio and asset pipeline

**Goal:** replace placeholders with final assets, and load them efficiently on every device.
**Depends on:** Phase 12 and decision Q5.
**FEATURES:** 17, 18, 25.4.

- [ ] **15.1 Asset spec sheet.** A list of every asset with size at 3×, file name, atlas, and the keep box for backgrounds (RESPONSIVE.md 4). Files: `assets/SPEC.md`.
- [ ] **15.2 Atlas pipeline.** Script that packs source images into atlases per world plus a shared UI atlas at 2× and 3×, with trimming and padding; runs in CI. Files: `tools/pack-atlases.ts`. Done when: atlases build from `assets/src/`.
- [ ] **15.3 Resolution selection.** Loader picks the 2× or 3× set by render scale. Files: `src/game/assets/loader.ts`.
- [ ] **15.4 Clothing art.** 15 greyscale shapes tinted in code, 10 pattern overlays. Files: `assets/src/items/`.
- [ ] **15.5 Board art.** Lines, poles, pegs, basket, wash tub, bag, rack, hamper, bird, cat, hangers. Files: `assets/src/board/`.
- [ ] **15.6 World backgrounds.** 10 worlds, each with before and after layers, wide enough for 32 : 9 and tall enough for 1 : 2.4. Files: `assets/src/worlds/`. Done when: screenshot tests show no empty edges at any matrix size.
- [ ] **15.7 UI kit art.** Buttons, panels, icons, logo. Files: `assets/src/ui/`.
- [ ] **15.8 Music and sound.** Main theme and a variant per world (streamed), sound effects audio sprite, ambience per world. Files: `assets/src/audio/`.
- [ ] **15.9 Lazy loading per world.** Only the current world's atlas and music load at start; the next world loads in the background. Files: `src/game/assets/`. Done when: first screen in under 5 seconds on a throttled "4G, mid-range" profile.
- [ ] **15.10 Credits and licences.** Every third-party asset listed with its licence. Files: `assets/CREDITS.md`, credits screen in settings.

**Acceptance:** no placeholder art left in launch content; initial download under 10 MB; 60 fps on mid-range emulation.

---

## Phase 16: Accessibility and localization

**Goal:** FEATURES 20 and 21 complete for launch.
**Depends on:** Phases 8 and 15.
**FEATURES:** 20, 21.

- [ ] **16.1 Colour-blind patterns.** Subtle overlay on by default, strong in colour-blind mode, on items and line tags. Files: `src/game/views/`. Done when: a greyscale screenshot test still tells every colour apart by pattern.
- [ ] **16.2 High contrast mode.** Darker outlines and plain backgrounds. Files: `src/game/theme/`.
- [ ] **16.3 Left-handed layout.** Verified on every screen in all three modes. Files: `src/layout/`, screens.
- [ ] **16.4 Large text.** Verified on every screen at 320 × 480 with the longest language.
- [ ] **16.5 String tables.** All text from `src/i18n/<lang>.json` with keys; no text in images; a check that every key exists in every language. Files: `src/i18n/`, `tools/i18n-check.ts`.
- [ ] **16.6 Fonts.** Load fonts covering Latin, Arabic script, Devanagari and Thai before first text; fallback order. Files: `src/game/assets/fonts.ts`.
- [ ] **16.7 Right-to-left.** Urdu and Arabic flip UI alignment and mirrored controls (not the board). Files: `src/ui/`, `src/layout/`.
- [ ] **16.8 Translations.** English, Urdu, Hindi, Arabic, Spanish, Portuguese (Brazil), Indonesian, Turkish. Files: `src/i18n/`.
- [ ] **16.9 Text fit test.** Render every string in every language at the smallest viewport in all modes; fail on any cut-off text (RESPONSIVE.md 5). Files: `e2e/i18n-fit.spec.ts`.

**Acceptance:** all launch languages pass the fit test; every accessibility option works on every screen.

---

## Phase 17: Services: remote config, analytics, consent, ads, shop

**Goal:** the service layer for launch on web, all behind interfaces so mobile can swap implementations.
**Depends on:** Phases 10 and 13, decisions Q1, Q2, Q4.
**FEATURES:** 13 (remote config), 15, 24, 25.6 to 25.9, 27.

- [ ] **17.1 Service registry.** One place that picks implementations per platform (web, portal, mobile, test fakes). Files: `src/services/registry.ts`.
- [ ] **17.2 Remote config.** Loads JSON from the chosen backend with built-in defaults, caching, and a typed accessor; covers prices, rewards, ad pacing, event schedule, feature switches. Files: `src/services/remoteConfig/`. Done when: offline start uses defaults; a changed value applies on next start.
- [ ] **17.3 Analytics.** Interface plus web implementation; event names and fields from FEATURES 24.1 in one typed catalogue shared with mobile. Files: `src/services/analytics/`, `src/services/analytics/events.ts`. Done when: a test checks every event in the catalogue is sent with valid fields.
- [ ] **17.4 Consent.** Consent prompt where required (GDPR and similar), stored choice, analytics and ads respect it; child-safe settings per Q4. Files: `src/services/consent/`.
- [ ] **17.5 Ads interface.** Rewarded and interstitial with results (completed, skipped, failed, no fill); pacing rules (FEATURES 15.2) and the ad-free start rule. Files: `src/services/ads/`, `src/meta/adRules.ts`. Done when: unit tests cover every pacing rule.
- [ ] **17.6 Web ads implementation.** Adapter for the chosen portal SDK or web ad network (Q1). Files: `src/services/ads/web*.ts`.
- [ ] **17.7 Wire rewarded placements.** Continue, double coins, free life, double daily reward, daily free gift.
- [ ] **17.8 Purchases interface.** Products, buy, restore; web implementation per Q1 (portal payments or "not available"). Files: `src/services/purchases/`.
- [ ] **17.9 Shop screen.** Coin packs, bundles, remove ads, starter pack (after level 15), Coin Jar, free daily gift; real prices shown; fair-play rules (FEATURES 15.6). Files: `src/game/scenes/ShopScene.ts`.
- [ ] **17.10 Level health data.** Make sure level start, win, fail and quit events carry everything the FEATURES 24.2 dashboard needs; write a short doc on building the dashboard in the chosen tool. Files: `docs/ANALYTICS.md`.
- [ ] **17.11 Privacy and terms pages.** Linked from settings and the site. Files: `public/privacy.html`, `public/terms.html` (text to be supplied or approved by Mubashar).

**Acceptance:** with test fakes, every placement, purchase and analytics event works; consent off means no analytics or personalised ads.

---

## Phase 18: Launch events and sharing

**Goal:** the [Launch] events and share features.
**Depends on:** Phase 17, decision Q3.
**FEATURES:** 13, 22.

- [ ] **18.1 Event framework.** Events defined in remote config (type, start, end, rules, rewards), events hub screen with timers, event currency that expires. Files: `src/meta/events/`, `src/game/scenes/EventsHubScene.ts`.
- [ ] **18.2 Clothespin Collection.** Golden clothespins on lines, milestones and rewards. Files: `src/meta/events/clothespins.ts`.
- [ ] **18.3 Laundry Race.** Race of 5 to win 10 levels first, skill matching, rewards for top 3; real opponents through the backend, or clearly labelled practice opponents (Q3). Files: `src/meta/events/race.ts`, backend function if needed.
- [ ] **18.4 Share scene image.** Render the before-and-after scene to an image and use the Web Share API, with a download fallback on desktop. Files: `src/services/share/`.
- [ ] **18.5 Share daily challenge card.** Spoiler-free result card. Files: `src/services/share/`.

**Acceptance:** both events run end to end from a remote config entry; sharing works on mobile browsers and desktop.

---

## Phase 19: Web release

**Goal:** a stable, fast web launch.
**Depends on:** Phases 14 to 18, decisions Q1 and Q8.
**FEATURES:** 25.4, 25.10, 27, 28.

- [ ] **19.1 Performance pass.** Profile on low-end and mid-range emulation; fix frame drops; check object pooling; bundle size budget in CI. Done when: 60 fps mid-range, 30 fps floor low-end, download under 10 MB.
- [ ] **19.2 Loading pass.** First screen under 5 seconds on throttled 4G; compressed assets; caching headers.
- [ ] **19.3 Offline play.** Service worker caches the game and current world so levels play offline; events and purchases show "needs a connection". Files: `src/platform/serviceWorker.ts`.
- [ ] **19.4 Error reporting.** Global error and unhandled rejection capture sent to analytics or an error service. Files: `src/services/errors/`.
- [ ] **19.5 Full responsive regression.** Run the whole RESPONSIVE.md automated suite on every screen and popup, then the manual device checks (RESPONSIVE.md 10.2). Record results in `docs/TEST-REPORT.md`.
- [ ] **19.6 Browser check.** Chrome, Safari (macOS and iOS), Firefox, Samsung Internet, Edge.
- [ ] **19.7 Portal builds.** Build variants per portal (SDK, size limits, no external links if required). Files: `vite.config.ts`, `src/services/*/portal*.ts`.
- [ ] **19.8 Deploy.** Hosting with HTTPS, a release script, version number shown in settings. Files: `.github/workflows/deploy.yml`.
- [ ] **19.9 Name and originality check.** Search stores, portals and domains (FEATURES 28); record the result. Files: `DECISIONS.md`.
- [ ] **19.10 Release checklist.** `docs/RELEASE-CHECKLIST.md` covering tests, levels check, analytics check, legal pages, and rollback.

**Acceptance:** the game is live on the web; the release checklist is complete; the test report shows the full matrix passing.

---

## Phase 20: Mobile port with Capacitor

**Goal:** the web game runs well as an Android and iOS app.
**Depends on:** Phase 19, decision Q6.
**FEATURES:** 26.1, 26.2 (platform parts).

- [ ] **20.1 Performance gate.** Build a test app with Capacitor (latest major, 9.x on 2026-12-18) and measure on a low-end Android phone. If targets fail after the Phase 19 optimizations, stop and bring the numbers to Mubashar for decision Q6 (Option B rebuild). Record in `DECISIONS.md`.
- [ ] **20.2 Capacitor projects.** Add `@capacitor/core`, Android and iOS projects, app id, build scripts. Files: `capacitor.config.ts`, `android/`, `ios/`.
- [ ] **20.3 Platform layer.** `src/platform/` detects web or native and swaps services through the registry.
- [ ] **20.4 Edge-to-edge and safe area.** Draw under system bars on Android and iOS; confirm `env(safe-area-inset-*)` values in the webview; use a native plugin value if they are missing; status bar style per screen. Done when: the RESPONSIVE.md checks pass on a notch iPhone, a punch-hole Android and an Android with gesture and button navigation.
- [ ] **20.5 Orientation policy.** Lock phones to portrait; allow both on tablets (decision in `DECISIONS.md`); landscape layouts stay tested for tablets and the web.
- [ ] **20.6 App lifecycle.** Pause and resume: pause the level, mute audio, save on background, refresh timers on resume. Android back button closes popups, then pauses, then asks before exit.
- [ ] **20.7 Native storage.** Save service implementation on native storage, with migration of nothing (fresh install) and a test of large saves.
- [ ] **20.8 Haptics.** Light tap on clip, stronger on dry, warning when basket nearly full; setting to turn off. Files: `src/services/haptics/`.
- [ ] **20.9 Icons and splash.** All sizes for both stores; splash matching the loading screen.
- [ ] **20.10 Device test pass.** RESPONSIVE.md manual list plus Android tablets and iPad split view.

**Acceptance:** the app plays all 300 levels on real Android and iOS devices with no layout or performance problems.

---

## Phase 21: Mobile services: ads, purchases, cloud save, notifications

**Goal:** the mobile-only features from FEATURES 26.2.
**Depends on:** Phase 20, decision Q2.
**FEATURES:** 18.3, 20 (screen reader), 23, 26.2.

- [ ] **21.1 Native ads.** Mediation through a Capacitor ads plugin that supports the current Capacitor major (for example AdMob); rewarded, interstitial, optional banner on home only. Files: `src/services/ads/native.ts`.
- [ ] **21.2 Consent and tracking.** Google UMP consent and the iOS App Tracking Transparency prompt before ads; child-safe settings per Q4.
- [ ] **21.3 Store purchases.** Google Play Billing and StoreKit through a maintained plugin or service; all products from FEATURES 15.4 [Launch]. Files: `src/services/purchases/native.ts`.
- [ ] **21.4 Receipt checks.** Server-side receipt validation (backend function), grant items only after validation, restore purchases. Files: backend.
- [ ] **21.5 Accounts and cloud save.** Optional Google and Apple sign-in; cloud save with conflict handling (newest progress wins, with a choice screen if both changed); move web progress to the app. Files: `src/services/cloudSave/`.
- [ ] **21.6 Notifications.** Local notifications for lives full and daily reward; push for events; capped at 1 to 2 a day; settings toggle. Files: `src/services/notifications/`.
- [ ] **21.7 Screen reader basics.** Menus readable by TalkBack and VoiceOver through accessible DOM overlays for menus. Files: `src/ui/a11yOverlay.ts`.
- [ ] **21.8 Account and data deletion.** In settings; deletes cloud data through the backend.

**Acceptance:** test purchases, ads and restore work in sandbox on both stores; cloud save moves progress between web and app.

---

## Phase 22: Store release

**Goal:** published on Google Play and the App Store.
**Depends on:** Phase 21, decision Q7.
**FEATURES:** 26.3, 27.

Store forms, age ratings, privacy declarations and final submission are completed by Mubashar in his own store accounts. Agents prepare everything.

- [ ] **22.1 Store listing drafts.** Title, short and long description, keywords, for each launch language. Files: `store/`.
- [ ] **22.2 Screenshots and preview video.** Captured from the game at each store's required sizes for phones and tablets, per language. Files: `store/screenshots/`.
- [ ] **22.3 Privacy answers draft.** Draft answers for Apple privacy labels and Google Data safety from the analytics, ads and save setup. Files: `store/privacy-answers.md`.
- [ ] **22.4 Release builds.** Signed Android App Bundle and iOS archive; target the current required Android API level; version and build numbers.
- [ ] **22.5 Closed testing.** Internal and closed test tracks; fix issues found.
- [ ] **22.6 Launch checklist.** Mobile release checklist and rollback plan. Files: `docs/RELEASE-CHECKLIST.md`.

**Acceptance:** builds approved and live on both stores.

---

## Phase 23: Live features, part 1

**Goal:** the main post-launch systems.
**Depends on:** launch (Phase 19 for web, 22 for mobile).
**FEATURES:** 9.4, 9.5, 11 (ask friends later), 12.5, 13, 15.4 [Live].

- [ ] **23.1 Season Line.** Free and premium tracks, points from wins, missions and events, 4-week seasons from remote config.
- [ ] **23.2 Weekend Tournament.** Star-point leaderboard of 50 with tiered rewards (backend).
- [ ] **23.3 Fabric Album.** Swatch drops shown openly, album pages per world, duplicates to album coins, swatch shop.
- [ ] **23.4 Cosmetics.** Clothespin styles, poles, basket skins, weather backgrounds; never change gameplay.
- [ ] **23.5 Special offers.** Moment-triggered offers with honest timers.
- [ ] **23.6 Comeback rewards.** Gift after 3+ days away and a warm-up level.
- [ ] **23.7 Sock Hunt and Rainy Day events.** Including the rain cloud soft timer piece.
- [ ] **23.8 Holiday themes.** Themed clothes, backgrounds and collections by region calendar.
- [ ] **23.9 Profile and achievements.**

**Acceptance:** each feature can be switched on and tuned from remote config without an app update.

---

## Phase 24: Live features, part 2

**Goal:** social features, new content and the monthly content pipeline.
**Depends on:** Phase 23.
**FEATURES:** 5.2 [Live], 13 (teams), 17.2 (Nani), 22, 24.4, 25.3 (editor).

- [ ] **24.1 Friends.** Add by code or social login; see progress on the map; send and ask for lives.
- [ ] **24.2 Team Laundromat.** Teams of up to 30, set-phrase and emoji chat only, shared lives, team chests and events.
- [ ] **24.3 Leaderboards.** Weekly and friend boards.
- [ ] **24.4 New pieces.** Iron-on patch and washing machine (same checklist as Phase 6).
- [ ] **24.5 Browser level editor.** Build and test levels visually with solver checks.
- [ ] **24.6 Monthly content pipeline.** Documented process for 30 to 60 levels a month, a new world and piece every 2 months. Files: `docs/LIVE-OPS.md`.
- [ ] **24.7 A/B testing.** Remote-config experiments for the tests in FEATURES 24.4 with analytics splits.
- [ ] **24.8 Nani host character.** Tips and world intros.

**Acceptance:** each feature passes its tests and the responsive checks, and is behind a remote config switch.
