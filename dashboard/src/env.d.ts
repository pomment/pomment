/// <reference types="vite/client" />
interface Window {
  // 由 theme-init.js 定义，见 vite.config.ts
  koiSetTheme?: (theme: 'light' | 'dark' | null) => void;
}
