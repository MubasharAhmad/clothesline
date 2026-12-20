import { loadConfig } from '@config/index';
import {
  checkLayout,
  chooseMode,
  computeLayout,
  contains,
  type LayoutInput,
  type ScreenKind,
} from '@layout/index';
import { describe, expect, it } from 'vitest';
import { deviceMatrix } from '../../e2e/devices.ts';

const settings = loadConfig().layout;
const screens: ScreenKind[] = ['gameplay', 'home', 'popup', 'settings', 'splash', 'gallery'];
/** Popup shapes used by the Phase 8 popups: button count and close button. */
const popupShapes = [
  { popupButtons: 2, popupClose: false },
  { popupButtons: 3, popupClose: false },
  { popupButtons: 1, popupClose: true },
];

function inputFor(
  device: (typeof deviceMatrix)[number],
  overrides: Partial<LayoutInput> = {},
): LayoutInput {
  const [top, right, bottom, left] = device.insets;
  return {
    width: device.width,
    height: device.height,
    insets: { top, right, bottom, left },
    leftHanded: false,
    largeText: false,
    screen: 'gameplay',
    ...overrides,
  };
}

describe('computeLayout on every matrix device', () => {
  for (const device of deviceMatrix) {
    describe(device.name, () => {
      it('picks the expected mode', () => {
        const spec = computeLayout(inputFor(device), settings);
        expect(device.modes).toContain(spec.mode);
      });

      for (const shape of popupShapes) {
        it(`popup with ${String(shape.popupButtons)} buttons${shape.popupClose ? ' and close' : ''}: passes the layout rules`, () => {
          for (const leftHanded of [false, true]) {
            for (const largeText of [false, true]) {
              const spec = computeLayout(
                inputFor(device, { screen: 'popup', leftHanded, largeText, ...shape }),
                settings,
              );
              expect(checkLayout(spec, settings)).toEqual([]);
            }
          }
        });
      }

      it('home: Play is the biggest button and the side buttons sit in their strip', () => {
        for (const leftHanded of [false, true]) {
          for (const largeText of [false, true]) {
            const spec = computeLayout(
              inputFor(device, { screen: 'home', leftHanded, largeText }),
              settings,
            );
            const play = spec.buttons.find((button) => button.id === 'play');
            const side = spec.regions.side;
            if (play === undefined || side === undefined) throw new Error('missing play or side');
            const area = play.rect.w * play.rect.h;
            for (const button of spec.buttons.filter((entry) => entry.id !== 'play')) {
              expect(button.rect.w * button.rect.h, button.id).toBeLessThan(area);
            }
            for (const id of settings.home.sideButtons) {
              const button = spec.buttons.find((entry) => entry.id === id);
              expect(button && contains(side, button.rect), id).toBe(true);
            }
          }
        }
      });

      for (const screen of screens) {
        for (const leftHanded of [false, true]) {
          for (const largeText of [false, true]) {
            it(`${screen}${leftHanded ? ', left-handed' : ''}${largeText ? ', large text' : ''}: no overlaps, inside the safe area, buttons at least 44 × 44`, () => {
              const spec = computeLayout(
                inputFor(device, { screen, leftHanded, largeText }),
                settings,
              );
              expect(checkLayout(spec, settings)).toEqual([]);
            });
          }
        }
      }
    });
  }
});

describe('modes', () => {
  it('uses the safe area, not the full screen', () => {
    // 852 × 393 sideways phone: safe 734 × 372, short, so compact.
    expect(chooseMode(734, 372, settings)).toBe('landscape-compact');
    expect(chooseMode(400, 800, settings)).toBe('portrait');
    expect(chooseMode(1366, 768, settings)).toBe('landscape-frame');
    expect(chooseMode(800, 1000, settings)).toBe('portrait');
    expect(chooseMode(801, 1000, settings)).toBe('landscape-frame');
  });
});

describe('gameplay regions', () => {
  const minimum = { width: 320, height: 480, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

  it('stacks top bar, lines, basket, pile and boosters in portrait, using the full height', () => {
    const spec = computeLayout(
      { ...minimum, leftHanded: false, largeText: false, screen: 'gameplay' },
      settings,
    );
    const { topBar, lines, basket, pile, boosterBar } = spec.regions;
    if (!topBar || !lines || !basket || !pile || !boosterBar) throw new Error('missing region');
    expect(spec.margin).toBe(8);
    expect(topBar.h).toBe(44);
    expect(boosterBar.h).toBe(56);
    expect(lines.y).toBeCloseTo(topBar.y + topBar.h);
    expect(basket.y).toBeCloseTo(lines.y + lines.h);
    expect(pile.y).toBeCloseTo(basket.y + basket.h);
    expect(boosterBar.y).toBeCloseTo(pile.y + pile.h);
    expect(boosterBar.y + boosterBar.h).toBeCloseTo(480 - 8);
    expect(pile.h).toBeGreaterThan(lines.h);
    expect(spec.buttons.filter((button) => button.id.startsWith('booster'))).toHaveLength(5);
  });

  it('caps the portrait column on an upright tablet and leaves decorated sides', () => {
    const spec = computeLayout(
      {
        width: 768,
        height: 1024,
        insets: { top: 24, right: 0, bottom: 20, left: 0 },
        leftHanded: false,
        largeText: false,
        screen: 'gameplay',
      },
      settings,
    );
    expect(spec.mode).toBe('portrait');
    expect(spec.column.w).toBeCloseTo(0.66 * spec.content.h);
    expect(spec.column.x + spec.column.w / 2).toBeCloseTo(384);
    expect(spec.sides).toHaveLength(2);
  });

  it('centres a frame column about 0.6 × the height wide on a laptop', () => {
    const spec = computeLayout(
      {
        width: 1366,
        height: 768,
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
        leftHanded: false,
        largeText: false,
        screen: 'gameplay',
      },
      settings,
    );
    expect(spec.mode).toBe('landscape-frame');
    expect(spec.column.w).toBeCloseTo(0.6 * spec.content.h);
    expect(spec.sides.every((side) => side.w > 0)).toBe(true);
  });

  it('uses two columns and a vertical booster strip on a sideways phone', () => {
    const spec = computeLayout(
      {
        width: 852,
        height: 393,
        insets: { top: 0, right: 59, bottom: 21, left: 59 },
        leftHanded: false,
        largeText: false,
        screen: 'gameplay',
      },
      settings,
    );
    const { lines, basket, pile, boosterBar } = spec.regions;
    if (!lines || !basket || !pile || !boosterBar) throw new Error('missing region');
    expect(spec.mode).toBe('landscape-compact');
    expect(pile.x).toBeGreaterThan(lines.x);
    expect(basket.y).toBeGreaterThan(lines.y);
    expect(boosterBar.h).toBeGreaterThan(boosterBar.w);
    expect(boosterBar.x + boosterBar.w).toBeCloseTo(spec.content.x + spec.content.w);
  });

  it('puts the booster strip on the left and the pause button on the left when left-handed', () => {
    const base = {
      width: 852,
      height: 393,
      insets: { top: 0, right: 59, bottom: 21, left: 59 },
      largeText: false,
      screen: 'gameplay' as const,
    };
    const right = computeLayout({ ...base, leftHanded: false }, settings);
    const left = computeLayout({ ...base, leftHanded: true }, settings);
    expect(left.regions.boosterBar?.x).toBeCloseTo(left.content.x);
    expect(left.regions.boosterBar?.w).toBeCloseTo(right.regions.boosterBar?.w ?? 0);
    const pauseRight = right.buttons.find((button) => button.id === 'pause');
    const pauseLeft = left.buttons.find((button) => button.id === 'pause');
    expect(pauseLeft?.rect.x).toBeLessThan(pauseRight?.rect.x ?? 0);
  });

  it('makes the top bar taller with large text', () => {
    const base = { ...minimum, leftHanded: false, screen: 'gameplay' as const };
    const normal = computeLayout({ ...base, largeText: false }, settings);
    const large = computeLayout({ ...base, largeText: true }, settings);
    expect(large.textScale).toBe(1.25);
    expect(large.regions.topBar?.h).toBe(55);
    expect(normal.regions.topBar?.h).toBe(44);
  });
});

describe('popups and home', () => {
  it('limits the popup panel to 560 wide and keeps its button inside', () => {
    const spec = computeLayout(
      {
        width: 1920,
        height: 1080,
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
        leftHanded: false,
        largeText: false,
        screen: 'popup',
      },
      settings,
    );
    expect(spec.column.w).toBe(560);
    const primary = spec.buttons.find((button) => button.id === 'primary');
    expect(primary).toBeDefined();
    if (primary) expect(contains(spec.column, primary.rect)).toBe(true);
  });

  it('puts the Play button in the bottom 60% of a phone screen', () => {
    const spec = computeLayout(
      {
        width: 393,
        height: 852,
        insets: { top: 59, right: 0, bottom: 34, left: 0 },
        leftHanded: false,
        largeText: false,
        screen: 'home',
      },
      settings,
    );
    const play = spec.buttons.find((button) => button.id === 'play');
    expect(play?.rect.y).toBeGreaterThan(852 * 0.4);
  });
});

describe('menu screens', () => {
  const phone = { width: 320, height: 480, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
  const base = { ...phone, leftHanded: false, largeText: false };

  it('lays popup buttons out left to right with the main one on the right, mirrored when left-handed', () => {
    const spec = computeLayout({ ...base, screen: 'popup', popupButtons: 3 }, settings);
    const ids = [...spec.buttons].sort((a, b) => a.rect.x - b.rect.x).map((button) => button.id);
    expect(ids).toEqual(['tertiary', 'secondary', 'primary']);
    const mirrored = computeLayout(
      { ...base, screen: 'popup', popupButtons: 3, leftHanded: true },
      settings,
    );
    const left = [...mirrored.buttons]
      .sort((a, b) => a.rect.x - b.rect.x)
      .map((button) => button.id);
    expect(left).toEqual(['primary', 'secondary', 'tertiary']);
  });

  it('keeps the popup body clear of the close button', () => {
    const spec = computeLayout({ ...base, screen: 'popup', popupClose: true }, settings);
    const close = spec.buttons.find((button) => button.id === 'close');
    const body = spec.regions.body;
    if (close === undefined || body === undefined) throw new Error('missing close or body');
    expect(body.y).toBeGreaterThanOrEqual(close.rect.y + close.rect.h - 1e-6);
    expect(contains(spec.column, close.rect)).toBe(true);
  });

  it('caps the settings list at the popup width and puts back on the left', () => {
    const spec = computeLayout(
      { ...base, width: 1920, height: 1080, screen: 'settings' },
      settings,
    );
    expect(spec.regions.list?.w).toBe(settings.settings.listMaxWidth);
    const back = spec.buttons.find((button) => button.id === 'back');
    expect(back?.rect.x).toBe(spec.column.x);
  });

  it('stacks logo, loading bar and tip on the splash without overlaps', () => {
    const spec = computeLayout({ ...base, screen: 'splash' }, settings);
    const { logo, bar, tip } = spec.regions;
    if (!logo || !bar || !tip) throw new Error('missing splash region');
    expect(logo.y + logo.h).toBeLessThanOrEqual(bar.y);
    expect(bar.y + bar.h).toBeLessThanOrEqual(tip.y);
    expect(spec.buttons).toEqual([]);
  });
});

describe('checkLayout', () => {
  it('reports overlaps, regions outside the safe area and small buttons', () => {
    const spec = computeLayout(
      {
        width: 320,
        height: 568,
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
        leftHanded: false,
        largeText: false,
        screen: 'gameplay',
      },
      settings,
    );
    const broken = {
      ...spec,
      regions: { ...spec.regions, basket: { x: 0, y: 0, w: 320, h: 400 } },
      buttons: [
        ...spec.buttons,
        { id: 'tiny', rect: { x: 100, y: 10, w: 20, h: 20 }, reach: 'main' as const },
      ],
    };
    const problems = checkLayout(broken, settings);
    expect(problems).toContain('region basket leaves the safe area');
    expect(problems).toContain('regions topBar and basket overlap');
    expect(problems).toContain('button tiny is under the minimum size');
    expect(problems).toContain('button tiny is above the bottom 60%');
  });
});
