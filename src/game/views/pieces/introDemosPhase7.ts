import { centred } from '@layout/index';
import { GameObjects, type Tweens } from 'phaser';
import { partFrames } from '../../assets/frames';
import { hex, shade } from '../../assets/palette';
import {
  type DemoBuilder,
  type DemoContext,
  demoItem,
  demoLine,
  demoLoopMs,
  demoPart,
  type IntroDemo,
} from './introDemoParts';
import type { IntroDemoName } from './introDemoNames';

// First-time intro demos for the Phase 7 pieces (FEATURES 5.2, PLAN 7.1 to 7.7). Each loops
// until the popup closes; under reduced motion it shows the change with fades.

type Movable = GameObjects.GameObject & GameObjects.Components.Transform;

/** True for a game object that has a position (images, graphics and containers do). */
function movable(object: GameObjects.GameObject): object is Movable {
  return 'setY' in object && 'y' in object;
}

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

/** Two knotted items: one tap and both fly, each to its own line. */
function knottedDemo(ctx: DemoContext): IntroDemo {
  const half = ctx.box.w / 2;
  const top = ctx.box.h * 0.45;
  const left = demoLine(ctx, { ...ctx.box, w: half * 0.9, h: top }, 'red', 1);
  const right = demoLine(
    ctx,
    { ...ctx.box, x: ctx.box.x + half * 1.1, w: half * 0.9, h: top },
    'blue',
    1,
  );
  const size = Math.min(half * 0.5, ctx.box.h * 0.35);
  const groundY = ctx.box.y + ctx.box.h - size;
  const startA = { x: ctx.box.x + half - size * 1.3, y: groundY };
  const startB = { x: ctx.box.x + half + size * 0.3, y: groundY };
  const a = demoItem(ctx, 'tshirt', 'red', { ...startA, w: size, h: size });
  const b = demoItem(ctx, 'shorts', 'blue', { ...startB, w: size, h: size });
  const rope = ctx.scene.add.graphics().setDepth(ctx.depth + 1);
  const endA = { x: (left.pegX[0] ?? 0) - size / 2, y: left.ropeY };
  const endB = { x: (right.pegX[0] ?? 0) - size / 2, y: right.ropeY };
  const colour = hex(ctx.art.pieces.knotColour);
  const draw = (t: number): void => {
    const fly = phase(t, 0.35, 0.6);
    a.setPosition(
      startA.x + (endA.x - startA.x) * fly + size / 2,
      startA.y + (endA.y - startA.y) * fly + size / 2,
    );
    b.setPosition(
      startB.x + (endB.x - startB.x) * fly + size / 2,
      startB.y + (endB.y - startB.y) * fly + size / 2,
    );
    rope.clear();
    if (fly > 0) return;
    const width = Math.max(2, size * ctx.art.pieces.knotWidth);
    rope.lineStyle(width, colour, 1).lineBetween(a.x, a.y, b.x, b.y);
    rope.fillStyle(colour, 1).fillCircle((a.x + b.x) / 2, (a.y + b.y) / 2, width * 1.6);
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
    'intro.knotted',
    () => loop(true),
    () => loop(false),
  );
  return { objects: [...left.objects, ...right.objects, a, b, rope], tweens: [tween] };
}

/** A rack of three items: the bottom one flies to its line, and the others slide down. */
function rackDemo(ctx: DemoContext): IntroDemo {
  const rackW = Math.min(ctx.box.w * 0.25, ctx.box.h * 0.4);
  const rack = { x: ctx.box.x + ctx.box.w - rackW, y: ctx.box.y, w: rackW, h: ctx.box.h };
  const line = demoLine(
    ctx,
    { ...ctx.box, w: ctx.box.w - rackW * 1.3, h: ctx.box.h * 0.5 },
    'green',
    1,
  );
  const cellH = rack.h / 3;
  const side = Math.min(rack.w, cellH) * 0.86;
  const at = (index: number): { x: number; y: number } => ({
    x: rack.x + rack.w / 2,
    y: rack.y + rack.h - (index + 0.5) * cellH,
  });
  const pole = ctx.scene.add
    .graphics()
    .setDepth(ctx.depth - 1)
    .fillStyle(hex(ctx.art.pieces.rackColour), 1)
    .fillRect(rack.x + rack.w / 2 - 2, rack.y, 4, rack.h);
  const items = [
    demoItem(ctx, 'tshirt', 'green', { x: 0, y: 0, w: side, h: side }),
    demoItem(ctx, 'dress', 'pink', { x: 0, y: 0, w: side, h: side }),
    demoItem(ctx, 'hoodie', 'orange', { x: 0, y: 0, w: side, h: side }),
  ];
  const peg = { x: line.pegX[0] ?? ctx.box.x, y: line.ropeY + side / 2 };
  const draw = (t: number): void => {
    const fly = phase(t, 0.3, 0.55);
    const slide = phase(t, 0.55, 0.7);
    items.forEach((item, i) => {
      if (i === 0) {
        const from = at(0);
        item.setPosition(from.x + (peg.x - from.x) * fly, from.y + (peg.y - from.y) * fly);
        return;
      }
      const from = at(i);
      const to = at(i - 1);
      item.setPosition(from.x, from.y + (to.y - from.y) * slide);
    });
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
    'intro.rack',
    () => loop(true),
    () => loop(false),
  );
  return { objects: [...line.objects, pole, ...items], tweens: [tween] };
}

/** Two lines with their clothes; the meter fills, a gust blows and the lines swap places. */
function windDemo(ctx: DemoContext): IntroDemo {
  const meterW = Math.min(ctx.box.w * 0.18, ctx.box.h * 0.3);
  const area = { ...ctx.box, w: ctx.box.w - meterW * 1.2 };
  const rowH = area.h / 2;
  const rows = (['teal', 'orange'] as const).map((colour, i) => {
    const line = demoLine(ctx, { ...area, y: area.y + i * rowH, h: rowH }, colour, 2);
    const size = Math.min(line.pegGap * 0.8, rowH * 0.55);
    const items = line.pegX.map((x) =>
      demoItem(ctx, i === 0 ? 'shirt' : 'shorts', colour, {
        x: x - size / 2,
        y: line.ropeY,
        w: size,
        h: size,
      }),
    );
    const parts = [...line.objects, ...items].filter(movable);
    return { parts, homes: parts.map((part) => part.y) };
  });
  const pips = ctx.scene.add.graphics().setDepth(ctx.depth);
  const pipX = ctx.box.x + ctx.box.w - meterW / 2;
  const icon = demoPart(
    ctx,
    partFrames.wind,
    { x: pipX - meterW / 2, y: ctx.box.y, w: meterW, h: meterW },
    hex(ctx.art.pieces.windColour),
  );
  const count = 4;
  const draw = (t: number, smooth: boolean): void => {
    const filled = Math.min(count, Math.floor(phase(t, 0.05, 0.45) * count + 0.001));
    pips.clear();
    for (let i = 0; i < count; i++) {
      pips
        .fillStyle(hex(ctx.art.pieces.windColour), i < filled ? 1 : 0.3)
        .fillCircle(pipX, ctx.box.y + meterW * 1.3 + i * meterW * 0.45, meterW * 0.15);
    }
    const swap = smooth ? phase(t, 0.5, 0.7) : t < 0.6 ? 0 : 1;
    rows.forEach((row, i) => {
      const shift = (i === 0 ? 1 : -1) * rowH * swap;
      row.parts.forEach((part, k) => {
        part.setY((row.homes[k] ?? 0) + shift);
      });
    });
  };
  const loop = (smooth: boolean): Tweens.BaseTween =>
    ctx.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: demoLoopMs * 1.25,
      repeat: -1,
      onUpdate: (counter) => {
        draw(counter.getValue() ?? 0, smooth);
      },
    });
  const tween = ctx.motion.pick(
    'intro.wind',
    () => loop(true),
    () => loop(false),
  );
  return { objects: [...rows.flatMap((row) => row.parts), pips, icon], tweens: [tween] };
}

/** Three items hang on the top line one by one; the frozen bottom line's ice melts away. */
function frostDemo(ctx: DemoContext): IntroDemo {
  const rowH = ctx.box.h / 2;
  const upper = demoLine(ctx, { ...ctx.box, h: rowH }, 'yellow', 3);
  const lower = demoLine(ctx, { ...ctx.box, y: ctx.box.y + rowH, h: rowH }, 'blue', 3);
  const size = Math.min(upper.pegGap * 0.8, rowH * 0.55);
  const groundY = ctx.box.y + ctx.box.h - size;
  const items = upper.pegX.map((x, i) =>
    demoItem(ctx, i === 1 ? 'cap' : 'tshirt', 'yellow', {
      x: x - size / 2,
      y: groundY,
      w: size,
      h: size,
    }),
  );
  const colour = hex(ctx.art.pieces.frostColour);
  const ice = ctx.scene.add.graphics().setDepth(ctx.depth + 1);
  const flakeSide = size * 0.8;
  const flake = demoPart(
    ctx,
    partFrames.flake,
    {
      x: ctx.box.x + ctx.box.w / 2 - flakeSide / 2,
      y: lower.ropeY + size * 0.1,
      w: flakeSide,
      h: flakeSide,
    },
    colour,
  );
  flake.setDepth(ctx.depth + 1);
  const draw = (t: number, smooth: boolean): void => {
    items.forEach((item, i) => {
      const hang = smooth ? phase(t, 0.1 + i * 0.15, 0.22 + i * 0.15) : t < 0.2 + i * 0.15 ? 0 : 1;
      const x = upper.pegX[i] ?? 0;
      item.setPosition(x, groundY + size / 2 + (upper.ropeY - groundY) * hang);
    });
    const melt = smooth ? phase(t, 0.6, 0.8) : t < 0.7 ? 0 : 1;
    ice.clear();
    ice
      .fillStyle(colour, ctx.art.pieces.frostAlpha * (1 - melt))
      .fillRoundedRect(ctx.box.x, lower.ropeY - size * 0.15, ctx.box.w, size * 0.3, size * 0.15);
    flake.setAlpha(1 - melt);
  };
  const loop = (smooth: boolean): Tweens.BaseTween =>
    ctx.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: demoLoopMs * 1.25,
      repeat: -1,
      onUpdate: (counter) => {
        draw(counter.getValue() ?? 0, smooth);
      },
    });
  const tween = ctx.motion.pick(
    'intro.frost',
    () => loop(true),
    () => loop(false),
  );
  return { objects: [...upper.objects, ...lower.objects, ...items, ice, flake], tweens: [tween] };
}

/** A line with hangers: a dress and a shirt hang on it, but a cap of the same colour can't. */
function delicatesDemo(ctx: DemoContext): IntroDemo {
  const top = ctx.box.h * 0.5;
  const line = demoLine(ctx, { ...ctx.box, h: top }, 'purple', 2);
  // Hangers replace the pegs: keep only the rope.
  for (const peg of line.objects.slice(1)) peg.destroy();
  const rope = line.objects.slice(0, 1);
  const size = Math.min(line.pegGap * 0.8, ctx.box.h * 0.35);
  const hangers = line.pegX.map((x) =>
    demoPart(
      ctx,
      partFrames.hanger,
      { x: x - size * 0.3, y: line.ropeY - size * 0.15, w: size * 0.6, h: size * 0.6 },
      hex(ctx.art.pieces.hangerColour),
    ),
  );
  const groundY = ctx.box.y + ctx.box.h - size / 2;
  const kinds = ['dress', 'shirt', 'cap'] as const;
  const items = kinds.map((kind, i) =>
    demoItem(ctx, kind, 'purple', {
      x: ctx.box.x + ctx.box.w * (0.2 + i * 0.3) - size / 2,
      y: groundY - size / 2,
      w: size,
      h: size,
    }),
  );
  const homes = items.map((item) => ({ x: item.x, y: item.y }));
  const draw = (t: number, smooth: boolean): void => {
    items.forEach((item, i) => {
      const home = homes[i] ?? { x: 0, y: 0 };
      if (i < 2) {
        const hang = smooth ? phase(t, 0.15 + i * 0.2, 0.3 + i * 0.2) : t < 0.25 + i * 0.2 ? 0 : 1;
        const x = line.pegX[i] ?? home.x;
        item.setPosition(
          home.x + (x - home.x) * hang,
          home.y + (line.ropeY + size / 2 - home.y) * hang,
        );
        return;
      }
      // The cap jumps up and falls back: a hanger line won't take it.
      const hop = smooth ? Math.sin(phase(t, 0.65, 0.85) * Math.PI) : 0;
      item.setPosition(home.x, home.y - hop * size * 0.8).setAlpha(t > 0.65 && !smooth ? 0.5 : 1);
    });
  };
  const loop = (smooth: boolean): Tweens.BaseTween =>
    ctx.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: demoLoopMs * 1.25,
      repeat: -1,
      onUpdate: (counter) => {
        draw(counter.getValue() ?? 0, smooth);
      },
    });
  const tween = ctx.motion.pick(
    'intro.delicates',
    () => loop(true),
    () => loop(false),
  );
  return { objects: [...rope, ...hangers, ...items], tweens: [tween] };
}

export const phase7Demos = {
  delicates: delicatesDemo,
  frost: frostDemo,
  wind: windDemo,
  rack: rackDemo,
  cat: catDemo,
  knotted: knottedDemo,
} satisfies Partial<Record<IntroDemoName, DemoBuilder>>;
