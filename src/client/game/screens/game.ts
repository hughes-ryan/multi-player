import type {
  GameState,
  KeyState,
  GameRejoinResponse,
  RouteName,
  PlayerSnapshot,
  Coordinates,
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
import { TICK_RATE } from '../../../shared/gameConfig';
import { mountCountdownScreen } from './overlays/mountCountdownScreen';
import { SoundManager } from '../systems/SoundManager';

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
let previousSnapshot: GameState | null = null;
let currentSnapshot: GameState | null = null;
let lastUpdateTime: number | null = null;
let animationFrameId: number;
let thisPlayersScore = 0;
let gameStartCountdownInterval: NodeJS.Timeout | null = null;
let cleanUpKeyboardListeners: () => void;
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

  cleanUpKeyboardListeners = setUpKeyboardListeners(
    keyState,
    () => isGameOver,
    () => isGamePaused,
  );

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

  socket.on('game:started', (gameState: GameState) => {
    localStorage.setItem('inGame', 'true');
    orchestrator?.onStartOrRejoin(gameState);
    currentSnapshot = gameState;
    previousSnapshot = gameState;
    animationFrameId = requestAnimationFrame(gameLoop);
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
    ({ success, gameState, pausedBy }: GameRejoinResponse) => {
      if (success) {
        if (gameState) {
          orchestrator?.onStartOrRejoin(gameState);
          currentSnapshot = gameState;
          previousSnapshot = gameState;
          animationFrameId = requestAnimationFrame(gameLoop);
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

  socket.on('game:update', (gameState: GameState) => {
    currentSnapshot = previousSnapshot;
    previousSnapshot = gameState;
    lastUpdateTime = Date.now();

    for (const player of gameState.players.values()) {
      if (playerId === player.id) {
        if (thisPlayersScore !== player.score) {
          thisPlayersScore = player.score;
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

  socket.on('game:ended', (gameState) => {
    localStorage.removeItem('inGame');
    console.log('Game Ended!');
    currentSnapshot = null;
    previousSnapshot = null;
    isGameOver = true;
    cancelAnimationFrame(animationFrameId);
    if (isGameOver && overlay && gameState)
      mountEndScreen(overlay, navigate, gameState);
    soundManager.play('gameEnd');
    thisPlayersScore = 0;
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
  cleanUpKeyboardListeners();
  orchestrator?.unmount();
  isGamePaused = false;
  cancelAnimationFrame(animationFrameId);
}

function gameLoop(): void {
  if (currentSnapshot && previousSnapshot && lastUpdateTime) {
    const alpha = Math.min(
      (Date.now() - lastUpdateTime) / (1000 / TICK_RATE),
      1,
    );
    const interpolatedPlayers = interpolatePlayers(
      currentSnapshot.players,
      previousSnapshot.players,
      alpha,
    );
    orchestrator?.onUpdate({
      ...previousSnapshot,
      players: interpolatedPlayers,
    });
  }
  animationFrameId = requestAnimationFrame(gameLoop);
}

function interpolatePlayers(
  previousPlayers: PlayerSnapshot[],
  currentPlayers: PlayerSnapshot[],
  alpha: number,
): PlayerSnapshot[] {
  // creating a map of players in last snapshot for efficient look-up
  const previousPlayersMap = new Map<string, PlayerSnapshot>();
  for (const player of previousPlayers) {
    previousPlayersMap.set(player.id, player);
  }

  const interpolatedPlayers: PlayerSnapshot[] = [];
  for (const currentPlayer of currentPlayers) {
    const previousPlayer: PlayerSnapshot | undefined = previousPlayersMap.get(
      currentPlayer.id,
    );
    if (!previousPlayer) {
      interpolatedPlayers.push(currentPlayer);
      continue;
    }
    const interpolatedCoordinates: Coordinates = {
      x:
        previousPlayer.coordinates.x +
        (currentPlayer.coordinates.x - previousPlayer.coordinates.x) * alpha,
      y:
        previousPlayer.coordinates.y +
        (currentPlayer.coordinates.y - previousPlayer.coordinates.y) * alpha,
    };
    interpolatedPlayers.push({
      ...currentPlayer,
      coordinates: interpolatedCoordinates,
    });
  }
  return interpolatedPlayers;
}
