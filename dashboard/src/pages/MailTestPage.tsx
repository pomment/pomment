import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert } from '@tuuject/koi-react/alert';
import { Button } from '@tuuject/koi-react/button';
import { Card } from '@tuuject/koi-react/card';
import { Field } from '@tuuject/koi-react/field';
import { SuccessIcon } from '@tuuject/koi-react/icons';
import { Input } from '@tuuject/koi-react/input';
import { PageHeader } from '@tuuject/koi-react/page-header';
import { Skeleton } from '@tuuject/koi-react/skeleton';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useForm } from 'react-hook-form';
import { ApiError, api } from '../api';
import { SendIcon } from '../components/icons';
import { LoadError } from '../components/LoadError';
import { queryKeys } from '../lib/query';
import { errorText } from '../lib/utils';
import { useIdentityStore } from '../stores/identity';
import type { EmailSettings } from '../types';

export function MailTestPage() {
  const settings = useQuery({ queryKey: queryKeys.email, queryFn: api.getEmailSettings });
  return (
    <div className={css({ maxWidth: '768px', marginInline: 'auto' })}>
      <PageHeader title="发信测试" />
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
        {settings.data?.enabled === false && (
          <Alert tone="warning" title="回复通知没有开启">
            有新回复时不会发邮件，但这里仍然可以测试。要开启，改 config.toml 里的 email.enabled 并重启服务。
          </Alert>
        )}
        <SendForm />
        {settings.data ? (
          <SettingsCard settings={settings.data} />
        ) : settings.isError ? (
          <LoadError
            error={settings.error}
            retrying={settings.isFetching}
            onRetry={() => void settings.refetch()}
          />
        ) : (
          <Skeleton className={css({ height: '160px', borderRadius: 'panel' })} />
        )}
      </div>
    </div>
  );
}

function SendForm() {
  const defaultEmail = useIdentityStore((state) => state.identity.email);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: { email: '' },
    // 在这个页面上改了回复身份时跟着更新，已经填过的地址不动
    values: { email: defaultEmail },
    resetOptions: { keepDirtyValues: true },
  });
  const send = useMutation({
    mutationFn: api.sendTestEmail,
    onError: (error) => {
      if (isInvalidEmail(error)) setError('email', { message: '邮箱地址不正确。' }, { shouldFocus: true });
    },
  });

  return (
    <Card>
      <form
        noValidate
        onSubmit={handleSubmit(
          ({ email }) => send.mutate(email.trim()),
          // 上一次的结果和这次的错误无关
          () => send.reset(),
        )}
        className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}
      >
        {send.data?.sent && (
          <Alert title="测试邮件已发出" icon={<SuccessIcon />}>
            到 {send.variables} 的收件箱里看看。没有的话，再看看垃圾邮件。
          </Alert>
        )}
        {send.data?.sent === false && (
          <Alert tone="error" title="测试邮件没有发出去">
            <code className={css({ display: 'block', overflowWrap: 'anywhere' })}>{send.data.error}</code>
            检查 config.toml 里 email 的设置，改完要重启服务。
          </Alert>
        )}
        {send.isError && !isInvalidEmail(send.error) && (
          <Alert tone="error" title="测试邮件没有发出去">
            {errorText(send.error)}
          </Alert>
        )}
        <Field label="收件邮箱" error={errors.email?.message}>
          <Input
            type="email"
            dir="ltr"
            autoComplete="email"
            placeholder="me@example.com"
            {...register('email', { validate: (value) => value.trim() !== '' || '请填写收件邮箱。' })}
          />
        </Field>
        <div className={css({ display: 'flex', justifyContent: 'flex-end' })}>
          <Button type="submit" iconStart={<SendIcon />} loading={send.isPending}>
            发送测试邮件
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SettingsCard({ settings }: { settings: EmailSettings }) {
  const smtp = settings.mode === 'smtp';
  const rows = [
    { label: '发信方式', value: smtp ? 'SMTP' : settings.mode === 'mailgun' ? 'Mailgun' : settings.mode },
    { label: smtp ? '服务器' : '域名', value: settings.server },
    { label: '发件人', value: settings.sender },
  ];
  return (
    <Card title="当前设置">
      <dl
        className={css({
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          alignItems: 'baseline',
          columnGap: '6',
          rowGap: '2',
          margin: '0',
          textStyle: 'body',
        })}
      >
        {rows.map(({ label, value }) => (
          <div key={label} className={css({ display: 'contents' })}>
            <dt className={css({ textStyle: 'small', color: 'text-muted', whiteSpace: 'nowrap' })}>{label}</dt>
            <dd className={css({ margin: '0', overflowWrap: 'anywhere' })}>{value || '未配置'}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function isInvalidEmail(error: unknown): boolean {
  return error instanceof ApiError && error.status === 400;
}
