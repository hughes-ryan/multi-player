import socket from '../../network/socketClient';
import type {
  LobbyRejoinResponse,
  LobbyState,
  RouteName,
} from '../../../shared/types';

let container: HTMLElement; // moved outside mount() for other functions to use
let navigate: (name: RouteName) => void;
let isHost: boolean = false;
let lobbyIdDisplay: HTMLElement | null = null;
let startGameContainer: HTMLElement | null = null;
let startGameButton: HTMLElement | null = null;
let exitLobbyButton: HTMLElement | null = null;
let errorMessage: HTMLElement | null = null;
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
      <h1>Lobby</h1>
      <h2 class="lobby-id-display"></h2>
      <div class="players-list"></div>
      <div class="start-game-container"></div>
      <button class="exit-lobby">Exit Lobby</button>
      <div class="error-message"></div>
    </section>`;

  init();
  const lobbyId = localStorage.getItem('lobbyId');
  if (lobbyId) {
    socket.emit('lobby:fetch', lobbyId);
  }

  socket.on('game:launch', () => navigate('Game'));

  socket.on('game:announce', (message) => {
    if (errorMessage) errorMessage.innerText = message;
    console.log(message);
  });

  socket.on(
    'lobby:rejoined',
    ({ success, lobbyState }: LobbyRejoinResponse) => {
      if (success) {
        render(lobbyState!);
      } else {
        localStorage.removeItem('lobbyId');
        navigate('Home');
      }
    },
  );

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
  socket.off('lobby:deleted');
  socket.off('lobby:rejoined');
  socket.off('lobby:update');
  socket.off('game:announce');
  socket.off('lobby:failed');
  socket.off('game:announce');
}

function init() {
  localStorage.removeItem('inGame');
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
  const playersListContainer = container.querySelector('.players-list');
  if (playersListContainer) {
    playersListContainer.innerHTML = `
        <h3>Players:</h3>
        <ul>
          ${lobbyState.playerIds.map((player) => `<li>${player.substring(0, 3)}</li>`).join('')}
        </ul>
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
