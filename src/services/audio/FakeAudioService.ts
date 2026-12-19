import {
  type AudioService,
  type PlayOptions,
  type PlayRecord,
  playLogLimit,
  type Volumes,
} from './AudioService';
import type { SoundKey } from './sounds';

/** A silent audio service for unit tests: it records what would have played. */
export class FakeAudioService implements AudioService {
  ready = true;
  unlocked = true;
  hidden = false;
  volumes: Volumes = { music: 1, sfx: 1 };
  music: SoundKey | undefined;
  private readonly log: PlayRecord[] = [];

  get played(): readonly PlayRecord[] {
    return this.log;
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = { ...volumes };
  }

  play(key: SoundKey, options?: PlayOptions): boolean {
    if (!this.ready || !this.unlocked || this.hidden) return false;
    this.log.push({ key, rate: options?.rate ?? 1 });
    if (this.log.length > playLogLimit) this.log.shift();
    return true;
  }

  playMusic(key: SoundKey): boolean {
    this.music = key;
    return true;
  }

  stopMusic(): void {
    this.music = undefined;
  }
}
