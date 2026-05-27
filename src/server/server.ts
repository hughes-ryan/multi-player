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

const sessions = new Map<string, GameSession>();

io.on('connection', (socket) => {
  const playerId = socket.handshake.auth.playerId;
  console.log(
    `Client connected: ${socket.id}\nplayerId: ${playerId.substring(0, 3)}`,
  );

  socket.on('lobby:create', () => {
    const lobbyId = randomUUID();
    socket.join(lobbyId);
    const lobbySession: GameSession = new GameSession();
    sessions.set(lobbyId, lobbySession);
  });

  socket.on('lobby:join', (roomId: string) => {
    if (sessions.has(roomId)) {
      socket.join(roomId);
    }
    // TODO error callback
  });

  socket.on('game:start', (roomId: string) => {
    const lobby = sessions.get(roomId);
    lobby.init(
      playerId,
      () => onTick(roomId),
      () => onGameEnd(roomId, lobby),
    );
    io.to(roomId).emit('game:launch');
    io.to(roomId).emit('game:start', lobby.getState());
    console.log('Game Started!');
  });

  socket.on('game:rejoin', (playerId: string, roomId: string) => {
    const lobby = sessions.get(roomId);
    if (lobby?.rejoinPlayer(playerId)) {
      socket.emit('game:rejoin:success', lobby.getState());
      console.log(`Player ${playerId.substring(0, 3)} rejoined`);
    } else {
      socket.emit('game:rejoin:failed');
      console.log(`Player ${playerId.substring(0, 3)} failed to rejoin`);
    }
  });

  socket.on('game:pause', (roomId: string) => {
    const lobby = sessions.get(roomId);
    if (lobby) {
      if (lobby.pause(playerId)) {
        console.log(`Player ${playerId.substring(0, 3)} paused the game`);
        // TODO: emit 'game:paused' instead and stop gameloop until 'game:resumed'?
        io.to(roomId).emit('game:update', {
          ...lobby.getState(),
          pausedBy: lobby.getPausedBy(),
        }); // TODO: change GameState type to include pausedBy
      } else
        console.log(
          `Player ${playerId.substring(0, 3)} failed to pause the game`,
        );
    }
  });

  socket.on('game:resume', (roomId: string) => {
    const lobby = sessions.get(roomId);
    if (lobby) {
      if (lobby.resume(playerId)) {
        lobby.startTimer(() => onGameEnd(roomId, lobby));
        io.to(roomId).emit('game:update', lobby.getState()); // TODO: emit game:resumed instead and resume game loop
        console.log(`Player ${playerId} unpaused the game`);
      } else console.log(`Player ${playerId} failed to unpause the game`);
    }
  });

  // to be renamed to game:input for consistency
  socket.on('userInput', (keyState: KeyState, roomId: string) => {
    const lobby = sessions.get(roomId);
    if (lobby) lobby.updatePlayerInput(playerId, keyState);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

function onTick(gameState: GameState, roomId: string): void {
  io.to(roomId).emit('game:update', gameState);
}

function onGameEnd(roomId: string, lobby: GameSession): void {
  io.to(roomId).emit('game:end', lobby?.getState());
  console.log('Game Ended!');
  lobby?.stopGameLoop();
  // TODO reset the game session with needed info but not delete
  // TODO add a onLeaveLobby for deleting game session
  //session = null;
}
