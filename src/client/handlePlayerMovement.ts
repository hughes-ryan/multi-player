type MovementKeys = 'w'|'a'|'s'|'d';
const keys: Record<MovementKeys, boolean> = {
  w: false,
  a: false,
  s: false,
  d: false
};

// Keyboard Event Listeners
globalThis.addEventListener('keydown', (e: KeyboardEvent) => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keys) keys[key] = true;
});

globalThis.addEventListener('keyup', (e: KeyboardEvent) => {
  const key = e.key.toLowerCase() as MovementKeys;
  if (key in keys) keys[key] = false;
})

const playerSpeed:number = 1;
const diagonalSpeed:number = playerSpeed/ Math.sqrt(2);
function handlePlayerMovement() {
  //TODO replace coordinates with player's current coordinates
  const coordinates = {
    x: 0, //left-right
    y: 0, //up-down
  };

  if (keys.w) coordinates.y += playerSpeed; // up
  if (keys.s) coordinates.y -= playerSpeed; // down
  if (keys.a) coordinates.x -= playerSpeed; // left
  if (keys.d) coordinates.x += playerSpeed; // right

  // diagonal up-right
  if (keys.w && keys.d) {
    coordinates.x += diagonalSpeed;
    coordinates.y += diagonalSpeed;
  }
  // diagonal up-left
  if (keys.w && keys.a) {
    coordinates.x -= diagonalSpeed;
    coordinates.y += diagonalSpeed;
  }
  // diagonal down-left
  if (keys.s && keys.a) {
    coordinates.x -= diagonalSpeed;
    coordinates.y -= diagonalSpeed;
  }
  // diagonal down-right
  if (keys.s && keys.d) {
    coordinates.x += diagonalSpeed;
    coordinates.y -= diagonalSpeed;
  }
}

export default handlePlayerMovement;