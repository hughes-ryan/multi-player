import socket from '../network/socketClient';

function handleGameCountdown(onTick: (timeRemaining: number) => void): void {
  let endTime: number = 0;
  let interval: ReturnType<typeof setInterval> | null = null;

  socket.on('game:start', (data: { endTime: number }) => {
    console.log('game timer started');
    endTime = data.endTime;

    if (interval !== null) {
      clearInterval(interval);
    }

    const updateTimer = () => {
      const remainingMs = Math.max(0, endTime - Date.now());
      const remainingSeconds = Math.ceil(remainingMs / 1000);

      onTick(remainingSeconds);

      if (remainingSeconds <= 0 && interval !== null) {
        clearInterval(interval);
        interval = null;
      }
    };

    updateTimer();
    interval = setInterval(updateTimer, 1000);
  });

  socket.on('game:end', () => {
    if (interval !== null) {
      clearInterval(interval);
      interval = null;
    }
    onTick(0);
  });
}

export default handleGameCountdown;
