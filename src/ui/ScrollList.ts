import { type Rect, rect } from '@layout/index';
import type { Input, Scene } from 'phaser';
import { Button } from './Button';
import type { Focusable } from './focus';
import { clampFirstRow, revealRow } from './logic';
import type { UiPlace, UiTheme } from './theme';

// A scrolling list of rows (PLAN 8.1, RESPONSIVE.md section 4.3) for content that may not fit,
// such as the settings. Input is tap only (RESPONSIVE.md section 7), so the list scrolls a whole
// row at a time with up and down buttons under it (and the mouse wheel and the keyboard focus);
// rows that are not fully in view are hidden, so nothing is ever drawn half outside the list.

/** One row: lays itself out in the box it is given. */
export interface ListRow {
  layout(box: Rect, place: UiPlace): void;
  setVisible(visible: boolean): void;
  focusables(): Focusable[];
}

const arrowMaxWidth = 120;
const minRow = 44;

export class ScrollList {
  private readonly rows: readonly ListRow[];
  private readonly up: Button;
  private readonly down: Button;
  private readonly rowHeight: number;
  private readonly gap: number;
  private readonly wrapped = new Map<Focusable, Focusable>();
  private readonly minColumnWidth: number | undefined;
  /** Index of the first line of cells in view, lines that fit, and cells per line. */
  private first = 0;
  private visible = 0;
  private columns = 1;
  private box: Rect = rect(0, 0, 0, 0);
  private place: UiPlace = { textScale: 1, renderScale: 1 };

  constructor(
    scene: Scene,
    theme: UiTheme,
    options: {
      id: string;
      rows: readonly ListRow[];
      rowHeight: number;
      gap: number;
      depth?: number;
      /** Rows sit side by side, in as many columns of at least this width as fit (wide popups). */
      minColumnWidth?: number;
    },
  ) {
    this.rows = options.rows;
    this.minColumnWidth = options.minColumnWidth;
    this.rowHeight = options.rowHeight;
    this.gap = options.gap;
    const depth = options.depth === undefined ? {} : { depth: options.depth };
    this.up = new Button(scene, theme, {
      id: `${options.id}Up`,
      style: 'secondary',
      icon: 'up',
      ...depth,
      onPress: () => {
        this.scrollBy(-1);
      },
    });
    this.down = new Button(scene, theme, {
      id: `${options.id}Down`,
      style: 'secondary',
      icon: 'down',
      ...depth,
      onPress: () => {
        this.scrollBy(1);
      },
    });
    scene.input.on('wheel', (pointer: Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      const b = this.box;
      const inside =
        pointer.worldX >= b.x &&
        pointer.worldX < b.x + b.w &&
        pointer.worldY >= b.y &&
        pointer.worldY < b.y + b.h;
      if (inside && dy !== 0) this.scrollBy(Math.sign(dy));
    });
  }

  /** Index of the first row in view, and how many rows fit. */
  get view(): { first: number; visible: number; lines: number; columns: number } {
    return { first: this.first, visible: this.visible, lines: this.lines, columns: this.columns };
  }

  /** Lines of cells: rows divided into the columns. */
  private get lines(): number {
    return Math.ceil(this.rows.length / this.columns);
  }

  get arrows(): { up: Button; down: Button } {
    return { up: this.up, down: this.down };
  }

  layout(box: Rect, place: UiPlace): void {
    this.box = box;
    this.place = place;
    const rowH = Math.max(minRow, this.rowHeight * place.textScale);
    const step = rowH + this.gap;
    const fitColumns =
      this.minColumnWidth === undefined
        ? 1
        : Math.floor((box.w + this.gap) / (this.minColumnWidth + this.gap));
    const all = Math.floor((box.h + this.gap) / step);
    // One column while the rows fit the height; side by side only when they would not.
    const maxColumns = Math.max(1, Math.min(this.rows.length, fitColumns));
    this.columns = 1;
    while (this.columns < maxColumns && all < this.lines) this.columns += 1;
    const needArrows = all < this.lines;
    const arrowH = minRow;
    const space = needArrows ? box.h - arrowH - this.gap : box.h;
    this.visible = Math.max(1, Math.min(this.lines, Math.floor((space + this.gap) / step)));
    this.first = clampFirstRow(this.first, this.lines, this.visible);
    if (needArrows) {
      const w = Math.min(arrowMaxWidth, (box.w - this.gap) / 2);
      const y = box.y + box.h - arrowH;
      const mid = box.x + box.w / 2;
      this.up.layout(rect(mid - this.gap / 2 - w, y, w, arrowH), place);
      this.down.layout(rect(mid + this.gap / 2, y, w, arrowH), place);
    }
    this.up.setVisible(needArrows);
    this.down.setVisible(needArrows);
    this.placeRows(rowH, step);
  }

  scrollBy(rows: number): void {
    this.scrollTo(this.first + rows, true);
  }

  /** Scrolls so the line of cells is in view; with `asFirst`, makes it the first line in view. */
  scrollTo(line: number, asFirst = false): void {
    const next = asFirst
      ? clampFirstRow(line, this.lines, this.visible)
      : revealRow(this.first, line, this.lines, this.visible);
    if (next === this.first) return;
    this.first = next;
    this.layout(this.box, this.place);
  }

  /** Every row's focus targets in order (rows out of view scroll in when focused), then the arrows. */
  focusables(): Focusable[] {
    const out: Focusable[] = [];
    this.rows.forEach((row, index) => {
      for (const target of row.focusables()) out.push(this.wrap(target, index));
    });
    out.push(this.up, this.down);
    return out;
  }

  setVisible(visible: boolean): void {
    if (!visible) {
      for (const row of this.rows) row.setVisible(false);
      this.up.setVisible(false);
      this.down.setVisible(false);
    } else this.layout(this.box, this.place);
  }

  private placeRows(rowH: number, step: number): void {
    const cols = this.columns;
    const cellW = (this.box.w - (cols - 1) * this.gap) / cols;
    this.rows.forEach((row, index) => {
      const slot = Math.floor(index / cols) - this.first;
      const shown = slot >= 0 && slot < this.visible;
      const x = this.box.x + (index % cols) * (cellW + this.gap);
      if (shown) row.layout(rect(x, this.box.y + slot * step, cellW, rowH), this.place);
      row.setVisible(shown);
    });
    this.up.setEnabled(this.first > 0);
    this.down.setEnabled(this.first + this.visible < this.lines);
  }

  private wrap(target: Focusable, index: number): Focusable {
    let wrapper = this.wrapped.get(target);
    if (wrapper === undefined) {
      const inView = (): boolean => this.inView(index);
      const reveal = (): void => {
        this.scrollTo(Math.floor(index / this.columns));
      };
      wrapper = {
        focusId: target.focusId,
        get enabled() {
          return target.enabled;
        },
        focusRect: () => target.focusRect(),
        canFocus: () => (inView() ? target.canFocus() : target.enabled),
        activate: () => {
          target.activate();
        },
        reveal,
      };
      this.wrapped.set(target, wrapper);
    }
    return wrapper;
  }

  private inView(index: number): boolean {
    const line = Math.floor(index / this.columns);
    return line >= this.first && line < this.first + this.visible;
  }
}
