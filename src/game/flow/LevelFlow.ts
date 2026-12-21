import { type Game, type GameEvent, itemsLeft } from '@core/index';
import { t, tf } from '@i18n/index';
import { levelFailed, levelWon, type Progress } from '@meta/progress';
import { withSetting } from '@meta/settings';
import type { UiTheme } from '@ui/theme';
import { getGameConfig, getProgress, getSettings, setProgress, setSettings } from '../gameRegistry';
import { ChoicePopup } from '../popups/ChoicePopup';
import { ContinuePopup } from '../popups/ContinuePopup';
import { FailPopup } from '../popups/FailPopup';
import { PausePopup } from '../popups/PausePopup';
import { WinPopup } from '../popups/WinPopup';
import type { BaseScene } from '../scenes/BaseScene';
import { type PopupInfo, PopupHost } from './PopupHost';

// The gameplay screen's popups and where they lead (FEATURES 16.2, PLAN 8.6 to 8.8 and 8.10):
// pause; win then Next or Home; a full basket offers a continue, and giving up (or a level with
// no moves left) shows the fail screen with Retry or Home. One popup at a time, through a host.

/** What the flow needs from the gameplay screen. */
export interface LevelControls {
  readonly scene: BaseScene;
  readonly theme: UiTheme;
  core(): Game | undefined;
  /** The level's number in play order, or 0 for a test level (not counted in progress). */
  readonly number: number;
  /**
   * Taps run only while no popup is open; `paused` is true while the pause popup is open, which
   * also stops the level clock and the animations.
   */
  setPlaying(on: boolean, paused: boolean): void;
  restart(): void;
  next(): void;
  home(): void;
  /** Shows the events of a continue (the basket grows, the losing move is taken back). */
  showEvents(events: GameEvent[]): void;
  /** Coins the win gave. */
  coinsWon(): number;
}

/** The win, continue or fail popup as the older tests read it: title, stars and the main button. */
export interface ResultInfo {
  title: string;
  stars: number;
  button: { x: number; y: number };
}

export class LevelFlow {
  readonly host: PopupHost;
  private readonly controls: LevelControls;
  private readonly pause: PausePopup;
  private readonly win: WinPopup;
  private readonly continueOffer: ContinuePopup;
  private readonly fail: FailPopup;
  /** "Welcome back" on a level resumed from the save (PLAN 9.4); made when needed. */
  private welcome: ChoicePopup | undefined;

  constructor(controls: LevelControls) {
    this.controls = controls;
    const { scene, theme } = controls;
    this.host = new PopupHost(
      (shape) => scene.popupFrameFor(shape),
      (open) => {
        controls.setPlaying(
          open === undefined,
          open !== undefined && (open === this.pause || open === this.welcome),
        );
      },
    );
    this.pause = new PausePopup(scene, theme, {
      resume: () => {
        this.host.close(this.pause);
      },
      retry: () => {
        this.leaving();
        controls.restart();
      },
      home: () => {
        this.leaving();
        controls.home();
      },
      setting: (key, on) => {
        setSettings(scene, withSetting(getSettings(scene), key, on));
      },
      leavingCostsLife: () => (controls.core()?.state.stats.moves ?? 0) > 0,
      relayout: () => {
        this.host.relayout();
      },
    });
    this.win = new WinPopup(scene, theme, {
      next: () => {
        controls.next();
      },
      home: () => {
        controls.home();
      },
    });
    this.continueOffer = new ContinuePopup(scene, theme, {
      accept: () => {
        this.acceptContinue();
      },
      giveUp: () => {
        this.host.close(this.continueOffer);
        this.showFail();
      },
    });
    this.fail = new FailPopup(scene, theme, {
      retry: () => {
        controls.restart();
      },
      home: () => {
        controls.home();
      },
    });
  }

  /** True while any popup is open. */
  get blocking(): boolean {
    return this.host.current !== undefined;
  }

  /** True while the pause or welcome-back popup is open: the level clock and the animations wait. */
  get paused(): boolean {
    const current = this.host.current;
    return current !== undefined && (current === this.pause || current === this.welcome);
  }

  get open(): PopupInfo | null {
    return this.host.current?.info() ?? null;
  }

  /** The result popup as older tests read it, or null. */
  get result(): ResultInfo | null {
    const current = this.host.current;
    if (current === this.win)
      return {
        title: this.win.info().title,
        stars: this.win.starsShown,
        button: this.win.primaryCentre,
      };
    for (const popup of [this.continueOffer, this.fail]) {
      if (current === popup)
        return { title: popup.info().title, stars: 0, button: popup.primaryCentre };
    }
    return null;
  }

  /** Esc: opens the pause popup while playing, or closes it (back to the menu first if it asks to leave). */
  togglePause(): void {
    const current = this.host.current;
    if (current === this.pause) {
      if (this.pause.confirming) this.pause.mainAction();
      else this.host.close(this.pause);
      return;
    }
    if (current === undefined) this.openPause();
  }

  openPause(): void {
    if (this.host.current !== undefined || this.controls.core()?.state.status !== 'playing') return;
    this.pause.prepare(getSettings(this.controls.scene));
    this.host.open(this.pause);
  }

  /** The level is decided: the win screen, the continue offer or the fail screen. */
  showResult(event: GameEvent): void {
    const core = this.controls.core();
    if (core === undefined) return;
    if (event.type === 'levelWon') {
      this.record((progress) => levelWon(progress, this.controls.number, event.stars));
      this.win.setResult(event.stars, this.controls.coinsWon());
      this.host.open(this.win);
    } else if (event.type === 'levelLost') {
      if (core.canContinue()) {
        const config = getGameConfig(this.controls.scene).balance;
        const prices = config.continueCoins;
        const used = core.state.stats.continuesUsed;
        const price = prices[Math.min(used, prices.length - 1)] ?? 0;
        this.continueOffer.setOffer(
          core.state.rules.continueExtraSlots,
          price,
          getProgress(this.controls.scene).winStreak,
        );
        this.host.open(this.continueOffer);
      } else this.showFail();
    }
  }

  /**
   * The level was resumed from the save: say so, and offer to keep playing or start over.
   * Starting over counts as leaving after a move, like Retry (it will cost a life in Phase 10).
   */
  offerResume(): void {
    const { scene, theme, number } = this.controls;
    const popup = new ChoicePopup(scene, theme, {
      id: 'welcome',
      title: t('resume.title'),
      text: tf('resume.text', { number }),
      primary: {
        label: t('resume.keep'),
        icon: 'play',
        onPress: () => {
          this.host.close(popup);
        },
      },
      secondary: {
        label: t('resume.startOver'),
        icon: 'retry',
        onPress: () => {
          this.host.close(popup);
          this.leaving();
          this.controls.restart();
        },
      },
    });
    this.welcome = popup;
    this.host.open(popup);
  }

  destroy(): void {
    for (const popup of [this.pause, this.win, this.continueOffer, this.fail, this.welcome])
      popup?.destroy();
  }

  private acceptContinue(): void {
    const core = this.controls.core();
    if (core === undefined) return;
    const events = core.continue();
    this.host.close(this.continueOffer);
    this.controls.showEvents(events);
  }

  private showFail(): void {
    const core = this.controls.core();
    if (core === undefined) return;
    this.endLevel();
    const reason =
      core.state.lossReason === 'basketFull' ? t('result.basketFull') : t('result.stuck');
    this.fail.setResult(reason, itemsLeft(core.state));
    this.host.open(this.fail);
  }

  /** Leaving after a move counts as a fail (FEATURES 11). */
  private leaving(): void {
    if ((this.controls.core()?.state.stats.moves ?? 0) > 0) this.endLevel();
  }

  /** Leaving or failing ends a win streak. */
  private endLevel(): void {
    this.record(levelFailed);
  }

  private record(change: (progress: Progress) => Progress): void {
    if (this.controls.number > 0)
      setProgress(this.controls.scene, change(getProgress(this.controls.scene)));
  }
}
