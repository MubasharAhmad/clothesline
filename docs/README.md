# Clothesline docs

This folder holds the design and planning documents for Clothesline.

| Document | Status | Purpose |
| --- | --- | --- |
| [FEATURES.md](FEATURES.md) | Draft v1 | Complete game design and feature list for the full game, not only the first release |
| PLAN.md | Not written yet | Phase-by-phase development plan (Phaser build first, then the mobile port) |

## How these docs are kept

- `FEATURES.md` is the source of truth for what the game is. If a feature changes during development, update it here first.
- Each feature in `FEATURES.md` carries a release tag so the plan can pick from it:
  - **[Launch]**: needed for the first public release
  - **[Live]**: added after launch through updates and events
  - **[Mobile]**: only relevant once the game is a native mobile app
- Numbers in the design (prices, timers, rewards, difficulty values) are starting values. They are meant to be tuned with playtests and analytics, and should live in config files, not in code.
