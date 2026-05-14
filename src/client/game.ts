import '../styling/game.css';
import type { MovementKeys, ActiveKeys, Coordinates } from '../shared/types';
import { getDeltaMovement } from './playerMovement';
import { handleEntityCollision } from './handleCollisions';

// Reuse board dimension defined in CSS
const styles: CSSStyleDeclaration = getComputedStyle(document.documentElement);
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
const player: HTMLElement = document.querySelector('.player')!;
const coordinates: Coordinates = {
  x: 50,
  y: 50,
};

// Player Movement
const keys: ActiveKeys = {
  w: false,
  a: false,
  s: false,
  d: false,
};

globalThis.addEventListener('keydown', (e: KeyboardEvent): void => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keys) keys[key] = true;
});

globalThis.addEventListener('keyup', (e: KeyboardEvent): void => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keys) keys[key] = false;
});

function update(deltaTime: number): void {
  const { dx, dy } = getDeltaMovement(keys, deltaTime);
  const wallElements: NodeListOf<HTMLElement> =
    document.querySelectorAll<HTMLElement>('.wall');
  const coinElements: NodeListOf<HTMLElement> =
    document.querySelectorAll<HTMLElement>('.coin');
  // Update X
  coordinates.x += dx;
  handleEntityCollision(
    player,
    coordinates,
    'x',
    dx,
    wallElements,
    'solidEntity',
  );
  // Update Y
  coordinates.y += dy;
  handleEntityCollision(
    player,
    coordinates,
    'y',
    dy,
    wallElements,
    'solidEntity',
  );

  handleEntityCollision(player, coordinates, 'x', dx, coinElements, 'coin');
}

// Game Loop
let lastTime: number = performance.now();

function render(): void {
  player.style.transform = `translate(${coordinates.x}px, ${coordinates.y}px)`;
}

function gameLoop(timestamp: number): void {
  const deltaTime: number = (timestamp - lastTime) / 1000;
  update(deltaTime);
  render();
  lastTime = timestamp;
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
