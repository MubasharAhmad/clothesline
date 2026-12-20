import type { GameConfig } from '@config/index';
import type { TextSizes } from '@layout/index';
import { Display } from 'phaser';

// Colours and text sizes every UI component reads (PLAN 8.1), gathered once from the config.

export interface UiTheme {
  text: string;
  /** Text size limits (RESPONSIVE.md section 5). */
  sizes: TextSizes;
  panel: number;
  dim: number;
  dimAlpha: number;
  primary: number;
  primaryText: string;
  secondary: number;
  secondaryText: string;
  disabledAlpha: number;
  focus: number;
  focusWidth: number;
  toggleOn: number;
  toggleOff: number;
  badge: number;
  badgeText: string;
  icon: number;
  progress: number;
  progressTrack: number;
  star: number;
  starEmpty: number;
  coin: number;
  heart: number;
  tags: { normal: number; hard: number; superHard: number };
}

/** A "#rrggbb" colour as a number. */
export function colour(value: string): number {
  return Display.Color.HexStringToColor(value).color;
}

export function themeFrom(config: GameConfig): UiTheme {
  const ui = config.display.ui;
  const kit = ui.kit;
  const art = config.art;
  return {
    text: ui.textColour,
    sizes: config.layout.text,
    panel: colour(art.panelColour),
    dim: colour(art.dimColour),
    dimAlpha: art.dimAlpha,
    primary: colour(art.buttonColour),
    primaryText: art.buttonTextColour,
    secondary: colour(kit.secondaryColour),
    secondaryText: kit.secondaryTextColour,
    disabledAlpha: kit.disabledAlpha,
    focus: colour(kit.focusColour),
    focusWidth: kit.focusWidth,
    toggleOn: colour(kit.toggleOnColour),
    toggleOff: colour(kit.toggleOffColour),
    badge: colour(kit.badgeColour),
    badgeText: kit.badgeTextColour,
    icon: colour(kit.iconColour),
    progress: colour(kit.progressColour),
    progressTrack: colour(kit.progressTrackColour),
    star: colour(art.starColour),
    starEmpty: colour(art.starEmptyColour),
    coin: colour(art.fx.coinColour),
    heart: colour(kit.badgeColour),
    tags: {
      normal: colour(kit.tagColours.normal),
      hard: colour(kit.tagColours.hard),
      superHard: colour(kit.tagColours.superHard),
    },
  };
}

/** Where a component is drawn: text scale (1 or Large text) and the render scale for sharp text. */
export interface UiPlace {
  textScale: number;
  renderScale: number;
}
