// Random but valid levels for tests that compare the compact rules, the solver and the bots
// with the core. Items sit in a grid per layer; each layer is offset so it covers the one below.
import {
  colours,
  type Colour,
  isCovered,
  type Item,
  type LevelData,
  loadLevel,
  overlaps,
  Random,
} from '@core/index';

export interface RandomLevelOptions {
  colours: number;
  linesPerColour: number;
  pegs: number;
  layers: number;
  activeLines: number;
  /** Share of colours that get one 2-peg item. */
  twoPegShare?: number;
  faceDownShare?: number;
  basketSlots?: number;
  /** Share of 1-peg items that are muddy (Phase 6). */
  muddyShare?: number;
  /** Share of 1-peg items that are two-tone shirts, with a random second colour (Phase 6). */
  twoToneShare?: number;
  /** Share of lines that start with a bird on them (Phase 6). */
  birdShare?: number;
  /** Sleeping cats, each lying on a random item's rectangle (Phase 7). */
  cats?: number;
}

/** A valid level built from a seed. */
export function randomLevel(seed: number, options: RandomLevelOptions): LevelData {
  const rng = new Random(seed);
  const used: Colour[] = rng.shuffle(colours).slice(0, options.colours);
  const lines = rng.shuffle(
    used.flatMap((colour) =>
      Array.from({ length: options.linesPerColour }, () => ({ colour, pegs: options.pegs })),
    ),
  );
  // One entry per item: its colour and pegs, balanced against the lines.
  const pieces: { colour: Colour; pegs: 1 | 2 }[] = [];
  for (const colour of used) {
    let pegs = options.linesPerColour * options.pegs;
    if (options.pegs >= 2 && rng.next() < (options.twoPegShare ?? 0)) {
      pieces.push({ colour, pegs: 2 });
      pegs -= 2;
    }
    for (; pegs > 0; pegs--) pieces.push({ colour, pegs: 1 });
  }
  const order = rng.shuffle(pieces);
  const perLayer = Math.ceil(order.length / options.layers);
  const columns = Math.ceil(Math.sqrt(perLayer));
  const cell = 1000 / (columns + 1);
  const items = order.map((piece, i) => {
    const layer = Math.floor(i / perLayer);
    const place = i % perLayer;
    const shift = (layer % 2) * cell * 0.5;
    return {
      id: `i${String(i)}`,
      kind: 'tshirt',
      colour: piece.colour,
      x: Math.round((place % columns) * cell + shift),
      y: Math.round(Math.floor(place / columns) * cell + shift),
      w: Math.round(cell * 0.9),
      h: Math.round(cell * 0.9),
      layer,
      faceDown: layer < options.layers - 1 && rng.next() < (options.faceDownShare ?? 0),
      pegs: piece.pegs,
      ...(piece.pegs === 1 && options.muddyShare !== undefined && rng.next() < options.muddyShare
        ? { special: { piece: 'muddy' } }
        : {}),
      ...(piece.pegs === 1 &&
      used.length > 1 &&
      options.twoToneShare !== undefined &&
      rng.next() < options.twoToneShare
        ? {
            kind: 'shirt',
            special: {
              piece: 'twoTone',
              params: { second: rng.pick(used.filter((c) => c !== piece.colour)) },
            },
          }
        : {}),
    };
  });
  const birdShare = options.birdShare;
  const withBirds =
    birdShare === undefined
      ? lines
      : lines.map((line) =>
          line.pegs >= 2 && rng.next() < birdShare ? { ...line, bird: true } : line,
        );
  // Cats lie on random items, but leave at least one free item to tap at the start.
  const cats = rng
    .shuffle(items)
    .slice(0, options.cats ?? 0)
    .map(({ x, y, w, h }) => ({ x, y, w, h }));
  const pile = items as unknown as Item[]; // the cover check reads only ids, layers and rectangles
  const free = (): boolean =>
    pile.some((item) => !isCovered(item, pile) && !cats.some((cat) => overlaps(cat, item)));
  while (cats.length > 0 && !free()) cats.pop();
  return loadLevel({
    version: 1,
    id: `random-${String(seed)}`,
    difficulty: 'normal',
    colours: used,
    board: { width: 1000, height: 1000 },
    activeLines: Math.min(options.activeLines, lines.length),
    basketSlots: options.basketSlots ?? 5,
    lines: withBirds,
    items,
    ...(cats.length > 0 ? { cats } : {}),
  });
}
