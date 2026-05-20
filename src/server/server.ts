import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { gameDuration } from '../shared/gameConfig';
import { GameSession } from './GameSession';
import type { GameState, KeyState } from '../shared/types';

const port = 3000;
const app = express();
const server = createServer(app);

// Sockets
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
  },
});

const session = new GameSession();

io.on('connection', (socket) => {
  const playerId = socket.handshake.auth.playerId;
  console.log(`Client connected: ${socket.id}\nplayerId: ${playerId}`);
  session.addPlayer(playerId);

  socket.on('game:start', () => {
    const endTime: number = Date.now() + gameDuration;
    socket.emit('game:start', { endTime });
    session.createCoins(10);
    io.emit('game:start', session.getState());
    session.startGameLoop((gameState: GameState) => {
      io.emit('game:update', gameState);
    });
    console.log('Game Started!');

    setTimeout(() => {
      socket.emit('game:end');
      console.log('Game Ended!');
    });
  });

  socket.on('userInput', (keyState: KeyState) => {
    session.updateInput(playerId, keyState);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
