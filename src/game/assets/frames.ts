import type { ItemKind } from '@core/types';

// Frame names in the placeholder atlas (PLAN step 3.1). Shared by the art tool
// (tools/make-placeholder-art.ts) and the game, so the two can't drift apart.
// No runtime imports: Node runs the tool straight from these sources.

/** Colour-blind patterns (FEATURES 20), one per colour; "plain" draws nothing. */
export const patterns = [
  'stripes',
  'dots',
  'stars',
  'checks',
  'waves',
  'zigzag',
  'hearts',
  'triangles',
  'plain',
  'crosshatch',
] as const;

export type PatternName = (typeof patterns)[number];

/** Texture key of the placeholder atlas. */
export const placeholderAtlas = 'placeholder';

/** Greyscale clothing shape, tinted with the item's colour. */
export function itemFrame(kind: ItemKind): string {
  return `item-${kind}`;
}

/** White pattern drawn inside one clothing shape; undefined for "plain". */
export function patternFrame(kind: ItemKind, pattern: PatternName): string | undefined {
  return pattern === 'plain' ? undefined : `pattern-${kind}-${pattern}`;
}

/** Small round pattern icon for line tags; undefined for "plain". */
export function iconFrame(pattern: PatternName): string | undefined {
  return pattern === 'plain' ? undefined : `icon-${pattern}`;
}

/** Other frames: face-down item, line parts, basket slot and simple UI shapes. */
export const partFrames = {
  crumpled: 'crumpled',
  tag: 'tag',
  peg: 'peg',
  pole: 'pole',
  slot: 'slot',
  star: 'star',
  pause: 'pause',
  booster: 'booster',
  /** Effects (Phase 4): sun glint, steam puff, confetti scrap, coin. */
  glint: 'glint',
  puff: 'puff',
  scrap: 'scrap',
  coin: 'coin',
  /** Special pieces (Phase 6): laundry bag, wash tub, bird on a line. */
  bag: 'bag',
  tub: 'tub',
  bird: 'bird',
  /** Special pieces (Phase 7): sleeping cat, clothes hanger, mystery hamper, frost and wind. */
  cat: 'cat',
  hanger: 'hanger',
  hamper: 'hamper',
  flake: 'flake',
  wind: 'wind',
} as const;

/** Every frame the atlas must hold, for the tool and the atlas check. */
export function allFrames(kinds: readonly ItemKind[]): string[] {
  const names: string[] = [];
  for (const kind of kinds) {
    names.push(itemFrame(kind));
    for (const pattern of patterns) {
      const frame = patternFrame(kind, pattern);
      if (frame !== undefined) names.push(frame);
    }
  }
  for (const pattern of patterns) {
    const frame = iconFrame(pattern);
    if (frame !== undefined) names.push(frame);
  }
  names.push(...Object.values(partFrames));
  return names;
}
