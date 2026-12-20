import type { StringKey } from '@i18n/index';
import type { Scene } from 'phaser';
import { SceneKey } from '../scenes/sceneKeys';
import { PopupQueue } from './PopupQueue';

// Moves between screens (PLAN 8.2): starts the next screen's scene, remembers where Back goes, and
// holds the popups that wait for the player to come home (daily reward and event news in later
// phases), which Home shows one at a time.

/** A popup that waits for the home screen. */
export interface HomeNotice {
  id: string;
  priority?: number;
  title: StringKey;
  text: StringKey;
}

interface Visit {
  key: string;
  data: object | undefined;
}

export class ScreenManager {
  /** Held while the player is away from Home; Home releases it. */
  readonly homeQueue = new PopupQueue<HomeNotice>({ held: true });
  private readonly history: Visit[] = [];

  /** Opens another screen; `remember` keeps this one for Back (settings, shop). */
  goTo(from: Scene, key: SceneKey, data?: object, remember = false): void {
    if (remember) this.history.push({ key: from.sys.settings.key, data: from.sys.settings.data });
    else this.history.length = 0;
    from.scene.start(key, data);
  }

  /** Goes back to the screen that opened this one, or Home. */
  back(from: Scene): void {
    const visit = this.history.pop();
    from.scene.start(visit?.key ?? SceneKey.Home, visit?.data);
  }

  /** Queues a popup for the next time the player is on Home. */
  queueForHome(notice: HomeNotice): void {
    this.homeQueue.request(notice);
  }
}
