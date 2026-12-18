# Game (Phaser layer)

All Phaser code: `scenes/`, `popups/`, `views/`, `fx/`, `input/`, `flow/`, `assets/` and `debug/`.

Views listen to core events and animate; they never change game state directly. They send commands to the core.

Import from here with the `@game/*` alias, for example `import { x } from '@game/file'`.
