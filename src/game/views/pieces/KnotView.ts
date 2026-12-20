import type { ArtConfig } from '@config/index';
import { partnerOf } from '@core/index';
import { boardRectToCss, type Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { hex } from '../../assets/palette';
import type { BoardModel } from '../../model/boardModel';
import type { BoardGeometry } from '../../model/placement';

// Knotted items on the pile (FEATURES 5.2, PLAN 7.2): a rope between the two items of each pair
// with a knot in the middle, drawn over both while both are still on the pile.

export class KnotView {
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly ropes = new Map<string, GameObjects.Graphics>();

  constructor(scene: Scene, art: ArtConfig) {
    this.scene = scene;
    this.art = art;
  }

  /** Pairs whose rope shows now (the two ids, sorted), for tests. */
  get shown(): string[] {
    return [...this.ropes].filter(([, rope]) => rope.visible).map(([pair]) => pair);
  }

  /** Draws a rope for every pair with both items on the pile; `depthOf` gives an item's depth. */
  draw(model: BoardModel, geom: BoardGeometry, depthOf: (id: string) => number): void {
    const drawn = new Set<string>();
    for (const [id, info] of model.items) {
      const partner = partnerOf({ special: { piece: info.piece, params: info.params } });
      if (partner === undefined || id > partner) continue;
      const other = model.items.get(partner);
      const pair = `${id}+${partner}`;
      const both = model.places.get(id)?.at === 'pile' && model.places.get(partner)?.at === 'pile';
      if (other === undefined || !both) continue;
      drawn.add(pair);
      const rope = this.rope(pair);
      rope.setVisible(true).setDepth(Math.max(depthOf(id), depthOf(partner)) + 0.5);
      this.drawRope(rope, boardRectToCss(geom.fit, info), boardRectToCss(geom.fit, other));
    }
    for (const [pair, rope] of this.ropes) if (!drawn.has(pair)) rope.setVisible(false);
  }

  private drawRope(rope: GameObjects.Graphics, a: Rect, b: Rect): void {
    const ax = a.x + a.w / 2;
    const ay = a.y + a.h / 2;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const width = Math.max(2, Math.min(a.w, b.w) * this.art.pieces.knotWidth);
    const colour = hex(this.art.pieces.knotColour);
    rope.clear();
    rope.lineStyle(width, colour, 1).lineBetween(ax, ay, bx, by);
    rope.fillStyle(colour, 1).fillCircle((ax + bx) / 2, (ay + by) / 2, width * 1.6);
  }

  private rope(pair: string): GameObjects.Graphics {
    let rope = this.ropes.get(pair);
    if (rope === undefined) {
      rope = this.scene.add.graphics().setName(`knot:${pair}`);
      this.ropes.set(pair, rope);
    }
    return rope;
  }
}
