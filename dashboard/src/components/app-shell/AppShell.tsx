import { Outlet } from '@tanstack/react-router';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useMediaQuery } from '../../hooks/use-media-query';
import { usePageTitle } from '../../hooks/use-page-title';
import { useUiStore } from '../../stores/ui';
import { IdentityDialog } from '../IdentityDialog';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { CONTENT_MAX_WIDTH, HEADER_ROW_GAP, TOPBAR_Z_INDEX } from './shared';
import { Topbar } from './Topbar';
import { TopNav } from './TopNav';

export function AppShell() {
  const desktop = useMediaQuery('(min-width: 768px)');
  const horizontal = useUiStore((state) => state.navLayout === 'horizontal') && desktop;
  const title = usePageTitle();
  return (
    <div className={css({ display: 'flex', minHeight: '100%', bg: 'page-bg' })}>
      <title>{title ? `${title} - Pomment` : 'Pomment'}</title>
      {!desktop ? <MobileNav /> : horizontal ? null : <Sidebar />}
      <div className={css({ display: 'flex', flexDirection: 'column', flex: '1', minWidth: '0' })}>
        <header
          className={css({
            position: 'sticky',
            top: 0,
            zIndex: TOPBAR_Z_INDEX,
            display: 'flex',
            flexDirection: 'column',
            gap: HEADER_ROW_GAP,
            paddingBlock: HEADER_ROW_GAP,
            bg: 'surface',
            borderBottomWidth: '1px',
            borderBottomStyle: 'solid',
            borderBottomColor: 'divider',
          })}
        >
          <Topbar desktop={desktop} horizontal={horizontal} />
          {horizontal && <TopNav />}
        </header>
        <main
          data-narrow={horizontal || undefined}
          className={css({
            flex: '1',
            padding: { base: '4', md: '6' },
            '&[data-narrow=true]': { width: '100%', maxWidth: CONTENT_MAX_WIDTH, marginInline: 'auto' },
          })}
        >
          <Outlet />
        </main>
      </div>
      <IdentityDialog />
    </div>
  );
}
