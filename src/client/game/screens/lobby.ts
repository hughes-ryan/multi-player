import socket from '../../network/socketClient';
import type { RouteName } from '../../../shared/types';

let startGame: HTMLElement | null = null;
let handleStartClick: () => void = () => {};
const getLobbyId = () => localStorage.getItem('lobbyId');

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML = `
    <section>
      <h1>Lobby</h1>
      <h2 class="room-id-display">Lobby ID: ${getLobbyId()}</h2>
      <button id="start-game">Start Game</button>
      <button id="exit-lobby">Exit Lobby</button>
    </section>`;

  startGame = container.querySelector('#start-game');
  handleStartClick = () => {
    socket.emit('game:start', getLobbyId());
  };

  socket.on('game:launch', () => {
    console.log('game launch');
    navigate('Game');
  });

  startGame?.addEventListener('click', handleStartClick);
}

export function unmount() {
  startGame?.removeEventListener('click', handleStartClick);
}
