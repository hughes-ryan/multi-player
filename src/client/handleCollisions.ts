import type { Coordinates, HitBox } from '../shared/types';
import { getEntityHitBox, getPlayerHitBox } from './getHitBox';

function checkAABBCollision(player: HitBox, object: HitBox): boolean {
  return (
    player.left < object.right &&
    player.right > object.left &&
    player.top < object.bottom &&
    player.bottom > object.top
  );
}

export function handleSolidEntityCollision(
  player: HTMLElement,
  coordinates: Coordinates,
  axis: 'x' | 'y',
  delta: number,
  entities: NodeListOf<HTMLElement>,
): void {
  const playerHitBox: HitBox = getPlayerHitBox(player, coordinates);

  for (const entity of entities) {
    const entityHitBox: HitBox = getEntityHitBox(entity);

    if (!checkAABBCollision(playerHitBox, entityHitBox)) continue;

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

export function handleCoinCollision(
  player: HTMLElement,
  coordinates: Coordinates,
  coins: NodeListOf<HTMLElement>,
): void {
  const playerHitBox: HitBox = getPlayerHitBox(player, coordinates);
  for (const coin of coins) {
    const coinHitBox: HitBox = getEntityHitBox(coin);

    if (!checkAABBCollision(playerHitBox, coinHitBox)) continue;

    coin.remove();
  }
}
