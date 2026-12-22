// The IDE's own dev server (npm run ide). Apart from the game's vite.config.ts, so nothing of it reaches the game's build.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { dataFiles } from './data-server.ts';

export default defineConfig({
  // its own dependency cache: two dev servers on one cache rewrite it under each other
  cacheDir: 'node_modules/.vite-ide',
  optimizeDeps: { entries: ['tools/*/index.html'] },
  // only this machine; 5190 belongs to another IDE of his
  server: { host: '127.0.0.1', port: 5192, strictPort: true },
  plugins: [dataFiles(), react(), tailwindcss()],
});
