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
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      socket.emit('lobby:failed', 'Failed to join lobby');
      console.error('Join failed: lobby session not found');
      return;
    }

    try {
      lobbySession.addPlayer(playerId);
    } catch (err) {
      if (err instanceof Error) {
        socket.emit('lobby:failed', 'Lobby full');
        console.log(err.message);
      }
      return;
    }

    socket.join(lobbyId);
    socket.emit('lobby:joined', lobbyId);
    io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
    console.log(
      `Player ${playerId.substring(0, 3)} joined lobby ${lobbyId.substring(0, 3)}`,
    );
  });

  socket.on('lobby:fetch', (lobbyId: string) => {
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      socket.emit('lobby:failed', 'Failed to join lobby');
      console.error('Fetch failed: lobby session not found');
      return;
    }
    const lobbyState = lobbySession.getLobbyState();
    if (!lobbyState.playerIds.includes(playerId)) {
      socket.emit('lobby:failed', 'Player does not belong to the lobby');
      console.error('Fetch failed: player does not belong to the lobby');
      return;
    }
    socket.join(lobbyId);
    socket.emit('lobby:update', lobbyState);
    console.log(
      `Player ${playerId.substring(0, 3)} fetched state from lobby ${lobbyId.substring(0, 3)}`,
    );
  });

  socket.on('lobby:exit', () => {
    const lobbyId = findLobbyId(socket);
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);
    if (!lobbySession) {
      socket.emit('lobby:failed', 'Failed to exit lobby');
      console.error('Exit failed: lobby session not found');
      return;
    }

    const gameState = lobbySession.getGameState();
    const isHost = playerId === lobbySession.getHost();
    const tooFewPlayers =
      lobbySession.getGameState().endTime !== null &&
      lobbySession.getPlayers().size <= 2;

    if (isHost) {
      notifyPlayers(lobbyId, 'Host has left the lobby. Lobby closing.');
      setTimeout(() => cleanupLobby(lobbyId, lobbySession), 3000);
      console.log('Lobby closed: host left lobby');
    } else if (tooFewPlayers) {
      notifyPlayers(lobbyId, 'Not enough players to continue. Lobby closing.');
      setTimeout(() => cleanupLobby(lobbyId, lobbySession), 3000);
      console.log('Lobby: closed: not enough players to continue.');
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
        setTimeout(
          () => io.to(lobbyId).emit('game:resumed', gameState.endTime!),
          3000,
        );
        console.log(`Resume: player who started the pause left`);
      }
      lobbySession.removePlayer(playerId);
      socket.leave(lobbyId);
      io.to(lobbyId).emit('lobby:update', lobbySession.getLobbyState());
      io.to(lobbyId).emit(
        'game:announce',
        `Player ${playerId.substring(3, 0)} left}`,
      );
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
      console.log('Resume: lobby ID not found');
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
    const lobbyId = findLobbyId(socket)!;
    if (!lobbyId) return;
    const lobbySession = sessions.get(lobbyId);
    lobbySession?.updatePlayerInput(playerId, keyState);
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
  const lobbyId = [...socket.rooms].find((room) => room !== socket.id);
  if (!lobbyId) console.log('Lobby ID not found');
  socket.emit('lobby:failed', 'Lobby ID not found');
  return lobbyId;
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
