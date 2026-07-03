import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const webDir = dirname(fileURLToPath(import.meta.url));
// Apostrofo in D'Avino rompe gli import /@fs/ in dev: preferire unita K: (subst)
const projectRoot = existsSync('K:/agent') ? 'K:/' : resolve(webDir, '..');

export default defineConfig({
  root: webDir,
  plugins: [react()],
  resolve: {
    preserveSymlinks: true,
    alias: {
      '@agent': resolve(projectRoot, 'agent'),
      '@services': resolve(projectRoot, 'services'),
      '@types': resolve(projectRoot, 'types'),
      '@mock': resolve(projectRoot, 'mock'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      allow: [projectRoot],
    },
    proxy: {
      '/ws': {
        target: 'http://127.0.0.1:8787',
        ws: true,
        changeOrigin: true,
      },
      '/api/proxy-health': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        rewrite: () => '/health',
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
