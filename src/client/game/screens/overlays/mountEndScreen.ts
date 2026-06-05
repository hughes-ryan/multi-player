import type { GameState, RouteName } from '../../../../shared/types';
import socket from '../../../network/socketClient';

export function mountEndScreen(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
  gameState: GameState,
) {
  container.innerHTML = `
    <div class="blur-overlay">
      <div class="panel-dark">
        <h2>Game Over</h2>
        <h3 id="winning-player-message"></h3>
        <div>
          <p>Player Scoreboard</p>
          <div class="scoreboard"></div>
        </div>
        <div>
          <div class="screen-content">Waiting for host to restart</div>
          <button id="replay-btn" class="btn-primary">Play Again</button>
          <button id="exit-game-btn" class="btn-negative">Exit Game</button>
        </div>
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
    '#winning-player-message',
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

  const screenContent: HTMLElement | null =
    container.querySelector('.screen-content');
  if (screenContent) {
    if (playerId === gameState.hostId) {
      screenContent.hidden = true;
    }
  }

  const exitBtn = container.querySelector('#exit-game-btn');
  exitBtn?.addEventListener('click', () => {
    socket.emit('lobby:exit');
    localStorage.removeItem('lobbyId');
    navigate('Home');
  });

  const replayBtn: HTMLElement | null = container.querySelector('#replay-btn');
  replayBtn?.addEventListener('click', () => {
    socket.emit('game:start');
  });
  if (replayBtn && playerId !== gameState.hostId) {
    replayBtn.hidden = true;
  }

  socket.on('game:launch', () => {
    navigate('Game');
  });
}

// TODO: unmount event listeners
