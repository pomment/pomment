import { Button, IconButton } from '@tuuject/koi-react/button';
import { css } from '@tuuject/koi-react/styled-system/css';
import { type CSSProperties, useCallback } from 'react';
import { useMediaQuery } from '../../hooks/use-media-query';
import { reducedMotion } from '../../lib/utils';
import type { Post } from '../../types';
import { CopyIcon, EditIcon, HideIcon, ReplyIcon, ShowIcon } from '../icons';
import { ButtonLink } from '../links';
import { CommentBody, postAnchor } from './CommentBody';

const MAX_DEPTH = 5;

export function CommentItem({
  post,
  parent,
  threadId,
  depth,
  highlighted,
  toggling,
  onReply,
  onCopyChain,
  onToggleHidden,
}: {
  post: Post;
  /** 被回复的评论。顶层评论没有，已经被删除时也没有。 */
  parent: Post | undefined;
  threadId: string;
  depth: number;
  highlighted: boolean;
  toggling: boolean;
  onReply: () => void;
  onCopyChain: () => void;
  onToggleHidden: () => void;
}) {
  // 手机上回复会越缩越窄，去掉图标才能让按钮留在一行
  const showIcons = useMediaQuery('(min-width: 768px)');
  // 评论是异步加载的，元素出现的那一刻才滚得到。回调的身份只在高亮目标变化时改变，
  // 所以重新获取数据、切换排序、隐藏评论都不会把人拽回去。
  const scrollRef = useCallback(
    (node: HTMLLIElement | null) => {
      if (node && highlighted)
        node.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    },
    [highlighted],
  );
  return (
    <li
      id={postAnchor(post.id)}
      ref={scrollRef}
      style={{ '--depth': Math.min(depth, MAX_DEPTH) } as CSSProperties}
      className={css({
        display: 'flex',
        alignItems: 'flex-start',
        gap: '3',
        marginInlineStart: {
          base: 'calc(var(--depth) * token(spacing.3))',
          md: 'calc(var(--depth) * token(spacing.12))',
        },
      })}
    >
      <CommentBody post={post} parent={parent} threadId={threadId} highlighted={highlighted}>
        {/* 按钮自带左右留白，往回收一点，图标才能和气泡里的文字对齐 */}
        <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', marginInlineStart: '-1' })}>
          <Button variant="ghost" color="secondary" iconStart={showIcons && <ReplyIcon />} onClick={onReply}>
            回复
          </Button>
          <ButtonLink
            variant="ghost"
            color="secondary"
            iconStart={showIcons && <EditIcon />}
            to="/threads/$id/posts/$postId/edit"
            params={{ id: threadId, postId: String(post.id) }}
          >
            编辑
          </ButtonLink>
          <Button
            variant="ghost"
            color="secondary"
            iconStart={showIcons && (post.hidden ? <ShowIcon /> : <HideIcon />)}
            loading={toggling}
            onClick={onToggleHidden}
          >
            {post.hidden ? '公开' : '隐藏'}
          </Button>
          <IconButton icon={<CopyIcon />} label="连同上文一起复制" onClick={onCopyChain} />
        </div>
      </CommentBody>
    </li>
  );
}
