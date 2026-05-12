import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

const port = 3000;
const app = express();
const server = createServer(app);

// Sockets
const io = new Server(server);
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
