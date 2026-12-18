import { fitText, type Rect, type TextFit, type TextSizes } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';

// The one way the game makes text (RESPONSIVE.md section 5): sharp at the
// render scale, between the minimum and maximum sizes, scaled by Large text,
// shrunk to fit its box and then wrapped, and right aligned for RTL languages.

export type TextAlign = 'start' | 'centre';

export interface TextOptions {
  /** Wanted size in CSS px before the text scale. */
  size: number;
  colour: string;
  bold?: boolean;
  align?: TextAlign;
  /** Right-to-left language: flips alignment (Phase 16 sets this from the language). */
  rtl?: boolean;
  fontFamily?: string;
}

export interface TextPlacement {
  box: Rect;
  /** 1, or the large text factor. */
  textScale: number;
  renderScale: number;
}

/** Data keys on the text object that the layout report reads. */
export const layoutBoxKey = 'layoutBox';
export const layoutFitsKey = 'layoutFits';

const defaultFont = 'system-ui, sans-serif';

/** A text object that fits itself inside a box each time it is laid out. */
export class FittedText {
  readonly object: GameObjects.Text;
  private readonly options: TextOptions;
  private readonly sizes: TextSizes;
  private lastFit?: TextFit;
  private lastPlacement?: TextPlacement;

  constructor(scene: Scene, text: string, options: TextOptions, sizes: TextSizes) {
    this.options = options;
    this.sizes = sizes;
    this.object = scene.add.text(0, 0, text, {
      fontFamily: options.fontFamily ?? defaultFont,
      fontSize: `${String(options.size)}px`,
      fontStyle: options.bold === true ? 'bold' : 'normal',
      color: options.colour,
      align: this.textAlign(),
      rtl: options.rtl === true,
    });
  }

  /** The last fit, for the layout report and tests. */
  get fit(): TextFit | undefined {
    return this.lastFit;
  }

  /** The box the text was last fitted to. */
  get box(): Rect | undefined {
    return this.lastPlacement?.box;
  }

  /** Changes the words and fits them again in the same box. */
  setText(text: string): void {
    this.object.setText(text);
    if (this.lastPlacement !== undefined) this.layout(this.lastPlacement);
  }

  /** Fits the text into the box and places it there. */
  layout(placement: TextPlacement): void {
    const { box, textScale, renderScale } = placement;
    const text = this.object;
    text.setResolution(renderScale);
    const fit = fitText(
      text.text,
      this.options.size * textScale,
      { width: box.w, height: box.h },
      this.sizes,
      (_s, fontSize, wrapWidth) => {
        text.setFontSize(fontSize);
        text.setWordWrapWidth(wrapWidth ?? null);
        return { width: text.width, height: text.height };
      },
    );
    text.setFontSize(fit.fontSize);
    text.setWordWrapWidth(fit.wrapWidth ?? null);
    this.lastFit = { ...fit, size: { width: text.width, height: text.height } };
    this.lastPlacement = placement;
    // Read by the layout report (src/game/debug/layoutReport.ts).
    text.setData(layoutBoxKey, box).setData(layoutFitsKey, fit.fits);
    const centre = (this.options.align ?? 'centre') === 'centre';
    const rtl = this.options.rtl === true;
    const originX = centre ? 0.5 : rtl ? 1 : 0;
    const x = centre ? box.x + box.w / 2 : rtl ? box.x + box.w : box.x;
    text.setOrigin(originX, 0.5).setPosition(x, box.y + box.h / 2);
  }

  /** Where the text is drawn now, in CSS px. */
  bounds(): Rect {
    const b = this.object.getBounds();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }

  destroy(): void {
    this.object.destroy();
  }

  private textAlign(): 'left' | 'right' | 'center' {
    if ((this.options.align ?? 'centre') === 'centre') return 'center';
    return this.options.rtl === true ? 'right' : 'left';
  }
}
