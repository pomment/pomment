import { useLocation, useNavigate, useRouter } from '@tanstack/react-router';
import { NavMenu } from '@tuuject/koi-react/nav-menu';
import { sizes } from '@tuuject/koi-tokens/dimensions';
import { CommentIcon, CommentsIcon } from '../icons';

/** 桌面侧边栏和手机抽屉共用的导航。讨论的所有子页面都属于「讨论」。 */
export function SidebarContent({ rail = false, onNavigate }: { rail?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const value = pathname.startsWith('/comments') ? 'comments' : 'threads';
  return (
    <NavMenu
      orientation="vertical"
      brand={{ logo: 'P', title: 'Pomment', subtitle: '评论管理' }}
      items={[
        {
          value: 'threads',
          label: '讨论',
          icon: <CommentsIcon size={sizes.icon} />,
          href: router.history.createHref('/threads'),
        },
        {
          value: 'comments',
          label: '评论',
          icon: <CommentIcon size={sizes.icon} />,
          href: router.history.createHref('/comments'),
        },
      ]}
      value={value}
      collapsed={rail}
      onSelect={(selected, _item, details) => {
        const event = details.event as MouseEvent;
        // 在新标签页打开等操作交给浏览器
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        void navigate({ to: selected === 'comments' ? '/comments' : '/threads' });
        onNavigate?.();
      }}
    />
  );
}
