import { useSyncExternalStore } from 'react';

const root = document.documentElement;

// 监听属性本身，这样系统主题改变时也能更新
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/** 主题由 theme-init.js 管理，这里只读取当前值 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => (root.dataset.theme === 'dark' ? 'dark' : 'light'));
  const toggle = () => window.koiSetTheme?.(theme === 'dark' ? 'light' : 'dark');
  return { theme, toggle };
}
