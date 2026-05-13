import '../styling/game.css';
import type { MovementKeys, ActiveKeys, Coordinates } from '../shared/types';
import handlePlayerMovement from './handlePlayerMovement';
import checkAABBCollision from './checkAABBCollision';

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
const player: HTMLElement = document.getElementById('player')!;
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
  handlePlayerMovement(keys, coordinates, deltaTime);
}

// Collisions
function checkCollision(): void {
  const playerRect = player.getBoundingClientRect();
  const walls = document.getElementsByClassName('wall');
  for (const wall of walls) {
    const wallRect = wall.getBoundingClientRect();
    if (checkAABBCollision(playerRect, wallRect)) {
      console.log('Colliding!');
    }
  }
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
  checkCollision();
  lastTime = timestamp;
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
