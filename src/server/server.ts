import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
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
  console.log(
    `Client connected: ${socket.id}\nplayerId: ${playerId.substring(0, 3)}`,
  );
  playerIds.add(playerId);

  socket.on('game:start', () => {
    session = new GameSession();
    session.init(playerIds);
    session.startGameLoop(onTick);
    session.startTimer(onGameEnd);

    io.emit('game:launch');
    io.emit('game:start', session.getState());
    console.log('Game Started!');
  });

  socket.on('game:rejoin', (playerId) => {
    if (session?.rejoinPlayer(playerId)) {
      socket.emit('game:rejoin:success', session.getState());
      console.log(`Player ${playerId.substring(0, 3)} rejoined`);
    } else {
      socket.emit('game:rejoin:failed');
      console.log(`Player ${playerId.substring(0, 3)} failed to rejoin`);
    }
  });

  socket.on('game:pause', () => {
    if (session) {
      if (session.pause(playerId)) {
        console.log(`Player ${playerId.substring(0, 3)} paused the game`);
        // TODO: emit 'game:paused' instead and stop gameloop until 'game:resumed'?
        io.emit('game:update', {
          ...session.getState(),
          pausedBy: session.getPausedBy(),
        }); // TODO: change GameState type to include pausedBy
      } else
        console.log(
          `Player ${playerId.substring(0, 3)} failed to pause the game`,
        );
    }
  });

  socket.on('game:resume', () => {
    if (session) {
      if (session.resume(playerId)) {
        session.startTimer(onGameEnd);
        io.emit('game:update', session.getState()); // TODO: emit game:resumed instead and resume game loop
        console.log(`Player ${playerId} unpaused the game`);
      } else console.log(`Player ${playerId} failed to unpause the game`);
    }
  });

  // to be renamed to game:input for consistency
  socket.on('userInput', (keyState: KeyState) => {
    if (session) session.updatePlayerInput(playerId, keyState);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

function onTick(gameState: GameState): void {
  io.emit('game:update', gameState);
}

function onGameEnd(): void {
  io.emit('game:end', session?.getState());
  console.log('Game Ended!');
  session?.stopGameLoop();
  session = null;
}
