import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [vue()],
  define: {
    // vue-i18n compiles messages with new Function() by default, which the
    // admin's CSP (script-src 'self', no 'unsafe-eval') blocks. JIT mode
    // interprets the message AST instead, so no eval is needed.
    __INTLIFY_JIT_COMPILATION__: true,
  },
  server: {
    port: 5174,
    cors: true,
    fs: { allow: [projectRoot, path.resolve(projectRoot, '..')] },
    proxy: {
      '/api': { target: 'https://backend-tijara-plus-stage.be-kite.com', changeOrigin: true, secure: false },
      '/storage': { target: 'https://backend-tijara-plus-stage.be-kite.com', changeOrigin: true, secure: false },
      // Same-origin backend images so the crop modal can export them from a canvas.
      '/public/storage': { target: 'https://backend-tijara-plus-stage.be-kite.com', changeOrigin: true, secure: false },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Only third-party libraries get a chunk of their own. Each screen stays in the chunk Rollup makes for its own
        // lazy import: forcing screens into named chunks (as before) pulled shared code into them, so the login page
        // preloaded the dashboard, products, orders, blog and admins screens (QA 2026-12-02).
        manualChunks(id) {
          if (id.includes('node_modules/chart.js')) return 'chart-vendor';
          return undefined;
        },
      },
    },
  },
});
