// The pure layout engine (RESPONSIVE.md section 4). Takes the viewport, safe area
// insets and settings; returns rectangles in CSS px for every region.

import { bottom, centred, clamp, inset, mirror, type Rect, rect, right } from './rect';
import type {
  LayoutButton,
  LayoutInput,
  LayoutMode,
  LayoutSettings,
  LayoutSpec,
  RegionName,
} from './types';

type Regions = Partial<Record<RegionName, Rect>>;

interface Arranged {
  column: Rect;
  regions: Regions;
  buttons: LayoutButton[];
}

/** Picks the mode from the safe area's size (thresholds in layout.json). */
export function chooseMode(
  safeWidth: number,
  safeHeight: number,
  settings: LayoutSettings,
): LayoutMode {
  const aspect = safeWidth / Math.max(1, safeHeight);
  if (aspect <= settings.portraitMaxAspect) return 'portrait';
  return safeHeight >= settings.compactMaxHeight ? 'landscape-frame' : 'landscape-compact';
}

/** The extra margin inside the safe area: max(8, 2% of the short side). */
export function safeMargin(safe: Rect, settings: LayoutSettings): number {
  return Math.max(
    settings.safeMarginMin,
    settings.safeMarginShortSideFactor * Math.min(safe.w, safe.h),
  );
}

function playColumn(content: Rect, mode: LayoutMode, settings: LayoutSettings): Rect {
  if (mode === 'landscape-compact') return content;
  const factor =
    mode === 'portrait' ? settings.portraitColumnMaxWidthFactor : settings.frameColumnWidthFactor;
  const width = Math.min(content.w, factor * content.h);
  return rect(content.x + (content.w - width) / 2, content.y, width, content.h);
}

function topBarHeight(available: number, settings: LayoutSettings, textScale: number): number {
  const bar = settings.regions.topBar;
  return clamp(bar.share * available, bar.min * textScale, bar.max * textScale);
}

/** A square button of at least the minimum size, centred in a slot. */
function slotButton(
  id: string,
  slot: Rect,
  settings: LayoutSettings,
  reach: LayoutButton['reach'],
): LayoutButton {
  const side = Math.max(settings.minButtonSize, Math.min(slot.w, slot.h));
  return { id, rect: centred(slot, side, side), reach };
}

function boosterButtons(bar: Rect, vertical: boolean, settings: LayoutSettings): LayoutButton[] {
  const count = settings.boosterCount;
  const buttons: LayoutButton[] = [];
  for (let i = 0; i < count; i++) {
    const slot = vertical
      ? rect(bar.x, bar.y + (i * bar.h) / count, bar.w, bar.h / count)
      : rect(bar.x + (i * bar.w) / count, bar.y, bar.w / count, bar.h);
    buttons.push(slotButton(`booster${String(i + 1)}`, slot, settings, 'main'));
  }
  return buttons;
}

function pauseButton(topBar: Rect, settings: LayoutSettings): LayoutButton {
  const side = Math.max(settings.minButtonSize, topBar.h);
  return { id: 'pause', rect: rect(right(topBar) - side, topBar.y, side, topBar.h), reach: 'side' };
}

/** Stacks lines, basket and pile in the given box, sharing its height by their shares. */
function stackFlexible(
  box: Rect,
  names: ('lines' | 'basket' | 'pile')[],
  settings: LayoutSettings,
): Regions {
  const total = names.reduce((sum, name) => sum + settings.regions[name].share, 0);
  const regions: Regions = {};
  let y = box.y;
  for (const name of names) {
    const h = (box.h * settings.regions[name].share) / total;
    regions[name] = rect(box.x, y, box.w, h);
    y += h;
  }
  return regions;
}

/**
 * With a clothes rack, the pile's region gives part of itself to the rack: a column at its right
 * edge (the left edge once mirrored for left-handed play), a share of the width kept between
 * min and max. In landscape-compact the pile is narrow and short, so the rack lies along its
 * bottom as a row instead, which keeps pile items big enough to read.
 */
function withRack(regions: Regions, settings: LayoutSettings, mode: LayoutMode): Regions {
  const pile = regions.pile;
  if (pile === undefined) return regions;
  const sizes = settings.regions.rack;
  if (mode === 'landscape-compact') {
    const h = Math.min(clamp(sizes.share * pile.h, sizes.min, sizes.max), pile.h / 2);
    return {
      ...regions,
      pile: rect(pile.x, pile.y, pile.w, pile.h - h),
      rack: rect(pile.x, bottom(pile) - h, pile.w, h),
    };
  }
  const w = Math.min(clamp(sizes.share * pile.w, sizes.min, sizes.max), pile.w / 2);
  return {
    ...regions,
    pile: rect(pile.x, pile.y, pile.w - w, pile.h),
    rack: rect(right(pile) - w, pile.y, w, pile.h),
  };
}

function gameplayColumn(column: Rect, settings: LayoutSettings, textScale: number): Arranged {
  const top = topBarHeight(column.h, settings, textScale);
  const booster = settings.regions.boosterBar;
  const boosterH = clamp(booster.share * column.h, booster.min, booster.max);
  const topBar = rect(column.x, column.y, column.w, top);
  const boosterBar = rect(column.x, bottom(column) - boosterH, column.w, boosterH);
  const middle = rect(column.x, bottom(topBar), column.w, boosterBar.y - bottom(topBar));
  return {
    column,
    regions: {
      topBar,
      ...stackFlexible(middle, ['lines', 'basket', 'pile'], settings),
      boosterBar,
    },
    buttons: [pauseButton(topBar, settings), ...boosterButtons(boosterBar, false, settings)],
  };
}

function gameplayCompact(content: Rect, settings: LayoutSettings, textScale: number): Arranged {
  const booster = settings.regions.boosterBar;
  const boosterW = clamp(booster.share * content.w, booster.min, booster.max);
  const boosterBar = rect(right(content) - boosterW, content.y, boosterW, content.h);
  const play = rect(content.x, content.y, content.w - boosterW, content.h);
  // A thin strip: just tall enough for its buttons.
  const topBar = rect(play.x, play.y, play.w, settings.regions.topBar.min * textScale);
  const below = rect(play.x, bottom(topBar), play.w, bottom(play) - bottom(topBar));
  const leftW = below.w * settings.compactLeftShare;
  const left = rect(below.x, below.y, leftW, below.h);
  const pile = rect(below.x + leftW, below.y, below.w - leftW, below.h);
  return {
    column: content,
    regions: { topBar, ...stackFlexible(left, ['lines', 'basket'], settings), pile, boosterBar },
    buttons: [pauseButton(topBar, settings), ...boosterButtons(boosterBar, true, settings)],
  };
}

function home(column: Rect, settings: LayoutSettings, textScale: number): Arranged {
  const topBar = rect(column.x, column.y, column.w, topBarHeight(column.h, settings, textScale));
  const { playWidthFactor, playMaxWidth, playHeight, playCentre } = settings.home;
  const playH = clamp(playHeight.share * column.h, playHeight.min, playHeight.max);
  const playW = Math.max(
    settings.minButtonSize,
    Math.min(column.w * playWidthFactor, playMaxWidth),
  );
  const centreY = column.y + column.h * playCentre;
  const playY = clamp(centreY - playH / 2, bottom(topBar), bottom(column) - playH);
  const play = rect(column.x + (column.w - playW) / 2, playY, playW, playH);
  const title = rect(column.x, bottom(topBar), column.w, play.y - bottom(topBar));
  return {
    column,
    regions: { topBar, title, play },
    buttons: [
      { id: 'settings', rect: pauseButton(topBar, settings).rect, reach: 'side' },
      { id: 'play', rect: play, reach: 'main' },
    ],
  };
}

function popup(safe: Rect, margin: number, settings: LayoutSettings): Arranged {
  const p = settings.popup;
  const width = Math.min(safe.w - 2 * margin, p.maxWidth);
  const height = Math.min(p.preferredHeight, p.maxHeightShare * safe.h, safe.h - 2 * margin);
  const panel = centred(safe, width, height);
  const inner = inset(panel, p.padding);
  const buttonH = Math.max(settings.minButtonSize, p.buttonHeight);
  const buttons = rect(inner.x, bottom(inner) - buttonH, inner.w, buttonH);
  const body = rect(inner.x, inner.y, inner.w, buttons.y - inner.y - p.padding);
  const buttonW = Math.max(settings.minButtonSize, Math.min(inner.w, p.buttonMaxWidth));
  return {
    column: panel,
    // The panel holds the body and the button row, so only those two are listed.
    regions: { body, buttons },
    buttons: [{ id: 'primary', rect: centred(buttons, buttonW, buttonH), reach: 'main' }],
  };
}

function mirrorAll(arranged: Arranged, axis: number): Arranged {
  const regions: Regions = {};
  for (const [name, value] of Object.entries(arranged.regions) as [RegionName, Rect][]) {
    regions[name] = mirror(value, axis);
  }
  return {
    column: mirror(arranged.column, axis),
    regions,
    buttons: arranged.buttons.map((button) => ({ ...button, rect: mirror(button.rect, axis) })),
  };
}

/** Lays out one screen for one viewport. */
export function computeLayout(input: LayoutInput, settings: LayoutSettings): LayoutSpec {
  const { width, height, insets } = input;
  const viewport = rect(0, 0, width, height);
  const safe = rect(
    insets.left,
    insets.top,
    width - insets.left - insets.right,
    height - insets.top - insets.bottom,
  );
  const mode = chooseMode(safe.w, safe.h, settings);
  const margin = safeMargin(safe, settings);
  const content = inset(safe, margin);
  const textScale = input.largeText ? settings.largeTextFactor : 1;
  const column = playColumn(content, mode, settings);

  let arranged: Arranged;
  if (input.screen === 'popup') arranged = popup(safe, margin, settings);
  else if (input.screen === 'home') arranged = home(column, settings, textScale);
  else if (mode === 'landscape-compact') arranged = gameplayCompact(content, settings, textScale);
  else arranged = gameplayColumn(column, settings, textScale);
  if (input.screen === 'gameplay' && input.rack === true) {
    arranged = { ...arranged, regions: withRack(arranged.regions, settings, mode) };
  }

  // Left-handed: side buttons and the booster bar swap sides (FEATURES 20).
  if (input.leftHanded) arranged = mirrorAll(arranged, content.x + content.w / 2);

  const sides =
    arranged.column.w < content.w && input.screen !== 'popup'
      ? [
          rect(viewport.x, viewport.y, arranged.column.x - viewport.x, viewport.h),
          rect(
            right(arranged.column),
            viewport.y,
            right(viewport) - right(arranged.column),
            viewport.h,
          ),
        ]
      : [];

  return {
    mode,
    screen: input.screen,
    viewport,
    safe,
    content,
    margin,
    column: arranged.column,
    sides,
    regions: arranged.regions,
    buttons: arranged.buttons,
    textScale,
    leftHanded: input.leftHanded,
  };
}
