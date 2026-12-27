import { NavMenu } from '@tuuject/koi-react/nav-menu';
import { useNavMenu } from './use-nav-menu';

/** 桌面侧边栏和手机抽屉共用的导航 */
export function SidebarContent({ rail = false, onNavigate }: { rail?: boolean; onNavigate?: () => void }) {
  const { items, value, onSelect } = useNavMenu(onNavigate);
  return (
    <NavMenu
      orientation="vertical"
      brand={{ logo: 'P', title: 'Pomment', subtitle: '评论管理' }}
      items={items}
      value={value}
      collapsed={rail}
      onSelect={onSelect}
    />
  );
}
