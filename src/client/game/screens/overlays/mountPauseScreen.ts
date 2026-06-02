import type { PausedPlayer, RouteName } from '../../../../shared/types';
import socket from '../../../network/socketClient';

export function mountPauseScreen(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
  pausedBy: PausedPlayer,
) {
  container.innerHTML = `<div class="blur-overlay">
	      <div class="menu-content">
	        <h1 class="pause-message">Game Paused</h1>
	        <div class="paused-content"></div>
	        <button class="exit-btn">Exit Game</button>
	      </div>
	    </div>
	`;

  let isPauser: boolean = false;
  if (pausedBy.playerId === localStorage.getItem('playerId')) {
    isPauser = true;
  }
  const pausedContent = container.querySelector('.paused-content');
  if (pausedContent) {
    if (isPauser) {
      pausedContent.textContent = 'Press "ESC" to resume the game';
    } else
      pausedContent.textContent = `Waiting on ${pausedBy.playerName} to unpause`;
  }

  const exitBtn = container.querySelector('.exit-btn');
  exitBtn?.addEventListener('click', () => {
    socket.emit('lobby:exit');
    localStorage.removeItem('lobbyId');
    localStorage.removeItem('inGame');
    navigate('Home');
  });
}
