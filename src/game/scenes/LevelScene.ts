import { Game, type GameEvent } from '@core/index';
import { t } from '@i18n/index';
import type { LayoutSpec } from '@layout/index';
import { hex } from '../assets/palette';
import { wobble } from '../fx/tweens';
import { TapInput } from '../input/TapInput';
import { modelFromState } from '../model/boardModel';
import { pickItem } from '../model/placement';
import { setTestHook } from '../debug/testHooks';
import { getGameConfig } from '../gameRegistry';
import { firstLevelId, getLevel, levelNumber } from '../levels';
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

  constructor() {
    super(SceneKey.Level);
  }

  create(data: LevelSceneData): void {
    const config = getGameConfig(this);
    const level = getLevel(data.levelId ?? '') ?? getLevel(firstLevelId());
    if (level === undefined) throw new Error('No level to play.');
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
    const board = new BoardView(this, game.state, config.art);
    this.board = board;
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
      pointOf: (id: string) => this.pointOf(id),
      lineParts: () => board.lines.partBounds(),
      basketSlots: () => board.basket.slotRects,
      warningSlot: () => board.basket.warningSlot,
    });
    this.startLayout();
    document.body.dataset.scene = SceneKey.Level;
  }

  override update(_time: number, delta: number): void {
    this.core?.addTime(delta);
  }

  protected onLayout(spec: LayoutSpec): void {
    this.background?.layout(spec);
    this.topBar?.layout(spec, this.renderScale);
    this.boosters?.layout(spec);
    this.board?.layout(spec, getGameConfig(this).layout);
    const pile = spec.regions.pile;
    if (pile !== undefined) this.taps?.layout(pile);
  }

  /** A tap on the pile at a point in CSS px (step 3.6). */
  private tapAt(x: number, y: number): void {
    const core = this.core;
    const geom = this.board?.geom;
    if (core === undefined || geom === undefined || core.state.status !== 'playing') return;
    const id = pickItem(core.state.pile, geom.fit, x, y, getGameConfig(this).layout.minItemHitSize);
    if (id !== undefined) this.show(core.tap(id));
  }

  /** Shows what a tap did. */
  private show(events: GameEvent[]): void {
    const board = this.board;
    const core = this.core;
    if (board === undefined || core === undefined) return;
    for (const event of events) {
      const view = event.type === 'itemBlocked' ? board.items.get(event.itemId) : undefined;
      if (view !== undefined) wobble(this, view, getGameConfig(this).art.animation.wobbleMs);
    }
    if (events.some((event) => event.type !== 'itemBlocked'))
      board.setModel(modelFromState(core.state));
    if (core.state.status !== 'playing' && this.taps !== undefined) this.taps.enabled = false;
  }

  /** Middle of a pile item in CSS px, for tests that tap it like a finger. */
  private pointOf(id: string): { x: number; y: number } | undefined {
    const board = this.board;
    const item = this.core?.state.pile.find((entry) => entry.id === id);
    const r = item === undefined ? undefined : board?.targetOf(id);
    return r === undefined ? undefined : { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
}
