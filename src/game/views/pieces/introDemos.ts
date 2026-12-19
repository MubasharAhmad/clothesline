import type { ArtConfig } from '@config/index';
import type { Colour, ItemKind } from '@core/index';
import { centred, type Rect } from '@layout/index';
import type { GameObjects, Scene, Tweens } from 'phaser';
import { itemFrame, partFrames, patternFrame, placeholderAtlas } from '../../assets/frames';
import { colourLook, hex } from '../../assets/palette';
import type { Motion } from '../../fx/motion';
import { type IntroDemoName, introDemoNames } from './introDemoNames';

// Short looping demos for the first-time piece intros (FEATURES 5.2, PLAN 6.2 to 6.8). Each
// demo draws with atlas frames inside a box and loops until the popup closes. Under reduced
// motion a demo still shows the change, with fades instead of movement.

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

type DemoBuilder = (ctx: DemoContext) => IntroDemo;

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

/** A crumpled item turns over and shows its colour, then crumples again. */
function faceDownDemo(ctx: DemoContext): IntroDemo {
  const side = Math.min(ctx.box.w, ctx.box.h) * 0.8;
  const r = centred(ctx.box, side, side);
  const hidden = demoPart(ctx, partFrames.crumpled, r, hex(ctx.art.faceDownTint));
  const shown = demoItem(ctx, 'tshirt', 'teal', r);
  shown.setScale(0, 1);
  const tween = ctx.motion.pick<Tweens.BaseTween>(
    'intro.faceDown',
    () =>
      ctx.scene.tweens.chain({
        loop: -1,
        tweens: [
          { targets: hidden, scaleX: 0, duration: demoLoopMs * 0.15, delay: demoLoopMs * 0.25 },
          { targets: shown, scaleX: 1, duration: demoLoopMs * 0.15, ease: 'Back.easeOut' },
          { targets: shown, scaleX: 0, duration: demoLoopMs * 0.15, delay: demoLoopMs * 0.3 },
          { targets: hidden, scaleX: hidden.scaleX, duration: demoLoopMs * 0.15 },
        ],
      }),
    () => {
      shown.setScale(1).setAlpha(0);
      return ctx.scene.tweens.add({
        targets: shown,
        alpha: 1,
        duration: demoLoopMs * 0.2,
        hold: demoLoopMs * 0.3,
        repeatDelay: demoLoopMs * 0.3,
        yoyo: true,
        repeat: -1,
      });
    },
  );
  return { objects: [hidden, shown], tweens: [tween] };
}

const builders: Record<IntroDemoName, DemoBuilder> = {
  faceDown: faceDownDemo,
};

function isDemoName(piece: string): piece is IntroDemoName {
  return (introDemoNames as readonly string[]).includes(piece);
}

/** The demo for a piece inside a box, or an empty demo for a piece with none. */
export function introDemo(piece: string, ctx: DemoContext): IntroDemo {
  const build = isDemoName(piece) ? builders[piece] : undefined;
  if (build === undefined || ctx.box.w <= 0 || ctx.box.h <= 0) return { objects: [], tweens: [] };
  return build(ctx);
}
