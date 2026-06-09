import type { GameEntity, HitBox } from '../../shared/types';

export function getEntityHitBox(entity: GameEntity): HitBox {
  const half = entity.size / 2;
  return {
    left: entity.coordinates.x - half,
    right: entity.coordinates.x + half,
    top: entity.coordinates.y - half,
    bottom: entity.coordinates.y + half,
  };
}

export function expandHitBox(hitBox: HitBox, buffer: number): HitBox {
  return {
    left: hitBox.left - buffer,
    right: hitBox.right + buffer,
    top: hitBox.top - buffer,
    bottom: hitBox.bottom + buffer,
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
