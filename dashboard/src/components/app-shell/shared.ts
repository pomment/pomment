import { sizes, space } from '@tuuject/koi-tokens/dimensions';

export const SIDEBAR_WIDTH = '248px';
export const SIDEBAR_WIDTH_COLLAPSED = '72px';
export const HEADER_HEIGHT = `${sizes['control-md'] + space['2'] * 2}px`;
/** 低于 Koi 的弹层（900 起），高于页面内容 */
export const TOPBAR_Z_INDEX = 40;

/** 和 Koi 组件相同的键盘焦点样式，包里没有导出 */
export const focusRing = {
  outlineWidth: '2px',
  outlineStyle: 'solid',
  outlineColor: 'focus-ring',
  outlineOffset: '2px',
} as const;
