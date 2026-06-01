import express from 'express';
import { createServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { LobbySession } from './LobbySession';
import {
  type ClientToServerEvents,
  type GameState,
  type KeyState,
  type GameRejoinResponse,
  type ServerToClientEvents,
  type LobbyRejoinResponse,
} from '../shared/types';

const port = 3000;
const app = express();
const server = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: 'http://localhost:5173',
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
    const lobbyId = lobbySession.initSession(playerId);
    sessions.set(lobbyId, lobbySession);

    socket.join(lobbyId);
    socket.emit('lobby:joined', lobbyId);
    console.log(`Lobby created with ID ${lobbyId.substring(0, 3)}`);
  });

  socket.on('lobby:join', (lobbyId: string) => {
    if (!checkLobbyExists(socket, lobbyId)) return;
    const lobbySession = sessions.get(lobbyId)!;

    try {
      lobbySession.addPlayer(playerId);
    } catch (err) {
      if (err instanceof Error) {
        console.log(err.message);
        socket.emit('lobby:failed', 'Lobby full');
      }
    }

    socket.join(lobbyId);
    socket.emit('lobby:joined', lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
  });

  socket.on('lobby:fetch', (lobbyId: string) => {
    if (!checkLobbyExists(socket, lobbyId)) return;
    const lobbySession = sessions.get(lobbyId)!;
    const lobbyState = lobbySession.getLobbyState();
    if (!lobbyState.playerIds.includes(playerId)) {
      socket.emit('lobby:failed', 'Player not in the lobby');
      console.log(
        `Fetch failed: player ${playerId.substring(0, 3)} not in lobby ${lobbyId.substring(0, 3)}`,
      );
      return;
    }
    socket.join(lobbyId);
    socket.emit('lobby:update', lobbyState);
    console.log(
      `Player ${playerId.substring(0, 3)} fetched state from lobby ${lobbyId.substring(0, 3)}`,
    );
  });

  socket.on('lobby:exit', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) {
      console.error('Exit: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(
        `Exit: lobby session with ID ${lobbyId.substring(0, 3)} not found`,
      );
      return;
    }
    if (
      playerId === lobbySession.getHost() ||
      (lobbySession.getPlayers().size <= 2 &&
        lobbySession.getGameState().endTime !== null)
    ) {
      io.to(lobbyId).emit('lobby:deleted');
      io.to(lobbyId).socketsLeave(lobbyId);
      lobbySession.clearGameData();
      sessions.delete(lobbyId);
    } else {
      if (
        lobbySession.getGameState().endTime !== null &&
        lobbySession.getPausedBy() === playerId
      ) {
        lobbySession.resume(playerId);
        lobbySession.startTimer(() => onGameEnd(lobbyId));
        io.to(lobbyId).emit(
          'game:resumed',
          lobbySession.getGameState().endTime!,
        );
        console.log(`Player ${playerId.substring(0, 3)} unpaused the game`);
      }
      lobbySession?.removePlayer(playerId);
      socket.leave(lobbyId);
      io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    }
  });

  socket.on('game:start', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) {
      console.error('Start: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(
        `Start: lobby session with ID ${lobbyId.substring(0, 3)} not found`,
      );
      return;
    }
    if (lobbySession.getPlayers().size < 2) {
      console.log('Start: requires 2 or more players.');
      socket.emit('game:launch', false);
      return;
    }
    lobbySession.initGame(onTick, () => onGameEnd(lobbyId));
    io.to(lobbyId).emit('game:launch', true);
    io.to(lobbyId).emit('game:started', lobbySession.getGameState());
    console.log('Game Started!');
  });

  socket.on('game:rejoin', (lobbyId) => {
    const lobbySession = sessions.get(lobbyId!);
    const success = lobbySession?.rejoinPlayer(playerId) ?? false;
    if (success) socket.join(lobbyId!);
    const response: GameRejoinResponse = {
      success,
      gameState: success ? lobbySession?.getGameState() : undefined,
    };
    socket.emit('game:rejoined', response);
    console.log(
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined game' : 'failed to rejoin game'}`,
    );
  });

  socket.on('game:pause', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) {
      console.error('Pause: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (lobbySession?.pause(playerId)) {
      console.log(`Player ${playerId.substring(0, 3)} paused the game`);
      io.to(lobbyId).emit('game:paused', playerId);
    } else
      console.log(
        `Player ${playerId.substring(0, 3)} failed to pause the game`,
      );
  });

  socket.on('game:resume', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) {
      console.error('Resume: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (lobbySession?.resume(playerId)) {
      lobbySession.startTimer(() => onGameEnd(lobbyId));
      io.to(lobbyId).emit('game:resumed', lobbySession.getGameState().endTime!);
      console.log(`Player ${playerId.substring(0, 3)} unpaused the game`);
    } else
      console.log(
        `Player ${playerId.substring(0, 3)} failed to unpause the game`,
      );
  });

  socket.on('game:input', (keyState: KeyState) => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) {
      console.error('Input: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    lobbySession?.updatePlayerInput(playerId, keyState);
    // TODO add error log/callback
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
  return [...socket.rooms].find((room) => room !== socket.id);
}

function checkLobbyExists(socket: Socket, lobbyId: string): boolean {
  if (!lobbyId || !sessions.has(lobbyId)) {
    socket.emit('lobby:failed', `Lobby not found`);
    console.log(`Failed: lobby not found`);
    return false;
  }
  return true;
}
