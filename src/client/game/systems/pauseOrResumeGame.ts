import socket from '../../network/socketClient';

export function pauseOrResumeGame(isCurrentlyPaused: boolean): void {
  if (isCurrentlyPaused) {
    socket.emit('game:resume');
  } else socket.emit('game:pause');
}
