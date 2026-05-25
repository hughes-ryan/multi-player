import type {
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
  freezeTimer,
} from '../game';
import socket from '../socketClient';
import { handlePauseGame } from '../handlePauseGame';

const keyState: KeyState = {
  w: false,
  a: false,
  s: false,
  d: false,
};

let playerPaused: boolean = false; // if this player paused
let gameIsPaused: boolean = false; // if game is paused
let currentEndTime: number | null = null;

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
): void {
  container.innerHTML =
    '  <div id="container">\n' +
    '    <div id="score-container"></div>\n' +
    '    <div id="board">\n' +
    '      <div class="countdown"></div>\n' +
    '    </div>\n' +
    '  </div>';

  initBoard();

  const playerId: string | null = localStorage.getItem('playerId') || null;
  if (localStorage.getItem('inGame') && playerId) {
    socket.emit('game:rejoin', playerId);
    console.log('emited game:rejoin');
  }

  socket.on('game:start', (gameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    initElements(gameState);
  });

  socket.on('game:rejoin:success', (gameState: GameState) => {
    initElements(gameState);
  });

  socket.on('game:rejoin:failed', () => {
    navigate('Home');
  });

  socket.on('game:update', (gameState: GameState) => {
    const { players, coins, paused: incomingPauseUpdate, endTime } = gameState;
    updatePlayerElements(players);
    updateCoinElements(coins);
    updateScoreElements(players);

    if (gameIsPaused != incomingPauseUpdate && incomingPauseUpdate) {
      freezeTimer();
    }
    gameIsPaused = incomingPauseUpdate;

    if (endTime && endTime !== currentEndTime) {
      currentEndTime = endTime;
      initTimer(currentEndTime);
    }
  });

  socket.on('game:end', () => {
    localStorage.removeItem('inGame');
    console.log('Game Ended!');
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
  // Pause
  if (e.key === 'Escape') {
    playerPaused = !playerPaused;
    console.log('Game Paused:', playerPaused);
    handlePauseGame(playerPaused);
  }
  // Start Movement
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keyState) {
    if (gameIsPaused) return;
    keyState[key] = true;
    socket.emit('userInput', keyState);
  }
}

function handleKeyUp(e: KeyboardEvent): void {
  // Stop Movement
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keyState) {
    if (gameIsPaused) return;
    keyState[key] = false;
    socket.emit('userInput', keyState);
  }
}

function initElements(gameState: GameState) {
  const { players, coins, endTime } = gameState;

  if (endTime) {
    currentEndTime = endTime;
    initTimer(currentEndTime);
  }
  createPlayerElements(players);
  createCoinElements(coins);
  createScoreElements(players);
}
