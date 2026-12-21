# Clothesline: Decisions Log

Technical and product choices, newest at the bottom. Each entry says what was chosen, why, and what would make us revisit it. Agents add an entry whenever a step makes a real choice (a library, an approach, a changed number) and Mubashar answers the open questions in `PLAN.md` here.

Format:

```
## D<number>: <title>
Date: YYYY-MM-DD · Status: decided | open | replaced by D<n>
Choice: ...
Why: ...
Revisit if: ...
```

---

## D1: Build the web game first with Phaser 4, TypeScript and Vite
Date: 2026-12-18 · Status: decided
Choice: Phaser 4 (latest stable at project start), TypeScript strict, Vite, Vitest, Playwright.
Why: Mubashar asked for a Phaser build first. TypeScript and pure-rule modules keep the code testable and reusable for the mobile port.
Revisit if: Phaser 4 blocks a needed feature or performance target.

## D2: Plan for a Capacitor wrap as the default mobile route
Date: 2026-12-18 · Status: decided (final route confirmed at Phase 20.1, see Q6 in PLAN.md)
Choice: Keep services behind interfaces and the rules free of browser APIs so the web build can be wrapped with Capacitor (FEATURES 26.1 Option A).
Why: One codebase, all levels and rules reused, fastest path to the stores.
Revisit if: the Phase 20.1 performance gate fails on low-end Android.

## D3: Responsive layout instead of a fixed 1080 × 1920 canvas
Date: 2026-12-18 · Status: decided
Choice: A pure layout engine in CSS px with three modes (portrait, landscape-frame, landscape-compact), safe area insets, and a render scale based on device pixel ratio. Replaces the "FIT 1080 × 1920" note in the first draft of FEATURES 25.1. Full rules in `docs/RESPONSIVE.md`.
Why: Mubashar asked that the game work on every screen size. A fixed FIT canvas leaves bars on many screens, makes items too small on phones turned sideways, and can't respect notches.
Revisit if: the Phase 2.1 spike shows a simpler setup meets every RESPONSIVE.md check.

## D4: Phaser scale and render-scale setup
Date: 2026-12-18 · Status: decided (step 2.1)
Choice: Phaser `Scale.NONE`. `src/platform/display.ts` sizes the canvas itself: backing store = CSS size × render scale, rounded to whole device pixels; CSS size = the `#game` container (the viewport). Each scene's main camera gets origin (0, 0), scroll (0, 0) and zoom = backing size ÷ CSS size per axis (equal to the render scale up to rounding), so game objects are placed in CSS px and `camera.getWorldPoint(pointer)` gives CSS px. Render scale = min(devicePixelRatio, `display.json` maxRenderScale), or `?scale=` in tests. A `display-changed` game event tells scenes to re-fit their camera. Demo scenes open with `?demo=<name>`; read-only test hooks appear on `window.__clothesline` with `?test`.
Why: the built-in modes either match CSS px (`RESIZE`, soft on 2× and 3× screens; Phaser 4 has no `resolution` setting) or keep a fixed game size (`FIT`, letterboxing). `NONE` plus a zoomed camera gives one device pixel per drawn pixel and keeps layout code in CSS px. Checked in CI (`e2e/display.spec.ts`): a 1 CSS px grid has no grey (blurred) pixels at densities 1, 2 and 3 with the render scale set to match, and taps land within 0.5 CSS px of three markers on all 16 matrix devices.
Revisit if: a Phaser update adds a resolution setting, or the per-axis zoom causes visible seams at fractional render scales.

## D5: Orientation policy in the mobile app
Date: 2026-12-18 · Status: decided (confirm at Phase 20.5)
Choice: Phones locked to portrait in the app; tablets and web allow both orientations, so landscape layouts are always built and tested.
Why: The game is designed for one-hand portrait play; tablets and desktop windows are often landscape.
Revisit if: playtests show players want landscape on phones.

## D6: TypeScript 6.0.3, not TypeScript 7
Date: 2026-12-18 · Status: decided
Choice: Pin TypeScript 6.0.3. Phaser 4.3.0 and Vite 8.4.4 are the current releases and are pinned too.
Why: PLAN step 0.1 asks for the newest TypeScript the lint tools support. npm's latest is 7.1.2, but typescript-eslint 8.76.0 supports only TypeScript below 6.1.0.
Revisit if: typescript-eslint adds TypeScript 7 support.

## D7: Path aliases defined once, in tsconfig.json
Date: 2026-12-18 · Status: decided
Choice: Aliases (`@core/*`, `@game/*` and the other `src/` folders) are listed only in `tsconfig.json` `paths`. Vite reads them with its built-in `resolve.tsconfigPaths` option, so no plugin or extra dependency is needed. Each aliased folder has an `index.ts` entry, empty for now, and `tests/aliases.ts` imports every alias so a broken one fails the type check.
Why: One list can't drift out of sync, and Vite 8 supports this natively.
Revisit if: Vitest or another tool fails to resolve the aliases; then add a matching list in its config.

## D8: Lint boundary for pure code, and Prettier scope
Date: 2026-12-18 · Status: decided
Choice: In src/core and src/layout, ESLint blocks importing phaser, the browser globals (window, document), storage, timers and Math.random. Prettier formats code and config files; Markdown docs are left out so tables and wording stay as written.
Why: AGENTS.md rules 1 and 4 (pure core, seeded randomness) are enforced by the linter, not by memory.
Revisit if: a pure module needs a timer-like API; pass a clock in instead.

## D10: Hand-written config checker instead of zod
Date: 2026-12-18 · Status: decided
Choice: src/config/schema.ts, about 100 lines: number, string, boolean, list and object checks that throw ConfigError with the file and field path. Types come from the schemas, so JSON and types can't drift.
Why: The config shapes are simple; this adds no dependency and stays pure, so core code and the mobile build can use it.
Revisit if: remote config (Phase 17) needs unions, defaults or transforms that make the checker grow past its size.

## D9: Browser checks run in GitHub Actions, screenshots go to a branch
Date: 2026-12-18 · Status: decided
Choice: Playwright (Chromium) with one project per RESPONSIVE.md matrix entry is set up in Phase 0 (steps 0.5 and 0.7) instead of waiting for Phase 2. The cloud machine the AI agent works on can't download browsers, so the suite runs in CI. Each push to main saves one screenshot per device to `e2e-screenshots/`, uploads them as a run artifact, and commits them to the `ci-screenshots` branch so an agent (or anyone) can look at them with `git fetch origin ci-screenshots`. They are not compared to baselines yet; step 2.12 adds baselines on top of this.
Why: Mubashar asked for a running-game check with screenshots after every step, from now on.
Revisit if: the `ci-screenshots` branch grows large (prune it) or the agent machine gains a browser.

## D11: Level file format v1 and a core copy of the data checker
Date: 2026-12-18 · Status: decided
Choice: Level files (`levels/schema.json`, checked by `loadLevel` in `src/core/level.ts`) give a `board` size in board units, item rectangles (`x`, `y`, `w`, `h`, top-left origin, y down) with a `layer`, all lines in queue order with `activeLines` saying how many start on screen, and `basketSlots` in the file (FEATURES 7.1 lists basket size as a level setting). Optional item fields: `faceDown` (default false), `pegs` (1 or 2, default 1), `special` (rejected until Phase 6 adds a piece). Face-down colours are fixed in the file (FEATURES 7.2 allows that); since step 5.3 a level may instead ask for them to be shuffled (D20). The core has its own small checker (`src/core/check.ts`), close to `src/config/schema.ts`, because the core may not import from outside `src/core`. A test keeps `schema.json` and the loader's fields and lists the same.
Why: Board units keep levels independent of screen size (RESPONSIVE.md); fixed face-down colours keep levels deterministic for the solver.
Revisit if: the two checkers drift; then point `src/config` at `src/core/check.ts`.

## D12: Which line an item goes to when two lines share a colour
Date: 2026-12-18 · Status: decided
Choice: FEATURES 4.4 says the item goes to "an active line of that colour" with a free peg. When more than one fits, it goes to the one with the fewest free pegs (closest to drying), then the leftmost. Line slots keep their place on screen: a dried line's slot takes the next queued line, or stays empty when the queue is empty.
Why: Filling the nearly full line dries it sooner, which is what a player would choose. Fixed slots keep the view calm.
Revisit if: playtests show players expect the leftmost line, or a booster needs players to pick the line.

## D13: Layout engine details not fixed by RESPONSIVE.md
Date: 2026-12-18 · Status: decided (step 2.5)
Choice: Regions touch with no gap (spacing is the views' job). The portrait cap (0.66) and frame width (0.6) are factors of the content height (safe area minus margin). In landscape-compact the booster strip takes the full content height on the outer edge, its width is the booster share of the content width (56 to 96 px), the top strip is the top bar's minimum height, and the rest splits 50% (lines over basket) to 50% (pile); it was 45% to 55% until step 3.3, when six basket slots on a small phone turned sideways came out under 40 px. Left-handed mirrors every rectangle about the content centre, so side buttons, booster order and the compact columns swap. Large text multiplies the top bar's min and max height by 1.25. Popups: panel up to 560 wide and min(520, 85% of the safe height) tall, centred, main button pinned at the bottom. Home: Play centred at 72% of the column height. `computeLayout` never throws; `checkLayout` returns the broken rules for tests, the debug overlay and the layout report. Touch targets stay 44 px (RESPONSIVE wins over the 48 dp in FEATURES 16.3).
Why: keeps every matrix device inside the rules with simple, predictable maths.
Revisit if: real art needs gaps between regions, or playtests want the pile on the other side in compact mode.


## D14: Screenshot baselines come from CI and change only on purpose
Date: 2026-12-18 · Status: decided (step 2.12)
Choice: `e2e/responsive.spec.ts` compares each matrix entry's home screen and gameplay demo with a baseline in `e2e/baselines/<project>/<name>.png`, taken at CSS size (`scale: 'css'`) with up to 1% of pixels allowed to differ. Baselines are made by CI's Linux Chromium (software WebGL), because the agent machine has no browser and other systems draw text differently. To make or update them, push a commit whose message contains `[update-baselines]` and says why; CI then runs Playwright with `--update-snapshots`, and the new pictures land in `baselines/` on the `ci-screenshots` branch (and the run artifact) to be reviewed and committed to main in a follow-up commit. A missing baseline fails the test. Running the suite on another system needs `--ignore-snapshots`. The gameplay demo plays a real core game (`levels/test/basic.json`, seed 1) in plain shapes so the resize test can make moves.
Why: RESPONSIVE.md 10.1 asks for stored baselines updated only on purpose with the reason in the commit message.
Revisit if: the CI runner image changes how it draws (update all baselines once), or flaky diffs need a higher tolerance.

## D15: Placeholder art is generated by a script, run by Node's TypeScript support
Date: 2026-12-19 · Status: decided (step 3.1)
Choice: `tools/make-placeholder-art.ts` draws every placeholder frame with a small supersampled rasterizer and writes `public/assets/placeholder/atlas.png` (2048 × 1472) and `atlas.json`; no image library. It runs with `node --experimental-strip-types` (Node 22.12 and later), so it imports `src/core/types.ts` and `src/game/assets/frames.ts` directly; those two files have no runtime imports. Clothing shapes are greyscale with a dark outline and are tinted in the game; each colour's pattern (FEATURES 20) is a separate white overlay frame per kind, tinted and drawn at partial alpha, because masks are slow in the software renderer the browser tests use. Colours, patterns and animation timings are in a new `src/config/art.json`.
Why: no new dependency, the output is the same on every run, and Phase 15 can replace the atlas without touching game code (frame names are shared).
Revisit if: Phase 15's real art needs a packer with trimming or several texture sizes.

## D16: One motion setting that every effect asks, from a page flag or the system
Date: 2026-12-19 · Status: decided (steps 4.1 to 4.9)
Choice: `src/game/fx/motion.ts` holds one `Motion` object (in the Phaser registry). Each effect calls `motion.pick(name, full, reduced)`, which runs one version and logs which; effects that are the same under both settings call `motion.record(name)`. Reduced motion turns off screen shake, flashes (sun glint, screen glow, pulsing slot glow) and sway (FEATURES 20); unfold and blocked feedback become a brief tint, the landing squash a brief glow, and falling clothes and confetti stop turning. The flight arc, line slides, puffs, confetti and coins stay, as they are movement the player needs to follow. Until the settings screen (Phase 9) the setting comes from `?motion=full|reduced`, else the system's `prefers-reduced-motion`, which is followed live.
Why: one place decides, the log lets browser tests prove every effect took the reduced path, and players who set reduced motion on their device get it without finding a setting.
Revisit if: Phase 9's settings screen stores a choice; then the saved choice wins over the system setting.

## D17: Our own Web Audio service with one sprite, not Phaser's sound manager
Date: 2026-12-19 · Status: decided (steps 4.7 and 4.8)
Choice: `src/services/audio/` has the `AudioService` interface, `WebAudioService` and `FakeAudioService`; game code reaches it through `src/services/registry.ts`. Phaser's audio is off (`audio.noAudio`), so there is one audio context. All sound effects live in one audio sprite (`public/assets/placeholder/audio/sfx.wav` plus a JSON map) made by `npm run audio:placeholder` from sine tones and seeded noise, with no dependency. WAV is used for the placeholders because writing it needs no encoder.
Why: AGENTS.md rule 6 asks for services behind interfaces with a native version later (Phase 20); a sprite is one download and one decode; unlocking on the first touch and going silent when hidden are easier to control in our own small class.
Revisit if: Phase 15's final audio needs music streaming or compressed formats per browser; add those to the web service then.

## D18: Command line tools run the game's TypeScript through small Node hooks
Date: 2026-12-19 · Status: decided (Phase 5)
Choice: Tools such as `levels:check` and `levels:gen` run with `node --experimental-strip-types --import ./tools/node/register.mjs`. `tools/node/hooks.mjs` (about 50 lines) resolves the tsconfig path aliases, imports without a file extension and JSON imports without an import attribute, so a tool imports `src/core`, `src/layout` and `src/config` exactly as Vite does. No new dependency. Code these tools import must use only TypeScript that Node can strip: no enums, namespaces or constructor parameter properties (`levels:check` in CI fails at once if one slips in).
Why: the solver and generator must use the same rules code as the game, and `tsx` or `vite-node` would be a new dependency for something Node nearly does on its own.
Revisit if: Node's type stripping becomes stable without a flag (drop the flag), or a tool needs syntax Node can't strip.

## D19: The solver and bots run on a compact copy of the rules
Date: 2026-12-19 · Status: decided (steps 5.1 and 5.2)
Choice: `src/core/compact.ts` turns any `GameState` into index-based arrays (cover links worked out once, one bit per item that left the pile, line index and used pegs per slot, the basket's items) and applies taps with the same rules as the core. The solver (`solver.ts`) is a depth-first search with memoized state keys (removed items, slots, queue position, basket colours in order); it orders moves line-drying first, then other line moves, then basket moves whose line comes soonest, and skips moves that play out like one already tried. The smallest basket peak is found by searching again under a tighter basket bound until no win fits, reusing "no win under bound b" results. Winning tap orders are counted with memoized counts, stopping at a cap (1000). A budget of 400 000 expanded states per solve gives "unknown" instead of hanging. Two guards keep the copy honest: a unit test plays thousands of random games in both rule sets and compares them after every move, and every solution the solver reports is replayed through the real `Game` (it throws if that doesn't win).
Why: a JSON deep copy of the state per move (what commands do for undo) is far too slow for searching hundreds of thousands of states; the compact form solves a 6-colour, 54-item level in well under a second.
Revisit if: Phase 6 pieces make the compact copy hard to keep in step; then give each piece a compact hook beside its core rule.

## D20: Face-down colours may be shuffled per game, and then every shuffle must be solvable
Date: 2026-12-19 · Status: decided (step 5.3)
Choice: Level files get an optional `faceDownColours`: `fixed` (default, colours as written) or `shuffled`. With `shuffled`, `createGameState` shuffles the colours of the face-down items with the game seed, only between items with the same pegs so lines still balance, and the generator state in the save moves on. `checkFaceDown` (solver.ts) solves every distinct assignment the shuffle can give (up to 200; more counts as not proven) and `levels:check` fails a shuffled level unless all of them can be won.
Why: FEATURES 7.2 allows either fixed colours or proof for every random assignment; both are now supported, and fixed stays the default because it is cheap and predictable.
Revisit if: designers want shuffles over more face-down items than 200 assignments allow; then sample assignments and record the share that wins.

## D21: How the generator builds levels and judges difficulty
Date: 2026-12-19 · Status: decided (step 5.5)
Choice: Candidates are built from a preset (ranges for colours, lines per colour, pegs, active lines and layers; shares for 2-peg items, face-down items, burial and late queue) and a seed. Items are 210 board units square (about 37 CSS px on the smallest screen) on two alternating grids, 4 × 4 on even layers and 3 × 3 between them on odd layers, with small jitter, so each upper item covers up to four below. Burial sorts pieces so colours whose first line comes late lie on top and colours needed early lie deep. A candidate passes when it is solvable, readable, needs at least the preset's basket peak, and the greedy bot's loss rate (200 runs, seed 1) lands inside the preset's window. The stored generator seed rebuilds the exact candidate. Output goes to the git-ignored `generated/` folder for a designer to review (FEATURES 7.2 step 3); only reviewed levels move into `levels/`.
Why: the greedy loss rate and the smallest basket peak are cheap, repeatable and separate the presets clearly; windows make "harder preset, harder level" hold for every level, not only on average.
Revisit if: real win rates (FEATURES 24) disagree with the bot numbers; then fit the windows to real data.

## D22: The level preview is a second page of the same Vite build and boots the real game
Date: 2026-12-19 · Status: decided (step 5.7)
Choice: `tools/preview/index.html` is a second Vite input, so it is built and served with the game (`dist/tools/preview/`) and browser tests open it from the production build like every other test. The game's start-up moved from `src/main.ts` into `src/game/bootGame.ts`, which both pages call (the preview passes `assetBase: '../../'` because it is two folders down). `LevelScene` takes an optional level object (a file picked in the preview), a list of taps to replay before the first frame (step back) and a reveal switch (face-down items drawn in their real colour, washed towards grey); it exposes `tapItem(id)`, which goes through the same path as a finger tap, for auto-solve. The debug panel is plain HTML beside the canvas.
Why: the preview must show a level exactly as players see it, so it runs the real scene rather than a copy; plain HTML controls are quicker to build and test than a Phaser UI for a tool.
Revisit if: Phase 19's web release must not ship tool pages; then build the preview only in a separate tools build.


## D23: Special pieces plug in as item pieces and level pieces
Date: 2026-12-19 · Status: decided (step 6.1)
Choice: `src/core/pieces/` holds two kinds of plug-in. An **item piece** (`ItemPiece`) decides how one kind of item behaves: fixed pegs and kinds, extra level-file checks, the line colours that take it, whether it may jump from the basket onto a line, and an optional tap route (a line, the basket, or "hold" by a level piece). The basic item is the item piece `basic`. A **level piece** (`LevelPiece`) acts on the whole level: it can hold items outside the pile, lines and basket (and say which can be tapped), block taps, block pegs on a line, and react when the pile changes, a line dries or a move ends. `commands.ts` runs one tap as: route, take the item (from the pile or a piece), place it, pile-changed hooks, settle lines, move hooks, basket warning, win or loss; it never names a piece. Lines settle from a work list: a full line dries, level pieces react to the dried slot (and may ask for another slot to be checked), then the next line slides in and basket items jump onto it. The face-down reveal moved into the `faceDown` level piece. Item pieces live in `itemPieces.ts` apart from level pieces so `lines.ts` and `basket.ts` can ask an item's rules without an import loop.
Why: PLAN 6.1 and AGENTS.md rule 7: seven pieces in Phase 6 and seven in Phase 7 must not each add branches to the move code.
Revisit if: a piece needs a hook that runs in the middle of placing an item; add the hook here rather than a branch in commands.ts.

## D24: Piece intros come from the level, piece test levels have their own folder
Date: 2026-12-19 · Status: decided (step 6.2)
Choice: A level file names the piece it introduces in an optional `intro` field (checked: a known piece, and the level must have it). LevelScene shows `PieceIntroPopup` (title, a short looping demo drawn from atlas frames, one sentence of rules, "Got it") the first time that level opens, and board taps wait until it closes. Which intros were seen is kept in the game registry for the session until the save exists (Phase 9 stores it). `?nointro` skips intros for tests that don't test them, and the level preview never shows them. One hand-made level per piece lives in `levels/pieces/` (bundled, opened by id like test levels, checked by levels:check), so the dev play order and its tests stay as they are.
Why: FEATURES 5.2 asks for an intro the first time a piece appears. Tying it to the level that introduces the piece (level 6, 15, 25 and so on once Phase 14 places them) keeps other levels, and every existing screenshot test, free of popups.
Revisit if: Phase 14 wants intros keyed on the player's progress instead of the level.

## D25: Sock pair and big towel share the 2-peg rules and differ only in look
Date: 2026-12-19 · Status: decided (steps 6.3, 6.4)
Choice: Both are item pieces with pegs fixed at 2 (`sockPair` must be a sock, `bigTowel` a towel). On a line each takes 2 pegs; when no line of its colour has 2 free pegs it goes to the basket and takes 1 slot, and jumps from there to the next line with 2 free pegs. A sock pair is drawn as two socks with a knot; a big towel as one wide towel. Plain 2-peg items in older level files stay valid. The generator marks its 2-peg socks and towels as these pieces.
Why: FEATURES 5.2 gives the big towel only "takes 2 pegs", and the sock pair's extra sentence (1 basket slot, basket when 1 peg is free) is already how 2-peg items work, so the two pieces need no rule of their own.
Revisit if: playtests want the big towel to take 2 basket slots or more room on the pile.

## D26: A laundry bag is a stack of items, and its top item shows
Date: 2026-12-19 · Status: decided (step 6.5)
Choice: In a level file each item in a bag is an ordinary item with `special: { piece: "laundryBag", params: { bag: "<name>" } }`. A bag holds 3 to 5 items, all with the same rectangle and one layer each; no other item that overlaps the bag may sit between its layers, and bag items can't be face-down. Because each item in the bag covers the ones below it, the basic cover rules give "tap to take out the top item" with no new rule, so the compact rules, solver and bots handle bags as they are. On screen the bag is a sack with its top item peeking out (drawn smaller, colour shown, so the player can plan); the items inside are not drawn until they come to the top, when the next one pops up. The generator can add bags (preset field `bags`), filled with 1-peg pieces from the top of its burial order and stacked above the pile.
Why: FEATURES 5.2 says a tap takes out the top item and the rest stay hidden until taken. Showing the top item keeps every tap an informed choice, matching how covered items work; the solver also assumes the player can see what they tap.
Revisit if: playtests want the top item hidden too (then bags need the face-down safety check of D20).

## D27: The wash tub is a level piece that holds one item; save and move-log formats go to version 2
Date: 2026-12-19 · Status: decided (step 6.6)
Choice: The muddy item is an item piece whose tap route is the wash tub when it is empty, else the basket, and which never jumps from the basket onto a line. The wash tub is a level piece (`washTub`) that holds the item in `GameState.pieces.washTub` with the moves it still needs. A move counts only for an item that was already washing before it; at 0 the item's special data is cleared (it plays as a basic item from then on) and it can be tapped out of the tub. When the tub empties, the oldest muddy basket item moves in (FEATURES 5.2 updated to say so). The count is a rule number, `washMoves` in balance.json (3), kept in `GameState.rules` like the other rule numbers so saves and replays use the same one. The state gained `pieces`, so the save format is version 2 and the move log version 2; version 1 files are migrated (empty tub, wash count 3, which no version 1 game could use). "Stuck" now means an empty pile with nothing a piece holds that can be tapped. The compact rules track mud, cleaned items and the tub so the solver, bots and generator (preset field `muddyShare`) handle muddy items; random games in both rule sets are compared move by move. On screen the tub takes one cell at the end of the basket strip (the left end when left-handed), with one pip per move.
Why: FEATURES 5.2 says a busy tub sends a muddy item to the basket but not what happens there; letting it jump onto a line would skip the washing, and leaving it stuck in the basket forever would make some levels unwinnable for no visible reason.
Revisit if: playtests find the pull from the basket into the tub confusing.

## D28: Two-tone shirts balance by matching, and keep their colours in a face-down shuffle
Date: 2026-12-19 · Status: decided (step 6.7)
Choice: A two-tone shirt is an item piece (`twoTone`, 1 peg, shirt or T-shirt) with its second colour in `special.params.second`; its line colours are both, for a tap and for jumping from the basket, with the usual choice between lines (fewest free pegs, then leftmost, D12). The balance rule counts plain items per colour and then checks that the two-tone shirts can make up exactly what each colour lacks (Hall's condition over every set of colours, at most 2^8 sets). Pieces with `fixedColour` (two-tone shirts) are left out of face-down colour shuffles, so their two colours never get split. The compact rules keep a second colour per item, and the state key includes it for basket items.
Why: FEATURES 5.2: "It can go on either colour's line." A level with two-tone shirts can't balance colour by colour, but must still let every line fill exactly.
Revisit if: a later piece takes three or more colours (the check already handles any number).

## D29: A bird sits on a line's last peg and leaves when a line in the next slot dries
Date: 2026-12-19 · Status: decided (step 6.8)
Choice: A level file marks a line with `bird: true` (the line needs 2 pegs or more). The `bird` level piece blocks one peg on that line (free pegs drop by 1; the line dries only when clothes use every peg, so it can't dry while the bird is there). When a line dries in slot s, birds on the lines in slots s - 1 and s + 1 fly away (event `birdFlew`), matching basket items jump onto the freed peg, and that line is checked for drying in turn; this runs from the same work list as every other dry (D23), before the next queued line slides into slot s. A bird on a queued line arrives with it. The compact rules keep a bird flag per slot and settle lines with the same work list, and the generator can put birds on lines (preset field `birdShare`). On screen the bird sits on the last peg and flies up and away (fades under reduced motion). FEATURES 5.2 now says which peg and which neighbours.
Why: FEATURES 5.2 names the peg and the trigger only loosely; slot neighbours are what the player sees next to each other.
Revisit if: playtests read "neighbouring" as the next line in the queue.

## D30: Sleeping cats are rectangles on the pile; "stuck" means nothing can be tapped; save and move-log formats go to version 3
Date: 2026-12-20 · Status: decided (step 7.1)
Choice: A level file lists its cats in a top-level `cats` field, as rectangles in board units. The `cat` level piece copies them into `GameState.pieces.cats` at the start (a new `init` hook on level pieces) and blocks a tap on any pile item a cat overlaps. Once the level's `catLines` lines have dried (counted from the start, `state.lines.dried`), every cat wakes (event `catWoke`) and the list empties. The rule number is `catLines` in balance.json (2), kept in `GameState.rules` with the other rule numbers; `windMoves` (8) and `frostItems` (3) join it now for steps 7.4 and 7.5, so the save format goes to version 3 (and the move log to version 3) once, with a migration from version 2 that gives those games no cats and the launch numbers. Because a cat can block every free item, "stuck" now means the level is not won and nothing at all can be tapped (before: an empty pile with nothing held to tap); the two are the same for every Phase 6 level. The loader rejects a cat that lies on no item, one outside the board, and cats that block every free item at the start. The compact rules keep a per-item cat flag and the number of dried lines, and look for a tappable item at the end of a move only in levels whose pieces can block taps. On screen the cat is a curled-up cat over its rectangle, the items under it are drawn darker like covered items, and it stretches and hops away when it wakes. The generator can put cats on bottom-layer items (preset field `cats`).
Why: FEATURES 5.2 gives "items under it" and "after 2 lines dry" without a shape or a starting point; a rectangle is what a designer draws, and counting from the start keeps the rule readable.
Revisit if: playtests want each cat to count its own lines, or the cat to wake per cat at different times.

## D31: A knotted pair moves only when both items are free, the tapped one first
Date: 2026-12-20 · Status: decided (step 7.2)
Choice: Each item of a pair is an item piece `knotted` (1 peg) naming the other in `special.params.partner`; the loader checks that the partner exists, is knotted back, has another colour, and that neither item lies over the other on the pile (directly or through other items), which would make the pair impossible to free. Item pieces gain a `companions` hook: a pile item can be tapped only when it and its companions are free (uncovered and not blocked by a cat), and a tap moves the tapped item first, then each companion by its own route (a line of its colour, else the basket). It is one move. If the first item fills the basket, the second stays on the pile and the full basket ends the level as usual; a continue takes the whole move back. Knotted items keep their colours in a face-down shuffle. The loader now also rejects a level where nothing can be tapped at the start (cats and knots can cause it). The compact rules keep each item's partner; the generator can tie plain 1-peg items of different colours on the same layer (preset field `knots`). On screen a rope with a knot joins the pair while both lie on the pile.
Why: FEATURES 5.2 says a tap moves both, so a pair half under another item can't be taken; waiting for both to be free keeps the knot readable and the pair together.
Revisit if: playtests want a tap on the free item to drag a covered partner out from under the pile.

## D32: The clothes rack holds items off the pile in its own layout region
Date: 2026-12-20 · Status: decided (step 7.3)
Choice: Rack items are ordinary items in the level file with `special: { piece: "rack", params: { order: n } }`, order 0 at the bottom (taken first); a rack holds 2 to 6 items (orders 0 to n - 1, once each, none face-down). Their rectangle is not used on the pile. At the start the `clothesRack` level piece moves them off the pile into `GameState.pieces.rack`, bottom first (level pieces now start before face-down items are revealed); the bottom item is the one held item that can be tapped, and the level is won only once the rack is empty. Item pieces gain an `offPile` flag so loader checks about the pile (cats, knots, bags) and the readability check skip rack items. The compact rules treat rack items as pile items in a chain, each covering the one above it, so the solver, bots and generator need nothing else; the generator can move items from the top of the pile onto the rack (preset field `rack`). The layout engine takes an optional `rack` input and gives the gameplay screen a `rack` region cut from the pile's region: a column at the pile's right edge (left when left-handed) in portrait and landscape-frame, and a row along the pile's bottom in landscape-compact, where a column made 1000-unit boards too small to read at 480 x 320. The whole region takes taps and a tap takes the bottom item; the others slide down a place. A level with a rack needs a pile that still reads in the narrower region (the piece level uses a 760-unit wide board).
Why: FEATURES 5.2 calls the rack a side column; keeping its items in their own state and region keeps the pile's cover rules unchanged.
Revisit if: playtests want rack items visible but greyed on the pile, or a rack on both sides.

## D33: Wind gusts swap neighbouring slots in turn, with no random numbers
Date: 2026-12-20 · Status: decided (step 7.4)
Choice: A level file sets `wind: true`. The `wind` level piece keeps `{ movesLeft, gusts }` in `GameState.pieces.wind`; every move counts down (event `windTick`), and when the count reaches 0 the lines in slots g and g + 1 swap, where g is the number of gusts so far modulo (slots - 1) (event `windGust`), then the count restarts at `windMoves` (8, balance.json). Empty slots swap like any other. A gust runs after the move has settled, after the wash tub. The compact rules swap their slot arrays the same way and add the count and the turn to the state key. On screen the wind meter (a wind sign over one pip per move) takes the bottom of the next-lines preview strip; a gust blows a wind sign across the lines while the two lines slide into each other's rows with their clothes.
Why: FEATURES 5.2 calls the wind a visual challenge and asks for a meter; taking the pairs in turn needs no random numbers, so the solver plays gusts exactly and every play of a level is the same.
Revisit if: playtests find the pattern too easy to read and want pairs chosen with the level seed.

## D34: A frozen line counts the items hung on other lines while it is on screen
Date: 2026-12-20 · Status: decided (step 7.5)
Choice: A level file marks a line with `frozen: true`; the `frost` level piece gives every frozen line `frost = frostItems` (3, balance.json) at the start and blocks all its pegs while the count is above 0 (it takes no item and can't dry). After each move, every frozen line that was on screen before the move takes off the number of items hung on lines during the move (taps, partners and basket items that jumped, counted as the change in items on lines, dried ones included); a line that arrives during a move starts counting with the next move. Lines that reach 0 thaw in slot order (event `lineThawed`, with `frostEased` for each smaller count): basket items jump onto them and they dry at once if full, which makes the move one that can't be undone. The thaw runs after the wash tub and before a wind gust. The compact rules count hung items as items off the pile minus the basket and the tub, keep frost per slot and per queued line, and put it in the state key. On screen a frozen line has an ice band along its rope with a frost flake and one pip per item still needed; it thaws with a sun glint.
Why: FEATURES 5.2 says "after 3 items have been hung on other lines" without saying when counting starts; counting from the moment the line is on screen is what the player can see.
Revisit if: playtests want items that went to the basket to count as well.

## D35: A delicates line takes the kinds dress and shirt only
Date: 2026-12-20 · Status: decided (step 7.6)
Choice: A level file marks a line with `delicates: true`. Level pieces gain an `accepts(line, item)` hook that `canHang` asks, so the `delicates` piece keeps every item whose kind is not `dress` or `shirt` off such a line (T-shirts, hoodies and the rest go to a plain line of the colour, or the basket); otherwise line choice is unchanged (fewest free pegs, then leftmost, D12). Two-tone shirts of kind shirt hang there for either of their colours. The loader checks that each colour's delicates pegs can be met by that colour's dresses and shirts (a quick count; the solver proves the rest). The compact rules keep a delicates flag per line and a hanger flag per item. On screen the line has clothes hangers instead of pegs. The generator can make delicates lines and turns enough plain items of their colour into dresses and shirts (preset field `delicatesShare`).
Why: FEATURES 5.2 says "only accepts dresses and shirts of its colour"; T-shirts are their own kind in FEATURES 5.1, so they stay off.
Revisit if: playtests read T-shirts as shirts.

## D36: The mystery hamper holds listed items and drops them in an order fixed by the level's seed
Date: 2026-12-20 · Status: decided (step 7.7)
Choice: A level file lists the hamper's items with the other items, each with `special: { piece: "hamper" }` (1 to 8, never face-down), and gives a top-level `hamper: { x, y, w, h, seed }`: the hamper's place on the pile in board units (it must lie over no pile item) and the seed of its drop order. At the start the level piece `mysteryHamper` takes those items off the pile and shuffles them with `Random(seed)`, so every play and the solver see the same order whatever seed the game itself uses. Each dried line drops the next item on top of the hamper (event `hamperDropped`); dropped items stack and only the newest can be tapped (the hamper is a held-items piece, like the rack). The level is won only once the hamper is empty, and a game with nothing to tap while the hamper waits for a line that can no longer dry is lost (the stuck rule from D30). The compact rules keep the drop order and a count of items dropped; a dropped item covers the ones dropped before it, and one still inside is locked. On screen the hamper is a wicker box with a dot per item inside; a dropped item pops up centred on it. levels:check counts a dropped item's size in the smallest-item check. The generator moves plain top-layer items into a hamper and finds it a free spot, or adds a strip under the pile (preset field `hamper`).
Why: FEATURES 5.2 says it "drops a random item from the level's colour set". Items made up at play time would break the balance check (every peg filled by exactly the level's items) and could make a level unwinnable; listing the items keeps levels balanced and provable, and the seeded order keeps the solver's answer fixed (PLAN 7.7) while the player still can't tell what comes next.
Revisit if: playtests want the order to change between attempts (a new seed per retry would need the solver to prove every order).

## D37: The UI kit draws its own vector icons and scrolls lists a whole row at a time
Date: 2026-12-20 · Status: decided (step 8.1)
Choice: UI components in `src/ui/` (Button, Panel, Popup, Badge, Counter, Toggle, Tabs, ProgressBar, TimerLabel, ScrollList, focus ring) take a rectangle and draw themselves with Phaser graphics; icons (`src/ui/icons.ts`) are simple vector shapes, so they are sharp at every render scale and need no new atlas frames. Colours come from `display.json` `ui.kit` and the button colours in `art.json`. Input is tap only (RESPONSIVE.md section 7), so a ScrollList scrolls one row at a time with up and down buttons under it (also the mouse wheel and the keyboard focus), shows only rows that are fully in view (no masks, so the layout report stays exact) and can put rows side by side in wide popups. Popups come from the layout engine's popup screen with 1 to 3 pinned buttons (the main one on the right, mirrored when left-handed) and an optional close button. A labelled button shows its icon only when it is at least 2.6 times as wide as tall, so three buttons still fit a phone popup. Screens stop their own taps while a popup is open instead of putting a tap-catching backdrop over the whole screen, which would leave the safe area.
Why: keeps Phase 8 free of art work (placeholder art only), keeps every interactive object inside the safe area for the layout report, and avoids drag gestures the spec rules out.
Revisit if: the final art (Phase 15) brings icon frames, or playtests want drag scrolling.

## D38: A first launch opens level 1; `?home` opens Home; progress and settings live in the session until the save
Date: 2026-12-20 · Status: decided (step 8.10)
Choice: `firstScreen()` (`src/game/flow/mainFlow.ts`) opens a level or demo named in the address, else level 1 on a first launch (no level ever started), else Home. Until the save system (Phase 9) every page load is a first launch, so `?home` opens Home directly (browser tests and local checks use it). The player's progress (`src/meta/progress.ts`: next level, levels started and won, win streak, best stars) and settings (`src/meta/settings.ts`) are kept in the Phaser registry for the session; Phase 9 saves both. Level numbers keep counting past the bundled levels; `levelIdForNumber` loops through the play order until the world levels exist (Phase 14). Sound, music, reduced motion, left-handed layout and large text apply at once (screens lay themselves out again); vibration, colour-blind patterns and language are kept for later phases.
Why: FEATURES 16.2 asks for level 1 straight away on a first launch; without a save every launch looks like the first one.
Revisit if: Phase 9 lands (the flag stays for tests). Update 2026-12-21 (Phase 9): progress, settings and intros seen are now in the save (D41), so a first launch means no save on the device; `?home` stays for tests.

## D39: Continue, double coins and undo are placeholders until the wallet, ads and boosters
Date: 2026-12-20 · Status: decided (step 8.8)
Choice: The continue popup shows the coin price from `balance.json` `continueCoins` (900, 1900, 2900 by continues used) and the continue is free until the wallet exists (Phase 10); its "Watch ad" button and the win screen's double-coins button are drawn disabled until rewarded ads (Phase 17). Z undoes the last move without a cost until the undo booster and its count arrive (Phase 10). Leaving a level from the pause popup after a move asks first ("You'll lose a life"), ends the win streak, and will take the life in Phase 10.
Why: PLAN 8.8 asks for both offers as placeholders; the flow can be played and tested end to end now.
Revisit if: Phase 10 wires coins and lives, Phase 17 wires ads.

## D40: The web save service keeps texts in localStorage, and in IndexedDB when they are large or refused
Date: 2026-12-21 · Status: decided (step 9.1)
Choice: `SaveService` (`src/services/save/`) stores texts by key with async `load`, `save` and `clear`. The web version puts a text of up to `save.json` `largeChars` (500,000) characters in localStorage under a `clothesline.` prefix, and a longer one, or one localStorage refuses (full, or turned off as in some private windows), in IndexedDB (database `clothesline`); reads look in localStorage first, and a key that moves stores is removed from the other so an old copy never comes back. The localStorage write starts before the first `await`, so a save asked for while the page closes still lands. `MemorySaveService` is the test fake and also backs the level preview and UI gallery pages, which must not touch the player's save. No new dependency: IndexedDB is checked in the browser tests (unit tests run without it).
Why: FEATURES 25.5 asks for localStorage, IndexedDB for larger data, and one interface the mobile build can swap for native storage and cloud save.
Revisit if: saves grow past a few hundred KB (move everything to IndexedDB), or Phase 21 adds native storage and cloud save.

## D41: One versioned save in two copies, with a migration chain and a resume slot
Date: 2026-12-21 · Status: decided (steps 9.2 to 9.6)
Choice: `SaveData` (`src/meta/save/`) holds progress, coins, inventory, settings, timers, intros seen, the frame-time monitor's render scale choice and a resume slot, with `version` 2. `migrateSave` walks a chain of steps (n to n + 1) and then checks every field; version 1 is the shape Phase 8 kept for the session (never written to a device, but the chain and its test start there). A save from a newer game is loaded nowhere and never written over. `SaveStore` keeps two copies (`save-a`, `save-b`): each write goes to the copy not in use, in an envelope with a write count and an FNV-1a checksum, and becomes current only once written; loading takes the newest copy that is whole and valid, so a write cut short, a hand edit or a failed check falls back to the copy before (step 9.6). With no readable copy the game starts as new and keeps the newest bad copy as `save-broken` for support; problems are kept for an analytics event in Phase 17. `Autosave` writes 400 ms after the last change (level start and end, coins, settings, intros, each move of a level in play), one write at a time, and at once when the page is hidden or closed (`visibilitychange`, `pagehide`). `SaveBridge` (`src/game/save/`) reads the save before the first screen opens and writes registry changes back. Settings forced by page flags (`?lefthanded`, `?largetext`, `?motion=`) win for the session but are not saved, unless the player changes them on the settings screen. A level in play order keeps its state (core `serialize`, with its undo moves) in the resume slot after each move; winning, losing or leaving clears it. The next launch reopens that level exactly as it was, under a "Welcome back" popup with Keep playing and Start over (Start over counts as leaving after a move, like Retry; in Phase 10 it will cost a life and the popup will say so).
Why: PLAN 9.2 to 9.6 and FEATURES 23 (local save after each level, save versioning so updates never wipe progress).
Revisit if: Phase 10 adds the wallet and lives (new fields and a version 3 step), or Phase 21 adds cloud save (merge rules between devices).

## D42: "Delete my data" removes the save and reloads the page
Date: 2026-12-21 · Status: decided (step 9.7)
Choice: The last row of the settings screen, "Delete my data", asks first ("Delete your data?" with Delete on the left and Cancel as the main button, so Enter or Esc never deletes). Delete stops the autosave, clears both stores (D40) and reloads the page, so the game starts as on a new device (level 1) and nothing still in memory is saved back. If clearing fails, a popup says so and nothing is reloaded.
Why: PLAN 9.7 and FEATURES 23 (delete account and data); a reload is the simplest way to be sure no old value comes back.
Revisit if: accounts and cloud save arrive (Phase 21: delete the account's server data too).

