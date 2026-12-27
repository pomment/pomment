import { Skeleton } from '@tuuject/koi-react/skeleton';
import { css } from '@tuuject/koi-react/styled-system/css';

export function CommentSkeleton() {
  return (
    <div className={css({ display: 'flex', gap: '3' })}>
      <Skeleton className={css({ flexShrink: '0', width: 'control-md', height: 'control-md', borderRadius: 'full' })} />
      <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2', flex: '1' })}>
        <Skeleton className={css({ width: '160px', height: 'control-md', borderRadius: 'lg' })} />
        <Skeleton className={css({ width: 'min(480px, 100%)', height: '64px', borderRadius: 'xl' })} />
      </div>
    </div>
  );
}
