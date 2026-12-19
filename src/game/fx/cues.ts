import type { SoundKey } from '@services/audio/sounds';

// Every sound has a visual cue (PLAN step 4.8, FEATURES 20 "sound not
// required"): the effect, by its name in the motion log, that plays with each
// sound. Tests check that whenever a sound plays, its visual cue played too.

export const soundCues: Record<SoundKey, string> = {
  // The peg snap and the basket thump go with the landing squash (or glow).
  snap: 'flight.land',
  thump: 'flight.land',
  // The whoosh goes with the arc flight itself.
  whoosh: 'flight.arc',
  // The chime and breeze go with the steam puffs, which play under both settings.
  dry: 'dry.puffs',
  warning: 'basket.warning',
  unfold: 'item.reveal',
  win: 'win.confetti',
  fail: 'fail.basket',
};
