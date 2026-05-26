import socket from './socketClient';

export function handlePauseGame(paused: boolean): void {
  if (paused) {
    socket.emit('game:resume');
  } else socket.emit('game:pause');
}
