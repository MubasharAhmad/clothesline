import { cloneState, Game, type GameEvent } from '@core/index';
import { t } from '@i18n/index';
import type { LayoutSpec } from '@layout/index';
import { hex } from '../assets/palette';
import { blocked } from '../fx/itemFx';
import { TapInput } from '../input/TapInput';
import { AnimationQueue } from '../fx/AnimationQueue';
import { lineCatalog } from '../model/boardModel';
import { pickItem } from '../model/placement';
import { setTestHook } from '../debug/testHooks';
import { getGameConfig, getMotion, getUrlFlags } from '../gameRegistry';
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

export interface LevelSceneData {
  levelId?: string;
}

export class LevelScene extends BaseScene {
  protected readonly screen = 'gameplay';
  private core?: Game;
  private background?: BackgroundView;
  private topBar?: TopBarView;
  private boosters?: BoosterBarView;
  private board?: BoardView;
  private taps?: TapInput;
  private queue?: AnimationQueue;
  private result: GameEvent | undefined;
  private panel?: ResultPanel;
  private levelId = '';
  /** Game frame of each tap, for the step 4.1 timing check. */
  private tapFrames: number[] = [];

  constructor() {
    super(SceneKey.Level);
  }

  create(data: LevelSceneData): void {
    const config = getGameConfig(this);
    const flags = getUrlFlags(this);
    const level = getLevel(data.levelId ?? '') ?? getLevel(firstLevelId());
    if (level === undefined) throw new Error('No level to play.');
    this.levelId = level.id;
    this.result = undefined;
    this.tapFrames = [];
    const motion = getMotion(this);
    const game = Game.start(level, levelSeed, {
      continueExtraSlots: config.balance.continueExtraSlots,
      threeStarBasketMax: config.balance.threeStarBasketMax,
    });
    this.core = game;
    this.background = new BackgroundView(this, config.display.background);
    const number = levelNumber(level.id);
    const label =
      number > 0 ? t('level.title').replace('{number}', String(number)) : t('level.testTitle');
    this.topBar = new TopBarView(this, label, config.display.ui.textColour, config.layout.text);
    this.boosters = new BoosterBarView(this, hex(config.art.slotColour));
    const board = new BoardView(this, game.state, config.art, motion);
    this.board = board;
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
      coreState: () => game.state,
      onResult: (event) => {
        this.showResult(event);
      },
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
      idle: () => this.queue?.idle ?? false,
      fixes: () => this.queue?.fixes ?? 0,
      result: () => this.result?.type ?? null,
      panel: () =>
        this.panel?.visible === true
          ? { ...this.panel.shown, button: this.panel.buttonCentre }
          : null,
      pointOf: (id: string) => this.pointOf(id),
      lineParts: () => board.lines.partBounds(),
      basketSlots: () => board.basket.slotRects,
      warningSlot: () => board.basket.warningSlot,
      basketWarning: () => board.basket.warningState,
      motion: () => motion.setting,
      combos: () => [...(this.queue?.combo.shown ?? [])],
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
    if (this.panel?.visible === true) this.panel.layout(this.layoutFor('popup'), this.renderScale);
  }

  /** A tap on the pile at a point in CSS px (step 3.6). */
  private tapAt(x: number, y: number): void {
    const core = this.core;
    const geom = this.board?.geom;
    if (core === undefined || geom === undefined || core.state.status !== 'playing') return;
    this.tapFrames.push(this.game.loop.frame);
    if (this.tapFrames.length > tapLogLimit) this.tapFrames.shift();
    const id = pickItem(core.state.pile, geom.fit, x, y, getGameConfig(this).layout.minItemHitSize);
    if (id !== undefined) this.show(core.tap(id));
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
    const levelId = won ? nextLevelId(this.levelId) : this.levelId;
    this.scene.restart({ levelId });
  }

  /** Middle of a pile item in CSS px, for tests that tap it like a finger. */
  private pointOf(id: string): { x: number; y: number } | undefined {
    const board = this.board;
    const item = this.core?.state.pile.find((entry) => entry.id === id);
    const r = item === undefined ? undefined : board?.targetOf(id);
    return r === undefined ? undefined : { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
}
