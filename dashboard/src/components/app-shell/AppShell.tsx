import { Outlet } from '@tanstack/react-router';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useMediaQuery } from '../../hooks/use-media-query';
import { usePageTitle } from '../../hooks/use-page-title';
import { IdentityDialog } from '../IdentityDialog';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  const desktop = useMediaQuery('(min-width: 768px)');
  const title = usePageTitle();
  return (
    <div className={css({ display: 'flex', minHeight: '100%', bg: 'page-bg' })}>
      <title>{title ? `${title} - Pomment` : 'Pomment'}</title>
      {desktop ? <Sidebar /> : <MobileNav />}
      <div className={css({ display: 'flex', flexDirection: 'column', flex: '1', minWidth: '0' })}>
        <Topbar />
        <main className={css({ flex: '1', padding: { base: '4', md: '6' } })}>
          <Outlet />
        </main>
      </div>
      <IdentityDialog />
    </div>
  );
}
