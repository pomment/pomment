import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** 桌面上导航的位置：左侧边栏，或顶栏下面的一行。手机上始终是抽屉 */
export type NavLayout = 'sidebar' | 'horizontal';

interface UiState {
  /** 只用于侧边栏布局 */
  sidebarCollapsed: boolean;
  navLayout: NavLayout;
  mobileNavOpen: boolean;
  identityOpen: boolean;
  /** 保存身份后继续执行的操作，例如打开回复框 */
  afterIdentity: (() => void) | null;
  toggleSidebar: () => void;
  setNavLayout: (layout: NavLayout) => void;
  setMobileNavOpen: (open: boolean) => void;
  openIdentity: (then?: () => void) => void;
  closeIdentity: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      navLayout: 'sidebar',
      mobileNavOpen: false,
      identityOpen: false,
      afterIdentity: null,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setNavLayout: (navLayout) => set({ navLayout }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      openIdentity: (then) => set({ identityOpen: true, afterIdentity: then ?? null }),
      closeIdentity: () => set({ identityOpen: false, afterIdentity: null }),
    }),
    {
      name: 'pomment-admin-ui',
      partialize: ({ sidebarCollapsed, navLayout }) => ({ sidebarCollapsed, navLayout }),
    },
  ),
);

// 手机导航只存在于窄屏。窗口变宽时关闭它，再变窄时就不会自己弹出来。
window.matchMedia('(min-width: 768px)').addEventListener('change', (event) => {
  if (event.matches) useUiStore.getState().setMobileNavOpen(false);
});
