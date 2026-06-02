import type {
  GameState,
  PlayerSnapshot,
  RouteName,
} from '../../../../shared/types';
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
        <button class="replay-btn">Play Again</button>
        <button class="exit-btn">Exit Game</button>
      </div>
    </div>
`;

  const players = gameState.players;
  const playersSortedByScore = [...players].sort((a, b) => b.score - a.score);
  const winner = playersSortedByScore[0];

  const winningPlayerMessage = container.querySelector<HTMLElement>(
    '.winningPlayerMessage',
  );
  if (winningPlayerMessage && winner) {
    winningPlayerMessage.textContent = `Player ${winner.id.substring(0, 3)} Wins!`;
  }

  const scoreboard = container.querySelector<HTMLElement>('.scoreboard');
  if (scoreboard) {
    scoreboard.innerHTML = '';
    for (const player of playersSortedByScore) {
      const row = document.createElement('div');
      row.textContent = `player ${player.id.substring(0, 3)}: ${player.score}`;
      scoreboard.appendChild(row);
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

  if (localStorage.getItem('playerId') !== gameState.hostId) {
    replayBtn?.setAttribute('hidden', 'true');
  }
  socket.on('lobby:deleted', () => {
    localStorage.removeItem('lobbyId');
    navigate('Home');
  });

  socket.on('game:launch', () => {
    navigate('Game');
  });
}
