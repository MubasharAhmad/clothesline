import { cloneState, Game, type GameEvent, type GameState, type LevelData } from '@core/index';
import { t } from '@i18n/index';
import { boardRectToCss, type LayoutInput, type LayoutSpec } from '@layout/index';
import { hex } from '../assets/palette';
import { blocked } from '../fx/itemFx';
import { TapInput } from '../input/TapInput';
import { AnimationQueue } from '../fx/AnimationQueue';
import { lineCatalog } from '../model/boardModel';
import { pickItem } from '../model/placement';
import { setTestHook } from '../debug/testHooks';
import { Random } from '@core/random';
import type { FxPiece } from '../fx/lineFx';
import { WinFx } from '../fx/winFx';
import { colourLook } from '../assets/palette';
import { depth } from '../views/depths';
import {
  getGameConfig,
  getMotion,
  getSessionCoins,
  getUrlFlags,
  introSeen,
  markIntroSeen,
  setSessionCoins,
} from '../gameRegistry';
import { PieceIntroPopup } from '../popups/PieceIntroPopup';
import { firstLevelId, getLevel, levelNumber, nextLevelId } from '../levels';
import { ResultPanel } from '../popups/ResultPanel';
import { BackgroundView } from '../views/BackgroundView';
import { BoardView } from '../views/BoardView';
import { BoosterBarView } from '../views/BoosterBarView';
import { TopBarView } from '../views/TopBarView';
import { BaseScene } from './BaseScene';
import { SceneKey } from './sceneKeys';

// The gameplay screen (PLAN Phase 3, FEATURES 4): loads a level, runs a core
// Game and lays its views out from the gameplay layout spec.

/** Every level starts from the same seed until the level flow picks seeds (Phase 8). */
const levelSeed = 1;
/** Taps kept for the timing check. */
const tapLogLimit = 40;
/** Seed for confetti and coin scatter, so every win looks the same in tests. */
const winSeed = 11;

export interface LevelSceneData {
  levelId?: string;
  /** A level that is not bundled with the game (the level preview page, PLAN 5.7). */
  level?: LevelData;
  /** Item ids tapped before the first frame, without animation (the preview's step back). */
  replay?: string[];
  /** Show face-down items' real colours (preview only). */
  reveal?: boolean;
  /** False to skip the level's first-time piece intro (the preview never shows it). */
  intro?: boolean;
}

export class LevelScene extends BaseScene {
  protected readonly screen = 'gameplay';
  private core?: Game;
  private background?: BackgroundView;
  private topBar?: TopBarView;
  private boosters?: BoosterBarView;
  private board?: BoardView;
  private taps?: TapInput;
  /** Taps on the wash tub, to take a clean item out (PLAN 6.6). */
  private tubTaps?: TapInput;
  /** Taps on the clothes rack, to take its bottom item (PLAN 7.3). */
  private rackTaps?: TapInput;
  private queue?: AnimationQueue;
  private result: GameEvent | undefined;
  private panel?: ResultPanel;
  private intro?: PieceIntroPopup;
  private win?: WinFx;
  private levelId = '';
  private level?: LevelData;
  private startData: LevelSceneData = {};
  /** Taps that changed the game, in order (the preview steps back by replaying all but the last). */
  private moveLog: string[] = [];
  /** Game frame of each tap, for the step 4.1 timing check. */
  private tapFrames: number[] = [];

  constructor() {
    super(SceneKey.Level);
  }

  create(data: LevelSceneData): void {
    const config = getGameConfig(this);
    const flags = getUrlFlags(this);
    const level = data.level ?? getLevel(data.levelId ?? '') ?? getLevel(firstLevelId());
    if (level === undefined) throw new Error('No level to play.');
    this.startData = data;
    this.level = level;
    this.levelId = level.id;
    this.moveLog = [];
    this.result = undefined;
    this.tapFrames = [];
    const motion = getMotion(this);
    const game = Game.start(level, levelSeed, {
      continueExtraSlots: config.balance.continueExtraSlots,
      threeStarBasketMax: config.balance.threeStarBasketMax,
      washMoves: config.balance.washMoves,
      catLines: config.balance.catLines,
      windMoves: config.balance.windMoves,
      frostItems: config.balance.frostItems,
    });
    for (const id of data.replay ?? []) {
      if (game.tap(id).some((event) => event.type !== 'itemBlocked')) this.moveLog.push(id);
    }
    this.core = game;
    this.background = new BackgroundView(this, config.display.background);
    const number = levelNumber(level.id);
    const label =
      number > 0 ? t('level.title').replace('{number}', String(number)) : t('level.testTitle');
    this.topBar = new TopBarView(
      this,
      label,
      config.display.ui.textColour,
      config.layout.text,
      getSessionCoins(this),
      hex(config.art.fx.coinColour),
    );
    this.boosters = new BoosterBarView(this, hex(config.art.slotColour));
    const board = new BoardView(this, game.state, config.art, motion);
    if (data.reveal === true) board.revealFaceDown = true;
    this.board = board;
    this.win = new WinFx(
      this,
      motion,
      {
        confettiCount: config.art.fx.confettiCount,
        coinCount: config.art.fx.coinCount,
        scrapShare: config.art.fx.scrapShare,
      },
      new Random(winSeed),
      depth.celebration,
    );
    this.queue = new AnimationQueue({
      scene: this,
      board,
      art: config.art,
      catalog: lineCatalog(game.state),
      motion,
      screen: () => {
        const spec = this.layoutSpec;
        const lines = spec?.regions.lines;
        if (spec === undefined || lines === undefined) return undefined;
        return {
          viewport: spec.viewport,
          lines,
          textScale: spec.textScale,
          renderScale: this.renderScale,
        };
      },
      textSizes: config.layout.text,
      audio: config.audio,
      coreState: () => game.state,
      onResult: (event) => {
        this.showResult(event);
      },
      onWin: (ms) => this.celebrate(ms),
      ...(flags.animSpeed === undefined ? {} : { speedFactor: flags.animSpeed }),
    });
    this.panel = new ResultPanel(
      this,
      config.art,
      config.layout.text,
      config.display.ui.textColour,
      () => {
        this.onResultButton();
      },
    );
    this.taps = new TapInput(this, (x, y) => {
      this.tapAt(x, y);
    });
    this.tubTaps = new TapInput(
      this,
      () => {
        this.tapTub();
      },
      'tubTaps',
    );
    this.tubTaps.layout({ x: 0, y: 0, w: 0, h: 0 });
    this.rackTaps = new TapInput(
      this,
      () => {
        this.tapRack();
      },
      'rackTaps',
    );
    this.rackTaps.layout({ x: 0, y: 0, w: 0, h: 0 });
    this.intro = new PieceIntroPopup(
      this,
      config.art,
      config.layout.text,
      config.display.ui.textColour,
      motion,
      () => {
        if (level.intro !== undefined) markIntroSeen(this, level.intro);
        if (this.taps !== undefined) this.taps.enabled = true;
      },
    );
    // A level that introduces a piece shows its intro the first time (FEATURES 5.2).
    if (
      level.intro !== undefined &&
      data.intro !== false &&
      flags.noIntro !== true &&
      !introSeen(this, level.intro)
    ) {
      const { washMoves, catLines, windMoves, frostItems } = game.state.rules;
      this.intro.show(level.intro, {
        moves: String(washMoves),
        lines: String(catLines),
        gust: String(windMoves),
        items: String(frostItems),
      });
      this.taps.enabled = false;
    }
    setTestHook('level', {
      id: () => level.id,
      spec: () => this.layout,
      state: () => structuredClone(game.state),
      fit: () => board.geom?.fit,
      items: () =>
        [...board.items.values()].map((view) => ({
          id: view.info.id,
          rect: view.rect,
          visible: view.visible,
          ...view.currentLook,
        })),
      misplaced: () => board.misplaced(),
      tappable: () => game.tappableIds(),
      tub: () => ({
        rect: board.tub.rect ?? null,
        item: board.model.tub,
        filled: board.tub.filled(board.model),
      }),
      bags: () => board.pile.bagRects,
      idle: () => this.queue?.idle ?? false,
      fixes: () => this.queue?.fixes ?? 0,
      result: () => this.result?.type ?? null,
      intro: () =>
        this.intro?.visible === true
          ? {
              piece: this.intro.shown,
              button: this.intro.buttonCentre,
              demo: this.intro.demoInfo,
            }
          : null,
      panel: () =>
        this.panel?.visible === true
          ? { ...this.panel.shown, button: this.panel.buttonCentre }
          : null,
      pointOf: (id: string) => this.pointOf(id),
      restart: () => {
        this.scene.restart({ ...this.startData, replay: [] });
      },
      lineParts: () => board.lines.partBounds(),
      basketSlots: () => board.basket.slotRects,
      warningSlot: () => board.basket.warningSlot,
      basketWarning: () => board.basket.warningState,
      motion: () => motion.setting,
      combos: () => [...(this.queue?.combo.shown ?? [])],
      win: () => ({
        pools: this.win?.pools,
        coins: this.topBar?.coins ?? 0,
        sessionCoins: getSessionCoins(this),
      }),
      fxLog: () => motion.log.map((record) => ({ ...record })),
      swaying: () => this.queue?.sway.ids ?? [],
      glowing: () =>
        [...board.items.values()].filter((view) => view.glowAmount > 0).map((view) => view.info.id),
      rotations: () =>
        [...board.items.values()].filter((view) => view.rotation !== 0).map((view) => view.info.id),
      timing: () => ({
        taps: [...this.tapFrames],
        flights: (this.queue?.flights ?? []).map((flight) => ({ ...flight })),
      }),
    });
    this.events.once('shutdown', () => {
      this.queue?.destroy();
      this.board?.destroy();
      this.intro?.destroy();
    });
    this.startLayout();
    document.body.dataset.scene = SceneKey.Level;
  }

  override update(time: number, delta: number): void {
    this.core?.addTime(delta);
    this.queue?.update(time);
  }

  protected onLayout(spec: LayoutSpec): void {
    this.background?.layout(spec);
    this.topBar?.layout(spec, this.renderScale);
    this.boosters?.layout(spec);
    // Running animations end at once; the board then snaps to the new layout (step 3.9).
    this.queue?.finishAll();
    this.board?.layout(spec, getGameConfig(this).layout);
    const pile = spec.regions.pile;
    if (pile !== undefined) this.taps?.layout(pile);
    this.tubTaps?.layout(this.board?.geom?.tubSlot ?? { x: 0, y: 0, w: 0, h: 0 });
    this.rackTaps?.layout(this.board?.geom?.rack ?? { x: 0, y: 0, w: 0, h: 0 });
    if (this.panel?.visible === true) this.panel.layout(this.layoutFor('popup'), this.renderScale);
    if (this.intro?.visible === true) this.intro.layout(this.layoutFor('popup'), this.renderScale);
  }

  /** A tap on the pile at a point in CSS px (step 3.6). */
  private tapAt(x: number, y: number): void {
    const core = this.core;
    const geom = this.board?.geom;
    if (core === undefined || geom === undefined || core.state.status !== 'playing') return;
    this.tapFrames.push(this.game.loop.frame);
    if (this.tapFrames.length > tapLogLimit) this.tapFrames.shift();
    if (this.tapHamper(x, y)) return;
    const tappable = new Set(core.tappableIds());
    const id = pickItem(
      core.state.pile,
      geom.fit,
      x,
      y,
      getGameConfig(this).layout.minItemHitSize,
      (item) => tappable.has(item.id),
    );
    if (id !== undefined) this.tapItem(id);
  }

  /** A tap on the wash tub: a clean item comes out; a washing one wobbles. */
  private tapTub(): void {
    const core = this.core;
    const tub = core?.state.pieces.washTub;
    if (core === undefined || tub === null || tub === undefined || core.state.status !== 'playing')
      return;
    if (this.taps?.enabled === false) return;
    if (core.tappableIds().includes(tub.item.id)) {
      this.tapItem(tub.item.id);
      return;
    }
    this.show([{ type: 'itemBlocked', itemId: tub.item.id }]);
  }

  /**
   * A tap on the mystery hamper takes the newest dropped item (an empty top wobbles the hamper's
   * last item, if any). Returns false when the tap missed the hamper.
   */
  private tapHamper(x: number, y: number): boolean {
    const hamper = this.core?.state.pieces.hamper;
    const area = this.board?.hamper.rect;
    if (hamper === null || hamper === undefined || area === undefined) return false;
    if (x < area.x || x >= area.x + area.w || y < area.y || y >= area.y + area.h) return false;
    const top = hamper.out.at(-1);
    if (top !== undefined) this.tapItem(top.id);
    return true;
  }

  /** A tap on the clothes rack takes its bottom item, the only one that can be taken. */
  private tapRack(): void {
    const bottom = this.core?.state.pieces.rack[0];
    if (bottom !== undefined) this.tapItem(bottom.id);
  }

  /** The level has a clothes rack, so the layout gives it a column beside the pile. */
  protected override layoutExtras(): Partial<LayoutInput> {
    return { rack: (this.board?.rackCells ?? 0) > 0 };
  }

  /** The game as it stands (level preview). */
  get coreState(): GameState | undefined {
    return this.core?.state;
  }

  /** Taps that changed the game so far, in order (level preview). */
  get moves(): readonly string[] {
    return this.moveLog;
  }

  /** The level being played. */
  get currentLevel(): LevelData | undefined {
    return this.level;
  }

  /** Taps a pile item by id, exactly as a finger tap on it would (used by the preview's auto-solve). */
  tapItem(id: string): void {
    const core = this.core;
    if (core?.state.status !== 'playing' || this.taps?.enabled === false) return;
    const events = core.tap(id);
    if (events.some((event) => event.type !== 'itemBlocked')) this.moveLog.push(id);
    this.show(events);
  }

  /** Shows what a tap did: a blocked tap wobbles at once, everything else waits its turn in the queue. */
  private show(events: GameEvent[]): void {
    const board = this.board;
    const core = this.core;
    if (board === undefined || core === undefined) return;
    const art = getGameConfig(this).art;
    for (const event of events) {
      const view = event.type === 'itemBlocked' ? board.items.get(event.itemId) : undefined;
      if (view === undefined) continue;
      blocked(
        this,
        view,
        {
          duration: art.animation.wobbleMs,
          angle: art.fx.blockedAngle,
          tint: hex(art.fx.blockedTint),
          tintAmount: art.fx.blockedTintAmount,
        },
        getMotion(this),
      );
    }
    this.queue?.push(
      events.filter((event) => event.type !== 'itemBlocked'),
      cloneState(core.state),
    );
    // No more taps once the level is decided, while the win or lose sequence plays.
    if (core.state.status !== 'playing' && this.taps !== undefined) this.taps.enabled = false;
  }

  /**
   * The win effects (step 4.6): confetti in the level's colours, and the win's
   * coins fly to the counter, which ticks up as they land. The coins count at
   * once, so leaving mid-flight keeps them.
   */
  private celebrate(ms: (value: number) => number): FxPiece[] {
    const win = this.win;
    const topBar = this.topBar;
    const spec = this.layoutSpec;
    const level = this.level;
    if (win === undefined || topBar === undefined || spec === undefined || level === undefined)
      return [];
    const config = getGameConfig(this);
    const reward = config.balance.coinsPerWin[level.difficulty];
    const start = getSessionCoins(this);
    setSessionCoins(this, start + reward);
    const colours = level.colours.map((colour) => colourLook(config.art, colour).fill);
    const confetti = win.confetti(spec.viewport, colours, ms(config.art.fx.confettiMs));
    const from = spec.regions.lines ?? spec.viewport;
    const coins = win.coins(from, topBar.coinTarget, ms(config.art.fx.coinsMs), (landed, total) => {
      topBar.setCoins(start + Math.round((reward * landed) / total));
    });
    return [confetti, coins];
  }

  /** The level is won or lost: a simple panel with stars and Next, or the reason and Retry (step 3.8). */
  private showResult(event: GameEvent): void {
    this.result = event;
    const panel = this.panel;
    if (panel === undefined) return;
    if (event.type === 'levelWon') {
      panel.show({ title: t('result.won'), stars: event.stars, button: t('result.next') });
    } else if (event.type === 'levelLost') {
      const title = event.reason === 'basketFull' ? t('result.basketFull') : t('result.stuck');
      panel.show({ title, stars: 0, button: t('result.retry') });
    } else return;
    panel.layout(this.layoutFor('popup'), this.renderScale);
  }

  /** Next after a win, Retry after a loss. */
  private onResultButton(): void {
    const won = this.result?.type === 'levelWon';
    // A level from outside the game (the preview) has no next level: play it again.
    if (this.startData.level !== undefined) {
      this.scene.restart({ ...this.startData, replay: [] });
      return;
    }
    const levelId = won ? nextLevelId(this.levelId) : this.levelId;
    this.scene.restart({ levelId });
  }

  /** Middle of a pile item (or the item in the wash tub) in CSS px, for tests that tap it like a finger. */
  private pointOf(id: string): { x: number; y: number } | undefined {
    const board = this.board;
    const state = this.core?.state;
    const onPile = state?.pile.some((entry) => entry.id === id) === true;
    const inTub = state?.pieces.washTub?.item.id === id;
    const hamper = board?.hamper.rect;
    if (hamper !== undefined && state?.pieces.hamper?.out.some((entry) => entry.id === id) === true)
      return { x: hamper.x + hamper.w / 2, y: hamper.y + hamper.h / 2 };
    if (state?.pieces.rack.some((entry) => entry.id === id) === true) {
      const r = board?.targetOf(id);
      return r === undefined ? undefined : { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    }
    if (inTub) {
      const tub = board?.geom?.tubSlot;
      return tub === undefined ? undefined : { x: tub.x + tub.w / 2, y: tub.y + tub.h / 2 };
    }
    // A bag's top item is drawn smaller than the bag; tap the middle of the bag like a finger.
    const item = onPile ? state.pile.find((entry) => entry.id === id) : undefined;
    const fit = board?.geom?.fit;
    if (item !== undefined && fit !== undefined && item.special?.piece === 'laundryBag') {
      const r = boardRectToCss(fit, item);
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    }
    const r = item === undefined ? undefined : board?.targetOf(id);
    return r === undefined ? undefined : { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
}
