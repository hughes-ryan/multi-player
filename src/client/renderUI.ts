import type { Player } from '../shared/types';

export function renderScore(scoreElement: HTMLElement, player: Player) {
  scoreElement.textContent = player.score.toString();
}

export function renderTimer(
  timerElement: HTMLElement,
  timeRemaining: number,
): void {
  timerElement.textContent = timeRemaining.toString();
}
