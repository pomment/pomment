import { Button } from '@tuuject/koi-react/button';
import { Card } from '@tuuject/koi-react/card';
import { Field } from '@tuuject/koi-react/field';
import { SearchIcon } from '@tuuject/koi-react/icons';
import { Input } from '@tuuject/koi-react/input';
import { Select } from '@tuuject/koi-react/select';
import { css } from '@tuuject/koi-react/styled-system/css';
import { useState } from 'react';
import type { ThreadStatus, ThreadsSearch } from '../../lib/thread-search';

type Filters = Pick<ThreadsSearch, 'q' | 'status'>;

export function ThreadFilterForm({ value, onSearch }: { value: Filters; onSearch: (filters: Filters) => void }) {
  const [draft, setDraft] = useState({ q: value.q ?? '', status: value.status ?? '' });
  // 地址中的条件改变时（例如后退），表单跟着更新
  const applied = JSON.stringify([value.q, value.status]);
  const [seen, setSeen] = useState(applied);
  if (applied !== seen) {
    setSeen(applied);
    setDraft({ q: value.q ?? '', status: value.status ?? '' });
  }

  return (
    <Card>
      <form
        className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '4' })}
        onSubmit={(event) => {
          event.preventDefault();
          onSearch({ q: draft.q.trim() || undefined, status: (draft.status as ThreadStatus) || undefined });
        }}
      >
        <Field label="关键词" className={css({ flex: '2 1 240px', minWidth: '0' })}>
          <Input
            type="search"
            placeholder="标题、页面地址或 Slug"
            value={draft.q}
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
          />
        </Field>
        <Field label="状态" className={css({ flex: '1 1 160px', minWidth: '0' })}>
          <Select
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value as ThreadStatus | '' })}
            options={[
              { value: '', label: '全部' },
              { value: 'open', label: '开放中' },
              { value: 'locked', label: '已锁定' },
            ]}
          />
        </Field>
        <div className={css({ display: 'flex', gap: '2', marginInlineStart: 'auto' })}>
          <Button
            variant="ghost"
            color="secondary"
            onClick={() => {
              setDraft({ q: '', status: '' });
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
