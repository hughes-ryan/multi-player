import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { startGame } from './gameTimer';
import { gameDuration } from '../shared/gameConfig';

const port = 3000;
const app = express();
const server = createServer(app);

// Sockets
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
  },
});
io.on('connection', (socket) => {
  const playerId = socket.handshake.auth.playerId;
  console.log(`Client connected: ${socket.id}\nplayerId: ${playerId}`);

  socket.on('game:start', () => {
    const endTime: number = Date.now() + gameDuration;
    socket.emit('game:start', { endTime });
    console.log('Game Started!');

    setTimeout(() => {
      socket.emit('game:end');
      console.log('Game Ended!');
    }, gameDuration);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
