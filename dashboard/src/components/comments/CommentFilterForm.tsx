import { ErrorIcon } from '@tuuject/koi-react/icons';
import { Input } from '@tuuject/koi-react/input';
import { css, cx } from '@tuuject/koi-react/styled-system/css';
import { field } from '@tuuject/koi-react/styled-system/recipes';
import { sizes } from '@tuuject/koi-tokens/dimensions';
import { useId, useState } from 'react';
import type { CommentsSearch } from '../../lib/comments-search';
import { SearchForm } from '../SearchForm';

type Filters = Pick<CommentsSearch, 'from' | 'to'>;

export function CommentFilterForm({ value, onSearch }: { value: Filters; onSearch: (filters: Filters) => void }) {
  const errorId = useId();
  const [draft, setDraft] = useState({ from: value.from ?? '', to: value.to ?? '' });
  const [error, setError] = useState<string>();
  // 地址中的条件改变时（例如后退），表单跟着更新
  const applied = JSON.stringify([value.from, value.to]);
  const [seen, setSeen] = useState(applied);
  if (applied !== seen) {
    setSeen(applied);
    setDraft({ from: value.from ?? '', to: value.to ?? '' });
    setError(undefined);
  }

  function edit(name: keyof typeof draft, text: string) {
    setDraft({ ...draft, [name]: text });
    setError(undefined);
  }

  // 一个标签下有两个输入框，不能用 Field，只借用它的样式
  const styles = field();
  const dateProps = {
    type: 'date',
    invalid: error !== undefined,
    'aria-describedby': error === undefined ? undefined : errorId,
    // 完整显示日期至少要 130px，不够时结束日期换到下一行
    className: css({ flex: '1 1 130px', minWidth: '0' }),
  } as const;

  return (
    <SearchForm
      appliedCount={value.from || value.to ? 1 : 0}
      onSubmit={(form) => {
        // 没填完整的日期读出来是空值，不提示的话就像没有筛选
        if ([...form.querySelectorAll('input')].some((input) => input.validity.badInput)) {
          setError('请把日期填完整。');
          return;
        }
        // 日期是 YYYY-MM-DD，直接比字符串和比日期一样。开始晚于结束时不发请求。
        if (draft.from && draft.to && draft.from > draft.to) {
          setError('结束日期不能早于开始日期。');
          return;
        }
        setError(undefined);
        onSearch({ from: draft.from || undefined, to: draft.to || undefined });
      }}
      onReset={() => {
        setDraft({ from: '', to: '' });
        setError(undefined);
        onSearch({});
      }}
    >
      {/* legend 不能参与弹性布局，所以显示的标签是 span，legend 只给读屏用 */}
      <fieldset className={css({ display: 'contents' })}>
        <legend className={css({ srOnly: true })}>发表时间</legend>
        {/* 占两列：一列里放两个日期，常见的桌面宽度下会被切掉 */}
        <div
          className={cx(
            styles.root,
            css({ minWidth: '0', '@container (min-width: 480px)': { gridColumn: 'span 2' } }),
          )}
        >
          <span aria-hidden="true" className={styles.label}>
            发表时间
          </span>
          <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1', minWidth: '0' })}>
            <Input
              {...dateProps}
              aria-label="开始日期"
              max={draft.to || undefined}
              value={draft.from}
              onChange={(event) => edit('from', event.target.value)}
            />
            <span className={css({ color: 'text-muted', flex: 'none' })}>-</span>
            <Input
              {...dateProps}
              aria-label="结束日期"
              min={draft.from || undefined}
              value={draft.to}
              onChange={(event) => edit('to', event.target.value)}
            />
          </div>
          {error !== undefined && (
            <p id={errorId} role="alert" className={styles.error}>
              <ErrorIcon size={sizes['icon-xs']} />
              <span>{error}</span>
            </p>
          )}
        </div>
      </fieldset>
    </SearchForm>
  );
}
