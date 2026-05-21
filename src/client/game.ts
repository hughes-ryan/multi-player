import '../styling/game.css';
import type { MovementKeys, KeyState, Player } from '../shared/types';
import { getDeltaMovement } from './playerMovement';
import {
  handleCoinCollision,
  handleSolidEntityCollision,
} from './handleCollisions';
import './socketClient';
import { renderPlayer } from './renderWorld';
import { renderScore } from './renderUI';
import { renderTimer } from './renderUI';
import handleGameCountdown from './handleGameCountdown';

export function startGame(): void {
  // Reuse board dimension defined in CSS
  const styles: CSSStyleDeclaration = getComputedStyle(
    document.documentElement,
  );
  const BOARD_WIDTH: number = Number.parseInt(
    styles.getPropertyValue('--board-width'),
  );
  const BOARD_HEIGHT: number = Number.parseInt(
    styles.getPropertyValue('--board-height'),
  );

  const board: HTMLElement = document.getElementById('board')!;
  function resizeBoard(): void {
    const scale: number = Math.min(
      globalThis.innerWidth / BOARD_WIDTH,
      globalThis.innerHeight / BOARD_HEIGHT,
    );
    board.style.transform = `scale(${scale})`;
  }
  globalThis.addEventListener('resize', resizeBoard);
  resizeBoard();

  // Set player initial position
  const playerElement: HTMLElement = document.querySelector('.player')!;
  const player: Player = {
    element: playerElement,
    coordinates: { x: 50, y: 50 },
    score: 0,
    size: 50,
    id: '',
    input: {
      w: false,
      a: false,
      s: false,
      d: false,
    },
  };
  const scoreElement: HTMLElement = document.querySelector('.score')!;

  // Player Movement
  const keyState: KeyState = {
    w: false,
    a: false,
    s: false,
    d: false,
  };

  globalThis.addEventListener('keydown', (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase() as MovementKeys;
    if (key in keyState) keyState[key] = true;
  });

  globalThis.addEventListener('keyup', (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase() as MovementKeys;
    if (key in keyState) keyState[key] = false;
  });

  // Pause Game
  let gamePaused: boolean = false;
  globalThis.addEventListener('keydown', (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      gamePaused = !gamePaused;
      console.log('Game Paused:', gamePaused);
    }
  });

  function update(deltaTime: number): void {
    const { dx, dy } = getDeltaMovement(keyState, deltaTime);
    const wallElements: NodeListOf<HTMLElement> =
      document.querySelectorAll<HTMLElement>('.wall');
    const coinElements: NodeListOf<HTMLElement> =
      document.querySelectorAll<HTMLElement>('.coin');
    // Update X
    player.coordinates.x += dx;
    handleSolidEntityCollision(player, 'x', dx, wallElements);
    // Update Y
    player.coordinates.y += dy;
    handleSolidEntityCollision(player, 'y', dy, wallElements);

    handleCoinCollision(player, coinElements);
  }

  // Timer
  const timerElement: HTMLElement = document.querySelector('.countdown')!;
  let timeRemaining: number = 0;
  handleGameCountdown((remaining: number) => {
    timeRemaining = remaining;
  });

  // Game Loop
  let lastTime: number = performance.now();

  function gameLoop(timestamp: number): void {
    const deltaTime: number = (timestamp - lastTime) / 1000;
    update(deltaTime);
    renderPlayer(player);
    renderScore(scoreElement, player);
    renderTimer(timerElement, timeRemaining);
    lastTime = timestamp;
    requestAnimationFrame(gameLoop);
  }
  requestAnimationFrame(gameLoop);
}
