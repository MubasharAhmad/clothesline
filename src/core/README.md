# Core rules

Pure game rules: pile, lines, queue, basket, win, lose, stars, undo, special pieces (`pieces/`) and boosters (`boosters/`).

No Phaser, `window`, `document`, timers or storage here. Lint enforces it (step 0.3). Every rule has unit tests in `tests/core/`.

Import from here with the `@core/*` alias, for example `import { x } from '@core/file'`.
