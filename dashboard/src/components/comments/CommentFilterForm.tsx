import { Button } from '@tuuject/koi-react/button';
import { Card } from '@tuuject/koi-react/card';
import { Field } from '@tuuject/koi-react/field';
import { SearchIcon } from '@tuuject/koi-react/icons';
import { Input } from '@tuuject/koi-react/input';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useState } from 'react';
import type { CommentsSearch } from '../../lib/comments-search';

type Filters = Pick<CommentsSearch, 'from' | 'to'>;

export function CommentFilterForm({ value, onSearch }: { value: Filters; onSearch: (filters: Filters) => void }) {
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

  function edit(field: keyof typeof draft, text: string) {
    setDraft({ ...draft, [field]: text });
    setError(undefined);
  }

  return (
    <Card>
      <form
        className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '4' })}
        onSubmit={(event) => {
          event.preventDefault();
          // 日期是 YYYY-MM-DD，直接比字符串和比日期一样。开始晚于结束时不发请求。
          if (draft.from && draft.to && draft.from > draft.to) {
            setError('结束日期不能早于开始日期。');
            return;
          }
          onSearch({ from: draft.from || undefined, to: draft.to || undefined });
        }}
      >
        {/* 两个日期各自可能因为错误提示变高，包成一组顶端对齐，
            标签和输入框才始终在同一行；按钮留在外面，跟着这一组的底部走 */}
        <div
          className={css({
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            gap: '4',
            flex: '1 1 400px',
            minWidth: '0',
          })}
        >
          <Field label="开始日期" className={css({ flex: '1 1 200px', minWidth: '0' })}>
            <Input type="date" value={draft.from} onChange={(event) => edit('from', event.target.value)} />
          </Field>
          <Field label="结束日期" error={error} className={css({ flex: '1 1 200px', minWidth: '0' })}>
            <Input type="date" value={draft.to} onChange={(event) => edit('to', event.target.value)} />
          </Field>
        </div>
        <div className={css({ display: 'flex', gap: '2', marginInlineStart: 'auto' })}>
          <Button
            variant="ghost"
            color="secondary"
            onClick={() => {
              setDraft({ from: '', to: '' });
              setError(undefined);
              onSearch({});
            }}
          >
            重置
          </Button>
          <Button type="submit" iconStart={<SearchIcon />}>
            搜索
          </Button>
        </div>
      </form>
    </Card>
  );
}
