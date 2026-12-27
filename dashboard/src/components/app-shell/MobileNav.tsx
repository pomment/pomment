import { Drawer } from '@tuuject/koi-react/drawer';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useUiStore } from '../../stores/ui';
import { SIDEBAR_WIDTH } from './shared';
import { SidebarContent } from './SidebarContent';

export function MobileNav() {
  const open = useUiStore((state) => state.mobileNavOpen);
  const setOpen = useUiStore((state) => state.setMobileNavOpen);
  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      side="start"
      title="主导航"
      hideTitle
      // 留白由 NavMenu 提供，和桌面侧边栏一致
      className={css({ width: SIDEBAR_WIDTH, padding: '0' })}
      classNames={{ body: css({ padding: '0', overflow: 'hidden' }) }}
    >
      <SidebarContent onNavigate={() => setOpen(false)} />
    </Drawer>
  );
}
