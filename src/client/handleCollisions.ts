import type { Coordinates, EntityType, HitBox } from '../shared/types';
import { getEntityHitBox, getPlayerHitBox } from './getHitBox';

function checkAABBCollision(player: HitBox, object: HitBox): boolean {
  return (
    player.left < object.right &&
    player.right > object.left &&
    player.top < object.bottom &&
    player.bottom > object.top
  );
}

export function handleEntityCollision(
  player: HTMLElement,
  coordinates: Coordinates,
  axis: 'x' | 'y',
  delta: number,
  entities: NodeListOf<HTMLElement>,
  entityType: EntityType,
): void {
  for (const entity of entities) {
    const entityHitBox: HitBox = getEntityHitBox(entity);
    const playerHitBox: HitBox = getPlayerHitBox(player, coordinates);

    if (!checkAABBCollision(playerHitBox, entityHitBox)) continue;

    // for coins
    if (entityType === 'coin') {
      console.log('coin earned!');
      entity.remove();
      continue;
    }

    // for solid entities
    if (axis === 'x') {
      coordinates.x =
        delta > 0 ? entityHitBox.left - player.offsetWidth : entityHitBox.right;
    }

    if (axis === 'y') {
      coordinates.y =
        delta > 0
          ? entityHitBox.top - player.offsetHeight
          : entityHitBox.bottom;
    }
  }
}
