import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const r = (p) => resolve(root, p);

/**
 * ORBIS 前端构建配置（手写，不使用脚手架模板）。
 *
 * - 多页入口：门户 / 登录注册 / 登录别名 / 管理后台
 * - 开发期 /api 代理到 Spring Boot（默认 8081）
 * - 产物先放 dist，postbuild 再同步到后端 static，避免误删 38M 的 assets
 */
export default defineConfig({
  base: '/',
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8081',
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: r('dist'),
    emptyOutDir: true,
    assetsDir: 'web',
    sourcemap: false,
    rollupOptions: {
      input: {
        portal: r('index.html'),
        auth: r('auth.html'),
        admin: r('admin.html'),
      },
    },
  },
  resolve: {
    alias: {
      '@': r('src'),
    },
  },
});
