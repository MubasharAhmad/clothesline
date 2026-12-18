# Browser tests

Playwright tests, run across the device matrix in `docs/RESPONSIVE.md`.

- `responsive.spec.ts` checks `window.__clothesline.layoutReport()` and compares
  each screen with its baseline in `baselines/<project>/`. Baselines come from
  CI (decision D14): push a commit with `[update-baselines]` in its message to
  remake them, then commit the pictures from the `ci-screenshots` branch.
  On a machine other than CI's Linux runner, run with `--ignore-snapshots`.
