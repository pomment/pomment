import { Button } from '@tuuject/koi-react/button';
import { Empty } from '@tuuject/koi-react/empty';
import { WarningIcon } from '@tuuject/koi-react/icons';
import { ApiError } from '../api';
import { errorText } from '../lib/utils';
import { NotFound } from './NotFound';

export function LoadError({ error, retrying, onRetry }: { error: unknown; retrying: boolean; onRetry: () => void }) {
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  return (
    <Empty
      role="alert"
      icon={<WarningIcon size={28} />}
      title="加载失败"
      description={errorText(error)}
      action={
        <Button variant="outline" loading={retrying} onClick={onRetry}>
          重新加载
        </Button>
      }
    />
  );
}
