import type { RouteName } from '../../shared/types';

export function overlayPauseMenu(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
  // players: PlayerSnapShot[],
) {
  container.innerHTML = `<div class="pause-overlay">
	      <div class="pause-menu-content">
	        <h1 class="pause-message">Game Paused</h1>
	        <div class="paused-content"></div>
	        <button class="exit-btn">Exit Game</button>
	      </div>
	    </div>
	`;

  // TODO check if player who paused is this player
  // if yes, isPauser = true & get "pauser" menu info
  // else, get "pausee" menu info

  // TODO server.ts on game:pause send pausedBy info

  const pauseMessage = container.querySelector<HTMLElement>('.pause-message');
  if (pauseMessage) pauseMessage.textContent = `Game paused by Player X`;

  const exitBtn = container.querySelector('.exit-btn');
  exitBtn?.addEventListener('click', () => {
    navigate('Home');
  });
}
