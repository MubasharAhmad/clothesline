import type { ArtConfig } from '@config/index';
import type { Colour, ItemKind } from '@core/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene, Tweens } from 'phaser';
import { itemFrame, partFrames, patternFrame, placeholderAtlas } from '../../assets/frames';
import { colourLook } from '../../assets/palette';
import type { Motion } from '../../fx/motion';

// Shared parts for the first-time piece intro demos (introDemos.ts and introDemosPhase7.ts):
// the demo context and small drawing helpers built from atlas frames.

/** What a demo made, so the popup can clear it on close or re-layout. */
export interface IntroDemo {
  objects: GameObjects.GameObject[];
  tweens: Tweens.BaseTween[];
}

export interface DemoContext {
  scene: Scene;
  box: Rect;
  art: ArtConfig;
  motion: Motion;
  depth: number;
}

/** One loop of a demo, in ms. */
export const demoLoopMs = 2400;

export type DemoBuilder = (ctx: DemoContext) => IntroDemo;

/** A tinted clothing item with its colour-blind pattern, as one container. */
export function demoItem(
  ctx: DemoContext,
  kind: ItemKind,
  colour: Colour,
  r: Rect,
): GameObjects.Container {
  const look = colourLook(ctx.art, colour);
  const shape = ctx.scene.add
    .image(0, 0, placeholderAtlas, itemFrame(kind))
    .setDisplaySize(r.w, r.h)
    .setTint(look.fill);
  const parts: GameObjects.Image[] = [shape];
  const frame = patternFrame(kind, look.pattern);
  if (frame !== undefined) {
    parts.push(
      ctx.scene.add
        .image(0, 0, placeholderAtlas, frame)
        .setDisplaySize(r.w, r.h)
        .setTint(look.patternTint)
        .setAlpha(0.45),
    );
  }
  return ctx.scene.add
    .container(r.x + r.w / 2, r.y + r.h / 2, parts)
    .setDepth(ctx.depth)
    .setSize(r.w, r.h);
}

/** An image of a part frame filling a rectangle. */
export function demoPart(
  ctx: DemoContext,
  frame: string,
  r: Rect,
  tint?: number,
): GameObjects.Image {
  const image = ctx.scene.add
    .image(r.x + r.w / 2, r.y + r.h / 2, placeholderAtlas, frame)
    .setDisplaySize(r.w, r.h)
    .setDepth(ctx.depth);
  if (tint !== undefined) image.setTint(tint);
  return image;
}

/** A short washing line with pegs across the top of a box; returns its parts and peg centres. */
export function demoLine(
  ctx: DemoContext,
  area: Rect,
  colour: Colour,
  pegs: number,
): { objects: GameObjects.GameObject[]; pegX: number[]; ropeY: number; pegGap: number } {
  const look = colourLook(ctx.art, colour);
  const ropeY = area.y + area.h * 0.2;
  const rope = ctx.scene.add
    .graphics()
    .setDepth(ctx.depth)
    .lineStyle(Math.max(2, area.h * 0.025), look.fill)
    .lineBetween(area.x, ropeY, area.x + area.w, ropeY);
  const pegGap = area.w / (pegs + 1);
  const pegX = Array.from({ length: pegs }, (_, i) => area.x + pegGap * (i + 1));
  const pegH = area.h * 0.16;
  const objects: GameObjects.GameObject[] = [rope];
  for (const x of pegX) {
    objects.push(
      demoPart(ctx, partFrames.peg, { x: x - pegH / 4, y: ropeY - pegH / 2, w: pegH / 2, h: pegH }),
    );
  }
  return { objects, pegX, ropeY, pegGap };
}

/** Share of a loop that has passed, held between two marks (0 before `from`, 1 after `to`). */
export function phase(t: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (t - from) / (to - from)));
}
