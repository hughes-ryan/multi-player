import socket from '../../network/socketClient';
import type { LobbyState, RouteName } from '../../../shared/types';

let container: HTMLElement; // moved outside mount() for other functions to use
let navigate: (name: RouteName) => void;
let isHost: boolean = false;
let lobbyTitle: HTMLElement | null = null;
let lobbyIdDisplay: HTMLElement | null = null;
let startGameContainer: HTMLElement | null = null;
let startGameButton: HTMLElement | null = null;
let exitLobbyButton: HTMLElement | null = null;
let errorMessage: HTMLElement | null = null;
let nameChangeForm: HTMLElement | null = null;
let emitNameChange: (e: Event) => void;
let handleExitClick: () => void = () => {};
const handleStartClick = () => {
  socket.emit('game:start');
};

export function mount(
  containerEl: HTMLElement,
  nav: (name: RouteName) => void,
) {
  container = containerEl;
  navigate = nav;
  container.innerHTML = `
    <section>
      <h1 class="lobby-title">Lobby</h1>
      <h2 class="lobby-id-display"></h2>
      <div class="players-list"></div>
      <form class="name-change-form">
        <input id="form-input" placeholder="Enter new name">
        <button id="form-submit" type="submit">Change Name</button>
      </form>
      <div class="start-game-container"></div>
      <button class="exit-lobby">Exit Lobby</button>
      <div class="error-message"></div>
    </section>`;

  init();
  const lobbyId = localStorage.getItem('lobbyId');
  if (lobbyId) {
    socket.emit('lobby:fetch', lobbyId);
  }

  nameChangeForm = container.querySelector('.name-change-form');
  emitNameChange = (e: Event) => {
    e.preventDefault();
    const input = container.querySelector('#form-input') as HTMLInputElement;
    const newName = input.value.trim();
    socket.emit('lobby:name-change', newName);
  };
  nameChangeForm?.addEventListener('submit', emitNameChange);

  socket.on('game:launch', () => navigate('Game'));

  socket.on('game:announce', (message) => {
    if (errorMessage) errorMessage.innerText = message;
    console.log(message);
  });

  socket.on('lobby:failed', (message: string) => {
    console.log(message);
    localStorage.removeItem('lobbyId');
    navigate('Home');
  });

  socket.on('lobby:deleted', () => {
    localStorage.removeItem('lobbyId');
    navigate('Home');
  });

  socket.on('lobby:update', (lobbyState: LobbyState) => {
    render(lobbyState);
  });
}

export function unmount() {
  startGameButton?.removeEventListener('click', handleStartClick);
  exitLobbyButton?.removeEventListener('click', handleExitClick);
  socket.off('game:launch');
  socket.off('game:announce');
  socket.off('lobby:deleted');
  socket.off('lobby:update');
  socket.off('lobby:failed');
}

function init() {
  localStorage.removeItem('inGame');
  lobbyTitle = container.querySelector('.lobby-title');
  lobbyIdDisplay = container.querySelector('.lobby-id-display');
  startGameContainer = container.querySelector('.start-game-container');
  exitLobbyButton = container.querySelector('.exit-lobby');
  errorMessage = container.querySelector('.error-message');
  handleExitClick = () => {
    socket.emit('lobby:exit');
    localStorage.removeItem('lobbyId');
    navigate('Home');
  };
  exitLobbyButton?.addEventListener('click', handleExitClick);
}

function render(lobbyState: LobbyState) {
  const hostPlayer = lobbyState.players.find(
    (host) => host.id === lobbyState.hostId,
  );
  const hostName = hostPlayer?.name;
  if (lobbyTitle) lobbyTitle.innerText = `${hostName}'s Lobby`;

  const playersListContainer = container.querySelector('.players-list');
  if (playersListContainer) {
    playersListContainer.innerHTML = `
        <h3>Players</h3>
        <div>
          ${lobbyState.players.map((player) => `<p>${player.name}</p>`).join('')}
        </div>
      `;
  }
  if (lobbyIdDisplay && lobbyIdDisplay.textContent !== lobbyState.lobbyId) {
    lobbyIdDisplay.textContent = lobbyState.lobbyId;
  }
  if (localStorage.getItem('playerId') === lobbyState.hostId && !isHost) {
    isHost = true;
  }
  if (startGameContainer) {
    if (isHost) {
      startGameContainer.innerHTML = `
      <button class="start-game">Start Game</button>
      `;
      startGameButton?.removeEventListener('click', handleStartClick); // clean up old listener
      startGameButton = container.querySelector('.start-game');
      startGameButton?.addEventListener('click', handleStartClick);
    } else startGameContainer.innerText = 'Waiting on host to start the game';
  }
}
