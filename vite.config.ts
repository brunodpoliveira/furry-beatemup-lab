import { defineConfig } from 'vite';

// The game page is index.html at the root. The lab has its own server (pnpm lab).
export default defineConfig({
  server: { watch: { ignored: ['**/runs/**', '**/out/**', '**/queue/**', '**/lab/**'] } },
  // Name each three entry here. A three addon that Vite finds late gets its own copy of three on the first load,
  // and `instanceof` then fails on the objects of the loader (the fox model did not load on the first page).
  optimizeDeps: {
    entries: ['index.html'],
    include: ['three', 'three/addons/loaders/GLTFLoader.js', 'three/addons/utils/SkeletonUtils.js'],
  },
  resolve: { dedupe: ['three'] },
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
});
