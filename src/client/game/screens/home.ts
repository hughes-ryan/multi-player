import socket from '../../network/socketClient';
import type { RouteName } from '../../../shared/types';
import './styling/ui.css';
let createLobbyButton: HTMLElement | null = null;
let joinLobbyInput: HTMLInputElement | null = null;
let joinLobbyForm: HTMLElement | null = null;
let joinErrorMessage: HTMLElement | null = null;
let emitCreateLobby: (e: Event) => void = () => {};
let emitJoinLobby: (e: Event) => void = () => {};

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

  createLobbyButton = container.querySelector('#create-lobby-btn');
  joinLobbyForm = container.querySelector('#join-lobby-form');
  joinLobbyInput = document.querySelector('#join-lobby-input');
  joinErrorMessage = document.querySelector('#join-error-message');

  emitCreateLobby = () => {
    socket.emit('lobby:create');
  };

  emitJoinLobby = (e) => {
    e.preventDefault();
    if (joinErrorMessage) joinErrorMessage.innerText = '';
    if (!joinLobbyInput) return;
    const lobbyId = joinLobbyInput.value.trim();
    if (!lobbyId && joinErrorMessage) {
      joinErrorMessage.innerText = 'Lobby ID cannot be blank';
      return;
    }
    socket.emit('lobby:join', lobbyId);
  };

  createLobbyButton?.addEventListener('click', emitCreateLobby);
  joinLobbyForm?.addEventListener('submit', emitJoinLobby);

  socket.on('lobby:joined', (lobbyId: string) => {
    localStorage.setItem('lobbyId', lobbyId);
    navigate('Lobby');
  });

  socket.on('lobby:joinError', (message) => {
    if (joinErrorMessage) {
      joinErrorMessage.innerText = message;
    }
  });
}

export function unmount() {
  createLobbyButton?.removeEventListener('click', emitCreateLobby);
  joinLobbyForm?.addEventListener('submit', emitJoinLobby);
  socket.off('lobby:joined');
  socket.off('lobby:joinError');
}
