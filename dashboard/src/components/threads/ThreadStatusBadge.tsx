import { Badge } from '@tuuject/koi-react/badge';

export function ThreadStatusBadge({ locked }: { locked: boolean }) {
  return <Badge tone={locked ? 'warning' : 'neutral'}>{locked ? '已锁定' : '开放中'}</Badge>;
}
