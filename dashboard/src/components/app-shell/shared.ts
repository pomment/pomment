import { sizes } from '@tuuject/koi-tokens/dimensions';

export const SIDEBAR_WIDTH = '248px';
export const SIDEBAR_WIDTH_COLLAPSED = '72px';
/** 顶栏每一行的高度。行与行之间、上下边缘的留白都是 HEADER_ROW_GAP，由外层提供 */
export const HEADER_ROW_HEIGHT = `${sizes['control-md']}px`;
export const HEADER_ROW_GAP = '2';
/** 水平导航时，顶栏和页面内容共用的居中宽度。侧边栏布局占满宽度 */
export const CONTENT_MAX_WIDTH = '1280px';
/** 低于 Koi 的弹层（900 起），高于页面内容 */
export const TOPBAR_Z_INDEX = 40;

/** 和 Koi 组件相同的键盘焦点样式，包里没有导出 */
export const focusRing = {
  outlineWidth: '2px',
  outlineStyle: 'solid',
  outlineColor: 'focus-ring',
  outlineOffset: '2px',
} as const;
