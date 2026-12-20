import type { ArtConfig } from '@config/index';
import { bagOf, isCovered } from '@core/index';
import type { Rect } from '@layout/index';
import { boardRectToCss } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';
import { hex, shade } from '../assets/palette';
import type { Motion } from '../fx/motion';
import { type BoardModel, pileItems, underCat } from '../model/boardModel';
import { type BoardGeometry, itemRect } from '../model/placement';
import type { ItemView } from './ItemView';
import { KnotView } from './pieces/KnotView';

// The pile (PLAN step 3.3, FEATURES 4.3): items in their board positions, in
// layer order, covered ones darker and face-down ones crumpled. Laundry bags
// (PLAN 6.5) draw a sack under their top item and hide the items inside; when
// the top item is taken the next one pops up.

/** Pile items sit below everything else; layers stack inside this band. */
export const pileDepth = 0;
/** A bag sits just under its top item. */
const bagUnder = 0.5;

export class PileView {
  private area: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly motion: Motion;
  private geom?: BoardGeometry;
  private readonly bags = new Map<string, GameObjects.Image>();
  /** Ropes between knotted items (PLAN 7.2). */
  readonly knots: KnotView;
  /** Bag items shown last time, so a newly shown one can pop up. */
  private shownInBags = new Set<string>();

  constructor(scene: Scene, art: ArtConfig, motion: Motion) {
    this.scene = scene;
    this.art = art;
    this.motion = motion;
    this.knots = new KnotView(scene, art);
  }

  /** The pile's region, where taps are taken. */
  get region(): Rect {
    return this.area;
  }

  /** Bags on the pile now and the rectangle each is drawn in, for tests. */
  get bagRects(): { bag: string; rect: Rect; visible: boolean }[] {
    return [...this.bags].map(([bag, image]) => ({
      bag,
      visible: image.visible,
      rect: {
        x: image.x - image.displayWidth / 2,
        y: image.y - image.displayHeight / 2,
        w: image.displayWidth,
        h: image.displayHeight,
      },
    }));
  }

  /** Places and colours every pile item from the model. */
  draw(
    model: BoardModel,
    geom: BoardGeometry,
    views: ReadonlyMap<string, ItemView>,
    region: Rect,
  ): void {
    this.area = region;
    this.geom = geom;
    this.refreshLooks(model, views, false);
    for (const [id, place] of model.places) {
      if (place.at !== 'pile') continue;
      const view = views.get(id);
      const r = itemRect(model, id, geom);
      if (view === undefined) continue;
      if (r === undefined) {
        view.setVisible(false);
        continue;
      }
      view.setDepth(pileDepth + (model.items.get(id)?.layer ?? 0));
      view.setVisible(true);
      view.place(r);
    }
  }

  /** Updates covered and face-down looks after items left the pile, and what bags show. */
  refreshLooks(model: BoardModel, views: ReadonlyMap<string, ItemView>, pop = true): void {
    const pile = pileItems(model);
    for (const item of pile) {
      const covered = isCovered(item, pile) || underCat(model, item);
      views.get(item.id)?.setLook({ faceDown: item.faceDown, covered });
    }
    this.refreshBags(model, views, pop);
    if (this.geom !== undefined) {
      this.knots.draw(model, this.geom, (id) => pileDepth + (model.items.get(id)?.layer ?? 0));
    }
  }

  private refreshBags(model: BoardModel, views: ReadonlyMap<string, ItemView>, pop: boolean): void {
    const geom = this.geom;
    if (geom === undefined) return;
    const pile = pileItems(model);
    const tops = new Map<string, (typeof pile)[number]>();
    for (const item of pile) {
      const bag = bagOf(item);
      if (bag === undefined) continue;
      const top = tops.get(bag);
      if (top === undefined || item.layer > top.layer) tops.set(bag, item);
    }
    const shown = new Set<string>();
    for (const [bag, top] of tops) {
      const image = this.bagImage(bag);
      const r = boardRectToCss(geom.fit, top);
      const covered = isCovered(top, pile);
      image
        .setVisible(true)
        .setPosition(r.x + r.w / 2, r.y + r.h / 2)
        .setDisplaySize(r.w, r.h)
        .setDepth(pileDepth + top.layer - bagUnder)
        .setTint(shade(hex(this.art.pieces.bagColour), covered ? this.art.coveredShade : 1));
      shown.add(top.id);
      const view = views.get(top.id);
      const target = itemRect(model, top.id, geom);
      if (view === undefined || target === undefined) continue;
      if (!this.shownInBags.has(top.id) && model.places.get(top.id)?.at === 'pile') {
        view.setDepth(pileDepth + top.layer);
        view.setVisible(true);
        view.place(target);
        if (pop) this.pop(view);
      }
    }
    for (const [bag, image] of this.bags) if (!tops.has(bag)) image.setVisible(false);
    this.shownInBags = shown;
  }

  private bagImage(bag: string): GameObjects.Image {
    let image = this.bags.get(bag);
    if (image === undefined) {
      image = this.scene.add.image(0, 0, placeholderAtlas, partFrames.bag).setName(`bag:${bag}`);
      this.bags.set(bag, image);
    }
    return image;
  }

  /** The next item in a bag pops up (a fade under reduced motion). */
  private pop(view: ItemView): void {
    const pieces = this.art.pieces;
    this.motion.pick(
      'bag.reveal',
      () => {
        view.setSquash(1 - pieces.bagRevealPop, 1 - pieces.bagRevealPop);
        this.scene.tweens.addCounter({
          from: 1 - pieces.bagRevealPop,
          to: 1,
          duration: pieces.bagRevealMs,
          ease: 'Back.easeOut',
          onUpdate: (tween) => {
            const value = tween.getValue() ?? 1;
            view.setSquash(value, value);
          },
          onComplete: () => {
            view.setSquash(1, 1);
          },
        });
      },
      () => {
        view.setAlpha(0);
        this.scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: pieces.bagRevealMs,
          onUpdate: (tween) => {
            view.setAlpha(tween.getValue() ?? 1);
          },
          onComplete: () => {
            view.setAlpha(1);
          },
        });
      },
    );
  }
}
