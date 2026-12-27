import { Field } from '@tuuject/koi-react/field';
import { css } from '@tuuject/koi-react/styled-system/css';
import { Textarea } from '@tuuject/koi-react/textarea';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { isIdentitySet, useIdentityStore } from '../../stores/identity';

/** 发表评论和回复共用的内容输入 */
export function ContentForm({
  id,
  label,
  onSubmit,
  children,
}: {
  id?: string;
  label: string;
  onSubmit: (content: string) => void;
  children?: ReactNode;
}) {
  const identity = useIdentityStore((state) => state.identity);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { content: '' } });

  return (
    <form
      id={id}
      noValidate
      onSubmit={handleSubmit(({ content }) => onSubmit(content))}
      className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}
    >
      <Field
        label={label}
        error={errors.content?.message}
        help={
          isIdentitySet(identity)
            ? `会以「${identity.name}」的身份发布。`
            : '还没有设置回复身份，发布时会先请你填写姓名和邮箱。'
        }
      >
        <Textarea
          {...register('content', { validate: (value) => value.trim() !== '' || '写点内容再发布吧。' })}
          className={css({ fieldSizing: 'content', maxHeight: '16lh' })}
        />
      </Field>
      {children}
    </form>
  );
}
