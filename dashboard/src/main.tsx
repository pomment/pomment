import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { queryClient } from './lib/query';
import { router } from './router';
import { useUiStore } from './stores/ui';

// 前进和后退不经过点击事件，所以在这里关闭手机导航。
// 在跳转开始时关：等加载完再关，会把加载期间刚打开的导航也关掉。
router.subscribe('onBeforeNavigate', ({ pathChanged }) => {
  if (pathChanged) useUiStore.getState().setMobileNavOpen(false);
});

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app root element');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
);
