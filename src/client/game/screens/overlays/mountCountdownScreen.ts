let seconds = 3;
let countdownEl: HTMLElement | null = null;
let interval: ReturnType<typeof setInterval> | null = null;

const beepSound = new Audio('/sounds/beep.mp3');
beepSound.preload = 'auto';

export function mountCountdownScreen(
  container: HTMLElement,
): NodeJS.Timeout | null {
  container.innerHTML = `<div class="blur-overlay">
          <div class="panel-dark">
	        <h1 class="game-start-countdown"></h1>
	        </div>
	    </div>
	`;

  if (interval !== null) clearInterval(interval);

  countdownEl = container.querySelector('.game-start-countdown');
  if (countdownEl) countdownEl.innerText = 'Ready?';
  const updateCountdown = () => {
    if (seconds < 0 && interval !== null) {
      clearInterval(interval);
      interval = null;
      return;
    }
    if (countdownEl) countdownEl.innerText = seconds.toString();
    beepSound.currentTime = 0;
    beepSound.play().catch((err) => console.error('Audio play failed:', err));
    seconds--;
  };
  seconds = 3;
  interval = setInterval(updateCountdown, 1000);
  return interval;
}
