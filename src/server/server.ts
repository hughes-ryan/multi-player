import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { GameSession } from './GameSession';
import type { GameState, KeyState } from '../shared/types';
import { randomUUID } from 'node:crypto';

const port = 3000;
const app = express();
const server = createServer(app);
const io = new Server(server, {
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
    socket.emit('lobby:create:success', lobbyId);
    lobbySession.initSession(playerId, lobbyId);
    socket.join(lobbyId);
    // TODO error callback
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
    socket.emit('lobby:join:success', lobbyId);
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
    io.to(lobbyId).emit('game:start', lobbySession.getState());
    console.log('Game Started!');
  });

  socket.on('game:rejoin', (playerId: string) => {
    const lobbyId = playerToLobby.get(playerId);
    if (!lobbyId) {
      console.error('No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (lobbySession?.rejoinPlayer(playerId)) {
      socket.emit('game:rejoin:success', lobbySession.getState());
      console.log(`Player ${playerId.substring(0, 3)} rejoined`);
    } else {
      socket.emit('game:rejoin:failed');
      console.log(`Player ${playerId.substring(0, 3)} failed to rejoin`);
    }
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
      // TODO: emit 'game:paused' instead and stop gameloop until 'game:resumed'?
      io.to(lobbyId).emit('game:update', {
        ...lobbySession.getState(),
        pausedBy: lobbySession.getPausedBy(),
      }); // TODO: change GameState type to include pausedBy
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
      io.to(lobbyId).emit('game:update', lobbySession.getState()); // TODO: emit game:resumed instead and resume game loop
      console.log(`Player ${playerId} unpaused the game`);
    } else console.log(`Player ${playerId} failed to unpause the game`);
  });

  // to be renamed to game:input for consistency
  socket.on('userInput', (keyState: KeyState) => {
    const lobbyId = playerToLobby.get(playerId);
    if (!lobbyId) {
      console.error('No lobby ID found');
      return;
    }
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

function onGameEnd(lobbyId: string, lobbySession: GameSession): void {
  io.to(lobbyId).emit('game:end', lobbySession?.getState());
  console.log('Game Ended!');
  lobbySession?.clearGameData();
  // TODO reset the game session with needed info but not delete
  // TODO add a onLeaveLobby for deleting game session
  //session = null;
}
