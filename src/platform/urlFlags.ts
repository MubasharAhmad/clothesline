import { type Insets, parseInsets } from './insets';

// Debug and test switches read from the page address (RESPONSIVE.md section 8).
// Parsing is pure so it can be unit tested; the game reads location.search once at start.

export interface UrlFlags {
  /** `?scale=1|1.5|2|3`: forces the render scale. */
  scale?: number;
  /** `?demo=<name>`: opens a demo scene instead of Home (used by browser tests). */
  demo?: string;
  /** `?insets=t,r,b,l`: forces the safe area insets in CSS px. */
  insets?: Insets;
  /** `?test`: exposes the read-only test hooks on `window.__clothesline`. */
  test: boolean;
  /**
   * `?debounce=<ms>`: resize debounce for browser tests, honoured only with `?test`.
   * The CI browser draws in software, so each emulated resize takes longer than the
   * real 100 ms debounce; the burst test needs a longer wait to stay meaningful.
   */
  debounceMs?: number;
  /** `?debug=layout`: turns on a debug overlay. */
  debug?: string;
  /** `?lefthanded`: lays screens out mirrored until the settings screen exists (Phase 12). */
  leftHanded?: true;
  /** `?largetext`: turns on large text until the settings screen exists (Phase 12). */
  largeText?: true;
  /** `?level=<id>`: opens a level straight away (screenshot and play tests use it). */
  level?: string;
  /**
   * `?animspeed=<n>`: plays level animations n times faster, honoured only with `?test`.
   * CI's software renderer draws a 4K canvas so slowly that tests which only
   * need the end of a level would otherwise wait minutes for its animations.
   */
  animSpeed?: number;
  /** `?motion=full|reduced`: the motion setting until the settings screen exists (Phase 9). */
  motion?: 'full' | 'reduced';
  /** `?nointro`: skips first-time piece intros (screenshot tests that don't test the intro). */
  noIntro?: true;
  /** `?home`: opens Home even on a first launch, which otherwise goes straight to level 1 (PLAN 8.10). */
  home?: true;
  /** `?splash`: keeps the splash on screen after loading, honoured only with `?test` (its screenshot test). */
  holdSplash?: true;
}

const minForcedScale = 0.5;
const maxForcedScale = 4;
const maxDebounceMs = 5000;
const maxAnimSpeed = 1000;

function readScale(raw: string | null): number | undefined {
  if (raw === null) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < minForcedScale || value > maxForcedScale) return undefined;
  return value;
}

/** Reads the debug flags from a query string such as `?scale=2&demo=grid`. Bad values are ignored. */
export function parseUrlFlags(search: string): UrlFlags {
  const params = new URLSearchParams(search);
  const flags: UrlFlags = { test: params.has('test') };
  const scale = readScale(params.get('scale'));
  if (scale !== undefined) flags.scale = scale;
  const insets = params.get('insets');
  const parsedInsets = insets === null ? undefined : parseInsets(insets);
  if (parsedInsets !== undefined) flags.insets = parsedInsets;
  const demo = params.get('demo');
  if (demo !== null && /^[a-z-]+$/.test(demo)) flags.demo = demo;
  const debounce = Number(params.get('debounce') ?? Number.NaN);
  if (flags.test && Number.isInteger(debounce) && debounce >= 0 && debounce <= maxDebounceMs)
    flags.debounceMs = debounce;
  const debug = params.get('debug');
  if (debug !== null && /^[a-z-]+$/.test(debug)) flags.debug = debug;
  if (params.has('lefthanded')) flags.leftHanded = true;
  if (params.has('largetext')) flags.largeText = true;
  if (params.has('nointro')) flags.noIntro = true;
  if (params.has('home')) flags.home = true;
  if (flags.test && params.has('splash')) flags.holdSplash = true;
  const animSpeed = Number(params.get('animspeed') ?? Number.NaN);
  if (flags.test && Number.isFinite(animSpeed) && animSpeed >= 1 && animSpeed <= maxAnimSpeed)
    flags.animSpeed = animSpeed;
  const motion = params.get('motion');
  if (motion === 'full' || motion === 'reduced') flags.motion = motion;
  const level = params.get('level');
  if (level !== null && /^[a-z0-9-]+$/.test(level)) flags.level = level;
  return flags;
}
