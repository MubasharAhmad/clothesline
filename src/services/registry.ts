import type { AudioService } from './audio/AudioService';
import { FakeAudioService } from './audio/FakeAudioService';
import { MemorySaveService } from './save/MemorySaveService';
import type { SaveService } from './save/SaveService';

// The service registry (AGENTS.md rule 6): main.ts puts the web services here
// at start; game code asks for them and never imports an SDK directly. Before
// anything is registered (unit tests, tools), silent fakes answer.

export interface Services {
  audio: AudioService;
  save: SaveService;
}

let current: Services = { audio: new FakeAudioService(), save: new MemorySaveService() };

export function setServices(services: Services): void {
  current = services;
}

export function getServices(): Services {
  return current;
}
