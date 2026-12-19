import {
  type AudioService,
  type PlayOptions,
  type PlayRecord,
  playLogLimit,
  type Volumes,
} from './AudioService';
import { type SoundKey, soundKeys, type SpriteEntry, type SpriteMap } from './sounds';

// Browser audio (PLAN step 4.7): one audio sprite holds every sound effect and
// is decoded once; each sound plays a slice of it. Sound effects and music go
// through their own volume, under a main volume that drops to 0 while the page
// is hidden. Mobile browsers keep audio locked until the player touches the
// page, so the first tap or key press unlocks it. Browser objects come in
// through `WebAudioDeps`, so unit tests can use fakes.

/** The parts of the Web Audio API this service uses. */
export interface GainLike {
  gain: { value: number };
  connect(target: unknown): unknown;
}

export interface SourceLike {
  buffer: unknown;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  playbackRate: { value: number };
  connect(target: unknown): unknown;
  start(when?: number, offset?: number, duration?: number): void;
  stop(): void;
}

export interface ContextLike {
  readonly state: string;
  readonly destination: unknown;
  createGain(): GainLike;
  createBufferSource(): SourceLike;
  createBuffer(channels: number, length: number, sampleRate: number): unknown;
  decodeAudioData(data: ArrayBuffer): Promise<unknown>;
  resume(): Promise<void>;
  suspend(): Promise<void>;
}

export interface PageLike {
  readonly visibilityState: string;
  addEventListener(type: string, listener: () => void, options?: { capture?: boolean }): void;
  removeEventListener(type: string, listener: () => void, options?: { capture?: boolean }): void;
}

export interface WebAudioDeps {
  createContext: () => ContextLike;
  fetchBytes: (url: string) => Promise<ArrayBuffer>;
  fetchJson: (url: string) => Promise<unknown>;
  page: PageLike;
}

/** Events that count as the player touching the page (unlock). */
const unlockEvents = ['pointerdown', 'touchend', 'mousedown', 'keydown'] as const;

function isEntry(value: unknown): value is SpriteEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Partial<SpriteEntry>;
  return (
    typeof entry.start === 'number' &&
    typeof entry.duration === 'number' &&
    entry.start >= 0 &&
    entry.duration > 0
  );
}

/** Checks a sprite map file; throws with the missing sound's name. */
export function parseSpriteMap(raw: unknown): SpriteMap {
  if (typeof raw !== 'object' || raw === null) throw new Error('Sprite map must be an object.');
  const { sampleRate, sounds } = raw as { sampleRate?: unknown; sounds?: unknown };
  if (typeof sampleRate !== 'number' || sampleRate <= 0)
    throw new Error('Sprite map needs a sampleRate.');
  if (typeof sounds !== 'object' || sounds === null) throw new Error('Sprite map needs sounds.');
  const table = sounds as Record<string, unknown>;
  const checked: Partial<Record<SoundKey, SpriteEntry>> = {};
  for (const key of soundKeys) {
    const entry = table[key];
    if (!isEntry(entry)) throw new Error(`Sprite map has no usable entry for "${key}".`);
    checked[key] = { start: entry.start, duration: entry.duration };
  }
  // Safe: every key in soundKeys was checked and set above.
  return { sampleRate, sounds: checked as Record<SoundKey, SpriteEntry> };
}

export class WebAudioService implements AudioService {
  private readonly deps: WebAudioDeps;
  private context: ContextLike | undefined;
  private main: GainLike | undefined;
  private sfx: GainLike | undefined;
  private musicBus: GainLike | undefined;
  private buffer: unknown;
  private map: SpriteMap | undefined;
  private music: SourceLike | undefined;
  private readonly log: PlayRecord[] = [];
  private isUnlocked = false;
  private isHidden: boolean;
  private current: Volumes;

  constructor(deps: WebAudioDeps, volumes: Volumes) {
    this.deps = deps;
    this.current = { ...volumes };
    this.isHidden = deps.page.visibilityState === 'hidden';
  }

  get ready(): boolean {
    return this.buffer !== undefined && this.map !== undefined;
  }

  get unlocked(): boolean {
    return this.isUnlocked;
  }

  get hidden(): boolean {
    return this.isHidden;
  }

  get volumes(): Volumes {
    return { ...this.current };
  }

  get played(): readonly PlayRecord[] {
    return this.log;
  }

  /** The audio context's state ("suspended", "running"), for tests. */
  get state(): string {
    return this.context?.state ?? 'none';
  }

  /** Starts listening for the first touch (unlock) and for the page being hidden. */
  start(): void {
    for (const type of unlockEvents) {
      this.deps.page.addEventListener(type, this.unlock, { capture: true });
    }
    this.deps.page.addEventListener('visibilitychange', this.onVisibility);
  }

  /** Loads and decodes the sprite. Failing to load leaves the game silent, never broken. */
  async load(spriteUrl: string, mapUrl: string): Promise<void> {
    const context = this.ensureContext();
    const [bytes, rawMap] = await Promise.all([
      this.deps.fetchBytes(spriteUrl),
      this.deps.fetchJson(mapUrl),
    ]);
    const map = parseSpriteMap(rawMap);
    this.buffer = await context.decodeAudioData(bytes);
    this.map = map;
  }

  /**
   * Unlocks audio; runs inside a touch or key press. Some browsers only allow
   * it in certain events (iOS Safari: touchend), so it keeps listening until
   * the audio context is running.
   */
  readonly unlock = (): void => {
    const context = this.ensureContext();
    if (!this.isUnlocked) {
      this.isUnlocked = true;
      // iOS Safari unlocks only once something plays inside the touch: a silent sample.
      const silent = context.createBufferSource();
      silent.buffer = context.createBuffer(1, 1, 22050);
      silent.connect(context.destination);
      silent.start(0);
    }
    if (this.isHidden) return;
    void context.resume().then(() => {
      if (context.state === 'running') this.stopUnlockListeners();
    });
  };

  private stopUnlockListeners(): void {
    for (const type of unlockEvents) {
      this.deps.page.removeEventListener(type, this.unlock, { capture: true });
    }
  }

  setVolumes(volumes: Volumes): void {
    this.current = { music: clamp(volumes.music), sfx: clamp(volumes.sfx) };
    if (this.sfx !== undefined) this.sfx.gain.value = this.current.sfx;
    if (this.musicBus !== undefined) this.musicBus.gain.value = this.current.music;
  }

  play(key: SoundKey, options?: PlayOptions): boolean {
    const entry = this.map?.sounds[key];
    const context = this.context;
    const bus = this.sfx;
    if (!this.isUnlocked || this.isHidden || entry === undefined || context === undefined)
      return false;
    if (bus === undefined || this.buffer === undefined) return false;
    const rate = options?.rate ?? 1;
    const source = context.createBufferSource();
    source.buffer = this.buffer;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.value = clamp(options?.volume ?? 1);
    source.connect(gain);
    gain.connect(bus);
    source.start(0, entry.start, entry.duration);
    this.log.push({ key, rate });
    if (this.log.length > playLogLimit) this.log.shift();
    return true;
  }

  playMusic(key: SoundKey): boolean {
    const entry = this.map?.sounds[key];
    const context = this.context;
    const bus = this.musicBus;
    if (entry === undefined || context === undefined || bus === undefined) return false;
    if (!this.isUnlocked || this.buffer === undefined) return false;
    this.stopMusic();
    const source = context.createBufferSource();
    source.buffer = this.buffer;
    source.loop = true;
    source.loopStart = entry.start;
    source.loopEnd = entry.start + entry.duration;
    source.connect(bus);
    source.start(0, entry.start);
    this.music = source;
    return true;
  }

  stopMusic(): void {
    this.music?.stop();
    this.music = undefined;
  }

  private ensureContext(): ContextLike {
    if (this.context !== undefined) return this.context;
    const context = this.deps.createContext();
    const main = context.createGain();
    const sfx = context.createGain();
    const music = context.createGain();
    main.connect(context.destination);
    sfx.connect(main);
    music.connect(main);
    main.gain.value = this.isHidden ? 0 : 1;
    sfx.gain.value = this.current.sfx;
    music.gain.value = this.current.music;
    this.context = context;
    this.main = main;
    this.sfx = sfx;
    this.musicBus = music;
    return context;
  }

  /** Hidden page: silent and suspended. Back: sound again, if unlocked. */
  private readonly onVisibility = (): void => {
    this.isHidden = this.deps.page.visibilityState === 'hidden';
    if (this.main !== undefined) this.main.gain.value = this.isHidden ? 0 : 1;
    const context = this.context;
    if (context === undefined) return;
    if (this.isHidden) void context.suspend();
    else if (this.isUnlocked) void context.resume();
  };
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}
