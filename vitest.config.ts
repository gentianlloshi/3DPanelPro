import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  test: {
    // React.act existon vetëm në build-in e zhvillimit; një NODE_ENV=production i mjedisit i prishte testet.
    env: { NODE_ENV: 'test' },
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
  },
});
