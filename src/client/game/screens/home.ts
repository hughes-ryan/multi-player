import socket from '../../network/socketClient';
import type { RouteName } from '../../../shared/types';

let createLobby: HTMLElement | null = null;
let joinLobby: HTMLElement | null = null;
let emitCreateLobby: () => void = () => {};
let emitJoinLobby: (e: Event) => void = () => {};

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML = `
    <section>
      <h1>Main Menu</h1>
      <button id="create-lobby">Create Lobby</button>
      <form id="join-lobby-form">
        <input id="join-lobby-input" type="text" placeholder="Enter Lobby ID" autocomplete="off">
        <button id="join-lobby-btn" type="submit">Join Lobby</button>
        <div id="join-error-message"></div>
      </form>
    </section>`;

  localStorage.removeItem('inGame');
  createLobby = container.querySelector('#create-lobby');
  emitCreateLobby = () => {
    socket.emit('lobby:create');
  };
  createLobby?.addEventListener('click', emitCreateLobby);

  joinLobby = container.querySelector('#join-lobby-form');
  emitJoinLobby = (e: Event) => {
    e.preventDefault();
    const joinInput = document.querySelector(
      '#join-lobby-input',
    ) as HTMLInputElement;
    const lobbyId = joinInput.value.trim();
    if (!lobbyId) return;
    socket.emit('lobby:join', lobbyId);
  };
  joinLobby?.addEventListener('submit', emitJoinLobby);

  socket.on('lobby:joined', (lobbyId: string) => {
    localStorage.setItem('lobbyId', lobbyId);
    navigate('Lobby');
  });

  socket.on('lobby:failed', (message) => {
    const errorMessageElement = document.querySelector<HTMLElement>(
      '#join-error-message',
    );
    if (errorMessageElement) {
      errorMessageElement.innerText = message;
    }
  });
}

export function unmount() {
  createLobby?.removeEventListener('click', emitCreateLobby);
  joinLobby?.addEventListener('submit', emitJoinLobby);
  socket.off('lobby:joined');
  socket.off('lobby:failed');
}
