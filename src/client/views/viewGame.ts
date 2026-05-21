import type {
  GameStartPayload,
  GameState,
  KeyState,
  MovementKeys,
  RouteName,
} from '../../shared/types';
import '../../styling/game.css';
import {
  resetGame,
  createCoinElements,
  createPlayerElements,
  initBoard,
  updateCoinElements,
  updatePlayerElements,
  createScoreElements,
  updateScoreElements,
  initTimer,
} from '../game';
import socket from '../socketClient';
import { handlePauseGame } from '../handlePauseGame';

const keyState: KeyState = {
  w: false,
  a: false,
  s: false,
  d: false,
};

let gamePaused = false;

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML =
    '  <div id="container">\n' +
    '    <div id="score-container"></div>\n' +
    '    <div id="board">\n' +
    '      <div class="countdown"></div>\n' +
    '    </div>\n' +
    '  </div>';

  initBoard();

  socket.on('game:start', (GameStartPayload: GameStartPayload) => {
    const { players, coins, endTime } = GameStartPayload;
    initTimer(endTime);
    createPlayerElements(players);
    createCoinElements(coins);
    createScoreElements(players);
  });

  socket.on('game:update', (gameState: GameState) => {
    const { players, coins, paused } = gameState;
    updatePlayerElements(players);
    updateCoinElements(coins);
    updateScoreElements(players);
    gamePaused = paused;
  });

  socket.on('game:end', () => {
    navigate('Home');
  });

  globalThis.addEventListener('keydown', handleKeyDown);
  globalThis.addEventListener('keyup', handleKeyUp);
}

export function unmount() {
  socket.off('game:start');
  socket.off('game:update');
  socket.off('game:end');
  globalThis.removeEventListener('keydown', handleKeyDown);
  globalThis.removeEventListener('keyup', handleKeyUp);
  resetGame();
}

function handleKeyDown(e: KeyboardEvent): void {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keyState) {
    if (gamePaused) return;
    keyState[key] = true;
    socket.emit('userInput', keyState);
  }
}

function handleKeyUp(e: KeyboardEvent): void {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keyState) {
    if (gamePaused) return;
    keyState[key] = false;
    socket.emit('userInput', keyState);
  }
}

// Pause Game
let playerPaused: boolean = false;
globalThis.addEventListener('keydown', (e: KeyboardEvent): void => {
  if (e.key === 'Escape') {
    playerPaused = !playerPaused;
    console.log('Game Paused:', playerPaused);
    handlePauseGame(playerPaused);
  }
});
