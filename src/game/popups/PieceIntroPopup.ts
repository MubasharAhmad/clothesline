import type { ArtConfig, LayoutConfig } from '@config/index';
import { t, tOr } from '@i18n/index';
import { inset, type LayoutSpec, rect, type Rect } from '@layout/index';
import { FittedText } from '@ui/text';
import type { GameObjects, Scene } from 'phaser';
import { hex } from '../assets/palette';
import type { Motion } from '../fx/motion';
import { depth } from '../views/depths';
import { type IntroDemo, introDemo } from '../views/pieces/introDemos';

// The first-time introduction of a special piece (FEATURES 5.2, PLAN 6.2): a popup with the
// piece's name, a short looping demo of what it does, one sentence of rules and "Got it". A
// level names the piece it introduces in its `intro` field; taps on the board wait until the
// popup closes. Which intros were seen is kept for the session until the save exists (Phase 9).

const titleSize = 28;
const textSize = 20;
const buttonTextSize = 22;
const cornerRadius = 16;
/** Shares of the popup body: title on top, the demo, then the rule text. */
const titleShare = 0.18;
const demoShare = 0.42;

export class PieceIntroPopup {
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly motion: Motion;
  private readonly dim: GameObjects.Graphics;
  private readonly panel: GameObjects.Graphics;
  private readonly title: FittedText;
  private readonly text: FittedText;
  private readonly button: GameObjects.Graphics;
  private readonly label: FittedText;
  private readonly zone: GameObjects.Zone;
  private demo: IntroDemo = { objects: [], tweens: [] };
  private piece: string | undefined;
  private buttonRect: Rect = rect(0, 0, 0, 0);
  private demoBox: Rect = rect(0, 0, 0, 0);
  private readonly onClose: () => void;

  constructor(
    scene: Scene,
    art: ArtConfig,
    textSizes: LayoutConfig['text'],
    textColour: string,
    motion: Motion,
    onClose: () => void,
  ) {
    this.scene = scene;
    this.art = art;
    this.motion = motion;
    this.dim = scene.add.graphics().setDepth(depth.overlay);
    this.panel = scene.add.graphics().setDepth(depth.overlay);
    this.title = new FittedText(
      scene,
      '',
      { size: titleSize, colour: textColour, bold: true },
      textSizes,
    );
    this.title.object.setName('introTitle').setDepth(depth.overlay);
    this.text = new FittedText(scene, '', { size: textSize, colour: textColour }, textSizes);
    this.text.object.setName('introText').setDepth(depth.overlay);
    this.button = scene.add.graphics().setDepth(depth.overlay);
    this.label = new FittedText(
      scene,
      t('intro.button'),
      { size: buttonTextSize, colour: art.buttonTextColour, bold: true },
      textSizes,
    );
    this.label.object.setName('introButtonLabel').setDepth(depth.overlay);
    this.zone = scene.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setName('introButton')
      .setDepth(depth.overlay)
      .setInteractive();
    this.onClose = onClose;
    this.zone.on('pointerup', () => {
      this.close();
    });
    this.setVisible(false);
  }

  /** The piece being introduced, or undefined when closed. */
  get shown(): string | undefined {
    return this.piece;
  }

  /** "Got it": closes the intro and lets the level start (a tap, or Enter on the keyboard). */
  close(): void {
    if (!this.visible) return;
    this.hide();
    this.onClose();
  }

  get visible(): boolean {
    return this.piece !== undefined;
  }

  /** Middle of "Got it" in CSS px, for tests that press it. */
  get buttonCentre(): { x: number; y: number } {
    return {
      x: this.buttonRect.x + this.buttonRect.w / 2,
      y: this.buttonRect.y + this.buttonRect.h / 2,
    };
  }

  /** The demo's box and how many objects it drew, for tests. */
  get demoInfo(): { box: Rect; objects: number } {
    return { box: this.demoBox, objects: this.demo.objects.length };
  }

  /** Shows a piece's intro; `values` fill `{name}` slots in its text (such as the wash moves). */
  show(piece: string, values: Readonly<Record<string, string>> = {}): void {
    this.piece = piece;
    this.title.setText(tOr(`intro.${piece}.title`, piece));
    let text = tOr(`intro.${piece}.text`, '');
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, value);
    this.text.setText(text);
    this.setVisible(true);
  }

  hide(): void {
    this.piece = undefined;
    this.clearDemo();
    this.setVisible(false);
  }

  destroy(): void {
    this.clearDemo();
  }

  /** Places the popup from a popup layout and restarts its demo in the new box. */
  layout(popup: LayoutSpec, renderScale: number): void {
    if (this.piece === undefined) return;
    const view = popup.viewport;
    this.dim
      .clear()
      .fillStyle(hex(this.art.dimColour), this.art.dimAlpha)
      .fillRect(view.x, view.y, view.w, view.h);
    const panel = popup.column;
    this.panel
      .clear()
      .fillStyle(hex(this.art.panelColour))
      .fillRoundedRect(panel.x, panel.y, panel.w, panel.h, cornerRadius);
    const body = popup.regions.body ?? panel;
    const titleBox = rect(body.x, body.y, body.w, body.h * titleShare);
    const demoBox = rect(body.x, titleBox.y + titleBox.h, body.w, body.h * demoShare);
    const textBox = rect(
      body.x,
      demoBox.y + demoBox.h,
      body.w,
      body.y + body.h - (demoBox.y + demoBox.h),
    );
    const fit = { textScale: popup.textScale, renderScale };
    this.title.layout({ box: titleBox, ...fit });
    this.text.layout({ box: textBox, ...fit });
    const button = popup.buttons.find((entry) => entry.id === 'primary')?.rect ?? body;
    this.buttonRect = button;
    this.button
      .clear()
      .fillStyle(hex(this.art.buttonColour))
      .fillRoundedRect(
        button.x,
        button.y,
        button.w,
        button.h,
        Math.min(cornerRadius, button.h / 2),
      );
    this.label.layout({ box: inset(button, Math.min(8, button.h / 4)), ...fit });
    this.zone.setPosition(button.x, button.y).setSize(button.w, button.h);
    this.clearDemo();
    this.demoBox = inset(demoBox, Math.min(demoBox.w, demoBox.h) * 0.05);
    this.demo = introDemo(this.piece, {
      scene: this.scene,
      box: this.demoBox,
      art: this.art,
      motion: this.motion,
      depth: depth.overlay,
    });
  }

  private clearDemo(): void {
    for (const tween of this.demo.tweens) tween.destroy();
    for (const object of this.demo.objects) object.destroy();
    this.demo = { objects: [], tweens: [] };
  }

  private setVisible(visible: boolean): void {
    for (const object of [
      this.dim,
      this.panel,
      this.title.object,
      this.text.object,
      this.button,
      this.label.object,
      this.zone,
    ]) {
      object.setVisible(visible);
    }
  }
}
