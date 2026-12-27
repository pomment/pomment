import { useQuery } from '@tanstack/react-query';
import { useLocation, useParams } from '@tanstack/react-router';
import { Button, IconButton } from '@tuuject/koi-react/button';
import { Empty } from '@tuuject/koi-react/empty';
import { ExternalIcon } from '@tuuject/koi-react/icons';
import { PageHeader } from '@tuuject/koi-react/page-header';
import { Skeleton } from '@tuuject/koi-react/skeleton';
import { css } from '@tuuject/koi-react/styled-system/css';
import { Switch } from '@tuuject/koi-react/switch';
import { Tabs } from '@tuuject/koi-react/tabs';
import { useToast } from '@tuuject/koi-react/toast';
import { useState } from 'react';
import { api } from '../api';
import { postAnchor } from '../components/comments/CommentBody';
import { CommentComposer } from '../components/comments/CommentComposer';
import { CommentItem } from '../components/comments/CommentItem';
import { CommentSkeleton } from '../components/comments/CommentSkeleton';
import { ReplyDialog } from '../components/comments/ReplyDialog';
import { EditIcon, NoCommentsIcon, RefreshIcon } from '../components/icons';
import { LoadError } from '../components/LoadError';
import { ButtonLink } from '../components/links';
import { NotFound } from '../components/NotFound';
import { ThreadStatusBadge } from '../components/threads/ThreadStatusBadge';
import { useSetPostHidden } from '../hooks/use-post-mutations';
import { orderPostTree, postChainMarkdown } from '../lib/posts';
import { queryKeys } from '../lib/query';
import { errorText, formatDate, positiveInteger, validHttpUrl } from '../lib/utils';
import { isIdentitySet, useIdentityStore } from '../stores/identity';
import { useUiStore } from '../stores/ui';
import type { Post, Thread } from '../types';

const POST_SORT_KEY = 'pomment-admin-post-sort';

const column = css({ maxWidth: '960px', marginInline: 'auto' });

export function ThreadPage() {
  const { id } = useParams({ from: '/threads/$id' });
  const threadId = positiveInteger(id);
  if (threadId === null) return <NotFound />;
  return <ThreadDetail key={threadId} threadId={threadId} />;
}

function ThreadDetail({ threadId }: { threadId: number }) {
  const { toast } = useToast();
  const threadQuery = useQuery({ queryKey: queryKeys.thread(threadId), queryFn: () => api.getThread(threadId) });
  const postsQuery = useQuery({ queryKey: queryKeys.posts(threadId), queryFn: () => api.listPosts(threadId) });
  const thread = threadQuery.data;
  const posts = postsQuery.data;
  const fetching = threadQuery.isFetching || postsQuery.isFetching;

  async function reload() {
    const results = await Promise.all([threadQuery.refetch(), postsQuery.refetch()]);
    const error = results.find((result) => result.error)?.error;
    if (error) toast({ tone: 'error', title: '刷新失败', description: errorText(error) });
  }

  if (thread && posts)
    return (
      <div className={column}>
        <ThreadHeader thread={thread} />
        <CommentComposer threadId={threadId} />
        <CommentList threadId={threadId} posts={posts} reloading={fetching} onReload={() => void reload()} />
      </div>
    );

  const error = threadQuery.error ?? postsQuery.error;
  if (error)
    return (
      <LoadError
        error={error}
        retrying={fetching}
        onRetry={() => void Promise.all([threadQuery.refetch(), postsQuery.refetch()])}
      />
    );

  return (
    <div className={column} aria-busy="true">
      <Skeleton className={css({ width: 'min(320px, 100%)', height: '56px', borderRadius: 'lg', marginBlockEnd: '6' })} />
      <Skeleton className={css({ height: '224px', borderRadius: 'panel' })} />
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '6', marginBlockStart: '6' })}>
        <CommentSkeleton />
        <CommentSkeleton />
        <CommentSkeleton />
      </div>
    </div>
  );
}

function ThreadHeader({ thread }: { thread: Thread }) {
  return (
    <PageHeader
      title={thread.title || '未命名讨论'}
      description={
        <span className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '3', rowGap: '1' })}>
          <ThreadStatusBadge locked={thread.locked} />
          <span>{thread.amount} 条公开评论</span>
          {thread.firstPostAt > 0 && <span>第一条评论发表于 {formatDate(thread.firstPostAt)}</span>}
        </span>
      }
      actions={
        <>
          {validHttpUrl(thread.url) && (
            <Button
              variant="outline"
              color="secondary"
              iconStart={<ExternalIcon />}
              href={thread.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              打开页面
            </Button>
          )}
          <ButtonLink
            variant="outline"
            color="secondary"
            iconStart={<EditIcon />}
            to="/threads/$id/edit"
            params={{ id: String(thread.id) }}
          >
            编辑讨论
          </ButtonLink>
        </>
      }
    />
  );
}

function CommentList({
  threadId,
  posts,
  reloading,
  onReload,
}: {
  threadId: number;
  posts: Post[];
  reloading: boolean;
  onReload: () => void;
}) {
  const { toast } = useToast();
  const hash = useLocation({ select: (location) => location.hash });
  const [view, setView] = useState('chronological');
  const [ascending, setAscending] = useState(() => localStorage.getItem(POST_SORT_KEY) === 'ascending');
  const [reply, setReply] = useState<{ post: Post | null; open: boolean; key: number }>({
    post: null,
    open: false,
    key: 0,
  });
  const setHidden = useSetPostHidden(threadId);
  const byId = new Map(posts.map((post) => [post.id, post]));
  const ordered =
    view === 'tree'
      ? orderPostTree(posts, ascending)
      : [...posts]
          .sort((a, b) => (ascending ? a.createdAt - b.createdAt : b.createdAt - a.createdAt))
          .map((post) => ({ post, depth: 0 }));

  function openReply(post: Post) {
    const show = () => setReply((current) => ({ post, open: true, key: current.key + 1 }));
    if (isIdentitySet(useIdentityStore.getState().identity)) show();
    else useUiStore.getState().openIdentity(show);
  }

  async function copyChain(post: Post) {
    try {
      await navigator.clipboard.writeText(postChainMarkdown(posts, post));
      toast({ tone: 'success', title: '已复制这条评论和它的上文' });
    } catch {
      toast({ tone: 'error', title: '复制失败', description: '浏览器不允许访问剪贴板。' });
    }
  }

  return (
    <section aria-label="评论" className={css({ marginBlockStart: '6' })}>
      <div
        className={css({
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '3',
        })}
      >
        <Tabs
          label="排列方式"
          value={view}
          onChange={setView}
          items={[
            { value: 'chronological', label: '按时间' },
            { value: 'tree', label: '按回复关系' },
          ]}
        />
        <div className={css({ display: 'flex', alignItems: 'center', gap: '3' })}>
          <Switch
            label="最早的在前"
            checked={ascending}
            onCheckedChange={(checked) => {
              setAscending(checked);
              localStorage.setItem(POST_SORT_KEY, checked ? 'ascending' : 'descending');
            }}
          />
          <IconButton icon={<RefreshIcon />} label="刷新" disabled={reloading} onClick={onReload} />
        </div>
      </div>
      {posts.length === 0 ? (
        <Empty icon={<NoCommentsIcon size={28} />} title="还没有评论" />
      ) : (
        <ol
          className={css({ display: 'flex', flexDirection: 'column', gap: '6', margin: '0', padding: '0', marginBlockStart: '6' })}
        >
          {ordered.map(({ post, depth }) => (
            <CommentItem
              key={post.id}
              post={post}
              parent={byId.get(post.parent)}
              threadId={String(threadId)}
              depth={depth}
              highlighted={hash === postAnchor(post.id)}
              toggling={setHidden.isPending && setHidden.variables.post.id === post.id}
              onReply={() => openReply(post)}
              onCopyChain={() => void copyChain(post)}
              onToggleHidden={() => setHidden.mutate({ post, hidden: !post.hidden })}
            />
          ))}
        </ol>
      )}
      <ReplyDialog
        threadId={threadId}
        post={reply.post}
        open={reply.open}
        formKey={reply.key}
        onOpenChange={(open) => setReply((current) => ({ ...current, open }))}
      />
    </section>
  );
}
