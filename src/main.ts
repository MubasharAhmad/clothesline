import './styles.css';
import { bootGame } from '@game/bootGame';

const parent = document.getElementById('game');
if (parent === null) {
  throw new Error('Missing #game container in index.html');
}
bootGame({ parent, search: window.location.search });
