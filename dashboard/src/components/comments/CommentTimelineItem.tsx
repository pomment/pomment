import { css } from '@tuuject/koi-react/styled-system/css';
import { sizes } from '@tuuject/koi-tokens/dimensions';
import type { PostListItem } from '../../types';
import { CommentsIcon } from '../icons';
import { AppLink, ButtonLink } from '../links';
import { CommentBody, postAnchor } from './CommentBody';

/** 全部评论里的一条。比讨论页少操作按钮，多一行所在讨论。 */
export function CommentTimelineItem({ post }: { post: PostListItem }) {
  const id = String(post.threadId);
  return (
    <li className={css({ display: 'flex', alignItems: 'flex-start', gap: '3' })}>
      <CommentBody
        post={post}
        parent={post.parentName === null ? undefined : { id: post.parent, name: post.parentName }}
        threadId={id}
        context={
          <span
            className={css({
              display: 'flex',
              alignItems: 'center',
              gap: '1',
              minWidth: '0',
              textStyle: 'small',
              color: 'text-muted',
            })}
          >
            <CommentsIcon size={sizes['icon-sm']} className={css({ flexShrink: '0' })} />
            {/* 标题太长就收成一行省略号，完整内容放在 title 里，和讨论列表一样 */}
            <AppLink
              variant="plain"
              to="/threads/$id"
              params={{ id }}
              title={post.threadTitle || '未命名讨论'}
              className={css({
                minWidth: '0',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              })}
            >
              {post.threadTitle || '未命名讨论'}
            </AppLink>
          </span>
        }
      >
        <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', marginInlineStart: '-1' })}>
          <ButtonLink
            variant="ghost"
            color="secondary"
            iconStart={<CommentsIcon />}
            to="/threads/$id"
            params={{ id }}
            hash={postAnchor(post.id)}
          >
            在讨论中查看
          </ButtonLink>
        </div>
      </CommentBody>
    </li>
  );
}
