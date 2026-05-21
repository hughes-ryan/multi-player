import socket from './socketClient';

export function handlePauseGame(paused: boolean): void {
  if (paused) {
    socket.emit('game:pause');
  } else socket.emit('game:resume');
}
