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

const port = 3000;
const app = express();
const server = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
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
    session.init(playerIds, onTick, onGameEnd);

    io.emit('game:launch');
    io.emit('game:started', session.getState());
    console.log('Game Started!');
  });

  socket.on('game:rejoin:request', (playerId) => {
    if (!session) return;
    const success = session.rejoinPlayer(playerId);
    const response: RejoinResponse = {
      success,
      gameState: success ? session.getState() : undefined,
    };
    socket.emit('game:rejoin:response', response);
    console.log(
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined' : 'failed to rejoin'}`,
    );
  });

  socket.on('game:pause', () => {
    if (session) {
      if (session.pause(playerId)) {
        console.log(`Player ${playerId.substring(0, 3)} paused the game`);
        // TODO: emit 'game:paused' instead and stop gameloop until 'game:resumed'?
        io.emit('game:update', session.getState());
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
        console.log(`Player ${playerId.substring(0, 3)} unpaused the game`);
      } else
        console.log(
          `Player ${playerId.substring(0, 3)} failed to unpause the game`,
        );
    }
  });

  // to be renamed to game:input for consistency
  socket.on('game:input', (keyState: KeyState) => {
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
  if (!session) return;
  io.emit('game:end', session.getState());
  console.log('Game Ended!');
  session?.stopGameLoop();
  session = null;
}
