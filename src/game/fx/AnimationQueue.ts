import type { ArtConfig, LayoutConfig } from '@config/index';
import { t } from '@i18n/index';
import type { Rect } from '@layout/index';
import type { GameEvent, GameState } from '@core/index';
import type { Scene, Tweens } from 'phaser';
import {
  applyEvent,
  type BoardModel,
  diffModels,
  type LineCatalog,
  modelFromState,
  pegOf,
} from '../model/boardModel';
import { Random } from '@core/random';
import type { AudioConfig } from '@config/index';
import type { SoundKey } from '@services/audio/sounds';
import { getServices } from '@services/registry';
import { hex } from '../assets/palette';
import { lineSlot } from '../model/placement';
import type { BoardView } from '../views/BoardView';
import { depth } from '../views/depths';
import { ComboFx } from './comboFx';
import { flyArc, land } from './flight';
import { type DryLook, flutterAway, type FxPiece, glint, LineSway, puffs } from './lineFx';
import type { Motion } from './motion';
import { reveal } from './itemFx';
import { flyTo } from './tweens';

// Plays core events on screen in order (PLAN step 3.7). The core is always
// ahead: each tap's events wait here and are played one by one into the
// screen model, each with a short animation. Taps keep working while it plays;
// with a long backlog it speeds up. Once everything has played, the model is
// checked against the core state and any difference is fixed (and counted, so
// tests can see that none was needed).

type Animation = ArtConfig['animation'];
type Fx = ArtConfig['fx'];

/** When a flight was made and first moved, as game frame numbers (step 4.1 timing check). */
export interface FlightTiming {
  created: number;
  firstFrame?: number;
}

/** Flights kept for the timing check. */
const flightLogLimit = 40;
const effectSeed = 7;

interface Entry {
  events: GameEvent[];
  after: GameState;
  /** Lines dried so far by this action (for "Double dry!"). */
  dried: number;
}

/** Screen facts the payoff effects need, read when they play. */
export interface ScreenInfo {
  viewport: Rect;
  lines: Rect;
  textScale: number;
  renderScale: number;
}

interface Running {
  tween: Tweens.Tween;
  /** Puts the final state in place; `completed` is false when a re-layout ended it early. */
  finish: (completed: boolean) => void;
}

export interface QueueOptions {
  scene: Scene;
  board: BoardView;
  art: ArtConfig;
  catalog: LineCatalog;
  motion: Motion;
  /** The screen now, or undefined before the first layout. */
  screen: () => ScreenInfo | undefined;
  textSizes: LayoutConfig['text'];
  audio: AudioConfig;
  /** The core state now, for the final check. */
  coreState: () => GameState;
  /** Called once a win or loss has played. */
  onResult: (event: GameEvent) => void;
  /** Starts the win effects (confetti, coins) as the win plays; `ms` scales a duration like the queue's own. */
  onWin: (ms: (value: number) => number) => FxPiece[];
  /** Plays everything this many times faster (tests only, `?animspeed=`). */
  speedFactor?: number;
}

export class AnimationQueue {
  private readonly options: QueueOptions;
  private readonly anim: Animation;
  private readonly fx: Fx;
  private readonly flightLog: FlightTiming[] = [];
  /** Hung clothes swing gently (step 4.2). */
  readonly sway: LineSway;
  /** Screen glow and "Double dry!" (step 4.5). */
  readonly combo: ComboFx;
  /** Jitter for effects such as puffs, seeded so runs look the same. */
  private readonly random = new Random(effectSeed);
  private readonly entries: Entry[] = [];
  private readonly running = new Set<Running>();
  /** When the last item flying to each line slot lands (scene time, ms). */
  private readonly landAt = new Map<number, number>();
  private playing = false;
  private warned = false;
  private pending = 0;
  private fixCount = 0;

  constructor(options: QueueOptions) {
    this.options = options;
    this.anim = options.art.animation;
    this.fx = options.art.fx;
    this.sway = new LineSway(options.board.items, options.motion, {
      angle: this.fx.swayAngle,
      periodMs: this.fx.swayPeriodMs,
    });
    this.combo = new ComboFx(
      options.scene,
      options.motion,
      {
        glowColour: hex(this.fx.glowColour),
        glowAlpha: this.fx.glowAlpha,
        textColour: this.fx.comboColour,
        textSize: this.fx.comboSize,
        textPop: this.fx.comboPop,
      },
      options.textSizes,
      depth.effects,
    );
  }

  /** Called every frame with the scene clock. */
  update(timeMs: number): void {
    this.sway.update(timeMs);
  }

  /** Stops loops and listeners when the scene ends. */
  destroy(): void {
    this.sway.destroy();
    this.combo.destroy();
  }

  /** Recent flights, newest last. */
  get flights(): readonly FlightTiming[] {
    return this.flightLog;
  }

  private get frame(): number {
    return this.options.scene.game.loop.frame;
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
    this.entries.push({ events, after, dried: 0 });
    this.pump();
  }

  /** Ends every running animation at once in its final state (before a re-layout). */
  finishAll(): void {
    for (const entry of [...this.running]) {
      entry.tween.stop();
      entry.finish(false);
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

  /**
   * Keeps a tween so a re-layout can end it; `finish` puts its final state in
   * place, and hears whether the tween ran to its end.
   */
  private track(tween: Tweens.Tween, finish: (completed: boolean) => void): void {
    let done = false;
    const entry: Running = {
      tween,
      finish: (completed) => {
        if (done) return;
        done = true;
        this.running.delete(entry);
        finish(completed);
        this.checkSettled();
      },
    };
    this.running.add(entry);
    tween.setCallback('onComplete', () => {
      entry.finish(true);
    });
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

  /**
   * Time to wait before an event: a line dries only once its last item has
   * landed, after a small hit pause (step 4.5).
   */
  private waitBefore(event: GameEvent): number {
    if (event.type !== 'lineDried') return 0;
    const landing = (this.landAt.get(event.slot) ?? 0) - this.options.scene.time.now;
    return Math.max(0, landing) + this.ms(this.anim.dryDelayMs + this.fx.hitPauseMs);
  }

  /** Plays one event; returns the time to wait before the next. */
  private play(event: GameEvent, entry: Entry): number {
    const { board, catalog } = this.options;
    switch (event.type) {
      case 'itemMoved':
      case 'itemToBasket':
      case 'basketAutoMove': {
        const fromBasket = event.type === 'basketAutoMove';
        const fromRack = this.model.places.get(event.itemId)?.at === 'rack';
        applyEvent(this.model, event, catalog);
        this.fly(event.itemId);
        if (fromRack) this.shiftRack();
        if (event.type !== 'itemToBasket') {
          this.landAt.set(event.slot, this.options.scene.time.now + this.ms(this.anim.flyMs));
        }
        if (fromBasket) this.shiftBasket();
        this.redrawBasket();
        board.pile.refreshLooks(this.model, board.items);
        return this.ms(this.anim.staggerMs);
      }
      case 'lineDried':
        entry.dried += 1;
        this.payoff(entry.dried);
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
          this.sound('unfold');
          const tween = reveal(
            this.options.scene,
            view,
            {
              duration: this.ms(this.anim.revealMs),
              pop: this.fx.revealPop,
              glow: this.fx.revealGlow,
            },
            this.options.motion,
            () => {
              board.pile.refreshLooks(this.model, board.items);
            },
          );
          this.track(tween, () => {
            board.pile.refreshLooks(this.model, board.items);
            view.resetEffects();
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
        if (event.type === 'levelWon') {
          for (const piece of this.options.onWin((value) => this.ms(value))) {
            this.track(piece.tween, piece.finish);
          }
          this.sound('win');
        } else {
          const fail = board.basket.fail(this.ms(this.fx.failMs));
          this.track(fail.tween, fail.finish);
          this.sound('fail');
        }
        this.later(this.ms(this.anim.resultDelayMs), () => {
          this.options.onResult(event);
        });
        return 0;
      case 'itemToTub':
      case 'basketToTub':
        applyEvent(this.model, event, catalog);
        this.fly(event.itemId);
        if (event.type === 'basketToTub') this.shiftBasket();
        this.redrawBasket();
        this.redrawTub();
        board.pile.refreshLooks(this.model, board.items);
        return this.ms(this.anim.staggerMs);
      case 'itemWashing':
        applyEvent(this.model, event, catalog);
        this.redrawTub();
        return 0;
      case 'itemCleaned':
        applyEvent(this.model, event, catalog);
        this.clean(event.itemId);
        this.redrawTub();
        return this.ms(this.options.art.pieces.washMs);
      case 'birdFlew': {
        const line = this.model.lines[event.slot];
        const geom = board.geom;
        applyEvent(this.model, event, catalog);
        if (geom !== undefined && line !== null && line !== undefined) {
          const piece = board.lines.flyAway(
            geom,
            event.slot,
            line.pegs,
            this.ms(this.options.art.pieces.birdFlyMs),
            this.options.motion,
          );
          if (piece !== undefined) this.track(piece.tween, piece.finish);
        }
        return this.ms(this.anim.staggerMs);
      }
      case 'catWoke': {
        applyEvent(this.model, event, catalog);
        const piece = board.cats.wake(
          event.cat,
          this.ms(this.options.art.pieces.catWakeMs),
          this.options.motion,
        );
        if (piece !== undefined) this.track(piece.tween, piece.finish);
        board.pile.refreshLooks(this.model, board.items);
        return this.ms(this.anim.staggerMs);
      }
      case 'frostEased':
      case 'lineThawed': {
        applyEvent(this.model, event, catalog);
        const geom = board.geom;
        if (geom === undefined) return 0;
        board.lines.drawFrostOf(this.model, geom, event.slot);
        if (event.type === 'frostEased') return 0;
        this.thawGlint(event.slot);
        return this.ms(this.options.art.pieces.thawMs);
      }
      case 'windTick':
        applyEvent(this.model, event, catalog);
        this.redrawWind();
        return 0;
      case 'windGust':
        this.blowSwap(event.a, event.b, () => {
          applyEvent(this.model, event, catalog);
        });
        return this.ms(this.options.art.pieces.gustMs);
      case 'hamperDropped':
        applyEvent(this.model, event, catalog);
        this.dropFromHamper(event.itemId);
        return this.ms(this.options.art.pieces.hamperDropMs);
      case 'moveUndone':
      case 'continued':
        board.setModel(modelFromState(entry.after));
        this.sway.sync(this.hangingIds());
        return 0;
      case 'itemBlocked':
        return 0;
    }
  }

  /** An item pops out of the mystery hamper onto its top (a fade under reduced motion). */
  private dropFromHamper(id: string): void {
    const { board, scene } = this.options;
    const geom = board.geom;
    if (geom !== undefined) board.hamper.draw(this.model, geom);
    board.placeItem(id);
    const view = board.items.get(id);
    if (view?.visible !== true) return;
    const tween = reveal(
      scene,
      view,
      {
        duration: this.ms(this.options.art.pieces.hamperDropMs),
        pop: this.fx.revealPop,
        glow: this.fx.revealGlow,
      },
      this.options.motion,
      () => undefined,
    );
    this.track(tween, () => {
      view.resetEffects();
      board.placeItem(id);
    });
  }

  private fly(id: string): void {
    const { board, scene } = this.options;
    const view = board.items.get(id);
    const to = board.targetOf(id);
    if (view === undefined || to === undefined) return;
    view.setDepth(depth.flying);
    view.setVisible(true);
    this.options.motion.record('flight.arc');
    this.sound('whoosh', { volume: this.options.audio.whooshVolume });
    const timing: FlightTiming = { created: this.frame };
    this.flightLog.push(timing);
    if (this.flightLog.length > flightLogLimit) this.flightLog.shift();
    const tween = flyArc(scene, view, to, {
      duration: this.ms(this.anim.flyMs),
      arc: this.fx,
      onFirstFrame: () => {
        timing.firstFrame = this.frame;
      },
    });
    this.track(tween, (completed) => {
      board.placeItem(id);
      // A flight ended early by a re-layout snaps into place without a landing.
      if (completed) this.landing(id);
      if (this.model.places.get(id)?.at === 'line') this.sway.add(id);
    });
  }

  /** A line dried: the screen glows, and a second dry from the same tap shows the combo text. */
  private payoff(dried: number): void {
    const screen = this.options.screen();
    if (screen === undefined) return;
    const shine = this.combo.glow(screen.viewport, this.ms(this.fx.glowMs));
    if (shine !== undefined) this.track(shine.tween, shine.finish);
    if (dried < 2) return;
    const label = dried === 2 ? t('combo.double') : t('combo.triple');
    const piece = this.combo.combo(
      label,
      { box: screen.lines, textScale: screen.textScale, renderScale: screen.renderScale },
      this.ms(this.fx.comboMs),
    );
    this.track(piece.tween, piece.finish);
  }

  /** Items hanging on a line in the screen model. */
  private hangingIds(): string[] {
    return [...this.model.places].filter(([, place]) => place.at === 'line').map(([id]) => id);
  }

  /**
   * The landing squash (or brief glow) once an item reaches its peg or slot,
   * with the peg snap (higher for each peg filled on that line) or the basket thump.
   */
  private landing(id: string): void {
    const view = this.options.board.items.get(id);
    if (view === undefined) return;
    const place = this.model.places.get(id);
    if (place?.at === 'line') {
      const rate = 1 + pegOf(this.model, id) * this.options.audio.pegPitchStep;
      this.sound('snap', { rate });
    } else if (place?.at === 'basket' || place?.at === 'tub') {
      this.sound('thump', { volume: this.options.audio.basketVolume });
    }
    const tween = land(
      this.options.scene,
      view,
      { duration: this.ms(this.fx.landMs), squash: this.fx.landSquash, glow: this.fx.landGlow },
      this.options.motion,
    );
    this.track(tween, () => {
      view.resetEffects();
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

  /** A frozen line thaws: a sun glint runs along its rope. */
  private thawGlint(slot: number): void {
    const { board, scene, motion } = this.options;
    const line = this.model.lines[slot];
    const geom = board.geom;
    if (geom === undefined || line === null || line === undefined) return;
    const g = lineSlot(geom, slot, line.pegs);
    const shine = glint(
      scene,
      {
        startX: g.startX,
        endX: g.endX,
        ropeY: g.ropeY,
        itemSize: g.itemSize,
        glintColour: hex(this.fx.glintColour),
        rise: geom.lines.h,
        depth: depth.effects,
      },
      this.ms(this.options.art.pieces.thawMs),
      motion,
    );
    if (shine !== undefined) this.track(shine.tween, shine.finish);
  }

  private redrawWind(): void {
    const geom = this.options.board.geom;
    if (geom !== undefined) this.options.board.wind.draw(this.model, geom);
  }

  /**
   * A wind gust: the lines in two slots trade places. `swap` changes the model; each slot is
   * redrawn in its new place and slides there from the old one, with its clothes.
   */
  private blowSwap(a: number, b: number, swap: () => void): void {
    const { board, scene, motion } = this.options;
    const geom = board.geom;
    swap();
    this.redrawWind();
    if (geom === undefined) return;
    const duration = this.ms(this.options.art.pieces.gustMs);
    const gust = board.wind.gust(geom.lines, duration, motion);
    this.track(gust.tween, gust.finish);
    const rowY = (slot: number): number => lineSlot(geom, slot, 1).row.y;
    for (const [slot, from] of [
      [a, b],
      [b, a],
    ] as const) {
      board.lines.drawSlot(this.model, geom, slot);
      board.lines.setOffsetY(slot, rowY(from) - rowY(slot));
      const tween = scene.tweens.add({
        targets: board.lines.layers(slot),
        y: 0,
        duration,
        ease: 'Cubic.easeInOut',
      });
      this.track(tween, () => {
        board.lines.setOffsetY(slot, 0);
      });
    }
    for (const [id, place] of this.model.places) {
      if (place.at !== 'line' || (place.slot !== a && place.slot !== b)) continue;
      const view = board.items.get(id);
      const to = board.targetOf(id);
      if (view === undefined || to === undefined) continue;
      this.track(flyTo(scene, view, to, duration), () => {
        board.placeItem(id);
      });
    }
  }

  /** The items left on the clothes rack slide down one place. */
  private shiftRack(): void {
    const { board, scene } = this.options;
    for (const id of this.model.rack) {
      const view = board.items.get(id);
      const to = board.targetOf(id);
      if (view === undefined || to === undefined) continue;
      this.track(flyTo(scene, view, to, this.ms(this.anim.shiftMs)), () => {
        board.placeItem(id);
      });
    }
  }

  /** Redraws the basket; the warning sound plays as the warning starts (FEATURES 18.2). */
  private redrawBasket(): void {
    const geom = this.options.board.geom;
    if (geom !== undefined) this.options.board.basket.draw(this.model, geom);
    if (this.model.warning && !this.warned) this.sound('warning');
    this.warned = this.model.warning;
  }

  private redrawTub(): void {
    const geom = this.options.board.geom;
    if (geom !== undefined) this.options.board.tub.draw(this.model, geom);
  }

  /** A washed item loses its mud with a bright flash of clean (a steady glow under reduced motion). */
  private clean(id: string): void {
    const view = this.options.board.items.get(id);
    if (view === undefined) return;
    view.setLook({ ...view.currentLook, muddy: false });
    const glow = { t: 1 };
    const duration = this.ms(this.options.art.pieces.washMs);
    const tween = this.options.motion.pick(
      'wash.clean',
      () =>
        this.options.scene.tweens.add({
          targets: glow,
          t: 0,
          duration,
          ease: 'Quad.easeOut',
          onUpdate: () => {
            view.setGlow(glow.t * this.fx.revealGlow);
          },
        }),
      () => {
        view.setGlow(this.fx.revealGlow * 0.5);
        return this.options.scene.tweens.add({ targets: glow, t: 0, duration });
      },
    );
    this.track(tween, () => {
      view.setGlow(0);
    });
  }

  /** Plays a sound effect; its visual cue plays with it (see cues.ts). */
  private sound(key: SoundKey, options?: { rate?: number; volume?: number }): void {
    getServices().audio.play(key, options);
  }

  /**
   * A full line dries (FEATURES 4.2 and 17.3, step 4.2): a sun glint runs along
   * the rope, steam puffs rise, then the clothes flutter off and the line rolls
   * away. Call before the model changes.
   */
  private dry(slot: number): void {
    const { board, scene, motion } = this.options;
    const line = this.model.lines[slot];
    const geom = board.geom;
    if (geom === undefined || line === null || line === undefined) return;
    const g = lineSlot(geom, slot, line.pegs);
    const look: DryLook = {
      startX: g.startX,
      endX: g.endX,
      ropeY: g.ropeY,
      itemSize: g.itemSize,
      glintColour: hex(this.fx.glintColour),
      rise: geom.lines.h,
      depth: depth.effects,
    };
    const dryMs = this.ms(this.anim.dryMs);
    this.sound('dry');
    const shine = glint(scene, look, dryMs * this.fx.glintShare, motion);
    if (shine !== undefined) this.track(shine.tween, shine.finish);
    const points: { x: number; y: number }[] = [];
    line.items.forEach((id, index) => {
      const view = board.items.get(id);
      if (view === undefined) return;
      this.sway.remove(id);
      const r = view.rect;
      points.push({ x: r.x + r.w / 2, y: r.y + r.h * 0.8 });
      view.setDepth(depth.flying);
      const tween = flutterAway(
        scene,
        view,
        look,
        {
          duration: dryMs * (1 - this.fx.flutterDelayShare),
          delay: dryMs * this.fx.flutterDelayShare,
          index,
        },
        motion,
      );
      this.track(tween, () => {
        board.placeItem(id);
      });
    });
    const steam = puffs(scene, points, look, dryMs, motion, this.random);
    this.track(steam.tween, steam.finish);
    this.slide(
      slot,
      0,
      board.lines.slideDistance,
      this.anim.dryMs * (1 - this.fx.rollDelayShare),
      () => {
        const now = board.geom;
        if (now !== undefined && this.model.lines[slot] === null) {
          board.lines.drawSlot(this.model, now, slot);
        }
      },
      dryMs * this.fx.rollDelayShare,
    );
  }

  /** The next line slides in from the side. Call after the model changes. */
  private arrive(slot: number): void {
    const { board } = this.options;
    const geom = board.geom;
    if (geom === undefined) return;
    for (const entry of [...this.running]) {
      if (board.lines.layers(slot).some((layer) => entry.tween.hasTarget(layer))) {
        entry.tween.stop();
        entry.finish(false);
      }
    }
    board.lines.drawSlot(this.model, geom, slot);
    board.lines.drawPreview(this.model, geom);
    this.slide(slot, board.lines.slideDistance, 0, this.anim.arriveMs, () => {
      board.lines.setOffset(slot, 0);
    });
  }

  private slide(
    slot: number,
    from: number,
    to: number,
    ms: number,
    finish: () => void,
    delay = 0,
  ): void {
    const { board, scene } = this.options;
    const layers = board.lines.layers(slot);
    board.lines.setOffset(slot, from);
    const tween = scene.tweens.add({
      targets: layers,
      x: to,
      duration: this.ms(ms),
      delay,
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
    this.sway.sync(this.hangingIds());
  }
}
