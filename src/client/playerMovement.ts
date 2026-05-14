import type { ActiveKeys } from '../shared/types';

type DeltaDistance = {
  dx: number;
  dy: number;
};

const playerSpeed: number = 200;
const diagonalSpeed: number = playerSpeed / Math.sqrt(2);

export function getDeltaMovement(
  keys: ActiveKeys,
  deltaTime: number,
): DeltaDistance {
  const verticalMovement = (keys.s ? 1 : 0) - (keys.w ? 1 : 0);
  const horizontalMovement = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);

  const speed =
    horizontalMovement !== 0 && verticalMovement !== 0
      ? diagonalSpeed
      : playerSpeed;

  const dx: number = horizontalMovement * speed * deltaTime;
  const dy: number = verticalMovement * speed * deltaTime;
  return { dx, dy };
}
