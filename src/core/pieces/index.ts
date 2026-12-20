// The piece registry (PLAN 6.1). Item pieces decide how one item behaves; level pieces act on the
// whole level. Commands and rules call the helpers below and never name a piece.

import { isCovered } from '../board';
import { CheckError } from '../check';
import type { GameState, Item, LevelData, Line } from '../types';
import { faceDownPiece } from './faceDown';
import { washTub } from './washTub';
import { birdPiece } from './bird';
import { catPiece } from './cat';
import { rackPiece } from './rack';
import { delicatesPiece } from './delicates';
import { hamperPiece } from './hamper';
import { frostPiece } from './frost';
import { windPiece } from './wind';
import { companionsOf } from './itemPieces';
import type { LevelPiece, PieceContext } from './types';

export * from './types';
export * from './itemPieces';
export { basicItem } from './basic';
export { faceDownPiece } from './faceDown';
export { sockPair } from './sockPair';
export { bigTowel } from './bigTowel';
export { bagOf, bagSize, hiddenInBag, laundryBag } from './laundryBag';
export { isMuddy, muddyItem } from './muddy';
export { washTub } from './washTub';
export { secondColour, twoTone } from './twoTone';
export { knotted, partnerOf } from './knotted';
export { rackItem, rackOrder, rackPiece, rackSize } from './rack';
export { windPiece } from './wind';
export { frostPiece } from './frost';
export { delicatesPiece, hangerKinds, onHanger } from './delicates';
export { hamperItem, hamperPiece, hamperSize, inHamper } from './hamper';
export { birdPiece } from './bird';
export { catPiece } from './cat';

/** Every level piece, in the order their hooks run. Phase 6 adds pieces here. */
export const levelPieces: readonly LevelPiece[] = [
  faceDownPiece,
  washTub,
  birdPiece,
  catPiece,
  rackPiece,
  frostPiece,
  windPiece,
  delicatesPiece,
  hamperPiece,
];

/**
 * Pieces a level can introduce with its `intro` field (FEATURES 5.2: a short animated
 * introduction the first time a piece appears), and how to tell that a level has the piece.
 * Each Phase 6 and 7 step adds its piece.
 */
export const pieceIntros: Readonly<Record<string, (level: LevelData) => boolean>> = {
  faceDown: (level) => level.items.some((item) => item.faceDown),
  sockPair: (level) => level.items.some((item) => item.special?.piece === 'sockPair'),
  bigTowel: (level) => level.items.some((item) => item.special?.piece === 'bigTowel'),
  laundryBag: (level) => level.items.some((item) => item.special?.piece === 'laundryBag'),
  muddy: (level) => level.items.some((item) => item.special?.piece === 'muddy'),
  twoTone: (level) => level.items.some((item) => item.special?.piece === 'twoTone'),
  bird: (level) => level.lines.some((line) => line.bird === true),
  knotted: (level) => level.items.some((item) => item.special?.piece === 'knotted'),
  rack: (level) => level.items.some((item) => item.special?.piece === 'rack'),
  wind: (level) => level.wind === true,
  frost: (level) => level.lines.some((line) => line.frozen === true),
  delicates: (level) => level.lines.some((line) => line.delicates === true),
  hamper: (level) => level.items.some((item) => item.special?.piece === 'hamper'),
  cat: (level) => (level.cats?.length ?? 0) > 0,
};

/** Names a level's `intro` field may use. */
export const introNames: readonly string[] = Object.keys(pieceIntros);

/** Checks a level's `intro` field: a known piece that the level has. Throws CheckError. */
export function checkIntro(level: LevelData): void {
  if (level.intro === undefined) return;
  const has = pieceIntros[level.intro];
  if (has === undefined) {
    throw new CheckError(
      `level.intro must be one of ${introNames.map((name) => `"${name}"`).join(', ')}, got "${level.intro}"`,
    );
  }
  if (!has(level)) throw new CheckError(`level.intro is "${level.intro}" but the level has none`);
}

/** The level piece with this name, or undefined. */
export function levelPieceNamed(name: string): LevelPiece | undefined {
  return levelPieces.find((piece) => piece.name === name);
}

/** Runs every level piece's start hook on a new game state. */
export function startLevelPieces(state: GameState, level: LevelData): void {
  for (const piece of levelPieces) piece.init?.(state, level);
}

/** Runs every level piece's whole-level check and the intro check. */
export function checkLevelPieces(level: LevelData): void {
  for (const piece of levelPieces) piece.checkLevel?.(level);
  checkIntro(level);
}

/** True when a level piece stops this pile item being tapped. */
export function tapBlocked(item: Item, state: GameState): boolean {
  return levelPieces.some((piece) => piece.blocksTap?.(item, state) === true);
}

/** Items held by level pieces (outside the pile, lines and basket). */
export function heldItems(state: GameState): Item[] {
  return levelPieces.flatMap((piece) => piece.held?.(state) ?? []);
}

/**
 * True when a pile item can be tapped now: nothing covers it and no level piece blocks it, and
 * the same holds for the items that move with it (a knot partner).
 */
export function pileTappable(item: Item, state: GameState): boolean {
  const free = (it: Item): boolean => !isCovered(it, state.pile) && !tapBlocked(it, state);
  return free(item) && companionsOf(item, state).every(free);
}

/** Held items that can be tapped now. */
export function tappableHeld(state: GameState): Item[] {
  return levelPieces.flatMap((piece) => piece.tappable?.(state) ?? []);
}

/** Takes a tappable held item out of its piece; returns it, or undefined if no piece has it. */
export function takeHeld(state: GameState, id: string): Item | undefined {
  for (const piece of levelPieces) {
    if (!(piece.tappable?.(state) ?? []).some((item) => item.id === id)) continue;
    return piece.take?.(state, id);
  }
  return undefined;
}

/** Gives a tapped item to the level piece a route named. Throws for an unknown piece. */
export function holdItem(ctx: PieceContext, pieceName: string, item: Item): void {
  const piece = levelPieceNamed(pieceName);
  if (piece?.hold === undefined) throw new Error(`no level piece "${pieceName}" holds items`);
  piece.hold(ctx, item);
}

/** Runs every level piece's pile-changed hook. */
export function pileChanged(ctx: PieceContext): void {
  for (const piece of levelPieces) piece.onPileChanged?.(ctx);
}

/** Runs every level piece's line-dried hook. */
export function lineDried(ctx: PieceContext, slot: number, recheck: (slot: number) => void): void {
  for (const piece of levelPieces) piece.onLineDried?.(ctx, slot, recheck);
}

/** Runs every level piece's move hook. */
export function afterMove(ctx: PieceContext, before: GameState, movedId: string): void {
  for (const piece of levelPieces) piece.onMove?.(ctx, before, movedId);
}

/** True when no level piece keeps the item off the line (a delicates line takes only some kinds). */
export function lineAccepts(line: Line, item: Item): boolean {
  return levelPieces.every((piece) => piece.accepts?.(line, item) !== false);
}

/** Pegs level pieces block on a line. */
export function blockedPegs(line: Line): number {
  return levelPieces.reduce((sum, piece) => sum + (piece.blockedPegs?.(line) ?? 0), 0);
}
