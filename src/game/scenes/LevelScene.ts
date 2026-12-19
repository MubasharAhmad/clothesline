import { Game } from '@core/index';
import { t } from '@i18n/index';
import type { LayoutSpec } from '@layout/index';
import { hex } from '../assets/palette';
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
  }
}
