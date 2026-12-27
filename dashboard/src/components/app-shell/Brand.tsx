import { css } from '@tuuject/koi-react/styled-system/css';

/** 水平导航时放在顶栏里的品牌，尺寸和 NavMenu 的水平品牌一致。侧边栏的品牌由 NavMenu 显示。 */
export function Brand() {
  return (
    <div className={css({ display: 'flex', alignItems: 'center', flexShrink: '0', gap: '3' })}>
      <span
        aria-hidden="true"
        className={css({
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 'control-md',
          height: 'control-md',
          borderRadius: 'xl',
          bg: 'secondary-solid',
          color: 'on-secondary-solid',
          textStyle: 'body',
          fontWeight: 'bold',
        })}
      >
        P
      </span>
      <span className={css({ textStyle: 'body', fontWeight: 'bold', color: 'text', whiteSpace: 'nowrap' })}>
        Pomment
      </span>
    </div>
  );
}
