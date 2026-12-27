import { css } from '@tuuject/koi-react/styled-system/css';
import { useUiStore } from '../../stores/ui';
import { SIDEBAR_WIDTH, SIDEBAR_WIDTH_COLLAPSED } from './shared';
import { SidebarContent } from './SidebarContent';

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  return (
    <aside
      data-collapsed={collapsed}
      className={css({
        display: 'flex',
        flexDirection: 'column',
        flexShrink: '0',
        position: 'sticky',
        top: 0,
        alignSelf: 'flex-start',
        height: '100dvh',
        width: SIDEBAR_WIDTH,
        bg: 'surface',
        borderInlineEndWidth: '1px',
        borderInlineEndStyle: 'solid',
        borderInlineEndColor: 'divider',
        transition: 'width token(durations.fast) token(easings.out)',
        '&[data-collapsed=true]': { width: SIDEBAR_WIDTH_COLLAPSED },
      })}
    >
      <SidebarContent rail={collapsed} />
    </aside>
  );
}
