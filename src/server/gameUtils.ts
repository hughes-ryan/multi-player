import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  COIN_SIZE,
  PLAYER_SPEED,
  SPAWN_BUFFER,
} from '../shared/gameConfig';
import type {
  Coordinates,
  GameEntity,
  HitBox,
  KeyState,
  Player,
} from '../shared/types';

// Collision

export function getEntityHitBox(entity: GameEntity): HitBox {
  const half = entity.size / 2;
  return {
    left: entity.coordinates.x - half,
    right: entity.coordinates.x + half,
    top: entity.coordinates.y - half,
    bottom: entity.coordinates.y + half,
  };
}

export function expandHitBox(hitBox: HitBox): HitBox {
  return {
    left: hitBox.left - SPAWN_BUFFER,
    right: hitBox.right + SPAWN_BUFFER,
    top: hitBox.top - SPAWN_BUFFER,
    bottom: hitBox.bottom + SPAWN_BUFFER,
  };
}

export function checkAABBCollision(hitBoxA: HitBox, hitBoxB: HitBox): boolean {
  return (
    hitBoxA.left < hitBoxB.right &&
    hitBoxA.right > hitBoxB.left &&
    hitBoxA.top < hitBoxB.bottom &&
    hitBoxA.bottom > hitBoxB.top
  );
}

// Spawning

function getRandomCoordinate(
  entitySize: number,
  boundaryDimension: number,
): number {
  return Math.floor(
    Math.random() *
      (Math.floor(boundaryDimension - entitySize / 2) -
        Math.ceil(entitySize / 2) +
        1) +
      Math.ceil(entitySize / 2),
  );
}

export function generateCoinCoordinates(): Coordinates {
  const margin: number = 5;
  const x = getRandomCoordinate(COIN_SIZE + margin, BOARD_WIDTH - margin);
  const y = getRandomCoordinate(COIN_SIZE + 5 + margin, BOARD_HEIGHT - margin);
  return { x, y };
}

export const playerSpawnPositions: Coordinates[] = [
  { x: 50, y: 50 },
  { x: 50, y: BOARD_HEIGHT - 50 },
  { x: BOARD_WIDTH - 50, y: 50 },
  { x: BOARD_WIDTH - 50, y: BOARD_HEIGHT - 50 },
];

// Position/Movement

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

export function keepWithinBounds(player: Player): void {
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
