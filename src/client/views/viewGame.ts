import type {
  GameState,
  KeyState,
  MovementKeys,
  RouteName,
} from '../../shared/types';
import '../../styling/game.css';
import '../../styling/menu.css';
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
  clearElements,
} from '../game';
import socket from '../socketClient';
import { handlePauseGame } from '../handlePauseGame';
import { overlayEndScreen } from './overlayEndScreen';
import { overlayPauseMenu } from './overlayPauseMenu';

let keyState: KeyState = {
  w: false,
  a: false,
  s: false,
  d: false,
};

let thisPlayerPaused: boolean = false; // if this player paused
let gameIsPaused: boolean = false; // if game is paused
let currentEndTime: number | null = null;
let isGameOver: boolean;

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
): void {
  container.innerHTML = `<div id="container">
        <div id="score-container"></div>
        <div id="board">
          <div class="countdown"></div>
        </div>
        <section id="menu"></section>
      </div>`;

  initBoard();

  const menu = container.querySelector<HTMLElement>('#menu');

  const playerId: string | null = localStorage.getItem('playerId') || null;
  if (localStorage.getItem('inGame') && playerId) {
    socket.emit('game:rejoin', playerId);
  }

  socket.on('game:start', (gameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    clearElements();
    initElements(gameState);
    isGameOver = false;
    keyState = {
      w: false,
      a: false,
      s: false,
      d: false,
    };
    socket.emit('userInput', keyState);
  });

  socket.on('game:rejoin:success', (gameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    clearElements();
    initElements(gameState);
    isGameOver = false;
  });

  socket.on('game:rejoin:failed', () => {
    navigate('Home');
  });

  socket.on('game:update', (gameState: GameState & { pausedBy?: string }) => {
    const {
      players,
      coins,
      paused: incomingPauseUpdate,
      endTime,
      pausedBy,
    } = gameState;
    updatePlayerElements(players);
    updateCoinElements(coins);
    updateScoreElements(players);

    if (gameIsPaused != incomingPauseUpdate && incomingPauseUpdate) {
      freezeTimer();
      if (menu && pausedBy) overlayPauseMenu(menu, navigate, pausedBy);
      keyState = {
        w: false,
        a: false,
        s: false,
        d: false,
      };
      socket.emit('userInput', keyState);
    } else if (gameIsPaused != incomingPauseUpdate && !incomingPauseUpdate) {
      if (menu) menu.innerHTML = '';
    }
    gameIsPaused = incomingPauseUpdate;

    if (endTime && endTime !== currentEndTime) {
      currentEndTime = endTime;
      initTimer(currentEndTime);
    }
  });

  socket.on('game:end', (gameState) => {
    localStorage.removeItem('inGame');
    console.log('Game Ended!');
    isGameOver = true;
    if (isGameOver && menu && gameState.players)
      overlayEndScreen(menu, navigate, gameState.players);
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
  if (isGameOver) return;
  // Pause
  if (e.key === 'Escape') {
    if (gameIsPaused && !thisPlayerPaused) {
      return;
    }
    thisPlayerPaused = true;
    console.log('Game Paused:', thisPlayerPaused);
    handlePauseGame(gameIsPaused);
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
  if (isGameOver) return;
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
