import type { ArtConfig } from '@config/index';
import type { Colour } from '@core/types';
import { Display } from 'phaser';
import type { PatternName } from './frames';

/** A "#rrggbb" config colour as a number for Phaser tints and fills. */
export function hex(colour: string): number {
  return Display.Color.HexStringToColor(colour).color;
}

/** Fill, pattern and pattern tint for one clothing colour. */
export interface ColourLook {
  fill: number;
  pattern: PatternName;
  patternTint: number;
}

/** The look of one clothing colour from art.json. */
export function colourLook(art: ArtConfig, colour: Colour): ColourLook {
  const entry = art.colours[colour];
  // Safe: art.json's schema only accepts the pattern names in frames.ts.
  return {
    fill: hex(entry.fill),
    pattern: entry.pattern as PatternName,
    patternTint: hex(entry.patternTint),
  };
}

/** Multiplies each channel of a colour, for covered items drawn darker. */
export function shade(colour: number, factor: number): number {
  const r = Math.round(((colour >> 16) & 0xff) * factor);
  const g = Math.round(((colour >> 8) & 0xff) * factor);
  const b = Math.round((colour & 0xff) * factor);
  return (r << 16) | (g << 8) | b;
}

/** Blends two colours channel by channel (0 = a, 1 = b). */
export function mix(a: number, b: number, amount: number): number {
  const t = Math.max(0, Math.min(1, amount));
  const channel = (shift: number): number => {
    const from = (a >> shift) & 0xff;
    const to = (b >> shift) & 0xff;
    return Math.round(from + (to - from) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}
