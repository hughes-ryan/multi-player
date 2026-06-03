import type { GameState, RouteName } from '../../../../shared/types';
import socket from '../../../network/socketClient';

export function mountEndScreen(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
  gameState: GameState,
) {
  container.innerHTML = `<div class="blur-overlay">
      <div class="menu-content">
        <h2>Game Over</h2>
        <h1 class="winningPlayerMessage"></h1>
        <p>Player Scoreboard</p>
        <div class="scoreboard"></div>
        <div class="exit-content">Waiting on host to start the next game</div>
        <button class="replay-btn">Play Again</button>
        <button class="exit-btn">Exit Game</button>
      </div>
    </div>
`;

  const players = gameState.players;
  const playerId = localStorage.getItem('playerId');
  const playersSortedByScore = [...players].sort((a, b) => b.score - a.score);
  const winner = playersSortedByScore[0];
  const firstRunnerUp = playersSortedByScore[1];
  const tie = winner?.score === firstRunnerUp?.score;

  const winningPlayerMessage = container.querySelector<HTMLElement>(
    '.winningPlayerMessage',
  );

  if (winningPlayerMessage && winner)
    if (!tie) {
      winningPlayerMessage.textContent = `${winner.name} Wins!`;
    } else {
      winningPlayerMessage.textContent = "It\'s a tie!";
    }

  const scoreboard = container.querySelector<HTMLElement>('.scoreboard');
  if (scoreboard) {
    scoreboard.innerHTML = '';
    for (const player of playersSortedByScore) {
      const row = document.createElement('div');
      row.textContent = `${player.name}: ${player.score}`;
      scoreboard.appendChild(row);
    }
  }

  const exitContent = container.querySelector('.exit-content');
  if (exitContent) {
    if (playerId === gameState.hostId) {
      exitContent?.setAttribute('hidden', 'true');
    }
  }

  const exitBtn = container.querySelector('.exit-btn');
  exitBtn?.addEventListener('click', () => {
    socket.emit('lobby:exit');
    localStorage.removeItem('lobbyId');
    navigate('Home');
  });

  const replayBtn = container.querySelector('.replay-btn');
  replayBtn?.addEventListener('click', () => {
    socket.emit('game:start');
  });
  if (playerId !== gameState.hostId) {
    replayBtn?.setAttribute('hidden', 'true');
  }

  socket.on('game:launch', () => {
    navigate('Game');
  });
}
