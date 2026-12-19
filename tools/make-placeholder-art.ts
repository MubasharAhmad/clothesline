// Makes the placeholder atlas (PLAN step 3.1): `npm run art:placeholder`.
// Writes public/assets/placeholder/atlas.png and atlas.json. The output is the
// same on every run, so a changed file always means a changed drawing.

import { readFileSync, writeFileSync } from 'node:fs';
import { drawFrames } from './art/draw.ts';
import { pack } from './art/pack.ts';
import { writePng } from './art/png.ts';

const atlasWidth = 2048;
const outDir = new URL('../public/assets/placeholder/', import.meta.url);
const artConfig = JSON.parse(
  readFileSync(new URL('../src/config/art.json', import.meta.url), 'utf8'),
) as { itemFrameSize: number };

const frames = drawFrames(artConfig.itemFrameSize);
const atlas = pack(frames, atlasWidth, 'atlas.png');
writeFileSync(new URL('atlas.png', outDir), writePng(atlas.width, atlas.height, atlas.data));
writeFileSync(new URL('atlas.json', outDir), `${JSON.stringify(atlas.json, null, 2)}\n`);
console.log(
  `Placeholder atlas: ${String(frames.length)} frames, ${String(atlas.width)} x ${String(atlas.height)} px`,
);
