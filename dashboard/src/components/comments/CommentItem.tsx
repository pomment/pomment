import { Badge } from '@tuuject/koi-react/badge';
import { Button, IconButton } from '@tuuject/koi-react/button';
import { ChatBubble } from '@tuuject/koi-react/chat-bubble';
import { css } from '@tuuject/koi-react/styled-system/css';
import type { CSSProperties } from 'react';
import { useMediaQuery } from '../../hooks/use-media-query';
import { formatDate } from '../../lib/utils';
import type { Post } from '../../types';
import { CopyIcon, EditIcon, HideIcon, ReplyIcon, ShowIcon } from '../icons';
import { AppLink, ButtonLink } from '../links';
import { PostAvatar } from '../PostAvatar';

const MAX_DEPTH = 5;

export function postAnchor(id: number): string {
  return `post-${id}`;
}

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
  return (
    <li
      id={postAnchor(post.id)}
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
      <PostAvatar post={post} />
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '2', flex: '1', minWidth: '0' })}>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
          <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2' })}>
            <span className={css({ textStyle: 'label', color: 'text', overflowWrap: 'anywhere' })}>
              {post.name || '匿名'}
            </span>
            {post.byAdmin && <Badge tone="primary">管理员</Badge>}
            {post.hidden && <Badge tone="warning">已隐藏</Badge>}
          </div>
          <div
            className={css({
              display: 'flex',
              flexWrap: 'wrap',
              columnGap: '3',
              textStyle: 'small',
              color: 'text-muted',
              overflowWrap: 'anywhere',
            })}
          >
            <time dateTime={new Date(post.createdAt).toISOString()}>{formatDate(post.createdAt)}</time>
            {post.email && <bdi dir="ltr">{post.email}</bdi>}
            {parent && (
              <AppLink variant="plain" to="/threads/$id" params={{ id: threadId }} hash={postAnchor(parent.id)}>
                回复 {parent.name || '匿名'}
              </AppLink>
            )}
          </div>
        </div>
        <ChatBubble
          data-highlighted={highlighted || undefined}
          className={css({
            alignSelf: 'flex-start',
            maxWidth: '100%',
            whiteSpace: 'pre-wrap',
            transitionProperty: 'background-color',
            transitionDuration: 'fast',
            '&[data-highlighted]': { bg: 'action-subtle', color: 'on-action-subtle' },
          })}
        >
          {post.content}
        </ChatBubble>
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
      </div>
    </li>
  );
}
