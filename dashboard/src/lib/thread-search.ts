import type { Thread } from '../types';

export type ThreadStatus = 'open' | 'locked';

/** 讨论列表地址中的筛选条件和页码 */
export interface ThreadsSearch {
  q?: string;
  status?: ThreadStatus;
  page?: number;
}

export function parseThreadsSearch(search: Record<string, unknown>): ThreadsSearch {
  // 路由会把纯数字的关键词解析成数字
  const q = search.q === undefined ? '' : String(search.q).trim();
  const page = Number(search.page);
  return {
    q: q || undefined,
    status: search.status === 'open' || search.status === 'locked' ? search.status : undefined,
    page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
  };
}

export function filterThreads(threads: Thread[], { q, status }: ThreadsSearch): Thread[] {
  const keyword = q?.toLowerCase();
  return threads.filter(
    (thread) =>
      (!status || thread.locked === (status === 'locked')) &&
      (!keyword || `${thread.title} ${thread.slug} ${thread.url}`.toLowerCase().includes(keyword)),
  );
}
