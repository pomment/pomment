import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 内联到 <head>，首次绘制前就确定浅色或深色，避免闪烁
const themeInit = readFileSync(createRequire(import.meta.url).resolve('@tuuject/koi-tokens/theme-init.js'), 'utf8');

export default defineConfig({
  // 资源使用相对地址，反向代理添加路径前缀后仍然有效
  base: './',
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    {
      name: 'koi-theme-init',
      transformIndexHtml: () => [{ tag: 'script', children: themeInit, injectTo: 'head-prepend' }],
    },
  ],
  server: {
    port: 5173,
    proxy: {
      '/admin': { target: 'http://127.0.0.1:8080' },
    },
  },
});
