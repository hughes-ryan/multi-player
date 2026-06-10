import type {
  GameState,
  KeyState,
  GameRejoinResponse,
  RouteName,
  PausedPlayer,
} from '../../../shared/types';
import './styling/game.css';
import './styling/overlayScreens.css';
import socket, { playerId } from '../../network/socketClient';
import { mountEndScreen } from './overlays/mountEndScreen';
import { mountPauseScreen } from './overlays/mountPauseScreen';
import { RenderOrchestrator } from '../../render/RenderGameOrchestrator';
import {
  resetKeyState,
  setUpKeyboardListeners,
} from '../systems/keyboardInput';
import { mountCountdownScreen } from './overlays/mountCountdownScreen';
import { SoundManager } from '../systems/SoundManager';
import { startGameLoop } from '../systems/gameLoop';

// Sound Manager
const soundManager = new SoundManager({
  gameStart: '/sounds/game-start.mp3',
  gameEnd: '/sounds/game-end.mp3',
  coinPickup: '/sounds/coin-pickup.mp3',
  gamePaused: '/sounds/game-paused.mp3',
  gameUnpaused: '/sounds/game-unpaused.mp3',
  notification: '/sounds/notification.mp3',
});

// Variables
let orchestrator: RenderOrchestrator | null = null;
let currentScore = 0;
let gameStartCountdownInterval: NodeJS.Timeout | null = null;
let cleanupKeyboardListeners: (() => void) | null = null;
let cleanupGameLoop: (() => void) | null = null;
const gameState = {
  currentSnapshot: null as GameState | null,
  previousSnapshot: null as GameState | null,
  lastUpdateTime: null as number | null,
};
const getCurrentSnapshot = () => gameState.currentSnapshot;
const getPreviousSnapshot = () => gameState.previousSnapshot;
const getLastUpdateTime = () => gameState.lastUpdateTime;
let keyState: KeyState = {
  w: false,
  a: false,
  s: false,
  d: false,
};

let isGamePaused: boolean = false;
let isGameOver: boolean;

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
): void {
  container.innerHTML = `<div id="game">
        <div id="board">
          <div id="entity-container"></div>
          <div class="countdown"></div>
          <div id="score-container"></div>
        </div>
        <div id="screen-overlay"></div>
        <div id="announcement-overlay"></div>
      </div>`;

  orchestrator = new RenderOrchestrator();
  orchestrator.mount();
  cleanupKeyboardListeners = setUpKeyboardListeners(
    keyState,
    () => isGameOver,
    () => isGamePaused,
  );
  isGameOver = false;

  const overlay = container.querySelector<HTMLElement>('#screen-overlay');
  if (overlay && !localStorage.getItem('inGame'))
    gameStartCountdownInterval = mountCountdownScreen(overlay);

  const lobbyId = localStorage.getItem('lobbyId');
  if (
    lobbyId &&
    localStorage.getItem('inGame') &&
    localStorage.getItem('playerId')
  ) {
    socket.emit('game:rejoin', lobbyId);
  }

  socket.on('game:launch', () => {
    navigate('Game');
  });

  socket.on('game:started', (incomingGameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    onStartRejoin(incomingGameState);
    isGameOver = false;
    keyState = resetKeyState();
    if (overlay) {
      if (gameStartCountdownInterval) {
        clearInterval(gameStartCountdownInterval);
        gameStartCountdownInterval = null;
      }
      overlay.innerHTML = '';
    }
    soundManager.play('gameStart');
  });

  socket.on(
    'game:rejoined',
    ({
      success,
      gameState: incomingGameState,
      pausedBy,
    }: GameRejoinResponse) => {
      if (success) {
        if (incomingGameState) {
          onStartRejoin(incomingGameState);
          if (pausedBy) {
            if (overlay) mountPauseScreen(overlay, navigate, pausedBy);
            orchestrator?.onPause();
            isGamePaused = true;
          }
        }
        isGameOver = false;
      } else {
        localStorage.removeItem('inGame');
        localStorage.removeItem('lobbyId');
        navigate('Home');
      }
    },
  );

  socket.on('game:update', (incomingGameState: GameState) => {
    gameState.previousSnapshot = gameState.currentSnapshot;
    gameState.currentSnapshot = incomingGameState;
    gameState.lastUpdateTime = Date.now();

    for (const player of incomingGameState.players.values()) {
      if (playerId === player.id) {
        if (currentScore !== player.score) {
          currentScore = player.score;
          soundManager.play('coinPickup');
        }
      }
    }
  });

  socket.on('game:paused', (pausedBy: PausedPlayer) => {
    keyState = resetKeyState();
    if (overlay) mountPauseScreen(overlay, navigate, pausedBy);
    orchestrator?.onPause();
    isGamePaused = true;
    console.log(`Game paused by ${pausedBy.playerName}`);
    soundManager.play('gamePaused');
  });

  socket.on('game:resumed', (endTime: number) => {
    if (overlay) overlay.innerHTML = '';
    orchestrator?.onResume(endTime);
    isGamePaused = false;
    console.log('Game resumed');
    soundManager.play('gameUnpaused');
  });

  socket.on('game:ended', (incomingGameState) => {
    localStorage.removeItem('inGame');
    console.log('Game Ended!');
    gameState.currentSnapshot = null;
    gameState.previousSnapshot = null;
    isGamePaused = false;
    isGameOver = true;
    if (cleanupGameLoop) cleanupGameLoop();
    cleanupGameLoop = null;
    if (cleanupKeyboardListeners) cleanupKeyboardListeners();
    cleanupKeyboardListeners = null;
    if (isGameOver && overlay && incomingGameState)
      mountEndScreen(overlay, navigate, incomingGameState);
    soundManager.play('gameEnd');
  });

  socket.on('lobby:deleted', () => {
    localStorage.removeItem('lobbyId');
    localStorage.removeItem('inGame');
    navigate('Home');
  });

  socket.on('game:announce', (message: string) => {
    console.log(message);
    orchestrator?.onAnnouncement(message);
    soundManager.play('notification');
  });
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
  if (cleanupKeyboardListeners) cleanupKeyboardListeners();
  cleanupKeyboardListeners = null;
  orchestrator?.unmount();
  isGamePaused = false;
}

function onStartRejoin(incomingGameState: GameState) {
  orchestrator?.onStartOrRejoin(incomingGameState);
  gameState.currentSnapshot = incomingGameState;
  gameState.previousSnapshot = incomingGameState;
  gameState.lastUpdateTime = Date.now();
  if (orchestrator) {
    cleanupGameLoop = startGameLoop(
      orchestrator,
      () => getCurrentSnapshot(),
      () => getPreviousSnapshot(),
      () => getLastUpdateTime(),
    );
  }
}
