import { defineConfig } from '@pandacss/dev';

export default defineConfig({
  preflight: true,
  // 已包含 Koi 的 tokens、recipes 和全局样式，不要再加 presets 或扫描 node_modules
  designSystem: '@tuuject/koi-react',
  include: ['./src/**/*.{ts,tsx}'],
});
