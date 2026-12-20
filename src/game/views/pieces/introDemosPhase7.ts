import { centred } from '@layout/index';
import { GameObjects, type Tweens } from 'phaser';
import { partFrames } from '../../assets/frames';
import { hex, shade } from '../../assets/palette';
import {
  type DemoBuilder,
  type DemoContext,
  demoItem,
  demoLoopMs,
  demoPart,
  type IntroDemo,
} from './introDemoParts';
import type { IntroDemoName } from './introDemoNames';

// First-time intro demos for the Phase 7 pieces (FEATURES 5.2, PLAN 7.1 to 7.7). Each loops
// until the popup closes; under reduced motion it shows the change with fades.

/** Share of a loop that has passed, held between two marks (0 before `from`, 1 after `to`). */
function phase(t: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (t - from) / (to - from)));
}

/** A cat sleeps on two items (they are dark); two suns rise for two dried lines, and it leaves. */
function catDemo(ctx: DemoContext): IntroDemo {
  const side = Math.min(ctx.box.w / 2.4, ctx.box.h * 0.6);
  const area = centred(ctx.box, side * 2.2, side * 1.4);
  const items = [
    demoItem(ctx, 'jumper', 'blue', { x: area.x, y: area.y + area.h - side, w: side, h: side }),
    demoItem(ctx, 'skirt', 'yellow', {
      x: area.x + side * 1.2,
      y: area.y + area.h - side,
      w: side,
      h: side,
    }),
  ];
  const catSide = side * 1.3;
  const cat = demoPart(
    ctx,
    partFrames.cat,
    { x: area.x + area.w / 2 - catSide / 2, y: area.y + area.h - catSide, w: catSide, h: catSide },
    hex(ctx.art.pieces.catColour),
  );
  cat.setDepth(ctx.depth + 1);
  const sunSide = side * 0.4;
  const suns = [0, 1].map((i) =>
    demoPart(
      ctx,
      partFrames.glint,
      { x: area.x + i * sunSide * 1.3, y: area.y, w: sunSide, h: sunSide },
      hex(ctx.art.fx.glintColour),
    ),
  );
  const home = { x: cat.x, y: cat.y };
  // Each part's own tint, and the darker tint of a covered item (FEATURES 4.3).
  const parts = items.flatMap((item) =>
    item.list.filter((part): part is GameObjects.Image => part instanceof GameObjects.Image),
  );
  const own = parts.map((part) => part.tintTopLeft);
  const draw = (t: number, smooth: boolean): void => {
    suns.forEach((sun, i) => sun.setAlpha(phase(t, 0.15 + i * 0.2, 0.25 + i * 0.2)));
    const leave = smooth ? phase(t, 0.6, 0.8) : t < 0.7 ? 0 : 1;
    cat.setPosition(home.x, home.y - (smooth ? leave * leave : 0) * ctx.box.h * 0.6);
    cat.setAlpha(1 - leave);
    parts.forEach((part, i) => {
      const tint = own[i] ?? 0xffffff;
      part.setTint(leave < 1 ? shade(tint, ctx.art.coveredShade) : tint);
    });
  };
  const tween = ctx.motion.pick<Tweens.BaseTween>(
    'intro.cat',
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs * 1.25,
        repeat: -1,
        onUpdate: (counter) => {
          draw(counter.getValue() ?? 0, true);
        },
      }),
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs * 1.25,
        repeat: -1,
        onUpdate: (counter) => {
          draw(counter.getValue() ?? 0, false);
        },
      }),
  );
  return { objects: [...items, cat, ...suns], tweens: [tween] };
}

export const phase7Demos = {
  cat: catDemo,
} satisfies Partial<Record<IntroDemoName, DemoBuilder>>;
