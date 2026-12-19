// Shape maths and a supersampled rasterizer for the placeholder art.
// Shapes live in a unit square (0 to 1, y down) and are scaled to the frame.

/** True when a point is inside the shape. */
export type Shape = (x: number, y: number) => boolean;

export interface Pixels {
  width: number;
  height: number;
  /** RGBA, straight alpha. */
  data: Uint8Array;
}

export function polygon(points: readonly (readonly [number, number])[]): Shape {
  return (x, y) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
      const a = points[i];
      const b = points[j];
      if (a === undefined || b === undefined) continue;
      const crosses = a[1] > y !== b[1] > y;
      if (crosses && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  };
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): Shape {
  return (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
}

export function roundRect(x0: number, y0: number, w: number, h: number, r: number): Shape {
  return (x, y) => {
    if (x < x0 || y < y0 || x > x0 + w || y > y0 + h) return false;
    const dx = Math.max(x0 + r - x, 0, x - (x0 + w - r));
    const dy = Math.max(y0 + r - y, 0, y - (y0 + h - r));
    return dx * dx + dy * dy <= r * r;
  };
}

export function union(...shapes: Shape[]): Shape {
  return (x, y) => shapes.some((shape) => shape(x, y));
}

export function intersect(a: Shape, b: Shape): Shape {
  return (x, y) => a(x, y) && b(x, y);
}

export function minus(a: Shape, b: Shape): Shape {
  return (x, y) => a(x, y) && !b(x, y);
}

/** A thick line between two points (a stroke). */
export function segment(x1: number, y1: number, x2: number, y2: number, width: number): Shape {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  return (x, y) => {
    const t =
      lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSq));
    const px = x1 + t * dx - x;
    const py = y1 + t * dy - y;
    return px * px + py * py <= (width / 2) ** 2;
  };
}

/** What one sample point shows; undefined means transparent. */
export type Sampler = (x: number, y: number) => readonly [number, number, number] | undefined;

const ringDirections = 12;

/** True when the point is inside the shape but within `width` of its edge. */
export function nearEdge(shape: Shape, x: number, y: number, width: number): boolean {
  for (let i = 0; i < ringDirections; i += 1) {
    const angle = (i / ringDirections) * Math.PI * 2;
    if (!shape(x + Math.cos(angle) * width, y + Math.sin(angle) * width)) return true;
  }
  return false;
}

/** Draws a sampler into a w × h image with `ss` × `ss` samples per pixel. */
export function rasterize(width: number, height: number, sampler: Sampler, ss = 3): Pixels {
  const data = new Uint8Array(width * height * 4);
  const samples = ss * ss;
  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let hits = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const colour = sampler((px + (sx + 0.5) / ss) / width, (py + (sy + 0.5) / ss) / height);
          if (colour === undefined) continue;
          r += colour[0];
          g += colour[1];
          b += colour[2];
          hits += 1;
        }
      }
      if (hits === 0) continue;
      const at = (py * width + px) * 4;
      data[at] = Math.round(r / hits);
      data[at + 1] = Math.round(g / hits);
      data[at + 2] = Math.round(b / hits);
      data[at + 3] = Math.round((hits / samples) * 255);
    }
  }
  return { width, height, data };
}
