import { loadLevel } from '@core/index';
import { contains, inset, type LayoutSpec, type Rect, type RegionName } from '@layout/index';
import { t } from '@i18n/index';
import { FittedText } from '@ui/text';
import type { GameObjects } from 'phaser';
import { getGameConfig } from '../gameRegistry';
import { BackgroundView } from '../views/BackgroundView';
import { BaseScene } from '../scenes/BaseScene';
import { SceneKey } from '../scenes/sceneKeys';
import demoLevel from '../../../levels/test/basic.json';
import { DemoGameView } from './DemoGameView';
import { outline } from './outline';
import { setTestHook } from './testHooks';

// Step 2.7 check scene (`?demo=layout`): a box for every gameplay region and
// button that moves live when the window changes, with no scene restart.

const regionColours: Readonly<Record<string, number>> = {
  topBar: 0x219ebc,
  lines: 0x8ecae6,
  basket: 0xffb703,
  pile: 0xfb8500,
  boosterBar: 0x2a9d8f,
};
const fallbackColour = 0xadb5bd;
const sideColour = 0xffffff;
const outlineColour = 0x023047;
const buttonColour = 0xffffff;
const regionAlpha = 1;
const labelSize = 14;
const labelInset = 4;
/** Wanted size of the sample text; it shrinks and wraps to fit the pile region. */
const sampleSize = 28;
const sampleColour = '#023047';
/** Fixed seed so every run of the demo deals the same lines. */
const demoSeed = 1;

/** Draws the layout engine's boxes for the gameplay screen. */
export class LayoutDemoScene extends BaseScene {
  protected readonly screen = 'gameplay';
  private background?: BackgroundView;
  private boxes?: GameObjects.Graphics;
  private labels = new Map<string, GameObjects.Text>();
  private sample?: FittedText;
  private demo?: DemoGameView;
  private buttonZones = new Map<string, GameObjects.Zone>();
  private creates = 0;
  private layouts = 0;

  constructor() {
    super(SceneKey.LayoutDemo);
  }

  create(): void {
    this.creates += 1;
    const config = getGameConfig(this);
    this.background = new BackgroundView(this, config.display.background);
    this.boxes = this.add.graphics();
    this.labels = new Map();
    this.buttonZones = new Map();
    // Step 2.12: a real core game in plain shapes, for the resize test.
    const demo = new DemoGameView(
      this,
      loadLevel(demoLevel),
      {
        continueExtraSlots: config.balance.continueExtraSlots,
        threeStarBasketMax: config.balance.threeStarBasketMax,
        washMoves: config.balance.washMoves,
        catLines: config.balance.catLines,
        windMoves: config.balance.windMoves,
        frostItems: config.balance.frostItems,
      },
      demoSeed,
    );
    this.demo = demo;
    // Step 2.11: a long string that must fit the pile region at every size.
    const sample = new FittedText(
      this,
      t('demo.longText'),
      { size: sampleSize, colour: sampleColour, bold: true },
      config.layout.text,
    );
    sample.object.setName('sampleText');
    this.sample = sample;
    setTestHook('layoutDemo', {
      spec: () => this.layout,
      creates: () => this.creates,
      layouts: () => this.layouts,
      sampleText: () => ({ box: sample.box, bounds: sample.bounds(), fit: sample.fit }),
    });
    setTestHook('demoGame', {
      state: () => structuredClone(demo.state),
      tappable: () => demo.game.tappableIds(),
      pointOf: (id: string) => demo.pointOf(id),
      misplaced: () => this.misplacedViews(),
    });
    this.startLayout();
    document.body.dataset.scene = SceneKey.LayoutDemo;
  }

  protected onLayout(spec: LayoutSpec): void {
    this.layouts += 1;
    const boxes = this.boxes;
    if (boxes === undefined) return;
    boxes.clear();
    this.background?.layout(spec);
    for (const side of spec.sides) outline(boxes, side, sideColour);
    const names = Object.keys(spec.regions) as RegionName[];
    for (const name of names) {
      const area = spec.regions[name];
      if (area === undefined) continue;
      fill(boxes, area, regionColours[name] ?? fallbackColour, regionAlpha);
      this.label(name, area);
    }
    outline(boxes, spec.safe, outlineColour);
    outline(boxes, spec.content, outlineColour);
    for (const button of spec.buttons) {
      outline(boxes, button.rect, buttonColour, 2);
      this.buttonZone(button.id, button.rect);
    }
    for (const [id, zone] of this.buttonZones) {
      zone.setVisible(spec.buttons.some((button) => button.id === id));
    }
    this.demo?.layout(spec, getGameConfig(this).layout);
    const pile = spec.regions.pile;
    if (pile !== undefined) {
      this.sample?.layout({
        box: inset(pile, spec.margin),
        textScale: spec.textScale,
        renderScale: this.renderScale,
      });
    }
    for (const [name, text] of this.labels) text.setVisible(names.includes(name as RegionName));
  }

  /** Names of drawn game shapes that are not inside their region. */
  private misplacedViews(): string[] {
    const spec = this.layout;
    return (this.demo?.views ?? [])
      .filter((view) => {
        const region = spec.regions[view.region];
        return region === undefined || !contains(region, view.rect);
      })
      .map((view) => view.name);
  }

  /** An invisible tap target over each layout button, so the layout report sees it. */
  private buttonZone(id: string, area: Rect): void {
    let zone = this.buttonZones.get(id);
    if (zone === undefined) {
      zone = this.add.zone(0, 0, 1, 1).setOrigin(0).setName(`button:${id}`).setInteractive();
      this.buttonZones.set(id, zone);
    }
    zone.setPosition(area.x, area.y).setSize(area.w, area.h);
  }

  private label(name: string, area: Rect): void {
    let text = this.labels.get(name);
    if (text === undefined) {
      text = this.add.text(0, 0, name, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: `${String(labelSize)}px`,
        color: '#023047',
      });
      text.setName(`label:${name}`);
      this.labels.set(name, text);
    }
    // A narrow region (the compact booster strip) gets a smaller label, never one past its edge.
    const room = Math.max(1, area.w - 2 * labelInset);
    text.setScale(Math.min(1, room / Math.max(1, text.width)));
    text.setResolution(this.renderScale).setPosition(area.x + labelInset, area.y + labelInset);
  }
}

function fill(boxes: GameObjects.Graphics, area: Rect, colour: number, alpha: number): void {
  boxes.fillStyle(colour, alpha);
  boxes.fillRect(area.x, area.y, area.w, area.h);
}
