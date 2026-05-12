import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        lobby: resolve(__dirname, 'public/lobby.html'),
        game: resolve(__dirname, 'public/game.html'),
      },
    },
  },
});
