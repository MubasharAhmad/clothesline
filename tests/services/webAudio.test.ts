import { FakeAudioService } from '@services/audio/FakeAudioService';
import { soundKeys } from '@services/audio/sounds';
import {
  type ContextLike,
  type GainLike,
  parseSpriteMap,
  type SourceLike,
  WebAudioService,
} from '@services/audio/WebAudioService';
import { getServices, setServices } from '@services/registry';
import { describe, expect, it } from 'vitest';

// Step 4.7: sounds play only after the first touch, never while the page is
// hidden, and on their own volume.

class FakeGain implements GainLike {
  gain = { value: 1 };
  connect(target: unknown): unknown {
    return target;
  }
}

class FakeSource implements SourceLike {
  buffer: unknown;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  playbackRate = { value: 1 };
  started: number[] | undefined;
  stopped = false;
  connect(target: unknown): unknown {
    return target;
  }
  start(when = 0, offset = 0, duration = 0): void {
    this.started = [when, offset, duration];
  }
  stop(): void {
    this.stopped = true;
  }
}

class FakeContext implements ContextLike {
  state = 'suspended';
  destination = {};
  gains: FakeGain[] = [];
  sources: FakeSource[] = [];
  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBuffer(): unknown {
    return { silent: true };
  }
  decodeAudioData(): Promise<unknown> {
    return Promise.resolve({ decoded: true });
  }
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
}

class FakePage {
  visibilityState = 'visible';
  private readonly listeners = new Map<string, Set<() => void>>();
  addEventListener(type: string, listener: () => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  fire(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
  }
  count(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

const map = {
  sampleRate: 22050,
  sounds: Object.fromEntries(soundKeys.map((key, index) => [key, { start: index, duration: 0.5 }])),
};

/** Lets resolved promises run. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function setup() {
  const context = new FakeContext();
  const page = new FakePage();
  const audio = new WebAudioService(
    {
      createContext: () => context,
      fetchBytes: () => Promise.resolve(new ArrayBuffer(8)),
      fetchJson: () => Promise.resolve(map),
      page,
    },
    { music: 0.6, sfx: 0.9 },
  );
  audio.start();
  await audio.load('sfx.wav', 'sfx.json');
  return { audio, context, page };
}

describe('web audio service', () => {
  it('stays silent until the first touch, then plays from the sprite', async () => {
    const { audio, context, page } = await setup();
    expect(audio.ready).toBe(true);
    expect(audio.play('snap')).toBe(false);
    expect(audio.played).toEqual([]);
    page.fire('pointerdown');
    expect(audio.unlocked).toBe(true);
    await settle();
    expect(context.state).toBe('running');
    // The unlock listeners are gone once used.
    expect(page.count('pointerdown')).toBe(0);
    expect(audio.play('dry', { rate: 1.12 })).toBe(true);
    const source = context.sources.at(-1);
    expect(source?.started).toEqual([0, 2, 0.5]);
    expect(source?.playbackRate.value).toBe(1.12);
    expect(audio.played).toEqual([{ key: 'dry', rate: 1.12 }]);
  });

  it('is silent while the page is hidden, and plays again when it comes back', async () => {
    const { audio, context, page } = await setup();
    page.fire('touchend');
    await settle();
    page.visibilityState = 'hidden';
    page.fire('visibilitychange');
    expect(audio.hidden).toBe(true);
    expect(context.state).toBe('suspended');
    // The main volume is the first gain made.
    expect(context.gains[0]?.gain.value).toBe(0);
    expect(audio.play('whoosh')).toBe(false);
    page.visibilityState = 'visible';
    page.fire('visibilitychange');
    await settle();
    expect(context.state).toBe('running');
    expect(context.gains[0]?.gain.value).toBe(1);
    expect(audio.play('whoosh')).toBe(true);
    expect(audio.played.map((entry) => entry.key)).toEqual(['whoosh']);
  });

  it('keeps listening when a touch did not get the audio running', async () => {
    const { audio, context, page } = await setup();
    context.resume = () => Promise.resolve();
    page.fire('pointerdown');
    await settle();
    expect(audio.unlocked).toBe(true);
    expect(page.count('touchend')).toBe(1);
    context.resume = () => {
      context.state = 'running';
      return Promise.resolve();
    };
    page.fire('touchend');
    await settle();
    expect(page.count('touchend')).toBe(0);
  });

  it('keeps music and sound effects on separate volumes', async () => {
    const { audio, context, page } = await setup();
    const [, sfx, music] = context.gains;
    expect(sfx?.gain.value).toBe(0.9);
    expect(music?.gain.value).toBe(0.6);
    audio.setVolumes({ music: 0.2, sfx: 2 });
    expect(audio.volumes).toEqual({ music: 0.2, sfx: 1 });
    expect(sfx?.gain.value).toBe(1);
    expect(music?.gain.value).toBe(0.2);
    expect(audio.playMusic('win')).toBe(false);
    page.fire('keydown');
    expect(audio.playMusic('win')).toBe(true);
    const loop = context.sources.at(-1);
    expect(loop?.loop).toBe(true);
    expect([loop?.loopStart, loop?.loopEnd]).toEqual([6, 6.5]);
    audio.stopMusic();
    expect(loop?.stopped).toBe(true);
  });

  it('rejects a sprite map with a missing sound', () => {
    const broken = { sampleRate: 22050, sounds: { ...map.sounds, warning: undefined } };
    expect(() => parseSpriteMap(broken)).toThrow('Sprite map has no usable entry for "warning".');
    expect(() => parseSpriteMap(null)).toThrow('Sprite map must be an object.');
  });
});

describe('service registry and fake', () => {
  it('answers with a silent fake until services are set', () => {
    const fake = new FakeAudioService();
    setServices({ ...getServices(), audio: fake });
    expect(getServices().audio.play('snap', { rate: 1.06 })).toBe(true);
    expect(fake.played).toEqual([{ key: 'snap', rate: 1.06 }]);
    fake.hidden = true;
    expect(fake.play('snap')).toBe(false);
  });
});
