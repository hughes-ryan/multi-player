import { gameDuration } from '../shared/gameConfig';

export function startGame(onStart: () => void, onEnd: () => void): void {
  const timerStart: number = Date.now();
  const timerEnd: number = timerStart + gameDuration;

  const interval = setInterval(() => {
    const now: number = Date.now();
    const remaining: number = Math.max(0, timerEnd - now);

    if (remaining <= 0) {
      clearInterval(interval);
      onEnd();
    }
  }, 1000);
}
