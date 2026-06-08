import type { KeyState } from '../../../shared/types';
import { PLAYER_BASE_SPEED } from '../../../shared/gameConfig';

type DeltaDistance = {
  dx: number;
  dy: number;
};

const diagonalSpeed: number = PLAYER_BASE_SPEED / Math.sqrt(2);

export function getDeltaMovement(
  keys: KeyState,
  deltaTime: number,
): DeltaDistance {
  const verticalMovement = (keys.s ? 1 : 0) - (keys.w ? 1 : 0);
  const horizontalMovement = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);

  const speed =
    horizontalMovement !== 0 && verticalMovement !== 0
      ? diagonalSpeed
      : PLAYER_BASE_SPEED;

  const dx: number = horizontalMovement * speed * deltaTime;
  const dy: number = verticalMovement * speed * deltaTime;
  return { dx, dy };
}
