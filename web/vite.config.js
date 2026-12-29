import { defineConfig } from 'vite';
export default defineConfig({
  build: { target: 'es2023', assetsInlineLimit: 0 },
  server: { proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: false } } },
});
