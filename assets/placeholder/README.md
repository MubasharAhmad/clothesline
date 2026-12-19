# Placeholder art

The placeholder atlas is generated, not drawn by hand (PLAN step 3.1):

```
npm run art:placeholder
```

`tools/make-placeholder-art.ts` draws a greyscale shape for every clothing kind
(tinted by colour in the game), a white pattern overlay per kind and colour
pattern, round pattern icons for line tags, a crumpled face-down item, pegs, a
pole, a basket slot, a star, a pause icon and a booster slot. The shapes are in
`tools/art/shapes.ts`, the patterns in `tools/art/patterns.ts`, and the colours
and patterns per clothing colour in `src/config/art.json`.

Output: `public/assets/placeholder/atlas.png` and `atlas.json` (Phaser atlas,
TexturePacker hash format). The output is the same on every run, so commit it
whenever the drawing code changes. Frame names live in
`src/game/assets/frames.ts`, shared by the tool and the game. Final art
replaces all of this in Phase 15.
