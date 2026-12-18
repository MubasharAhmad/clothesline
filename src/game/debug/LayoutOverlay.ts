import type { LayoutSpec, Rect } from '@layout/index';
import { fitCamera, getDisplay } from '@platform/display';
import { type GameObjects, Scene } from 'phaser';
import { layoutKey } from '../scenes/BaseScene';
import { SceneKey } from '../scenes/sceneKeys';
import { outline } from './outline';
import { setTestHook } from './testHooks';

// `?debug=layout` (RESPONSIVE.md section 8): draws the newest layout on top of
// whatever screen is showing: regions, the safe area, the content margin,
// button hit areas, and the mode, size and render scale.

const safeColour = 0xe63946;
const contentColour = 0xffb703;
const regionColour = 0x023047;
const hitColour = 0x2a9d8f;
const hitAlpha = 0.35;
const labelSize = 12;
const labelInset = 4;
const infoBackground = '#023047cc';
const infoPadding = 6;

export interface OverlayInfo {
  mode: string;
  screen: string;
  cssWidth: number;
  cssHeight: number;
  renderScale: number;
  regions: string[];
  hitAreas: number;
  text: string;
}

/** Runs above every other scene and redraws whenever a scene stores a new layout. */
export class LayoutOverlayScene extends Scene {
  private lines?: GameObjects.Graphics;
  private infoText?: GameObjects.Text;
  private labels: GameObjects.Text[] = [];
  private info?: OverlayInfo;

  constructor() {
    super(SceneKey.LayoutOverlay);
  }

  create(): void {
    this.lines = this.add.graphics();
    this.infoText = this.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: `${String(labelSize)}px`,
      color: '#ffffff',
      backgroundColor: infoBackground,
      padding: { x: infoPadding, y: infoPadding },
    });
    this.input.enabled = false;
    this.registry.events.on(`changedata-${layoutKey}`, this.changed);
    this.registry.events.on('setdata', this.added);
    this.events.once('shutdown', () => {
      this.registry.events.off(`changedata-${layoutKey}`, this.changed);
      this.registry.events.off('setdata', this.added);
    });
    setTestHook('layoutOverlay', { info: () => this.info });
    const current: unknown = this.registry.get(layoutKey);
    if (current !== undefined) this.draw(current as LayoutSpec);
  }

  // Safe casts: only BaseScene writes the layout key, always with a LayoutSpec.
  private readonly changed = (_parent: unknown, value: unknown): void => {
    this.draw(value as LayoutSpec);
  };

  private readonly added = (_parent: unknown, key: string, value: unknown): void => {
    if (key === layoutKey) this.draw(value as LayoutSpec);
  };

  private draw(spec: LayoutSpec): void {
    const lines = this.lines;
    const infoText = this.infoText;
    if (lines === undefined || infoText === undefined) return;
    const display = getDisplay(this.game);
    fitCamera(this.cameras.main, display);
    this.scene.bringToTop();

    lines.clear();
    stroke(lines, spec.safe, safeColour, 2);
    stroke(lines, spec.content, contentColour, 1);
    const names = Object.keys(spec.regions);
    this.labels.forEach((label) => {
      label.destroy();
    });
    this.labels = [];
    for (const name of names) {
      const area = spec.regions[name as keyof LayoutSpec['regions']];
      if (area === undefined) continue;
      stroke(lines, area, regionColour, 1);
      this.labels.push(
        this.add
          .text(area.x + labelInset, area.y + labelInset, name, {
            fontFamily: 'monospace',
            fontSize: `${String(labelSize)}px`,
            color: '#023047',
          })
          .setResolution(display.renderScale),
      );
    }
    for (const button of spec.buttons) {
      lines.fillStyle(hitColour, hitAlpha);
      lines.fillRect(button.rect.x, button.rect.y, button.rect.w, button.rect.h);
      stroke(lines, button.rect, hitColour, 1);
    }

    const text = [
      `${spec.mode} · ${spec.screen}`,
      `${String(display.cssWidth)} × ${String(display.cssHeight)} css px`,
      `render scale ${String(display.renderScale)}`,
    ].join('\n');
    infoText
      .setText(text)
      .setResolution(display.renderScale)
      .setPosition(spec.content.x, spec.content.y);
    this.info = {
      mode: spec.mode,
      screen: spec.screen,
      cssWidth: display.cssWidth,
      cssHeight: display.cssHeight,
      renderScale: display.renderScale,
      regions: names,
      hitAreas: spec.buttons.length,
      text,
    };
  }
}

function stroke(lines: GameObjects.Graphics, area: Rect, colour: number, width: number): void {
  outline(lines, area, colour, width);
}
