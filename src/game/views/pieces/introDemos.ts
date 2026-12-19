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

/**
 * A 2-peg item rises from below and hangs across two pegs of a 3-peg line, as it does in play
 * (sock pair, big towel). Under reduced motion it fades in on the line.
 */
function twoPegDemo(piece: string, kind: ItemKind, colour: Colour, twin: boolean) {
  return (ctx: DemoContext): IntroDemo => {
    const line = demoLine(ctx, ctx.box, colour, 3);
    const size = Math.min(line.pegGap * 0.9, ctx.box.h * 0.5);
    const w = size + line.pegGap;
    const first = line.pegX[0] ?? ctx.box.x;
    const target = { x: first + line.pegGap / 2 - w / 2, y: line.ropeY, w, h: size };
    const parts: GameObjects.Container[] = twin
      ? [
          demoItem(ctx, kind, colour, { ...target, w: w * 0.58 }),
          demoItem(ctx, kind, colour, { ...target, x: target.x + w * 0.42, w: w * 0.58 }),
        ]
      : [demoItem(ctx, kind, colour, target)];
    const start = ctx.box.y + ctx.box.h - size;
    const tween = ctx.motion.pick<Tweens.BaseTween>(
      `intro.${piece}`,
      () =>
        ctx.scene.tweens.add({
          targets: parts,
          y: { from: start + size / 2, to: target.y + size / 2 },
          duration: demoLoopMs * 0.35,
          ease: 'Cubic.easeOut',
          hold: demoLoopMs * 0.45,
          repeatDelay: demoLoopMs * 0.2,
          repeat: -1,
        }),
      () =>
        ctx.scene.tweens.add({
          targets: parts,
          alpha: { from: 0, to: 1 },
          duration: demoLoopMs * 0.25,
          hold: demoLoopMs * 0.55,
          repeatDelay: demoLoopMs * 0.2,
          repeat: -1,
        }),
    );
    return { objects: [...line.objects, ...parts], tweens: [tween] };
  };
}

/** A bag with an item peeking out: the item lifts out and the next one pops up, in turn. */
function laundryBagDemo(ctx: DemoContext): IntroDemo {
  const side = Math.min(ctx.box.w, ctx.box.h) * 0.75;
  const r = centred(ctx.box, side, side);
  const pieces = ctx.art.pieces;
  const sack = demoPart(ctx, partFrames.bag, r, hex(pieces.bagColour));
  const w = side * pieces.bagTopScale;
  const top: Rect = { x: r.x + (side - w) / 2, y: r.y + side * pieces.bagTopDrop, w, h: w };
  const order: [ItemKind, Colour][] = [
    ['tshirt', 'red'],
    ['cap', 'blue'],
    ['scarf', 'yellow'],
  ];
  const items = order.map(([kind, colour]) => demoItem(ctx, kind, colour, top).setVisible(false));
  let index = 0;
  const showNext = (): void => {
    items.forEach((item, i) =>
      item
        .setVisible(i === index)
        .setAlpha(1)
        .setScale(1),
    );
    const item = items[index];
    if (item !== undefined) item.y = top.y + top.h / 2;
  };
  showNext();
  const step = ctx.motion.pick<Tweens.BaseTween>(
    'intro.laundryBag',
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs / 2,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          const item = items[index];
          if (item === undefined) return;
          // Hold, then lift up and fade, then the next item pops in.
          const lift = Math.max(0, (t - 0.5) / 0.5);
          item.y = top.y + top.h / 2 - lift * side * 0.5;
          item.setAlpha(1 - lift);
        },
        onRepeat: () => {
          index = (index + 1) % items.length;
          showNext();
        },
      }),
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs / 2,
        repeat: -1,
        onUpdate: (tween) => {
          items[index]?.setAlpha(Math.min(1, (1 - (tween.getValue() ?? 0)) * 2));
        },
        onRepeat: () => {
          index = (index + 1) % items.length;
          showNext();
        },
      }),
  );
  return { objects: [sack, ...items], tweens: [step] };
}

/** A muddy shirt drops into the tub, three pips fill, the mud goes, and it hops onto a line. */
function muddyDemo(ctx: DemoContext): IntroDemo {
  const side = Math.min(ctx.box.w / 2, ctx.box.h) * 0.8;
  const tubRect: Rect = {
    x: ctx.box.x + ctx.box.w * 0.08,
    y: ctx.box.y + ctx.box.h - side,
    w: side,
    h: side,
  };
  const lineArea: Rect = {
    x: ctx.box.x + ctx.box.w * 0.5,
    y: ctx.box.y,
    w: ctx.box.w * 0.45,
    h: ctx.box.h * 0.6,
  };
  const line = demoLine(ctx, lineArea, 'green', 2);
  const tub = demoPart(ctx, partFrames.tub, tubRect, hex(ctx.art.slotColour));
  const size = side * 0.6;
  const inTub: Rect = {
    x: tubRect.x + (side - size) / 2,
    y: tubRect.y + side * 0.15,
    w: size,
    h: size,
  };
  const shirt = demoItem(ctx, 'tshirt', 'green', inTub);
  const mud = ctx.scene.add
    .image(0, 0, placeholderAtlas, patternFrame('tshirt', 'dots') ?? partFrames.crumpled)
    .setDisplaySize(size, size)
    .setTint(hex(ctx.art.pieces.mudColour))
    .setAlpha(ctx.art.pieces.mudAlpha);
  shirt.add(mud);
  const pips = ctx.scene.add.graphics().setDepth(ctx.depth);
  const drawPips = (filled: number): void => {
    pips.clear();
    const r = side * 0.06;
    for (let i = 0; i < 3; i++) {
      pips
        .fillStyle(hex(ctx.art.pieces.mudColour), i < filled ? 1 : 0.35)
        .fillCircle(tubRect.x + side * (0.3 + i * 0.2), tubRect.y + side - r * 2, r);
    }
  };
  const peg = line.pegX[0] ?? lineArea.x;
  const hang = { x: peg, y: line.ropeY + size / 2 };
  const home = { x: inTub.x + size / 2, y: inTub.y + size / 2 };
  const step = ctx.motion.pick<Tweens.BaseTween>(
    'intro.muddy',
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs * 1.5,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          drawPips(Math.min(3, Math.floor(t / 0.18)));
          mud.setVisible(t < 0.6);
          const fly = Math.min(1, Math.max(0, (t - 0.7) / 0.2));
          shirt.setPosition(
            home.x + (hang.x - home.x) * fly,
            home.y + (hang.y - home.y) * fly - Math.sin(Math.PI * fly) * side * 0.4,
          );
        },
      }),
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs * 1.5,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          drawPips(Math.min(3, Math.floor(t / 0.18)));
          mud.setVisible(t < 0.6);
          const at = t < 0.75 ? home : hang;
          shirt.setPosition(at.x, at.y);
        },
      }),
  );
  return { objects: [...line.objects, tub, shirt, pips], tweens: [step] };
}

/** A two-tone shirt hops onto a red line, then (next loop) onto a blue one. */
function twoToneDemo(ctx: DemoContext): IntroDemo {
  const half = ctx.box.w / 2;
  const top: Rect = { x: ctx.box.x, y: ctx.box.y, w: ctx.box.w, h: ctx.box.h * 0.55 };
  const left = demoLine(ctx, { ...top, w: half * 0.9 }, 'red', 2);
  const right = demoLine(ctx, { ...top, x: ctx.box.x + half * 1.1, w: half * 0.9 }, 'blue', 2);
  const size = Math.min(left.pegGap * 0.9, ctx.box.h * 0.4);
  const start: Rect = {
    x: ctx.box.x + (ctx.box.w - size) / 2,
    y: ctx.box.y + ctx.box.h - size,
    w: size,
    h: size,
  };
  const shirt = demoItem(ctx, 'shirt', 'red', start);
  const stripes = ctx.scene.add
    .image(0, 0, placeholderAtlas, patternFrame('shirt', 'stripes') ?? partFrames.crumpled)
    .setDisplaySize(size, size)
    .setTint(colourLook(ctx.art, 'blue').fill)
    .setAlpha(ctx.art.pieces.stripeAlpha);
  shirt.add(stripes);
  const home = { x: start.x + size / 2, y: start.y + size / 2 };
  const targets = [
    { x: left.pegX[0] ?? home.x, y: left.ropeY + size / 2 },
    { x: right.pegX[0] ?? home.x, y: right.ropeY + size / 2 },
  ];
  let turn = 0;
  const step = ctx.motion.pick<Tweens.BaseTween>(
    'intro.twoTone',
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          const to = targets[turn % 2] ?? home;
          const fly = Math.min(1, Math.max(0, (t - 0.2) / 0.3));
          shirt.setPosition(
            home.x + (to.x - home.x) * fly,
            home.y + (to.y - home.y) * fly - Math.sin(Math.PI * fly) * size * 0.6,
          );
        },
        onRepeat: () => {
          turn += 1;
        },
      }),
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs,
        repeat: -1,
        onUpdate: (tween) => {
          const at = (tween.getValue() ?? 0) < 0.4 ? home : (targets[turn % 2] ?? home);
          shirt.setPosition(at.x, at.y);
        },
        onRepeat: () => {
          turn += 1;
        },
      }),
  );
  return { objects: [...left.objects, ...right.objects, shirt], tweens: [step] };
}

/** Two lines: the top one fills and dries, and the bird on the bottom line flies off its peg. */
function birdDemo(ctx: DemoContext): IntroDemo {
  const rowH = ctx.box.h / 2;
  const upper = demoLine(ctx, { ...ctx.box, h: rowH }, 'orange', 2);
  const lower = demoLine(ctx, { ...ctx.box, y: ctx.box.y + rowH, h: rowH }, 'purple', 3);
  const size = Math.min(upper.pegGap * 0.8, rowH * 0.6);
  const hung = upper.pegX.map((x, i) =>
    demoItem(ctx, i === 0 ? 'tshirt' : 'shorts', 'orange', {
      x: x - size / 2,
      y: upper.ropeY,
      w: size,
      h: size,
    }),
  );
  const last = lower.pegX.at(-1) ?? ctx.box.x;
  const birdSize = Math.max(8, lower.pegGap * ctx.art.pieces.birdSize);
  const bird = demoPart(
    ctx,
    partFrames.bird,
    { x: last - birdSize / 2, y: lower.ropeY - birdSize * 0.9, w: birdSize, h: birdSize },
    hex(ctx.art.pieces.birdColour),
  );
  const home = { x: bird.x, y: bird.y };
  const step = ctx.motion.pick<Tweens.BaseTween>(
    'intro.bird',
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs * 1.25,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          // The upper line's clothes rise and fade (it dries), then the bird flies off.
          const dry = Math.min(1, Math.max(0, (t - 0.3) / 0.25));
          for (const item of hung) item.setAlpha(1 - dry).setY(upper.ropeY + size / 2 - dry * size);
          const fly = Math.min(1, Math.max(0, (t - 0.55) / 0.3));
          bird.setPosition(home.x + fly * ctx.box.w * 0.3, home.y - fly * ctx.box.h * 0.6);
          bird.setAlpha(1 - fly * 0.8);
        },
      }),
    () =>
      ctx.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: demoLoopMs * 1.25,
        repeat: -1,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          for (const item of hung) item.setAlpha(t < 0.4 ? 1 : 0);
          bird.setAlpha(t < 0.6 ? 1 : 0);
        },
      }),
  );
  return { objects: [...upper.objects, ...lower.objects, ...hung, bird], tweens: [step] };
}

const builders: Record<IntroDemoName, DemoBuilder> = {
  faceDown: faceDownDemo,
  sockPair: twoPegDemo('sockPair', 'sock', 'pink', true),
  bigTowel: twoPegDemo('bigTowel', 'towel', 'teal', false),
  laundryBag: laundryBagDemo,
  muddy: muddyDemo,
  twoTone: twoToneDemo,
  bird: birdDemo,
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
