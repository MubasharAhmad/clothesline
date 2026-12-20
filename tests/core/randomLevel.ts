// Random but valid levels for tests that compare the compact rules, the solver and the bots
// with the core. Items sit in a grid per layer; each layer is offset so it covers the one below.
import { colours, type Colour, type LevelData, LevelError, loadLevel, Random } from '@core/index';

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
  /** Knotted pairs made from plain 1-peg items of different colours on the same layer (Phase 7). */
  knots?: number;
  /** Plain items moved from the pile onto the clothes rack (2 to 6, Phase 7). */
  rack?: number;
  /** Wind gusts swap lines every few moves (Phase 7). */
  wind?: boolean;
  /** Share of lines that start frozen (Phase 7). */
  frozenShare?: number;
  /** Share of lines that are delicates lines; their colour's items become dresses and shirts (Phase 7). */
  delicatesShare?: number;
  /** Plain items moved from the pile into the mystery hamper, placed in a free corner (Phase 7). */
  hamper?: number;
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
  const frozenShare = options.frozenShare;
  const withBirds = lines
    .map((line) =>
      birdShare !== undefined && line.pegs >= 2 && rng.next() < birdShare
        ? { ...line, bird: true }
        : line,
    )
    .map((line) =>
      frozenShare !== undefined && rng.next() < frozenShare ? { ...line, frozen: true } : line,
    );
  // Knots tie plain 1-peg items of different colours on one layer (neither lies over the other).
  const plainOnes = rng.shuffle(items.filter((item) => item.pegs === 1 && !('special' in item)));
  for (let k = 0; k < (options.knots ?? 0); k++) {
    const a = plainOnes.shift();
    const bIndex = plainOnes.findIndex(
      (other) => other.colour !== a?.colour && other.layer === a?.layer,
    );
    const b = bIndex === -1 ? undefined : plainOnes.splice(bIndex, 1)[0];
    if (a === undefined || b === undefined) break;
    Object.assign(a, { faceDown: false, special: { piece: 'knotted', params: { partner: b.id } } });
    Object.assign(b, { faceDown: false, special: { piece: 'knotted', params: { partner: a.id } } });
  }
  // The rack takes plain items (any pegs), bottom first in the order picked.
  const forRack = rng
    .shuffle(items.filter((item) => !('special' in item)))
    .slice(0, options.rack ?? 0);
  if (forRack.length >= 2)
    forRack.forEach((item, order) => {
      Object.assign(item, { faceDown: false, special: { piece: 'rack', params: { order } } });
    });
  // The hamper takes plain items; it sits in the free strip under the last row.
  const forHamper =
    options.hamper === undefined
      ? []
      : rng.shuffle(items.filter((item) => !('special' in item))).slice(0, options.hamper);
  for (const item of forHamper) {
    Object.assign(item, { faceDown: false, special: { piece: 'hamper' } });
  }
  const side = Math.floor(cell * 0.5);
  const hamper =
    forHamper.length > 0
      ? { x: 0, y: Math.ceil(1000 - cell * 0.55), w: side, h: side, seed: rng.int(0, 1_000_000) }
      : undefined;
  const cats = rng
    .shuffle(
      items.filter((item) => item.special?.piece !== 'rack' && item.special?.piece !== 'hamper'),
    )
    .slice(0, options.cats ?? 0)
    .map(({ x, y, w, h }) => ({ x, y, w, h }));
  // Delicates lines: every item of their colour becomes a dress or a shirt, so they can fill.
  const delicatesShare = options.delicatesShare;
  const delicate = new Set<string>();
  const finalLines =
    delicatesShare === undefined
      ? withBirds
      : withBirds.map((line) => {
          if (rng.next() >= delicatesShare) return line;
          delicate.add(line.colour);
          return { ...line, delicates: true };
        });
  for (const item of items) {
    if (delicate.has(item.colour) && item.pegs === 1 && item.special?.piece !== 'twoTone') {
      item.kind = rng.next() < 0.5 ? 'dress' : 'shirt';
    }
  }
  const raw = {
    version: 1,
    id: `random-${String(seed)}`,
    difficulty: 'normal',
    colours: used,
    board: { width: 1000, height: 1000 },
    activeLines: Math.min(options.activeLines, lines.length),
    basketSlots: options.basketSlots ?? 5,
    lines: finalLines,
    items,
    ...(cats.length > 0 ? { cats } : {}),
    ...(options.wind === true ? { wind: true } : {}),
    ...(hamper === undefined ? {} : { hamper }),
  };
  // Cats and knots can leave nothing to tap at the start: take cats away, then knots, until a tap is left.
  for (;;) {
    try {
      return loadLevel(raw);
    } catch (error) {
      if (!(error instanceof LevelError) || !error.message.includes('nothing can be tapped'))
        throw error;
      if (cats.length > 0) {
        cats.pop();
        if (cats.length === 0) delete (raw as { cats?: unknown }).cats;
        continue;
      }
      const knot = items.find(
        (item) => (item as { special?: { piece: string } }).special?.piece === 'knotted',
      );
      if (knot === undefined) throw error;
      const partner = (knot as { special?: { params?: { partner?: string } } }).special?.params
        ?.partner;
      for (const item of items) {
        if (item === knot || item.id === partner) delete (item as { special?: unknown }).special;
      }
    }
  }
}
