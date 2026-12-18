import {
  type Colour,
  Game,
  type GameRules,
  type GameState,
  type Item,
  type LevelData,
} from '@core/index';
import {
  boardRectToCss,
  cssToBoard,
  fitBoard,
  inset,
  layoutLineArea,
  rect,
  type BoardFit,
  type LayoutSettings,
  type LayoutSpec,
  type Rect,
  type RegionName,
} from '@layout/index';
import type { GameObjects, Input, Scene } from 'phaser';
import { outline } from './outline';

// A plain-shapes view of a real core game for the layout demo (step 2.12):
// the pile in the pile region, lines and pegs in the line region and basket
// slots in the basket region, so the resize test (RESPONSIVE.md section 10.1,
// check 4) can play moves and then check that nothing moved out of place.
// Phase 3 replaces it with the real views.

const colourHex: Readonly<Record<Colour, number>> = {
  red: 0xe63946,
  orange: 0xf4a261,
  yellow: 0xffd60a,
  green: 0x2a9d8f,
  teal: 0x48cae4,
  blue: 0x1d3557,
  purple: 0x7b2cbf,
  pink: 0xff8fab,
  white: 0xf8f9fa,
  black: 0x212529,
};
const edgeColour = 0x023047;
const ropeColour = 0x6c584c;
const slotColour = 0xffffff;
const coveredAlpha = 0.55;
const ropeThickness = 2;
const pegWidth = 4;
/** Share of a peg slot (and of a line row) a hung item may use. */
const hungShare = 0.6;
/** Share of a basket slot an item uses. */
const basketItemShare = 0.7;
/** Queued line colours shown in the preview strip. */
const previewCount = 2;

/** One drawn shape and the region it must stay inside. */
export interface DemoView {
  name: string;
  rect: Rect;
  region: RegionName;
}

export class DemoGameView {
  readonly game: Game;
  private readonly graphics: GameObjects.Graphics;
  private readonly hit: GameObjects.Zone;
  private spec?: LayoutSpec;
  private settings?: LayoutSettings;
  private fit?: BoardFit;
  private drawn: DemoView[] = [];

  constructor(scene: Scene, level: LevelData, rules: GameRules, seed: number) {
    this.game = Game.start(level, seed, rules);
    this.graphics = scene.add.graphics();
    this.hit = scene.add.zone(0, 0, 1, 1).setOrigin(0).setName('pile').setInteractive();
    this.hit.on('pointerdown', (pointer: Input.Pointer) => {
      this.tapAt(pointer.worldX, pointer.worldY);
    });
  }

  get state(): GameState {
    return this.game.state;
  }

  /** Every drawn shape with its region, for the resize test. */
  get views(): readonly DemoView[] {
    return this.drawn;
  }

  layout(spec: LayoutSpec, settings: LayoutSettings): void {
    this.spec = spec;
    this.settings = settings;
    this.draw();
  }

  /** Screen point (CSS px) at the middle of a pile item, for tests that click it. */
  pointOf(itemId: string): { x: number; y: number } | undefined {
    const item = this.game.state.pile.find((entry) => entry.id === itemId);
    if (item === undefined || this.fit === undefined) return undefined;
    const r = boardRectToCss(this.fit, item);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  /** Taps the top pile item under a screen point, as a finger would. */
  tapAt(x: number, y: number): void {
    if (this.fit === undefined) return;
    const at = cssToBoard(this.fit, x, y);
    const under = this.game.state.pile
      .filter((i) => at.x >= i.x && at.x < i.x + i.w && at.y >= i.y && at.y < i.y + i.h)
      .sort((a, b) => b.layer - a.layer)[0];
    if (under === undefined) return;
    this.game.tap(under.id);
    this.draw();
  }

  private draw(): void {
    const spec = this.spec;
    const settings = this.settings;
    if (spec === undefined || settings === undefined) return;
    this.graphics.clear();
    this.drawn = [];
    this.drawPile(spec);
    this.drawLines(spec, settings);
    this.drawBasket(spec);
  }

  private drawPile(spec: LayoutSpec): void {
    const pile = spec.regions.pile;
    if (pile === undefined) return;
    const fit = fitBoard(this.game.state.board, inset(pile, spec.margin));
    this.fit = fit;
    this.hit.setPosition(fit.rect.x, fit.rect.y).setSize(fit.rect.w, fit.rect.h);
    const tappable = new Set(this.game.tappableIds());
    const items = [...this.game.state.pile].sort((a, b) => a.layer - b.layer);
    for (const item of items) {
      const r = boardRectToCss(fit, item);
      this.shape(item, r, tappable.has(item.id) ? 1 : coveredAlpha);
      this.drawn.push({ name: `pile:${item.id}`, rect: r, region: 'pile' });
    }
  }

  private drawLines(spec: LayoutSpec, settings: LayoutSettings): void {
    const area = spec.regions.lines;
    if (area === undefined) return;
    const lines = this.game.state.lines.active;
    const pegs = Math.max(1, ...lines.map((line) => line?.pegs ?? 1));
    const layout = layoutLineArea(area, lines.length, pegs, settings, spec.leftHanded);
    const g = this.graphics;
    layout.lines.forEach((slot, index) => {
      const line = lines[index];
      if (line === null || line === undefined) return;
      g.fillStyle(colourHex[line.colour], 1);
      g.fillRect(slot.startX, slot.y - ropeThickness / 2, slot.endX - slot.startX, ropeThickness);
      const size = Math.min(layout.pegSpacing, slot.row.h) * hungShare;
      slot.pegs.slice(0, line.pegs).forEach((x, peg) => {
        g.fillStyle(ropeColour, 1);
        g.fillRect(x - pegWidth / 2, slot.y - size / 4, pegWidth, size / 2);
        const item = line.filled[peg];
        if (item === undefined) return;
        const r = rect(x - size / 2, slot.y, size, size);
        this.shape(item, r, 1);
        this.drawn.push({ name: `line:${item.id}`, rect: r, region: 'lines' });
      });
    });
    const next = this.game.nextLines(previewCount);
    const box = layout.preview;
    const size = Math.min(box.w, box.h / previewCount) * hungShare;
    next.forEach((colour, i) => {
      const r = rect(box.x + (box.w - size) / 2, box.y + i * (box.h / previewCount), size, size);
      g.fillStyle(colourHex[colour], 1);
      g.fillRect(r.x, r.y, r.w, r.h);
      this.drawn.push({ name: `preview:${String(i)}`, rect: r, region: 'lines' });
    });
  }

  private drawBasket(spec: LayoutSpec): void {
    const area = spec.regions.basket;
    if (area === undefined) return;
    const basket = this.game.state.basket;
    const slotW = area.w / basket.slots;
    const size = Math.min(slotW, area.h) * basketItemShare;
    for (let i = 0; i < basket.slots; i += 1) {
      const slot = rect(area.x + i * slotW, area.y, slotW, area.h);
      outline(this.graphics, inset(slot, (Math.min(slotW, area.h) - size) / 4), slotColour);
      const item = basket.items[i];
      if (item === undefined) continue;
      const r = rect(slot.x + (slotW - size) / 2, slot.y + (area.h - size) / 2, size, size);
      this.shape(item, r, 1);
      this.drawn.push({ name: `basket:${item.id}`, rect: r, region: 'basket' });
    }
  }

  private shape(item: Item, r: Rect, alpha: number): void {
    this.graphics.fillStyle(colourHex[item.colour], alpha);
    this.graphics.fillRect(r.x, r.y, r.w, r.h);
    outline(this.graphics, r, edgeColour);
  }
}
