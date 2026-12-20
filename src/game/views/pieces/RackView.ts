import type { ArtConfig } from '@config/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { hex } from '../../assets/palette';
import type { BoardGeometry } from '../../model/placement';
import { rackItemRect } from '../../model/placement';
import { depth } from '../depths';

// The clothes rack beside the pile (FEATURES 5.2, PLAN 7.3): a wooden stand with a hook for each
// place; items hang in a column and only the bottom one can be taken, so its hook is marked.

export class RackView {
  private readonly art: ArtConfig;
  private readonly frame: GameObjects.Graphics;
  private area: Rect | undefined;

  constructor(scene: Scene, art: ArtConfig) {
    this.art = art;
    this.frame = scene.add.graphics().setDepth(depth.parts).setName('clothesRack');
  }

  /** The rack's region as drawn now, or undefined in a level without a rack. */
  get rect(): Rect | undefined {
    return this.area;
  }

  draw(geom: BoardGeometry): void {
    const rack = geom.rack;
    this.area = rack;
    this.frame.clear();
    if (rack === undefined) {
      this.frame.setVisible(false);
      return;
    }
    this.frame.setVisible(true);
    const wood = hex(this.art.pieces.rackColour);
    const row = rack.w > rack.h;
    const post = Math.max(3, Math.min(rack.w, rack.h) * 0.06);
    this.frame.fillStyle(wood, 1);
    if (row) {
      // Lying as a row (landscape-compact): a rail along the top with a post at each end.
      this.frame.fillRect(rack.x, rack.y, rack.w, post);
      this.frame.fillRect(rack.x, rack.y, post, rack.h);
      this.frame.fillRect(rack.x + rack.w - post, rack.y, post, rack.h);
    } else {
      // Standing as a column: a centre post on a foot.
      const centre = rack.x + rack.w / 2;
      this.frame.fillRect(centre - post / 2, rack.y, post, rack.h);
      this.frame.fillRect(rack.x + rack.w * 0.15, rack.y + rack.h - post, rack.w * 0.7, post);
    }
    // A hook over each place; the one taken next is marked.
    for (let i = 0; i < geom.rackCells; i++) {
      const cell = rackItemRect(rack, geom.rackCells, i);
      const x = row ? cell.x + cell.w / 2 : rack.x + rack.w / 2;
      const y = row ? rack.y + post : cell.y - post * 0.2;
      this.frame.fillStyle(i === 0 ? hex(this.art.fx.glintColour) : wood, 1);
      this.frame.fillCircle(x, y, post * (i === 0 ? 1.2 : 0.8));
    }
  }
}
