import { useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate, useSearch } from '@tanstack/react-router';
import { IconButton } from '@tuuject/koi-react/button';
import { Empty } from '@tuuject/koi-react/empty';
import { SearchIcon } from '@tuuject/koi-react/icons';
import { PageHeader } from '@tuuject/koi-react/page-header';
import { Pagination } from '@tuuject/koi-react/pagination';
import { css } from '@tuuject/koi-react/styled-system/css';
import { Switch } from '@tuuject/koi-react/switch';
import { useToast } from '@tuuject/koi-react/toast';
import { api } from '../api';
import { CommentFilterForm } from '../components/comments/CommentFilterForm';
import { CommentSkeleton } from '../components/comments/CommentSkeleton';
import { CommentTimelineItem } from '../components/comments/CommentTimelineItem';
import { NoCommentsIcon, RefreshIcon } from '../components/icons';
import { LoadError } from '../components/LoadError';
import { ButtonLink } from '../components/links';
import { endOfDay, startOfDay } from '../lib/comments-search';
import { queryKeys } from '../lib/query';
import { errorText } from '../lib/utils';
import type { PostListParams } from '../types';

const PAGE_SIZE = 20;
const SKELETON_COUNT = 5;

/** 只有翻页时才保留上一页的内容。筛选或排序变了就重新加载，
 *  不然上一个条件的 total 会被当成当前条件的。 */
function sameConditions(previousKey: unknown, current: PostListParams): boolean {
  const previous = previousKey as PostListParams | undefined;
  return previous?.from === current.from && previous?.to === current.to && previous?.order === current.order;
}

export function CommentsPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const search = useSearch({ from: '/comments' });
  const order = search.order ?? 'desc';
  const page = search.page ?? 1;
  const params = {
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    order,
    from: startOfDay(search.from),
    to: endOfDay(search.to),
  };
  const commentsQuery = useQuery({
    queryKey: [...queryKeys.comments, params],
    queryFn: () => api.listAllPosts(params),
    placeholderData: (previous, previousQuery) =>
      previous && sameConditions(previousQuery?.queryKey[1], params) ? previous : undefined,
  });
  const total = commentsQuery.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = search.from !== undefined || search.to !== undefined;

  async function reload() {
    const { error } = await commentsQuery.refetch();
    if (error) toast({ tone: 'error', title: '刷新失败', description: errorText(error) });
  }

  return (
    <>
      {/* 页码超出范围时换到最后一页。数据里的总数不受分页影响，所以能直接算出来 */}
      {commentsQuery.data && page > pageCount && (
        <Navigate to="/comments" search={{ ...search, page: pageCount }} replace />
      )}
      <PageHeader title="评论" />
      <CommentFilterForm
        value={search}
        onSearch={(filters) => void navigate({ to: '/comments', search: { ...filters, order: search.order } })}
      />
      <div
        className={css({ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '3', marginBlock: '5' })}
      >
        <Switch
          label="最早的在前"
          checked={order === 'asc'}
          onCheckedChange={(checked) =>
            void navigate({
              to: '/comments',
              search: { ...search, order: checked ? 'asc' : undefined, page: undefined },
            })
          }
        />
        <IconButton
          icon={<RefreshIcon />}
          label="刷新"
          disabled={commentsQuery.isFetching}
          onClick={() => void reload()}
        />
      </div>
      {commentsQuery.isError && !commentsQuery.data ? (
        <LoadError
          error={commentsQuery.error}
          retrying={commentsQuery.isFetching}
          onRetry={() => void commentsQuery.refetch()}
        />
      ) : commentsQuery.isPending ? (
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '6' })} aria-busy="true">
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <CommentSkeleton key={index} />
          ))}
        </div>
      ) : total === 0 ? (
        filtered ? (
          <Empty
            icon={<SearchIcon size={28} />}
            title="没有符合条件的评论"
            action={
              <ButtonLink variant="outline" to="/comments" search={{ order: search.order }}>
                清除筛选条件
              </ButtonLink>
            }
          />
        ) : (
          <Empty
            icon={<NoCommentsIcon size={28} />}
            title="还没有评论"
            description="收到第一条评论后会出现在这里。"
          />
        )
      ) : (
        <>
          <ol className={css({ display: 'flex', flexDirection: 'column', gap: '6', margin: '0', padding: '0' })}>
            {commentsQuery.data?.posts.map((post) => <CommentTimelineItem key={post.id} post={post} />)}
          </ol>
          <div
            className={css({
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '3',
              padding: '4',
            })}
          >
            <span className={css({ textStyle: 'small', color: 'text-muted' })}>共 {total} 条评论</span>
            {pageCount > 1 && (
              <Pagination
                variant="compact"
                page={page}
                pageCount={pageCount}
                onChange={(next) => void navigate({ to: '/comments', search: { ...search, page: next } })}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}
