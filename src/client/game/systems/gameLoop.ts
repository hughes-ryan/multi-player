import { TICK_RATE } from '../../../shared/gameConfig';
import type {
  Coordinates,
  GameState,
  PlayerSnapshot,
} from '../../../shared/types';
import type { RenderOrchestrator } from '../../render/RenderGameOrchestrator';

export function startGameLoop(
  orchestrator: RenderOrchestrator,
  getCurrentSnapshot: () => GameState | null,
  getPreviousSnapshot: () => GameState | null,
  getLastUpdateTime: () => number | null,
) {
  let animationFrameId: number;
  const gameLoop = () => {
    const current = getCurrentSnapshot();
    const previous = getPreviousSnapshot();
    const lastUpdateTime = getLastUpdateTime();
    if (current && previous && lastUpdateTime) {
      const alpha: number = Math.min(
        (Date.now() - lastUpdateTime) / (1000 / TICK_RATE),
        1,
      );
      const interpolatedPlayers = interpolatePlayers(
        previous.players,
        current.players,
        alpha,
      );
      orchestrator?.onUpdate({ ...previous, players: interpolatedPlayers });
    }
    animationFrameId = requestAnimationFrame(gameLoop);
  };
  animationFrameId = requestAnimationFrame(gameLoop);
  return () => cancelAnimationFrame(animationFrameId);
}

function interpolatePlayers(
  previousPlayers: PlayerSnapshot[],
  currentPlayers: PlayerSnapshot[],
  alpha: number,
): PlayerSnapshot[] {
  // creating a map of players in last snapshot for efficient look-up
  const previousPlayersMap = new Map<string, PlayerSnapshot>();
  for (const player of previousPlayers) {
    previousPlayersMap.set(player.id, player);
  }
  const interpolatedPlayers: PlayerSnapshot[] = [];
  for (const currentPlayer of currentPlayers) {
    const previousPlayer: PlayerSnapshot | undefined = previousPlayersMap.get(
      currentPlayer.id,
    );
    if (!previousPlayer) {
      interpolatedPlayers.push(currentPlayer);
      continue;
    }
    const interpolatedCoordinates: Coordinates = {
      x:
        previousPlayer.coordinates.x +
        (currentPlayer.coordinates.x - previousPlayer.coordinates.x) * alpha,
      y:
        previousPlayer.coordinates.y +
        (currentPlayer.coordinates.y - previousPlayer.coordinates.y) * alpha,
    };
    interpolatedPlayers.push({
      ...currentPlayer,
      coordinates: interpolatedCoordinates,
    });
  }
  return interpolatedPlayers;
}
