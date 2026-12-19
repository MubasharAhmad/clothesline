import type { SoundKey } from './sounds';

// The audio service (PLAN step 4.7, AGENTS.md rule 6): game code plays sounds
// through this interface and never touches the Web Audio API or a native SDK
// directly. Implementations: WebAudioService (browsers), FakeAudioService
// (tests), and a native one for the mobile app later (Phase 20).

export interface Volumes {
  /** 0 to 1. */
  music: number;
  /** 0 to 1. */
  sfx: number;
}

export interface PlayOptions {
  /** Playback speed and pitch (1 = as recorded); the peg snap rises with each peg. */
  rate?: number;
  /** 0 to 1, on top of the sound volume. */
  volume?: number;
}

/** One sound that started, for tests. */
export interface PlayRecord {
  key: SoundKey;
  rate: number;
}

export interface AudioService {
  /** True once the sounds are loaded. */
  readonly ready: boolean;
  /** True after the first tap or key press (mobile browsers stay silent until then). */
  readonly unlocked: boolean;
  /** True while the page is hidden; nothing plays then. */
  readonly hidden: boolean;
  readonly volumes: Volumes;
  setVolumes(volumes: Volumes): void;
  /** Plays a sound effect; returns false when it can't play now (locked, hidden or loading). */
  play(key: SoundKey, options?: PlayOptions): boolean;
  /** Loops a music track on the music volume (tracks arrive with the final audio, Phase 15). */
  playMusic(key: SoundKey): boolean;
  stopMusic(): void;
  /** Sounds that started, oldest first (the newest few hundred). */
  readonly played: readonly PlayRecord[];
}

/** The log keeps the newest records only. */
export const playLogLimit = 300;
