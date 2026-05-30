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
import { randomUUID } from 'node:crypto';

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
    `Client connected: ${socket.id.substring(0, 3)} with playerId: ${playerId.substring(0, 3)}`,
  );

  socket.on('lobby:create', () => {
    const lobbyId = randomUUID();
    const lobbySession: LobbySession = new LobbySession();
    sessions.set(lobbyId, lobbySession);
    socket.join(lobbyId);
    socket.emit('lobby:created', lobbyId);
    lobbySession.initSession(playerId, lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    // TODO error log/callback
  });

  socket.on('lobby:join', (lobbyId: string) => {
    if (!sessions.has(lobbyId)) {
      console.error(`Lobby with ID ${lobbyId} not found`);
      return;
      // TODO error callback
    }
    socket.join(lobbyId);
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(`join: lobby session not found for lobbyId: ${lobbyId}`);
      return;
    }
    lobbySession.addPlayer(playerId);
    socket.emit('lobby:joined', lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    // TODO error log/callback
  });

  socket.on('lobby:rejoin', (lobbyId) => {
    let success = false;
    if (!lobbyId) {
      socket.emit('lobby:rejoined', { success: false });
      console.log('lobby does not exist');
      return;
    }
    const lobbySession = sessions.get(lobbyId!)!;
    if (lobbySession.getLobbyState().playerIds.includes(playerId))
      success = true;
    if (success) socket.join(lobbyId!);
    const response: LobbyRejoinResponse = {
      success,
      lobbyState: success ? lobbySession?.getLobbyState() : undefined,
    };
    socket.emit('lobby:rejoined', response);
    console.log(
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined lobby' : 'failed to rejoin lobby'}`,
    );
  });

  socket.on('lobby:exit', () => {
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('exit: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(`exit: lobby session not found for lobbyId: ${lobbyId}`);
      return;
    }
    if (
      playerId === lobbySession.getHost() ||
      lobbySession.getPlayers().size <= 2
    ) {
      io.to(lobbyId).emit('lobby:deleted');
      io.to(lobbyId).socketsLeave(lobbyId);
      sessions.delete(lobbyId);
    } else {
      if (
        lobbySession.getGameState().endTime !== null &&
        lobbySession.resume(playerId)
      ) {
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
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('start: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(`Game Session not found for Lobby ID: ${lobbyId}`);
      return;
    }
    if (lobbySession.getPlayers().size < 2) {
      console.log('Start: Requires 2 or more players.');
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
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined' : 'failed to rejoin'}`,
    );
  });

  socket.on('game:pause', () => {
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('pause: No lobby ID found');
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
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('resume: No lobby ID found');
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
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('input: No lobby ID found');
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

function findLobbyId(socket: Socket, playerId: string): string | undefined {
  return [...socket.rooms].find((room) => room !== socket.id);
}
