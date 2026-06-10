import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { LobbySession } from './LobbySession';
import {
  type ClientToServerEvents,
  type GameState,
  type KeyState,
  type GameRejoinResponse,
  type ServerToClientEvents,
} from '../shared/types';

const port = 3000;
const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, '../../dist')));
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, '../../dist/index.html'));
});

const server = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: '*',
  },
});

const sessions = new Map<string, LobbySession>();

io.on('connection', (socket) => {
  const playerId: string = socket.handshake.auth.playerId;
  console.log(
    `Client connected: ${socket.id} with playerId: ${playerId.substring(0, 3)}`,
  );

  socket.on('lobby:create', () => {
    const lobbySession = new LobbySession();
    const lobbyId = lobbySession.initLobby(playerId);
    sessions.set(lobbyId, lobbySession);

    socket.join(lobbyId);
    socket.emit('lobby:joined', lobbyId);
    console.log(`Lobby created with ID ${lobbyId.substring(0, 3)}`);
  });

  socket.on('lobby:join', (lobbyId: string) => {
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      socket.emit('lobby:joinError', 'Please enter a correct Lobby ID');
      console.error('Join failed: lobby session not found');
      return;
    }

    try {
      lobbySession.addPlayer(playerId);
    } catch (err) {
      if (err instanceof Error) {
        socket.emit('lobby:joinError', 'Lobby full');
        console.log(err.message);
      }
      return;
    }

    socket.join(lobbyId);
    socket.emit('lobby:joined', lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    console.log(
      `Player ${playerId.substring(0, 3)} joined lobby ${lobbyId.substring(0, 3)}`,
    );
  });

  socket.on('lobby:fetch', (lobbyId: string) => {
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      socket.emit('lobby:failed', 'Failed to join lobby');
      console.error('Fetch failed: lobby session not found');
      return;
    }
    if (!lobbySession.getPlayers().has(playerId)) {
      socket.emit('lobby:failed', 'Player does not belong to the lobby');
      console.error('Fetch failed: player does not belong to the lobby');
      return;
    }
    const lobbyState = lobbySession.getLobbyState();
    socket.join(lobbyId);
    socket.emit('lobby:update', lobbyState);
    console.log(
      `Player ${playerId.substring(0, 3)} fetched state from lobby ${lobbyId.substring(0, 3)}`,
    );
  });

  socket.on('lobby:nameChange', (newName: string): void => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) return;
    try {
      lobbySession.setPlayerName(playerId, newName);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      socket.emit('lobby:nameError', message);
    }
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
  });

  socket.on('lobby:exit', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      socket.emit('lobby:failed', 'Failed to exit lobby');
      console.error('Exit failed: lobby session not found');
      return;
    }

    const gameState = lobbySession.getGameState();
    const inGame = gameState.inGame;
    const isHost = playerId === gameState.hostId;
    const tooFewPlayers = lobbySession.getPlayers().size <= 2;

    // Close lobby if host left
    if (isHost) {
      socket.leave(lobbyId);
      notifyLobby(lobbyId, 'Host has left the lobby. Lobby closing.');
      setTimeout(() => cleanupLobby(lobbyId, lobbySession), 3000);
      console.log('Lobby closed: host left lobby');
      // Close lobby if in game and too few players
    } else if (inGame && tooFewPlayers) {
      socket.leave(lobbyId);
      notifyLobby(lobbyId, 'Not enough players to continue. Lobby closing.');
      setTimeout(() => cleanupLobby(lobbyId, lobbySession), 3000);
      console.log('Lobby closed: not enough players to continue.');
    } else {
      // Resume game if the player who paused left the game
      const playerName = lobbySession.getPlayerName(playerId);
      if (inGame && lobbySession.getPausedBy()?.playerId === playerId) {
        notifyLobby(lobbyId, `${playerName} left. Game resuming`);
        setTimeout(() => {
          if (lobbySession.resume(playerId, () => onGameEnd(lobbyId))) {
            io.to(lobbyId).emit(
              'game:resumed',
              lobbySession.getGameState().endTime!,
            );
          }
        }, 3000);
        console.log(`Resume: player who started the pause left`);
        lobbySession.removePlayer(playerId);
        socket.leave(lobbyId);
        io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
        return;
      }
      // Remove the player and announce
      lobbySession.removePlayer(playerId);
      socket.leave(lobbyId);
      io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
      notifyLobby(lobbyId, `${playerName} left`);
    }
  });

  socket.on('game:start', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      socket.emit('lobby:startError', 'Failed to start game');
      console.error('Start failed: lobby session not found');
      return;
    }

    if (lobbySession.getPlayers().size < 2) {
      socket.emit('lobby:startError', 'Not enough players to start');
      console.log('Start failed: not enough players to start.');
      return;
    }

    io.to(lobbyId).emit('game:launch');

    setTimeout(() => {
      lobbySession.initGame(onTick, () => onGameEnd(lobbyId));
      io.to(lobbyId).emit('game:started', lobbySession.getGameState());
      console.log('Game Started!');
    }, 4000);
  });

  socket.on('game:rejoin', (lobbyId) => {
    const lobbySession = sessions.get(lobbyId);
    const success = lobbySession?.rejoinPlayer(playerId) ?? false;

    if (!lobbySession) {
      socket.emit('lobby:joinError', 'Lobby session not found');
      console.error('Join failed: lobby session not found');
      socket.emit('game:rejoined', { success });
      return;
    }
    if (success) socket.join(lobbyId);
    const response: GameRejoinResponse = {
      success,
      gameState: success ? lobbySession.getGameState() : undefined,
      pausedBy: lobbySession?.getPausedBy(),
    };
    socket.emit('game:rejoined', response);
    console.log(
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined game' : 'failed to rejoin game'}`,
    );
  });

  socket.on('game:pause', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);

    if (!lobbySession) {
      notifyPlayer(socket, 'Failed to pause game');
      console.error('Pause failed: lobby session not found');
      return;
    }
    if (!lobbySession.getGameState().inGame) {
      notifyPlayer(socket, 'Cannot pause during countdown');
      console.error('Pause failed: game has not started');
      return;
    }

    if (lobbySession.getPausedBy()) {
      return;
    }

    if (lobbySession.pause(playerId)) {
      console.log(`Player ${playerId.substring(0, 3)} paused the game`);
      const pausedBy = lobbySession.getPausedBy();
      if (pausedBy) io.to(lobbyId).emit('game:paused', pausedBy);
    } else
      console.log(
        `Player ${playerId.substring(0, 3)} failed to pause the game`,
      );
  });

  socket.on('game:resume', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      notifyPlayer(socket, 'Failed to resume game');
      console.error('Resume failed: lobby session not found');
      return;
    }
    const pausedBy = lobbySession.getPausedBy();
    if (!pausedBy) {
      notifyPlayer(socket, 'Failed to resume game');
      console.error('Resume failed: player who paused not found');
      return;
    }
    if (pausedBy.playerId !== playerId) {
      notifyPlayer(socket, 'You did not pause the game.');
      console.error('Resume failed: this player did not pause the game');
      return;
    }
    notifyLobby(
      lobbyId,
      `${pausedBy.playerName} unpaused! Game resuming in 3... 2... 1...`,
    );
    setTimeout(() => {
      if (lobbySession.resume(playerId, () => onGameEnd(lobbyId))) {
        io.to(lobbyId).emit(
          'game:resumed',
          lobbySession.getGameState().endTime!,
        );
        console.log(`Player ${playerId.substring(0, 3)} unpaused the game`);
      } else
        console.log(
          `Player ${playerId.substring(0, 3)} failed to unpause the game`,
        );
    }, 3000);
  });

  socket.on('game:input', (keyState: KeyState) => {
    const lobbyId = findLobbyId(socket)!;
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);
    lobbySession?.updatePlayerInput(playerId, keyState);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

function onTick(gameState: GameState, lobbyId: string): void {
  io.to(lobbyId).emit('game:update', gameState);
}

function onGameEnd(lobbyId: string): void {
  const lobbySession = sessions.get(lobbyId);
  if (!lobbySession) return;
  io.to(lobbyId).emit('game:ended', lobbySession.getGameState());
  console.log('Game Ended!');
  lobbySession.clearGameData();
}

function findLobbyId(socket: Socket): string | undefined {
  const lobbyId = [...socket.rooms].find((room) => room !== socket.id);
  if (!lobbyId) {
    console.error('Lobby ID not found');
    socket.emit('lobby:failed', 'Lobby ID not found');
  }
  return lobbyId;
}

function notifyPlayer(socket: Socket, message: string) {
  socket.emit('game:announce', message);
}

function notifyLobby(lobbyId: string, message: string) {
  io.to(lobbyId).emit('game:announce', message);
}

function cleanupLobby(lobbyId: string, lobbySession: LobbySession) {
  io.to(lobbyId).emit('lobby:deleted');
  io.to(lobbyId).socketsLeave(lobbyId);
  lobbySession.clearGameData();
  sessions.delete(lobbyId);
}
