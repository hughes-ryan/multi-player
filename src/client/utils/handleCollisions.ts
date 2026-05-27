// Commented out for now as it might be used in future updates
/*
import type { HitBox, Player } from '../../shared/types';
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
  player: Player,
  axis: 'x' | 'y',
  delta: number,
  entities: NodeListOf<HTMLElement>,
): void {
  const playerHitBox: HitBox = getPlayerHitBox(
    player.element,
    player.coordinates,
  );

  for (const entity of entities) {
    const entityHitBox: HitBox = getEntityHitBox(entity);

    if (!checkAABBCollision(playerHitBox, entityHitBox)) continue;

    if (axis === 'x') {
      player.coordinates.x =
        delta > 0
          ? entityHitBox.left - player.element.offsetWidth
          : entityHitBox.right;
    }

    if (axis === 'y') {
      player.coordinates.y =
        delta > 0
          ? entityHitBox.top - player.element.offsetHeight
          : entityHitBox.bottom;
    }
  }
}

export function handleCoinCollision(
  player: Player,
  coins: NodeListOf<HTMLElement>,
): void {
  const playerHitBox: HitBox = getPlayerHitBox(
    player.element,
    player.coordinates,
  );
  for (const coin of coins) {
    const coinHitBox: HitBox = getEntityHitBox(coin);

    if (!checkAABBCollision(playerHitBox, coinHitBox)) continue;

    coin.remove();
    player.score++;
  }
}
 */
