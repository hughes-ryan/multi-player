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

  let endGameTimeout: NodeJS.Timeout | undefined;
  socket.on('game:start', () => {
    session.setEndTime();
    const endTime: number | null = session.getEndTime();
    session.createCoins(10);
    io.emit('game:start', { ...session.getState(), endTime });

    session.startGameLoop((gameState: GameState) => {
      io.emit('game:update', gameState);
    });

    console.log('Game Started!');

    endGameTimeout = setTimeout(() => {
      socket.emit('game:end');
      console.log('Game Ended!');
    }, gameDuration);
  });

  socket.on('game:pause', () => {
    session.pauseGame(playerId);
    clearTimeout(endGameTimeout);
    io.emit('game:update', session.getState());
  });

  socket.on('game:resume', () => {
    session.resumeGame(playerId);
    const endTime: number | null = session.getEndTime();
    endGameTimeout = setTimeout(() => {
      socket.emit('game:end');
      console.log('Game Ended!');
    }, session.getTimeLeft());
    io.emit('game:update', { ...session.getState(), endTime });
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
