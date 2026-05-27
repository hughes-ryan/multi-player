import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {},
    },
  },
  server: {
    allowedHosts: true,
    proxy: { '/socket.io': 'http://localhost:3000' },
  },
});
