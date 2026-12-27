import { useLocation, useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { Breadcrumb } from '@tuuject/koi-react/breadcrumb';
import { usePageTitle } from '../../hooks/use-page-title';

export function Breadcrumbs() {
  const router = useRouter();
  const navigate = useNavigate();
  const { id } = useParams({ strict: false });
  const pathname = useLocation({ select: (location) => location.pathname });
  const title = usePageTitle();

  // 「讨论」这一级只属于讨论的页面。评论页自己是一级，不挂在它下面。
  const underThreads = pathname.startsWith('/threads');
  const trail = underThreads ? [{ label: '讨论', path: '/threads', go: () => navigate({ to: '/threads' }) }] : [];
  if (underThreads && id !== undefined)
    trail.push({
      label: '讨论详情',
      path: `/threads/${id}`,
      go: () => navigate({ to: '/threads/$id', params: { id } }),
    });
  const ancestors = trail.filter((crumb) => crumb.label !== title);

  return (
    <Breadcrumb
      items={[
        ...ancestors.map(({ label, path, go }) => ({
          label,
          href: router.history.createHref(path),
          onSelect: (details: { event: Event }) => {
            const event = details.event as MouseEvent;
            // 在新标签页打开等操作交给浏览器
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            void go();
          },
        })),
        ...(title ? [{ label: title, current: true }] : []),
      ]}
    />
  );
}
