import type { Coordinates, HitBox } from '../shared/types';

export function getPlayerHitBox(
  player: HTMLElement,
  coordinates: Coordinates,
): HitBox {
  return {
    left: coordinates.x,
    right: coordinates.x + player.offsetWidth,
    top: coordinates.y,
    bottom: coordinates.y + player.offsetHeight,
  };
}

export function getObjectHitBox(object: HTMLElement): HitBox {
  return {
    left: object.offsetLeft,
    right: object.offsetLeft + object.offsetWidth,
    top: object.offsetTop,
    bottom: object.offsetTop + object.offsetHeight,
  };
}
