import socket from './src/client/socketClient';
socket.on('connect', () => {
  console.log('connected');
});
const startLink = document.getElementById('game-start-link');
startLink?.addEventListener('click', () => {
  socket.emit('game:start');
});
