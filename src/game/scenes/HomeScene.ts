import { t, tf } from '@i18n/index';
import { type LayoutSpec, rect } from '@layout/index';
import { Badge } from '@ui/Badge';
import { Button } from '@ui/Button';
import { Counter } from '@ui/Counter';
import type { Focusable } from '@ui/focus';
import type { IconKind } from '@ui/icons';
import { FittedText } from '@ui/text';
import { setTestHook } from '../debug/testHooks';
import { PopupHost } from '../flow/PopupHost';
import { getGameConfig, getProgress, getScreens, getSessionCoins } from '../gameRegistry';
import { getLevel, levelIdForNumber } from '../levels';
import { InfoPopup } from '../popups/InfoPopup';
import { LevelStartPopup } from '../popups/LevelStartPopup';
import { BackgroundView } from '../views/BackgroundView';
import { LogoView } from '../views/LogoView';
import { BaseScene } from './BaseScene';
import { SceneKey } from './sceneKeys';

// The home screen (FEATURES 16.1 item 2, PLAN 8.4): the world background, coins and lives, the
// settings button, side buttons for the shop, daily reward, events and missions (each says
// "coming soon" until its phase), and the big Play button with the next level's number, which
// opens the level start popup. Popups waiting for Home show here one at a time.

const sideIcons: Readonly<Record<string, IconKind>> = {
  shop: 'shop',
  daily: 'daily',
  events: 'events',
  missions: 'missions',
};
const sideNames = {
  shop: 'home.shop',
  daily: 'home.daily',
  events: 'home.events',
  missions: 'home.missions',
} as const;
const playTextSize = 30;
/** Counters take this share of the top bar each, at most this many bar heights wide. */
const counterShare = 0.3;
const counterHeights = 3;
const gap = 8;
/** Below this height the logo is left out and the title takes the whole title area. */
const minLogo = 48;

export class HomeScene extends BaseScene {
  protected readonly screen = 'home';
  private background?: BackgroundView;
  private logo?: LogoView;
  private title?: FittedText;
  private coins?: Counter;
  private lives?: Counter;
  private play?: Button;
  private settings?: Button;
  private side: Button[] = [];
  private badge?: Badge;
  private host?: PopupHost;
  private start?: LevelStartPopup;
  private notice: InfoPopup | undefined;
  private level = 1;

  constructor() {
    super(SceneKey.Home);
  }

  create(): void {
    const config = getGameConfig(this);
    const theme = this.theme;
    const screens = getScreens(this);
    this.level = getProgress(this).level;
    const background = new BackgroundView(this, config.display.background);
    this.background = background;
    setTestHook('background', { bounds: () => background.bounds });
    this.logo = new LogoView(this, config.art);
    this.title = new FittedText(
      this,
      t('game.title'),
      { size: config.display.ui.titleFontSize, colour: theme.text, bold: true },
      theme.sizes,
    );
    this.title.object.setName('title');
    this.coins = new Counter(this, theme, 'coins', getSessionCoins(this));
    this.lives = new Counter(this, theme, 'lives', config.balance.lives.max);
    this.settings = new Button(this, theme, {
      id: 'settings',
      style: 'icon',
      icon: 'settings',
      onPress: () => {
        screens.goTo(this, SceneKey.Settings, undefined, true);
      },
    });
    this.side = config.layout.home.sideButtons.map(
      (id) =>
        new Button(this, theme, {
          id,
          style: 'icon',
          icon: sideIcons[id] ?? 'star',
          onPress: () => {
            this.comingSoon(id);
          },
        }),
    );
    // A placeholder badge, so the daily reward button shows how news will look (Phase 13).
    this.badge = new Badge(this, theme, 'daily', '1');
    this.play = new Button(this, theme, {
      id: 'play',
      style: 'primary',
      label: tf('home.play', { number: this.level }),
      icon: 'play',
      textSize: playTextSize,
      onPress: () => {
        this.openStart();
      },
    });
    this.host = new PopupHost(
      (shape) => this.popupFrameFor(shape),
      (open) => {
        this.setButtonsEnabled(open === undefined);
      },
    );
    this.start = new LevelStartPopup(this, theme, {
      onPlay: () => {
        this.host?.close();
        screens.goTo(this, SceneKey.Level, {
          levelId: levelIdForNumber(this.level),
          number: this.level,
        });
      },
      onClose: () => {
        this.host?.close();
      },
    });
    this.startLayout();
    this.startKeys(
      () => this.focusTargets(),
      () => {
        const popup = this.host?.current;
        if (popup === undefined) this.play?.press();
        else popup.mainAction();
      },
      (action) => {
        if (action === 'pause')
          this.host?.current
            ?.focusables()
            .find((f) => f.focusId.endsWith('Close'))
            ?.activate();
      },
    );
    screens.homeQueue.release();
    this.showNotice();
    this.events.once('shutdown', () => {
      screens.homeQueue.hold();
    });
    setTestHook('home', {
      level: () => this.level,
      play: () => this.play?.centre,
      buttons: () =>
        Object.fromEntries(
          [this.settings, this.play, ...this.side].flatMap((button) =>
            button === undefined ? [] : [[button.id, button.centre]],
          ),
        ),
      popup: () => this.host?.current?.info() ?? null,
      focused: () => this.focus?.focusedId ?? null,
      coins: () => this.coins?.value ?? 0,
      lives: () => this.lives?.value ?? 0,
      queueForHome: (id: string) => {
        screens.queueForHome({ id, title: 'home.daily', text: 'popup.comingSoon' });
        this.showNotice();
      },
    });
    // Lets browser tests wait until the boot flow has finished.
    document.body.dataset.scene = SceneKey.Home;
  }

  protected onLayout(spec: LayoutSpec): void {
    const place = this.place;
    this.background?.layout(spec);
    const topBar = spec.regions.topBar;
    const button = (id: string) => spec.buttons.find((entry) => entry.id === id)?.rect;
    const settingsRect = button('settings');
    if (topBar !== undefined) {
      // Counters on the side away from the settings button (mirrored when left-handed).
      const w = Math.min(topBar.w * counterShare, topBar.h * counterHeights);
      const onLeft = settingsRect === undefined || settingsRect.x > topBar.x + topBar.w / 2;
      const x0 = onLeft ? topBar.x : topBar.x + topBar.w - 2 * w - gap;
      this.coins?.layout(rect(x0, topBar.y, w, topBar.h), place);
      this.lives?.layout(rect(x0 + w + gap, topBar.y, w, topBar.h), place);
    }
    if (settingsRect !== undefined) this.settings?.layout(settingsRect, place);
    for (const side of this.side) {
      const box = button(side.id);
      if (box !== undefined) side.layout(box, place);
    }
    const daily = button('daily');
    if (daily !== undefined) {
      const d = Math.max(22, daily.w * 0.4) * Math.min(spec.textScale, 1.2);
      this.badge?.layout(daily.x + daily.w - d / 2, daily.y + d / 2, d, place);
    }
    const title = spec.regions.title;
    if (title !== undefined) {
      const textH = Math.min(title.h, Math.max(48 * spec.textScale, title.h * 0.35));
      const logoBox = rect(title.x, title.y, title.w, title.h - textH - gap);
      const showLogo = logoBox.h >= minLogo;
      this.logo?.setVisible(showLogo);
      if (showLogo) this.logo?.layout(logoBox);
      const textBox = showLogo ? rect(title.x, title.y + title.h - textH, title.w, textH) : title;
      this.title?.layout({ box: textBox, ...place });
    }
    const play = button('play');
    if (play !== undefined) this.play?.layout(play, place);
    this.host?.relayout();
  }

  private openStart(): void {
    const start = this.start;
    if (start === undefined) return;
    const level = getLevel(levelIdForNumber(this.level));
    start.setLevel(this.level, level?.difficulty ?? 'normal');
    this.host?.open(start);
  }

  /** The side buttons' screens arrive in later phases; until then they say so. */
  private comingSoon(id: string): void {
    const title = id in sideNames ? t(sideNames[id as keyof typeof sideNames]) : t('game.title');
    const popup = new InfoPopup(this, this.theme, {
      id: `soon-${id}`,
      title,
      text: t('popup.comingSoon'),
      onOk: () => {
        this.host?.close(popup);
        popup.destroy();
      },
    });
    this.host?.open(popup);
  }

  /** Shows the popup that waited for Home, if any; when it closes, the next one opens. */
  private showNotice(): void {
    const screens = getScreens(this);
    const notice = screens.homeQueue.open;
    if (notice === undefined || this.notice !== undefined) return;
    const popup = new InfoPopup(this, this.theme, {
      id: `notice-${notice.id}`,
      title: t(notice.title),
      text: t(notice.text),
      ...(notice.priority === undefined ? {} : { priority: notice.priority }),
      onOk: () => {
        this.host?.close(popup);
        popup.destroy();
        this.notice = undefined;
        screens.homeQueue.close();
        this.showNotice();
      },
    });
    this.notice = popup;
    this.host?.open(popup);
  }

  private setButtonsEnabled(on: boolean): void {
    for (const button of [this.play, this.settings, ...this.side]) button?.setBlocked(!on);
  }

  private focusTargets(): Focusable[] {
    const host = this.host;
    if (host?.current !== undefined) return host.focusables();
    return [this.play, ...this.side, this.settings].filter(
      (button): button is Button => button !== undefined,
    );
  }
}
