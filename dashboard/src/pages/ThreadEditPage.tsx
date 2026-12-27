import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { Alert } from '@tuuject/koi-react/alert';
import { Button } from '@tuuject/koi-react/button';
import { Card } from '@tuuject/koi-react/card';
import { Checkbox } from '@tuuject/koi-react/checkbox';
import { Field } from '@tuuject/koi-react/field';
import { Input } from '@tuuject/koi-react/input';
import { PageHeader } from '@tuuject/koi-react/page-header';
import { Skeleton } from '@tuuject/koi-react/skeleton';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useToast } from '@tuuject/koi-react/toast';
import { Controller, useForm } from 'react-hook-form';
import { ApiError, api } from '../api';
import { LoadError } from '../components/LoadError';
import { ButtonLink } from '../components/links';
import { NotFound } from '../components/NotFound';
import { queryClient, queryKeys } from '../lib/query';
import { errorText, positiveInteger, validHttpUrl } from '../lib/utils';
import type { Thread } from '../types';

export function ThreadEditPage() {
  const { id } = useParams({ from: '/threads/$id_/edit' });
  const threadId = positiveInteger(id);
  if (threadId === null) return <NotFound />;
  return (
    <div className={css({ maxWidth: '768px', marginInline: 'auto' })}>
      <PageHeader title="编辑讨论" />
      <ThreadLoader key={threadId} threadId={threadId} />
    </div>
  );
}

function ThreadLoader({ threadId }: { threadId: number }) {
  const query = useQuery({ queryKey: queryKeys.thread(threadId), queryFn: () => api.getThread(threadId) });
  if (query.data) return <ThreadEditor thread={query.data} />;
  if (query.isError)
    return <LoadError error={query.error} retrying={query.isFetching} onRetry={() => void query.refetch()} />;
  return <Skeleton className={css({ height: '400px', borderRadius: 'panel' })} />;
}

function ThreadEditor({ thread }: { thread: Thread }) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const id = String(thread.id);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { title: thread.title, url: thread.url, slug: thread.slug, locked: thread.locked } });
  const save = useMutation({
    mutationFn: api.updateThread,
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.thread(thread.id), updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.threads }),
        // 讨论标题变了，全部评论里的所在讨论也要更新
        queryClient.invalidateQueries({ queryKey: queryKeys.comments }),
      ]);
      toast({ tone: 'success', title: '讨论已保存' });
      await navigate({ to: '/threads/$id', params: { id } });
    },
    onError: (error) => {
      if (isSlugTaken(error)) setError('slug', { message: '这个 Slug 已经被别的讨论用了。' }, { shouldFocus: true });
    },
  });

  return (
    <Card>
      <form
        noValidate
        onSubmit={handleSubmit((values) => save.mutate({ ...thread, ...values }))}
        className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}
      >
        {save.isError && !isSlugTaken(save.error) && (
          <Alert tone="error" title="保存失败">
            {errorText(save.error)}
          </Alert>
        )}
        <Field label="标题" error={errors.title?.message}>
          <Input {...register('title', { validate: (value) => value.trim() !== '' || '请填写标题。' })} />
        </Field>
        <Field label="页面地址" optional error={errors.url?.message}>
          <Input
            type="url"
            dir="ltr"
            placeholder="https://example.com/article"
            {...register('url', {
              validate: (value) => !value || validHttpUrl(value) || '地址要以 http:// 或 https:// 开头。',
            })}
          />
        </Field>
        <Field
          label="Slug"
          error={errors.slug?.message}
          help="页面靠它找到这个讨论。改了以后，页面上评论组件的设置也要一起改。"
        >
          <Input
            dir="ltr"
            placeholder="article-slug"
            {...register('slug', { validate: (value) => value.trim() !== '' || '请填写 Slug。' })}
          />
        </Field>
        <Controller
          control={control}
          name="locked"
          render={({ field }) => (
            <Checkbox
              label="锁定讨论"
              description="访客不能再发表评论。"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
        <div className={css({ display: 'flex', justifyContent: 'flex-end', gap: '2', marginBlockStart: '2' })}>
          <ButtonLink variant="ghost" color="secondary" to="/threads/$id" params={{ id }}>
            取消
          </ButtonLink>
          <Button type="submit" loading={save.isPending}>
            保存
          </Button>
        </div>
      </form>
    </Card>
  );
}

function isSlugTaken(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}
