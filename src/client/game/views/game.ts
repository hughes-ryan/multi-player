import type {
  GameState,
  KeyState,
  MovementKeys,
  RouteName,
} from '../../../shared/types';
import './styling/game.css';
import './styling/menu.css';
import socket from '../../network/socketClient';
import { pauseOrResumeGame } from '../systems/pauseOrResumeGame';
import { mountEndScreen } from './overlays/mountEndScreen';
import { mountPauseScreen } from './overlays/mountPauseScreen';

import { RenderOrchestrator } from '../../render/renderGameOrchestrator';
let orchestrator: RenderOrchestrator | null = null;

let keyState: KeyState = {
  w: false,
  a: false,
  s: false,
  d: false,
};

let thisPlayerPaused: boolean = false;
let gameIsPaused: boolean = false;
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

  orchestrator = new RenderOrchestrator();
  orchestrator.mount();

  const menu = container.querySelector<HTMLElement>('#menu');

  const playerId: string | null = localStorage.getItem('playerId') || null;
  if (localStorage.getItem('inGame') && playerId) {
    socket.emit('game:rejoin', playerId);
  }

  socket.on('game:start', (gameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    orchestrator?.onStartOrRejoin(gameState);

    // reset movement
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
    orchestrator?.onStartOrRejoin(gameState);
    isGameOver = false;
  });

  socket.on('game:rejoin:failed', () => {
    navigate('Home');
  });

  socket.on('game:update', (gameState: GameState & { pausedBy?: string }) => {
    const { paused: incomingPauseUpdate, pausedBy } = gameState;
    orchestrator?.onUpdate(gameState);
    if (menu && pausedBy) mountPauseScreen(menu, navigate, pausedBy);
    // clear pause menu on resume
    if (gameIsPaused != incomingPauseUpdate && !incomingPauseUpdate) {
      if (menu) menu.innerHTML = '';
    }
    gameIsPaused = incomingPauseUpdate;
    // reset movement
    if (gameIsPaused) {
      keyState = { w: false, a: false, s: false, d: false };
      socket.emit('userInput', keyState);
    }
  });

  socket.on('game:end', (gameState) => {
    localStorage.removeItem('inGame');
    console.log('Game Ended!');
    isGameOver = true;
    if (isGameOver && menu && gameState.players)
      mountEndScreen(menu, navigate, gameState.players);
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
  orchestrator?.unmount();
}

function handleKeyDown(e: KeyboardEvent): void {
  if (isGameOver) return;
  // Pause
  if (e.key === 'Escape') {
    if (gameIsPaused && !thisPlayerPaused) return;
    thisPlayerPaused = true;
    pauseOrResumeGame(gameIsPaused);
    console.log('Game Paused:', thisPlayerPaused);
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
