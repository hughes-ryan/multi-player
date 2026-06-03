import socket from '../../network/socketClient';
import type { RouteName } from '../../../shared/types';
import './styling/ui.css';

let createLobbyBtn: HTMLElement | null = null;
let joinLobbyForm: HTMLElement | null = null;
let errorMessageElement: HTMLElement | null = null;
const emitCreateLobby: (e: Event) => void = () => {
  socket.emit('lobby:create');
};
const emitJoinLobby: (e: Event) => void = (e) => {
  e.preventDefault();
  const joinInput = document.querySelector(
    '#join-lobby-input',
  ) as HTMLInputElement;
  const lobbyId = joinInput.value.trim();
  if (!lobbyId && errorMessageElement) {
    errorMessageElement.innerText = 'Lobby ID cannot be blank';
    return;
  }
  socket.emit('lobby:join', lobbyId);
};

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML = `
    <section id="home">
      <div class="panel">
        <h1>The Coin Game</h1>
        <div class="actions">
          <button id="create-lobby-btn" class="btn-primary">Create Lobby</button>
          <div>
            <form id="join-lobby-form">
              <input id="join-lobby-input" class="input-field" type="text" placeholder="Enter Lobby ID" autocomplete="off">
              <button id="join-lobby-btn" class="btn-primary" type="submit">Join Lobby</button>
            </form>
            <div id="join-error-message" class="error-message"></div>
          </div>
        </div>
      </div>
    </section>`;

  localStorage.removeItem('inGame');

  createLobbyBtn = container.querySelector('#create-lobby-btn');
  joinLobbyForm = container.querySelector('#join-lobby-form');
  errorMessageElement = document.querySelector<HTMLElement>(
    '#join-error-message',
  );

  createLobbyBtn?.addEventListener('click', emitCreateLobby);
  joinLobbyForm?.addEventListener('submit', emitJoinLobby);

  socket.on('lobby:joined', (lobbyId: string) => {
    localStorage.setItem('lobbyId', lobbyId);
    navigate('Lobby');
  });

  socket.on('lobby:failed', (message) => {
    if (errorMessageElement) {
      errorMessageElement.innerText = message;
    }
  });
}

export function unmount() {
  createLobbyBtn?.removeEventListener('click', emitCreateLobby);
  joinLobbyForm?.addEventListener('submit', emitJoinLobby);
  socket.off('lobby:joined');
  socket.off('lobby:failed');
}
