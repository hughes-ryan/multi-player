import type { Coordinates, HitBox } from '../shared/types';
import { getObjectHitBox, getPlayerHitBox } from './getHitBox';

function checkAABBCollision(player: HitBox, object: HitBox): boolean {
  return (
    player.left < object.right &&
    player.right > object.left &&
    player.top < object.bottom &&
    player.bottom > object.top
  );
}

export function handleObjectWallCollision(
  player: HTMLElement,
  coordinates: Coordinates,
  axis: 'x' | 'y',
  direction: number,
  objects: NodeListOf<HTMLElement>,
): void {
  for (const object of objects) {
    const objectHitBox: HitBox = getObjectHitBox(object);
    const playerHitBox: HitBox = getPlayerHitBox(player, coordinates);

    if (!checkAABBCollision(playerHitBox, objectHitBox)) continue;

    if (axis === 'x') {
      coordinates.x =
        direction > 0
          ? objectHitBox.left - player.offsetWidth
          : objectHitBox.right;
    }

    if (axis === 'y') {
      coordinates.y =
        direction > 0
          ? objectHitBox.top - player.offsetHeight
          : objectHitBox.bottom;
    }
  }
}
