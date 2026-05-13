import handlePlayerMovement from './handlePlayerMovement';

// Reuse board dimension defined in css
const styles = getComputedStyle(document.documentElement);
const BOARD_WIDTH = parseInt(styles.getPropertyValue('--board-width'));
const BOARD_HEIGHT = parseInt(styles.getPropertyValue('--board-height'));

const board = document.getElementById('board')!;
function resizeBoard() {
  const scale = Math.min(
    globalThis.innerWidth / BOARD_WIDTH,
    globalThis.innerHeight / BOARD_HEIGHT,
  );
  board.style.transform = `scale(${scale})`;
}
globalThis.addEventListener('resize', resizeBoard);
resizeBoard();

// Set player initial position
const player = document.getElementById('player')!;
const coordinates = {
  x: 50,
  y: 50,
};

// Keyboard Event Listeners and associated types from handlePlayerMovements
type MovementKeys = 'w' | 'a' | 's' | 'd';
const keys: Record<MovementKeys, boolean> = {
  w: false,
  a: false,
  s: false,
  d: false,
};

globalThis.addEventListener('keydown', (e: KeyboardEvent) => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keys) keys[key] = true;
});

globalThis.addEventListener('keyup', (e: KeyboardEvent) => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keys) keys[key] = false;
});

// Game Loop
let lastTime = performance.now();

function update(dt: number) {
  handlePlayerMovement(keys, coordinates, dt);
}

function render() {
  player.style.transform = `translate(${coordinates.x}px, ${coordinates.y}px)`;
}

function gameLoop(timestamp: number) {
  const dt = (timestamp - lastTime) / 1000;
  update(dt);
  render();
  lastTime = timestamp;
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
