import type { Scene } from 'phaser';

// Desktop keyboard support (PLAN 8.11, RESPONSIVE.md section 7): Esc pauses, Z undoes, Enter
// presses the focused or main button, Tab and Shift+Tab move the focus ring.

export type KeyAction = 'pause' | 'undo' | 'confirm' | 'focusNext' | 'focusBack';

/** Which action a key press means, if any. Pure, so tested. */
export function keyAction(key: string, shift: boolean): KeyAction | undefined {
  switch (key) {
    case 'Escape':
      return 'pause';
    case 'z':
    case 'Z':
      return 'undo';
    case 'Enter':
    case ' ':
      return 'confirm';
    case 'Tab':
      return shift ? 'focusBack' : 'focusNext';
    default:
      return undefined;
  }
}

/** Listens to the keyboard while the scene runs and calls `onAction` for each mapped key. */
export function listenToKeys(scene: Scene, onAction: (action: KeyAction) => void): void {
  const keyboard = scene.input.keyboard;
  if (keyboard === null) return;
  // Captured keys don't move the browser's focus away from the game or scroll the page.
  keyboard.addCapture('TAB,ENTER,ESC,SPACE');
  keyboard.on('keydown', (event: KeyboardEvent) => {
    if (event.repeat) return;
    const action = keyAction(event.key, event.shiftKey);
    if (action !== undefined) onAction(action);
  });
}
