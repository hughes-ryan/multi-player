import type { Player } from '../shared/types';

export function renderPlayer(player: Player): void {
  player.element.style.transform = `translate(${player.coordinates.x}px, ${player.coordinates.y}px)`;
}
