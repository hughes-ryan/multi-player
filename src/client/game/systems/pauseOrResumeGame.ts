import socket from '../../network/socketClient';

export function pauseOrResumeGame(paused: boolean): void {
  if (paused) {
    socket.emit('game:resume');
  } else socket.emit('game:pause');
}
