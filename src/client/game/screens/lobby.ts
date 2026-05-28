// TODO add visual list of joined players to Lobby
import socket from '../../network/socketClient';
import type { RouteName } from '../../../shared/types';

let startGameButton: HTMLElement | null = null;
let handleStartClick: () => void = () => {};
let exitLobbyButton: HTMLElement | null = null;
let handleExitClick: () => void = () => {};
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

  // Start Game
  startGameButton = container.querySelector('#start-game');
  handleStartClick = () => {
    socket.emit('game:start');
  };
  startGameButton?.addEventListener('click', handleStartClick);
  socket.on('game:launch', () => {
    navigate('Game');
  });

  // Exit Lobby
  exitLobbyButton = container.querySelector('#exit-lobby');
  handleExitClick = () => {
    socket.emit('lobby:exit');
    navigate('Home');
  };
  exitLobbyButton?.addEventListener('click', handleExitClick);

  // Host leaves lobby
  socket.on('lobby:deleted', () => {
    navigate('Home');
  });

  // Other player joins/leaves lobby
  socket.on('lobby:update', () => {
    navigate('Lobby');
  });
}

export function unmount() {
  startGameButton?.removeEventListener('click', handleStartClick);
}
