# Clothesline

A calm, colourful sort puzzle about laundry day. Tap clothes from a messy pile and clip them onto the washing line of their colour. When a line is full, it dries in the sun and flies away. A small peg basket holds items that have nowhere to go yet, but it only has five slots, so every tap counts.

- **Genre:** casual sort puzzle with a limited holding tray
- **First build:** HTML5 with Phaser (web, portrait)
- **Later:** mobile game for Android and iOS
- **Session length:** 1 to 3 minutes per level

## Docs

| File | What it covers |
| --- | --- |
| [AGENTS.md](AGENTS.md) | How AI coding agents (and people) work on this repo: stack, commands, folders, rules |
| [docs/PLAN.md](docs/PLAN.md) | Step-by-step development plan: 25 phases from setup to store release and live updates |
| [docs/RESPONSIVE.md](docs/RESPONSIVE.md) | Screen size rules: every phone, tablet and desktop size, safe areas and high-density screens |
| [docs/FEATURES.md](docs/FEATURES.md) | The full game design: concept, rules, level design, progression, boosters, events, economy, UI, art, audio, accessibility, analytics and tech notes |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Technical and product decisions and open questions |
| [docs/PROGRESS.md](docs/PROGRESS.md) | One line per finished plan step |
| [docs/README.md](docs/README.md) | Index of the docs folder and how the docs are kept |

## Status

Phase 0 (project setup and tooling) is done: the game boots to an empty Home screen, and tests, lint and CI run on every push. Next: Phase 1, the core rules engine, starting at step 1.1 in [docs/PLAN.md](docs/PLAN.md).

## Run it

Needs Node 22.12 or newer.

```
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production build into dist/
npm run preview  # serve the build
npm run ci       # typecheck, lint, format check, unit tests, levels check, build
npm run test:e2e # browser tests on the 16-device matrix (run once: npx playwright install chromium)
```

Screenshots of the game on every device, from the latest CI run on `main`, are on the `ci-screenshots` branch.
