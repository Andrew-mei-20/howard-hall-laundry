import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Keep browser requests same-origin while Express runs on its own port.
    proxy: { '/api': 'http://127.0.0.1:3001' },
  },
});
