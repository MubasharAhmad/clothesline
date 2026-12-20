import type { ArtConfig } from '@config/index';
import type { GameState } from '@core/index';
import { contains, type LayoutSettings, type LayoutSpec, type Rect } from '@layout/index';
import type { Scene } from 'phaser';
import type { Motion } from '../fx/motion';
import { type BoardModel, lineCatalog, modelFromState, rackCells } from '../model/boardModel';
import { type BoardGeometry, boardGeometry, itemRect } from '../model/placement';
import { BasketView } from './BasketView';
import { depth } from './depths';
import { ItemView } from './ItemView';
import { LinesView } from './LinesView';
import { PileView } from './PileView';
import { CatView } from './pieces/CatView';
import { HamperView } from './pieces/HamperView';
import { RackView } from './pieces/RackView';
import { WindView } from './pieces/WindView';
import { TubView } from './pieces/TubView';

// Everything on the board (PLAN steps 3.3 to 3.5): one ItemView per item, and
// the pile, lines and basket views. It draws the screen model; animations move
// items between the places it gives.

export class BoardView {
  readonly items = new Map<string, ItemView>();
  readonly pile: PileView;
  readonly lines: LinesView;
  readonly basket: BasketView;
  readonly tub: TubView;
  readonly cats: CatView;
  readonly rack: RackView;
  readonly wind: WindView;
  readonly hamper: HamperView;
  /** True in a windy level (the meter takes the bottom of the preview strip). */
  private readonly windy: boolean;
  /** True when the level has a wash tub (a muddy item somewhere). */
  private readonly hasTub: boolean;
  /** Places on the clothes rack (0 without one). */
  readonly rackCells: number;
  private current: BoardModel;
  private spec?: LayoutSpec;
  private settings?: LayoutSettings;
  private geometry?: BoardGeometry;
  private readonly board: GameState['board'];
  private readonly slotCount: number;
  private readonly art: ArtConfig;

  constructor(scene: Scene, state: GameState, art: ArtConfig, motion: Motion) {
    this.art = art;
    this.pile = new PileView(scene, art, motion);
    this.current = modelFromState(state);
    this.board = state.board;
    this.slotCount = state.lines.active.length;
    this.lines = new LinesView(scene, art, this.slotCount);
    this.lines.catalog = lineCatalog(state);
    this.lines.frostItems = state.rules.frostItems;
    this.basket = new BasketView(scene, art, motion);
    this.hasTub = this.current.muddy.size > 0 || this.current.tub !== null;
    this.tub = new TubView(scene, art, state.rules.washMoves);
    this.cats = new CatView(scene, art);
    this.rack = new RackView(scene, art);
    this.rackCells = rackCells(this.current);
    this.wind = new WindView(scene, art, state.rules.windMoves);
    this.windy = this.current.wind !== null;
    this.hamper = new HamperView(scene, art);
    for (const info of this.current.items.values())
      this.items.set(info.id, new ItemView(scene, info, art));
  }

  /** Level preview only: show face-down items' real colours (PLAN 5.7). */
  set revealFaceDown(on: boolean) {
    for (const view of this.items.values()) view.revealFaceDown = on;
  }

  get model(): BoardModel {
    return this.current;
  }

  /** Positions for the current layout; undefined before the first layout. */
  get geom(): BoardGeometry | undefined {
    return this.geometry;
  }

  /** Stops listeners that outlive the scene's objects. */
  destroy(): void {
    this.basket.destroy();
  }

  /** Lays the board out for a new screen size and redraws it. */
  layout(spec: LayoutSpec, settings: LayoutSettings): void {
    this.spec = spec;
    this.settings = settings;
    this.drawAll();
  }

  /** Replaces the model (after undo, continue or a check) and redraws everything. */
  setModel(model: BoardModel): void {
    this.current = model;
    this.drawAll();
  }

  /** Where an item belongs now, or undefined once it has left the screen. */
  targetOf(id: string): Rect | undefined {
    return this.geometry === undefined ? undefined : itemRect(this.current, id, this.geometry);
  }

  /** Puts every part and item where the model says, with no animation. */
  drawAll(): void {
    const spec = this.spec;
    const settings = this.settings;
    if (spec === undefined || settings === undefined) return;
    const geom = boardGeometry(
      this.board,
      this.slotCount,
      this.current.basketSlots,
      spec,
      settings,
      this.art.pieces,
      this.hasTub,
      this.rackCells,
      this.windy,
    );
    this.geometry = geom;
    this.pile.draw(this.current, geom, this.items, spec.regions.pile ?? geom.fit.rect);
    this.lines.draw(this.current, geom);
    this.basket.draw(this.current, geom);
    this.tub.draw(this.current, geom);
    this.cats.draw(this.current, geom);
    this.rack.draw(geom);
    this.wind.draw(this.current, geom);
    this.hamper.draw(this.current, geom);
    for (const [id, view] of this.items) {
      view.setLook({ ...view.currentLook, muddy: this.current.muddy.has(id) });
    }
    for (const [id, place] of this.current.places) {
      if (place.at === 'pile') continue;
      this.placeItem(id);
    }
  }

  /** Puts one item where the model says (hidden once it has gone). */
  placeItem(id: string): void {
    const view = this.items.get(id);
    if (view === undefined) return;
    const r = this.targetOf(id);
    view.resetEffects();
    view.setAlpha(1);
    if (r === undefined) {
      view.setVisible(false);
      return;
    }
    const place = this.current.places.get(id);
    // Dropped items stack on the hamper, the newest on top (and over the hamper itself).
    if (place?.at === 'hamper') view.setDepth(depth.onHamper + place.index * depth.stackStep);
    else if (place?.at !== 'pile') view.setDepth(depth.placed);
    view.setVisible(true);
    view.place(r);
  }

  /**
   * Names of items that are not where the model says, or outside their region.
   * Empty once animations have settled (browser tests check this).
   */
  misplaced(): string[] {
    const spec = this.spec;
    if (spec === undefined) return ['no layout'];
    const out: string[] = this.lines
      .offsetSlots()
      .map((slot) => `line slot ${String(slot)} is not at rest`);
    const tolerance = 0.5;
    for (const [id, view] of this.items) {
      const target = this.targetOf(id);
      if (target === undefined) {
        if (view.visible) out.push(`${id} should be hidden`);
        continue;
      }
      const at = view.rect;
      const off = Math.max(
        Math.abs(at.x - target.x),
        Math.abs(at.y - target.y),
        Math.abs(at.w - target.w),
        Math.abs(at.h - target.h),
      );
      if (!view.visible || off > tolerance) out.push(`${id} is not in its place`);
      const where = this.current.places.get(id)?.at;
      const region =
        where === 'line'
          ? spec.regions.lines
          : where === 'basket' || where === 'tub'
            ? spec.regions.basket
            : where === 'rack'
              ? spec.regions.rack
              : spec.regions.pile;
      if (region === undefined || !contains(region, target))
        out.push(`${id} is outside its region`);
    }
    return out;
  }
}
