import type { LayoutReport, ReportObject, ReportText, Rect } from '@layout/index';
import { layoutBoxKey, layoutFitsKey } from '@ui/text';
import { type Game, GameObjects, type Scene } from 'phaser';
import { BaseScene } from '../scenes/BaseScene';

// Builds the read-only `window.__clothesline.layoutReport()` for test builds
// (RESPONSIVE.md section 10.1, check 3): the bounds of every visible
// interactive and text object in each laid-out scene, with its safe area and
// mode. `checkLayoutReport` in src/layout checks the result.

interface Bounded {
  getBounds(): { x: number; y: number; width: number; height: number };
}

function hasBounds(object: object): object is Bounded {
  return typeof (object as Partial<Bounded>).getBounds === 'function';
}

function toRect(object: Bounded): Rect {
  const b = object.getBounds();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

/** Visible game objects of a scene, looking inside containers. */
function visibleObjects(list: readonly GameObjects.GameObject[]): GameObjects.GameObject[] {
  const out: GameObjects.GameObject[] = [];
  for (const object of list) {
    const shown = (object as Partial<GameObjects.Components.Visible>).visible !== false;
    if (!shown || !object.active) continue;
    out.push(object);
    if (object instanceof GameObjects.Container) out.push(...visibleObjects(object.list));
  }
  return out;
}

function textEntry(name: string, text: GameObjects.Text): ReportText {
  const entry: ReportText = { name, bounds: toRect(text) };
  const box: unknown = text.getData(layoutBoxKey);
  const fits: unknown = text.getData(layoutFitsKey);
  if (box !== undefined) entry.box = box as Rect;
  if (typeof fits === 'boolean') entry.fits = fits;
  return entry;
}

/** One scene's report, or undefined if it has no layout yet. */
export function sceneReport(scene: BaseScene): LayoutReport | undefined {
  const spec = scene.layoutSpec;
  if (spec === undefined) return undefined;
  const key = scene.sys.settings.key;
  const interactive: ReportObject[] = [];
  const texts: ReportText[] = [];
  for (const object of visibleObjects(scene.children.list)) {
    const name = `${key}/${object.name === '' ? object.type : object.name}`;
    if (object.input?.enabled === true && hasBounds(object)) {
      interactive.push({ name, bounds: toRect(object) });
    }
    if (object instanceof GameObjects.Text && object.text !== '') {
      texts.push(textEntry(name, object));
    }
  }
  return {
    scene: key,
    mode: spec.mode,
    screen: spec.screen,
    viewport: spec.viewport,
    safe: spec.safe,
    content: spec.content,
    tooSmall: scene.tooSmallShowing,
    interactive,
    texts,
  };
}

/** Reports for every running or paused, visible scene that follows the layout engine. */
export function layoutReport(game: Game): LayoutReport[] {
  const reports: LayoutReport[] = [];
  const scenes: Scene[] = game.scene.getScenes(false);
  for (const scene of scenes) {
    if (!(scene instanceof BaseScene) || !scene.sys.isVisible()) continue;
    if (!scene.sys.isActive() && !scene.sys.isPaused()) continue;
    const report = sceneReport(scene);
    if (report !== undefined) reports.push(report);
  }
  return reports;
}
