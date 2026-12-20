import { inset, type LayoutSpec, type Rect, rect } from '@layout/index';
import type { Scene } from 'phaser';
import { Button, type ButtonStyle } from './Button';
import type { Focusable } from './focus';
import type { IconKind } from './icons';
import { Panel } from './Panel';
import { FittedText } from './text';
import type { UiPlace, UiTheme } from './theme';

// A popup (PLAN 8.1, RESPONSIVE.md section 4.3): dimmed screen, a panel with a title, a body the
// owner fills, a pinned row of 1 to 3 buttons and an optional close button. The rectangles come
// from the layout engine's popup screen; content that may not fit goes in a ScrollList.

export type PopupButtonId = 'primary' | 'secondary' | 'tertiary';

export interface PopupButton {
  id: PopupButtonId;
  label: string;
  style?: ButtonStyle;
  icon?: IconKind;
  onPress: () => void;
}

/** The popup's rectangles, taken from a popup layout spec. */
export interface PopupFrame {
  viewport: Rect;
  panel: Rect;
  body: Rect;
  buttons: Partial<Record<string, Rect>>;
  place: UiPlace;
}

export function popupFrame(spec: LayoutSpec, renderScale: number): PopupFrame {
  const buttons: Partial<Record<string, Rect>> = {};
  for (const button of spec.buttons) buttons[button.id] = button.rect;
  return {
    viewport: spec.viewport,
    panel: spec.column,
    body: spec.regions.body ?? spec.column,
    buttons,
    place: { textScale: spec.textScale, renderScale },
  };
}

const titleSize = 30;
/** The title takes this share of the body, at most this many CSS px (before Large text). */
const titleShare = 0.3;
const titleMax = 60;
const titleGap = 8;

export class Popup {
  readonly id: string;
  private readonly panel: Panel;
  private readonly titleText: FittedText;
  private readonly buttonMap = new Map<string, Button>();
  private readonly closeButton: Button | undefined;
  private content: Rect = rect(0, 0, 0, 0);
  private shown = false;

  constructor(
    scene: Scene,
    theme: UiTheme,
    options: {
      id: string;
      title: string;
      buttons: readonly PopupButton[];
      onClose?: () => void;
      depth: number;
    },
  ) {
    this.id = options.id;
    const depth = options.depth;
    this.panel = new Panel(scene, theme, { dim: true, depth });
    this.titleText = new FittedText(
      scene,
      options.title,
      { size: titleSize, colour: theme.text, bold: true },
      theme.sizes,
    );
    this.titleText.object.setName(`${options.id}Title`).setDepth(depth);
    this.setButtons(scene, theme, options.buttons, depth);
    if (options.onClose !== undefined) {
      this.closeButton = new Button(scene, theme, {
        id: `${options.id}Close`,
        style: 'icon',
        icon: 'close',
        depth,
        onPress: options.onClose,
      });
    }
    this.setVisible(false);
  }

  get visible(): boolean {
    return this.shown;
  }

  get title(): string {
    return this.titleText.object.text;
  }

  /** The body below the title, for the owner's content. */
  get contentBox(): Rect {
    return this.content;
  }

  button(id: string): Button | undefined {
    return this.buttonMap.get(id);
  }

  get close(): Button | undefined {
    return this.closeButton;
  }

  setTitle(text: string): void {
    this.titleText.setText(text);
  }

  /** Buttons in Tab order: the row from left to right, then the close button. */
  focusables(): Focusable[] {
    const row = [...this.buttonMap.values()].filter((button) => button.visible);
    row.sort((a, b) => a.rect.x - b.rect.x);
    return this.closeButton === undefined ? row : [...row, this.closeButton];
  }

  layout(frame: PopupFrame): void {
    this.panel.layout(frame.panel, frame.viewport);
    const body = frame.body;
    const titleH = Math.min(body.h * titleShare, titleMax * frame.place.textScale);
    this.titleText.layout({ box: rect(body.x, body.y, body.w, titleH), ...frame.place });
    this.content = rect(
      body.x,
      body.y + titleH + titleGap,
      body.w,
      Math.max(0, body.h - titleH - titleGap),
    );
    for (const [id, button] of this.buttonMap) {
      const box = frame.buttons[id];
      button.setVisible(this.shown && box !== undefined);
      if (box !== undefined) button.layout(box, frame.place);
    }
    const close = frame.buttons.close;
    if (this.closeButton !== undefined && close !== undefined) {
      this.closeButton.layout(inset(close, 4), frame.place);
    }
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.panel.setVisible(visible);
    this.titleText.object.setVisible(visible);
    for (const button of this.buttonMap.values()) button.setVisible(visible);
    this.closeButton?.setVisible(visible);
  }

  destroy(): void {
    this.panel.destroy();
    this.titleText.destroy();
    for (const button of this.buttonMap.values()) button.destroy();
    this.closeButton?.destroy();
  }

  private setButtons(
    scene: Scene,
    theme: UiTheme,
    buttons: readonly PopupButton[],
    depth: number,
  ): void {
    for (const spec of buttons) {
      this.buttonMap.set(
        spec.id,
        new Button(scene, theme, {
          id: `${this.id}:${spec.id}`,
          style: spec.style ?? (spec.id === 'primary' ? 'primary' : 'secondary'),
          label: spec.label,
          ...(spec.icon === undefined ? {} : { icon: spec.icon }),
          depth,
          onPress: spec.onPress,
        }),
      );
    }
  }
}
