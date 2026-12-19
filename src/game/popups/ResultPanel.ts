import type { ArtConfig, LayoutConfig } from '@config/index';
import { inset, type LayoutSpec, rect, type Rect } from '@layout/index';
import { FittedText } from '@ui/text';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';
import { hex } from '../assets/palette';
import { depth } from '../views/depths';

// Temporary win and lose panels (PLAN step 3.8): win shows the stars and Next,
// lose shows why and Retry. The real popups with coins, continue and lives
// come with the screen flow (Phase 8).

export interface ResultContent {
  title: string;
  /** Stars earned (1 to 3), or 0 for a loss: no stars are shown then. */
  stars: number;
  button: string;
}

const titleSize = 32;
const buttonTextSize = 22;
/** Share of the body the title uses when stars are shown under it. */
const titleShare = 0.45;
const starCount = 3;
const starGapShare = 0.15;
const maxStarSize = 72;
const cornerRadius = 16;
const emptyStarAlpha = 0.6;

export class ResultPanel {
  private readonly dim: GameObjects.Graphics;
  private readonly panel: GameObjects.Graphics;
  private readonly title: FittedText;
  private readonly stars: GameObjects.Image[] = [];
  private readonly button: GameObjects.Graphics;
  private readonly label: FittedText;
  private readonly zone: GameObjects.Zone;
  private readonly art: ArtConfig;
  private content: ResultContent | undefined;
  private buttonRect: Rect = rect(0, 0, 0, 0);

  constructor(
    scene: Scene,
    art: ArtConfig,
    text: LayoutConfig['text'],
    textColour: string,
    onButton: () => void,
  ) {
    this.art = art;
    this.dim = scene.add.graphics().setDepth(depth.overlay);
    this.panel = scene.add.graphics().setDepth(depth.overlay);
    this.title = new FittedText(
      scene,
      '',
      { size: titleSize, colour: textColour, bold: true },
      text,
    );
    this.title.object.setName('resultTitle').setDepth(depth.overlay);
    for (let i = 0; i < starCount; i += 1) {
      this.stars.push(
        scene.add.image(0, 0, placeholderAtlas, partFrames.star).setDepth(depth.overlay),
      );
    }
    this.button = scene.add.graphics().setDepth(depth.overlay);
    this.label = new FittedText(
      scene,
      '',
      { size: buttonTextSize, colour: art.buttonTextColour, bold: true },
      text,
    );
    this.label.object.setName('resultButtonLabel').setDepth(depth.overlay);
    this.zone = scene.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setName('resultButton')
      .setDepth(depth.overlay)
      .setInteractive();
    this.zone.on('pointerup', onButton);
    this.setVisible(false);
  }

  get visible(): boolean {
    return this.content !== undefined;
  }

  /** What the panel shows, for tests. */
  get shown(): ResultContent | undefined {
    return this.content;
  }

  /** Middle of the button in CSS px, for tests that press it. */
  get buttonCentre(): { x: number; y: number } {
    return {
      x: this.buttonRect.x + this.buttonRect.w / 2,
      y: this.buttonRect.y + this.buttonRect.h / 2,
    };
  }

  show(content: ResultContent): void {
    this.content = content;
    this.title.setText(content.title);
    this.label.setText(content.button);
    this.setVisible(true);
  }

  /** Places the panel from a popup layout; `viewport` is the whole screen for the dimmed backdrop. */
  layout(popup: LayoutSpec, renderScale: number): void {
    const art = this.art;
    const view = popup.viewport;
    this.dim
      .clear()
      .fillStyle(hex(art.dimColour), art.dimAlpha)
      .fillRect(view.x, view.y, view.w, view.h);
    const panel = popup.column;
    this.panel
      .clear()
      .fillStyle(hex(art.panelColour))
      .fillRoundedRect(panel.x, panel.y, panel.w, panel.h, cornerRadius);
    const body = popup.regions.body ?? panel;
    const stars = this.content?.stars ?? 0;
    const titleBox = stars > 0 ? rect(body.x, body.y, body.w, body.h * titleShare) : body;
    this.title.layout({ box: titleBox, textScale: popup.textScale, renderScale });
    this.layoutStars(rect(body.x, titleBox.y + titleBox.h, body.w, body.h - titleBox.h), stars);
    const button = popup.buttons.find((entry) => entry.id === 'primary')?.rect ?? body;
    this.buttonRect = button;
    this.button
      .clear()
      .fillStyle(hex(art.buttonColour))
      .fillRoundedRect(
        button.x,
        button.y,
        button.w,
        button.h,
        Math.min(cornerRadius, button.h / 2),
      );
    this.label.layout({
      box: inset(button, Math.min(8, button.h / 4)),
      textScale: popup.textScale,
      renderScale,
    });
    this.zone.setPosition(button.x, button.y).setSize(button.w, button.h);
  }

  private layoutStars(area: Rect, earned: number): void {
    const size = Math.min(
      maxStarSize,
      area.h,
      area.w / (starCount + (starCount - 1) * starGapShare),
    );
    const gap = size * starGapShare;
    const total = starCount * size + (starCount - 1) * gap;
    this.stars.forEach((star, index) => {
      star.setVisible(this.visible && earned > 0);
      star
        .setPosition(
          area.x + (area.w - total) / 2 + index * (size + gap) + size / 2,
          area.y + area.h / 2,
        )
        .setDisplaySize(size, size)
        .setTint(hex(index < earned ? this.art.starColour : this.art.starEmptyColour))
        .setAlpha(index < earned ? 1 : emptyStarAlpha);
    });
  }

  private setVisible(visible: boolean): void {
    for (const object of [
      this.dim,
      this.panel,
      this.title.object,
      this.button,
      this.label.object,
      this.zone,
    ]) {
      object.setVisible(visible);
    }
    for (const star of this.stars) star.setVisible(visible && (this.content?.stars ?? 0) > 0);
  }
}
