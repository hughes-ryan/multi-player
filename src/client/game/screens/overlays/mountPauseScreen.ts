import type { PausedPlayer, RouteName } from '../../../../shared/types';
import socket from '../../../network/socketClient';

export function mountPauseScreen(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
  pausedBy: PausedPlayer,
) {
  container.innerHTML = `<div class="blur-overlay">
	      <div class="panel-dark">
	        <h2 class="screen-title">Game Paused</h2>
	        <div class="screen-content"></div>
	        <button id="exit-game-btn" class="btn-primary">Exit Game</button>
	      </div>
	    </div>
	`;

  let isPauser: boolean = false;
  if (pausedBy.playerId === localStorage.getItem('playerId')) {
    isPauser = true;
  }
  const pausedContent = container.querySelector('.screen-content');
  if (pausedContent) {
    if (isPauser) {
      pausedContent.textContent = 'Press "ESC" to resume';
    } else
      pausedContent.textContent = `Waiting for ${pausedBy.playerName} to resume`;
  }

  const exitBtn = container.querySelector('#exit-game-btn');
  exitBtn?.addEventListener('click', () => {
    socket.emit('lobby:exit');
    localStorage.removeItem('lobbyId');
    localStorage.removeItem('inGame');
    navigate('Home');
  });
}

// TODO: unmount exitBtn event listener
