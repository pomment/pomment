import { useLocation, useNavigate, useRouter } from '@tanstack/react-router';
import type { NavMenuProps } from '@tuuject/koi-react/nav-menu';
import { sizes } from '@tuuject/koi-tokens/dimensions';
import { NAV_ITEMS } from '../../nav';

/** 三处导航共用的 NavMenu 数据。onNavigate 只在当前标签页跳转后调用，手机抽屉用它关闭自己。 */
export function useNavMenu(onNavigate?: () => void): Pick<NavMenuProps, 'items' | 'value' | 'onSelect'> {
  const router = useRouter();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });

  return {
    items: NAV_ITEMS.map(({ to, label, icon: Icon }) => ({
      value: to,
      label,
      icon: <Icon size={sizes.icon} />,
      href: router.history.createHref(to),
    })),
    value: NAV_ITEMS.find(({ to }) => pathname === to || pathname.startsWith(`${to}/`))?.to,
    onSelect: (value, _item, details) => {
      const event = details.event as MouseEvent;
      // 在新标签页打开等操作交给浏览器
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const to = NAV_ITEMS.find((item) => item.to === value)?.to;
      if (to === undefined) return;
      void navigate({ to });
      onNavigate?.();
    },
  };
}
