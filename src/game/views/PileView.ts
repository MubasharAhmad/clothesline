import { isCovered } from '@core/index';
import type { Rect } from '@layout/index';
import { type BoardModel, pileItems } from '../model/boardModel';
import { type BoardGeometry, itemRect } from '../model/placement';
import type { ItemView } from './ItemView';

// The pile (PLAN step 3.3, FEATURES 4.3): items in their board positions, in
// layer order, covered ones darker and face-down ones crumpled.

/** Pile items sit below everything else; layers stack inside this band. */
export const pileDepth = 0;

export class PileView {
  private area: Rect = { x: 0, y: 0, w: 0, h: 0 };

  /** The pile's region, where taps are taken. */
  get region(): Rect {
    return this.area;
  }

  /** Places and colours every pile item from the model. */
  draw(
    model: BoardModel,
    geom: BoardGeometry,
    views: ReadonlyMap<string, ItemView>,
    region: Rect,
  ): void {
    this.area = region;
    this.refreshLooks(model, views);
    for (const [id, place] of model.places) {
      if (place.at !== 'pile') continue;
      const view = views.get(id);
      const r = itemRect(model, id, geom);
      if (view === undefined || r === undefined) continue;
      view.setDepth(pileDepth + (model.items.get(id)?.layer ?? 0));
      view.setVisible(true);
      view.place(r);
    }
  }

  /** Updates covered and face-down looks after items left the pile. */
  refreshLooks(model: BoardModel, views: ReadonlyMap<string, ItemView>): void {
    const pile = pileItems(model);
    for (const item of pile) {
      views.get(item.id)?.setLook({ faceDown: item.faceDown, covered: isCovered(item, pile) });
    }
  }
}
