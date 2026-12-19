# Tools

Command line tools and tool pages: level generator, solver check, level preview, UI gallery and simulations.

- `levels-check.ts` (`npm run levels:check`): validate, solve, size-check and verify metrics of every level file.
- `levels-gen.ts` (`npm run levels:gen`): generate levels from `difficulty-presets.json` into `generated/`.
- `preview/`: the level preview page. With `npm run dev`, open `/tools/preview/?level=dev-3`, or pick a level file in the panel.
- `node/`: hooks that let Node run the game's TypeScript for these tools (D18).

