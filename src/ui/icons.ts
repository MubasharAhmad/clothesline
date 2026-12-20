import type { Rect } from '@layout/index';
import { type GameObjects, Math as PhaserMath } from 'phaser';

// Placeholder icons drawn as vector shapes (PLAN 8.1), so they stay sharp at every render scale
// and need no art. The final icon art replaces them in Phase 15.

export const iconKinds = [
  'settings',
  'shop',
  'daily',
  'events',
  'missions',
  'home',
  'retry',
  'close',
  'play',
  'pause',
  'sound',
  'music',
  'haptics',
  'heart',
  'coin',
  'star',
  'up',
  'down',
  'back',
  'lock',
  'ad',
] as const;

export type IconKind = (typeof iconKinds)[number];

interface Point {
  x: number;
  y: number;
}

type G = GameObjects.Graphics;

function polygon(g: G, points: Point[]): void {
  g.fillPoints(
    points.map((p) => new PhaserMath.Vector2(p.x, p.y)),
    true,
    true,
  );
}

/** Points round a centre, alternating between two radii (gear teeth, stars). */
function ring(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  count: number,
  turn = 0,
): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < count * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = turn + (i * Math.PI) / count;
    points.push({ x: cx + Math.sin(a) * r, y: cy - Math.cos(a) * r });
  }
  return points;
}

/**
 * Draws an icon in the middle of a box, `colour` for the shape and `hole` for cut-outs (the
 * colour behind the icon). The icon fills about 80% of the box's shorter side.
 */
export function drawIcon(g: G, kind: IconKind, box: Rect, colour: number, hole: number): void {
  const s = Math.min(box.w, box.h) * 0.8;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const u = s / 10; // one tenth of the icon
  const line = Math.max(1, u * 1.1);
  g.fillStyle(colour).lineStyle(line, colour);
  switch (kind) {
    case 'settings':
      polygon(g, ring(cx, cy, 4.6 * u, 3.4 * u, 8));
      g.fillStyle(hole).fillCircle(cx, cy, 1.5 * u);
      break;
    case 'shop':
      g.fillRoundedRect(cx - 3.8 * u, cy - 1.6 * u, 7.6 * u, 6 * u, u);
      g.beginPath()
        .arc(cx, cy - 1.6 * u, 2.2 * u, Math.PI, 0)
        .strokePath();
      break;
    case 'daily':
      g.fillRect(cx - 4 * u, cy - 1 * u, 8 * u, 5.4 * u);
      g.fillRect(cx - 4.6 * u, cy - 3 * u, 9.2 * u, 2.2 * u);
      g.fillStyle(hole).fillRect(cx - 0.5 * u, cy - 3 * u, u, 7.4 * u);
      g.fillStyle(colour)
        .fillCircle(cx - 1.4 * u, cy - 4 * u, 1.2 * u)
        .fillCircle(cx + 1.4 * u, cy - 4 * u, 1.2 * u);
      break;
    case 'events':
      g.fillRect(cx - 3.6 * u, cy - 4.6 * u, 1.1 * u, 9.2 * u);
      polygon(g, [
        { x: cx - 2.5 * u, y: cy - 4.4 * u },
        { x: cx + 4 * u, y: cy - 2.6 * u },
        { x: cx - 2.5 * u, y: cy - 0.6 * u },
      ]);
      break;
    case 'missions':
      for (let i = 0; i < 3; i += 1) {
        const y = cy - 3 * u + i * 3 * u;
        g.fillCircle(cx - 3.2 * u, y, 0.9 * u);
        g.fillRect(cx - 1.6 * u, y - 0.55 * u, 5.2 * u, 1.1 * u);
      }
      break;
    case 'home':
      polygon(g, [
        { x: cx, y: cy - 4.4 * u },
        { x: cx + 4.6 * u, y: cy - 0.4 * u },
        { x: cx - 4.6 * u, y: cy - 0.4 * u },
      ]);
      g.fillRect(cx - 3.2 * u, cy - 0.6 * u, 6.4 * u, 4.8 * u);
      g.fillStyle(hole).fillRect(cx - 0.9 * u, cy + 1.2 * u, 1.8 * u, 3 * u);
      break;
    case 'retry':
      g.beginPath()
        .arc(cx, cy, 3.4 * u, -Math.PI * 0.35, Math.PI * 1.35)
        .strokePath();
      polygon(g, [
        { x: cx + 1.2 * u, y: cy - 4.8 * u },
        { x: cx + 4.4 * u, y: cy - 3.6 * u },
        { x: cx + 1.6 * u, y: cy - 1.4 * u },
      ]);
      break;
    case 'close':
      g.lineStyle(line * 1.4, colour);
      g.lineBetween(cx - 3 * u, cy - 3 * u, cx + 3 * u, cy + 3 * u);
      g.lineBetween(cx + 3 * u, cy - 3 * u, cx - 3 * u, cy + 3 * u);
      break;
    case 'play':
      polygon(g, [
        { x: cx - 2.6 * u, y: cy - 3.8 * u },
        { x: cx + 3.8 * u, y: cy },
        { x: cx - 2.6 * u, y: cy + 3.8 * u },
      ]);
      break;
    case 'pause':
      g.fillRect(cx - 3 * u, cy - 3.6 * u, 2.2 * u, 7.2 * u);
      g.fillRect(cx + 0.8 * u, cy - 3.6 * u, 2.2 * u, 7.2 * u);
      break;
    case 'sound':
      g.fillRect(cx - 4 * u, cy - 1.4 * u, 2.2 * u, 2.8 * u);
      polygon(g, [
        { x: cx - 2.2 * u, y: cy - 1.4 * u },
        { x: cx + 0.6 * u, y: cy - 4 * u },
        { x: cx + 0.6 * u, y: cy + 4 * u },
        { x: cx - 2.2 * u, y: cy + 1.4 * u },
      ]);
      g.beginPath()
        .arc(cx + 1.2 * u, cy, 2.4 * u, -0.9, 0.9)
        .strokePath();
      g.beginPath()
        .arc(cx + 1.2 * u, cy, 4 * u, -0.9, 0.9)
        .strokePath();
      break;
    case 'music':
      g.fillCircle(cx - 2 * u, cy + 3 * u, 1.6 * u);
      g.fillRect(cx - 0.8 * u, cy - 4 * u, u, 7 * u);
      polygon(g, [
        { x: cx - 0.8 * u, y: cy - 4 * u },
        { x: cx + 3.2 * u, y: cy - 2.6 * u },
        { x: cx + 3.2 * u, y: cy - 1.2 * u },
        { x: cx - 0.8 * u, y: cy - 2.6 * u },
      ]);
      break;
    case 'haptics':
      g.fillRoundedRect(cx - 2 * u, cy - 4 * u, 4 * u, 8 * u, 0.8 * u);
      g.fillStyle(hole).fillRect(cx - 1.3 * u, cy - 3 * u, 2.6 * u, 5.4 * u);
      g.lineBetween(cx - 3.6 * u, cy - 2 * u, cx - 3.6 * u, cy + 2 * u);
      g.lineBetween(cx + 3.6 * u, cy - 2 * u, cx + 3.6 * u, cy + 2 * u);
      break;
    case 'heart':
      g.fillCircle(cx - 2 * u, cy - 1.2 * u, 2.4 * u).fillCircle(cx + 2 * u, cy - 1.2 * u, 2.4 * u);
      polygon(g, [
        { x: cx - 4.3 * u, y: cy - 0.4 * u },
        { x: cx + 4.3 * u, y: cy - 0.4 * u },
        { x: cx, y: cy + 4.2 * u },
      ]);
      break;
    case 'coin':
      g.fillCircle(cx, cy, 4.4 * u);
      g.lineStyle(line, hole).strokeCircle(cx, cy, 3 * u);
      break;
    case 'star':
      polygon(g, ring(cx, cy, 4.8 * u, 2 * u, 5));
      break;
    case 'up':
    case 'down': {
      const d = kind === 'up' ? -1 : 1;
      polygon(g, [
        { x: cx - 4 * u, y: cy - 2 * u * d },
        { x: cx + 4 * u, y: cy - 2 * u * d },
        { x: cx, y: cy + 2.4 * u * d },
      ]);
      break;
    }
    case 'back':
      polygon(g, [
        { x: cx - 4 * u, y: cy },
        { x: cx, y: cy - 4 * u },
        { x: cx, y: cy + 4 * u },
      ]);
      g.fillRect(cx - 0.4 * u, cy - 1.2 * u, 4.4 * u, 2.4 * u);
      break;
    case 'lock':
      g.fillRoundedRect(cx - 3.4 * u, cy - 0.6 * u, 6.8 * u, 5 * u, 0.8 * u);
      g.beginPath()
        .arc(cx, cy - 0.8 * u, 2.4 * u, Math.PI, 0)
        .strokePath();
      break;
    case 'ad':
      g.fillRoundedRect(cx - 4.6 * u, cy - 3 * u, 9.2 * u, 6 * u, u);
      g.fillStyle(hole);
      polygon(g, [
        { x: cx - 1.2 * u, y: cy - 1.8 * u },
        { x: cx + 2 * u, y: cy },
        { x: cx - 1.2 * u, y: cy + 1.8 * u },
      ]);
      break;
  }
}
