import type { Player } from '../shared/types';

export function renderPlayer(player: Player): void {
  if (!player.element) return;
  player.element.style.transform = `translate(${player.coordinates.x}px, ${player.coordinates.y}px)`;
}
