// The piece plug-in interface (PLAN 6.1, AGENTS.md rule 7). Special pieces add their rules here
// instead of growing commands.ts or game.ts. Two kinds of plug-in:
// - an item piece decides how one kind of item behaves (its pegs, the lines that take it, where
//   a tap sends it, whether it may jump from the basket to a line);
// - a level piece acts on the whole level (revealing face-down items, the wash tub, birds on
//   lines): it can hold items, block taps and react to moves and dried lines.

import type { GameEvent } from '../events';
import type { Colour, GameState, Item, ItemKind, LevelData, Line, PegCount } from '../types';

/** Where a tap sends an item. "hold" gives it to a level piece (for example the wash tub). */
export type TapRoute =
  { to: 'line'; slot: number } | { to: 'basket' } | { to: 'hold'; piece: string };

/** The working copy of the state a hook may change, and the events of the action so far. */
export interface PieceContext {
  state: GameState;
  events: GameEvent[];
  /** Set once a line has dried during the action (a move that dries a line can't be undone). */
  dried?: boolean;
  /** Dries every full line from a slot on, as a tap does; given by the command. */
  settle?: (slot: number) => void;
}

/** Rules for one kind of item (FEATURES 5.1, 5.2). The basic item is one too. */
export interface ItemPiece {
  /** The name level files use in `special.piece`; "basic" for plain items. */
  readonly name: string;
  /** Pegs the item always takes, or undefined to use the level file's value. */
  readonly pegs?: PegCount;
  /** Kinds the item may be drawn as, or undefined for any kind. */
  readonly kinds?: readonly ItemKind[];
  /** True when the item's colours must stay as written (face-down shuffles skip it). */
  readonly fixedColour?: boolean;
  /** True when a level piece holds the item from the start (a rack), so it is not on the pile. */
  readonly offPile?: boolean;
  /** Extra level-file checks for one item (its params); throws CheckError naming the field. */
  checkItem?(item: Item, level: LevelData, path: string): void;
  /** Colours of the lines that take the item. */
  lineColours(item: Item): readonly Colour[];
  /** True when the item may jump from the basket onto a line that gains room. */
  autoMoves(item: Item): boolean;
  /** Where a tap sends the item, or undefined for the usual rule: a line, else the basket. */
  route?(item: Item, state: GameState): TapRoute | undefined;
  /**
   * Pile items that move with this one when it is tapped (a knot partner). They must be free
   * too for the tap to work, and they move right after it, each by its own route.
   */
  companions?(item: Item, state: GameState): Item[];
}

/** Rules that act on the whole level. Every hook is optional. */
export interface LevelPiece {
  readonly name: string;
  /** Sets up the piece's state at the start of a level (after the pile is built). */
  init?(state: GameState, level: LevelData): void;
  /** Level-file checks for the whole level; throws CheckError naming the field. */
  checkLevel?(level: LevelData): void;
  /** True when the piece stops a pile item being tapped (the tap wobbles). */
  blocksTap?(item: Item, state: GameState): boolean;
  /** Items the piece holds outside the pile, the lines and the basket. */
  held?(state: GameState): Item[];
  /** Held items that can be tapped now. */
  tappable?(state: GameState): Item[];
  /** Takes a tappable held item out of the piece; returns it, or undefined. */
  take?(state: GameState, id: string): Item | undefined;
  /** Receives an item a tap routed to this piece. */
  hold?(ctx: PieceContext, item: Item): void;
  /** After items left the pile. */
  onPileChanged?(ctx: PieceContext): void;
  /**
   * After the line in a slot dried, before the next line slides in. `recheck` asks for another
   * slot to be dried if it is now full.
   */
  onLineDried?(ctx: PieceContext, slot: number, recheck: (slot: number) => void): void;
  /** After every move, once lines have settled. `before` is the state before the move. */
  onMove?(ctx: PieceContext, before: GameState, movedId: string): void;
  /** Pegs the piece blocks on a line (they can't be used and the line can't dry). */
  blockedPegs?(line: Line): number;
  /** False when the piece keeps an item off a line it would otherwise fit (a delicates line). */
  accepts?(line: Line, item: Item): boolean;
}
