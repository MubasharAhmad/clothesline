// Level preview page (PLAN 5.7, FEATURES 25.3): plays any level JSON in the real game, with a
// debug panel to reveal face-down items, step back, auto-solve, read the metrics and switch
// between the screen sizes of the device matrix. Opens with ?level=<id> or a file picked here.
import '../../src/styles.css';
import './preview.css';
import { loadConfig } from '@config/index';
import {
  computeMetrics,
  type GameRules,
  type LevelData,
  type LevelMetrics,
  loadLevel,
  solveState,
} from '@core/index';
import { bootGame } from '@game/bootGame';
import { firstLevelId, getLevel, levelIds } from '@game/levels';
import type { LevelScene, LevelSceneData } from '@game/scenes/LevelScene';
import { SceneKey } from '@game/scenes/sceneKeys';
import { deviceMatrix } from '../../e2e/devices.ts';

/** Time between auto-solve taps. */
const autoTapMs = 300;

function element<T extends HTMLElement>(id: string, kind: abstract new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof kind)) throw new Error(`preview page is missing #${id}`);
  return found;
}

const ui = {
  levelList: element('level-list', HTMLSelectElement),
  levelFile: element('level-file', HTMLInputElement),
  levelError: element('level-error', HTMLParagraphElement),
  device: element('device', HTMLSelectElement),
  restart: element('restart', HTMLButtonElement),
  stepBack: element('step-back', HTMLButtonElement),
  autoSolve: element('auto-solve', HTMLButtonElement),
  reveal: element('reveal', HTMLInputElement),
  status: element('status', HTMLParagraphElement),
  solverNote: element('solver-note', HTMLParagraphElement),
  metricsTitle: element('metrics-title', HTMLHeadingElement),
  metrics: element('metrics', HTMLTableElement),
  game: element('game', HTMLDivElement),
};

const params = new URLSearchParams(window.location.search);
const startId = getLevel(params.get('level') ?? '')?.id ?? firstLevelId();
params.set('level', startId);
const booted = bootGame({
  parent: ui.game,
  search: `?${params.toString()}`,
  assetBase: '../../',
  save: false,
});
const { balance } = loadConfig();
const rules: GameRules = {
  continueExtraSlots: balance.continueExtraSlots,
  threeStarBasketMax: balance.threeStarBasketMax,
  washMoves: balance.washMoves,
  catLines: balance.catLines,
  windMoves: balance.windMoves,
  frostItems: balance.frostItems,
};

let current: LevelData | undefined = getLevel(startId);
let autoTimer: number | undefined;

/** The level scene, once it runs. */
function scene(): LevelScene | undefined {
  const found = booted.game.scene.getScene(SceneKey.Level) as LevelScene | null;
  return found?.sys.isActive() === true ? found : undefined;
}

function stopAuto(): void {
  if (autoTimer !== undefined) window.clearInterval(autoTimer);
  autoTimer = undefined;
  ui.autoSolve.textContent = 'Auto-solve';
}

/** (Re)starts the level, after tapping `replay` without animation. */
function play(level: LevelData, replay: string[] = []): void {
  stopAuto();
  current = level;
  ui.solverNote.textContent = '';
  const data: LevelSceneData = { level, replay, reveal: ui.reveal.checked, intro: false };
  booted.game.scene.start(SceneKey.Level, data);
  showMetrics(level);
}

function row(name: string, value: string): HTMLTableRowElement {
  const tr = document.createElement('tr');
  for (const text of [name, value]) tr.insertCell().textContent = text;
  return tr;
}

/** The file's metrics block, or metrics worked out now when the file has none. */
function showMetrics(level: LevelData): void {
  const stored = level.metrics;
  const metrics: LevelMetrics = stored ?? computeMetrics(level, rules);
  ui.metricsTitle.textContent =
    stored === undefined ? 'Metrics (worked out now)' : 'Metrics (from the file)';
  const s = metrics.solver;
  const rows = [
    row('Solvable', s.solvable ? 'yes' : 'no'),
    row('Smallest basket peak', String(s.minBasketPeak ?? '-')),
    row('Winning tap orders', `${String(s.winningPaths)}${s.winningPathsCapped ? '+' : ''}`),
    row('Random bot loses', `${String(Math.round(metrics.sims.randomLossRate * 100))}%`),
    row('Greedy bot loses', `${String(Math.round(metrics.sims.greedyLossRate * 100))}%`),
    row('Items, colours', `${String(level.items.length)}, ${String(level.colours.length)}`),
  ];
  if (metrics.faceDown !== undefined) {
    rows.push(
      row(
        'Face-down shuffles',
        `${String(metrics.faceDown.unsolvable)} of ${String(metrics.faceDown.assignments)} unwinnable`,
      ),
    );
  }
  if (metrics.generator !== undefined) {
    rows.push(
      row('Generator', `${metrics.generator.preset}, seed ${String(metrics.generator.seed)}`),
    );
  }
  ui.metrics.replaceChildren(...rows);
}

function refreshStatus(): void {
  // The win panel's Next opens the next bundled level: follow it.
  const playing = scene()?.currentLevel;
  if (playing !== undefined && playing !== current) {
    current = playing;
    if (getLevel(playing.id) === playing) ui.levelList.value = playing.id;
    showMetrics(playing);
  }
  const state = scene()?.coreState;
  const moves = scene()?.moves.length ?? 0;
  if (state === undefined) {
    ui.status.textContent = 'Loading…';
  } else {
    const what =
      state.status === 'lost'
        ? `Lost (${state.lossReason ?? ''})`
        : state.status === 'won'
          ? 'Won'
          : 'Playing';
    ui.status.textContent = `${what}: ${String(moves)} moves, basket ${String(state.basket.items.length)} of ${String(state.basket.slots)}`;
  }
  document.body.dataset.previewStatus = state?.status ?? 'loading';
  ui.stepBack.disabled = moves === 0;
}

function autoSolve(): void {
  if (autoTimer !== undefined) {
    stopAuto();
    return;
  }
  const level = scene();
  const state = level?.coreState;
  if (level === undefined || state?.status !== 'playing') return;
  const result = solveState(state, { quick: true });
  if (result.solution === null) {
    ui.solverNote.textContent =
      result.status === 'unsolvable'
        ? 'No win from here: step back or restart.'
        : 'The solver gave up on this position.';
    return;
  }
  const taps = [...result.solution];
  ui.solverNote.textContent = `Solver: ${String(taps.length)} taps to win from here.`;
  ui.autoSolve.textContent = 'Stop';
  autoTimer = window.setInterval(() => {
    const id = taps.shift();
    if (id === undefined || scene() !== level) {
      stopAuto();
      return;
    }
    level.tapItem(id);
  }, autoTapMs);
}

// Level choice: every bundled level, or a file from disk.
for (const id of levelIds()) ui.levelList.add(new Option(id, id, id === startId, id === startId));
ui.levelList.addEventListener('change', () => {
  const level = getLevel(ui.levelList.value);
  if (level !== undefined) play(level);
});
ui.levelFile.addEventListener('change', () => {
  const file = ui.levelFile.files?.[0];
  if (file === undefined) return;
  void file.text().then((text) => {
    try {
      const level = loadLevel(JSON.parse(text) as unknown);
      ui.levelError.hidden = true;
      play(level);
    } catch (error) {
      ui.levelError.textContent = `${file.name}: ${error instanceof Error ? error.message : String(error)}`;
      ui.levelError.hidden = false;
    }
  });
});

// Screen sizes from the RESPONSIVE.md device matrix, in CSS px.
ui.device.add(new Option('Fill the window', ''));
for (const device of deviceMatrix) {
  ui.device.add(
    new Option(`${device.name}: ${String(device.width)} × ${String(device.height)}`, device.id),
  );
}
ui.device.addEventListener('change', () => {
  const device = deviceMatrix.find((entry) => entry.id === ui.device.value);
  ui.game.classList.toggle('sized', device !== undefined);
  ui.game.style.width = device === undefined ? '' : `${String(device.width)}px`;
  ui.game.style.height = device === undefined ? '' : `${String(device.height)}px`;
  booted.refreshViewport();
});

ui.restart.addEventListener('click', () => {
  if (current !== undefined) play(current);
});
ui.stepBack.addEventListener('click', () => {
  const moves = scene()?.moves ?? [];
  if (current !== undefined && moves.length > 0) play(current, moves.slice(0, -1));
});
ui.autoSolve.addEventListener('click', autoSolve);
ui.reveal.addEventListener('change', () => {
  if (current !== undefined) play(current, [...(scene()?.moves ?? [])]);
});

if (current !== undefined) showMetrics(current);
window.setInterval(refreshStatus, 200);
