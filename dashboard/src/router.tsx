import { createHashHistory, createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  scrollRestoration: true,
  scrollRestorationBehavior: 'instant',
  // 跳到被回复的评论。居中显示，不会被固定的顶栏挡住。
  defaultHashScrollIntoView: { behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
  interface StaticDataRouteOption {
    /** 页面名称，用于面包屑和浏览器标题 */
    title?: string;
  }
}
