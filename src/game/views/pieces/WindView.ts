import type { ArtConfig } from '@config/index';
import { centred, type Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../../assets/frames';
import { hex } from '../../assets/palette';
import type { FxPiece } from '../../fx/lineFx';
import type { Motion } from '../../fx/motion';
import type { BoardModel } from '../../model/boardModel';
import type { BoardGeometry } from '../../model/placement';
import { depth } from '../depths';

// The wind meter in a windy level (FEATURES 5.2, PLAN 7.4): a wind sign over one pip per move
// between gusts, under the next-lines preview. The pips fill as moves go by; when they are all
// full a gust blows across the lines and two of them swap places.

const pipColumns = 4;
const pipEmptyAlpha = 0.3;

export class WindView {
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly every: number;
  private readonly icon: GameObjects.Image;
  private readonly pips: GameObjects.Graphics;
  private box: Rect | undefined;

  constructor(scene: Scene, art: ArtConfig, every: number) {
    this.scene = scene;
    this.art = art;
    this.every = every;
    this.icon = scene.add
      .image(0, 0, placeholderAtlas, partFrames.wind)
      .setDepth(depth.parts)
      .setName('windMeter')
      .setVisible(false);
    this.pips = scene.add.graphics().setDepth(depth.parts);
  }

  /** The meter's box as drawn now, or undefined in a level without wind. */
  get rect(): Rect | undefined {
    return this.box;
  }

  /** Pips filled now (moves made since the last gust), for tests. */
  filled(model: BoardModel): number {
    return model.wind === null ? 0 : this.every - model.wind;
  }

  draw(model: BoardModel, geom: BoardGeometry): void {
    const box = geom.windBox;
    this.box = box;
    this.pips.clear();
    if (box === undefined || model.wind === null) {
      this.icon.setVisible(false);
      return;
    }
    const iconSide = Math.min(box.w, box.h * 0.45) * 0.9;
    const icon = centred({ ...box, h: box.h * 0.45 }, iconSide, iconSide);
    this.icon
      .setVisible(true)
      .setPosition(icon.x + icon.w / 2, icon.y + icon.h / 2)
      .setDisplaySize(icon.w, icon.h)
      .setTint(hex(this.art.pieces.windColour));
    const rows = Math.ceil(this.every / pipColumns);
    const area = { x: box.x, y: box.y + box.h * 0.5, w: box.w, h: box.h * 0.5 };
    const cell = Math.min(area.w / pipColumns, area.h / rows);
    const radius = cell * 0.32;
    const left = area.x + (area.w - cell * pipColumns) / 2;
    const filled = this.filled(model);
    for (let i = 0; i < this.every; i++) {
      const column = i % pipColumns;
      const row = Math.floor(i / pipColumns);
      this.pips
        .fillStyle(hex(this.art.pieces.windColour), i < filled ? 1 : pipEmptyAlpha)
        .fillCircle(left + cell * (column + 0.5), area.y + cell * (row + 0.5), radius);
    }
  }

  /** A gust sweeps across the lines: the wind sign blows from one side to the other. */
  gust(lines: Rect, duration: number, motion: Motion): FxPiece {
    const side = Math.min(lines.h * 0.4, lines.w * 0.25);
    const blow = this.scene.add
      .image(lines.x - side, lines.y + lines.h / 2, placeholderAtlas, partFrames.wind)
      .setDisplaySize(side, side)
      .setTint(hex(this.art.pieces.windColour))
      .setDepth(depth.effects);
    const tween = motion.pick(
      'wind.gust',
      () =>
        this.scene.tweens.add({
          targets: blow,
          x: lines.x + lines.w + side,
          duration,
          ease: 'Sine.easeInOut',
        }),
      () =>
        this.scene.tweens.add({
          targets: blow,
          alpha: { from: 0, to: 1 },
          duration,
          yoyo: true,
        }),
    );
    return {
      tween,
      finish: () => {
        blow.destroy();
      },
    };
  }
}
