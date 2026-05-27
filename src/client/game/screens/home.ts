import socket from '../../network/socketClient';
import type { RouteName } from '../../../shared/types';

let startGame: HTMLElement | null = null;
let handleStartClick: () => void = () => {};

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML = `
    <section>
      <h1>Main Menu</h1>
      <button id="start-game">Start Game</button>
    </section>`;

  startGame = container.querySelector('#start-game');
  handleStartClick = () => {
    socket.emit('game:start');
  };

  socket.on('game:launch', () => {
    navigate('Game');
  });

  startGame?.addEventListener('click', handleStartClick);
}

export function unmount() {
  startGame?.removeEventListener('click', handleStartClick);
}
