import { CommentIcon, CommentsIcon, MailIcon } from './components/icons';

/** 主导航。侧边栏、手机抽屉和水平导航共用。讨论的所有子页面都属于「讨论」。 */
export const NAV_ITEMS = [
  { to: '/threads', label: '讨论', icon: CommentsIcon },
  { to: '/comments', label: '评论', icon: CommentIcon },
  { to: '/mail-test', label: '发信测试', icon: MailIcon },
] as const;
