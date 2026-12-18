import type { LayoutSpec, Rect, RegionName } from '@layout/index';
import type { GameObjects } from 'phaser';
import { getGameConfig } from '../gameRegistry';
import { BackgroundView } from '../views/BackgroundView';
import { BaseScene } from '../scenes/BaseScene';
import { SceneKey } from '../scenes/sceneKeys';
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

/** Draws the layout engine's boxes for the gameplay screen. */
export class LayoutDemoScene extends BaseScene {
  protected readonly screen = 'gameplay';
  private background?: BackgroundView;
  private boxes?: GameObjects.Graphics;
  private labels = new Map<string, GameObjects.Text>();
  private creates = 0;
  private layouts = 0;

  constructor() {
    super(SceneKey.LayoutDemo);
  }

  create(): void {
    this.creates += 1;
    this.background = new BackgroundView(this, getGameConfig(this).display.background);
    this.boxes = this.add.graphics();
    setTestHook('layoutDemo', {
      spec: () => this.layout,
      creates: () => this.creates,
      layouts: () => this.layouts,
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
    for (const button of spec.buttons) outline(boxes, button.rect, buttonColour, 2);
    for (const [name, text] of this.labels) text.setVisible(names.includes(name as RegionName));
  }

  private label(name: string, area: Rect): void {
    let text = this.labels.get(name);
    if (text === undefined) {
      text = this.add.text(0, 0, name, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: `${String(labelSize)}px`,
        color: '#023047',
      });
      this.labels.set(name, text);
    }
    text.setResolution(this.renderScale).setPosition(area.x + labelInset, area.y + labelInset);
  }
}

function fill(boxes: GameObjects.Graphics, area: Rect, colour: number, alpha: number): void {
  boxes.fillStyle(colour, alpha);
  boxes.fillRect(area.x, area.y, area.w, area.h);
}
