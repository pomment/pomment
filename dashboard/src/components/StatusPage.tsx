import { css } from '@tuuject/koi-react/styled-system/css';
import type { ReactNode } from 'react';

/** 整个页面只表达一种状态，例如无法连接到服务器 */
export function StatusPage({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  action: ReactNode;
}) {
  return (
    <main
      className={css({
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6',
        minHeight: '100%',
        padding: '4',
        textAlign: 'center',
      })}
    >
      <title>{`${title} - Pomment`}</title>
      <span className={css({ display: 'inline-flex', color: 'text-brand' })}>{icon}</span>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
        <h1 className={css({ margin: '0', textStyle: 'heading-2', color: 'text' })}>{title}</h1>
        <p className={css({ margin: '0', textStyle: 'body', color: 'text-muted' })}>{message}</p>
      </div>
      {action}
    </main>
  );
}
