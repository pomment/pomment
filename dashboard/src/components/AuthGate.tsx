import { useQuery } from '@tanstack/react-query';
import { Button } from '@tuuject/koi-react/button';
import { Spinner } from '@tuuject/koi-react/spinner';
import { css } from '@tuuject/koi-react/styled-system/css';
import { api, isUnauthorized } from '../api';
import { queryKeys } from '../lib/query';
import { errorText } from '../lib/utils';
import { LoginPage } from '../pages/LoginPage';
import { AppShell } from './app-shell/AppShell';
import { DisconnectedIcon } from './icons';
import { StatusPage } from './StatusPage';

export function AuthGate() {
  const session = useQuery({ queryKey: queryKeys.session, queryFn: api.health });

  if (session.isPending)
    return (
      <main className={css({ display: 'grid', placeItems: 'center', minHeight: '100%', color: 'text-muted' })}>
        <title>Pomment</title>
        <Spinner size="lg" />
      </main>
    );

  if (session.isError && !isUnauthorized(session.error))
    return (
      <StatusPage
        icon={<DisconnectedIcon size={64} />}
        title="评论服务暂时用不了"
        message={errorText(session.error)}
        action={
          <Button loading={session.isFetching} onClick={() => void session.refetch()}>
            重试
          </Button>
        }
      />
    );

  return session.isError ? <LoginPage /> : <AppShell />;
}
