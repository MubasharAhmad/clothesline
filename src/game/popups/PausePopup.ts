import { t } from '@i18n/index';
import type { Rect } from '@layout/index';
import type { SettingKey, Settings } from '@meta/settings';
import type { Focusable } from '@ui/focus';
import { ScrollList } from '@ui/ScrollList';
import { FittedText } from '@ui/text';
import type { UiPlace, UiTheme } from '@ui/theme';
import { Toggle } from '@ui/Toggle';
import type { Scene } from 'phaser';
import type { PopupShape } from '../flow/PopupHost';
import { GamePopup, popupDepth } from './GamePopup';

// The pause popup (FEATURES 16.1 item 5, PLAN 8.6): sound, music and vibration switches, and
// Resume, Retry and Home. Leaving after a move costs a life (FEATURES 11), so then Retry and Home
// first ask again in the same popup (popups never stack).

type Leave = 'retry' | 'home';

const switches: readonly {
  key: SettingKey;
  label: 'pause.title' | 'settings.sound' | 'settings.music' | 'settings.haptics';
}[] = [
  { key: 'sound', label: 'settings.sound' },
  { key: 'music', label: 'settings.music' },
  { key: 'haptics', label: 'settings.haptics' },
];
const rowHeight = 48;
const rowGap = 4;
const minColumn = 150;
const warningSize = 20;

export interface PauseActions {
  resume: () => void;
  retry: () => void;
  home: () => void;
  setting: (key: SettingKey, on: boolean) => void;
  /** True when leaving now costs a life (a move has been made). */
  leavingCostsLife: () => boolean;
  /** The popup changed its buttons and needs laying out again. */
  relayout: () => void;
}

export class PausePopup extends GamePopup {
  private readonly toggles: Toggle[];
  private readonly list: ScrollList;
  private readonly warning: FittedText;
  private readonly actions: PauseActions;
  private pending: Leave | undefined;

  constructor(scene: Scene, theme: UiTheme, actions: PauseActions) {
    super(scene, theme, {
      id: 'pause',
      title: t('pause.title'),
      buttons: [
        {
          id: 'tertiary',
          label: t('pause.home'),
          icon: 'home',
          onPress: () => {
            this.leave('home');
          },
        },
        {
          id: 'secondary',
          label: t('pause.retry'),
          icon: 'retry',
          onPress: () => {
            this.onSecondary();
          },
        },
        {
          id: 'primary',
          label: t('pause.resume'),
          icon: 'play',
          onPress: () => {
            this.onPrimary();
          },
        },
      ],
    });
    this.actions = actions;
    this.toggles = switches.map(
      (entry) =>
        new Toggle(scene, theme, {
          id: entry.key,
          label: t(entry.label),
          on: true,
          depth: popupDepth,
          onChange: (on) => {
            actions.setting(entry.key, on);
          },
        }),
    );
    this.list = new ScrollList(scene, theme, {
      id: 'pauseList',
      rows: this.toggles,
      rowHeight,
      gap: rowGap,
      depth: popupDepth,
      minColumnWidth: minColumn,
    });
    this.warning = new FittedText(
      scene,
      t('pause.confirmText'),
      { size: warningSize, colour: theme.text },
      theme.sizes,
    );
    this.warning.object.setName('pauseWarning').setDepth(popupDepth);
    this.setBodyVisible(false);
  }

  get shape(): PopupShape {
    return { buttons: this.pending === undefined ? 3 : 2, close: false };
  }

  /** True while the popup asks whether to leave. */
  get confirming(): boolean {
    return this.pending !== undefined;
  }

  /** Opens on the menu, with the switches showing the current settings. */
  prepare(settings: Settings): void {
    this.setMode(undefined);
    this.toggles.forEach((toggle, index) => {
      const key = switches[index]?.key;
      if (key !== undefined) toggle.setValue(settings[key]);
    });
  }

  protected layoutBody(box: Rect, place: UiPlace): void {
    if (this.pending === undefined) this.list.layout(box, place);
    else this.warning.layout({ box, ...place });
    this.setBodyVisible(this.visible);
  }

  protected setBodyVisible(visible: boolean): void {
    const menu = this.pending === undefined;
    this.list.setVisible(visible && menu);
    this.warning.object.setVisible(visible && !menu);
  }

  protected destroyBody(): void {
    for (const toggle of this.toggles) toggle.destroy();
    this.warning.destroy();
  }

  protected override bodyFocusables(): Focusable[] {
    return this.pending === undefined ? this.list.focusables() : [];
  }

  protected override texts(): Record<string, string> {
    return this.pending === undefined ? {} : { warning: this.warning.object.text };
  }

  private onPrimary(): void {
    if (this.pending === undefined) this.actions.resume();
    else this.setMode(undefined);
  }

  private onSecondary(): void {
    if (this.pending === undefined) this.leave('retry');
    else this.actions[this.pending]();
  }

  private leave(how: Leave): void {
    if (this.actions.leavingCostsLife()) this.setMode(how);
    else this.actions[how]();
  }

  private setMode(pending: Leave | undefined): void {
    const changed = pending !== this.pending;
    this.pending = pending;
    this.ui.setTitle(t(pending === undefined ? 'pause.title' : 'pause.confirmTitle'));
    const secondary = this.ui.button('secondary');
    const primary = this.ui.button('primary');
    if (pending === undefined) {
      secondary?.setLabel(t('pause.retry'));
      secondary?.setIcon('retry');
      primary?.setLabel(t('pause.resume'));
    } else {
      secondary?.setLabel(t('pause.leave'));
      secondary?.setIcon(pending === 'home' ? 'home' : 'retry');
      primary?.setLabel(t('pause.stay'));
    }
    if (changed && this.visible) this.actions.relayout();
  }
}
