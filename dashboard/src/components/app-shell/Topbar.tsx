import { IconButton } from '@tuuject/koi-react/button';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useUiStore } from '../../stores/ui';
import { MenuIcon, SidebarIcon } from '../icons';
import { Breadcrumbs } from './Breadcrumbs';
import { HEADER_HEIGHT, TOPBAR_Z_INDEX } from './shared';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

export function Topbar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);
  return (
    <header
      className={css({
        position: 'sticky',
        top: 0,
        zIndex: TOPBAR_Z_INDEX,
        display: 'flex',
        alignItems: 'center',
        gap: '2',
        boxSizing: 'content-box',
        height: HEADER_HEIGHT,
        paddingInline: '4',
        bg: 'surface',
        borderBottomWidth: '1px',
        borderBottomStyle: 'solid',
        borderBottomColor: 'divider',
      })}
    >
      <IconButton
        icon={<MenuIcon />}
        label="打开导航"
        className={css({ md: { display: 'none' } })}
        onClick={() => setMobileNavOpen(true)}
      />
      <IconButton
        icon={<SidebarIcon />}
        label={collapsed ? '展开侧边栏' : '收起侧边栏'}
        aria-expanded={!collapsed}
        className={css({ display: { base: 'none', md: 'inline-flex' } })}
        onClick={toggleSidebar}
      />
      <Breadcrumbs />
      <div className={css({ flex: '1' })} />
      <ThemeToggle />
      <UserMenu />
    </header>
  );
}
