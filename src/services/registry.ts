import type { AudioService } from './audio/AudioService';
import { FakeAudioService } from './audio/FakeAudioService';

// The service registry (AGENTS.md rule 6): main.ts puts the web services here
// at start; game code asks for them and never imports an SDK directly. Before
// anything is registered (unit tests, tools), silent fakes answer.

export interface Services {
  audio: AudioService;
}

let current: Services = { audio: new FakeAudioService() };

export function setServices(services: Services): void {
  current = services;
}

export function getServices(): Services {
  return current;
}
