import type { Player } from '../shared/types';

export function renderPlayer(player: Player): void {
  player.element.style.transform = `translate(${player.state.coordinates.x}px, ${player.state.coordinates.y}px)`;
}
