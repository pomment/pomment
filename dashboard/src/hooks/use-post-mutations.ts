import { useMutation } from '@tanstack/react-query';
import { useToast } from '@tuuject/koi-react/toast';
import { api } from '../api';
import { queryClient, queryKeys } from '../lib/query';
import { errorText } from '../lib/utils';
import { useIdentityStore } from '../stores/identity';
import type { Post, Thread } from '../types';

// 避免进行中的请求用旧数据覆盖下面写入的缓存
async function cancelThreadQueries(threadId: number): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: queryKeys.thread(threadId) }),
    queryClient.cancelQueries({ queryKey: queryKeys.posts(threadId) }),
  ]);
}

export function useSetPostHidden(threadId: number) {
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ post, hidden }: { post: Post; hidden: boolean }) => api.updatePost(threadId, { ...post, hidden }),
    onMutate: () => cancelThreadQueries(threadId),
    onSuccess: (updated, { post }) => {
      queryClient.setQueryData<Post[]>(queryKeys.posts(threadId), (items = []) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (updated.hidden !== post.hidden)
        queryClient.setQueryData<Thread>(queryKeys.thread(threadId), (thread) =>
          thread ? { ...thread, amount: Math.max(0, thread.amount + (updated.hidden ? -1 : 1)) } : thread,
        );
      void queryClient.invalidateQueries({ queryKey: queryKeys.threads, exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.comments });
      toast({ tone: 'success', title: updated.hidden ? '评论已隐藏' : '评论已公开' });
    },
    onError: (error, { hidden }) =>
      toast({ tone: 'error', title: hidden ? '隐藏失败' : '公开失败', description: errorText(error) }),
  });
}

/** parent 为 0 时发表顶层评论 */
export function useCreatePost(threadId: number, parent: number) {
  const { toast } = useToast();
  return useMutation({
    mutationFn: (content: string) =>
      api.createPost(threadId, parent, content.trim(), useIdentityStore.getState().identity),
    onMutate: () => cancelThreadQueries(threadId),
    onSuccess: (created) => {
      queryClient.setQueryData<Post[]>(queryKeys.posts(threadId), (items = []) => [...items, created]);
      queryClient.setQueryData<Thread>(queryKeys.thread(threadId), (thread) =>
        thread ? { ...thread, amount: thread.amount + 1, latestPostAt: created.createdAt } : thread,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.threads, exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.comments });
      toast({ tone: 'success', title: parent ? '回复已发布' : '评论已发布' });
    },
    onError: (error) => toast({ tone: 'error', title: '发布失败', description: errorText(error) }),
  });
}
