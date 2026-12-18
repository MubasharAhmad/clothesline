import { displayChangedEvent, fitCamera, getDisplay } from '@platform/display';
import { type GameObjects, Input, Scene } from 'phaser';
import { SceneKey } from '../scenes/sceneKeys';
import { setTestHook } from './testHooks';

interface Point {
  x: number;
  y: number;
}

// Step 2.1 check scene (`?demo=grid`): a 1 CSS px grid that must be sharp at
// every render scale, and markers that taps must land on exactly.
const gridStep = 8;
const markerSize = 9;
const markerInset = 40;

/** Draws a CSS px grid and three tap markers, and records where taps land. */
export class GridTestScene extends Scene {
  private grid?: GameObjects.Graphics;
  private readonly taps: Point[] = [];
  private markers: Point[] = [];

  constructor() {
    super(SceneKey.GridTest);
  }

  create(): void {
    this.grid = this.add.graphics();
    this.draw();
    this.game.events.on(displayChangedEvent, this.draw);
    this.events.once('shutdown', () => this.game.events.off(displayChangedEvent, this.draw));

    this.input.on(Input.Events.POINTER_DOWN, (pointer: Input.Pointer) => {
      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.taps.push({ x: world.x, y: world.y });
    });
    setTestHook('gridTest', {
      markers: () => this.markers.map((point) => ({ ...point })),
      taps: () => this.taps.map((point) => ({ ...point })),
    });
    document.body.dataset.scene = SceneKey.GridTest;
  }

  private readonly draw = (): void => {
    const display = getDisplay(this.game);
    fitCamera(this.cameras.main, display);
    const { cssWidth: width, cssHeight: height } = display;
    const grid = this.grid;
    if (grid === undefined) return;

    grid.clear();
    grid.fillStyle(0xffffff);
    grid.fillRect(0, 0, width, height);
    // Whole CSS px rectangles, 1 CSS px wide: at a whole render scale each line
    // covers whole device pixels, so there is no blurred edge.
    grid.fillStyle(0x000000);
    for (let x = 0; x < width; x += gridStep) grid.fillRect(x, 0, 1, height);
    for (let y = 0; y < height; y += gridStep) grid.fillRect(0, y, width, 1);

    this.markers = [
      { x: markerInset, y: markerInset },
      { x: Math.round(width / 2), y: Math.round(height / 2) },
      { x: width - markerInset, y: height - markerInset },
    ];
    grid.fillStyle(0xe63946);
    for (const marker of this.markers) {
      grid.fillRect(marker.x - (markerSize - 1) / 2, marker.y, markerSize, 1);
      grid.fillRect(marker.x, marker.y - (markerSize - 1) / 2, 1, markerSize);
    }
  };
}
