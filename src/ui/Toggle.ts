import { type Rect, rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import type { Focusable } from './focus';
import { FittedText } from './text';
import type { UiPlace, UiTheme } from './theme';

// A toggle (PLAN 8.1): a label with an on/off switch. The whole row takes the tap, so the target
// is as big as the row (at least 44 CSS px tall from the layout).

const textSize = 18;
/** Switch size as shares of the row height. */
const trackHeightShare = 0.56;
const trackAspect = 1.8;
const knobInset = 3;
const gap = 12;

export class Toggle implements Focusable {
  readonly id: string;
  private readonly theme: UiTheme;
  private readonly label: FittedText;
  private readonly track: GameObjects.Graphics;
  private readonly zone: GameObjects.Zone;
  private readonly onChange: (on: boolean) => void;
  private on: boolean;
  private box: Rect = rect(0, 0, 0, 0);
  private shown = true;
  private usable = true;

  constructor(
    scene: Scene,
    theme: UiTheme,
    options: {
      id: string;
      label: string;
      on: boolean;
      depth?: number;
      onChange: (on: boolean) => void;
    },
  ) {
    this.id = options.id;
    this.theme = theme;
    this.on = options.on;
    this.onChange = options.onChange;
    const depth = options.depth ?? 0;
    this.label = new FittedText(
      scene,
      options.label,
      { size: textSize, colour: theme.text, align: 'start' },
      theme.sizes,
    );
    this.label.object.setName(`${options.id}Label`).setDepth(depth);
    this.track = scene.add.graphics().setDepth(depth);
    this.zone = scene.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setName(`toggle:${options.id}`)
      .setDepth(depth)
      .setInteractive();
    this.zone.on('pointerup', () => {
      this.activate();
    });
  }

  get focusId(): string {
    return this.id;
  }

  get enabled(): boolean {
    return this.usable;
  }

  get value(): boolean {
    return this.on;
  }

  get rect(): Rect {
    return this.box;
  }

  get centre(): { x: number; y: number } {
    return { x: this.box.x + this.box.w / 2, y: this.box.y + this.box.h / 2 };
  }

  /** Flips the switch and reports the new value. */
  activate(): void {
    if (!this.shown || !this.usable) return;
    this.setValue(!this.on);
    this.onChange(this.on);
  }

  focusRect(): Rect | undefined {
    return this.shown ? this.box : undefined;
  }

  canFocus(): boolean {
    return this.shown && this.usable;
  }

  /** The toggle as a row of a ScrollList. */
  focusables(): Focusable[] {
    return [this];
  }

  /** Sets the switch without reporting a change (for showing a stored setting). */
  setValue(on: boolean): void {
    this.on = on;
    this.draw();
  }

  setEnabled(enabled: boolean): void {
    this.usable = enabled;
    this.setVisible(this.shown);
  }

  layout(box: Rect, place: UiPlace): void {
    this.box = box;
    this.zone.setPosition(box.x, box.y).setSize(box.w, box.h);
    const trackW = box.h * trackHeightShare * trackAspect;
    this.label.layout({
      box: rect(box.x, box.y, Math.max(0, box.w - trackW - gap), box.h),
      ...place,
    });
    this.draw();
    this.setVisible(this.shown);
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    const alpha = this.usable ? 1 : this.theme.disabledAlpha;
    this.label.object.setVisible(visible).setAlpha(alpha);
    this.track.setVisible(visible).setAlpha(alpha);
    this.zone.setVisible(visible);
    if (visible && this.usable) this.zone.setInteractive();
    else this.zone.disableInteractive();
  }

  destroy(): void {
    this.label.destroy();
    this.track.destroy();
    this.zone.destroy();
  }

  private draw(): void {
    const { box, theme } = this;
    const h = box.h * trackHeightShare;
    const w = h * trackAspect;
    const x = box.x + box.w - w;
    const y = box.y + (box.h - h) / 2;
    const r = h / 2;
    this.track
      .clear()
      .fillStyle(this.on ? theme.toggleOn : theme.toggleOff)
      .fillRoundedRect(x, y, w, h, r);
    const knobX = this.on ? x + w - r : x + r;
    this.track.fillStyle(theme.panel).fillCircle(knobX, y + r, r - knobInset);
  }
}
