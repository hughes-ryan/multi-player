import { createRouter } from './src/router';
import socket from './src/client/network/socketClient';

socket.on('connect', () => {
  console.log('client Date.now():', Date.now());
  console.log('socket connected');
});

const app = document.getElementById('app');
if (!app) throw new Error('App container not found');
const router = createRouter(app);

if (localStorage.getItem('inGame')) {
  router.navigate('Game');
} else if (localStorage.getItem('lobbyId')) {
  router.navigate('Lobby');
} else {
  router.navigate('Home');
}
