import express from 'express';
import { createServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { LobbySession } from './LobbySession';
import {
  type ClientToServerEvents,
  type GameState,
  type KeyState,
  type GameRejoinResponse,
  type ServerToClientEvents,
  type LobbyRejoinResponse,
} from '../shared/types';

const port = 3000;
const app = express();
const server = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: 'http://localhost:5173',
  },
});

const sessions = new Map<string, LobbySession>();

io.on('connection', (socket) => {
  const playerId: string = socket.handshake.auth.playerId;
  console.log(
    `Client connected: ${socket.id} with playerId: ${playerId.substring(0, 3)}`,
  );

  socket.on('lobby:create', () => {
    const lobbySession = new LobbySession();
    const lobbyId = lobbySession.initSession(playerId);
    sessions.set(lobbyId, lobbySession);

    socket.join(lobbyId);
    socket.emit('lobby:created', lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());

    console.log(`Lobby created with ID ${lobbyId.substring(0, 3)}`);
  });

  socket.on('lobby:join', (lobbyId: string) => {
    if (!sessions.has(lobbyId)) {
      console.error(`Join: lobby with ID ${lobbyId} not found`);
      return;
      // TODO error callback
    }
    socket.join(lobbyId);
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(
        `Join: lobby session with ID ${lobbyId.substring(0, 3)} not found`,
      );
      return;
    }
    lobbySession.addPlayer(playerId);
    socket.emit('lobby:joined', lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    // TODO error log/callback
  });

  socket.on('lobby:rejoin', (lobbyId) => {
    let success = false;
    if (!lobbyId) {
      socket.emit('lobby:rejoined', { success: false });
      console.log(`Rejoin: lobby with ID ${lobbyId} not found`);
      return;
    }
    if (!sessions.has(lobbyId)) {
      socket.emit('lobby:rejoined', { success: false });
      console.log(`Rejoin: lobby with ID ${lobbyId} not found`);
      return;
      // TODO error callback
    }
    const lobbySession = sessions.get(lobbyId!)!;
    if (lobbySession.getLobbyState().playerIds.includes(playerId))
      success = true;
    if (success) socket.join(lobbyId!);
    const response: LobbyRejoinResponse = {
      success,
      lobbyState: success ? lobbySession?.getLobbyState() : undefined,
    };
    socket.emit('lobby:rejoined', response);
    console.log(
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined lobby' : 'failed to rejoin lobby'} ${lobbyId.substring(0, 3)}`,
    );
  });

  socket.on('lobby:exit', () => {
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('Exit: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(
        `Exit: lobby session with ID ${lobbyId.substring(0, 3)} not found`,
      );
      return;
    }
    if (
      playerId === lobbySession.getHost() ||
      (lobbySession.getPlayers().size <= 2 &&
        lobbySession.getGameState().endTime !== null)
    ) {
      io.to(lobbyId).emit('lobby:deleted');
      io.to(lobbyId).socketsLeave(lobbyId);
      lobbySession.clearGameData();
      sessions.delete(lobbyId);
    } else {
      if (
        lobbySession.getGameState().endTime !== null &&
        lobbySession.getPausedBy() === playerId
      ) {
        lobbySession.resume(playerId);
        lobbySession.startTimer(() => onGameEnd(lobbyId));
        io.to(lobbyId).emit(
          'game:resumed',
          lobbySession.getGameState().endTime!,
        );
        console.log(`Player ${playerId.substring(0, 3)} unpaused the game`);
      }
      lobbySession?.removePlayer(playerId);
      socket.leave(lobbyId);
      io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    }
  });

  socket.on('game:start', () => {
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('Start: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      console.error(
        `Start: lobby session with ID ${lobbyId.substring(0, 3)} not found`,
      );
      return;
    }
    if (lobbySession.getPlayers().size < 2) {
      console.log('Start: requires 2 or more players.');
      socket.emit('game:launch', false);
      return;
    }
    lobbySession.initGame(onTick, () => onGameEnd(lobbyId));
    io.to(lobbyId).emit('game:launch', true);
    io.to(lobbyId).emit('game:started', lobbySession.getGameState());
    console.log('Game Started!');
  });

  socket.on('game:rejoin', (lobbyId) => {
    const lobbySession = sessions.get(lobbyId!);
    const success = lobbySession?.rejoinPlayer(playerId) ?? false;
    if (success) socket.join(lobbyId!);
    const response: GameRejoinResponse = {
      success,
      gameState: success ? lobbySession?.getGameState() : undefined,
    };
    socket.emit('game:rejoined', response);
    console.log(
      `Player ${playerId.substring(0, 3)} ${success ? 'rejoined game' : 'failed to rejoin game'}`,
    );
  });

  socket.on('game:pause', () => {
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('Pause: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (lobbySession?.pause(playerId)) {
      console.log(`Player ${playerId.substring(0, 3)} paused the game`);
      io.to(lobbyId).emit('game:paused', playerId);
    } else
      console.log(
        `Player ${playerId.substring(0, 3)} failed to pause the game`,
      );
  });

  socket.on('game:resume', () => {
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('Resume: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    if (lobbySession?.resume(playerId)) {
      lobbySession.startTimer(() => onGameEnd(lobbyId));
      io.to(lobbyId).emit('game:resumed', lobbySession.getGameState().endTime!);
      console.log(`Player ${playerId.substring(0, 3)} unpaused the game`);
    } else
      console.log(
        `Player ${playerId.substring(0, 3)} failed to unpause the game`,
      );
  });

  socket.on('game:input', (keyState: KeyState) => {
    const lobbyId = findLobbyId(socket, playerId);
    if (!lobbyId) {
      console.error('Input: No lobby ID found');
      return;
    }
    const lobbySession = sessions.get(lobbyId);
    lobbySession?.updatePlayerInput(playerId, keyState);
    // TODO add error log/callback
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

function onGameEnd(lobbyId: string): void {
  const lobbySession = sessions.get(lobbyId);
  if (!lobbySession) return;
  io.to(lobbyId).emit('game:ended', lobbySession.getGameState());
  console.log('Game Ended!');
  lobbySession.clearGameData();
}

function findLobbyId(socket: Socket, playerId: string): string | undefined {
  return [...socket.rooms].find((room) => room !== socket.id);
}
