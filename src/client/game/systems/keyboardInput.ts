import type { KeyState, MovementKeys } from '../../../shared/types';
import socket from '../../network/socketClient';

export function setUpKeyboardListeners(
  keyState: KeyState,
  isGameOver: () => boolean,
  isGamePaused: () => boolean,
) {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (isGameOver()) return;
    if (e.key === 'Escape' && !e.repeat) {
      if (isGamePaused()) socket.emit('game:resume');
      if (!isGamePaused()) socket.emit('game:pause');
      return;
    }
    const key = e.key.toLowerCase() as MovementKeys;
    if (key in keyState && !isGamePaused()) {
      keyState[key] = true;
      socket.emit('game:input', keyState);
    }
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    if (isGameOver()) return;
    const key = e.key.toLowerCase() as MovementKeys;
    if (key in keyState && !isGamePaused()) {
      keyState[key] = false;
      socket.emit('game:input', keyState);
    }
  };

  globalThis.addEventListener('keydown', handleKeyDown);
  globalThis.addEventListener('keyup', handleKeyUp);

  // return cleanup function
  return () => {
    globalThis.removeEventListener('keydown', handleKeyDown);
    globalThis.removeEventListener('keyup', handleKeyUp);
  };
}

export function resetKeyState(): KeyState {
  const keyState: KeyState = {
    w: false,
    a: false,
    s: false,
    d: false,
  };
  socket.emit('game:input', keyState);
  return keyState;
}
