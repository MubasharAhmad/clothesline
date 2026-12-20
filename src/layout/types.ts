import type { LayoutConfig } from '@config/schemas';
import type { Rect } from './rect';

export type { Rect } from './rect';

/** RESPONSIVE.md section 4. */
export type LayoutMode = 'portrait' | 'landscape-frame' | 'landscape-compact';

/** The kind of screen being laid out. */
export type ScreenKind = 'gameplay' | 'home' | 'popup' | 'settings' | 'splash' | 'gallery';

export interface LayoutInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface LayoutInput {
  /** Full viewport, CSS px. */
  width: number;
  height: number;
  insets: LayoutInsets;
  leftHanded: boolean;
  largeText: boolean;
  screen: ScreenKind;
  /** Gameplay only: the level has a clothes rack, so the pile row gives it a side column (PLAN 7.3). */
  rack?: boolean;
  /** Popup only: how many buttons sit in its pinned row (1 to 3, default 1; PLAN 8.1). */
  popupButtons?: number;
  /** Popup only: a close button in the panel's top corner. */
  popupClose?: boolean;
}

export type GameplayRegion = 'topBar' | 'lines' | 'basket' | 'pile' | 'rack' | 'boosterBar';
export type HomeRegion = 'topBar' | 'title' | 'play' | 'side';
export type PopupRegion = 'panel' | 'body' | 'buttons';
export type MenuRegion = 'list' | 'logo' | 'bar' | 'tip' | 'tabs';
export type RegionName = GameplayRegion | HomeRegion | PopupRegion | MenuRegion;

export interface LayoutButton {
  id: string;
  rect: Rect;
  /** Main actions (boosters, Play, a popup's main button) must sit in the bottom 60% in portrait. */
  reach: 'main' | 'side';
}

export interface LayoutSpec {
  mode: LayoutMode;
  screen: ScreenKind;
  /** The whole viewport: backgrounds fill this. */
  viewport: Rect;
  /** Inside the safe area insets. */
  safe: Rect;
  /** The safe area minus the extra margin: everything interactive stays in here. */
  content: Rect;
  margin: number;
  /** The play column (portrait column, centred frame, or the content area in compact mode). */
  column: Rect;
  /** Decorated background areas beside the column (may be empty). */
  sides: Rect[];
  /** Named regions for the screen; all of them are interactive and must not overlap. */
  regions: Partial<Record<RegionName, Rect>>;
  buttons: LayoutButton[];
  /** Text size multiplier: 1, or the large text factor. */
  textScale: number;
  leftHanded: boolean;
}

export type LayoutSettings = LayoutConfig;
