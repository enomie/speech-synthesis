import { defineConfig } from 'vite';

// Single source for the dev port and the relative build base (dist/ works from any folder).
export default defineConfig({
  base: './',
  server: { port: 21487, strictPort: true },
  preview: { port: 21487, strictPort: true },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
});
