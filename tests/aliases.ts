// Compile-time check that every path alias resolves (PLAN step 0.2).
// `npm run build` runs tsc over this file; a broken alias fails the build.
import * as config from '@config/index';
import * as core from '@core/index';
import * as game from '@game/index';
import * as i18n from '@i18n/index';
import * as layout from '@layout/index';
import * as meta from '@meta/index';
import * as platform from '@platform/index';
import * as services from '@services/index';
import * as ui from '@ui/index';

export const aliasModules = { config, core, game, i18n, layout, meta, platform, services, ui };
