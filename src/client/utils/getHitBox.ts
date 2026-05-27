import type { Coordinates, HitBox } from '../../shared/types';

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

export function getEntityHitBox(entity: HTMLElement): HitBox {
  return {
    left: entity.offsetLeft,
    right: entity.offsetLeft + entity.offsetWidth,
    top: entity.offsetTop,
    bottom: entity.offsetTop + entity.offsetHeight,
  };
}
