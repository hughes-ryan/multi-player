import { io, Socket } from 'socket.io-client';
import { SOCKET_URL } from './networkConfig';

// Creates & stores a unique player Id to maintain the same socket connection
export const playerId = localStorage.getItem('playerId') ?? crypto.randomUUID();
localStorage.setItem('playerId', playerId);

// Create & Export a single socket instance
const socket: Socket = io(SOCKET_URL, { auth: { playerId } });

export default socket;
