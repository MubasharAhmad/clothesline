import type { ArtConfig } from '@config/index';
import { type Rect, rect } from '@layout/index';
import { colour } from '@ui/theme';
import type { GameObjects, Scene } from 'phaser';
import { colourLook } from '../assets/palette';

// The placeholder logo for the splash and Home (PLAN 8.3, 8.4): a washing line between two poles
// with three shirts on it. The real logo comes with the final art (Phase 15).

const shirtColours = ['blue', 'red', 'yellow'] as const;

export class LogoView {
  private readonly g: GameObjects.Graphics;
  private readonly art: ArtConfig;

  constructor(scene: Scene, art: ArtConfig, depth = 0) {
    this.art = art;
    this.g = scene.add.graphics().setDepth(depth).setName('logo');
  }

  /** Draws the logo as big as fits in `box`, keeping its shape (2.4 wide for every 1 tall). */
  layout(box: Rect): void {
    const g = this.g.clear();
    const h = Math.min(box.h, box.w / 2.4);
    const w = h * 2.4;
    const area = rect(box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
    const pole = Math.max(2, w * 0.03);
    g.fillStyle(colour(this.art.poleColour));
    g.fillRect(area.x, area.y, pole, area.h);
    g.fillRect(area.x + area.w - pole, area.y, pole, area.h);
    const ropeY = area.y + area.h * 0.18;
    g.lineStyle(Math.max(1.5, h * 0.03), colour(this.art.ropeColour));
    g.lineBetween(area.x + pole, ropeY, area.x + area.w - pole, ropeY);
    const shirtW = area.w * 0.22;
    const shirtH = area.h * 0.62;
    shirtColours.forEach((name, index) => {
      const cx = area.x + area.w * (0.25 + index * 0.25);
      this.shirt(cx, ropeY, shirtW, shirtH, colourLook(this.art, name).fill);
      g.fillStyle(colour(this.art.pegColour)).fillRect(
        cx - pole / 2,
        ropeY - pole * 1.2,
        pole,
        pole * 2.4,
      );
    });
  }

  setVisible(visible: boolean): void {
    this.g.setVisible(visible);
  }

  destroy(): void {
    this.g.destroy();
  }

  private shirt(cx: number, top: number, w: number, h: number, fill: number): void {
    const g = this.g.fillStyle(fill);
    const body = w * 0.62;
    g.fillRect(cx - body / 2, top, body, h);
    // Sleeves.
    g.fillTriangle(cx - body / 2, top, cx - w / 2, top + h * 0.32, cx - body / 2, top + h * 0.4);
    g.fillTriangle(cx + body / 2, top, cx + w / 2, top + h * 0.32, cx + body / 2, top + h * 0.4);
  }
}
