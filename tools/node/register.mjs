// Loaded with `node --import ./tools/node/register.mjs`: installs hooks.mjs (D18).
import { register } from 'node:module';

register('./hooks.mjs', import.meta.url);
