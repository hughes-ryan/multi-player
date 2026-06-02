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
    socket.emit('lobby:joined', lobbyId);
    console.log(`Lobby created with ID ${lobbyId.substring(0, 3)}`);
  });

  socket.on('lobby:join', (lobbyId: string) => {
    if (!checkLobbyExists(socket, lobbyId)) return;
    const lobbySession = sessions.get(lobbyId)!;

    try {
      lobbySession.addPlayer(playerId);
    } catch (err) {
      if (err instanceof Error) {
        console.log(err.message);
        socket.emit('lobby:failed', 'Lobby full');
      }
    }

    socket.join(lobbyId);
    socket.emit('lobby:joined', lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
  });

  socket.on('lobby:fetch', (lobbyId: string) => {
    if (!checkLobbyExists(socket, lobbyId)) return;
    const lobbySession = sessions.get(lobbyId)!; // checkLobbyExists guarantees session exists
    const lobbyState = lobbySession.getLobbyState();
    if (!lobbyState.playerIds.includes(playerId)) {
      socket.emit('lobby:failed', 'Player not in the lobby');
      console.log(
        `Fetch failed: player ${playerId.substring(0, 3)} not in lobby ${lobbyId.substring(0, 3)}`,
      );
      return;
    }
    socket.join(lobbyId);
    socket.emit('lobby:update', lobbyState);
    console.log(
      `Player ${playerId.substring(0, 3)} fetched state from lobby ${lobbyId.substring(0, 3)}`,
    );
  });

  socket.on('lobby:exit', () => {
    const lobbyId = findLobbyId(socket)!; // lobbyId always exists as lobby:exit is called inside a lobby
    if (!checkLobbyExists(socket, lobbyId)) return;
    const lobbySession = sessions.get(lobbyId)!; // checkLobbyExists guarantees session exists

    const gameState = lobbySession.getGameState();
    const isHost = playerId === lobbySession.getHost();
    const tooFewPlayers =
      lobbySession.getGameState().endTime !== null &&
      lobbySession.getPlayers().size <= 2;

    if (isHost) {
      notifyPlayers(lobbyId, 'Host has left the lobby. Lobby closing.');
      console.log('Host has left the lobby. Lobby closing.');
      setTimeout(() => cleanupLobby(lobbyId, lobbySession), 3000);
    } else if (tooFewPlayers) {
      notifyPlayers(lobbyId, 'Not enough players to continue. Lobby closing.');
      console.log('Not enough players to continue. Lobby closing.');
      setTimeout(() => cleanupLobby(lobbyId, lobbySession), 3000);
    } else {
      if (
        gameState.endTime !== null &&
        lobbySession.getPausedBy() === playerId
      ) {
        lobbySession.resume(playerId);
        lobbySession.startTimer(() => onGameEnd(lobbyId));
        notifyPlayers(
          lobbyId,
          `Player ${playerId.substring(3, 0)} left. Game resuming`,
        );
        setTimeout(() => {
          io.to(lobbyId).emit('game:resumed', gameState.endTime!);
          console.log(`Player who started the pause left. Game resumed`);
        }, 3000);
      }
      lobbySession.removePlayer(playerId);
      socket.leave(lobbyId);
      io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    }
  });

  socket.on('game:start', () => {
    const lobbyId = findLobbyId(socket)!; // lobbyId always exists as game:start is called inside a lobby
    if (!checkLobbyExists(socket, lobbyId!)) return;
    const lobbySession = sessions.get(lobbyId!)!; // checkLobbyExists guarantees session exists

    if (lobbySession.getPlayers().size < 2) {
      console.log('Start: requires 2 or more players.');
      socket.emit('game:announce', 'Not enough players to start');
      return;
    }
    lobbySession.initGame(onTick, () => onGameEnd(lobbyId));
    io.to(lobbyId).emit('game:launch');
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
    const lobbyId = findLobbyId(socket);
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
    const lobbyId = findLobbyId(socket);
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
    const lobbyId = findLobbyId(socket);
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

function findLobbyId(socket: Socket): string | undefined {
  return [...socket.rooms].find((room) => room !== socket.id);
}

function checkLobbyExists(socket: Socket, lobbyId: string): boolean {
  if (!lobbyId || !sessions.has(lobbyId)) {
    socket.emit('lobby:failed', `Lobby not found`);
    console.log(`Failed: lobby not found`);
    return false;
  }
  return true;
}

function notifyPlayers(lobbyId: string, message: string) {
  io.to(lobbyId).emit('game:announce', message);
}

function cleanupLobby(lobbyId: string, lobbySession: LobbySession) {
  io.to(lobbyId).emit('lobby:deleted');
  io.to(lobbyId).socketsLeave(lobbyId);
  lobbySession.clearGameData();
  sessions.delete(lobbyId);
}
