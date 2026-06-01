import type {
  GameState,
  KeyState,
  MovementKeys,
  GameRejoinResponse,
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

  const lobbyId = localStorage.getItem('lobbyId');
  if (
    lobbyId &&
    localStorage.getItem('inGame') &&
    localStorage.getItem('playerId')
  ) {
    socket.emit('game:rejoin', lobbyId);
  }

  socket.on('game:started', (gameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    orchestrator?.onStartOrRejoin(gameState);

    // reset movement
    isGameOver = false;
    keyState = resetKeyState();
  });

  socket.on('game:rejoined', ({ success, gameState }: GameRejoinResponse) => {
    if (success) {
      if (gameState) orchestrator?.onStartOrRejoin(gameState);
      isGameOver = false;
    } else {
      localStorage.removeItem('inGame');
      localStorage.removeItem('lobbyId');
      navigate('Home');
    }
  });

  socket.on('game:update', (gameState: GameState) => {
    orchestrator?.onUpdate(gameState);
  });

  socket.on('game:paused', (playerId: string) => {
    keyState = resetKeyState();
    if (overlay) mountPauseScreen(overlay, navigate, playerId);
    orchestrator?.onPause();
    gameIsPaused = true;
    console.log(`Game paused by ${playerId.substring(0, 3)}`);
  });

  socket.on('game:resumed', (endTime: number) => {
    if (overlay) overlay.innerHTML = '';
    orchestrator?.onResume(endTime);
    gameIsPaused = false;
    console.log('Game resumed');
  });

  socket.on('game:ended', (gameState) => {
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
  socket.off('game:rejoined');
  socket.off('game:update');
  socket.off('game:ended');
  socket.off('game:paused');
  socket.off('game:resumed');
  socket.off('game:launch');
  socket.off('lobby:deleted');
  removeKeyboardListeners();
  orchestrator?.unmount();
  gameIsPaused = false;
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
  // Pause/Resume
  if (e.key === 'Escape') {
    if (gameIsPaused && !thisPlayerPaused) return;
    thisPlayerPaused = true;
    pauseOrResumeGame(gameIsPaused);
    console.log(
      gameIsPaused ? 'Game resume requested' : 'Game pause requested',
    );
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
