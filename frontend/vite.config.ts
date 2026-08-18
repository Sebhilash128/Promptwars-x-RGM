import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';

function dualDistPlugin() {
  return {
    name: 'dual-dist-sync',
    closeBundle() {
      const frontendDist = path.resolve(__dirname, 'dist');
      const rootDist = path.resolve(__dirname, '../dist');
      if (fs.existsSync(frontendDist)) {
        fs.mkdirSync(rootDist, { recursive: true });
        fs.cpSync(frontendDist, rootDist, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), dualDistPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      '@tech-recommender/shared': path.resolve(__dirname, '../shared/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
