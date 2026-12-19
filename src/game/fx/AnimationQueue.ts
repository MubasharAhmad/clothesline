import type { ArtConfig } from '@config/index';
import type { GameEvent, GameState } from '@core/index';
import type { Scene, Tweens } from 'phaser';
import {
  applyEvent,
  type BoardModel,
  diffModels,
  type LineCatalog,
  modelFromState,
} from '../model/boardModel';
import type { BoardView } from '../views/BoardView';
import { depth } from '../views/depths';
import { blowAway, flip, flyTo } from './tweens';

// Plays core events on screen in order (PLAN step 3.7). The core is always
// ahead: each tap's events wait here and are played one by one into the
// screen model, each with a short animation. Taps keep working while it plays;
// with a long backlog it speeds up. Once everything has played, the model is
// checked against the core state and any difference is fixed (and counted, so
// tests can see that none was needed).

type Animation = ReturnType<typeof config>;
function config(art: ArtConfig): ArtConfig['animation'] {
  return art.animation;
}

interface Entry {
  events: GameEvent[];
  after: GameState;
}

interface Running {
  tween: Tweens.Tween;
  finish: () => void;
}

export interface QueueOptions {
  scene: Scene;
  board: BoardView;
  art: ArtConfig;
  catalog: LineCatalog;
  /** The core state now, for the final check. */
  coreState: () => GameState;
  /** Called once a win or loss has played. */
  onResult: (event: GameEvent) => void;
  /** Plays everything this many times faster (tests only, `?animspeed=`). */
  speedFactor?: number;
}

export class AnimationQueue {
  private readonly options: QueueOptions;
  private readonly anim: Animation;
  private readonly entries: Entry[] = [];
  private readonly running = new Set<Running>();
  /** When the last item flying to each line slot lands (scene time, ms). */
  private readonly landAt = new Map<number, number>();
  private playing = false;
  private pending = 0;
  private fixCount = 0;

  constructor(options: QueueOptions) {
    this.options = options;
    this.anim = config(options.art);
  }

  /** Times the final check had to fix the screen (0 when every animation ended in the right place). */
  get fixes(): number {
    return this.fixCount;
  }

  /** True when nothing is waiting, playing or moving. */
  get idle(): boolean {
    return (
      !this.playing && this.pending === 0 && this.entries.length === 0 && this.running.size === 0
    );
  }

  /** Adds one action's events, with the core state right after it. */
  push(events: GameEvent[], after: GameState): void {
    if (events.length === 0) return;
    this.entries.push({ events, after });
    this.pump();
  }

  /** Ends every running animation at once in its final state (before a re-layout). */
  finishAll(): void {
    for (const entry of [...this.running]) {
      entry.tween.stop();
      entry.finish();
    }
  }

  private get model(): BoardModel {
    return this.options.board.model;
  }

  private get speed(): number {
    return this.entries.length >= this.anim.fastQueueLength ? this.anim.fastTimeScale : 1;
  }

  private ms(value: number): number {
    return value / (this.speed * (this.options.speedFactor ?? 1));
  }

  private later(ms: number, then: () => void): void {
    // Under a millisecond (or with a test speed-up) there is no point waiting a frame.
    if (ms < 1) {
      then();
      return;
    }
    this.pending += 1;
    this.options.scene.time.delayedCall(ms, () => {
      this.pending -= 1;
      then();
      this.checkSettled();
    });
  }

  /** Keeps a tween so a re-layout can end it; `finish` puts its final state in place. */
  private track(tween: Tweens.Tween, finish: () => void): void {
    let done = false;
    const entry: Running = {
      tween,
      finish: () => {
        if (done) return;
        done = true;
        this.running.delete(entry);
        finish();
        this.checkSettled();
      },
    };
    this.running.add(entry);
    tween.setCallback('onComplete', entry.finish);
  }

  private pump(): void {
    if (this.playing) return;
    const entry = this.entries.shift();
    if (entry === undefined) {
      this.checkSettled();
      return;
    }
    this.playing = true;
    this.playFrom(entry, 0);
  }

  private playFrom(entry: Entry, index: number): void {
    const event = entry.events[index];
    if (event === undefined) {
      this.playing = false;
      this.pump();
      return;
    }
    this.later(this.waitBefore(event), () => {
      const after = this.play(event, entry);
      this.later(after, () => {
        this.playFrom(entry, index + 1);
      });
    });
  }

  /** Time to wait before an event: a line dries only once its last item has landed. */
  private waitBefore(event: GameEvent): number {
    if (event.type !== 'lineDried') return 0;
    const landing = (this.landAt.get(event.slot) ?? 0) - this.options.scene.time.now;
    return Math.max(0, landing) + this.ms(this.anim.dryDelayMs);
  }

  /** Plays one event; returns the time to wait before the next. */
  private play(event: GameEvent, entry: Entry): number {
    const { board, catalog } = this.options;
    switch (event.type) {
      case 'itemMoved':
      case 'itemToBasket':
      case 'basketAutoMove': {
        const fromBasket = event.type === 'basketAutoMove';
        applyEvent(this.model, event, catalog);
        this.fly(event.itemId);
        if (event.type !== 'itemToBasket') {
          this.landAt.set(event.slot, this.options.scene.time.now + this.ms(this.anim.flyMs));
        }
        if (fromBasket) this.shiftBasket();
        this.redrawBasket();
        board.pile.refreshLooks(this.model, board.items);
        return this.ms(this.anim.staggerMs);
      }
      case 'lineDried':
        this.dry(event.slot);
        applyEvent(this.model, event, catalog);
        return this.ms(this.anim.dryMs);
      case 'lineArrived':
        applyEvent(this.model, event, catalog);
        this.arrive(event.slot);
        return this.ms(this.anim.arriveMs);
      case 'itemRevealed': {
        applyEvent(this.model, event, catalog);
        const view = board.items.get(event.itemId);
        if (view !== undefined) {
          const tween = flip(this.options.scene, view, this.ms(this.anim.revealMs), () => {
            board.pile.refreshLooks(this.model, board.items);
          });
          this.track(tween, () => {
            board.pile.refreshLooks(this.model, board.items);
            view.setSqueeze(1);
          });
        }
        return 0;
      }
      case 'basketWarning':
        this.redrawBasket();
        return 0;
      case 'levelWon':
      case 'levelLost':
        applyEvent(this.model, event, catalog);
        this.later(this.ms(this.anim.resultDelayMs), () => {
          this.options.onResult(event);
        });
        return 0;
      case 'moveUndone':
      case 'continued':
        board.setModel(modelFromState(entry.after));
        return 0;
      case 'itemBlocked':
        return 0;
    }
  }

  private fly(id: string): void {
    const { board, scene } = this.options;
    const view = board.items.get(id);
    const to = board.targetOf(id);
    if (view === undefined || to === undefined) return;
    view.setDepth(depth.flying);
    view.setVisible(true);
    this.track(flyTo(scene, view, to, this.ms(this.anim.flyMs)), () => {
      board.placeItem(id);
    });
  }

  private shiftBasket(): void {
    const { board, scene } = this.options;
    for (const id of this.model.basket) {
      const view = board.items.get(id);
      const to = board.targetOf(id);
      if (view === undefined || to === undefined) continue;
      this.track(flyTo(scene, view, to, this.ms(this.anim.shiftMs)), () => {
        board.placeItem(id);
      });
    }
  }

  private redrawBasket(): void {
    const geom = this.options.board.geom;
    if (geom !== undefined) this.options.board.basket.draw(this.model, geom);
  }

  /** Clothes blow away and the line slides off (FEATURES 4.2). Call before the model changes. */
  private dry(slot: number): void {
    const { board, scene } = this.options;
    const line = this.model.lines[slot];
    const rise = board.geom?.lines.h ?? 0;
    for (const id of line?.items ?? []) {
      const view = board.items.get(id);
      if (view === undefined) continue;
      view.setDepth(depth.flying);
      this.track(
        blowAway(scene, view, rise, this.ms(this.anim.dryMs), () => undefined),
        () => {
          board.placeItem(id);
        },
      );
    }
    this.slide(slot, 0, board.lines.slideDistance, this.anim.dryMs, () => {
      const geom = board.geom;
      if (geom !== undefined && this.model.lines[slot] === null) {
        board.lines.drawSlot(this.model, geom, slot);
      }
    });
  }

  /** The next line slides in from the side. Call after the model changes. */
  private arrive(slot: number): void {
    const { board } = this.options;
    const geom = board.geom;
    if (geom === undefined) return;
    for (const entry of [...this.running]) {
      if (board.lines.layers(slot).some((layer) => entry.tween.hasTarget(layer))) {
        entry.tween.stop();
        entry.finish();
      }
    }
    board.lines.drawSlot(this.model, geom, slot);
    board.lines.drawPreview(this.model, geom);
    this.slide(slot, board.lines.slideDistance, 0, this.anim.arriveMs, () => {
      board.lines.setOffset(slot, 0);
    });
  }

  private slide(slot: number, from: number, to: number, ms: number, finish: () => void): void {
    const { board, scene } = this.options;
    const layers = board.lines.layers(slot);
    board.lines.setOffset(slot, from);
    const tween = scene.tweens.add({
      targets: layers,
      x: to,
      duration: this.ms(ms),
      ease: 'Cubic.easeInOut',
    });
    this.track(tween, () => {
      board.lines.setOffset(slot, to);
      finish();
    });
  }

  /** When everything has played, checks the screen model against the core and fixes it if needed. */
  private checkSettled(): void {
    if (!this.idle) return;
    const truth = modelFromState(this.options.coreState());
    if (diffModels(this.model, truth).length === 0) return;
    this.fixCount += 1;
    this.options.board.setModel(truth);
  }
}
