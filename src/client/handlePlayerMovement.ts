import type { ActiveKeys, Coordinates } from '../shared/types';

const playerSpeed: number = 100;
const diagonalSpeed: number = playerSpeed / Math.sqrt(2);
function handlePlayerMovement(
  keys: ActiveKeys,
  coordinates: Coordinates,
  deltaTime: number,
): void {
  const verticalMovement: number = (keys.s ? 1 : 0) - (keys.w ? 1 : 0);
  const horizontalMovement: number = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);

  const speed: number =
    horizontalMovement !== 0 && verticalMovement !== 0
      ? diagonalSpeed
      : playerSpeed;

  coordinates.x += horizontalMovement * speed * deltaTime;
  coordinates.y += verticalMovement * speed * deltaTime;
}

export default handlePlayerMovement;
