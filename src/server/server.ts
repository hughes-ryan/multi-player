import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { gameDuration } from '../shared/gameConfig';
import { GameSession } from './GameSession';
import type { GameState, KeyState } from '../shared/types';

const port = 3000;
const app = express();
const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
  },
});

let session: GameSession | null = null;
const playerIds: Set<string> = new Set();

io.on('connection', (socket) => {
  const playerId = socket.handshake.auth.playerId;
  console.log(`Client connected: ${socket.id}\nplayerId: ${playerId}`);
  playerIds.add(playerId);

  let endGameTimeout: NodeJS.Timeout | undefined;
  socket.on('game:start', () => {
    session = new GameSession();
    for (const playerId of playerIds) session.addPlayer(playerId);
    session.setEndTime();
    session.createCoins(10);
    io.emit('game:launch');
    io.emit('game:start', session.getState());
    session.startGameLoop((gameState: GameState) => {
      io.emit('game:update', gameState);
    });
    console.log('Game Started!');

    endGameTimeout = setTimeout(() => {
      io.emit('game:end', session?.getState());
      console.log('Game Ended!');
      session?.stopGameLoop();
      session = null;
    }, gameDuration);
  });

  socket.on('game:rejoin', (playerId) => {
    if (session?.getState().players.some((player) => player.id === playerId)) {
      session.updateInput(playerId, { w: false, a: false, s: false, d: false });
      socket.emit('game:rejoin:success', session.getState());
    } else {
      socket.emit('game:rejoin:failed');
    }
  });

  socket.on('game:pause', () => {
    if (session) {
      session.pauseGame(playerId);
      clearTimeout(endGameTimeout);
      io.emit('game:update', {
        ...session.getState(),
        pausedBy: session.getPausedBy(),
      });
    }
  });

  socket.on('game:resume', () => {
    if (session) {
      session.resumeGame(playerId);
      endGameTimeout = setTimeout(() => {
        io.emit('game:end', session?.getState());
        console.log('Game Ended!');
        session?.stopGameLoop();
        session = null;
      }, session.getTimeLeft());
      io.emit('game:update', session.getState());
    }
  });

  socket.on('userInput', (keyState: KeyState) => {
    if (session) session.updateInput(playerId, keyState);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
