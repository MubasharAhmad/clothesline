import type { Focusable } from '@ui/focus';
import type { PopupFrame } from '@ui/Popup';
import { PopupQueue, type Queued } from './PopupQueue';

// Shows a screen's popups one at a time (PLAN 8.2, FEATURES 16.3) through a PopupQueue, lays the
// open one out from the popup layout, and tells the screen when a popup opens or closes so it can
// stop or restart its own taps.

/** How the layout engine should shape the popup: buttons in its row, and a close button. */
export interface PopupShape {
  buttons: number;
  close: boolean;
}

/** What a popup shows, for tests: its title, the middle of each button and any extra text. */
export interface PopupInfo {
  id: string;
  title: string;
  buttons: Record<string, { x: number; y: number }>;
  text: Record<string, string>;
}

export interface ScenePopup extends Queued {
  readonly shape: PopupShape;
  show(): void;
  hide(): void;
  layout(frame: PopupFrame): void;
  focusables(): Focusable[];
  /** What Enter does with nothing in focus: the popup's main button. */
  mainAction(): void;
  info(): PopupInfo;
}

export class PopupHost {
  private readonly queue = new PopupQueue<ScenePopup>();
  private readonly frameFor: (shape: PopupShape) => PopupFrame;
  private readonly onChange: (open: ScenePopup | undefined) => void;

  constructor(
    frameFor: (shape: PopupShape) => PopupFrame,
    onChange: (open: ScenePopup | undefined) => void = () => undefined,
  ) {
    this.frameFor = frameFor;
    this.onChange = onChange;
  }

  get current(): ScenePopup | undefined {
    return this.queue.open;
  }

  get waiting(): readonly ScenePopup[] {
    return this.queue.pending;
  }

  /** Opens a popup now, or after the ones before it close. */
  open(popup: ScenePopup): void {
    if (this.queue.request(popup) === 'shown') this.present(popup);
  }

  /** Closes the open popup (only if it is `popup`, when given) and opens the next one. */
  close(popup?: ScenePopup): void {
    const current = this.queue.open;
    if (current === undefined || (popup !== undefined && popup !== current)) return;
    current.hide();
    const next = this.queue.close();
    if (next === undefined) this.onChange(undefined);
    else this.present(next);
  }

  /** Lays the open popup out again (after a resize, or when it changed its buttons). */
  relayout(): void {
    const current = this.queue.open;
    if (current !== undefined) current.layout(this.frameFor(current.shape));
  }

  focusables(): Focusable[] {
    return this.queue.open?.focusables() ?? [];
  }

  private present(popup: ScenePopup): void {
    popup.show();
    popup.layout(this.frameFor(popup.shape));
    this.onChange(popup);
  }
}
