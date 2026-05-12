// Reuse board dimension defined in css
const styles = getComputedStyle(document.documentElement);
const BOARD_WIDTH = parseInt(styles.getPropertyValue('--board-width'));
const BOARD_HEIGHT = parseInt(styles.getPropertyValue('--board-height'));

const board = document.getElementById('board');

function resizeBoard() {
  const scale = Math.min(
    globalThis.innerWidth / BOARD_WIDTH,
    globalThis.innerHeight / BOARD_HEIGHT,
  );
  if (!board) throw new Error('Board element not found');
  board.style.transform = `scale(${scale})`;
}
globalThis.addEventListener('resize', resizeBoard);
resizeBoard();
