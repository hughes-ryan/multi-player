import type {
  GameState,
  KeyState,
  MovementKeys,
  RejoinResponse,
  RouteName,
} from '../../../shared/types';
import './styling/game.css';
import './styling/overlayScreens.css';
import socket from '../../network/socketClient';
import { pauseOrResumeGame } from '../systems/pauseOrResumeGame';
import { mountEndScreen } from './overlays/mountEndScreen';
import { mountPauseScreen } from './overlays/mountPauseScreen';

import { RenderOrchestrator } from '../../render/RenderGameOrchestrator';
import { resetKeyState } from '../systems/keyboardInput';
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
  container.innerHTML = `<div id="game">
        <div id="board"></div>
        <div class="countdown"></div>
        <div id="score-container"></div>
        <div id="screen-overlay"></div>
      </div>`;

  orchestrator = new RenderOrchestrator();
  orchestrator.mount();

  const overlay = container.querySelector<HTMLElement>('#screen-overlay');

  const playerId: string | null = localStorage.getItem('playerId') || null;
  if (localStorage.getItem('inGame') && playerId) {
    socket.emit('game:rejoin:request', playerId);
  }

  socket.on('game:started', (gameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    orchestrator?.onStartOrRejoin(gameState);

    // reset movement
    isGameOver = false;
    keyState = resetKeyState();
  });

  socket.on(
    'game:rejoin:response',
    ({ success, gameState }: RejoinResponse) => {
      if (success) {
        localStorage.setItem('inGame', 'true');
        if (gameState) orchestrator?.onStartOrRejoin(gameState);
        isGameOver = false;
      } else {
        navigate('Home');
      }
    },
  );

  socket.on('game:update', (gameState: GameState) => {
    const { paused: incomingPauseUpdate, pausedBy } = gameState;
    orchestrator?.onUpdate(gameState);
    if (overlay && pausedBy) mountPauseScreen(overlay, navigate, pausedBy);
    // clear pause menu on resume
    if (gameIsPaused != incomingPauseUpdate && !incomingPauseUpdate) {
      if (overlay) overlay.innerHTML = '';
    }
    gameIsPaused = incomingPauseUpdate;
    // reset movement
    if (gameIsPaused) {
      keyState = resetKeyState();
    }
  });

  socket.on('game:end', (gameState) => {
    localStorage.removeItem('inGame');
    console.log('Game Ended!');
    isGameOver = true;
    if (isGameOver && overlay && gameState.players)
      mountEndScreen(overlay, navigate, gameState.players);
  });

  addKeyboardListeners();
}

export function unmount() {
  socket.off('game:started');
  socket.off('game:update');
  socket.off('game:end');
  removeKeyboardListeners();
  orchestrator?.unmount();
}

// TODO move below listener functions and logic to keyboardInput.ts

function addKeyboardListeners(): void {
  globalThis.addEventListener('keydown', handleKeyDown);
  globalThis.addEventListener('keyup', handleKeyUp);
}

function removeKeyboardListeners(): void {
  globalThis.removeEventListener('keydown', handleKeyDown);
  globalThis.removeEventListener('keyup', handleKeyUp);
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
    socket.emit('game:input', keyState);
  }
}

function handleKeyUp(e: KeyboardEvent): void {
  if (isGameOver) return;
  // Stop Movement
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keyState) {
    if (gameIsPaused) return;
    keyState[key] = false;
    socket.emit('game:input', keyState);
  }
}
