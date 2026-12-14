import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const r = (p) => resolve(root, p);

/**
 * ORBIS 前端构建配置（手写，不使用脚手架模板）。
 *
 * 前后端分离：本工程只产出 dist/，由 nginx 托管；/api 由 nginx 反代到 Spring Boot。
 * - 多页入口：门户 / 登录注册 / 登录别名 / 管理后台
 * - 开发期 /api 代理到 Spring Boot（默认 8081）
 * - emptyOutDir=false：dist/assets 有 37M 静态图片，每次构建清空会重复复制
 *   （旧 hash 产物由 postbuild 清理 dist/web，不会累积）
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
    emptyOutDir: false,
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
