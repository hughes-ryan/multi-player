import type { Coordinates, KeyState, Player } from '../../shared/types';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  PLAYER_BASE_SPEED,
  PLAYER_BOOSTED_SPEED,
} from '../../shared/gameConfig';

export const playerSpawnPositions: Coordinates[] = [
  { x: 50, y: 50 },
  { x: BOARD_WIDTH - 50, y: 50 },
  { x: 50, y: BOARD_HEIGHT - 50 },
  { x: BOARD_WIDTH - 50, y: BOARD_HEIGHT - 50 },
];

export function getDeltaMovement(
  keyState: KeyState,
  deltaTime: number,
  playerSpeed: number,
): { dx: number; dy: number } {
  const diagonalSpeed: number = playerSpeed / Math.sqrt(2);

  const verticalMovement = (keyState.s ? 1 : 0) - (keyState.w ? 1 : 0);
  const horizontalMovement = (keyState.d ? 1 : 0) - (keyState.a ? 1 : 0);

  const speed =
    horizontalMovement !== 0 && verticalMovement !== 0
      ? diagonalSpeed
      : playerSpeed;

  const dx: number = horizontalMovement * speed * deltaTime;
  const dy: number = verticalMovement * speed * deltaTime;
  return { dx, dy };
}

export function updatePlayerPosition(
  deltaTime: number,
  players: Player[],
): void {
  const clampedDeltaTime = Math.min(deltaTime, 0.1);
  for (const player of players) {
    const isBoosted =
      player.speedBoostEndTime !== null &&
      player.speedBoostEndTime > Date.now();
    const { dx, dy } = getDeltaMovement(
      player.input,
      clampedDeltaTime,
      isBoosted ? PLAYER_BOOSTED_SPEED : PLAYER_BASE_SPEED,
    );
    player.coordinates.x += dx;
    player.coordinates.y += dy;
    keepWithinBounds(player);
  }
}

export function resetPlayerInput(player: Player): void {
  player.input = { w: false, a: false, s: false, d: false };
}

function keepWithinBounds(player: Player): void {
  const half = player.size / 2;
  player.coordinates.x = Math.max(
    half,
    Math.min(BOARD_WIDTH - half, player.coordinates.x),
  );
  player.coordinates.y = Math.max(
    half,
    Math.min(BOARD_HEIGHT - half, player.coordinates.y),
  );
}
