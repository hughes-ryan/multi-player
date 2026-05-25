import type { RouteName } from '../../shared/types';

export function overlayPauseMenu(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
  pausedBy: string,
) {
  container.innerHTML = `<div class="pause-overlay">
	      <div class="pause-menu-content">
	        <h1 class="pause-message">Game Paused</h1>
	        <div class="paused-content"></div>
	        <button class="exit-btn">Exit Game</button>
	      </div>
	    </div>
	`;

  let isPauser: boolean = false;
  if (pausedBy === localStorage.getItem('playerId')) {
    isPauser = true;
  }
  const pausedContent = container.querySelector('.paused-content');
  if (pausedContent) {
    if (isPauser) {
      pausedContent.textContent = 'Press "ESC" to resume the game';
    } else
      pausedContent.textContent = `Waiting on ${pausedBy.substring(0, 3)} to unpause`;
  }

  const exitBtn = container.querySelector('.exit-btn');
  exitBtn?.addEventListener('click', () => {
    navigate('Home');
  });
}
