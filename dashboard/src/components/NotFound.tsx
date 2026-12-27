import { Empty } from '@tuuject/koi-react/empty';
import { InvalidLinkIcon } from './icons';
import { ButtonLink } from './links';

export function NotFound() {
  return (
    <Empty
      icon={<InvalidLinkIcon size={28} />}
      title="找不到这个页面"
      description="它可能已经被删除，或者链接没有复制完整。"
      action={
        <ButtonLink variant="outline" to="/threads">
          查看全部讨论
        </ButtonLink>
      }
    />
  );
}
