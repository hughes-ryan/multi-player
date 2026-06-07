import { io, Socket } from 'socket.io-client';
import { SOCKET_URL } from './networkConfig';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../../shared/types';

// Creates & stores a unique player Id to maintain the same socket connection
export const playerId = localStorage.getItem('playerId') ?? crypto.randomUUID();
localStorage.setItem('playerId', playerId);

// Create & Export a single socket instance
const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  import.meta.env.DEV ? SOCKET_URL : globalThis.location.origin,
  { auth: { playerId } },
);

export default socket;
