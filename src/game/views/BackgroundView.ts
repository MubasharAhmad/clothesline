import type { DisplayConfig } from '@config/schemas';
import { coverFit, type LayoutSpec, type Rect } from '@layout/index';
import { Display, type GameObjects, type Scene } from 'phaser';

type BackgroundArt = DisplayConfig['background'];

// Placeholder hills, drawn in art units; real world art replaces this in Phase 20.
const farHillCentre = 0.25;
const nearHillCentre = 0.75;
const farHillWidthShare = 0.7;
const nearHillWidthShare = 0.9;
const farHillRise = 0.18;
const nearHillRise = 0.12;

function colour(hex: string): number {
  return Display.Color.HexStringToColor(hex).color;
}

/**
 * A background that fills the whole viewport, behind notches and system bars,
 * cropping at the edges and keeping its central keep box visible.
 */
export class BackgroundView {
  private readonly art: BackgroundArt;
  private readonly graphics: GameObjects.Graphics;
  private placed: Rect = { x: 0, y: 0, w: 0, h: 0 };

  constructor(scene: Scene, art: BackgroundArt) {
    this.art = art;
    this.graphics = scene.add.graphics().setDepth(-1);
    this.draw();
  }

  /** Where the art sits now, in CSS px. */
  get bounds(): Rect {
    return { ...this.placed };
  }

  /** Covers the layout's full viewport (not just the safe area). */
  layout(spec: LayoutSpec): void {
    const fit = coverFit(this.art, spec.viewport);
    this.placed = fit.rect;
    this.graphics.setPosition(fit.rect.x, fit.rect.y).setScale(fit.scale);
  }

  destroy(): void {
    this.graphics.destroy();
  }

  private draw(): void {
    const { width, height, horizon, sun } = this.art;
    const g = this.graphics;
    const groundY = height * horizon;
    g.fillStyle(colour(this.art.skyColour));
    g.fillRect(0, 0, width, height);
    g.fillStyle(colour(this.art.sunColour));
    g.fillCircle(sun.x, sun.y, sun.radius);
    g.fillStyle(colour(this.art.farHillColour));
    g.fillEllipse(
      width * farHillCentre,
      groundY,
      width * farHillWidthShare,
      height * farHillRise * 2,
    );
    g.fillStyle(colour(this.art.hillColour));
    g.fillEllipse(
      width * nearHillCentre,
      groundY,
      width * nearHillWidthShare,
      height * nearHillRise * 2,
    );
    g.fillStyle(colour(this.art.groundColour));
    g.fillRect(0, groundY, width, height - groundY);
  }
}
