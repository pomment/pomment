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
import { Textarea } from '@tuuject/koi-react/textarea';
import { useToast } from '@tuuject/koi-react/toast';
import type { ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { api } from '../api';
import { LoadError } from '../components/LoadError';
import { ButtonLink } from '../components/links';
import { NotFound } from '../components/NotFound';
import { queryClient, queryKeys } from '../lib/query';
import { errorText, formatDate, positiveInteger } from '../lib/utils';
import type { Post } from '../types';

export function PostEditPage() {
  const { id, postId } = useParams({ from: '/threads/$id_/posts/$postId/edit' });
  const threadId = positiveInteger(id);
  const targetId = positiveInteger(postId);
  if (threadId === null || targetId === null) return <NotFound />;
  return (
    <div className={css({ maxWidth: '1120px', marginInline: 'auto', containerType: 'inline-size' })}>
      <PageHeader title="编辑评论" />
      <PostLoader threadId={threadId} postId={targetId} />
    </div>
  );
}

function PostLoader({ threadId, postId }: { threadId: number; postId: number }) {
  const query = useQuery({
    queryKey: queryKeys.post(threadId, postId),
    queryFn: () => api.getPost(threadId, postId),
  });
  if (query.data)
    return (
      <div
        className={css({
          display: 'grid',
          alignItems: 'start',
          gap: '6',
          gridTemplateColumns: 'minmax(0, 1fr)',
          '@container (min-width: 880px)': { gridTemplateColumns: 'minmax(0, 1fr) 360px' },
        })}
      >
        <PostEditor key={`${query.data.id}-${query.data.updatedAt}`} threadId={threadId} post={query.data} />
        <PostDetails post={query.data} />
      </div>
    );
  if (query.isError)
    return <LoadError error={query.error} retrying={query.isFetching} onRetry={() => void query.refetch()} />;
  return <Skeleton className={css({ height: '560px', borderRadius: 'panel' })} />;
}

function PostEditor({ threadId, post }: { threadId: number; post: Post }) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const id = String(threadId);
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: post.name,
      email: post.email,
      website: post.website,
      content: post.content,
      hidden: post.hidden,
      receiveEmail: post.receiveEmail,
      byAdmin: post.byAdmin,
    },
  });
  const save = useMutation({
    mutationFn: (values: Partial<Post>) => api.updatePost(threadId, { ...post, ...values }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.post(threadId, post.id), updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.posts(threadId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.thread(threadId), exact: true }),
        queryClient.invalidateQueries({ queryKey: queryKeys.threads, exact: true }),
        queryClient.invalidateQueries({ queryKey: queryKeys.comments }),
      ]);
      toast({ tone: 'success', title: '评论已保存' });
      await navigate({ to: '/threads/$id', params: { id } });
    },
  });
  const filled = (message: string) => ({ validate: (value: string) => value.trim() !== '' || message });

  return (
    <Card>
      <form
        noValidate
        onSubmit={handleSubmit((values) => save.mutate(values))}
        className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}
      >
        {save.isError && (
          <Alert tone="error" title="保存失败">
            {errorText(save.error)}
          </Alert>
        )}
        <div
          className={css({
            display: 'grid',
            alignItems: 'start',
            gap: '4',
            gridTemplateColumns: { base: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
          })}
        >
          <Field label="姓名" error={errors.name?.message}>
            <Input {...register('name', filled('请填写姓名。'))} />
          </Field>
          <Field label="邮箱" error={errors.email?.message}>
            <Input type="email" dir="ltr" {...register('email', filled('请填写邮箱。'))} />
          </Field>
        </div>
        <Field label="网站" optional>
          <Input type="url" dir="ltr" placeholder="https://example.com" {...register('website')} />
        </Field>
        <Field label="内容" error={errors.content?.message}>
          <Textarea
            rows={8}
            {...register('content', filled('评论内容不能为空。'))}
            className={css({ fieldSizing: 'content', minHeight: '8lh', maxHeight: '24lh' })}
          />
        </Field>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
          <Controller
            control={control}
            name="hidden"
            render={({ field }) => (
              <Checkbox label="隐藏这条评论" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          <Controller
            control={control}
            name="receiveEmail"
            render={({ field }) => (
              <Checkbox label="有人回复时发邮件通知" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          <Controller
            control={control}
            name="byAdmin"
            render={({ field }) => (
              <Checkbox label="标记为管理员的评论" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        </div>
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

function PostDetails({ post }: { post: Post }) {
  return (
    <Card title="其他信息">
      <dl
        className={css({
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          columnGap: '6',
          rowGap: '3',
          margin: '0',
        })}
      >
        <Detail label="发表时间">{formatDate(post.createdAt)}</Detail>
        <Detail label="更新时间">{formatDate(post.updatedAt)}</Detail>
        <Detail label="评分">{post.rating}</Detail>
        <Detail label="评论 ID" mono>
          {post.id}
        </Detail>
        <Detail label="回复的评论 ID" mono>
          {post.parent || null}
        </Detail>
        <Detail label="邮箱哈希" mono>
          {post.emailHashed}
        </Detail>
        <Detail label="编辑密钥" mono>
          {post.editKey}
        </Detail>
        <Detail label="头像地址" mono>
          {post.avatar}
        </Detail>
        {post.origContent !== post.content && <Detail label="修改前的内容">{post.origContent}</Detail>}
      </dl>
    </Card>
  );
}

function Detail({ label, mono = false, children }: { label: string; mono?: boolean; children: ReactNode }) {
  const empty = children === null || children === '';
  return (
    <>
      <dt className={css({ textStyle: 'small', lineHeight: '20px', color: 'text-muted' })}>{label}</dt>
      <dd
        className={css({ margin: '0', textStyle: 'body', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' })}
      >
        {empty ? <span className={css({ color: 'text-muted' })}>无</span> : mono ? <code>{children}</code> : children}
      </dd>
    </>
  );
}
