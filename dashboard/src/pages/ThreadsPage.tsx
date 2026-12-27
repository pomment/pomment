import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Button, IconButton } from '@tuuject/koi-react/button';
import { Empty } from '@tuuject/koi-react/empty';
import { SearchIcon } from '@tuuject/koi-react/icons';
import { PageHeader } from '@tuuject/koi-react/page-header';
import { Pagination } from '@tuuject/koi-react/pagination';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useToast } from '@tuuject/koi-react/toast';
import { useState } from 'react';
import { api } from '../api';
import { CommentsIcon, RecountIcon, RefreshIcon } from '../components/icons';
import { ButtonLink } from '../components/links';
import { LoadError } from '../components/LoadError';
import { ThreadFilterForm } from '../components/threads/ThreadFilterForm';
import { ThreadTable } from '../components/threads/ThreadTable';
import { queryClient, queryKeys } from '../lib/query';
import { filterThreads } from '../lib/thread-search';
import { errorText } from '../lib/utils';

const THREAD_SORT_KEY = 'pomment-admin-thread-sort';
const PAGE_SIZE = 20;

export function ThreadsPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const search = useSearch({ from: '/threads/' });
  const [latestFirst, setLatestFirst] = useState(() => localStorage.getItem(THREAD_SORT_KEY) !== 'oldest');
  const threadsQuery = useQuery({ queryKey: queryKeys.threads, queryFn: api.listThreads });
  const recount = useMutation({
    mutationFn: api.refreshThreads,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.threads });
      toast({ tone: 'success', title: '评论数已重新统计' });
    },
    onError: (error) => toast({ tone: 'error', title: '重新统计失败', description: errorText(error) }),
  });

  const matched =
    threadsQuery.data &&
    filterThreads(threadsQuery.data, search).sort((a, b) =>
      latestFirst ? b.latestPostAt - a.latestPostAt : a.latestPostAt - b.latestPostAt,
    );
  const pageCount = Math.max(1, Math.ceil((matched?.length ?? 0) / PAGE_SIZE));
  const page = Math.min(search.page ?? 1, pageCount);

  function toggleSort() {
    setLatestFirst(!latestFirst);
    localStorage.setItem(THREAD_SORT_KEY, latestFirst ? 'oldest' : 'latest');
  }

  async function reload() {
    const { error } = await threadsQuery.refetch();
    if (error) toast({ tone: 'error', title: '刷新失败', description: errorText(error) });
  }

  return (
    <>
      <PageHeader title="讨论" />
      <ThreadFilterForm
        value={search}
        onSearch={(filters) => void navigate({ to: '/threads', search: filters })}
      />
      <div
        className={css({
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '3',
          marginBlock: '5',
        })}
      >
        <Button
          variant="outline"
          color="secondary"
          iconStart={<RecountIcon />}
          loading={recount.isPending}
          onClick={() => recount.mutate()}
        >
          重新统计评论数
        </Button>
        <IconButton
          icon={<RefreshIcon />}
          label="刷新"
          disabled={threadsQuery.isFetching}
          onClick={() => void reload()}
        />
      </div>
      {threadsQuery.isError && !matched ? (
        <LoadError
          error={threadsQuery.error}
          retrying={threadsQuery.isFetching}
          onRetry={() => void threadsQuery.refetch()}
        />
      ) : matched?.length === 0 ? (
        threadsQuery.data?.length ? (
          <Empty
            icon={<SearchIcon size={28} />}
            title="没有符合条件的讨论"
            action={
              <ButtonLink variant="outline" to="/threads" search={{}}>
                清除筛选条件
              </ButtonLink>
            }
          />
        ) : (
          <Empty icon={<CommentsIcon size={28} />} title="还没有讨论" description="收到第一条评论后会出现在这里。" />
        )
      ) : (
        <ThreadTable
          threads={matched?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
          latestFirst={latestFirst}
          onToggleSort={toggleSort}
        />
      )}
      {matched && matched.length > 0 && (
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
          <div className={css({ display: 'flex', gap: '3', textStyle: 'small', color: 'text-muted' })}>
            <span>共 {matched.length} 个讨论</span>
            <span>{matched.reduce((sum, thread) => sum + thread.amount, 0)} 条公开评论</span>
          </div>
          {pageCount > 1 && (
            <Pagination
              variant="compact"
              page={page}
              pageCount={pageCount}
              onChange={(next) => void navigate({ to: '/threads', search: { ...search, page: next } })}
            />
          )}
        </div>
      )}
    </>
  );
}
