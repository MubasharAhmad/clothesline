import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { nextFocus } from './logic';
import type { UiTheme } from './theme';

// Keyboard focus (PLAN 8.1 and 8.11, RESPONSIVE.md section 7): Tab and Shift+Tab move a visible
// focus ring through the things on screen that can be pressed, Enter presses the one in focus.

/** Something the keyboard can focus and press. */
export interface Focusable {
  /** A name for tests: the button id, or the pile item id. */
  readonly focusId: string;
  /** Where the ring goes, in CSS px; undefined while it is not on screen. */
  focusRect(): Rect | undefined;
  canFocus(): boolean;
  /** True when it could be pressed if it were on screen (a row scrolled out of a list). */
  readonly enabled: boolean;
  /** Presses it, as a tap would. */
  activate(): void;
  /** Brings it on screen first, for a row scrolled out of a list. */
  reveal?(): void;
}

/** A focus target made from functions (a tap zone, a pile item). */
export function focusTarget(
  focusId: string,
  rect: () => Rect | undefined,
  usable: () => boolean,
  activate: () => void,
): Focusable {
  return {
    focusId,
    get enabled() {
      return usable();
    },
    focusRect: rect,
    canFocus: usable,
    activate,
  };
}

/** Drawn over everything, so the ring shows above popups. */
const ringDepth = 20_000;
/** Gap between the target and the ring, CSS px. */
const ringGap = 3;

export class FocusManager {
  private readonly ring: GameObjects.Graphics;
  private readonly theme: UiTheme;
  private readonly targets: () => Focusable[];
  private current: Focusable | undefined;

  /** `targets` lists what can be focused now, in Tab order (a popup's buttons while one is open). */
  constructor(scene: Scene, theme: UiTheme, targets: () => Focusable[]) {
    this.theme = theme;
    this.targets = targets;
    this.ring = scene.add.graphics().setDepth(ringDepth).setName('focusRing');
    // A tap means the player uses the pointer, so the ring goes away until the next Tab.
    scene.input.on('pointerdown', () => {
      this.clear();
    });
  }

  /** Id of the focused target, or null. */
  get focusedId(): string | null {
    return this.current?.focusId ?? null;
  }

  /** Moves the focus one step forward (Tab) or back (Shift+Tab). */
  move(step: 1 | -1): void {
    const list = this.targets();
    const index = this.current === undefined ? -1 : list.indexOf(this.current);
    const next = nextFocus(
      list.map((target) => target.canFocus()),
      index,
      step,
    );
    this.current = next < 0 ? undefined : list[next];
    this.current?.reveal?.();
    this.refresh();
  }

  /** Presses the focused target; false when nothing usable has focus. */
  activate(): boolean {
    const target = this.current;
    if (target === undefined || !target.canFocus() || !this.targets().includes(target)) {
      this.clear();
      return false;
    }
    target.activate();
    this.refresh();
    return true;
  }

  clear(): void {
    this.current = undefined;
    this.ring.clear();
  }

  /** Redraws the ring at the target's place (after a layout or a change on screen). */
  refresh(): void {
    this.ring.clear();
    const target = this.current;
    if (target === undefined) return;
    if (!target.canFocus() || !this.targets().includes(target)) {
      this.current = undefined;
      return;
    }
    const r = target.focusRect();
    if (r === undefined) return;
    const w = this.theme.focusWidth;
    this.ring
      .lineStyle(w, this.theme.focus)
      .strokeRoundedRect(r.x - ringGap, r.y - ringGap, r.w + 2 * ringGap, r.h + 2 * ringGap, 8);
  }
}
