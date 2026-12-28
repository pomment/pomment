import { IconButton } from '@tuuject/koi-react/button';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useUiStore } from '../../stores/ui';
import { MenuIcon, RowsIcon, SidebarIcon } from '../icons';
import { Brand } from './Brand';
import { Breadcrumbs } from './Breadcrumbs';
import { CONTENT_MAX_WIDTH, HEADER_ROW_HEIGHT } from './shared';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

/** 顶栏的第一行。horizontal 只在桌面上为 true。 */
export function Topbar({ desktop, horizontal }: { desktop: boolean; horizontal: boolean }) {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const setNavLayout = useUiStore((state) => state.setNavLayout);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);
  return (
    <div
      data-narrow={horizontal || undefined}
      className={css({
        display: 'flex',
        alignItems: 'center',
        gap: '2',
        width: '100%',
        height: HEADER_ROW_HEIGHT,
        paddingInline: '4',
        // 和导航行、页面内容左右对齐
        '&[data-narrow=true]': { maxWidth: CONTENT_MAX_WIDTH, marginInline: 'auto', paddingInline: '6' },
      })}
    >
      {!desktop ? (
        <IconButton icon={<MenuIcon />} label="打开导航" onClick={() => setMobileNavOpen(true)} />
      ) : horizontal ? (
        <>
          <Brand />
          <span
            aria-hidden="true"
            className={css({ flexShrink: '0', width: '1px', height: '1rem', marginInline: '2', bg: 'divider' })}
          />
        </>
      ) : (
        <IconButton
          icon={<SidebarIcon />}
          label={collapsed ? '展开侧边栏' : '收起侧边栏'}
          aria-expanded={!collapsed}
          onClick={toggleSidebar}
        />
      )}
      <Breadcrumbs />
      <div className={css({ flex: '1' })} />
      <div className={css({ display: 'flex' })}>
        <ThemeToggle />
        {desktop && (
          <IconButton
            icon={horizontal ? <SidebarIcon /> : <RowsIcon />}
            label={horizontal ? '切换到侧边导航' : '切换到水平导航'}
            onClick={() => setNavLayout(horizontal ? 'sidebar' : 'horizontal')}
          />
        )}
      </div>
      <UserMenu />
    </div>
  );
}
