import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Single-file-ish output is not needed; Capacitor serves dist/ from the APK.
    // Keep assets relative so the WebView loads them from the local scheme.
    assetsDir: 'assets',
  },
  base: './',
});
