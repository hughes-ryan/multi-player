import socket from '../socketClient';
import type { RouteName } from '../../shared/types';

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML = `
    <section>
      <h1>Main Menu</h1>
      <button id="start-game">Start Game</button>
    </section>`;

  const startGame = container.querySelector('#start-game');
  const onClick = () => {
    socket.emit('game:start');
    navigate('Game');
  };

  startGame?.addEventListener('click', onClick);
}
