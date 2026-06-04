import socket from '../../network/socketClient';
import type { LobbyState, RouteName } from '../../../shared/types';

let isHost: boolean = false;
let container: HTMLElement;
let lobbyTitle: HTMLElement | null = null;
let lobbyIdDisplay: HTMLElement | null = null;
let playersListContainer: HTMLElement | null = null;
let nameChangeForm: HTMLElement | null = null;
let nameChangeInput: HTMLInputElement | null = null;
let nameChangeErrorMessage: HTMLElement | null = null;
let startGameContainer: HTMLElement | null = null;
let startGameButton: HTMLElement | null = null;
let startGameErrorMessage: HTMLElement | null = null;
let lobbyMessage: HTMLElement | null = null;
let exitLobbyButton: HTMLElement | null = null;

let navigate: (name: RouteName) => void;
let emitNameChange: (e: Event) => void;
let handleLobbyIdClick: () => void = () => {};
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
    <section id="lobby">
      <div class="panel">
        <h1 id="lobby-title">Lobby</h1>
        <div>
          <p id="lobby-id-label">Lobby ID</p>
          <p id="lobby-id-display"></p>
        </div>
        <div id="players-list-container"></div>
        <form id="name-change-form">
          <input id="name-change-input" class="input-field" placeholder="Enter new name">
          <button id="form-submit" class="btn-primary" type="submit">Change Name</button>
          <div id="name-change-error-message" class="error-message"></div>
        </form>
        <div class="actions">
          <div id="start-game-container">
            <button id="start-game-btn" class="btn-primary" hidden>Start Game</button>
            <div id="start-game-error-message" class="error-message" hidden></div>
            <div id="lobby-message" class="lobby-message">Waiting on host to start the game</div>
          </div>
          <button id="exit-lobby-btn" class="btn-negative">Exit Lobby</button>
        </div>
      </div>
    </section>`;

  init();

  localStorage.removeItem('inGame');
  const lobbyId = localStorage.getItem('lobbyId');
  if (lobbyId) {
    socket.emit('lobby:fetch', lobbyId);
  }

  emitNameChange = (e: Event) => {
    e.preventDefault();
    if (!nameChangeInput) return;
    const newName = nameChangeInput.value.trim();
    socket.emit('lobby:nameChange', newName);
  };
  nameChangeForm?.addEventListener('submit', emitNameChange);

  handleLobbyIdClick = () => {
    const display = lobbyIdDisplay;
    if (!lobbyId || !display) return;
    navigator.clipboard.writeText(lobbyId);
    display.textContent = 'Copied!';
    let copyTimeout: ReturnType<typeof setTimeout> | null = null;
    if (copyTimeout) clearTimeout(copyTimeout);
    copyTimeout = setTimeout(() => {
      display.textContent = lobbyId;
    }, 2000);
  };

  lobbyIdDisplay?.addEventListener('click', handleLobbyIdClick);

  socket.on('lobby:update', (lobbyState: LobbyState) => {
    render(lobbyState);
  });

  socket.on('lobby:nameError', (message) => {
    if (nameChangeErrorMessage) nameChangeErrorMessage.innerText = message;
  });

  socket.on('lobby:startError', (message) => {
    if (startGameErrorMessage) startGameErrorMessage.innerText = message;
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

  socket.on('game:launch', () => navigate('Game'));
}

export function unmount() {
  lobbyIdDisplay?.removeEventListener('click', handleLobbyIdClick);
  startGameButton?.removeEventListener('click', handleStartClick);
  exitLobbyButton?.removeEventListener('click', handleExitClick);
  nameChangeForm?.removeEventListener('submit', emitNameChange);
  socket.off('game:launch');
  socket.off('lobby:deleted');
  socket.off('lobby:update');
  socket.off('lobby:failed');
  socket.off('lobby:startError');
  socket.off('lobby:nameError');
}

function init() {
  lobbyTitle = container.querySelector('#lobby-title');
  lobbyIdDisplay = container.querySelector('#lobby-id-display');
  playersListContainer = container.querySelector('#players-list-container');
  nameChangeForm = container.querySelector('#name-change-form');
  nameChangeInput = container.querySelector('#name-change-input');
  nameChangeErrorMessage = container.querySelector(
    '#name-change-error-message',
  );
  startGameButton = container.querySelector('#start-game-btn');
  startGameContainer = container.querySelector('#start-game-container');
  startGameErrorMessage = container.querySelector('#start-game-error-message');
  lobbyMessage = container.querySelector('#lobby-message');
  exitLobbyButton = container.querySelector('#exit-lobby-btn');
}

function render(lobbyState: LobbyState) {
  const hostPlayer = lobbyState.players.find(
    (host) => host.id === lobbyState.hostId,
  );
  const hostName = hostPlayer?.name;
  if (lobbyTitle) lobbyTitle.innerText = `${hostName}'s Lobby`;

  if (lobbyIdDisplay && lobbyIdDisplay.textContent !== lobbyState.lobbyId) {
    lobbyIdDisplay.textContent = lobbyState.lobbyId;
  }

  const playersListContainer = container.querySelector(
    '#players-list-container',
  );
  if (playersListContainer) {
    playersListContainer.innerHTML = `
        <h3>Players</h3>
        <div>
          ${lobbyState.players.map((player) => `<p>${player.name}</p>`).join('')}
        </div>
      `;
  }

  if (localStorage.getItem('playerId') === lobbyState.hostId && !isHost) {
    isHost = true;
  }

  if (startGameContainer && isHost) {
    if (startGameButton) {
      startGameButton.hidden = false;
      startGameButton.addEventListener('click', handleStartClick);
    }
    if (startGameErrorMessage) startGameErrorMessage.hidden = false;
    if (lobbyMessage) lobbyMessage.hidden = true;
  }

  handleExitClick = () => {
    socket.emit('lobby:exit');
    localStorage.removeItem('lobbyId');
    navigate('Home');
  };

  exitLobbyButton?.addEventListener('click', handleExitClick);
}
