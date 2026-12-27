import { NavMenu } from '@tuuject/koi-react/nav-menu';
import { css } from '@tuuject/koi-react/styled-system/css';
import { CONTENT_MAX_WIDTH, HEADER_ROW_HEIGHT } from './shared';
import { useNavMenu } from './use-nav-menu';

/** 水平导航，顶栏的第二行。品牌在第一行，留白由外层提供。 */
export function TopNav() {
  const { items, value, onSelect } = useNavMenu();
  return (
    <div
      className={css({
        display: 'flex',
        width: '100%',
        maxWidth: CONTENT_MAX_WIDTH,
        marginInline: 'auto',
        height: HEADER_ROW_HEIGHT,
        paddingInline: '6',
      })}
    >
      <NavMenu
        orientation="horizontal"
        items={items}
        value={value}
        onSelect={onSelect}
        className={css({ padding: '0' })}
      />
    </div>
  );
}
