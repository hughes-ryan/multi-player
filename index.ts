import { createRouter } from './src/router';

import socket from './src/client/socketClient';
socket.on('connect', () => {
  console.log('connected');
});

const app = document.getElementById('app');
if (!app) throw new Error('App container not found');
const router = createRouter(app);
router.navigate('Home');
