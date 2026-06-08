import socket from '../../network/socketClient';
import type { LobbyState, RouteName } from '../../../shared/types';
import './styling/ui.css';

// Elements
let container: HTMLElement;
let lobbyTitle: HTMLElement | null = null;
let lobbyIdDisplay: HTMLElement | null = null;
let playersList: HTMLElement | null = null;
let nameChangeForm: HTMLElement | null = null;
let nameChangeInput: HTMLInputElement | null = null;
let nameChangeErrorMessage: HTMLElement | null = null;
let startGameContainer: HTMLElement | null = null;
let startGameButton: HTMLElement | null = null;
let startGameErrorMessage: HTMLElement | null = null;
let lobbyMessage: HTMLElement | null = null;
let exitLobbyButton: HTMLElement | null = null;

// Functions
let navigate: (name: RouteName) => void;
let emitNameChange: (e: Event) => void;
let handleLobbyIdClick: () => void = () => {};
let handleExitClick: () => void = () => {};
let handleStartClick: () => void = () => {};

// Variables
let isHost: boolean = false;
let nameErrorTimeout: ReturnType<typeof setTimeout> | null = null;
let copyTimeout: ReturnType<typeof setTimeout> | null = null;
let startErrorTimeout: ReturnType<typeof setTimeout> | null = null;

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
          <h2 id="lobby-id-label">Lobby ID</h2>
          <p id="lobby-id-display"></p>
        </div>
        <div>
          <h2>Players</h2>
          <ul id="players-list"></ul>
        </div>
        <div>
          <form id="name-change-form">
            <input id="name-change-input" class="input-field" placeholder="Enter new name" autocomplete="off">
            <button id="form-submit" class="btn-primary" type="submit">Change Name</button>
          </form>
          <div id="name-change-error-message" class="error-message" hidden></div>
        </div>
        <div class="actions">
          <div id="start-game-container">
            <button id="start-game-btn" class="btn-primary" hidden>Start Game</button>
            <div id="start-game-error-message" class="error-message" hidden></div>
            <div id="lobby-message" class="lobby-message">Waiting for the host to start the game...</div>
          </div>
          <button id="exit-lobby-btn" class="btn-negative">Exit Lobby</button>
        </div>
        <div id="instructions">Press W A S D to move and ESC to pause</div>
      </div>
    </section>`;

  init();

  localStorage.removeItem('inGame');
  const lobbyId = localStorage.getItem('lobbyId');
  if (lobbyId) {
    socket.emit('lobby:fetch', lobbyId);
  }

  // Event Listeners
  emitNameChange = (e: Event) => {
    e.preventDefault();
    const display = nameChangeErrorMessage;
    if (!display || !nameChangeInput) return;
    display.innerText = '';
    const newName = nameChangeInput.value.trim();
    socket.emit('lobby:nameChange', newName);
    if (nameErrorTimeout) clearTimeout(nameErrorTimeout);
    nameErrorTimeout = setTimeout(() => {
      display.hidden = true;
      display.textContent = '';
    }, 2000);
  };
  nameChangeForm?.addEventListener('submit', emitNameChange);

  handleLobbyIdClick = () => {
    const display = lobbyIdDisplay;
    if (!lobbyId || !display) return;
    navigator.clipboard.writeText(lobbyId);
    display.textContent = 'Copied!';
    if (copyTimeout) clearTimeout(copyTimeout);
    copyTimeout = setTimeout(() => {
      display.textContent = lobbyId;
    }, 2000);
  };
  lobbyIdDisplay?.addEventListener('click', handleLobbyIdClick);

  handleStartClick = () => {
    const display = startGameErrorMessage;
    socket.emit('game:start');
    if (!display) return;
    if (startErrorTimeout) clearTimeout(startErrorTimeout);
    startErrorTimeout = setTimeout(() => {
      display.hidden = true;
      display.textContent = '';
    }, 2000);
  };
  startGameButton?.addEventListener('click', handleStartClick);

  handleExitClick = () => {
    socket.emit('lobby:exit');
    localStorage.removeItem('lobbyId');
    navigate('Home');
  };
  exitLobbyButton?.addEventListener('click', handleExitClick);

  // Sockets
  socket.on('lobby:update', (lobbyState: LobbyState) => {
    render(lobbyState);
  });

  socket.on('lobby:nameError', (message) => {
    if (nameChangeErrorMessage) {
      nameChangeErrorMessage.hidden = false;
      nameChangeErrorMessage.innerText = message;
    }
  });

  socket.on('lobby:startError', (message) => {
    if (startGameErrorMessage) {
      startGameErrorMessage.hidden = false;
      startGameErrorMessage.innerText = message;
    }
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
  isHost = false;
}

function init() {
  lobbyTitle = container.querySelector('#lobby-title');
  lobbyIdDisplay = container.querySelector('#lobby-id-display');
  playersList = container.querySelector('#players-list');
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

  if (playersList) {
    playersList.innerHTML = '';
    lobbyState.players.forEach((player) => {
      const li = document.createElement('li');
      li.textContent = player.name;
      playersList?.appendChild(li);
    });
  }

  if (localStorage.getItem('playerId') === lobbyState.hostId && !isHost) {
    isHost = true;
  }

  if (startGameContainer && isHost) {
    if (startGameButton) {
      startGameButton.hidden = false;
    }
    if (lobbyMessage) lobbyMessage.hidden = true;
  }
}
