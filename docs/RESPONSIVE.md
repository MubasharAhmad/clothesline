# Clothesline: Screen Size and Responsive Spec

Version: v1 (2026-12-18)
Applies to: every screen, popup and in-level view, on web and in the mobile app.

Clothesline must look right and be easy to play on **every screen size**: small and tall phones, phones turned sideways, foldables, tablets in both orientations, laptops, large desktop monitors and ultrawide screens, at any pixel density, with notches, rounded corners and system bars. This file is the rulebook for that. `docs/PLAN.md` Phase 2 builds it, and every later phase must keep it passing.

---

## 1. Goals

1. The game fills the screen with no black bars. Backgrounds always reach every edge.
2. Everything the player taps sits inside the **safe area** (clear of notches, camera holes, rounded corners, home indicator and system bars).
3. Everything the player taps is big enough: at least **44 × 44 CSS px** for buttons and at least **40 × 40 CSS px** hit area for pile items.
4. Art and text are sharp on high-density screens (no blurry upscaling).
5. Turning the device, resizing the window, showing or hiding the mobile browser's address bar, or moving the window to another monitor re-lays out the screen **without restarting the level or losing state**.
6. The same layout code runs on web and inside the Capacitor app.

---

## 2. Units and coordinate system

- **CSS px** (also called logical px or points) is the only unit used for layout, sizes and touch rules. 1 CSS px = 1 point on iOS = 1 dp on Android.
- **Render scale** = `min(window.devicePixelRatio, maxRenderScale)`. `maxRenderScale` lives in `src/config/display.json` (default 2; 3 allowed on strong devices; the game may lower it to 1.5 or 1 when frame rate drops, see section 9).
- The canvas backing size is `cssWidth × renderScale` by `cssHeight × renderScale` device pixels; its CSS size is the full viewport.
- Game objects are positioned in **CSS px**. The main camera is zoomed by the render scale, so code never multiplies by the device pixel ratio by hand. (The exact Phaser scale setup is chosen and recorded in `docs/DECISIONS.md` during step 2.1; this is the preferred approach.)
- Text objects set their resolution to the render scale so text is drawn at full sharpness.
- Art is authored at 3× (and packed at 2× and 3× if needed); the loader picks the texture set closest to the render scale.

---

## 3. Viewport and safe area

### 3.1 Page setup

- `index.html` uses `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- The page and the game container use `height: 100dvh` (with a `100vh` fallback), `margin: 0`, `overflow: hidden`, `overscroll-behavior: none`.
- The canvas uses `touch-action: none` so pinch zoom, double-tap zoom and scroll bounce never interfere with play. Do not block zoom anywhere else on the page.
- The page has a background colour matching the current world so no white flash shows while loading or resizing.

### 3.2 Safe area insets

- Insets are read from CSS `env(safe-area-inset-top|right|bottom|left)` through a hidden probe element (`src/platform/safeArea.ts`) and re-read on every resize.
- In the mobile app, the same CSS values are used. If a platform reports zero insets while the app is drawn edge to edge, a native plugin value is used instead (Phase 20).
- Debug override: `?insets=47,0,34,0` forces insets (top, right, bottom, left) for testing in a desktop browser.

### 3.3 Supported range

| Edge | Value |
| --- | --- |
| Smallest supported viewport | 320 × 480 CSS px (portrait) and 480 × 320 (landscape) |
| Largest tested viewport | 3840 × 2160, and ultrawide 5120 × 1440 |
| Aspect ratios | from 1 : 2.4 (very tall phones, folded foldables) to 32 : 9 (ultrawide) |
| Pixel density | 1× to 4× |

Below the smallest size (only possible in a desktop window), the game pauses and shows a friendly "Please make the window a little bigger" panel. It resumes by itself when the window grows.

---

## 4. Layout modes

The layout engine (`src/layout/`) is a **pure function**: it takes the viewport size, safe area insets and settings, and returns a layout spec (rectangles in CSS px for every region). It has no Phaser imports and is unit tested.

```ts
computeLayout(input: {
  width: number; height: number;          // full viewport, CSS px
  insets: { top: number; right: number; bottom: number; left: number };
  leftHanded: boolean; largeText: boolean;
  screen: 'gameplay' | 'home' | 'popup' | ...;
}): LayoutSpec
```

The mode is chosen from the **safe area** size (`w`, `h`, aspect `a = w / h`). All thresholds live in `src/config/layout.json`.

| Mode | When (starting values) | Typical devices | Arrangement |
| --- | --- | --- | --- |
| **portrait** | `a ≤ 0.8` | phones held upright, foldables, tablets upright | One column, top to bottom: top bar, lines, basket, pile, booster bar. If the column would be wider than `0.66 × h`, it is capped and centred, and the sides show decorated background. |
| **landscape-frame** | `a > 0.8` and `h ≥ 560` | desktop and laptop windows, tablets sideways | A centred portrait play column (width about `0.6 × h`), decorated scene on both sides. Wide screens may show extra HUD (coins, events, settings) in the side areas when there is room. |
| **landscape-compact** | `a > 0.8` and `h < 560` | phones turned sideways, short desktop windows | Two columns: left column holds lines and basket, right column holds the pile. Top bar shrinks to a thin strip. Booster bar becomes a vertical strip on the outer edge (right side, or left when left-handed is on). |

Rules for every mode:

- **Background layer** always covers the full viewport (including behind notches). It is drawn "cover" style: scaled to fill, cropped at the edges, with the important part of the scene kept in a central "keep" box.
- **Interactive layer** (buttons, lines, basket, pile, boosters) stays inside the safe area, with an extra margin of `max(8, 2% of the short side)` CSS px.
- Regions never overlap. The layout engine asserts this.
- **Bottom 60% rule:** in portrait, Play, boosters and main popup buttons sit in the bottom 60% of the screen for one-hand reach (see FEATURES 16.3).
- **Left-handed layout** mirrors the side buttons and the booster bar in every mode.

### 4.1 Gameplay regions (portrait, starting proportions of the safe height)

| Region | Share | Notes |
| --- | --- | --- |
| Top bar | 7% (min 44 px, max 72 px) | Level number, pause, coins |
| Line area | 28% | 2 to 4 lines; the "next lines" preview sits at the right edge |
| Basket | 11% | 5 or 6 slots, wash tub beside it when the level uses one |
| Pile | 44% | The rest of the free height goes here |
| Booster bar | 10% (min 56 px, max 96 px) | 5 boosters, each at least 44 × 44 px |

The shares are starting values in `layout.json`. The engine first gives each fixed region its min height, then shares the remainder.

**Clothes rack (levels with a rack, PLAN 7.3):** the pile's region gives part of itself to a `rack` region. In portrait and landscape-frame it is a column at the pile's right edge (the left edge when left-handed), 20% of the pile's width (min 48 px, max 140 px). In landscape-compact the pile is narrow and short, so the rack lies along the bottom of the pile's region as a row (20% of its height, same limits), and its items line up from the left. The whole rack region takes taps (a tap takes the item that can be taken). The level validator measures pile items with the rack in place.

### 4.2 Fitting the pile and lines

- Levels are designed in **board units**: the pile lives in a 1000 × 1000 unit box, and each item's position and size are given in these units in the level file.
- The view scales board units to fit the pile region (keeping the aspect, centred). The same applies to the line area: line length and peg spacing scale to the region width.
- **Minimum item hit size:** if a scaled item would be smaller than 40 × 40 CSS px, its hit area is padded (invisibly) up to 40 px. Overlaps are resolved by always taking the topmost uncovered item.
- The level validator (Phase 5) fails any level whose items would fall below a 32 CSS px visible size on the smallest supported viewport (320 × 480 portrait and 480 × 320 landscape-compact).

### 4.3 Menus and popups

- Popups are a panel sized `min(safeWidth − 2 × margin, 560)` wide and up to 85% of the safe height. Content that does not fit scrolls inside the panel; buttons stay pinned at the bottom (1 to 3 in a row, the main one on the right, mirrored when left-handed). Input is tap only, so lists scroll a whole row at a time with up and down buttons under them; rows that are not fully in view are hidden (D37).
- Home keeps its side buttons (shop, daily reward, events, missions) in a strip at the play column's right edge (left when left-handed) and the Play button, the biggest button, centred low in the column. Settings is a top bar with Back and a list no wider than a popup.
- The home screen uses the same three modes. In landscape modes the world scene fills the screen and the Play button stays in the play column.
- UI components (`src/ui/`) take a rectangle from the layout spec and lay themselves out inside it. They never read the window size directly.

---

## 5. Text

- Base body size 16 CSS px, minimum 14 CSS px; headings scale with the region but never above 48 px. The **Large text** setting multiplies sizes by 1.25.
- Text boxes shrink-to-fit down to the minimum size, then wrap. Every translation must fit; the localization check in Phase 16 renders every string at the smallest viewport and fails if any text is cut off.
- Fonts cover Latin, Arabic script, Devanagari and Thai (for example the Noto Sans family) and are loaded before the first screen draws text. Right-to-left languages flip text alignment and mirrored UI (not the board).

---

## 6. Resize, rotation and other changes

The game listens to: `resize`, `orientationchange`, `visualViewport` resize (mobile address bar, on-screen keyboard), fullscreen change, and changes of device pixel ratio (`matchMedia('(resolution: Xdppx)')`, for example when a window moves between monitors).

On any of these:

1. Debounce for about 100 ms.
2. Re-read the viewport size, insets and render scale.
3. Resize the canvas and camera.
4. Recompute the layout spec and pass it to every active scene and popup (`onLayout(spec)`).
5. Views move to their new slots. Running tweens finish at the new positions. The game state does not change and the level does not restart.

During play, the game never needs the player to rotate the device. On phones inside the mobile app, orientation is locked to portrait; tablets and the web allow both (decision recorded in `docs/DECISIONS.md`).

---

## 7. Input

- Pointer events only; one pointer; tap only (no drag, no hover-only controls).
- Hit tests use CSS px.
- Desktop extras: keyboard shortcuts (Esc pause, Z undo, Enter for the main popup button) and a visible focus ring for keyboard users.
- The browser's context menu and text selection are disabled on the canvas only.

---

## 8. Debug tools

- `?debug=layout` draws region boxes, the safe area, hit areas and the current mode, size and render scale on screen.
- `?insets=t,r,b,l` forces safe area insets.
- `?scale=1|1.5|2|3` forces the render scale.
- `?level=<id>` opens a level directly (used by screenshot tests).

---

## 9. Performance across devices

- Target 60 fps on mid-range phones; acceptable 30 fps floor on low-end Android.
- A frame-time monitor lowers the render scale step by step (3 → 2 → 1.5 → 1) if the average frame time stays above 20 ms for 3 seconds, and records the choice in the save so it sticks.
- Background "cover" images are loaded at the size closest to the screen, not always the largest.

---

## 10. Test device matrix

These viewports are the Playwright projects in `playwright.config.ts` and the manual test list.

| Name | CSS size | Density | Insets (t, r, b, l) | Mode expected |
| --- | --- | --- | --- | --- |
| Small phone (iPhone SE class) | 320 × 568 | 2 | 0, 0, 0, 0 | portrait |
| Standard phone | 375 × 667 | 2 | 20, 0, 0, 0 | portrait |
| Notch phone (iPhone 15 Pro class) | 393 × 852 | 3 | 59, 0, 34, 0 | portrait |
| Tall Android (Pixel class) | 412 × 915 | 2.6 | 32, 0, 24, 0 | portrait |
| Foldable, folded | 344 × 882 | 3 | 24, 0, 16, 0 | portrait |
| Foldable, open | 712 × 800 | 2.5 | 24, 0, 16, 0 | landscape-frame or portrait (by aspect) |
| Phone sideways | 852 × 393 | 3 | 0, 59, 21, 59 | landscape-compact |
| Small phone sideways | 568 × 320 | 2 | 0, 0, 0, 0 | landscape-compact |
| Tablet upright (iPad mini class) | 768 × 1024 | 2 | 24, 0, 20, 0 | portrait (capped column) |
| Tablet sideways (iPad Pro class) | 1366 × 1024 | 2 | 24, 0, 20, 0 | landscape-frame |
| Laptop | 1366 × 768 | 1 | 0, 0, 0, 0 | landscape-frame |
| Desktop HD | 1920 × 1080 | 1 | 0, 0, 0, 0 | landscape-frame |
| Desktop 4K | 3840 × 2160 | 2 | 0, 0, 0, 0 | landscape-frame |
| Ultrawide | 3440 × 1440 | 1 | 0, 0, 0, 0 | landscape-frame |
| Short desktop window | 1200 × 500 | 1 | 0, 0, 0, 0 | landscape-compact |
| Minimum window | 320 × 480 | 1 | 0, 0, 0, 0 | portrait |

### 10.1 Automated checks (run in CI)

For every matrix entry, on the home screen, a gameplay level, the win popup and the settings screen:

1. **Layout unit tests:** the layout spec has no overlapping regions; every interactive region is inside the safe area plus margin; every button is at least 44 × 44; the mode is the expected one.
2. **Screenshot tests:** a screenshot per entry is compared with the stored baseline (small tolerance). Baselines are updated only on purpose, with the reason in the commit message.
3. **Runtime probe:** the game exposes a read-only `window.__clothesline.layoutReport()` in test builds; Playwright checks that no interactive object's bounds leave the safe area and that no text object is cut off.
4. **Resize test:** start a level, make 3 moves, resize through 3 matrix sizes and rotate twice; the state (pile, lines, basket, move count) is unchanged and every view is inside its region.

### 10.2 Manual checks (each release)

On real devices: one low-end Android phone, one mid-range Android phone, one iPhone with a notch or Dynamic Island, one iPad, desktop Chrome, Safari and Firefox. Check: notch and home indicator clearance, rotation, address bar show and hide, split-screen or slide-over on tablets, browser zoom at 150%, and moving a window between a 1× and a 2× monitor.

---

## 11. Definition of done for any screen

A screen or popup is not done until:

- It takes all sizes from the layout spec (no hard-coded positions or screen sizes).
- It passes the automated checks in 10.1 for the whole matrix.
- It has been looked at with `?debug=layout` in portrait, landscape-frame and landscape-compact.
- It handles a live resize without breaking.
