import { createRouter } from './src/router';

import socket, { playerId } from './src/client/socketClient';
import { createPlayerElements } from './src/client/game';
import type { KeyState, MovementKeys } from './src/shared/types';

socket.on('connect', () => {
  console.log('socket connected');
});

socket.on('game:start', (snapshot) => {
  console.log('snapshot', snapshot);
  createPlayerElements(snapshot.players);
});

socket.on('game:update', (snapshot) => {});

const keyState: KeyState = {
  w: false,
  a: false,
  s: false,
  d: false,
};

globalThis.addEventListener('keydown', (e: KeyboardEvent): void => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keyState) keyState[key] = true;
  socket.emit('userInput', keyState);
});

globalThis.addEventListener('keyup', (e: KeyboardEvent): void => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keyState) keyState[key] = false;
  socket.emit('userInput', { playerId, keyState });
});

const app = document.getElementById('app');
if (!app) throw new Error('App container not found');
const router = createRouter(app);
router.navigate('Home');
