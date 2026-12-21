// UI gallery page (PLAN 8.1): the real game, opened on the gallery scene that shows every UI kit
// component. Page flags (?test, ?insets=, ?largetext, ?lefthanded, ?debug=layout) work as on the
// game page.
import '../../src/styles.css';
import { bootGame } from '@game/bootGame';

const parent = document.getElementById('game');
if (parent === null) throw new Error('UI gallery page is missing #game');
const params = new URLSearchParams(window.location.search);
params.set('demo', 'ui');
bootGame({ parent, search: `?${params.toString()}`, assetBase: '../../', save: false });
