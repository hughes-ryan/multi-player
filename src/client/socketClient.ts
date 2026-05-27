import { io } from 'socket.io-client';

// Creates & stores a unique player Id to maintain the same socket connection
export const playerId = localStorage.getItem('playerId') ?? crypto.randomUUID();
localStorage.setItem('playerId', playerId);

// Create & Export a single socket instance
const socket = io(globalThis.location.origin, { auth: { playerId } });

export default socket;
