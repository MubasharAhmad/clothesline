import { t, tf } from '@i18n/index';
import { type LayoutSpec, type Rect, rect } from '@layout/index';
import { Badge } from '@ui/Badge';
import { Button } from '@ui/Button';
import { Counter } from '@ui/Counter';
import type { Focusable } from '@ui/focus';
import type { IconKind } from '@ui/icons';
import { ProgressBar } from '@ui/ProgressBar';
import { ScrollList } from '@ui/ScrollList';
import { Tabs } from '@ui/Tabs';
import { TimerLabel } from '@ui/TimerLabel';
import { Toggle } from '@ui/Toggle';
import { PopupHost } from '../flow/PopupHost';
import { getGameConfig, getUrlFlags } from '../gameRegistry';
import { InfoPopup } from '../popups/InfoPopup';
import { BaseScene } from '../scenes/BaseScene';
import { SceneKey } from '../scenes/sceneKeys';
import { BackgroundView } from '../views/BackgroundView';
import { setTestHook } from './testHooks';

// The UI gallery (PLAN 8.1): every UI kit component on four tabbed pages, laid out from the
// layout engine like any screen, so the browser tests check them on the whole device matrix.
// Opens from tools/ui-gallery/ or with ?demo=ui.

type Page = 'buttons' | 'counters' | 'controls' | 'popup';
const pages: readonly Page[] = ['buttons', 'counters', 'controls', 'popup'];
const iconRow: readonly IconKind[] = ['settings', 'shop', 'daily', 'events', 'missions', 'home'];
const toggleCount = 8;
const gap = 8;
const iconGap = 4;
const rowMax = 56;
/** Time shown on the timer label in tests, so screenshots stay the same. */
const fixedTimerMs = 29 * 60 * 1000 + 59 * 1000;
const timerStartMs = 30 * 60 * 1000;

export class UiGalleryScene extends BaseScene {
  protected readonly screen = 'gallery';
  private background?: BackgroundView;
  private tabs?: Tabs;
  private page: Page = 'buttons';
  private buttons: Button[] = [];
  private icons: Button[] = [];
  private badge?: Badge;
  private counters: Counter[] = [];
  private timer?: TimerLabel;
  private progress?: ProgressBar;
  private toggles: Toggle[] = [];
  private list?: ScrollList;
  private open?: Button;
  private host?: PopupHost;
  private demo?: InfoPopup;
  private startedAt = 0;

  constructor() {
    super(SceneKey.UiGallery);
  }

  create(): void {
    const config = getGameConfig(this);
    const theme = this.theme;
    this.background = new BackgroundView(this, config.display.background);
    this.tabs = new Tabs(this, theme, {
      id: 'tab',
      labels: pages.map((page) => t(`gallery.${page}`)),
      onSelect: (index) => {
        this.showPage(pages[index] ?? 'buttons');
      },
    });
    const none = (): void => undefined;
    this.buttons = [
      new Button(this, theme, {
        id: 'galleryPrimary',
        style: 'primary',
        label: t('gallery.primary'),
        onPress: none,
      }),
      new Button(this, theme, {
        id: 'gallerySecondary',
        style: 'secondary',
        label: t('gallery.secondary'),
        onPress: none,
      }),
      new Button(this, theme, {
        id: 'galleryDisabled',
        style: 'primary',
        label: t('gallery.disabled'),
        onPress: none,
      }),
      new Button(this, theme, {
        id: 'galleryIcon',
        style: 'secondary',
        label: t('gallery.withIcon'),
        icon: 'shop',
        onPress: none,
      }),
    ];
    this.buttons[2]?.setEnabled(false);
    this.icons = iconRow.map(
      (icon) => new Button(this, theme, { id: `icon-${icon}`, style: 'icon', icon, onPress: none }),
    );
    this.badge = new Badge(this, theme, 'gallery', '3');
    this.counters = [
      new Counter(this, theme, 'coins', 1250),
      new Counter(this, theme, 'lives', 5),
      new Counter(this, theme, 'stars', 42),
    ];
    this.timer = new TimerLabel(this, theme, 'galleryTimer');
    this.progress = new ProgressBar(this, theme, {
      id: 'galleryProgress',
      label: tf('gallery.progress', { done: 6, total: 10 }),
    });
    this.progress.setValue(0.6);
    this.toggles = Array.from(
      { length: toggleCount },
      (_, index) =>
        new Toggle(this, theme, {
          id: `galleryToggle${String(index + 1)}`,
          label: tf('gallery.toggle', { number: index + 1 }),
          on: index % 2 === 0,
          onChange: none,
        }),
    );
    this.list = new ScrollList(this, theme, {
      id: 'galleryList',
      rows: this.toggles,
      rowHeight: 48,
      gap: 4,
    });
    this.open = new Button(this, theme, {
      id: 'openPopup',
      style: 'primary',
      label: t('gallery.openPopup'),
      onPress: () => {
        this.openDemo();
      },
    });
    this.host = new PopupHost((shape) => this.popupFrameFor(shape));
    this.demo = new InfoPopup(this, theme, {
      id: 'galleryPopup',
      title: t('gallery.popupTitle'),
      text: t('gallery.popupText'),
      onOk: () => {
        this.host?.close();
      },
    });
    this.startedAt = this.time.now;
    this.startLayout();
    this.startKeys(
      () => this.focusTargets(),
      () => this.host?.current?.mainAction(),
    );
    this.showPage('buttons');
    setTestHook('gallery', {
      tabs: () => this.tabs?.centres ?? [],
      page: () => this.page,
      popup: () => this.host?.current?.info() ?? null,
      view: () => this.list?.view,
    });
    document.body.dataset.scene = SceneKey.UiGallery;
  }

  override update(time: number): void {
    // Counts down for people; in tests it shows a fixed time.
    const left = getUrlFlags(this).test ? fixedTimerMs : timerStartMs - (time - this.startedAt);
    this.timer?.setRemaining(left);
  }

  protected onLayout(spec: LayoutSpec): void {
    const place = this.place;
    this.background?.layout(spec);
    const tabs = spec.regions.tabs;
    if (tabs !== undefined) this.tabs?.layout(tabs, place);
    const body = spec.regions.body;
    if (body !== undefined) this.layoutPage(body);
    this.host?.relayout();
  }

  private showPage(page: Page): void {
    this.page = page;
    if (page !== 'popup') this.host?.close();
    const spec = this.layoutSpec;
    if (spec?.regions.body !== undefined) this.layoutPage(spec.regions.body);
    if (page === 'popup') this.openDemo();
  }

  private openDemo(): void {
    if (this.demo !== undefined && this.host?.current === undefined) this.host?.open(this.demo);
  }

  /** Stacks the page's components in rows that share the body's height. */
  private layoutPage(body: Rect): void {
    const place = this.place;
    const show = (page: Page): boolean => this.page === page;
    for (const button of this.buttons) button.setVisible(show('buttons'));
    for (const icon of this.icons) icon.setVisible(show('buttons'));
    this.badge?.setVisible(show('buttons'));
    for (const counter of this.counters) counter.setVisible(show('counters'));
    this.timer?.setVisible(show('counters'));
    this.progress?.setVisible(show('counters'));
    this.list?.setVisible(show('controls'));
    this.open?.setVisible(show('popup'));
    const rows = (count: number): Rect[] => {
      const h = Math.max(
        44,
        Math.min(rowMax * place.textScale, (body.h - (count - 1) * gap) / count),
      );
      // On short screens the gaps shrink so every row stays at least 44 px and inside the body.
      const space = count > 1 ? Math.max(0, Math.min(gap, (body.h - count * h) / (count - 1))) : 0;
      return Array.from({ length: count }, (_, i) =>
        rect(body.x, body.y + i * (h + space), body.w, h),
      );
    };
    if (this.page === 'buttons') {
      const slots = rows(this.buttons.length + 1);
      this.buttons.forEach((button, i) => {
        const slot = slots[i];
        if (slot !== undefined) button.layout(slot, place);
      });
      const last = slots[this.buttons.length];
      if (last !== undefined) this.layoutIcons(last);
    } else if (this.page === 'counters') {
      const slots = rows(this.counters.length + 2);
      this.counters.forEach((counter, i) => {
        const slot = slots[i];
        if (slot !== undefined)
          counter.layout(rect(slot.x, slot.y, Math.min(slot.w, 200), slot.h), place);
      });
      const timer = slots[this.counters.length];
      if (timer !== undefined) this.timer?.layout(timer, place);
      const progress = slots[this.counters.length + 1];
      if (progress !== undefined)
        this.progress?.layout(
          rect(progress.x, progress.y + progress.h / 4, progress.w, progress.h / 2),
          place,
        );
    } else if (this.page === 'controls') {
      this.list?.layout(body, place);
    } else {
      const [slot] = rows(1);
      if (slot !== undefined) this.open?.layout(slot, place);
    }
  }

  private layoutIcons(row: Rect): void {
    const n = this.icons.length;
    // Six 44 px buttons with 4 px gaps fit the narrowest content area (304 px).
    const size = Math.max(44, Math.min(row.h, (row.w - (n - 1) * iconGap) / n));
    this.icons.forEach((icon, i) => {
      icon.layout(
        rect(row.x + i * (size + iconGap), row.y + (row.h - size) / 2, size, size),
        this.place,
      );
    });
    const first = this.icons[0];
    if (first !== undefined) {
      const d = Math.max(22, size * 0.4);
      this.badge?.layout(first.rect.x + first.rect.w - d / 2, first.rect.y + d / 2, d, this.place);
    }
  }

  private focusTargets(): Focusable[] {
    if (this.host?.current !== undefined) return this.host.focusables();
    const page: Focusable[] =
      this.page === 'buttons'
        ? [...this.buttons, ...this.icons]
        : this.page === 'controls'
          ? (this.list?.focusables() ?? [])
          : this.page === 'popup' && this.open !== undefined
            ? [this.open]
            : [];
    return [...(this.tabs?.focusables ?? []), ...page];
  }
}
