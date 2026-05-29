import socket from '../../network/socketClient';
import type { LobbyState, RouteName } from '../../../shared/types';

let isHost: boolean = false;
let lobbyIdDisplay: HTMLElement | null = null;
let startGameContainer: HTMLElement | null = null;
let startGameButton: HTMLElement | null = null;
let exitLobbyButton: HTMLElement | null = null;
let handleStartClick: () => void = () => {};
let handleExitClick: () => void = () => {};

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML = `
    <section>
      <h1>Lobby</h1>
      <h2 class="lobby-id-display"></h2>
      <div class="players-list"></div>
      <div class="start-game-container"></div>
      <button class="exit-lobby">Exit Lobby</button>
    </section>`;

  lobbyIdDisplay = container.querySelector('.lobby-id-display');
  startGameContainer = container.querySelector('.start-game-container');
  exitLobbyButton = container.querySelector('.exit-lobby');
  exitLobbyButton?.addEventListener('click', handleExitClick);

  socket.on('game:launch', () => {
    navigate('Game');
  });
  socket.on('lobby:deleted', () => {
    navigate('Home');
  });
  socket.on('lobby:update', (lobbyState: LobbyState) => {
    const playersListContainer = container.querySelector('.players-list');
    if (playersListContainer) {
      playersListContainer.innerHTML = `
        <h3>Players:</h3>
        <ul>
          ${lobbyState.players.map((player) => `<li>${player.substring(0, 3)}</li>`).join('')}
        </ul>
      `;
    }
    if (lobbyIdDisplay && lobbyIdDisplay.textContent !== lobbyState.lobbyId) {
      lobbyIdDisplay.textContent = lobbyState.lobbyId;
    }
    if (localStorage.getItem('playerId') === lobbyState.host && !isHost) {
      isHost = true;
    }
    if (startGameContainer) {
      if (isHost) {
        startGameContainer.innerHTML = `
      <button class="start-game">Start Game</button>
      `;
        startGameButton = container.querySelector('.start-game');
        startGameButton?.addEventListener('click', handleStartClick);
      } else startGameContainer.innerText = 'Waiting on host to start the game';
    }
  });
  // Click handlers
  handleStartClick = () => {
    socket.emit('game:start');
  };
  handleExitClick = () => {
    socket.emit('lobby:exit');
    navigate('Home');
  };
}

export function unmount() {
  startGameButton?.removeEventListener('click', handleStartClick);
  exitLobbyButton?.removeEventListener('click', handleExitClick);
  socket.off('game:launch');
  socket.off('lobby:deleted');
  socket.off('lobby:update');
}
