import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { startGame } from './gameTimer';
import { GameSession } from './GameSession';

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
    session.createCoins(10);
    io.emit('game:start', session.getState());
    session.startGameLoop((snapshot) => {
      io.emit('game:update', snapshot);
    });
    console.log('Game Started!');

    startGame(() => {
      socket.emit('game:end');
      console.log('Game Ended!');
    });
  });

  socket.on('userInput', (payload) => {
    console.log(payload);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
