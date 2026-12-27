import { Button } from '@tuuject/koi-react/button';
import { Dialog } from '@tuuject/koi-react/dialog';
import { Field } from '@tuuject/koi-react/field';
import { Input } from '@tuuject/koi-react/input';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useToast } from '@tuuject/koi-react/toast';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useIdentityStore } from '../stores/identity';
import { useUiStore } from '../stores/ui';
import type { AdminIdentity } from '../types';

export function IdentityDialog() {
  const formId = useId();
  const open = useUiStore((state) => state.identityOpen);
  const closeIdentity = useUiStore((state) => state.closeIdentity);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeIdentity();
      }}
      title="回复身份"
      description="发表评论时显示的姓名和邮箱，只保存在这个浏览器里。"
      size="sm"
      footer={
        <>
          <Button variant="ghost" color="secondary" onClick={closeIdentity}>
            取消
          </Button>
          <Button type="submit" form={formId}>
            保存
          </Button>
        </>
      }
    >
      <IdentityForm id={formId} />
    </Dialog>
  );
}

function IdentityForm({ id }: { id: string }) {
  const { toast } = useToast();
  const identity = useIdentityStore((state) => state.identity);
  const saveIdentity = useIdentityStore((state) => state.saveIdentity);
  const closeIdentity = useUiStore((state) => state.closeIdentity);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminIdentity>({ defaultValues: identity });

  const submit = handleSubmit(({ name, email }) => {
    const { afterIdentity } = useUiStore.getState();
    saveIdentity({ name: name.trim(), email: email.trim() });
    closeIdentity();
    if (afterIdentity) afterIdentity();
    else toast({ tone: 'success', title: '回复身份已保存' });
  });

  return (
    <form id={id} noValidate onSubmit={submit} className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
      <Field label="姓名" error={errors.name?.message}>
        <Input
          {...register('name', { validate: (value) => value.trim() !== '' || '请填写姓名' })}
          autoComplete="name"
        />
      </Field>
      <Field label="邮箱" error={errors.email?.message}>
        <Input
          type="email"
          {...register('email', { validate: (value) => value.trim() !== '' || '请填写邮箱' })}
          autoComplete="email"
        />
      </Field>
    </form>
  );
}
