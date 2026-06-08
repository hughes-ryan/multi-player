import type {
  GameState,
  KeyState,
  MovementKeys,
  GameRejoinResponse,
  RouteName,
  PlayerSnapshot,
  Coordinates,
  PausedPlayer,
} from '../../../shared/types';
import './styling/game.css';
import './styling/overlayScreens.css';
import socket, { playerId } from '../../network/socketClient';
import { pauseOrResumeGame } from '../systems/pauseOrResumeGame';
import { mountEndScreen } from './overlays/mountEndScreen';
import { mountPauseScreen } from './overlays/mountPauseScreen';
import { RenderOrchestrator } from '../../render/RenderGameOrchestrator';
import { resetKeyState } from '../systems/keyboardInput';
import { TICK_RATE } from '../../../shared/gameConfig';
import { mountCountdownScreen } from './overlays/mountCountdownScreen';

// Sound Effects
const gameStartSound = new Audio('/sounds/game-start.mp3');
gameStartSound.preload = 'auto';
const gameEndSound = new Audio('/sounds/game-end.mp3');
gameEndSound.preload = 'auto';
const coinPickupSound = new Audio('/sounds/coin-pickup.mp3');
coinPickupSound.preload = 'auto';
const gamePausedSound = new Audio('/sounds/game-paused.mp3');
gamePausedSound.preload = 'auto';
const gameUnpausedSound = new Audio('/sounds/game-unpaused.mp3');
gameUnpausedSound.preload = 'auto';
const notificationSound = new Audio('/sounds/notification.mp3');
notificationSound.preload = 'auto';

// Variables
let orchestrator: RenderOrchestrator | null = null;
let previousSnapshot: GameState | null = null;
let currentSnapshot: GameState | null = null;
let lastUpdateTime: number | null = null;
let animationFrameId: number;
let thisPlayersScore = 0;
let gameStartCountdownInterval: NodeJS.Timeout | null = null;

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
    gameStartSound.currentTime = 0;
    gameStartSound
      .play()
      .catch((err) => console.error('Audio play failed:', err));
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
            if (pausedBy.playerId === playerId) thisPlayerPaused = true;
            if (overlay) mountPauseScreen(overlay, navigate, pausedBy);
            orchestrator?.onPause();
            gameIsPaused = true;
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
          coinPickupSound.currentTime = 0;
          coinPickupSound
            .play()
            .catch((err) => console.error('Audio play failed:', err));
        }
      }
    }
  });

  socket.on('game:paused', (pausedBy: PausedPlayer) => {
    keyState = resetKeyState();
    if (overlay) mountPauseScreen(overlay, navigate, pausedBy);
    orchestrator?.onPause();
    gameIsPaused = true;
    console.log(`Game paused by ${pausedBy.playerName}`);
    gamePausedSound.currentTime = 0;
    gamePausedSound
      .play()
      .catch((err) => console.error('Audio play failed:', err));
  });

  socket.on('game:resumed', (endTime: number) => {
    if (overlay) overlay.innerHTML = '';
    orchestrator?.onResume(endTime);
    gameIsPaused = false;
    console.log('Game resumed');
    gameUnpausedSound.currentTime = 0;
    gameUnpausedSound
      .play()
      .catch((err) => console.error('Audio play failed:', err));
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
    gameEndSound.currentTime = 0;
    gameEndSound
      .play()
      .catch((err) => console.error('Audio play failed:', err));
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
    notificationSound.currentTime = 0;
    notificationSound
      .play()
      .catch((err) => console.error('Audio play failed:', err));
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
  cancelAnimationFrame(animationFrameId);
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
