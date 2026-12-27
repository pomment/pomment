import { Badge } from '@tuuject/koi-react/badge';
import { ChatBubble } from '@tuuject/koi-react/chat-bubble';
import { css } from '@tuuject/koi-react/styled-system/css';
import type { ReactNode } from 'react';
import { formatDate } from '../../lib/utils';
import type { Post } from '../../types';
import { AppLink } from '../links';
import { PostAvatar } from '../PostAvatar';

/** 评论的展示部分：头像、名字、标记、时间、邮箱、回复对象和内容。
 *  讨论页和全部评论页共用，讨论页在下面另外放操作按钮。 */
export function CommentBody({
  post,
  parent,
  threadId,
  highlighted = false,
  context,
  children,
}: {
  post: Post;
  /** 被回复的评论。顶层评论没有，已经被删除时也没有。 */
  parent?: { id: number; name: string };
  threadId: string;
  /** 高亮这一条：从全部评论页跳进来、点「回复 某某」、直接打开带 hash 的地址都是 */
  highlighted?: boolean;
  /** 名字和时间之外的一行说明，全部评论页用它显示所在讨论 */
  context?: ReactNode;
  /** 内容下面的操作 */
  children?: ReactNode;
}) {
  return (
    <>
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
          {context}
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
        {children}
      </div>
    </>
  );
}

export function postAnchor(id: number): string {
  return `post-${id}`;
}
