import { defineConfig } from 'vite';

// The two pages are at the root: index.html (the training room) and arcade.html (the cabinet). The lab has its own server (pnpm lab).
export default defineConfig({
  server: { watch: { ignored: ['**/runs/**', '**/out/**', '**/queue/**', '**/lab/**'] } },
  // Name each three entry here. A three addon that Vite finds late gets its own copy of three on the first load,
  // and `instanceof` then fails on the objects of the loader (the fox model did not load on the first page).
  optimizeDeps: {
    entries: ['index.html', 'arcade.html'],
    include: ['three', 'three/addons/loaders/GLTFLoader.js', 'three/addons/utils/SkeletonUtils.js'],
  },
  resolve: { dedupe: ['three'] },
  build: {
    target: 'es2023',
    chunkSizeWarningLimit: 1500,
    rollupOptions: { input: { main: 'index.html', arcade: 'arcade.html' } },
  },
});
