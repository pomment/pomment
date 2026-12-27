import { useMutation } from '@tanstack/react-query';
import { Alert } from '@tuuject/koi-react/alert';
import { Button } from '@tuuject/koi-react/button';
import { Card } from '@tuuject/koi-react/card';
import { Field } from '@tuuject/koi-react/field';
import { Input } from '@tuuject/koi-react/input';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useForm } from 'react-hook-form';
import { api, isUnauthorized } from '../api';
import { ThemeToggle } from '../components/app-shell/ThemeToggle';
import { queryClient, queryKeys } from '../lib/query';
import { errorText } from '../lib/utils';
import type { Credentials } from '../types';

export function LoginPage() {
  const login = useMutation({
    mutationFn: api.login,
    onSuccess: () => queryClient.setQueryData(queryKeys.session, null),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Credentials>({ defaultValues: { username: '', password: '' } });

  return (
    <main className={css({ display: 'grid', placeItems: 'center', minHeight: '100%', padding: '4' })}>
      <title>登录 - Pomment</title>
      <div className={css({ position: 'fixed', top: '4', insetInlineEnd: '4' })}>
        <ThemeToggle />
      </div>
      <Card className={css({ width: 'min(400px, 100%)' })}>
        <div className={css({ display: 'flex', alignItems: 'center', gap: '3', marginBlockEnd: '6' })}>
          <span
            aria-hidden="true"
            className={css({
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: '0',
              width: 'control-lg',
              height: 'control-lg',
              borderRadius: 'xl',
              bg: 'secondary-solid',
              color: 'on-secondary-solid',
              textStyle: 'heading-3',
            })}
          >
            P
          </span>
          <div>
            <h1 className={css({ margin: '0', textStyle: 'heading-2', color: 'text' })}>Pomment</h1>
            <p className={css({ margin: '0', textStyle: 'small', color: 'text-muted' })}>评论管理</p>
          </div>
        </div>
        {login.isError && (
          <Alert tone="error" className={css({ marginBlockEnd: '4' })}>
            {isUnauthorized(login.error) ? '用户名或密码不对，请检查一下。' : errorText(login.error)}
          </Alert>
        )}
        <form
          noValidate
          className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}
          onSubmit={handleSubmit((credentials) => login.mutate(credentials))}
        >
          <Field label="用户名" error={errors.username?.message}>
            <Input {...register('username', { required: '请填写用户名' })} autoComplete="username" />
          </Field>
          <Field label="密码" error={errors.password?.message}>
            <Input
              type="password"
              {...register('password', { required: '请填写密码' })}
              autoComplete="current-password"
            />
          </Field>
          <Button type="submit" size="lg" fullWidth loading={login.isPending}>
            登录
          </Button>
        </form>
      </Card>
    </main>
  );
}
