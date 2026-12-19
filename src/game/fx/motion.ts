// The motion setting (PLAN step 4.9, FEATURES 20): "full" plays every effect;
// "reduced" turns off screen shake, flashes and swaying, and effects switch to
// a still version (a brief tint instead of a wobble, for example). Every effect
// asks `pick` which version to play, so the choice is made in one place and a
// log shows which path each effect took (browser tests read it).

export type MotionSetting = 'full' | 'reduced';

/** One effect that played, and which version. */
export interface FxRecord {
  fx: string;
  path: MotionSetting;
}

/** The log keeps the newest records only, so a long session can't grow it forever. */
const logLimit = 400;

export class Motion {
  private current: MotionSetting;
  private readonly records: FxRecord[] = [];
  private readonly listeners = new Set<(setting: MotionSetting) => void>();

  constructor(setting: MotionSetting = 'full') {
    this.current = setting;
  }

  get setting(): MotionSetting {
    return this.current;
  }

  get reduced(): boolean {
    return this.current === 'reduced';
  }

  /** Effects played so far, oldest first. */
  get log(): readonly FxRecord[] {
    return this.records;
  }

  /** Changes the setting; listeners hear about it (running loops such as sway stop at once). */
  set(setting: MotionSetting): void {
    if (setting === this.current) return;
    this.current = setting;
    for (const listener of this.listeners) listener(setting);
  }

  /** Calls `listener` on every change; returns a function that stops it. */
  onChange(listener: (setting: MotionSetting) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Runs the full or the reduced version of an effect for the current setting, and logs it. */
  pick<T>(fx: string, full: () => T, reduced: () => T): T {
    this.record(fx, this.current);
    return this.current === 'full' ? full() : reduced();
  }

  /** Logs an effect that is the same under both settings (a sound's visual cue, for example). */
  record(fx: string, path: MotionSetting = this.current): void {
    this.records.push({ fx, path });
    if (this.records.length > logLimit) this.records.splice(0, this.records.length - logLimit);
  }
}

/** Reads a setting from a page flag, falling back to the system's reduced-motion preference. */
export function motionSettingFrom(
  flag: MotionSetting | undefined,
  systemPrefersReduced: boolean,
): MotionSetting {
  return flag ?? (systemPrefersReduced ? 'reduced' : 'full');
}
