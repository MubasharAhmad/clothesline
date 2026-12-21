import { bool, type Check, list, num, obj, str } from './schema';

const hexColour = str(/^#[0-9a-fA-F]{6}$/, 'a colour like "#8ecae6"');
const share = num({ min: 0, max: 1 });
const px = num({ min: 0, integer: true });

// FEATURES.md sections 5, 11 and 14.
export const balanceSchema = obj({
  basketSlots: num({ min: 1, max: 10, integer: true }),
  coinsPerWin: obj({
    normal: px,
    hard: px,
    superHard: px,
  }),
  lives: obj({
    max: num({ min: 1, integer: true }),
    refillMinutes: num({ min: 1 }),
    refillAllCoins: px,
    adLivesPerDay: px,
  }),
  continueCoins: list(px, 1),
  continueExtraSlots: num({ min: 1, max: 10, integer: true }),
  adsFreeLevels: px,
  adsFreeMinutes: num({ min: 0 }),
  threeStarBasketMax: num({ min: 0, integer: true }),
  /** Moves a muddy item spends in the wash tub before it is clean (FEATURES 5.2). */
  washMoves: num({ min: 1, max: 10, integer: true }),
  catLines: num({ min: 1, max: 10, integer: true }),
  windMoves: num({ min: 1, max: 30, integer: true }),
  frostItems: num({ min: 1, max: 10, integer: true }),
});

// RESPONSIVE.md sections 2 and 3.
export const displaySchema = obj({
  maxRenderScale: num({ min: 1, max: 4 }),
  resizeDebounceMs: num({ min: 0, max: 1000, integer: true }),
  backgroundColour: hexColour,
  minViewport: obj({ width: px, height: px }),
  // Frame-time monitor (RESPONSIVE.md section 9).
  performance: obj({
    slowFrameMs: num({ min: 1 }),
    slowForMs: num({ min: 1 }),
    pauseFrameMs: num({ min: 1 }),
    scaleSteps: list(num({ min: 1, max: 4 }), 1),
  }),
  ui: obj({
    textColour: hexColour,
    titleFontSize: num({ min: 8, integer: true }),
    titleGap: px,
    messageFontSize: num({ min: 8, integer: true }),
    messagePadding: px,
    panelColour: hexColour,
    loadingBar: obj({ colour: hexColour, trackColour: hexColour }),
    // UI kit colours (PLAN 8.1).
    kit: obj({
      secondaryColour: hexColour,
      secondaryTextColour: hexColour,
      disabledAlpha: share,
      focusColour: hexColour,
      focusWidth: num({ min: 1, max: 8 }),
      toggleOnColour: hexColour,
      toggleOffColour: hexColour,
      badgeColour: hexColour,
      badgeTextColour: hexColour,
      iconColour: hexColour,
      progressColour: hexColour,
      progressTrackColour: hexColour,
      tagColours: obj({ normal: hexColour, hard: hexColour, superHard: hexColour }),
    }),
  }),
  // Placeholder "cover" background art in art units (RESPONSIVE.md section 4).
  background: obj({
    width: num({ min: 1 }),
    height: num({ min: 1 }),
    keep: obj({ x: num({ min: 0 }), y: num({ min: 0 }), w: num({ min: 1 }), h: num({ min: 1 }) }),
    skyColour: hexColour,
    sunColour: hexColour,
    hillColour: hexColour,
    farHillColour: hexColour,
    groundColour: hexColour,
    sun: obj({ x: num({ min: 0 }), y: num({ min: 0 }), radius: num({ min: 1 }) }),
    horizon: share,
  }),
});

const region = obj({ share });
const sizedRegion = obj({ share, min: px, max: px });

// RESPONSIVE.md section 4.
export const layoutSchema = obj({
  portraitMaxAspect: num({ min: 0.1, max: 10 }),
  compactMaxHeight: px,
  portraitColumnMaxWidthFactor: share,
  frameColumnWidthFactor: share,
  safeMarginMin: px,
  safeMarginShortSideFactor: share,
  minButtonSize: px,
  minItemHitSize: px,
  regions: obj({
    topBar: sizedRegion,
    lines: region,
    basket: region,
    pile: region,
    boosterBar: sizedRegion,
    /** The clothes rack beside the pile, as a share of the pile row's width (PLAN 7.3). */
    rack: sizedRegion,
  }),
  largeTextFactor: num({ min: 1, max: 2 }),
  boosterCount: num({ min: 1, max: 8, integer: true }),
  compactLeftShare: share,
  home: obj({
    playWidthFactor: share,
    playMaxWidth: px,
    playHeight: sizedRegion,
    playCentre: share,
    /** Side buttons, top to bottom, in a strip at the column's right edge (left when left-handed). */
    sideButtons: list(str(/^[a-z]+$/, 'a button id'), 1),
    sideButtonSize: px,
    sideGap: px,
  }),
  popup: obj({
    maxWidth: px,
    maxHeightShare: share,
    preferredHeight: px,
    padding: px,
    buttonHeight: px,
    buttonMaxWidth: px,
    buttonGap: px,
    closeSize: px,
  }),
  settings: obj({ listMaxWidth: px, rowHeight: px, rowGap: px }),
  splash: obj({
    logoTop: share,
    logoBottom: share,
    barCentre: share,
    barMaxWidth: px,
    barHeight: px,
    tipTop: share,
    tipBottom: share,
  }),
  gallery: obj({ tabsHeight: px, gap: px, minTabWidth: px }),
  // RESPONSIVE.md section 5.
  text: obj({
    bodySize: num({ min: 8, integer: true }),
    minSize: num({ min: 8, integer: true }),
    maxSize: num({ min: 8, integer: true }),
  }),
  lineArea: obj({
    previewShare: share,
    poleInsetShare: share,
    ropeHeightShare: share,
  }),
});

const colourArt = obj({
  fill: hexColour,
  // Colour-blind pattern (FEATURES 20); "plain" draws none.
  pattern: str(
    /^(stripes|dots|stars|checks|waves|zigzag|hearts|triangles|plain|crosshatch)$/,
    'a pattern name',
  ),
  patternTint: hexColour,
});
const ms = num({ min: 0, integer: true });

// Placeholder art colours and animation timings (FEATURES 5.1, 17, 20; PLAN Phase 3).
export const artSchema = obj({
  itemFrameSize: num({ min: 16, max: 512, integer: true }),
  colours: obj({
    red: colourArt,
    orange: colourArt,
    yellow: colourArt,
    green: colourArt,
    teal: colourArt,
    blue: colourArt,
    purple: colourArt,
    pink: colourArt,
    white: colourArt,
    black: colourArt,
  }),
  faceDownTint: hexColour,
  coveredShade: share,
  outlineColour: hexColour,
  ropeColour: hexColour,
  poleColour: hexColour,
  pegColour: hexColour,
  basketColour: hexColour,
  slotColour: hexColour,
  warningColour: hexColour,
  panelColour: hexColour,
  dimColour: hexColour,
  dimAlpha: share,
  buttonColour: hexColour,
  buttonTextColour: hexColour,
  starColour: hexColour,
  starEmptyColour: hexColour,
  animation: obj({
    flyMs: ms,
    staggerMs: ms,
    dryDelayMs: ms,
    dryMs: ms,
    arriveMs: ms,
    shiftMs: ms,
    revealMs: ms,
    wobbleMs: ms,
    resultDelayMs: ms,
    fastQueueLength: num({ min: 1, integer: true }),
    fastTimeScale: num({ min: 1, max: 20 }),
  }),
  // Game feel (FEATURES 17.3 and 19, PLAN Phase 4).
  fx: obj({
    arcShare: share,
    minArc: px,
    maxArc: px,
    landMs: ms,
    landSquash: share,
    landGlow: share,
    swayAngle: num({ min: 0, max: 0.5 }),
    swayPeriodMs: num({ min: 100, integer: true }),
    glintColour: hexColour,
    glintShare: share,
    flutterDelayShare: share,
    rollDelayShare: share,
    revealPop: share,
    revealGlow: share,
    blockedAngle: num({ min: 0, max: 1 }),
    blockedTint: hexColour,
    blockedTintAmount: share,
    hitPauseMs: ms,
    glowColour: hexColour,
    glowAlpha: share,
    glowMs: ms,
    comboColour: hexColour,
    comboSize: num({ min: 8, integer: true }),
    comboPop: share,
    comboMs: ms,
    coinColour: hexColour,
    confettiCount: num({ min: 0, max: 400, integer: true }),
    confettiMs: ms,
    scrapShare: share,
    coinCount: num({ min: 1, max: 50, integer: true }),
    coinsMs: ms,
    failMs: ms,
  }),
  // Special pieces (FEATURES 5.2, PLAN Phase 6).
  pieces: obj({
    /** Size of a bag's top item against the bag, and how far down the bag it sits (shares). */
    bagColour: hexColour,
    bagTopScale: share,
    bagTopDrop: share,
    /** The next item popping up in a bag once the top one is taken. */
    bagRevealMs: ms,
    bagRevealPop: share,
    mudColour: hexColour,
    mudAlpha: share,
    stripeAlpha: share,
    washMs: ms,
    /** A bird's size against the peg gap, and its flight away. */
    birdColour: hexColour,
    birdSize: share,
    birdFlyMs: ms,
    /** A sleeping cat's size against the rectangle it lies on, its colour and its wake-up (Phase 7). */
    catSize: share,
    catColour: hexColour,
    catWakeMs: ms,
    /** The rope between knotted items: its colour and width against the smaller item. */
    knotColour: hexColour,
    knotWidth: share,
    /** The clothes rack's wood. */
    rackColour: hexColour,
    /** The wind meter's colour, and a gust swapping two lines. */
    windColour: hexColour,
    gustMs: ms,
    /** The frost on a frozen line, and its thaw. */
    frostColour: hexColour,
    frostAlpha: share,
    thawMs: ms,
    /** The hangers on a delicates line: colour, and size against the peg gap. */
    hangerColour: hexColour,
    hangerSize: share,
    /** The mystery hamper: its wicker colour, a dropped item's size against it, and a drop. */
    hamperColour: hexColour,
    hamperItem: share,
    hamperDropMs: ms,
  }),
});

// Sound (FEATURES 18, PLAN steps 4.7 and 4.8). Paths are relative to the page.
export const audioSchema = obj({
  musicVolume: share,
  sfxVolume: share,
  spriteUrl: str(/^[a-z0-9/._-]+\.(wav|ogg|mp3|m4a)$/, 'a relative audio file path'),
  mapUrl: str(/^[a-z0-9/._-]+\.json$/, 'a relative .json path'),
  /** Each peg filled on the same line plays the snap this much higher. */
  pegPitchStep: num({ min: 0, max: 0.5 }),
  basketVolume: share,
  whooshVolume: share,
});

// Feature switches; remote config can change them later (Phase 17).
export const featuresSchema = obj({
  ads: bool,
  shop: bool,
  dailyReward: bool,
  dailyChallenge: bool,
  missions: bool,
  events: bool,
  laundryRace: bool,
});

// The save system (PLAN 9.1 and 9.3).
export const saveSchema = obj({
  /** A burst of changes within this many ms makes one write. */
  debounceMs: num({ min: 0, max: 5000, integer: true }),
  /** Longer save texts go to IndexedDB instead of localStorage. */
  largeChars: num({ min: 1000, integer: true }),
});

type Checked<C> = C extends Check<infer T> ? T : never;
export type BalanceConfig = Checked<typeof balanceSchema>;
export type DisplayConfig = Checked<typeof displaySchema>;
export type LayoutConfig = Checked<typeof layoutSchema>;
export type FeaturesConfig = Checked<typeof featuresSchema>;
export type ArtConfig = Checked<typeof artSchema>;
export type AudioConfig = Checked<typeof audioSchema>;
export type SaveConfig = Checked<typeof saveSchema>;
