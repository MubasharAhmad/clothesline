import { GameObjects, type Tweens } from 'phaser';
import { partFrames } from '../../assets/frames';
import { hex } from '../../assets/palette';
import {
  type DemoContext,
  demoItem,
  demoLine,
  demoLoopMs,
  demoPart,
  type IntroDemo,
  phase,
} from './introDemoParts';

// The intro demo for the mystery hamper (FEATURES 5.2, PLAN 7.7): a shirt fills a line, the line
// dries, and a surprise item pops out on top of the hamper. Loops until the popup closes; under
// reduced motion it shows the before and after with no movement.

/** A shirt hangs, its line dries and goes, then an item pops up out of the hamper. */
export function hamperDemo(ctx: DemoContext): IntroDemo {
  const hamperW = Math.min(ctx.box.w * 0.32, ctx.box.h * 0.6);
  const hamper = {
    x: ctx.box.x + ctx.box.w - hamperW,
    y: ctx.box.y + ctx.box.h - hamperW,
    w: hamperW,
    h: hamperW,
  };
  const line = demoLine(
    ctx,
    { ...ctx.box, w: ctx.box.w - hamperW * 1.2, h: ctx.box.h * 0.55 },
    'blue',
    1,
  );
  const side = Math.min(line.pegGap * 0.8, ctx.box.h * 0.3);
  const box = demoPart(ctx, partFrames.hamper, hamper, hex(ctx.art.pieces.hamperColour));
  const shirt = demoItem(ctx, 'tshirt', 'blue', { x: 0, y: 0, w: side, h: side });
  const surprise = demoItem(ctx, 'dress', 'pink', { x: 0, y: 0, w: side, h: side });
  const start = { x: ctx.box.x + side / 2, y: ctx.box.y + ctx.box.h - side / 2 };
  const peg = { x: line.pegX[0] ?? ctx.box.x, y: line.ropeY + side / 2 };
  const top = { x: hamper.x + hamper.w / 2, y: hamper.y + hamper.h * 0.35 };
  const draw = (t: number): void => {
    const fly = phase(t, 0.1, 0.35);
    const dry = phase(t, 0.4, 0.55);
    const pop = phase(t, 0.6, 0.75);
    shirt
      .setPosition(start.x + (peg.x - start.x) * fly, start.y + (peg.y - start.y) * fly)
      .setAlpha(1 - dry);
    for (const part of line.objects) {
      if (part instanceof GameObjects.Graphics || part instanceof GameObjects.Image)
        part.setAlpha(1 - dry);
    }
    surprise
      .setPosition(top.x, top.y - hamper.h * 0.3 * pop)
      .setScale(Math.max(0.01, pop))
      .setAlpha(pop);
  };
  const loop = (smooth: boolean): Tweens.BaseTween =>
    ctx.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: demoLoopMs,
      repeat: -1,
      onUpdate: (counter) => {
        const t = counter.getValue() ?? 0;
        draw(smooth ? t : t < 0.5 ? 0 : 1);
      },
    });
  const tween = ctx.motion.pick(
    'intro.hamper',
    () => loop(true),
    () => loop(false),
  );
  draw(0);
  return { objects: [...line.objects, box, shirt, surprise], tweens: [tween] };
}
