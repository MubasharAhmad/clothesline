// Layouts for the menu screens (PLAN Phase 8, RESPONSIVE.md section 4.3): home, popups,
// settings, the splash and the UI gallery. Pure, like the rest of the layout engine.

import { bottom, centred, clamp, inset, type Rect, rect, right } from './rect';
import type { LayoutButton, LayoutSettings, RegionName } from './types';

export interface Arranged {
  column: Rect;
  regions: Partial<Record<RegionName, Rect>>;
  buttons: LayoutButton[];
}

/** Popup button ids from left to right: the main one sits on the right, nearest the thumb. */
const popupButtonIds = [
  ['primary'],
  ['secondary', 'primary'],
  ['tertiary', 'secondary', 'primary'],
];

export function topBarHeight(
  available: number,
  settings: LayoutSettings,
  textScale: number,
): number {
  const bar = settings.regions.topBar;
  return clamp(bar.share * available, bar.min * textScale, bar.max * textScale);
}

/** A square button the height of the bar (at least the minimum size) at the bar's right end. */
export function cornerButton(id: string, topBar: Rect, settings: LayoutSettings): LayoutButton {
  const side = Math.max(settings.minButtonSize, topBar.h);
  return { id, rect: rect(right(topBar) - side, topBar.y, side, topBar.h), reach: 'side' };
}

/**
 * Home: top bar (counters and settings), a strip of side buttons at the column's right edge,
 * the title, and the Play button, the biggest button, centred low in the column.
 */
export function home(column: Rect, settings: LayoutSettings, textScale: number): Arranged {
  const topBar = rect(column.x, column.y, column.w, topBarHeight(column.h, settings, textScale));
  const { playWidthFactor, playMaxWidth, playHeight, playCentre } = settings.home;
  const { sideButtons, sideButtonSize, sideGap } = settings.home;
  const below = rect(
    column.x,
    bottom(topBar) + sideGap,
    column.w,
    bottom(column) - bottom(topBar) - sideGap,
  );
  // Side buttons shrink to fit the strip's height, never below the minimum size.
  const count = sideButtons.length;
  const fitted = (below.h - (count - 1) * sideGap) / count;
  const size = Math.max(settings.minButtonSize, Math.min(sideButtonSize, fitted));
  const side = rect(right(column) - size, below.y, size, below.h);
  const buttons: LayoutButton[] = [cornerButton('settings', topBar, settings)];
  sideButtons.forEach((id, index) => {
    buttons.push({
      id,
      rect: rect(side.x, side.y + index * (size + sideGap), size, size),
      reach: 'side',
    });
  });
  // Play stays centred in the column, clear of the strip on both sides.
  const middleW = column.w - 2 * (size + sideGap);
  const playH = clamp(playHeight.share * column.h, playHeight.min, playHeight.max);
  const playW = Math.max(
    settings.minButtonSize,
    Math.min(column.w * playWidthFactor, playMaxWidth, middleW),
  );
  const centreY = column.y + column.h * playCentre;
  const playY = clamp(centreY - playH / 2, below.y, bottom(column) - playH);
  const play = rect(column.x + (column.w - playW) / 2, playY, playW, playH);
  const title = rect(column.x + size + sideGap, below.y, middleW, play.y - below.y - sideGap);
  buttons.push({ id: 'play', rect: play, reach: 'main' });
  return { column, regions: { topBar, side, title, play }, buttons };
}

export interface PopupOptions {
  buttons: number;
  close: boolean;
}

/** A centred panel with a body and a pinned row of 1 to 3 buttons, and an optional close button. */
export function popup(
  safe: Rect,
  margin: number,
  settings: LayoutSettings,
  options: PopupOptions,
): Arranged {
  const p = settings.popup;
  const width = Math.min(safe.w - 2 * margin, p.maxWidth);
  const height = Math.min(p.preferredHeight, p.maxHeightShare * safe.h, safe.h - 2 * margin);
  const panel = centred(safe, width, height);
  const inner = inset(panel, p.padding);
  const buttonH = Math.max(settings.minButtonSize, p.buttonHeight);
  const row = rect(inner.x, bottom(inner) - buttonH, inner.w, buttonH);
  const closeSize = Math.max(settings.minButtonSize, p.closeSize);
  const top = options.close ? Math.max(inner.y, panel.y + closeSize) : inner.y;
  const body = rect(inner.x, top, inner.w, row.y - top - p.padding);
  const ids = popupButtonIds[clamp(Math.round(options.buttons), 1, 3) - 1] ?? ['primary'];
  const n = ids.length;
  const buttonW = Math.max(
    settings.minButtonSize,
    Math.min(p.buttonMaxWidth, (row.w - (n - 1) * p.buttonGap) / n),
  );
  const rowW = n * buttonW + (n - 1) * p.buttonGap;
  const startX = row.x + (row.w - rowW) / 2;
  const buttons: LayoutButton[] = ids.map((id, index) => ({
    id,
    rect: rect(startX + index * (buttonW + p.buttonGap), row.y, buttonW, buttonH),
    reach: 'main',
  }));
  if (options.close) {
    buttons.push({
      id: 'close',
      rect: rect(right(panel) - closeSize, panel.y, closeSize, closeSize),
      reach: 'side',
    });
  }
  // The panel holds the body and the button row, so only those two are listed.
  return { column: panel, regions: { body, buttons: row }, buttons };
}

/** Settings: a top bar with the back button, and a list of rows below it, no wider than a popup. */
export function settingsScreen(
  column: Rect,
  settings: LayoutSettings,
  textScale: number,
): Arranged {
  const topBar = rect(column.x, column.y, column.w, topBarHeight(column.h, settings, textScale));
  const side = Math.max(settings.minButtonSize, topBar.h);
  const back: LayoutButton = {
    id: 'back',
    rect: rect(topBar.x, topBar.y, side, topBar.h),
    reach: 'side',
  };
  const gap = settings.settings.rowGap;
  const listW = Math.min(column.w, settings.settings.listMaxWidth);
  const list = rect(
    column.x + (column.w - listW) / 2,
    bottom(topBar) + gap,
    listW,
    bottom(column) - bottom(topBar) - gap,
  );
  return { column, regions: { topBar, list }, buttons: [back] };
}

/** Splash: the logo, the loading bar and a tip, stacked in the column. Nothing to tap. */
export function splash(column: Rect, settings: LayoutSettings): Arranged {
  const s = settings.splash;
  const at = (share: number): number => column.y + column.h * share;
  const logo = rect(column.x, at(s.logoTop), column.w, at(s.logoBottom) - at(s.logoTop));
  const barW = Math.min(s.barMaxWidth, column.w * 0.8);
  const bar = rect(
    column.x + (column.w - barW) / 2,
    at(s.barCentre) - s.barHeight / 2,
    barW,
    s.barHeight,
  );
  const tip = rect(column.x, at(s.tipTop), column.w, at(s.tipBottom) - at(s.tipTop));
  return { column, regions: { logo, bar, tip }, buttons: [] };
}

/** UI gallery (PLAN 8.1): a row of tabs on top and a page below it. */
export function gallery(column: Rect, settings: LayoutSettings, textScale: number): Arranged {
  const g = settings.gallery;
  const line = Math.max(settings.minButtonSize, g.tabsHeight * textScale);
  // Four tabs side by side need room; on narrow screens they take two lines.
  const twoLines = (column.w - 3 * g.gap) / 4 < g.minTabWidth;
  const tabsH = twoLines ? 2 * line + g.gap : line;
  const tabs = rect(column.x, column.y, column.w, tabsH);
  const body = rect(column.x, bottom(tabs) + g.gap, column.w, column.h - tabsH - g.gap);
  return { column, regions: { tabs, body }, buttons: [] };
}
