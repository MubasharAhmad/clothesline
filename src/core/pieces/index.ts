// The piece registry (PLAN 6.1). Item pieces decide how one item behaves; level pieces act on the
// whole level. Commands and rules call the helpers below and never name a piece.

import type { GameState, Item, LevelData, Line } from '../types';
import { faceDownPiece } from './faceDown';
import type { LevelPiece, PieceContext } from './types';

export * from './types';
export * from './itemPieces';
export { basicItem } from './basic';
export { faceDownPiece } from './faceDown';

/** Every level piece, in the order their hooks run. Phase 6 adds pieces here. */
export const levelPieces: readonly LevelPiece[] = [faceDownPiece];

/** The level piece with this name, or undefined. */
export function levelPieceNamed(name: string): LevelPiece | undefined {
  return levelPieces.find((piece) => piece.name === name);
}

/** Runs every level piece's whole-level check. */
export function checkLevelPieces(level: LevelData): void {
  for (const piece of levelPieces) piece.checkLevel?.(level);
}

/** True when a level piece stops this pile item being tapped. */
export function tapBlocked(item: Item, state: GameState): boolean {
  return levelPieces.some((piece) => piece.blocksTap?.(item, state) === true);
}

/** Items held by level pieces (outside the pile, lines and basket). */
export function heldItems(state: GameState): Item[] {
  return levelPieces.flatMap((piece) => piece.held?.(state) ?? []);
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

/** Pegs level pieces block on a line. */
export function blockedPegs(line: Line): number {
  return levelPieces.reduce((sum, piece) => sum + (piece.blockedPegs?.(line) ?? 0), 0);
}
