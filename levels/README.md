# Levels

Level JSON files and their schema: `dev/`, `worldNN/`, `daily/` and `test/`. Every level must pass `npm run levels:check`.

Face-down colours are fixed as written unless a level sets `"faceDownColours": "shuffled"`; then every possible shuffle must be solvable (D20).

Each file ends with a `metrics` block (solver and bot results, generator seed). After changing a level, run `npm run levels:check -- --write` to refresh it; `levels:check` fails when it is missing or out of date.
