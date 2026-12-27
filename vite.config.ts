import { defineConfig } from 'vite';

// The game page is index.html at the root. The lab has its own server (pnpm lab).
export default defineConfig({
  server: { watch: { ignored: ['**/runs/**', '**/out/**', '**/queue/**', '**/lab/**'] } },
  optimizeDeps: { entries: ['index.html'] },
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
});
