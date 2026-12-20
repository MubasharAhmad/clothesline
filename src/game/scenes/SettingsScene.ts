import { type StringKey, t } from '@i18n/index';
import { type LayoutSpec, rect } from '@layout/index';
import { settingSwitches, type SettingKey, withSetting } from '@meta/settings';
import { Button } from '@ui/Button';
import type { Focusable } from '@ui/focus';
import { type ListRow, ScrollList } from '@ui/ScrollList';
import { FittedText } from '@ui/text';
import { Toggle } from '@ui/Toggle';
import { setTestHook } from '../debug/testHooks';
import { PopupHost } from '../flow/PopupHost';
import { getGameConfig, getScreens, getSettings, setSettings } from '../gameRegistry';
import { InfoPopup } from '../popups/InfoPopup';
import { BackgroundView } from '../views/BackgroundView';
import { BaseScene } from './BaseScene';
import { SceneKey } from './sceneKeys';

// The settings screen (FEATURES 16.1 item 16, PLAN 8.9): every setting as a control. Sound,
// music, reduced motion, left-handed layout and large text apply at once; vibration, colour-blind
// patterns and the language are kept for their phases (21, 16), and privacy, support and account
// say "coming soon" until the services exist (Phase 17). Back returns to the screen that opened it.

const switchLabels: Readonly<Record<SettingKey, StringKey>> = {
  sound: 'settings.sound',
  music: 'settings.music',
  haptics: 'settings.haptics',
  patterns: 'settings.patterns',
  reducedMotion: 'settings.reducedMotion',
  leftHanded: 'settings.leftHanded',
  largeText: 'settings.largeText',
};
const links = ['privacy', 'support', 'account'] as const;
const titleSize = 28;
const linkTextSize = 18;

export class SettingsScene extends BaseScene {
  protected readonly screen = 'settings';
  private background?: BackgroundView;
  private title?: FittedText;
  private back?: Button;
  private toggles: Toggle[] = [];
  private buttons: Button[] = [];
  private list?: ScrollList;
  private host?: PopupHost;

  constructor() {
    super(SceneKey.Settings);
  }

  create(): void {
    const config = getGameConfig(this);
    const theme = this.theme;
    const screens = getScreens(this);
    const settings = getSettings(this);
    this.background = new BackgroundView(this, config.display.background);
    this.title = new FittedText(
      this,
      t('settings.title'),
      { size: titleSize, colour: theme.text, bold: true },
      theme.sizes,
    );
    this.title.object.setName('settingsTitle');
    this.back = new Button(this, theme, {
      id: 'back',
      style: 'icon',
      icon: 'back',
      onPress: () => {
        screens.back(this);
      },
    });
    this.toggles = settingSwitches.map(
      (key) =>
        new Toggle(this, theme, {
          id: key,
          label: t(switchLabels[key]),
          on: settings[key],
          onChange: (on) => {
            setSettings(this, withSetting(getSettings(this), key, on));
          },
        }),
    );
    const language = new Button(this, theme, {
      id: 'language',
      style: 'secondary',
      label: t('settings.language'),
      textSize: linkTextSize,
      onPress: () => undefined,
    });
    // One language until Phase 16 adds the others and the picker.
    language.setEnabled(false);
    this.buttons = [
      language,
      ...links.map(
        (id) =>
          new Button(this, theme, {
            id,
            style: 'secondary',
            label: t(`settings.${id}`),
            textSize: linkTextSize,
            onPress: () => {
              this.comingSoon(t(`settings.${id}`));
            },
          }),
      ),
    ];
    const rows: ListRow[] = [...this.toggles, ...this.buttons];
    this.list = new ScrollList(this, theme, {
      id: 'settingsList',
      rows,
      rowHeight: config.layout.settings.rowHeight,
      gap: config.layout.settings.rowGap,
    });
    this.host = new PopupHost(
      (shape) => this.popupFrameFor(shape),
      (open) => {
        for (const button of [this.back, ...this.buttons]) button?.setBlocked(open !== undefined);
        for (const toggle of this.toggles) toggle.setEnabled(open === undefined);
      },
    );
    this.startLayout();
    this.startKeys(
      () => this.focusTargets(),
      () => this.host?.current?.mainAction(),
      (action) => {
        if (action !== 'pause') return;
        if (this.host?.current === undefined) screens.back(this);
        else this.host.current.mainAction();
      },
    );
    setTestHook('settingsScreen', {
      back: () => this.back?.centre,
      toggles: () =>
        Object.fromEntries(
          this.toggles.map((toggle) => [
            toggle.id,
            {
              on: toggle.value,
              centre: toggle.centre,
              shown: toggle.focusRect() !== undefined && this.isShown(toggle),
            },
          ]),
        ),
      view: () => this.list?.view,
      arrows: () => ({ up: this.list?.arrows.up.centre, down: this.list?.arrows.down.centre }),
      popup: () => this.host?.current?.info() ?? null,
      focused: () => this.focus?.focusedId ?? null,
    });
    document.body.dataset.scene = SceneKey.Settings;
  }

  protected onLayout(spec: LayoutSpec): void {
    const place = this.place;
    this.background?.layout(spec);
    const topBar = spec.regions.topBar;
    const back = spec.buttons.find((button) => button.id === 'back')?.rect;
    if (back !== undefined) this.back?.layout(back, place);
    if (topBar !== undefined) {
      // Centred, with the same space kept clear on both sides as the back button takes.
      const side = (back?.w ?? 0) + 8;
      this.title?.layout({
        box: rect(topBar.x + side, topBar.y, Math.max(0, topBar.w - 2 * side), topBar.h),
        ...place,
      });
    }
    const list = spec.regions.list;
    if (list !== undefined) this.list?.layout(list, place);
    this.host?.relayout();
  }

  private isShown(toggle: Toggle): boolean {
    const view = this.list?.view;
    if (view === undefined) return false;
    const index = this.toggles.indexOf(toggle);
    const line = Math.floor(index / view.columns);
    return line >= view.first && line < view.first + view.visible;
  }

  private comingSoon(title: string): void {
    const popup = new InfoPopup(this, this.theme, {
      id: 'soon',
      title,
      text: t('popup.comingSoon'),
      onOk: () => {
        this.host?.close(popup);
        popup.destroy();
      },
    });
    this.host?.open(popup);
  }

  private focusTargets(): Focusable[] {
    if (this.host?.current !== undefined) return this.host.focusables();
    const back = this.back === undefined ? [] : [this.back];
    return [...back, ...(this.list?.focusables() ?? [])];
  }
}
