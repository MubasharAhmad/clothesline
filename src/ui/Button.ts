import { inset, type Rect, rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import type { Focusable } from './focus';
import { drawIcon, type IconKind } from './icons';
import { FittedText } from './text';
import type { UiPlace, UiTheme } from './theme';

// A button (PLAN 8.1): primary (filled, the main action), secondary (light), or icon (a round
// light button with an icon). It fills the rectangle it is given, which the layout engine keeps
// at least 44 × 44 CSS px, and answers taps, Enter (through the focus ring) and tests.

export type ButtonStyle = 'primary' | 'secondary' | 'icon';

export interface ButtonOptions {
  /** Names the hit zone (`button:<id>`) for the layout report and tests. */
  id: string;
  style: ButtonStyle;
  label?: string;
  icon?: IconKind;
  /** Wanted label size before Large text, CSS px. */
  textSize?: number;
  depth?: number;
  onPress: () => void;
}

const defaultTextSize = 22;
const radius = 14;
/** Icon share of the button's height when it sits beside a label. */
const iconWithLabel = 0.55;
const labelPadding = 8;
/** Side padding is smaller, so short labels fit narrow buttons (three in a popup row on a phone). */
const sidePadding = 4;
/** An icon sits beside the label only on buttons at least this many heights wide. */
const iconBesideAspect = 2.6;
/** Pressed buttons dim a little while the finger is down. */
const pressedAlpha = 0.8;

export class Button implements Focusable {
  readonly id: string;
  private readonly options: ButtonOptions;
  private readonly theme: UiTheme;
  private readonly bg: GameObjects.Graphics;
  private readonly label: FittedText | undefined;
  private readonly zone: GameObjects.Zone;
  private box: Rect = rect(0, 0, 0, 0);
  private shown = true;
  private usable = true;
  /** Blocked while a popup covers the screen: no taps, but drawn as usual. */
  private blocked = false;
  private iconKind: IconKind | undefined;
  private style: ButtonStyle;

  constructor(scene: Scene, theme: UiTheme, options: ButtonOptions) {
    this.id = options.id;
    this.options = options;
    this.theme = theme;
    this.iconKind = options.icon;
    this.style = options.style;
    const depth = options.depth ?? 0;
    this.bg = scene.add.graphics().setDepth(depth);
    if (options.label !== undefined) {
      const colour = options.style === 'primary' ? theme.primaryText : theme.secondaryText;
      this.label = new FittedText(
        scene,
        options.label,
        { size: options.textSize ?? defaultTextSize, colour, bold: true },
        theme.sizes,
      );
      this.label.object.setName(`${options.id}Label`).setDepth(depth);
    }
    this.zone = scene.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setName(`button:${options.id}`)
      .setDepth(depth)
      .setInteractive();
    this.zone.on('pointerdown', () => {
      if (this.usable) this.bg.setAlpha(pressedAlpha);
    });
    this.zone.on('pointerout', () => {
      this.bg.setAlpha(1);
    });
    this.zone.on('pointerup', () => {
      this.bg.setAlpha(1);
      this.press();
    });
  }

  get focusId(): string {
    return this.id;
  }

  get rect(): Rect {
    return this.box;
  }

  get centre(): { x: number; y: number } {
    return { x: this.box.x + this.box.w / 2, y: this.box.y + this.box.h / 2 };
  }

  get enabled(): boolean {
    return this.usable;
  }

  get visible(): boolean {
    return this.shown;
  }

  get text(): string {
    return this.label?.object.text ?? '';
  }

  /** Presses the button if it can be pressed (taps, Enter and tests all come here). */
  press(): void {
    if (this.shown && this.usable && !this.blocked) this.options.onPress();
  }

  focusRect(): Rect | undefined {
    return this.shown ? this.box : undefined;
  }

  canFocus(): boolean {
    return this.shown && this.usable && !this.blocked;
  }

  activate(): void {
    this.press();
  }

  /** The button as a row of a ScrollList. */
  focusables(): Focusable[] {
    return [this];
  }

  setLabel(text: string): void {
    this.label?.setText(text);
  }

  /** Changes the look, for example the selected tab turning primary. */
  setStyle(style: ButtonStyle): void {
    this.style = style;
    this.label?.object.setColor(
      style === 'primary' ? this.theme.primaryText : this.theme.secondaryText,
    );
    this.draw();
  }

  setIcon(icon: IconKind): void {
    this.iconKind = icon;
    this.draw();
  }

  /** Stops taps while a popup covers the button, without fading it. */
  setBlocked(blocked: boolean): void {
    this.blocked = blocked;
    this.applyState();
  }

  /** A disabled button is drawn faded, takes no taps and is left out of the layout report. */
  setEnabled(enabled: boolean): void {
    this.usable = enabled;
    this.applyState();
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.applyState();
  }

  layout(box: Rect, place: UiPlace): void {
    this.box = box;
    this.zone.setPosition(box.x, box.y).setSize(box.w, box.h);
    this.draw();
    if (this.label !== undefined) {
      const pad = Math.min(labelPadding, box.h / 4);
      let area = rect(box.x + sidePadding, box.y + pad, box.w - 2 * sidePadding, box.h - 2 * pad);
      if (this.iconBeside()) {
        const iconW = box.h * iconWithLabel + labelPadding;
        area = rect(area.x + iconW, area.y, area.w - iconW, area.h);
      }
      this.label.layout({ box: area, textScale: place.textScale, renderScale: place.renderScale });
    }
    this.applyState();
  }

  destroy(): void {
    this.bg.destroy();
    this.label?.destroy();
    this.zone.destroy();
  }

  private draw(): void {
    const { bg, box, theme } = this;
    const style = this.style;
    bg.clear();
    const fill = style === 'primary' ? theme.primary : theme.secondary;
    if (style === 'icon') {
      const r = Math.min(box.w, box.h) / 2;
      bg.fillStyle(fill).fillCircle(box.x + box.w / 2, box.y + box.h / 2, r);
    } else {
      bg.fillStyle(fill).fillRoundedRect(box.x, box.y, box.w, box.h, Math.min(radius, box.h / 2));
    }
    const icon = this.iconKind;
    if (icon === undefined || (this.label !== undefined && !this.iconBeside())) return;
    const iconColour = style === 'primary' ? theme.panel : theme.icon;
    if (this.label === undefined) {
      drawIcon(bg, icon, inset(box, Math.min(box.w, box.h) * 0.18), iconColour, fill);
    } else {
      const size = box.h * iconWithLabel;
      drawIcon(
        bg,
        icon,
        rect(box.x + labelPadding, box.y + (box.h - size) / 2, size, size),
        iconColour,
        fill,
      );
    }
  }

  /** A labelled button shows its icon only when there is room beside the label. */
  private iconBeside(): boolean {
    return this.iconKind !== undefined && this.box.w >= this.box.h * iconBesideAspect;
  }

  private applyState(): void {
    const alpha = this.usable ? 1 : this.theme.disabledAlpha;
    this.bg.setVisible(this.shown).setAlpha(alpha);
    this.label?.object.setVisible(this.shown).setAlpha(alpha);
    this.zone.setVisible(this.shown);
    if (this.shown && this.usable && !this.blocked) this.zone.setInteractive();
    else this.zone.disableInteractive();
  }
}
