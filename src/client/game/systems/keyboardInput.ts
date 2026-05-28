import type { KeyState } from '../../../shared/types';
import socket from '../../network/socketClient';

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
