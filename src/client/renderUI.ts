import type { Player } from '../shared/types';

export function renderScore(scoreElement: HTMLElement, player: Player) {
  scoreElement.textContent = player.state.score.toString();
}
