import { type StringKey, t } from '@i18n/index';
import type { LayoutSpec } from '@layout/index';
import { rect } from '@layout/index';
import { ProgressBar } from '@ui/ProgressBar';
import { FittedText } from '@ui/text';
import { colour } from '@ui/theme';
import { placeholderAtlas } from '../assets/frames';
import { firstScreen } from '../flow/mainFlow';
import {
  getGameConfig,
  getProgress,
  getResume,
  getSaveBridge,
  getScreens,
  getUrlFlags,
} from '../gameRegistry';
import { getLevel, levelIdForNumber } from '../levels';
import { LogoView } from '../views/LogoView';
import { BaseScene } from './BaseScene';
import { demoScenes, SceneKey } from './sceneKeys';

// The splash and loading screen (FEATURES 16.1 item 1, PLAN 8.3): the logo, a loading bar and a
// short tip, laid out for every screen size. When loading ends, the main flow picks the first
// screen (FEATURES 16.2): a level left in the middle, level 1 on a first launch, otherwise Home.

const tips: readonly StringKey[] = ['splash.tip1', 'splash.tip2', 'splash.tip3'];
const tipSize = 18;
const titleSize = 40;
/** The title takes this share of the logo area, under the drawing. */
const titleShare = 0.32;
const dayMs = 86_400_000;

export class PreloadScene extends BaseScene {
  protected readonly screen = 'splash';
  private logo?: LogoView;
  private title?: FittedText;
  private bar?: ProgressBar;
  private tip?: FittedText;

  constructor() {
    super(SceneKey.Preload);
  }

  preload(): void {
    const config = getGameConfig(this);
    const theme = this.theme;
    const flags = getUrlFlags(this);
    const loading = config.display.ui.loadingBar;
    this.logo = new LogoView(this, config.art);
    this.title = new FittedText(
      this,
      t('game.title'),
      { size: titleSize, colour: theme.text, bold: true },
      theme.sizes,
    );
    this.title.object.setName('splashTitle');
    this.bar = new ProgressBar(
      this,
      { ...theme, progress: colour(loading.colour), progressTrack: colour(loading.trackColour) },
      { id: 'loadingBar' },
    );
    // The same tip in tests; a different one each day for players.
    const index = flags.test ? 0 : Math.floor(Date.now() / dayMs) % tips.length;
    this.tip = new FittedText(
      this,
      t(tips[index] ?? 'splash.tip1'),
      { size: tipSize, colour: theme.text },
      theme.sizes,
    );
    this.tip.object.setName('tip');
    this.startLayout();

    this.load.on('progress', (progress: number) => {
      this.bar?.setValue(progress);
    });
    // Relative path so the build works from any folder (vite.config.ts base: './').
    this.load.atlas(
      placeholderAtlas,
      'assets/placeholder/atlas.png',
      'assets/placeholder/atlas.json',
    );
  }

  create(): void {
    const flags = getUrlFlags(this);
    this.bar?.setValue(1);
    if (flags.debug === 'layout') this.scene.launch(SceneKey.LayoutOverlay);
    // Its browser test keeps the splash on screen to check its layout.
    if (flags.holdSplash === true) {
      document.body.dataset.scene = SceneKey.Preload;
      return;
    }
    // The first screen depends on the save (PLAN 9.3), which is usually read long before this.
    const ready = getSaveBridge(this)?.ready ?? Promise.resolve();
    void ready.then(() => {
      if (this.scene.isActive()) this.openFirstScreen();
    });
  }

  private openFirstScreen(): void {
    const flags = getUrlFlags(this);
    const screens = getScreens(this);
    const resume = getResume(this);
    const resumeLevel = resume === null ? undefined : getLevel(resume.levelId);
    switch (firstScreen(flags, getProgress(this), resumeLevel !== undefined)) {
      case 'level':
        screens.goTo(this, SceneKey.Level, { levelId: flags.level });
        break;
      case 'demo':
        screens.goTo(
          this,
          (flags.demo === undefined ? undefined : demoScenes[flags.demo]) ?? SceneKey.Home,
        );
        break;
      case 'firstLevel':
        screens.goTo(this, SceneKey.Level, { levelId: levelIdForNumber(1), number: 1 });
        break;
      case 'resume':
        screens.goTo(this, SceneKey.Level, {
          levelId: resume?.levelId,
          number: resume?.number,
          resume: resume?.game,
          intro: false,
        });
        break;
      case 'home':
        screens.goTo(this, SceneKey.Home);
        break;
    }
  }

  protected onLayout(spec: LayoutSpec): void {
    const place = this.place;
    const logo = spec.regions.logo;
    if (logo !== undefined) {
      const titleH = logo.h * titleShare;
      this.logo?.layout(rect(logo.x, logo.y, logo.w, logo.h - titleH));
      this.title?.layout({ box: rect(logo.x, logo.y + logo.h - titleH, logo.w, titleH), ...place });
    }
    const bar = spec.regions.bar;
    if (bar !== undefined) this.bar?.layout(bar, place);
    const tip = spec.regions.tip;
    if (tip !== undefined) this.tip?.layout({ box: tip, ...place });
  }
}
