# Layout engine

The pure layout engine: `computeLayout()` and board fitting. It takes the viewport size, safe area insets and settings and returns rectangles in CSS px for every region.

No Phaser, `window` or `document`. Rules are in `docs/RESPONSIVE.md`.

Import from here with the `@layout/*` alias, for example `import { x } from '@layout/file'`.
