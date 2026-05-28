import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { GameSession } from './GameSession';
import {
  type ClientToServerEvents,
  type GameState,
  type KeyState,
  type RejoinResponse,
  type ServerToClientEvents,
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

const sessions = new Map<string, GameSession>(); // lobbyId, lobbySession
const playerToLobby = new Map<string, string>(); // playerId, lobbyId

io.on('connection', (socket) => {
  const playerId = socket.handshake.auth.playerId;
  console.log(
    `Client connected: ${socket.id}\nplayerId: ${playerId.substring(0, 3)}`,
  );

  socket.on('lobby:create', () => {
    const lobbyId = randomUUID();
    const lobbySession: GameSession = new GameSession();
    sessions.set(lobbyId, lobbySession);
    playerToLobby.set(playerId, lobbyId);
    socket.emit('lobby:created', lobbyId);
    lobbySession.initSession(playerId, lobbyId);
    socket.join(lobbyId);
    // TODO error log/callback
  });

  socket.on('lobby:join', (lobbyId: string) => {
    console.log('lobby:join', lobbyId);
    if (!sessions.has(lobbyId)) {
      console.error(`Lobby with ID ${lobbyId} not found`);
      return;
      // TODO error callback
    }
    socket.join(lobbyId);
    playerToLobby.set(playerId, lobbyId);
    const lobbySession = sessions.get(lobbyId);
    lobbySession?.addPlayer(playerId);
    socket.emit('lobby:joined', lobbyId);
    // TODO error log/callback
  });

  socket.on('game:start', () => {
    const lobbyId = playerToLobby.get(playerId);
    if (!lobbyId) {
      console.error('No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(`Game Session not found for Lobby ID: ${lobbyId}`);
      return;
      // TODO error callback
    }
    lobbySession.initGame(onTick, () => onGameEnd(lobbyId, lobbySession));
    io.to(lobbyId).emit('game:launch');
    io.to(lobbyId).emit('game:started', lobbySession.getState());
    console.log('Game Started!');
  });

  socket.on('game:rejoin', () => {
    const lobbyId = playerToLobby.get(playerId);
    if (!lobbyId) {
      console.error('No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    const success = lobbySession?.rejoinPlayer(playerId) ?? false;
    const response: RejoinResponse = {
      success,
      gameState: success ? lobbySession?.getState() : undefined,
    };
    socket.emit('game:rejoined', response);
    console.log(
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined' : 'failed to rejoin'}`,
    );
  });

  socket.on('game:pause', () => {
    const lobbyId = playerToLobby.get(playerId);
    if (!lobbyId) {
      console.error('No lobby ID found');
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
    const lobbyId = playerToLobby.get(playerId);
    if (!lobbyId) {
      console.error('No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (lobbySession?.resume(playerId)) {
      lobbySession.startTimer(() => onGameEnd(lobbyId, lobbySession));
      io.to(lobbyId).emit('game:resumed', lobbySession.getState().endTime!);
      console.log(`Player ${playerId.substring(0, 3)} unpaused the game`);
    } else
      console.log(
        `Player ${playerId.substring(0, 3)} failed to unpause the game`,
      );
  });

  // to be renamed to game:input for consistency
  socket.on('game:input', (keyState: KeyState) => {
    const lobbyId = playerToLobby.get(playerId);
    if (!lobbyId) {
      console.error('No lobby ID found');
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

function onGameEnd(lobbyId: string, lobbySession: GameSession): void {
  if (!lobbySession) return;
  io.to(lobbyId).emit('game:ended', lobbySession.getState());
  console.log('Game Ended!');
  lobbySession.clearGameData();
}
// TODO add a onLeaveLobby for deleting game session
