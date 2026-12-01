import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend origin is exposed to the client via VITE_API_URL.
// In dev it points at the local wrangler dev server; in Pages build set it
// to your deployed Worker URL via the Pages dashboard env var.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
